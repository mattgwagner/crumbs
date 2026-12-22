# Crumbs

A calm, crunchy snack table. Click the food to take a bite: every bite leaves a tooth-mark hole, sends crumbs bouncing across the plate and makes its own sound. Pizza crunches at the crust and goes cheesy in the middle, chocolate snaps, watermelon slurps, cake squishes. No timer, nothing to lose.

Hungry guests drop by and ask for their share as a fraction: "Leave me 3/8 of the pizza", "Leave me 1/3 of the donuts", or later "You eat 1/4 of the cake, I'll have the rest". Eat down to the right amount and hand it over. A wrong amount isn't punished: the guest says what you left and what they asked for, and you can try again with the pieces grouped by colour. Happy guests unlock new foods, and twelve of them unlock the Giant Cookie, which is bigger than the screen and zooms out as you munch through it.

## Run it

- `npm start` serves it on http://localhost:4897 (or just open `public/index.html`).
- `npm run check` runs both gates (see Tests).
- Deploy: `npx -y wrangler@4 deploy`, then compare `sha256sum public/index.html` with `curl -s https://crumbs.mattgwagner.workers.dev/ | sha256sum` (the first fetch can be the old copy; retry after ~10 s).

## How to play

- Mouse only. **Click** a piece of food to bite it. **Hold** the button and it keeps chewing, outward from the pointer; move it around to munch.
- **Just eat**: pick any unlocked food from the menu. Clean the plate and a fresh one arrives.
- **Hungry guests**: read the order, eat until the right number of pieces is left, then **Here you go!** A half-bitten piece gets sent back to finish first. **Help** numbers the pieces, or colours them in equal groups when the fraction is simpler than the pieces (1/3 of 12 donuts).
- Orders get harder as guests get happy: n-ths of what's on the plate first, then simpler fractions of bigger sets, then "eat this much, leave the rest".

Foods and the happy guests they need: pizza, cookies, cake (open) · chocolate 1 · watermelon 2 · donuts 4 · cupcakes 6 · cherry pie 8 · sushi 10 · the Giant Cookie 12.

## How it's built

One file, `public/index.html`: Canvas 2D at 1600×900 scaled to the window, DOM buttons on top, no image or audio files.

- Each food is drawn once to its own canvas and split into equal pieces (`Path2D` wedges or grid cells). A bite is a scalloped oval: a rim in the food's inside colour is painted `source-atop`, then the bite is cut `destination-out`, clipped to the piece you bit, so pieces stay countable.
- A low-res copy of the food canvas (the mask) tracks how much of each piece is left, and which colours crumbs should be. A piece under 25% is finished off with a gulp.
- Sounds are WebAudio: filtered noise bursts and oscillators per texture (crunch, flaky, squish, cheesy, soft, snap, slurp, chew), through one compressor.
- Progress is saved per player (Who am I?) in `localStorage`.

## Tests

- `node e2e/fuzz.mjs`: audits every food (equal pieces, bite size) and 5,400 orders; renders every sound in an `OfflineAudioContext` and checks it is audible, short and not clipping; then plays with real mouse clicks: Who am I?, a bite, hold-to-munch, a miss, a clean plate (nothing left on it), a nibbled serve, right and wrong guests, every unlock in order, each food's bite sound, the Giant Cookie to the end, and a reload.
- `node e2e/play.mjs`: screenshots of every screen at 1920×1080 and 1366×768 into `shots/`, failing if a button or the speech bubble leaves the window. `ONLY=<name>` reshoots a subset.

Playwright is borrowed from a sibling checkout (see `e2e/pw.mjs`); Chromium is `/usr/bin/chromium`.

## License

MIT
