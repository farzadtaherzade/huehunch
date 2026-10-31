// Drives a real 4-player game across headless tabs (BroadcastChannel transport)
// and captures the landing page plus every game state into .impeccable/review/.
// Run with the production server already up: node scripts/capture.mjs
// NOTE: avoids ElementHandle CDP calls — they hang on headless Edge; all DOM
// work goes through inline page.evaluate instead.
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://localhost:3000";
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
// read the target's coordinate so a guesser can land an exact hit.
const readTarget = (page) =>
  page.evaluate(() => {
    const t = [...document.querySelectorAll("span")].find((s) => s.textContent === "target");
    return t?.previousElementSibling?.textContent ?? null;
  });

const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

const browser = await puppeteer.launch({
  executablePath: EDGE,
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
  // Landing: hero viewport + full page + mobile.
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
  await host.type("#name", "Maya");
  await clickButton(host, "Create a room");
  await waitFor(host, "Room code");
  const code = new URL(host.url()).pathname.split("/")[2].toUpperCase();
  console.log("room code:", code);
  await sleep(400);
  await shot(host, "lobby-host");

  // Three joiner tabs.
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
    joiners.push(p);
  }
  await sleep(1500);
  await waitFor(host, "Tom", 15000);
  await shot(host, "lobby-full");
  console.log("lobby captured");

  // Host sets 1 lap and starts. bringToFront keeps its timers unthrottled —
  // the nudge protocol is the fallback, not the happy path.
  await host.bringToFront();
  await clickButton(host, "Start the game");
  await waitFor(host, "describes", 20000);
  await sleep(600);
  await shot(host, "turn-intro");
  console.log("turn-intro captured");

  // One full turn: 3 rounds of hint -> all guessers pick & lock.
  const guessCells = [
    ["B15", "C16", "D17"],
    ["E18", "F19", "G20"],
    ["H21", "I22", "J23"],
  ];
  for (let round = 0; round < 3; round++) {
    await waitFor(host, "give them a word", 25000);
    await host.type("input[aria-label='Your hint']", ["pool", "swamp", "ogre"][round]);
    await clickButton(host, "Send hint");
    await sleep(600);
    const target = round === 0 ? await readTarget(host) : null;
    if (round === 0) await shot(joiners[0], "guessing");
    for (let j = 0; j < joiners.length; j++) {
      const aim = round === 0 && j === 0 && target ? target : guessCells[round][j];
      await clickCell(joiners[j], aim);
      await clickButton(joiners[j], "Lock my guess");
      await sleep(250);
    }
    await waitFor(host, "revealed", 20000);
    if (round === 0) await shot(joiners[0], "reveal");
    console.log(`round ${round + 1} revealed`);
    await sleep(6500);
  }

  await waitFor(host, "The card, revealed", 20000);
  await host.bringToFront();
  await sleep(900);
  await shot(host, "turn-summary");
  console.log("turn-summary captured");

  // Remaining turns in join order: Sam, Ana, Tom describe.
  const dumpAll = async (tag) => {
    for (const [name, p] of [["host", host], ...joiners.map((p, i) => [`joiner${i}`, p])]) {
      const text = await Promise.race([
        p.evaluate(() => document.body.innerText.replace(/\n+/g, " | ").slice(0, 220)),
        sleep(4000).then(() => "EVAL BLOCKED"),
      ]);
      console.log(`[dump ${tag} ${name}]`, text);
    }
  };

  try {
    for (const who of names) {
      const dp = joiners[names.indexOf(who)];
      await dp.bringToFront();
      const guessers = [host, ...joiners.filter((p) => p !== dp)];
      for (let r = 0; r < 3; r++) {
        await waitFor(dp, "give them a word", 40000);
        await dp.type("input[aria-label='Your hint']", r === 0 ? "something" : "more words");
        const hintSent = await clickButton(dp, "Send hint");
        console.log(`[turn ${who} r${r}] hint input clicked: ${hintSent}`);
        await sleep(500);
        const target = r === 0 ? await readTarget(dp) : null;
        for (const [gi, g] of guessers.entries()) {
          const aim = r === 0 && gi === 0 && target ? target : guessCells[r % 3][Math.floor(Math.random() * 3)];
          const picked = await clickCell(g, aim);
          const locked = await clickButton(g, "Lock my guess");
          console.log(`[turn ${who} r${r}] guesser${gi} aim=${aim} pick:${picked} lock:${locked}`);
          await sleep(200);
        }
        await waitFor(dp, "revealed", 30000);
        await sleep(6500);
      }
      console.log(`${who}'s turn done`);
    }
  } catch (e) {
    console.log("STALL DETECTED:", e.message?.slice(0, 120));
    await dumpAll("stall");
    throw e;
  }

  let ended = false;
  for (let i = 0; i < 12; i++) {
    await sleep(5000);
    const t = await Promise.race([
      host.evaluate(() => document.body.innerText.replace(/\n+/g, " | ").slice(0, 130)),
      sleep(4000).then(() => "EVAL BLOCKED"),
    ]);
    console.log(`[endgame t+${(i + 1) * 5}s]`, t.slice(0, 120));
    if (typeof t === "string" && (t.includes("Final scores") || t.includes("wins"))) {
      ended = true;
      break;
    }
  }
  if (ended) {
    await host.bringToFront();
    await sleep(900);
    await shot(host, "game-over");
    console.log("CAPTURE OK");
  } else {
    await dumpAll("endgame-stall");
  }
} finally {
  await browser.close();
}
