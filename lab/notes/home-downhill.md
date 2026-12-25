# downhill

## The picture in five sentences

Just after sunset, wide and flat: the horizon a little below the middle, the sky from plum over dusty rose to apricot, and the name standing in it once, across most of the width, in broad heavy capitals that are the same sunset taken from lower down. Below lies a land cut out of card, eighteen sheets, one ink each, stepping down from gold over coral and raspberry into one deep violet valley. A white motor glider comes in over the far ridge with a fine pale line behind it. As it glides down, the name falls apart into thrown strips of paper and the strips find their places again. Then it lowers a wing and circles, and the letters breathe by a pixel or two. LinkedIn and GitHub stand on the dark ground, under the two ends of the name.

## What is real

- **The network** (`net.js`): 72 units, each a slanted box with six weights (centre, two half sides), 432 weights in all. A box is the product of two soft "between two parallel lines"; the output is 1 - product(1 - box). Trained with Adam, 2000 steps of 768 points, target the soft edge of the letters, going from blurred to sharp. About 2.1 s in a worker on an M3 Pro while the machine was busy.
- **The same bits everywhere**: training uses only + - * / and square roots, so the live run repeats the stored one exactly. Chrome and node gave a difference of 0 in every weight. This is why the seed could be chosen before and nothing jumps when the live result arrives.
- **The land** (`land.js`): the sheet through the space of weights from the end of the training to its start (u) and the direction in which the way bends most (v). The error at 48 x 128 places around the end is the height. The map from ground to sheet is stretched near the valley (`reach`), the error is turned into height by a rising curve. Height is drawn 2.5 times too tall.
- **The sky** (`sky.js`): the strips are the boxes themselves, drawn as polygons with the weights of the place under the plane. During the arrival they are the real marks of the live training instead of the flat sheet, and the plane's distance decides which mark is shown. So the training runs in 2 s and is shown at flying speed over about 8 s.
- **The plane** (`flight.js`): a touring motor glider, 16.3 m of wing, 55 knots and 30 degrees of bank over the valley, which gives a radius of 142 m and 31 s for one round. Coordinated turns, at most 22 degrees a second of roll. Position lights: red left, green right, each from ahead to 110 degrees, white tail, white strobes.

## Files

- `index.html`, `style.css`: h1 (hidden from the eye when scripts run), two links, five layers.
- `letters.js`: the capitals as straight outlines, two arrangements (`wide` one line, `tall` two lines), exact distance.
- `net.js`: network, training, error, the sheet. `stored.js`: result of `store.mjs`, for the first frame and as fallback.
- `land.js`: map, survey, heights, and the painter (walks each column from the eye to the horizon once). Colours of both hours (`HOURS`).
- `sky.js`: gradients, strips, which weights belong to a place. `flight.js`: physics and look of the plane. `pilot.js`: where it flies. `view.js`: composition for every window size.
- `worker.js`: learns, and paints the land in strips. `main.js`: layers, time, hand. `?look` in the address adds `window.look` for tests.
- `lab/tools/home/downhill/`: `store.mjs` (run it after ANY change in letters.js, net.js, or `reach` in land.js), `test.mjs` (learning and flying, add a number to try other seeds), `still.mjs` (pictures without a browser, the page's own code), `canvas.mjs` (tiny canvas for it).

## Tried and dropped

- **Sines and two dense layers** (the brief): learns the name, but with wobbling edges (3 percent wrong pixels, about .6 px along every edge) and the untrained state is noise, not cloth. Boxes of straight strokes give hard corners and a sky that is beautiful at every moment. Silk became cut paper, which is also what the land is made of.
- **Velvet land**: not built. The card was so much in the spirit of the strips that the choice was clear.
- **Mist in the valley**: a glowing blob, looked cheap.
- **Following every bend of the training way**: hairpins, 18 s until the name was back. The plane now takes the direction of the way and shrinking distances.
- **70 to 90 knots, 30 degrees and half a minute** do not fit together (70 knots and 30 degrees need 40 s). 55 knots do, and that is a motor glider.

## Values found by trying

Seeds 27 (wide) and 14 (tall). `reach` .27 r^4: larger makes the letters sloppy in the calm state. Turn of the land 178 and 176 degrees. Eye 144 m up on wide windows, 192 m on upright ones.

## Checked

- test.mjs: same bits as stored; wrong pixels 0 (wide) and 11 (tall) of a name 1264 px wide. Of 24 other seeds 9 (wide) and 3 (tall) end with fewer than 10 wrong pixels, so the chosen seed matters, the learning is not always this good.
- 20 minutes of flying in both arrangements and 60 restless drags: see the output of test.mjs.
- Browser, 1440x900 and 390x844: 60 frames a second in opening, hand and calm, none late; first frame 0.27 s; hidden tab stops; no console messages; hover and focus.

## Not perfect

- The plane is drawn 2.5 times larger than life (2.6 on phones). True to scale it would be 30 px wide.
- During the opening the name cannot be read between about 2 and 5 s.
- Every two minutes the plane leaves the valley and the name is apart for about 18 s.
- While a hand leads, time runs 2.8 times as fast, otherwise the plane feels slow. Near the valley the sky hardly changes.
- The lower third of an upright phone is an empty violet floor.
- Not seen on a real iPhone, in Safari or in Firefox.
