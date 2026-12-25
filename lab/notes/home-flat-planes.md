# flat-planes: a homepage option

An airline poster for a country that does not exist. Fourteen mesas stand in a desert of a few very large flat facets and spell ALEX KAMINETZKY from edge to edge; a high horizon with three flat bands of sky and hazy buttes closes the picture. The sun stands low behind the left edge, so tops are pale apricot, the cliffs towards us wine red, and long violet shadows fall to the lower right: they are the main drawing. No gradient, no texture, no outline, about seven inks at a time. Type: the letters are forty straight strokes with level tops; the two links are two smaller mesas in the foreground with plain words in Big Shoulders Display (condensed, straight sided, like the letters). Event: a network learns the relief while you watch, a small white aircraft with red wing tips flies circles over it, and in under five minutes a whole day passes.

## What happens

- 0 s: the name is there, folded from paper: every stroke low, blunt, turned, a little off its place.
- 0 to 3.2 s: 384 steps of gradient descent, 120 a second. Folds become cliffs, strokes slide into place, shadows grow with them. At about 2 s it looks finished, at 3.2 s it is exact to 0.2 px.
- Then: golden light until about 0:50, red with very long shadows at 1:20, dusk 1:45 to 2:05, morning from the right 2:25, a pale noon at 3:50, evening again at 4:44, and around.
- Finger or mouse button: what is under it is pressed flat, neighbours sink part of the way, shadows shorten. Letting go: the network learns the relief back in about half a second.

## The code (about 50 KB, 9 files, classic scripts in the head, the last line of the body draws, so the first painted picture is complete)

- `land.js`: letters as strokes (drawn as seen on the screen, then put on the ground: that is why they do not lean like a film title although the perspective is true), `layout()` for every window, hills and buttes (`COUNTRY`, drawn on the screen as fractions of the window), `country()` = the land as it should become, or with dice the blunt land to begin with, `facets()` = exact visible sides of one unit by convex clipping.
- `net.js`: the network. A unit is the lowest of its planes, the land is the highest unit. 5 planes for a stroke, 3 weights each. `step()` is one step: random points on the screen around the edges of every stroke, only the responsible plane is corrected (all planes that cut too deep if the unit is too low). The gradient is divided by a running 3x3 covariance per plane (Gauss-Newton).
- `light.js`: the day. `HOURS` (time, height and direction of the sun, inks), `DAY` (the inks), `paint()` (ink in the sun and ink in the shadow for one side).
- `flight.js`: the aircraft (convex parts), its pilot, its lights.
- `view.js`: sides with two inks, triangles, and shadow walls (silhouette edges drawn out away from the sun).
- `draw.js`: WebGL2 with the depth and stencil buffer. Everything in shadow ink, count shadow walls in the stencil, everything again in sun ink where the count is zero. The multisampling smooths edges, creases and shadows alike. No grid anywhere.
- `main.js`: clock, finger, sizes, iPhone strips, quality.

Tools in `lab/tools/home/flat-planes/`. In node: `still.mjs` (any moment as a picture without a browser, a ray caster over the page's own code), `learn.mjs`, `windows.mjs`, `finger.mjs`, `seeds.mjs`, `fly.mjs`. Through look.mjs: `opening.mjs`, `phone.mjs`, `states.mjs`, `touch.mjs`, `final.mjs`. `globalThis.PAGE` lets the tools read the state and set the time of day (`PAGE.time = 80`).

## What was tried and dropped

- Adam on the max of all units: strokes swapped, died or ran away, never finished. What works: every unit is asked for its own stroke, Gauss-Newton per plane, points drawn on the screen and not on the ground (the far ends of the letters are 300 m deep there), and a bias correction of the running covariance in the first steps (without it the first ten steps throw the planes across the picture; this one line made failures disappear).
- Waking dead planes, sharing gradients with the second lowest plane: made it worse, removed.
- A finger that punches a flat disc: convex strokes cannot have holes, they broke into slivers. Now the goal of a whole stroke is scaled down by its distance from the finger.
- Links as violet words on the land: during a day no ink keeps 4.5 to 1. On two mesas the words always lie on the lightest ink (shadows are kept off these two tops).
- S turns in three half circles: at a size where the aircraft can be seen they do not fit. On wide windows it flies an eight across the line of letters (S turns out and back, wings level over the line within 1 degree), on phones a turn around a point.
- An all white aircraft: invisible over the pale tops. Wing tips and fin are red now.
- Horizon at 35 degrees below the eye as in the brief: with a horizon in the picture that needs an extreme wide angle. It is about 30 degrees at the foot of the letters, through a shifted lens so that cliffs stay upright.
- A sun over the front left (cliffs towards us lit) and shadows straight to the right: letters lost their dark edge. Sun behind left is better.

## Values found by trying

Rate .008 to .098 over the opening, look (how near the edges the points lie) 1.3 down to .25, 24 points per stroke (48 while it is wrong), KEEP .9. Finger rate .05, back .06. Seed 10 for the dice (calm opening, readable first frame). CLIFF slope 4. Sun 7.5 degrees at the start.

## What was checked

- Learning, node: 160 beginnings at 1440x900, 390x844, 844x390, 360x640, 2560x1440, 768x1024 with 40 strokes each: 2 of 6400 strokes not exact after 384 steps; with the page's own seed 60 random windows, all exact (worst corner 0.85 px). If a corner is more than 2 px off at the end the known good weights take over (never seen in the browser). About 0.4 ms a step on this laptop, so 0.15 s of computing in all; that is why there is no worker, it runs in slices between the pictures.
- Finger, node: 20 random drags each on laptop and phone, every stroke back within 0.5 px after 100 to 150 steps.
- Flight, node: 52 knots, wind 4 knots across the line, radius 94 m, bank 32 to 42 degrees (steepest with the wind from behind), level over the line, 22 s a circle. Lights: from sunset to sunrise, red left, green right, white tail, each only in its own sector (110 degrees from the nose).
- Browser (headless Chrome): 60 pictures a second in the opening, worst 17 ms, also at a quarter of the processor speed on a phone size; calm 30 pictures a second; hidden tab stops the clock; resizing in the opening keeps the state; keyboard focus and hover; reduced motion with fonts blocked.

## Weak, honestly

- It is close to the title of an old adventure film. The dark front and the long shadows make it land, but the first association may be "3D letters".
- The aircraft is small (24 to 60 px span) and, edge on in a bank, for moments a smear. Over the pale tops it is easy to miss. On wide windows it is outside the picture for about a tenth of the time.
- For the aircraft the land is a model landscape: it flies about 20 m above the ground at its own scale. S turns are flown at 180 to 300 m; there it would be above the horizon of the picture and its shadow out of sight.
- Noon is the plainest quarter of the day.
- Only seen in headless Chrome. Safari, a real iPhone and Firefox are to be done, above all the antialiasing with stencil and the strips behind the bars.
