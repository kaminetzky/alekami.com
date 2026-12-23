# What the Shadow Says

**In one sentence.** Polite words on a plaster table, and one angle of the sun at which their shadow says what was meant.

**First frame.** A white plaster table from straight above in low warm sun, the soft shadows of a glass roof's bars around the picture, chunky red glazed letters PER MY LAST EMAIL, violet scraps of shadow drifting. At 2.7 seconds the scraps close into YOU DID NOT READ IT. At 4.4 the view leans over by itself and shows how it is done, comes back, the word falls apart and the next sentence flies in.

**Signature moment.** The lock. Then the view from the side: the word is about 700 small tiles hanging at different heights on threads, and the shadow lies readable on the table in front of them.

**Where the look comes from.** A studio with a glass roof: plaster, hand made glazed tiles, low sun, blue sky light in the shadow. The strip with the controls is the front edge of the slab.

## Files

- `font.js` Plaster Caps, the grid typeface (ten cells high, two cell strokes), text cleaning, bitmaps at 1, 2, 3, 4 and 8 cells per font cell.
- `solver.js` layout search and tile placement. Pure functions, run in Node too.
- `render.js` WebGL2. `flat.js` the same tiles in a 2D canvas when WebGL2 is missing.
- `main.js` state, hands, camera, interface. `sound.js`, `link.js`, `pairs.js`.
- `lab/tools/what-the-shadow-says/check.mjs` the central claim. `readable.mjs` how fast the shadow stops being readable. `visit.mjs` behaviour test for look.mjs.

## The geometry

A horizontal tile at height z covers (x, y) from above and throws its own shape to (x, y) + z v, with v = cot(elevation) times the light's horizontal direction. At the solution v is parallel to a lattice direction (a, b), so cells that can reach each other share the line b x - a y = constant. Each line is solved alone:

- every cell of A gets a tile, every cell of B gets one shadow;
- if B has more cells, extra tiles hang on the same thread, hidden behind the top one;
- if A has more cells, the spare tiles throw their shadows onto later cells of A, one each, where the letters hide them from above. No two shadows share a cell, so no tile darkens another when the light is right: the front word becomes clean at the same moment as the shadow;
- lines with no B at all: those few tiles rest on the table.

This works if every line that crosses B also crosses A. The layout search (line breaks, letter sizes, twelve directions, offset, tracking) only accepts layouts where that holds for all lines. A local search then swaps partners so that neighbouring shadow cells come from different heights, which is what makes the word break up fast.

If no layout works (a very short first sentence, a very long second one), `missing` is above zero and the page refuses to make a link and says so.

## Rendering

- Table shadow: 16 points across the sun's true disc (0.533 degrees). Each tile is drawn once into four RGBA8 targets, one channel per sun point, with MAX blending, so overlaps are a true union for each point and the average is the real penumbra. Tile thickness is included.
- Tiles shading tiles: a height map along the sun, 8 rotated taps. Dimming next to higher tiles: a height map from above.
- Light bounced off the coloured undersides and the sky they hide: each tile splats its cosine weighted solid angle into a 128 square texture, only when tiles move.
- The roof (`roof()` in the shader, `light()` in main.js): panes of sunlight with soft bars, turned ten degrees. The middle pane is sized so that its bars stay clear of both sentences when the light is right. Tiles are shaded by the same bars. The pane slides a little when the sun moves.
- The shadow is violet near the tiles (light bounced off their undersides) and bluer and lighter towards its far end. The edge of the penumbra has a thin warm rim.
- Tiles: each hangs a little out of level, has its own strength of glaze and mottling, and mirrors a made up roof, so neighbours catch the light differently.
- Straight down is a true parallel projection. Perspective is blended in as the view tilts.
- Draws only on demand. After the lock, or when the light has settled, there is no animation frame at all.

## Interaction

The shadow follows the finger. `pull()` bends the light towards the answer inside 5 degrees and rests on it inside 1.1 (1.5 for touch). Both grow slowly while somebody is searching. Once caught, the light is on an underdamped spring (`step()`), so the word drops into place, goes about half a degree too far and settles, with a click and a band of light that crosses both sentences. Letting go of the notch gives a small tick. After 20 seconds of searching a hint says which way it falls. Thirty seconds after the last touch the sun finds the answer by itself, silently.

Left alone, `perform()` goes through all twelve pieces once, about 110 seconds, then rests locked on the first. Pieces 1, 5 and 9 are also shown from the side. A drag during that view turns the view, not the sun, and the hint says so.

Keys: arrows move the sun (shift for fine steps), `s` the side, `n` and `p` next and previous. Right drag, two fingers or the scroll wheel tilt.

The link holds both sentences after `#`, 6 bits a character, lightly scrambled so the address does not give it away, with a checksum. This is not encryption. Decoding accepts known glyphs only and nothing reaches innerHTML.

## Checked

- `check.mjs 400`: all twelve built in pairs exact on both screen shapes (front and shadow error 0). 800 random phrase pairs exact. 800 pairs of random glyph soup: 791 exact, the other 9 are reported as impossible by `missing`, which is what makes the page say 'Say a little more'. 18 to 71 ms a solve on the laptop.
- `readable.mjs`, share of letters a patient template reader still gets, laptop, sun turned sideways: 0 degrees 0.92, 1: 0.69, 2: 0.78, 3: 0.63, 5: 0.41, 8: 0.24, 12: 0.13, 20: 0.08. Sun moved up or down it falls faster: 3: 0.33, 5: 0.18.
- `visit.mjs`: 12 of 12 with the CPU slowed four times and WebGPU hidden.
- A recorded mouse scrub: locks at first crossing, overshoot 0.6 degrees, still within about 0.3 s, lets go and locks again.
- Sound (6 s, patter, lock, tick, lock): peak -12 dB, no clipped samples, nothing before a gesture.
- 60 frames a second at 1440x900 with pixel ratio 2, from above and from the side. No frame at all once settled.
- Looked at: 1440x900, 1024x700, 2560x1440, 844x390, 390x844, 390x510 (keyboard up), 320x568; no WebGL with reduced motion and no web fonts.

Not checked on a real phone after the last changes, nor in Firefox.

Run them with `node lab/tools/what-the-shadow-says/check.mjs 400`, `node lab/tools/what-the-shadow-says/readable.mjs`, `node lab/tools/look.mjs what-the-shadow-says --script lab/tools/what-the-shadow-says/visit.mjs`.

## Simplified on purpose

- The roof is decoration. Its bars are placed to frame the words, slide less than those of a real roof would, and in the side view the roof itself is not drawn. The tile shadows are the real thing.
- Threads cast no shadow. A real thread's would be blurred to nothing by the sun's width a few cells down.
- Tiles are 1.07 cells wide so that neighbours at different heights leave no slits of light. The exactness check uses 1.00.
- Colours are graded: the shadow is bluer and darker than real skylight on plaster. The band of light at the lock and the warm rim of the penumbra are decoration.
- In the plain 2D fallback the sun is a point and there are no threads.

## Limits and ideas

- With very long words (INTERNATIONAL) capitals shrink to about 23 pixels on a phone.
- A shadow a few degrees off can still be half read, see `readable.mjs`. That is geometry: the spread of heights is limited by the size of the first word.
- The layout is solved for the shape of the screen, so sender and receiver may see different line breaks.
- Not done: choosing the enamel colour, accents beyond Ñ (they are dropped, so É becomes E), lower case.
