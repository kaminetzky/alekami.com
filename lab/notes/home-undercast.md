# undercast

**The picture in five sentences.** We fly 570 ft over a sea of cloud at sunset, the horizon a little above the middle, snowy
mountains standing out of the cloud like islands. The Sun is 3 degrees high, to the right, small and warm, and the tops of the cloud
catch its last light while the valleys are already blue and violet. The sky goes from apricot through rose and mauve to deep blue with
one evening star. Warm lights bump about in the cloud, because a fleet of drones is learning to fly in there, and as soon as it can,
it rises in fourteen streams and writes ALEX KAMINETZKY in even rows of warm white lamps. After that nothing happens but flight: the
clouds pass, the name breathes in light wind, and now and then it becomes a small jet and comes back.

Three makers so far: the first built nearly everything, the second and the third each did a round, both noted below.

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

Tests in lab/tools/home/undercast/: `learn-test.mjs`, `fleet-test.mjs`, `flight-test.mjs`, `name-test.mjs` (is the name ever outside of the
window), `watch-test.mjs` (quality steps on screens of all rates). Generators: `poster.mjs` (SVG), then
`soft.mjs` (cells), `spare.mjs` (weights). `soft.mjs` has to run again whenever the first frame changes (place, height, course, colours).

## The round of Dec 28: from the critics' notes

- **The name never leaves the window** (stage.js, `createFrame`). The frame that carries it follows heading, pitch, bank and place with
  springs, and the place is then held inside a margin of 13 px on phones and up to 40 px on laptops: softly at first (tanh), and where
  the leaning name does not fit, the fleet pulls ahead until it does (1.08 times the distance on a laptop, 1.59 on a phone on its side).
  With the nose down in a steep turn there is hardly any sky in the window: then the lamps stand before the cloud and are not swallowed
  by it (`uLow` in LAMP_V: who has left the cloud never goes back into it).
- **The name on phones** has 11 rows on the width of 8 (it was thinner and lower), lamps .195 of their distance wide, 88 percent of the
  width in the layout and about 92 as drawn (the plane it hangs in leans, so it is a little nearer). Lamps are warm white now; their middle used to end up neutral white.
- **The cloud is a country, not a quilt**: banks of 1.5 and 3.7 km (`bank` in DECK) make places that are high, steep and dark in front, and
  others that are low and smooth. Far off, small puffs fade into the wide forms, shadows get softer, contrast goes down. In the shade
  slopes that see the glow are lighter, so nothing is flat. Tops are capped at 98 m (`cap`): we fly at 175, and tops nearer than about
  70 m were a blur.
- **The start place** (`L.start`): 60 random places were flown for 175 s offline for each kind of window and scored; laptop
  [17668, 29119], phone [17185, -9037].
- **Shadow samples** towards the Sun get softer and coarser the farther out they are: hard ones left grain on half-lit puffs. It also shows
  more forms in the shade, at no cost.
- **Mountains** are darker, stand in the haze at their feet, and drift only a little with the flight (`k` in view.js): we never arrive.
  The curvature of the Earth had the wrong sign for them.
- **Foot of the picture**: violet dusk instead of brown, and the last sunlight fades towards us (`dusk`).
- **Lessons**: five drones a letter instead of nine, hops of 1 to 8 m above the tops, so that the lights stand against the sky and the
  mountains and not only on bright cloud, and one that comes down lights up the cloud for a moment. Their light
  is amber and has an upper limit (`DEEP`), so many together do not make a yellow stain. The finished name shines a little on the cloud
  below it, only where the Sun does not (`pool`).
- **Words**: links 21.6 px on a laptop and 29 px on phones, in line with the ends of the name. The small name goes away over 1.2 s when
  the large one stands, and is back in .4 s when it is a jet, or down in the cloud, or a painted picture is all there is.
- **The display while flying** has no scale for the bank any more, only a ladder within 7.5 degrees and two numbers on large windows. The
  line lies on the horizon of the cloud, dip included (sqrt(2h/R)).
- **Quality steps** look at the mean gap of the frames: 75, 90, 100, 144 and 165 Hz were taken for slow computers before. They also lower
  the pixel ratio now.
- **Black frames** while a window changes: the canvas is only resized when its size really changes, and is drawn in the same frame.
- **Thin dark lines** along lit rims of near clouds: the sharp filter that reads the old picture undershoots at hard edges, and the past
  kept it. The value now stays between the smallest and the largest of the five that it is made of (`before` in shaders.js).
- **Painted mountains** run out at both ends and fade earlier at the foot: they looked cut out in the first half second.
- **When the shader is refused**, the painted evening with the painted name stays. The font no longer holds up the first picture;
  until it is there, Verdana at 95 percent takes the same room.

Not done: the noise is still made all at once at the start, nobody could measure whether a phone minds. Refused: a Sun that goes on sinking over minutes (it would change the composition and colours that were asked to stay).

## What the round before changed, and why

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

## To draw it without a browser

`film.mjs`, `var.sh` and `scan.mjs` in the scratchpad (`home/undercast/metal/`) turn the page's own shaders into Metal and fly the page's own
flight, frame and fleet: a picture takes less than a second and looks the same as in Chrome. `sources2.sh` there makes the pictures that
`poster.mjs` and `soft.mjs` need; both have to run again when the first frame changes (place, height, course, colours, deck).

## Checked

- Node: the name in eight windows with 21 ways to fly each: never nearer than 12.7 px to an edge. Three windows, 6 visits each: all
  drones arrive, none lost after rough flying, brain good after 1.55 s (slowest 1.75), name standing after 4.6 to 5.4 s. Aircraft: nine
  checks. Quality steps on seven screen rates: a quick computer stays on the best step on all of them.
- Browser: eight sizes without a PROBLEM, reduced motion, CPU four times slower (60 fps, best step), fonts blocked, WebGL off, a shader
  that the driver refuses, hidden tab (stops), a window made smaller in 12 steps (no empty frame after a change), a phone turned
  both ways, a lost and restored context, the jet and back. 59.5 to 60 fps where it was measured, on a machine that was busy with
  other work.
- Contrast of the words in eight extreme attitudes for three windows: 5.7 to 1 at worst.
- GPU on an M3 Pro (offline, machine busy): clouds 3.6 ms on a laptop, 1.8 ms on a phone's window; about 4.8 ms for a whole frame, 30 a
  second when calm. Page: 145 KB in 17 requests with the font.

## What is not perfect

- Never seen on a real phone, nor in Safari or Firefox. The noise takes 26 ms of the GPU at the start on an M3 Pro; on an old phone that
  may be a few tenths of a second, all at once (a guess, not measured).
- The large name stands after about five and a half seconds. Before that only the small line at the foot says it.
- In a steep turn with the nose down white lamps stand before sunlit cloud: complete, but paler than in the sky.
- After the first minute there are smoother stretches (75 to 130 s on a laptop) that are less grand than the opening.
- The lessons are small: some sixty lights hop for about a second and a half, and the amber they leave in the cloud is faint.
- Very near cloud (after a dive) has no detail finer than about 3 m and looks soft.
