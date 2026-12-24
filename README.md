# Crumbs

A calm, crunchy snack table. Click the food to take a bite: every bite leaves a tooth-mark hole, sends crumbs bouncing across the plate and makes its own sound. Pizza crunches at the crust and goes cheesy in the middle, chocolate snaps, watermelon slurps, cake squishes, tacos crack then squish. No timer, nothing to lose.

Hungry guests drop by and ask for their share as a fraction: "Leave me 3/8 of the pizza", "Leave me 1/3 of the donuts", or later "You eat 1/4 of the cake, I'll have the rest". Eat down to the right amount and hand it over. A wrong amount isn't punished: the guest says what you left and what they asked for, and you can try again with the pieces grouped by colour. Happy guests unlock new foods and giant foods. Every food has a giant version that is bigger than the screen and zooms out as you munch through it; the Giant Cookie comes first, at twelve happy guests. After those come six giant-only foods that never show up as a regular plate: a burger, an ice cream cone, a pretzel, a lollipop, a waffle and a hot dog.

## Run it

- `npm start` serves it on http://localhost:4897 (or just open `public/index.html`).
- `npm run check` runs both gates (see Tests).
- Deploy: `npx -y wrangler@4 deploy`, then compare `sha256sum public/index.html` with `curl -s https://crumbs.mattgwagner.workers.dev/ | sha256sum` (the first fetch can be the old copy; retry after ~10 s).

## How to play

- Mouse only. **Click** a piece of food to bite it. **Hold** the button and it keeps chewing, outward from the pointer; move it around to munch.
- **Just eat**: pick any unlocked food from the menu. Clean the plate and a fresh one arrives.
- **Hungry guests**: read the order, eat until the right number of pieces is left, then **Here you go!** A half-bitten piece gets sent back to finish first. **Help** numbers the pieces, or colours them in equal groups when the fraction is simpler than the pieces (1/3 of 12 donuts).
- Orders get harder as guests get happy: n-ths of what's on the plate first, then simpler fractions of bigger sets, then "eat this much, leave the rest".

Foods and the happy guests they need: pizza, cookies, cake (open) · chocolate 1 · watermelon 2 · donuts 4 · cupcakes 6 · cherry pie 8 · sushi 10 · tacos 11 · pancakes 13 · sandwich 15 · nuggets 18 · strawberries 21 · pumpkin roll 24.

Giant foods (the menu's **Giant foods** page): cookie 12 · pizza 14 · cake 17 · chocolate 20 · watermelon 23 · donut 26 · cupcake 28 · cherry pie 30 · sushi roll 32 · taco 34 · pancake 36 · sandwich 38 · nugget 40 · strawberry 42 · pumpkin roll 44, then the giant-only foods: burger 46 · ice cream cone 48 · pretzel 50 · lollipop 52 · waffle 54 · hot dog 56. After sushi a new food or giant unlocks every one to three happy guests. Progress is just the happy count, so an older save keeps everything and sees the new unlocks at its count.

Guests: six regulars (Gobble, Nibbles, Bruno, Pip, Ziggy, Duchess) and fifteen visitors from the other games (Grumble, Clonk, Crooner, Wedge, Mortimer, Boo, Gloop, Hoot, Officer Biscuit, Rummage, Mumbles, Yeti, the Gingerbread Man, Waddles, McCoooKee). Guests you haven't met come to the table first, with a "New guest" toast; the menu shows how many you've met. A save from before v3 counts the six regulars as met, so the visitors show up straight away.

## How it's built

One file, `public/index.html`: Canvas 2D at 1600×900 scaled to the window, DOM buttons on top, no image or audio files.

- Each food is drawn once to its own canvas and split into equal pieces (`Path2D` wedges or grid cells). A bite is a scalloped oval: a rim in the food's inside colour is painted `source-atop`, then the bite is cut `destination-out`, clipped to the piece you bit, so pieces stay countable.
- A giant food is the same drawing scaled up (one piece, no plate), so every food gets one for free; the Giant Cookie keeps its own denser drawing. The giant-only foods (`giantOnly(...)`) are drawn at giant size in their own units, and their bite sound depends on the part you bite (bun, patty, cone, candy, stick).
- A low-res copy of the food canvas (the mask) tracks how much of each piece is left, and which colours crumbs should be. A piece under 25% is finished off with a gulp.
- Sounds are WebAudio: filtered noise bursts and oscillators per texture (crunch, flaky, squish, cheesy, soft, snap, slurp, chew, shell, fluffy, toasty, crispy, juicy, creamy, crack, chomp); giant bites play the food's sound pitched down, through one compressor.
- Visiting guests are the other games' own canvas drawings, bundled and minified into one `CAST` block (copied on-model, not redrawn). `CAST.drawWith(ctx, fn)` points them at this canvas. Each has its native extent (`top`/`bot`) and a standing height `h`. Moods are a hop, a tilt with a question mark, or a munch bob, so their faces stay as drawn.
- Progress is saved per player (Who am I?) in `localStorage`.

## Tests

- `node e2e/fuzz.mjs`: audits every food (equal pieces, bite size), every giant (bigger than the screen, zooms out to fit, unlocks every 2–3 guests; giant-only foods sound like the part you bite and the pretzel's salt stays on the dough) and 9,000 orders; renders every sound in an `OfflineAudioContext` and checks it is audible, short and not clipping; then plays with real mouse clicks: Who am I?, a bite, hold-to-munch, a miss, a clean plate (nothing left on it), a nibbled serve, right and wrong guests, the whole unlock track in order (56 guests, foods and giants), each food's bite sound, the Giant Cookie and every other giant eaten to the end, a reload, and a save from before v2 that keeps everything and meets the 15 visitors first. It also measures every visitor's pixels: under the speech bubble, on the table, right of the plate.
- `node e2e/play.mjs`: screenshots of every screen (each food, both menu pages, every giant up close and zoomed out) at 1920×1080 and 1366×768 into `shots/`, failing if a button or the speech bubble leaves the window. `ONLY=<name>` reshoots a subset.

Playwright is borrowed from a sibling checkout (see `e2e/pw.mjs`); Chromium is `/usr/bin/chromium`.

## License

MIT
