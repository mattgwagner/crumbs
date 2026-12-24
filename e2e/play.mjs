// Screenshots of every screen at 1920x1080 and 1366x768, with every button and the speech bubble inside the window
// and no card that scrolls. Look at shots/ after a visual change.
// Usage: node e2e/play.mjs
import { launch, pageUrl } from "./pw.mjs";
import { mkdirSync } from "node:fs";
mkdirSync(new URL("../shots/", import.meta.url), { recursive: true });
const shot = (page, name) => page.screenshot({ path: new URL(`../shots/${name}.png`, import.meta.url).pathname });
const browser = await launch();
const errors = [];
let step = "start";
const ok = (cond, msg) => { if (!cond) throw new Error(`[${step}] ${msg}`); };

async function open(vp, q) {
  const page = await browser.newPage({ viewport: vp });
  page.on("pageerror", e => errors.push(`${step}: ${e.message}`));
  page.on("console", m => { if (m.type() === "error") errors.push(`${step}: ${m.text()}`); });
  await page.goto(pageUrl("?debug&test"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("crumbs")) localStorage.removeItem(k); });
  await page.goto(pageUrl("?debug&test=" + q + "&freeze"));
  await page.waitForFunction(() => window.__cr, null, { timeout: 5000 });
  return page;
}
async function fit(page) {
  return page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("button, input, #bubble, .bar .pill")) {
      if (el.hidden || el.closest("[hidden]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push((el.id || el.textContent || "").trim().slice(0, 40));
    }
    const b = document.getElementById("bubble"), top = document.getElementById("top").getBoundingClientRect();
    if (!b.hidden && b.getBoundingClientRect().top < top.bottom) bad.push("the bubble runs under the top bar");
    for (const el of document.querySelectorAll(".card:not([hidden])")) if (el.scrollHeight > el.clientHeight + 2) bad.push("card scrolls: " + el.id);
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push("page scrolls sideways");
    return bad;
  });
}
const SHOTS = ["title", "who", "menu", "menu-all", "eat-pizza-8", "bit-pizza-8", "bit-pizza-4", "bit-cookies-12", "bit-cookies-4", "bit-cake-6", "bit-choc-12", "bit-choc-6",
  "bit-melon-6", "bit-donuts-12", "bit-cupcakes-9", "bit-pie-8", "bit-sushi-10", "clean", "guest", "guest-help", "guest-eq", "guest-eat", "guest-right", "guest-wrong", "guest-nibble",
  "guest-x-1", "guest-x-2", "guest-x-3", "guest-x-4", "guest-x-5", "unlock", "giant", "giant-mid", "giant-done",
  // v2: new foods, the giants page and every giant food
  "menu-giants", "menu-all-giants", "eat-tacos-6", "bit-tacos-8", "bit-pancakes-6", "bit-pancakes-8", "eat-sandwich-6", "bit-sandwich-9", "bit-sandwich-4", "bit-nuggets-12",
  "bit-nuggets-6", "bit-berries-10", "bit-berries-6", "bit-pumpkin-8", "bit-pumpkin-4",
  ...["pizza", "cake", "choc", "melon", "donuts", "cupcakes", "pie", "sushi", "tacos", "pancakes", "sandwich", "nuggets", "berries", "pumpkin"].flatMap(k => ["gx-" + k, "gx-" + k + "-zoom"]),
  // v4: the giant-only foods
  ...["burger", "cone", "pretzel", "lolly", "waffle", "hotdog"].flatMap(k => ["gx-" + k, "gx-" + k + "-zoom"]),
  // v3: every visiting guest at the table, plus the hmm and happy moods on two of them
  ...["grumble", "clonk", "crooner", "wedge", "mortimer", "boo", "gloop", "hoot", "biscuit", "rummage", "mumbles", "yeti", "ginger", "waddles", "mccookee"].map(k => "visit-" + k),
  "visit-clonk-hmm", "visit-clonk-happy", "visit-mccookee-hmm", "visit-waddles-happy", "menu-met"];

try {
  for (const [vp, tag] of [[{ width: 1920, height: 1080 }, ""], [{ width: 1366, height: 768 }, "1366-"]]) {
    for (const [i, name] of SHOTS.entries()) {
      if (process.env.ONLY && !name.startsWith(process.env.ONLY)) continue;
      step = tag + name;
      const page = await open(vp, name);
      await page.waitForTimeout(name.startsWith("giant-done") ? 1500 : 120);
      const bad = await fit(page);
      ok(!bad.length, "outside the window: " + bad.join(", "));
      await shot(page, `${String(i + 1).padStart(2, "0")}-${tag}${name}`);
      await page.close();
    }
  }
  ok(!errors.length, "console errors:\n" + errors.join("\n"));
  console.log("play: ok");
} catch (e) {
  console.error(e.message);
  if (errors.length) console.error(errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
