# inversion

The name stands on the horizon of the sea like a far city, in front of an enormous setting sun, torn into floating slices by layers of warm and cold air, until gradient descent finds the temperatures that make it whole.

## The picture in five sentences

1. Composition: a very long lens over a calm sea, horizon at 70 percent of the height; the sun is 430 px wide and stands on the left third, exactly behind the gap between ALEX and KAMINETZKY, its path of light runs down the water below it, the links lie at the lower right where the sea is dark, and the upper right stays empty.
2. Light: everything is flat; the only light is the sun, cut by real bands, and its broken path.
3. Colours: hot coral sky, rosier above, sun pale yellow to orange, city deep plum, sea redder plum; the whole table moves through rose and mauve to slate as the sun goes.
4. Type: a narrow heavy skyline drawn from straight strokes (every capital of the name allows it), upright sides on whole pixels, because a mirage moves things only up and down; the links are set in Big Shoulders, a face made for Chicago's skyline.
5. Event: the name is torn, and in about three seconds the air is put right, from the feet to the roofs, like a lens coming into focus.

Upright phones: ALEX over KAMINETZKY with a band of sun between them, sun as wide as the screen, the path of light in the middle, one link on either side of it.

## What happens when

| Time | What |
| --- | --- |
| 0 | First frame: complete picture, name torn but readable, different every visit |
| 0.5 to 3.8 s | The real training steps, shown at equal change of picture per second; at about 2.5 s it is practically whole |
| 9 to 18 s | A Cessna 172, 26 px long on a laptop, flies from left to right and crosses the disc in about 2.5 s |
| 0 to 164 s | The sun sinks at its true speed (15.04 arcseconds a second); colours follow |
| about 160 s | The last slice turns green for about one second, in the gap between the two words |
| to 210 s | Dusk, then the same thing backwards as a sunrise, and so on for ever, with slow turns |

Gesture: drag up or down (or arrow keys) is the altitude of the eye, from 14 m to 290 m. The horizon falls and rises, the sun rises and sets again with it, the city sinks behind the sea, and the air comes apart because it only fits at one height. Let go and it settles in about two seconds.

## What is real

- `air.js`: rays through air whose temperature depends on height, over the curved earth, in the paraxial form `z'' = 1/R - (n-1)/T (dT/dz + g/Rgas)`. The sea is laid flat. Air is a table every 25 cm up to 320 m, steps of 500 m. Above that Bennett's formula adds the rest of the atmosphere. One ray per CSS pixel of height.
- One unit is always the same angle (sun = 430 units = 0.533 degrees, so 4.46 arcseconds). A layout only says how many pixels a unit is, so what is learnt holds for every window size.
- Eye at 194 m (636 ft), city 72 km away and 190 units tall, about 290 m: a real skyline. Tall layout: 128 m and 58.5 km.
- What is learnt: 29 temperatures, 7 m apart (B-splines). What is given: water 2.2 K warmer than the air (mirrors the feet) and a few thin layers under the eye whose gradient is 1.2 times the neutral one (0.135 K per metre); these cut the sun. Light that stays too low for more than about 7 to 11 km longer than normal is lost in the haze: that is why the bands show sky.
- Loss: difference between the height each row sees and the height it would see on a quiet evening. Gradient: exact adjoint through the ray tracing (checked against finite differences, equal to eight digits). Adam, 510 steps, about 0.15 to 0.3 s in a worker on a laptop. The weights of the rows move up from feet to roofs.
- The green flash: green light bent 16 arcseconds more than red.
- The forecast: rows between the roofs and the eye see no letters, so nothing tells the top seven temperatures what to be, and the bands in the sun came out different every time. In the wide layout they are pulled to a forecast that gives beautiful bands.

Simplified on purpose: the sun goes straight down, as at the equator; at dusk and in full light it slows down and turns round, which it never does; the plane is drawn without refraction; when the eye leaves its height the learnt temperatures also go back towards the torn ones (physically: a different piece of air), because the learnt air alone was too tame there; the haze is a threshold, not a transfer calculation; waves in the layers are two sines in temperature, about ten times faster than real ones.

## Files (`lab/public/home/inversion/`)

- `air.js` rays and gradients. `scene.js` the two arrangements, the weather, layout, waves. `school.js` training, the torn start, the check. `worker.js` three lines. `spare.js` temperatures trained before (used with reduced motion, after turning the phone until the new layout has learnt, and when training fails, is worse than 3 units or takes over 5 s).
- `letters.js` the letters as polygons and an exact rasteriser. The name is a texture as wide as the canvas and 1024 rows high; a mirage never needs filtering sideways.
- `colour.js` the evening as a table: six moments, eleven colours each.
- `draw.js` one fragment shader. Per row a texel: height on the city, direction in the sky, distance to the water, extra kilometres. Four samples in height per pixel.
- `main.js` time, gesture, sizes, links, iPhone strips. `globalThis.inversion.set(seconds)` jumps in the evening, `.get()` tells the state; for tests.

Tools: `lab/tools/home/inversion/spare.mjs` trains 120 times per layout, prints the misses and writes `spare.js`. Run it after every change in `scene.js`, `air.js` or `school.js`, twice if the bands changed, because the torn start is built around the spare air. Stills without a browser: `still.mjs` in the scratch folder `home/inversion/` (a node copy of the shader; keep in mind it may lag behind `draw.js`).

## Tried and dropped

- Links at the lower left as in the brief: the path of light runs through there. They went to the right on wide screens and to both sides of the path on phones.
- Sun in the middle: letters hide the last slice and the green flash. Behind the word gap both are seen.
- Strong layers of a few kelvin: they duplicate the roofs and the learning gets stuck. Neutral layers are gentler, thicker to the eye and leave the letters alone.
- Learning without smoothing or clipping: one start in two ended with a tear. With a hold between neighbouring temperatures that is let go late, all of them end well.
- A wild start (28 units of error): beautiful, but the name could not be read. Now about 8 to 15.
- Lights in the city at dusk, a glow round the sun: not needed.
