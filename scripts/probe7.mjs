import puppeteer from "puppeteer-core";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://localhost:3000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: "new",
  protocolTimeout: 45000,
  args: ["--no-first-run", "--window-size=1440,900"],
});

const clickButton = (page, text) =>
  page.evaluate((t) => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes(t));
    if (btn) btn.click();
    return !!btn;
  }, text);
const clickCell = (page, id) =>
  page.evaluate((l) => document.querySelector(`[aria-label="Color ${l}"]`)?.click(), id);

try {
  const host = await browser.newPage();
  host.on("pageerror", (e) => console.log("[pageerror:host]", e.message?.slice(0, 300)));
  await host.setViewport({ width: 1440, height: 900 });
  await host.goto(BASE, { waitUntil: "networkidle0" });
  await host.type("#name", "Maya");
  await clickButton(host, "Create a room");
  await host.waitForFunction(() => document.body.innerText.includes("Share invite"), { timeout: 20000 });
  await clickButton(host, "Got it"); // coach
  const code = new URL(host.url()).pathname.split("/")[2].toUpperCase();
  console.log("code:", code);

  const joiners = [];
  for (const name of ["Sam", "Ana"]) {
    const p = await browser.newPage();
    await p.setViewport({ width: 1440, height: 900 });
    await p.goto(`${BASE}/room/${code}`, { waitUntil: "networkidle0" });
    await p.evaluate((c, n) => sessionStorage.setItem("huehunch:me", JSON.stringify({ code: c, id: crypto.randomUUID(), name: n, host: false })), code, name);
    await p.reload({ waitUntil: "networkidle0" });
    await clickButton(p, "Got it");
    joiners.push(p);
  }
  await sleep(1500);
  await host.bringToFront();
  await clickButton(host, "Start the game");

  for (let r = 1; r <= 2; r++) {
    await host.waitForFunction(() => document.body.innerText.includes("give them a word"), { timeout: 30000 });
    await host.type("input[aria-label='Your hint']", "pool");
    await clickButton(host, "Send hint");
    await sleep(600);
    for (const g of joiners) {
      await clickCell(g, "B20");
      await clickButton(g, "Lock my guess");
      await sleep(200);
    }
    await host.waitForFunction(() => document.body.innerText.includes("revealed"), { timeout: 25000 });
    await sleep(6800);
  }

  for (let i = 0; i < 6; i++) {
    await sleep(3000);
    const text = await Promise.race([
      host.evaluate(() => document.body.innerText.replace(/\n+/g, " | ").slice(0, 200)),
      sleep(3000).then(() => "HOST BLOCKED"),
    ]);
    console.log(`t+${(i + 1) * 3}s:`, text.slice(0, 170));
  }
  console.log("PROBE7 OK");
} finally {
  await browser.close();
}
