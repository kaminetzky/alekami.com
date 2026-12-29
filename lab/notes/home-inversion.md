# inversion

The name stands on the horizon of the sea like a far city, in front of an enormous setting sun, torn into floating slices by layers of warm and cold air, until gradient descent finds the temperatures that make it whole.

## The picture in five sentences

1. Composition: a very long lens over a calm sea, horizon at 70 percent of the height; the sun is 430 px wide and stands on the left third, exactly behind the gap between ALEX and KAMINETZKY, its light runs down the water below it, the links lie at the lower right where the sea is dark, and the upper right stays empty.
2. Light: everything is flat; the only light is the sun, cut by real bands, and its path on the water, which starts as wide as the sun and shows the dark city standing in it.
3. Colours: hot coral sky, rosier above, sun pale yellow to orange, city deep plum, sea redder plum; the whole table moves through rose and mauve to slate as the sun goes.
4. Type: a narrow heavy skyline drawn from straight strokes (every capital of the name allows it), upright sides on whole pixels, because a mirage moves things only up and down; the links are set in Big Shoulders, a face made for Chicago's skyline.
5. Event: the name is torn, and in about three seconds the air is put right, from the feet to the roofs, like a lens coming into focus.

Upright phones: ALEX over KAMINETZKY, the round sun rises 50 px over ALEX, its striped lower half lies between the two words, the path of light runs down the middle with one link on either side of it.

## What happens when

| Time | What |
| --- | --- |
| 0 | First frame: complete picture, name torn into a few thick slices but readable at once; one of 17 stored starts (19 on upright screens), at random |
| 0.25 to 3.15 s | The real training steps, shown at equal change of picture per second; half of the way at about 1.5 s, practically whole at 2.3 s |
| 8.2 s | A Cessna 172 seen from its side, 32 px long on a laptop, 26 on a phone, comes in from the left; it crosses the sun in 2.4 s and is gone at 16.5 s (laptop) or 11.2 s (phone) |
| 0 to 163 s (phone 191 s) | The sun sinks at its true speed (15.04 arcseconds a second); colours follow |
| then | The last slice turns green for about one second |
| to 208 s (phone 245 s) | Dusk, then the same thing backwards as a sunrise, and so on for ever, with slow turns |

Always: the lowest strip, where the warm water turns the feet upside down, trembles and drifts sideways; dashes of light grow and shrink on the swells.

Gesture: drag up or down (or arrow keys) is the altitude of the eye, from 14 m to 290 m. Down: the sea rises (up to 121 px on a laptop), the city sinks behind it and turns into its own mirror image. Up: the sea falls (37 px), the sun comes out of the layers and is round, the city is sliced. Let go and it settles in about two seconds.

## What is real

- `air.js`: rays through air whose temperature depends on height, over the curved earth, in the paraxial form `z'' = 1/R - (n-1)/T (dT/dz + g/Rgas)`. The sea is laid flat. Air is a table every 25 cm up to 320 m. Above that Bennett's formula adds the rest of the atmosphere.
- Warm water under cooler air: an inferior mirage, the feet are seen a second time upside down below a fold. An eye above thin warm layers that looks through them at a flat angle: the mock mirage of the setting sun, with bands and a cut off top. Both are what really happens, and both come out of the same rays.
- A step of a ray takes the mean bending over all heights it crosses, so energy is kept exactly. 400 m steps are then as good as 20 m steps (0.02 units off). Before, light jumped over thin layers and the edge of the sun was a saw. The learning walks 250 m with the bending taken in the middle of the step; its gradient agrees with finite differences to 1e-4 or better.
- One unit is always the same angle (sun = 430 units = 0.533 degrees, so 4.46 arcseconds). A layout only says how many pixels a unit is, so what is learnt holds for every window size.
- Eye at 194 m (636 ft), city 72 km away and 190 units tall, about 290 m: a real skyline. Tall layout: 128 m and 58.5 km.
- What is learnt: 29 temperatures, 7 m apart (B-splines). What is given: water 2.2 K warmer than the air and a few thin layers under the eye whose gradient is 1.2 times the neutral one (0.135 K per metre); these cut the sun. Light that stays too low for more than 9 km longer than normal is lost in the haze: that is why the bands show sky.
- Loss: difference between the height each row sees and the height it would see on a quiet evening. Adam, 390 steps in a worker: 0.3 s on this laptop when it has some air, up to 1.1 s when it is very busy. The weights of the rows move up from feet to roofs.
- The torn start is a stored air (`starts.js`), the learning that follows is real and starts from it. The starts were found offline and then chosen by eye, see "The torn starts".
- The aeroplane: 12 km away, about as high as the eye, 90 knots, exactly from its side, true proportions (8.28 m long, 2.72 m high), light through the cabin windows.
- The path of light: near the horizon it is as wide as the visible part of the sun (chord), further down it thins out. For the first 60 units the city above it stands in it as dark columns.
- The green flash: green light bent 16 arcseconds more than red.

Simplified on purpose: the sun goes straight down, as at the equator; at dusk and in full light it slows down and turns round, which it never does; the plane is drawn without refraction; the horizon moves by half of the true amount when the eye climbs, as if the camera tilted along; when the eye leaves its height the air goes back towards the torn one, and above the layers these fade (physically: a different piece of air); the haze is a threshold, not a transfer calculation; the sideways drift of the shimmer at the feet is noise in the shader, 2.2 units high; the path gets narrower towards us by design (real glitter keeps its width and only gets rarer), and on phones it keeps clear of the links.

## Files (`lab/public/home/inversion/`)

- `air.js` rays and gradients. `scene.js` the two arrangements, the weather, layout, waves. `school.js` training and the check. `worker.js` three lines. `starts.js` the torn airs the page opens with, made by a tool, never by hand. `spare.js` temperatures trained before (used with reduced motion, after turning the phone until the new layout has learnt, and when training fails, is worse than 3 units or takes over 5 s).
- `rows.js` what every row of the window sees: a ray every sixth row, every row where the picture bends (about 300 rays a frame). Also where the water begins and how far the horizon moves. `hush()` finds the slices over the roofs that are too thin to be seen and tells the shader to leave them out.
- `letters.js` the letters as polygons and an exact rasteriser. The name is a texture as wide as the canvas and 1024 rows high; a mirage never needs filtering sideways.
- `colour.js` the evening as a table: six moments, eleven colours each.
- `draw.js` one fragment shader and the aeroplane. Four samples in height per pixel that share their ends, so ten table reads.
- `main.js` time, gesture, sizes, links, iPhone strips. `globalThis.inversion.set(seconds)` jumps in the evening, `.get()` tells the state; for tests.

Tools: `lab/tools/home/inversion/spare.mjs` trains 40 times per layout, prints the misses and writes `spare.js`. Run it (through `quiet.local.mjs run`) after every change of the layers, the eye or the learning, twice if the bands changed, because the starts are found around the spare air. After that the starts must be found again too.

`lab/tools/home/inversion/starts.mjs`: `find` looks for starts, `way` plays the learning that follows (60 pictures a second, two window sizes) and counts what is seen on the way, `way page wide all` does that for the starts the page has, `keep` writes `starts.js` from the numbers one has chosen. `find` and `way ... all` go through the queue.

Stills without a browser: `r3/still.mjs` and `r3/conf.mjs` in the scratch folder `home/inversion/`, a node copy of the shader that uses the page's own rays, letters and colours. `r3/big.mjs` and `r3/sheet.mjs` make sheets of many starts, `r3/film.mjs` a strip of one opening, `r3/open.mjs` is the browser script that opens the page with every stored start in turn.

## The torn starts

- What was wrong before: a start was random and only the middle of the letters counted. In one of two on the laptop the roof bars of T, E and Z were squeezed away (T read as I), and thin dashed lines hung over the roofs.
- Now: 170 climbs for the wide layout, 210 for the tall one (each: best of 14 random airs, then 130 small changes, each kept only if the picture gets better), about 60 different ones looked at by eye, 18 and 19 kept. One of the 18 went out later: its name lay in five strips and could only be read after a second.
- Hard conditions, checked in four windows (1440x900, 844x390 with notch, 2560x1440, 1280x640; or 390x844, 360x640, 768x1024, 430x932) and at 0, 0.3, 0.7 and 1.2 s of the waves: roof bars at least 60 percent of their thickness, foot bar of E and L upright under the stem at least 40 percent (without it E reads as F), every slice over the roofs at least 6 px or not there.
- What the climb likes besides: 4 to 6 slices, gaps of 5 px or more, one or two thick slices floating over the roofs in three of four climbs, no hairlines inside the letters, calm slanted sides, the largest slice not upside down, feet that are off by about 13 units.
- By eye I left out: starts where E still reads as F, hairlines in the sun, a crack of 1 px, and starts whose roofs snap by more than 20 px on the way.
- On the way to the calm picture `hush()` in `rows.js` watches every picture: a slice over the largest one of its line is not drawn below 5 px, is trimmed at both ends below 8 px, and never leaves less than 2.5 px. So a slice that is closing is seen between 5 and 2.5 px for a few pictures; going out at 5 px in one blow looked like a lamp being switched off. Under the largest slice only hairs below 2.5 px go, except in the lowest strip, where the feet tremble. Rows that are squeezed flat belong to the edge of their slice, because where the air turns round, one sample of the shader still catches a hair of ink. ALEX on upright screens is guarded above and below.
- The haze has a sharp edge now (8.9 to 9.1 km, before 8.6 to 9.4): the wide one drew pale half transparent strips. The calm picture did not change.

## Values found by trying

- Bands on the phone: rows 240, 224, 208, 194 with thickness 8, 6, 4.5, 3. Thicker layers swallow so much sky that the sun jumps in width from stripe to stripe (it looked like a pot under a lid).
- Sun starts at 366 on the phone: a dome over ALEX for the first half minute and stripes in the gap. Lower gives wider stripes but no dome.
- The path of light on the phone narrows evenly from 222 to 88 units half width over the first 165 units. With a smooth step it had a waist like a wine glass.
- Swells 2.4 units apart at the horizon, 10 at the lower edge; a dash fills at most 80 percent of its swell, so there is never a slab.
- Letter gaps at 1440: 6 to 11 px, ET 9, TZ 10 (before 5). On 390 px never under 2.3 (diagonals) and 3.7 (upright sides).

## Tried and dropped

- Links at the lower left as in the brief: the path of light runs through there.
- Sun in the middle: letters hide the last slice and the green flash.
- Strong layers of a few kelvin: they duplicate the roofs and the learning gets stuck. Neutral layers are gentler, thicker to the eye and leave the letters alone.
- Learning without smoothing or clipping: one start in two ended with a tear. With a hold between neighbouring temperatures that is let go late, all of them end well.
- A start chosen only by its mean error: half of them could not be read on a phone. A start searched for on every visit (up to 60 random airs, 35 ms): see "The torn starts".
- Learning with 450 m steps: a third faster, but the phone ends 1.6 units off instead of 0.45.
- The aeroplane at 45 degrees from behind: read as a helicopter by everybody.
- A soft fade of squeezed slices, and of the slices over the roofs during a small climb: looked like a loading fault, a pale half transparent strip. They end with a hard edge now.
- Closing the strip of sky under the feet, as physics would have it for a city that stands on the water: then E, L and Z grow a thicker foot and nobody sees the mirror image. It stays, 5 px high on a laptop, and is a little wider in small windows so that it is never a hairline.
- Lights in the city at dusk, a glow round the sun, birds: not needed.

## Special cases

- Reduced motion: one still picture, name whole, clock at 16 s, no aeroplane, no gesture, no worker.
- No WebGL, or a script that breaks: the h1 in Big Shoulders stands on a sea of plain CSS. Without the web font it is the narrowest heavy face the device owns ("Narrow" in `style.css`: local faces only), and where there is none, an ordinary heavy face at 68 percent of its size ("Wide").
- KAMINETZKY is 4.36 em wide in Big Shoulders, 3.84 in DIN Condensed, 4.84 in Impact, 5.32 in Arial Narrow Bold. Upright the h1 is 17vw, which fits all of them; 27vw, as before, cut the name off on every phone. Without the class `js` the margin comes from the style sheet again, because nobody measures it any more when the window changes.
- Slow line: the plain name fades in 0.75 s after the first paint if the scripts are not there yet. The links stand at once where they will be with the picture: `--word` in `style.css` is the same formula as `layout()` in `scene.js` (42 px times k), and `main.js` then sets the measured value. Before, they were a fifth too large on phones until the picture came.
- Context lost: the h1 comes back until the context does.
- Hidden tab: no frames at all, the clock stands still.
- Turning the phone: spare air for the new layout at once, its own learning quietly in the background.

## What was checked (night of Dec 28 to 29 2026, computer busy with other work the whole time, load 23 to 68 on 12 cores)

- `check.mjs`: ok, 62 KB in 13 files. `sizes.mjs`: no PROBLEM in eight sizes, links 48 to 139 px high.
- All 37 stored starts played to the end in node with the final rules, two windows each: miss at the end 0.30 units (wide), 0.33 to 0.38 (tall). No fault at the start in any of the four windows. On the way, of 101 pictures: a slice under 5 px over the roofs in 0 to 2 (wide) and 0 to 7 (tall, one start; all others 0 to 3), roof bars under 60 percent in 2 to 3 for one start per layout (the 17th wide one, sideways phone only, and the last tall one), foot bar low in up to 10 for five starts. Largest snap of a roof edge from one picture to the next: 17 px.
- All 37 opened in the real page and looked at (1440x900, 390x844 at 2x, 844x390 at 2x): every one can be read at first sight, no dashed line over the roofs.
- Scripts held back for 2 s at 360, 390, 430, 768, 1440, 844 and 2560: plain name there and whole after 1.4 s, links move by at most half a pixel when the picture comes. Without the class `js` the same. With every stand-in face in ten windows from 320x568 to 2560x1440: never cut off, never split.
- Slow lines, first paint to picture: slow 3G 0.78 s, fast 3G 0.30 s, good line 0.07 s; at 12 KB/s the plain name comes 0.75 s after the first paint, the picture 3.3 s after it.
- Frames on the phone size at 2x: opening 59.7 a second, 95 percent within 16.8 ms, worst 33 ms; calm 60 a second (30 when nothing moves but the sea). Script 1.8 to 1.9 ms a picture, as before. With a processor four times slower: 57 and 60 a second, 7.2 ms a picture, one pause of 150 ms while the page starts.
- Reduced motion, fonts blocked, WebGL off, hidden and shown tab (clock stands still), turning the phone while it runs and back, context lost, turned and restored: all looked at, console clean everywhere.
- Gesture on the laptop: slow climb, hold, let go, dive, hold, let go: no flashes, back in place after about 2 s.

## Weak

- Never seen on a real iPhone, and the time on the graphics chip is not measured, only the frame gaps.
- In some starts a roof edge snaps by up to 17 px in one picture around 1.2 s, when two slices join. That is what light does there, but it is a snap.
- The 17th wide start has a faint hairline in the sun on a phone held sideways.
- While the eye climbs or comes back, a crack of 1 to 2 px can run through the letters for a moment.
- KA and KY are 2 px apart on a 360 px wide phone.
- The aeroplane is small on purpose; whoever looks away between 8 and 16 s misses it until the next round.
