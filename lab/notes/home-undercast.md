# undercast

**The picture in five sentences.** We fly 570 ft over a sea of cloud at sunset, the horizon a little above the middle, five snowy
mountains standing out of the cloud like islands. The Sun is 3 degrees high, to the right, small and warm, and the tops of the cloud
catch its last light while the valleys are already blue and violet. The sky goes from apricot through rose and mauve to deep blue with
one evening star. Warm lights bump about in the cloud, because a fleet of drones is learning to fly in there, and as soon as it can,
it rises in fourteen streams and writes ALEX KAMINETZKY in even rows of warm white lamps. After that nothing happens but flight: the
clouds pass, the name breathes in light wind, and now and then it becomes a small jet and comes back.

Two makers: the first built nearly everything and left no notes, the second (these notes) did the last round.

## How the code is organised (lab/public/home/undercast/)

- `index.html`: head, styles, the painted first picture, name, links. The first picture is an SVG sky with Sun and mountains (sharp)
  and `<canvas id="soft">`: the real clouds of the first frame as 176 x 42 coloured cells (72 x 52 upright) in 64 colours, written as
  text into the page (12 KB) and enlarged by an inline script with a cubic filter, before the first paint. Without scripts the SVG
  shows rows of flat round tops instead.
- `main.js`: window, time, quality steps, worker, hands, iPhone strip. `stage.js`: where things stand in every window, the lamps' size,
  and the frame that carries the name ahead of the aircraft.
- `flight.js`: the aircraft (128 kt true, coordinated turns, load factor, autopilot). `hud.js`: the display while somebody flies.
- `brain.js`, `learn.js`: the network (7 inputs, 48 neurons, 2 throttles) and its lessons (backpropagation through the flight, Adam) in
  a worker. `spare.js`: weights trained before, for browsers where that fails. `fleet.js`: the drones, all flown by that network.
  `letters.js`, `jet.js`: places of the lamps.
- `view.js`, `shaders.js`, `gpu.js`, `sky.js`: the picture. A map of the cloud tops in five levels round the aircraft, with the height
  of the shadow in it; rays that march through the cloud near us and find a surface far away; a quarter of the pixels each time, put
  together over time; sky, mountains, lamps, film.
- `plain.js`: the name in lamps on a plain canvas over the painted evening, when there is no WebGL2.

Tests in lab/tools/home/undercast/: `learn-test.mjs`, `fleet-test.mjs`, `flight-test.mjs`. Generators: `poster.mjs` (SVG), then
`soft.mjs` (cells), `spare.mjs` (weights). `soft.mjs` has to run again whenever the first frame changes (place, height, course, colours).

## What the last round changed, and why

- **Pixels in the clouds.** Five causes. The clamp of the old picture against the new one worked on whole coarse pixels, so dark edges
  became little squares: all weights now fade to zero at the edge of their window, the old picture is read with a sharp cubic filter,
  and it is pulled towards the allowed range by a quarter each frame, not cut. The finest map had 6 m cells: now 3 m. At the horizon a
  ray hit a thin hill and the next one missed it: the volume now ends at 3.4 to 5.6 km (it was 4.8 to 7.6), the surface fades in, and
  far away the past counts for more. 130,000 rays instead of 80,000 on a laptop.
  And a fine mesh showed on lit slopes for a moment, whenever the regular noise of the rays fell into step with the flight: the noise is a
  hash with a golden-ratio step in time now (`CLOUD` in shaders.js).
- **Maroon stains** in dark holes: sunlit haze was drawn in the shade. Near us the haze is in the shade now.
- **The name**: 81 percent of the width (was 72), a little higher where the sky is darker, lamps wider and brighter, halo half as wide.
  A lamp is never thinner than half a canvas pixel, so there is nothing to moire.
- **First frame**: see `#soft` above. The first eight real frames are drawn out of sight (they are full of grain), then the picture
  comes into focus over 0.9 s.
- **Learning**: nine drones of each letter take lessons (was six), hop higher, have larger lamps; the others wait below and glow.
- **Speed**: the drones' clock 1.4 (was 1.5), longer climbs. Fastest 29 percent of the window's width a second, was 34.
- **Cost**: maps are made in four parts, so no frame waits for all of it; a change of quality keeps the picture; tanh by a rational
  function (four digits): 1278 drones cost 40 ms of work a second instead of 160.
- **Words at the foot**: never less than about 4.9 to 1, also with the nose up and the bright sky behind them.
- **Fixed**: with reduced motion the name was a vertical line of lamps; after a lost and restored context the painted name stayed on
  top; after turning the phone upright the Sun was out of the picture (the autopilot now turns to the new course).
- The lazy S of the autopilot is half as wide, so that the horizon is never more than 1.3 degrees off level.

## Tried and dropped

- Finer noise (104 to 160 cells instead of 80): hardly visible, two to eight times the time at the start.
- Reading the maps a little beside the place, at random, to hide their grid: grit on every edge.
- Taking the nearest distance for a whole block when the old picture is moved: the little squares came from there too.
- A name of 72 percent with a wide halo: pale on peach.
- Strong glow under the drones during the lessons: a flat yellow band.

## State (for whoever goes on)

The page on disk runs. After the change of the noise it was drawn offline with the page's own shaders and is clean; the last look in the
browser (opening, gesture, final pictures) comes after that change. Test files: scratchpad `home/undercast/look9.mjs` (the whole visit),
`look7.mjs` (jet, hidden tab, turned phone, lost context), `look8.mjs` (slow), `metal/fly.mjs` (the page's shaders without a browser).

## Checked

See the summary of the round; in short: 8 whole visits for each of three windows in node (all drones arrive, none lost after rough
flying), 24 brains (all good, after 0.21 s of work at the latest), the aircraft with rough hands, contrast of the words in eight extreme
attitudes, eight window sizes, a slow computer, 3 pixels a point, hidden tab, turned phone, lost context, reduced motion, no WebGL, no
fonts.

## What is not perfect

- Never seen on a real phone or in Safari or Firefox. The time of the GPU was only measured on an M3 Pro.
- The name is written after about five seconds. Before that only the small line at the foot says it.
- In a steep turn the ends of the name leave the window, because it leans and lags; it is back about two seconds after.
- The far half of the cloud (beyond 5 km) is a drawn surface and looks a little flatter than the near half.
- A thin dark or light edge very near to us can still show a trace of steps for a moment while the aircraft turns.
