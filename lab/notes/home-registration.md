# Registration: notes

Final round: Dec 28, 2026.

**The picture in five sentences.** A poster in three inks on white paper: the name in one line of near black letters as wide as the land, a tomato half sun exactly at the end of a straight white road, farmland with round irrigation circles below, the two links in blue in the margin. No shading, no texture, no eighth colour: yellow #ffcc40, coral #ff627a and blue #2456b4 on #f7f8f5, and only their products. Letters after the aircraft marking rule (14 CFR 45.29), links in Overpass. First the three plates slide until they meet and the name is pure black. Then the poster turns out to be a window: it begins to fly, it banks, and in every turn the inks slip apart, because each plate sees the turn a little later.

## What happens when (48 brains, `opening.cjs`)

- **0 s:** the finished picture, plates out of register. Coral and blue are within half a stroke of each other and carry the name, only yellow lies far off. The land stands still.
- **3.0 s** (2.7 to 4.2): the inks meet. Held 0.6 s in pure black.
- **3.6 s:** the land begins to move, up to 150 knots within 2.2 s. The plates relax to their rest position, a hairline of yellow on the left, blue on the right.
- **6.2 s** (5.9 to 7.4): the first S, always to the right, 11.5 degrees of bank. Back after 8 s.
- After that: level for 16 to 28 s, then the next S, to either side.

## Files

- `main.js`: layout, the three fleets, camera of each plate, time, hands. `letters.js`: the bars of the letters.
- `print.js`: WebGL2. Pass 1 draws the bars into a texture (one channel per ink), pass 2 computes sun, land and flight path marker for each ink and multiplies.
- `flight.js`: coordinated turns, load factor, autopilot. `drone.js`: quadcopter, network, training by backpropagation through the physics. `school.js`: the worker. `brain.js`: weights trained before, for slow devices.
- `sheet.svg`: the land drawn once as shapes, only loaded without WebGL2 or without scripts. Made by `lab/tools/home/registration/sheet.cjs`.
- Tools in `lab/tools/home/registration/`: `still.cjs` runs the page's own main.js in node and prints pictures of any moment with a hand port of the shader (when print.js changes, change it too), `opening.cjs` (timing and hairlines), `hands.cjs` (rough hands on the yoke), `learn.cjs` (the school).

## Values found by trying

- **Rest position of the plates:** 0.19 percent of the width of the land, 1.6 to 4 px, yellow left and up, blue right and down. In level flight yellow to coral stays between 0.4 and 3.7 px and never closes (48 brains). Half a pixel looked like a bad screen.
- **Wind:** 0.2 + 0.07 m/s2. With 0.27 + 0.10 the hairline closed now and then.
- **Letters:** pieces of one bar share their joints (mean of both ends), so a bar bends and never steps. While the brain learns every drone still carries its own piece as it can.
- **Each ink's formation leans with the turn its own plate sees** (0, 0.09, 0.18 s). This opens the name by 10 to 20 px in a hard roll. Before, all three followed the same turn and it opened by 3 to 5.
- **Horizon:** dots are printed whole, each takes its size once from the ground its cell covers. Yellow turns into dots while a field is 2.4 to 1.1 dots high, coral 2.0 to 0.7. Blue does not break up at all: its fields shrink with clean edges (3.2 to 2.0), because dark dots looked like crumbs. How much a blue field shrinks is worked out once, at its middle: worked out for every pixel, squares grew out of the distance as rounded loaves.
- **Start:** cell 4, 2 of the endless land, in low windows (under 500 px) 250 ft further, past three hair-thin slivers of fields. Chosen from 400 places by a score (nothing mirrored about the road, many colours) and then by eye on laptop and phone.
- **Lessons:** 80 a second. Learned after 2.6 s (half), 4.1 s (slowest of 48).
- **Two lines** only below a width of 0.64 of the height. A tablet gets the laptop poster upright.

## Dropped

- Blue as halftone: a row of dark crumbs under the horizon. Bank of 8.6 degrees in the S: too timid, the slip hardly showed. First S to a random side: to the left the slip cancels the rest position, so the first one goes right.
- A paper background behind the links: not needed, the shader masks the sheet 6 px above the words.
- Never dropping below one pixel per point on slow computers: a really slow one (under 24 pictures a second) still goes to 0.8, else it would get no help at all.

## Checked

- `check.mjs` ok, `sizes.mjs` without a problem at eight window sizes, turned from upright to side and back while it runs (state kept).
- Links in seven hard rolls: never less than 6.43 to 1 behind the words, 477 pictures each on laptop and phone.
- Horizon in level flight at 30 pictures a second: in the 56 px under the horizon no pixel jumps by more than 60 levels.
- Frames: 60 a second at 1440x900 @2 and on the phone size, longest 16.8 ms, while the computer was busy. Calm: 30 a second, 11 ms of script a second. While it rolls: 60. Never more than about 60, also on a 120 Hz screen.
- Slow computer (processor slowed 4 times): learned after 2.2 s, no step down. Fonts blocked: only the links change.
- Without WebGL2 (laptop, phone, side), with scripts removed, with one script missing, with the graphics context lost: name, sun, land and links are there. Context given back: the flight goes on where it was.
- Hidden tab: clock and loop stand still, and go on after. Reduced motion: one still picture, no loop, no worker.
- Rough hands, 300 flights: see `hands.cjs`. It always finds a road again.

## Weak

- Never seen on a real iPhone, in Safari or in Firefox. Time on the graphics card was not measured.
- While the hand holds a hard roll, the last letters lie over dark fields and are hard to read for that moment.
- On a screen with one pixel per point the dots of the horizon are only 4.5 px and look a little square.
- The gesture is not announced. Only the open hand of the mouse pointer hints at it.
