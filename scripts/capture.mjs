// Drives a real 4-player game across headless tabs (BroadcastChannel transport)
// and captures the landing page plus every game state into .impeccable/review/.
// Run with the production server already up: node scripts/capture.mjs
// NOTE: avoids ElementHandle CDP calls — they hang on headless Edge; all DOM
// work goes through inline page.evaluate instead.
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = ".impeccable/review";
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(page, text, timeout = 30000) {
  await page.waitForFunction((t) => document.body?.innerText.includes(t), { timeout }, text);
}

const clickButton = (page, text) =>
  page.evaluate((t) => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes(t));
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }, text);

const clickCell = (page, id) =>
  page.evaluate((label) => {
    const el = document.querySelector(`[aria-label="Color ${label}"]`);
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, id);

// The describer's page shows their private card with a "target" marker —
// read the target's coordinate so guessers can land exact hits.
const readTarget = (page) =>
  page.evaluate(() => {
    const t = [...document.querySelectorAll("span")].find((s) => s.textContent === "target");
    return t?.previousElementSibling?.textContent ?? null;
  });

const dismissCoach = async (page) => {
  for (const t of ["Got it", "Skip"]) {
    if (await clickButton(page, t)) return;
  }
};

const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

const browser = await puppeteer.launch({
  executablePath: process.env.BROWSER_PATH ?? EDGE,
  headless: "new",
  protocolTimeout: 45000,
  args: ["--no-first-run", "--window-size=1440,900"],
});

function watch(page, name) {
  page.on("pageerror", (e) => console.log(`[pageerror:${name}]`, e.message?.slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(`[console:${name}]`, m.text().slice(0, 200));
  });
  return page;
}

try {
  // Landing: hero viewport + full page + mobile full page.
  const land = watch(await browser.newPage(), "land");
  await land.setViewport({ width: 1440, height: 900 });
  await land.goto(BASE, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(1500);
  await shot(land, "hero");
  await land.screenshot({ path: `${OUT}/desktop.png`, fullPage: true });
  await land.setViewport({ width: 390, height: 844 });
  await sleep(800);
  await land.screenshot({ path: `${OUT}/mobile.png`, fullPage: true });
  await land.close();
  console.log("landing captured");

  // Host tab.
  const host = watch(await browser.newPage(), "host");
  await host.setViewport({ width: 1440, height: 900 });
  await host.goto(BASE, { waitUntil: "networkidle0" });
  await clickButton(host, "Create a room");
  await host.type("#name", "Maya");
  await clickButton(host, "Create room");
  await waitFor(host, "Share invite link");
  await dismissCoach(host);
  const code = new URL(host.url()).pathname.split("/")[2].toUpperCase();
  console.log("room code:", code);
  await sleep(400);
  await shot(host, "lobby-host");

  // Three joiner tabs (identities injected, then reload).
  const joiners = [];
  const names = ["Sam", "Ana", "Tom"];
  for (let i = 0; i < 3; i++) {
    const p = watch(await browser.newPage(), `joiner${i}`);
    await p.setViewport({ width: 1440, height: 900 });
    await p.goto(`${BASE}/room/${code}`, { waitUntil: "networkidle0" });
    await p.evaluate(
      (code, name) => {
        sessionStorage.setItem("huehunch:me", JSON.stringify({ code, id: crypto.randomUUID(), name, host: false }));
      },
      code,
      names[i],
    );
    await p.reload({ waitUntil: "networkidle0" });
    await dismissCoach(p);
    joiners.push(p);
  }
  await sleep(1500);
  await waitFor(host, "Tom", 15000);
  await shot(host, "lobby-full");
  console.log("lobby captured");

  await host.bringToFront();
  await clickButton(host, "Start the game");
  await waitFor(host, "describes", 20000);
  await sleep(600);
  await shot(host, "turn-intro");
  console.log("turn-intro captured");

  const pages = [host, ...joiners]; // turn order = join order: Maya, Sam, Ana, Tom
  const pickCell = new Map(); // page -> first-round pick (column lock for round 2)
  const rowOf = (cell) => cell[0].charCodeAt(0);
  const colOf = (cell) => cell.slice(1);

  let turn = 0;
  let over = false;
  while (!over && turn < 10) {
    const dp = pages[turn % pages.length];
    await dp.bringToFront();
    const target = await readTarget(dp);
    console.log(`[turn ${turn}] describer=${turn % pages.length === 0 ? "Maya" : names[(turn % pages.length) - 1]} target=${target}`);

    // Sam's tab goes phone-sized for Maya's turn: mobile game-state captures.
    if (turn === 0) await joiners[0].setViewport({ width: 390, height: 844 });

    for (let r = 1; r <= 2; r++) {
      await waitFor(dp, "give them a word", 40000);
      await dp.type("input[aria-label='Your hint']", r === 1 ? "pool" : "lagoon");
      await clickButton(dp, "Send hint");
      await sleep(600);
      if (turn === 0 && r === 1) await shot(joiners[0], "guessing");
      if (turn === 0 && r === 1) await shot(joiners[1], "guessing-desktop");
      const guessers = pages.filter((p) => p !== dp);
      for (const [gi, g] of guessers.entries()) {
        let aim;
        if (gi === 0 && target) {
          aim = target; // race driver: first guesser always nails it
        } else if (r === 2 && pickCell.has(g)) {
          const first = pickCell.get(g);
          const nextRow = String.fromCharCode(Math.min(rowOf(first) + 3, "J".charCodeAt(0)));
          aim = `${nextRow}${colOf(first)}`; // column lock: same column, new row
        } else {
          aim = ["B3", "E8", "H12", "C19", "F21"][Math.floor(Math.random() * 5)];
        }
        pickCell.set(g, aim);
        const picked = await clickCell(g, aim);
        const locked = await clickButton(g, "Lock my guess");
        console.log(`[turn ${turn} r${r}] guesser${gi} aim=${aim} pick:${picked} lock:${locked}`);
        await sleep(200);
      }
      await waitFor(dp, "revealed", 25000);
      if (turn === 0 && r === 2) {
        await shot(joiners[0], "reveal");
        await shot(joiners[1], "reveal-desktop");
      }
      console.log(`[turn ${turn}] round ${r} revealed`);
      await sleep(6600);
    }

    // Judging pause — OR an instant race win (someone reached FINISH).
    const pausedOrOver = await Promise.race([
      waitFor(host, "Judge the card", 25000)
        .then(() => "pause")
        .catch(() => null),
      waitFor(host, "Final scores", 25000)
        .then(() => "over")
        .catch(() => null),
      sleep(26000).then(() => null),
    ]);
    if (pausedOrOver === "over" || (await host.evaluate(() => document.body.innerText.includes("Final scores")))) {
      over = true;
      break;
    }
    if (pausedOrOver !== "pause") {
      console.log(`[turn ${turn}] no pause and no game over — stall`);
      break;
    }
    if (turn === 0) {
      await host.bringToFront();
      await sleep(600);
      await shot(host, "pause");
      await joiners[0].setViewport({ width: 1440, height: 900 });
      console.log("pause captured");
    }
    const endText = await Promise.race([
      host.evaluate(() => document.body.innerText.slice(0, 400)),
      sleep(4000).then(() => ""),
    ]);
    if (endText.includes("wins!") || endText.includes("Final scores")) {
      over = true;
      break;
    }
    await host.bringToFront();
    if (!(await clickButton(host, "Continue"))) {
      await sleep(9000); // no button visible — let the pause run out
    }
    turn++;
  }

  if (over) {
    await host.bringToFront();
    await sleep(900);
    await shot(host, "game-over");
    console.log("CAPTURE OK");
  } else {
    console.log("CAPTURE INCOMPLETE — game did not end in 10 turns");
  }
} finally {
  await browser.close();
}
