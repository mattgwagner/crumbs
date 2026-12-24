// Audits every food and order, renders every sound offline (not silent, not clipping, short), then plays by clicking:
// Who am I?, bites with real mouse clicks (single, hold-to-munch, a miss), a clean plate, a nibbled serve, a right and a wrong
// guest, every guest through the whole unlock track (new foods and giant foods in order), each food's bite sound, the giant
// cookie zooming out to the end, every other giant food eaten to the end, a reload that keeps progress, and a save from
// before v2 that keeps everything it had and meets the 15 visiting guests first (v3). No console errors.
// Usage: node e2e/fuzz.mjs
import { launch, pageUrl } from "./pw.mjs";

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
let step = "start";
const ok = (cond, msg) => { if (!cond) throw new Error(`[${step}] ${msg}`); };
const ev = (f, a) => page.evaluate(f, a);
const pump = ms => ev(ms => __cr.pump(ms), ms);
const screen = () => ev(() => __cr.screen);
async function click(id) { const el = page.locator("#" + id); await el.waitFor({ state: "visible", timeout: 5000 }); await el.click(); }
// A real mouse click on a part of the food that still has food on it.
async function bitePart(k) {
  const pt = await ev(k => { const s = __cr.opaqueSpot(__cr.F, k); return s && __cr.toScreen(s[0], s[1]); }, k);
  ok(pt, "part " + k + " has food to bite");
  await page.mouse.click(pt[0], pt[1]); await pump(220);
}

try {
  await page.goto(pageUrl("?debug&test"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("crumbs")) localStorage.removeItem(k); });
  await page.goto(pageUrl("?debug&test&freeze"));
  await page.waitForFunction(() => window.__cr);

  step = "audit foods";
  const audit = await ev(() => {
    const bad = [], { FOODS, FOOD_KEYS } = __cr;
    for (const k of FOOD_KEYS) for (const n of FOODS[k].ns) {
      const F = __cr.makeFood(k, n);
      if (F.parts.length !== n) bad.push(`${k}/${n}: ${F.parts.length} parts`);
      const sizes = F.parts.map(p => p.base);
      if (Math.min(...sizes) < 60) bad.push(`${k}/${n}: a piece is tiny (${Math.min(...sizes)})`);
      if (Math.max(...sizes) / Math.min(...sizes) > 1.35) bad.push(`${k}/${n}: pieces are not the same size (${Math.min(...sizes)}..${Math.max(...sizes)})`);
      for (const p of F.parts) if (!__cr.opaqueSpot(F, p.k)) bad.push(`${k}/${n}: piece ${p.k} has no food`);
      if (F.biteR < 30 || F.biteR > 90) bad.push(`${k}/${n}: bite ${F.biteR}`);
    }
    return bad;
  });
  ok(!audit.length, audit.join("\n"));

  step = "audit giants";
  const gaudit = await ev(() => {
    const bad = [], { GIANTS, GIANT_KEYS, FOOD_KEYS, TRACK } = __cr;
    const only = GIANT_KEYS.filter(k => GIANTS[k].only);
    if (GIANT_KEYS.length - only.length !== FOOD_KEYS.length || FOOD_KEYS.some(k => !GIANTS[k] || GIANTS[k].only)) bad.push("a giant for every food: " + GIANT_KEYS.join());
    if (only.join() !== "burger,cone,pretzel,lolly,waffle,hotdog") bad.push("six giant-only foods, in order: " + only.join());
    for (const k of only) if (__cr.FOODS[k] || GIANTS[k].need <= 44) bad.push(`${k}: giant-only, after the Giant Pumpkin Roll (${GIANTS[k].need})`);
    if (GIANTS.cookies.need !== 12) bad.push("the Giant Cookie stays at 12: " + GIANTS.cookies.need);
    const gn = GIANT_KEYS.map(k => GIANTS[k].need);
    for (let i = 1; i < gn.length; i++) if (gn[i] - gn[i - 1] < 2 || gn[i] - gn[i - 1] > 3) bad.push(`giants come every 2-3 guests: ${gn.join()}`);
    for (const k of FOOD_KEYS) if (GIANTS[k].need <= __cr.FOODS[k].need) bad.push(`${k}: the giant comes after the food`);
    const needs = TRACK.filter(u => u.need > 0).map(u => u.need);
    if (new Set(needs).size !== needs.length) bad.push("one unlock per happy guest count: " + needs.join());
    for (const k of GIANT_KEYS) {
      const F = __cr.makeFood("giant:" + k, 1, { res: .8, ms: 10, biteR: 150 }), vmin = Math.min(1500 / F.w, 860 / F.h);
      if (F.parts.length !== 1 || !__cr.opaqueSpot(F, 0)) bad.push(`${k}: one giant piece with food on it`);
      if (Math.max(F.w, F.h) < 2400 || Math.min(F.w, F.h) < 900) bad.push(`${k}: bigger than the screen (${Math.round(F.w)}x${Math.round(F.h)})`);
      if (F.w * vmin > 1501 || F.h * vmin > 861) bad.push(`${k}: zooms out to fit`);
      if (F.parts[0].base < 1500) bad.push(`${k}: mostly food (${F.parts[0].base} cells)`);
    }
    // Giant-only foods sound like the part you bite: [x, y, sound] in each food's own drawing units.
    const ZONES = { burger: [[1500, 600, "toasty"], [1500, 1200, "crispy"], [1500, 1700, "chomp"], [1500, 2100, "toasty"]], cone: [[1000, 900, "creamy"], [1000, 2400, "crunch"]],
      pretzel: [[1500, 2300, "chew"]], lolly: [[1350, 1300, "crack"], [1350, 2600, "crack"], [1350, 3000, "snap"]], waffle: [[1450, 1450, "fluffy"], [1450, 150, "crispy"]], hotdog: [[1750, 800, "chomp"], [1750, 1200, "soft"], [100, 800, "soft"]] };
    for (const [k, zs] of Object.entries(ZONES)) for (const [x, y, want] of zs) { const got = GIANTS[k].snd(null, x, y); if (got !== want) bad.push(`${k} at ${x},${y}: sounds like ${got}, not ${want}`); }
    // Salt sits on the pretzel: the middle of each loop's hole stays empty.
    { const F = __cr.makeFood("giant:pretzel", 1, { res: .8, ms: 10, biteR: 150 }); for (const [x, y] of [[700, 1450], [2300, 1450], [1500, 1000]]) { const q = Math.floor(y / F.ms) * F.mw + Math.floor(x / F.ms); if (F.md[q * 4 + 3] >= 100) bad.push(`pretzel: food in a hole at ${x},${y}`); } }
    return bad;
  });
  ok(!gaudit.length, gaudit.join("\n"));

  step = "audit orders";
  const orders = await ev(() => {
    const bad = [], seen = { leave: 0, eat: 0, eq: 0 };
    for (const k of __cr.FOOD_KEYS) for (const tier of [0, 1, 2]) for (let i = 0; i < 200; i++) {
      const O = __cr.makeOrder(k, tier);
      if (!Number.isInteger(O.leave) || O.leave < 1 || O.leave >= O.n) bad.push(`${k} t${tier}: leave ${O.leave} of ${O.n}`);
      if (O.num >= O.den || O.n % O.den) bad.push(`${k} t${tier}: ${O.num}/${O.den} of ${O.n}`);
      if (tier === 0 && (O.den !== O.n || O.phr !== "leave" || O.n > 8)) bad.push(`${k} t0 is only n-ths up to 8: ${O.num}/${O.den} of ${O.n} ${O.phr}`);
      if (tier < 2 && O.phr === "eat") bad.push(`${k} t${tier}: eat orders wait for tier 2`);
      seen[O.phr]++; if (O.den !== O.n) seen.eq++;
    }
    return { bad: [...new Set(bad)].slice(0, 10), seen };
  });
  ok(!orders.bad.length, orders.bad.join("\n"));
  ok(orders.seen.eat > 100 && orders.seen.eq > 300, "tier 2 mixes in eat orders and simpler fractions: " + JSON.stringify(orders.seen));

  step = "audit visiting guests";
  // Each one stands at the table: under the speech bubble (world y 345), on the table, right of the plate, big enough to read.
  for (const g of await ev(() => __cr.GUESTS.filter(g => g.draw).map(g => ({ id: g.id, ...__cr.visitorBox(g) })))) {
    ok(g.x1 > 0, `${g.id}: draws something`);
    ok(g.y0 >= 380, `${g.id}: clears the speech bubble (top ${g.y0})`);
    ok(g.y1 <= 760, `${g.id}: stands on the table (bottom ${g.y1})`);
    ok(g.x0 >= 1000 && g.x1 <= 1590, `${g.id}: stays right of the plate and on screen (${g.x0}–${g.x1})`);
    ok(g.y1 - g.y0 >= 180, `${g.id}: big enough to read (${g.y1 - g.y0}px)`);
  }
  ok(await ev(() => __cr.GUESTS.length) === 21 && await ev(() => new Set(__cr.GUESTS.map(g => g.id)).size) === 21, "21 guests, ids unique");

  step = "sounds";
  const names = await ev(() => Object.keys(__cr.SND));
  for (const n of names) {
    const r = await ev(n => __cr.renderSound(n), n);
    console.log(`  sound ${n.padEnd(9)} peak ${r.peak} rms ${r.rms} ${r.len}s`);
    ok(r.peak > .02 && r.rms > .0008, `${n} is not silent: ${JSON.stringify(r)}`);
    ok(r.peak < 1.2, `${n} does not clip hard: ${JSON.stringify(r)}`);
    ok(r.len < 1.3, `${n} is short: ${JSON.stringify(r)}`);
  }

  step = "who am I";
  ok(await screen() === "title", "starts on the title");
  await click("playBtn");
  ok(await screen() === "who", "Play with no player goes to Who am I?");
  await page.fill("#plName", "Tester"); await click("plAdd");
  ok(await screen() === "menu", "adding a player goes to the menu");
  ok(await page.isDisabled("#food_choc"), "chocolate is locked at the start");
  ok(!(await page.isDisabled("#food_cake")), "cake is open at the start");
  await click("giantsTab");
  ok(await page.isDisabled("#giant_cookies"), "the giant cookie is locked");
  ok(await page.locator("#foodGrid button").count() === 21, "the giants page lists every giant");
  await click("giantsTab");
  ok(await page.isDisabled("#food_tacos"), "tacos are locked at the start");

  step = "just eat: a click bites";
  await click("food_pizza"); await pump(600);
  ok(await screen() === "eat", "a food tile starts eating");
  const before = await ev(() => ({ rem: __cr.F.parts[0].rem, bites: __cr.save.bites }));
  await bitePart(0);
  const after = await ev(() => ({ rem: __cr.F.parts[0].rem, bites: __cr.save.bites, crumbs: __cr.P.length, snd: __cr.SFXLOG.at(-1) }));
  ok(after.bites === before.bites + 1, "one click, one bite");
  ok(after.rem < before.rem - .1, `a bite takes a real chunk: ${before.rem} -> ${after.rem}`);
  ok(after.crumbs > 0, "crumbs fly");
  ok(["crunch", "cheesy", "gulp"].includes(after.snd), "pizza crunches or goes cheesy: " + after.snd);

  step = "just eat: hold to munch";
  const pt = await ev(() => { const s = __cr.opaqueSpot(__cr.F, 2); return __cr.toScreen(s[0], s[1]); });
  const b0 = await ev(() => __cr.save.bites);
  await page.mouse.move(pt[0], pt[1]); await page.mouse.down(); await pump(1300); await page.mouse.up();
  const b1 = await ev(() => __cr.save.bites);
  ok(b1 - b0 >= 4, `holding the button keeps munching: ${b1 - b0} bites`);
  await pump(300);
  ok(await ev(() => __cr.save.bites) === b1, "letting go stops munching");

  step = "just eat: a miss";
  const miss = await ev(() => __cr.toScreen(1450, 330));
  const b2 = await ev(() => __cr.save.bites);
  await page.mouse.click(miss[0], miss[1]); await pump(100);
  ok(await ev(() => __cr.save.bites) === b2, "clicking off the food bites nothing");
  ok(await ev(() => __cr.SFXLOG.at(-1)) === "air", "a miss clacks the teeth");

  step = "just eat: clean plate";
  await ev(() => { for (let k = 0; k < __cr.F.n; k++) __cr.eatPart(k); });
  ok(await ev(() => __cr.F.parts.every(p => p.done)), "every slice is gone");
  ok(await ev(() => __cr.save.plates) === 1, "a clean plate counts");
  ok(await ev(() => { const F = __cr.F, d = F.fx.getImageData(0, 0, F.fc.width, F.fc.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) return false; return true; }), "a clean plate has nothing left on it");
  ok((await page.textContent("#toast")).includes("Clean plate"), "Clean plate! shows");
  await pump(3200);
  ok(await ev(() => __cr.F.parts.every(p => !p.done)), "a fresh one arrives by itself");
  await click("nextFoodBtn"); await pump(500);
  ok(await ev(() => __cr.F.kind) === "cookies", "Next food goes to the next unlocked food");

  step = "guests: help, nibble, right";
  await click("menuBtn"); await click("guestsBtn"); await pump(700);
  ok(await screen() === "guest", "Hungry guests starts");
  const O1 = await ev(() => __cr.O);
  ok(O1.den === O1.n && O1.phr === "leave", "the first orders are n-ths: " + JSON.stringify(O1));
  ok(await page.locator("#bubble .fr").count() >= 1, "the order shows a fraction");
  await click("helpBtn"); ok(await page.locator("#bubble .help").count() === 1, "Help explains"); await click("helpBtn");
  ok(await page.locator("#bubble .help").count() === 0, "and hides again");
  await bitePart(0);
  ok((await page.textContent("#plateCount")).includes("bitten"), "the plate count shows the bitten piece");
  await click("serveBtn");
  ok(await ev(() => __cr.phase) === "play", "a nibbled piece is sent back, not judged");
  ok((await page.textContent("#bubble")).includes("nibbled"), "the guest says so");
  await ev(() => __cr.eatPart(0));
  ok(!(await page.textContent("#bubble")).includes("nibbled"), "finishing it brings the order back");
  await ev(() => __cr.eatDownTo(__cr.O.leave));
  ok((await page.textContent("#plateCount")).replace(/\s/g, "").startsWith("Ontheplate:" + O1.leave + O1.n), "the count shows what's left: " + await page.textContent("#plateCount"));
  await click("serveBtn");
  ok(await ev(() => __cr.save.happy) === 1, "the right amount makes the guest happy");
  ok(await page.isHidden("#againBtn"), "no Try again after a right answer");
  await page.waitForTimeout(900);
  ok((await page.textContent("#toast")).includes("Chocolate"), "one happy guest unlocks chocolate: " + await page.textContent("#toast"));

  step = "guests: wrong, then try again";
  await click("nextGuestBtn"); await pump(600);
  const O2 = await ev(() => __cr.O);
  await ev(() => __cr.eatDownTo(__cr.O.leave + 1 < __cr.O.n ? __cr.O.leave + 1 : __cr.O.leave - 1));
  await click("serveBtn");
  ok(await ev(() => __cr.save.happy) === 1 && await ev(() => __cr.save.served) === 2, "a wrong amount is served but makes no one happy");
  ok(await page.isVisible("#againBtn"), "Try again shows");
  ok((await page.textContent("#bubble")).includes(`That's ${O2.leave} `), "the guest says how many they wanted");
  await click("againBtn"); await pump(600);
  ok(await ev(() => __cr.O.help && __cr.O.tries === 1 && __cr.F.parts.every(p => !p.done)), "Try again: a fresh one, with help on");

  step = "guests: the whole unlock track";
  const unlockOrder = [], toasts = [];
  for (let n = 0; n < 80 && await ev(() => __cr.save.happy) < 56; n++) {
    const before = await ev(() => [...__cr.unlockedFoods(), ...__cr.unlockedGiants().map(k => "giant " + k)]);
    await ev(() => __cr.eatDownTo(__cr.O.leave));
    await click("serveBtn");
    const after = await ev(() => [...__cr.unlockedFoods(), ...__cr.unlockedGiants().map(k => "giant " + k)]);
    const fresh = after.filter(x => !before.includes(x));
    ok(fresh.length <= 1, "one unlock at a time: " + fresh.join());
    if (fresh.length) { unlockOrder.push(fresh[0]); await page.waitForTimeout(800); toasts.push(await page.textContent("#toast")); }
    await click("nextGuestBtn"); await pump(500);
  }
  ok(await ev(() => __cr.save.happy) === 56, "fifty-six happy guests");
  const wantOrder = "melon,donuts,cupcakes,pie,sushi,tacos,giant cookies,pancakes,giant pizza,sandwich,giant cake,nuggets,giant choc,berries,giant melon,pumpkin,giant donuts,giant cupcakes,giant pie,giant sushi,giant tacos,giant pancakes,giant sandwich,giant nuggets,giant berries,giant pumpkin,giant burger,giant cone,giant pretzel,giant lolly,giant waffle,giant hotdog";
  ok(unlockOrder.join() === wantOrder, "unlocks come in order: " + unlockOrder.join());
  ok(toasts[6].includes("The Giant Cookie is ready") && toasts[5].includes("New food! 🌮 Tacos"), "unlock toasts: " + toasts.slice(4, 8).join(" | "));
  const pool = await ev(() => { const r = new Set(); for (let i = 0; i < 200; i++) { __cr.startGuests(); r.add(__cr.O.kind); } return [...r]; });
  for (const k of ["tacos", "pancakes", "sandwich", "nuggets", "berries", "pumpkin"]) ok(pool.includes(k), `guests order the new foods too: ${k} (${pool.join()})`);
  const tierOrders = await ev(() => { const r = []; for (let i = 0; i < 30; i++) { __cr.startGuests(); r.push(__cr.O.phr); } return r; });
  ok(tierOrders.includes("eat"), "by now some guests ask you to eat a fraction");

  step = "each food sounds like itself";
  const expect = { pizza: ["crunch", "cheesy"], cookies: ["crunch"], cake: ["squish"], choc: ["snap"], melon: ["slurp"], donuts: ["soft"], cupcakes: ["squish"], pie: ["flaky"], sushi: ["chew"],
    tacos: ["shell"], pancakes: ["fluffy"], sandwich: ["toasty"], nuggets: ["crispy"], berries: ["juicy"], pumpkin: ["creamy"] };
  for (const [k, sounds] of Object.entries(expect)) {
    await ev(k => __cr.startEat(k), k); await pump(500);
    await bitePart(0);
    const log = await ev(() => __cr.SFXLOG.slice(-3));
    ok(log.some(s => sounds.includes(s)), `${k} bite sound: ${log.join(",")}`);
  }

  step = "the giant cookie";
  await click("menuBtn"); await click("giantsTab");
  ok(!(await page.isDisabled("#giant_cookies")), "the giant cookie unlocked");
  await click("giant_cookies"); await pump(400);
  ok(await screen() === "giant", "the giant cookie starts");
  const g0 = await ev(() => ({ v: __cr.F.v, w: __cr.F.w * __cr.F.v }));
  ok(g0.w > 1600 * 1.5, "it's bigger than the screen: " + g0.w);
  const mid = await ev(() => __cr.toScreen(800, 450));
  await page.mouse.click(mid[0], mid[1]); await pump(100);
  ok(await ev(() => __cr.SFXLOG.at(-1)) === "bigcrunch", "a giant crunch");
  const vs = new Set();
  for (let n = 0; n < 800 && await screen() === "giant"; n++) {
    const done = await ev(() => { for (let i = 0; i < 5; i++) { const s = __cr.giantSpot(); if (!s) return true; __cr.biteAt(s[0], s[1]); __cr.pump(60); if (__cr.F.cleared) return true; } return __cr.F.cleared; });
    vs.add(await ev(() => +__cr.F.vt.toFixed(3)));
    if (done) break;
  }
  ok(vs.size >= 3, "it zooms out in steps: " + [...vs].join(" "));
  ok(Math.min(...vs) <= await ev(() => __cr.F.vmin + .001), "until all of it fits");
  await page.waitForFunction(() => __cr.screen === "giantDone", null, { timeout: 5000 }).catch(() => { });
  ok(await screen() === "giantDone", "eating it all wins");
  ok(await ev(() => __cr.save.giant) === 1, "and counts");

  step = "every other giant food";
  for (const k of await ev(() => __cr.GIANT_KEYS.filter(k => k !== "cookies"))) {
    await click("giantMenu"); await page.waitForTimeout(50);
    if (await screen() !== "menu") await click("menuBtn");
    ok((await page.textContent("#menuTitle")).includes("Giant"), "back on the giants page");
    await click("giant_" + k); await pump(400);
    ok(await screen() === "giant" && await ev(() => __cr.F.kind) === "giant:" + k, `${k}: the giant starts`);
    const s = await ev(() => { const s = __cr.giantSpot(); return __cr.toScreen(s[0], s[1]); });
    await page.mouse.click(s[0], s[1]); await pump(100);
    const want = await ev(k => __cr.GIANTS[k].snd(__cr.F, __cr.F.cx, __cr.F.cy), k), log = await ev(() => __cr.SFXLOG.slice(-3));
    ok(log.includes(want) || (k === "pizza" && log.some(x => ["crunch", "cheesy"].includes(x))), `${k}: a giant bite sounds like ${want}: ${log.join()}`);
    let zooms = new Set();
    for (let n = 0; n < 900 && await screen() === "giant"; n++) {
      const done = await ev(() => { for (let i = 0; i < 6; i++) { const s = __cr.giantSpot(); if (!s) return true; __cr.biteAt(s[0], s[1]); __cr.pump(60); if (__cr.F.cleared) return true; } return __cr.F.cleared; });
      zooms.add(await ev(() => +__cr.F.vt.toFixed(3)));
      if (done) break;
    }
    ok(zooms.size >= 2, `${k}: it zooms out: ${[...zooms].join(" ")}`);
    // The win card follows the last bite by 1.3 s; wait for it rather than a fixed sleep that loses under load.
    await page.waitForFunction(() => __cr.screen === "giantDone", null, { timeout: 5000 }).catch(() => { });
    ok(await screen() === "giantDone", `${k}: eating it all wins`);
    ok((await page.textContent("#gdP")).includes(await ev(k => __cr.GIANTS[k].one, k)), `${k}: the win card names it`);
  }
  ok(await ev(() => __cr.save.giant) === 21, "every giant counts");

  step = "reload keeps progress";
  await page.goto(pageUrl("?debug&test&freeze")); await page.waitForFunction(() => window.__cr);
  await click("playBtn");
  ok(await screen() === "menu", "the same player goes straight to the menu");
  ok((await page.textContent("#menuStats")).includes("56 happy guests"), "progress is kept: " + await page.textContent("#menuStats"));

  step = "a save from before v2";
  // v1 shape: the same keys, no new fields. Everything it had stays open; new unlocks show up at its count.
  await page.evaluate(() => {
    localStorage.setItem("crumbs.test.players", JSON.stringify({ list: [{ id: "old1", name: "Oldie" }], last: "old1" }));
    localStorage.setItem("crumbs.test.v1.old1", JSON.stringify({ happy: 12, served: 19, plates: 23, bites: 1500, giant: 3, tipped: true }));
  });
  await page.goto(pageUrl("?debug&test&freeze")); await page.waitForFunction(() => window.__cr);
  await click("playBtn");
  ok(await screen() === "menu", "the old player goes straight to the menu");
  ok((await page.textContent("#menuStats")).includes("12 happy guests") && (await page.textContent("#menuStats")).includes("23 clean plates"), "old stats kept: " + await page.textContent("#menuStats"));
  for (const k of ["pizza", "cookies", "cake", "choc", "melon", "donuts", "cupcakes", "pie", "sushi", "tacos"]) ok(!(await page.isDisabled("#food_" + k)), `old save: ${k} is open`);
  ok(await page.isDisabled("#food_pancakes"), "old save: pancakes wait for 13");
  ok((await page.textContent("#menuTip")).includes("Pancakes"), "and the tip says so: " + await page.textContent("#menuTip"));
  await click("giantsTab");
  ok(!(await page.isDisabled("#giant_cookies")), "old save: the Giant Cookie is still open");
  ok(await page.isDisabled("#giant_pizza"), "old save: the Giant Pizza waits for 14");
  await click("giant_cookies"); await pump(400);
  ok(await screen() === "giant", "old save: the Giant Cookie still plays");
  ok(await ev(() => __cr.save.giant === 3 && __cr.save.served === 19), "old save: counters intact");

  step = "a save from before v3 meets the visitors first";
  ok((await page.textContent("#menuStats")).includes("met 6/21"), "an old save has met the first six: " + await page.textContent("#menuStats"));
  await ev(() => __cr.startGuests());
  const seen = [];
  for (let i = 0; i < 15; i++) { if (i) await ev(() => __cr.nextGuest()); seen.push(await ev(() => __cr.GUEST.id)); }
  ok(new Set(seen).size === 15 && seen.every(id => !["gobble", "nibbles", "bruno", "pip", "ziggy", "duchess"].includes(id)), "the 15 visitors come first, once each: " + seen.join(","));
  ok(await ev(() => __cr.save.met.length) === 21, "all 21 met");
  for (let i = 0; i < 12; i++) await ev(() => __cr.nextGuest());
  ok(await ev(() => __cr.save.met.length) === 21, "after that the rotation is the whole table");

  ok(!errors.length, "console errors:\n" + errors.join("\n"));
  console.log("fuzz: ok");
} catch (e) {
  console.error(e.message);
  if (errors.length) console.error(errors.join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
