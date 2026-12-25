# long-exposure

A photograph taken in the last blue of dusk, the shutter still open. The lower third is a still lake, the horizon a straight line, a low black ridge with firs on the right, far hills in mauve on the left, a jetty at the left edge. The light comes from the warm rim behind the hills; above it the sky goes through teal to deep blue, and the stars have already drawn short arcs around the pole. The name stands in the sky in one flowing hand, about 62 percent of the width, in the warm white of a lamp, and again in the water, broken by ripples. A small drone learns to fly, falls into the lake twice, and then writes it. Under the picture, like a caption, one quiet line in Libre Franklin: the name, LinkedIn, GitHub.

## What happens

| seconds | |
|---|---|
| 0 | The finished picture. (The SVG print in the HTML is there before JavaScript, the real one fades in over it.) |
| 0.9 to 2.8 | The newborn drone hops off the jetty under the name and falls into the water. The name stays in the sky all the time. |
| 2.8 to 6.2 | New film. Nearly the whole name, then it loses the line and falls. From about 3.7 on "Alex Kam" can be read. |
| 6.2 to 10.6 | New film. The signature by the fully trained brain: 54 s of real flight in 4 s. The lamp goes out where a pen lifts; the bar of the t and the dot of the i come last, like in handwriting. |
| after | The drone flies home and lands. The shutter stays open: arcs grow, the lake moves. After 62 s it fades and signs again, never exactly the same. |

The dot of the i lands on the pole star, so the whole sky turns around the dot of the i. (Polaris is put exactly on the pole for this. In the real sky it is off by about two thirds of a degree.)

Gesture: a drag is a line for the drone. It comes at once and flies it, bounded by its physics; 2.4 s after the last line the name is written again. A line on the water is taken as the reflection, and the drone flies above it. A tap asks for one more star: a small ring appears at once, the drone goes there and hovers with the lamp on, on the same film, so the name stays. During the opening a tap skips to the signature.

## Code (`lab/public/home/long-exposure/`)

- `main.js` the show: scenes PRINT, FIRST, SECOND, THIRD, CALM, FADE and DRAW, light on film, gesture, resize, frame loop.
- `film.js` WebGL2: floating point exposure, three soft copies for the glow, film curve, the sky, the lake (26 waves, 11 samples of the mirror picture), jetty, drone.
- `name.js` the lettering: knots and Hobby's curves, lamp dimming (fifth number of a knot: 1 is nearly out, OFF is out, below zero is brighter), the bar and the dot, and the speed plan.
- `place.js` composition for wide and upright windows. `look.js` colours. `sky.js` stars. `shore.js` ridge and trees.
- `drone.js` planar quadcopter (gravity, two motors, drag, gusts), the network (11 inputs, 24 hidden, 2 outputs, 360 weights) and backpropagation through time. `flights.js` what it flies and how a flight is judged. `school.js` the worker. `shelf.js` brains trained before, for slow devices. `chase.js` the gesture without a screen.
- `index.html` contains the SVG print and the icon, written by `lab/tools/home/long-exposure/make-print.mjs`.

After a change of the lettering run, in this order: `make-shelf.mjs` (about 40 s of computing, through quiet.local.mjs), `make-print.mjs`, `school.test.mjs`, `chase.test.mjs`. If the width of the name changes, x1 in `place.js`, the numbers 1669, 834.5, 1214, 607 in `page.css` and the two viewBoxes in `make-print.mjs` go with it.

## Second round: changed

- t and i: the t had its bar joined to the z and read as a d or an l. Now a clear upright, a separate bar a little brighter than the rest, and a real dot.
- The first hop happens under the finished name instead of on an empty film. That took away the longest gap without a name, and the joke is better. The judge of the first flight now wants a hop that stays below the letters.
- A faint star arc could sit on the e of Alex and make it "Aléx". Stars are nearly out in that one spot.
- The lamp lights the belly of the drone, and the planks keep the light they have had as long as the shutter is open.
- Tap: was "sign again", is now one more star. The lamp of the gesture goes on only when the drone rests at the beginning of the line, so lines no longer begin with a hook (worst error for a flick 21 cm, now 10).
- In the calm the stars are laid on the film five times a second instead of thirty.

## Tried and dropped

- The bar of the t right after its upright, and lifting the lamp between e and t: both read well, but bar and dot at the end are what a hand does, and the joined e and t keep the flow.
- The lake on a plate of its own in 1.25 pixels to the CSS pixel: saved less than half a millisecond a picture on a 2x laptop, nothing elsewhere. Not worth the code.
