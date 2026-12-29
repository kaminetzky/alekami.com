# downhill

## The picture in five sentences

Just after sunset, wide and flat: the sky goes from plum over dusty rose to a low apricot glow, and the name stands in it once, across most of the width, in broad heavy capitals that are the same sunset taken from lower down. Below lies a land cut out of card, twenty sheets on a wide window and eighteen on an upright one, one ink each, a whole bowl of terraces that steps down from coral over raspberry into a deep violet valley in the middle of the lower half. A white motor glider comes in over the far rim and flies downhill along one long curve, with a fine pale line behind it. On its way the name falls apart into strips of paper, the strips find their places again and are pressed flat until the letters are exact. Then the plane lowers a wing and circles over the lowest ground, and LinkedIn and GitHub stand on the dark land, exactly under the two ends of the name.

## What happens when (1440x900, seconds)

0.2 finished picture, the name complete. 1.0 the paper comes loose. 1.2 to 2.7 it cannot be read. 6.1 the letters are exact. 9.3 the plane is over the valley and begins to circle. 150 s later it climbs and flies out over the rim, the name comes apart, and it flies downhill again. The light goes from apricot to violet and back in nine minutes.

## What is real

- **The network** (`net.js`): 72 units, each a slanted box with six weights, 432 weights in all. A box is the product of two soft "between two parallel lines", the output is 1 - product(1 - box). Adam, 2000 steps of 768 points, live in a worker, about 1.6 to 2 s.
- **The same bits everywhere**: training uses only + - * / and square roots, so the live run repeats the stored one exactly (difference 0 in node and in Chrome). The page flies over the marks of the live run. Should a device calculate differently, or need longer than 9 s, the stored weights stay.
- **The land** (`land.js`, measured by `measure.mjs`): the error of the network over a flat sheet through the space of weights, from the end of the training to its start (u) and the direction in which the way bends most (v). It is measured once, offline, and stored, because the live survey of the earlier version was thrown away in favour of the stored one. The height is a curve over the error (`.6 e^.28 + .4 e^2`), smoothed, and drawn 3.3 times too tall.
- **The sky** (`sky.js`): the strips are the boxes themselves. On the way in they are the real marks of the training, spaced by the distance the weights have travelled, so that nothing rushes. In flight they are the weights of the place under the plane, or under the hand. Three things are arranged for the eye: the paper never shows a place outside a ring around the valley (300 m to the sides and 330 m to the far end on a wide window, 276 and 304 m on an upright one), however far out the plane or the finger is; strips that end as nothing (13 of 72 wide, 5 of 72 tall) shrink away while the error is still large; strips thinner than 4 px (1440 wide) or 1 px (390 wide) are not drawn, and they have their full size from 11 or 3 px on.
- **Exact letters**: within half a second of settling, the true outlines come in under the strips while these are within two pixels of their places, and then the strips go. What stands there at rest are the outlines. This is the one thing in the sky that is drawn and not learned. The learned letters differ from them in 0 (wide) and 12 (tall) pixels of a name 1264 px wide.
- **The plane** (`flight.js`): a touring motor glider with a T tail, 16.3 m of wing, 55 knots and 30 degrees of bank over the valley, which gives a radius of 142 m and 31 s for one round. Coordinated turns, at most 22 degrees a second of roll. Position lights: red left, green right, each from ahead to 110 degrees, white tail, white strobes.

## The hand

Hold a finger or the mouse anywhere on the picture. Around the valley the plane goes exactly there. On the name, on the sky and on the far land the finger gives the direction only. The paper loosens after .2 s and is at the place under the finger after half a second, still about readable, as if the name were cut out of card by hand. The plane circles a little farther in than the finger near the edges of the window, so that it stays in the picture. Let go, and the name comes together again: whole within two seconds after every kind of hold (.6 to 25 s, at any moment of the flight), while the plane is still on its way home. All of this is `pilot.paper`, `touch` in `view.js` holds the ring.

## Files

- `index.html`, `style.css`: h1 (for screen readers), the name as inline SVG in both arrangements for the time before the script and for the case that it fails, two links, the layers.
- `letters.js`: the capitals as straight outlines, `wide` one line and `tall` two lines. `net.js`: network and training. `stored.js`: written by `store.mjs`.
- `land.js`: heights and painter (one ray per column, cut card in linear light), colours of both hours. `sky.js`: sunset, strips, `Show` decides what the paper does. `flight.js`: physics and look of the plane. `pilot.js`: where it flies, and which place the paper shows (`paper`). `view.js`: composition for every window, and what a finger means (`touch`).
- `worker.js`: trains, or paints a part of the land. `main.js`: layers, time, hand. `?look` in the address adds `window.look` for tests.
- `lab/tools/home/downhill/`: `store.mjs` (run it after ANY change in letters.js, net.js or `reach` in land.js; it also fills the SVG names in index.html), `measure.mjs`, `test.mjs`, `still.mjs` (pictures of the page's own code without a browser), `canvas.mjs` (tiny canvas for it).

## Tried and dropped

- **The paper follows the finger as far out as it goes** (up to 2.9 units): up to ten times the paper of the finished name, a heap of big sheets. The ring ended it. 1.1 units all around was still coarse to the right of the valley, so the ring is an oval, and smaller on the phone, where the name stays readable under the hand.
- **The name waits for the plane after a hand**: 11 to 21 s without a name after a long hold. Now the plane counts as near as soon as the hand has gone.
- **Thin strips that fade**: half transparent paper is not paper. Only the last fraction fades, the rest is size.
- **True outlines coming in early** (from 5 px away): a grey ghost beside the letters on the way back from a trip.
- **Ring and dotted course line under the hand**: looked like an instrument. Now the paper itself answers: the strips slide to the place under the finger in .45 s.
- **Showing the small h1 while the name is apart**: a second name on the page. The unreadable time went from 3 s to about 1.5 s instead.
- **A sheet cut by the window** (first version): the land ended in vertical cuts at the lower left. Every step now runs out in a point like the stroke of a brush, and melts into the haze with distance.
- **The trail as 215 short strokes**: a speck at every joint. It is one ribbon in sixteen layers now.
- **The trail from the middle of the plane**: in a climb the path is steeper than the nose, so it came out of the belly. It begins at the tail now, as large as the plane is drawn (`tail` in `flight.js`).
- **Grain on the card**: made the ribbons look chopped.
- **Sines and dense layers** (the brief): wobbling edges and noise at the beginning. Boxes of straight strokes give paper.
- **Mist in the valley**: a glowing blob, looked cheap. **Every bend of the training way**: hairpins.
- **70 to 90 knots, 30 degrees and half a minute** do not fit together. 55 knots do, and that is a motor glider.

## Values found by trying

Seed 27, lr .006, soft .05 (wide), seed 11, lr .012, soft .1 (tall). Of 20 seeds on the tall name 8 end below 20 wrong pixels, so the seed is chosen, the learning is not always this good. Strips that end as nothing: gone at .36, full at .6 of the way back to the start. Thickness .003 to .009 half widths. Hand: .45 s out, 1.5 s back, with the power .45, because the sheet of weights is so flat near the valley. Way in: 345 m on one arc with 12 degrees of bank. Turn of the land 230 (wide) and 245 (tall) degrees.

## Checked

- `test.mjs`, five windows, all ok: same bits; name exact at 6.1 s; a corner of paper moves at most 14 px a frame in the opening and 8 after a hand; the plane always inside the window; 20 minutes of flight never lower than 26 m, 55 to 70 knots, bank up to 42 degrees; after a restless hand back in the circle within 17 s, never lower than 33 m, bank up to 50 (numbers of the finished code); after 180 holds in each window (6 moments, 5 lengths, 6 places) the name is whole within 1.8 s and stays whole for the next 40 s; held for 40 s at 24 places the plane is partly outside for at most 7 percent of the time.
- Browser at 1440x900 and 390x844: 60 frames a second in the opening, in calm and under a hand, no frame over 17 ms; first frame .16 to .21 s after opening, .64 s on a computer four times slower; training 1.6 to 1.9 s live, difference 0; script work in the calm state 5 ms a second, 16 under a hand; hidden tab stands still and goes on from there; no console messages.
- By mouse and by thumb, in the opening, on the name, the sky, the land and at dusk: name whole 1.4 to 2.0 s after the finger is lifted (a quarter of a second of that is a pause, so that a tap is seen).
- Turning the phone twice while it runs, once with the finger down, fonts blocked, WebGL off (not used), reduced motion (still, finished). A module with an error and no script at all (name, sunset and links remain) were checked before this round, nothing there has changed.
- Contrast of the links against the brightest land behind them, twelve windows, both hours: 7.0 to 1 at least (measured before this round, the land has not changed since).

## Not perfect

- The plane is drawn 2.5 times larger than life (2.6 on phones), and the land 3.3 times too tall.
- During the opening the name cannot be read for 1.5 s (wide) and 1.6 s (tall). On the trips over the rim it is loose for up to 22 s, in all 11 to 12 percent of the time, but since the ring most of it can be guessed.
- A finger moved up or down inside the sky changes nothing, only left and right does.
- The name is whole before the plane is home: after a hand the two are no longer strictly the same thing.
- On wide windows two terraces have a small saddle just under the horizon. It is in the measured land and was left there.
- While a hand leads, and on the way back, time runs 1.7 times as fast.
- The land is measured beforehand, only the training is live.
- Not seen on a real iPhone, in Safari or in Firefox.
