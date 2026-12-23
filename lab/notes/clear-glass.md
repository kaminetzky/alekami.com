# Clear Glass

One sentence: a block of clear glass hangs over a white table in the sun, and its shadow is a picture made of nothing but moved light; write a word and the glass is ground until the sun writes it.

First frame: the glass tilted and green at the edges, a net of bright ripples in its shadow. Signature moment: the ripples slide and lock into two pears leaning together (about four seconds in). The look comes from optics itself: white table, one window edge, float glass, and Jost, a relative of the lettering on Jena glass of the 1920s.

The preset picture: **two pears leaning together, the bigger one with a leaf on its stem**, lit from the left, soft shadows to the right.

## Files

- `optics.js`: the block (20 x 20 x 3 cm), sun, table, the two layouts (wide: sun from the left; tall: sun from behind), a CPU ray tracer.
- `solver.js`: `Grinder`. (1) optimal transport by the back and forth method of Jacobs and Leger on 64 then 128 cells, with a cost weighted for slanted light; (2) heights by least squares from Snell's law and a cosine transform Poisson solver; (3) 14 correction passes on 256 cells: trace the real thick block, take log(area ratio x wanted brightness), solve Poisson, repeat. About 0.55 s in total. It is a generator, every step is a surface that is sent to the page.
- `worker.js`: runs it, drops a job as soon as a new one comes.
- `picture.js`: the pears (a small ray marcher on the CPU, 0.3 s) and `crisp`, a mild pre-sharpening against the blur of the sun.
- `ink.js`: words and scribbles to brightness (thick, softened, on a base brightness), and the link format with strict parsing.
- `render.js`: WebGL2. Light: a 320 x 320 mesh of rays plus the two sunny side walls, refracted in the vertex shader (up to 8 bounces inside), brightness by area ratio in the fragment shader, once per colour with its own refractive index, then a fourth pass without bending for the light that is blocked. A 44 tap disc with limb darkening is the sun. Then the table, then the glass as a real ray trace (heights on both faces, up to 7 bounces, absorption).
- `flat.js`: no WebGL2: the same rays on the CPU, seen from above.
- `main.js`: pose, springs, performance, hands, words, links, STL.
- `tools/clear-glass/verify.mjs` (add `quick` for the pears only) and `forward.mjs`: the independent check.

## Tricks

- Both faces are uneven. The underside has fixed gentle swells, and the top is solved to cancel them. That only works out from one direction, so ten degrees of lean destroys the picture. Leaning a plain slab hardly moves its light, so a flat underside should be far more forgiving; that case was reasoned, not measured.
- Raising moves the glass along the sunbeam, so the picture stays where it is on the table.
- Light that would hit a side wall cannot be used: the working area stops short of it, and the surface curls up there so that this light is spread thin.
- The surfaces are played at an even pace and blended. What is seen is the solver, only slower.
- The shadow is drawn by the same mesh as the light, so what is taken away and what arrives always belong together.
- Near the right pose a released glass settles into it by itself. The reach of that grows with every attempt.

## Checked

`node lab/tools/clear-glass/verify.mjs` (about 12 s). It sends about 410,000 rays from all over the solar disc through the finished surface, with a smoother reading of the surface than the solver uses, and compares the landing pattern on 128 x 128 squares.

- Pears: correlation 0.985 (wide), 0.986 (tall). Three random scribbles per layout: 0.985 to 0.992.
- Same glass leaned 10 degrees: 0.34 (wide), 0.50 (tall).
- Over 99 percent of the light sent through the working area lands on the picture. 90 percent gets through the two faces, the rest is reflected.
- Blur from the width of the sun at the picture: 2.5 mm on a picture 188 mm wide. The brief hoped for 1.4 mm at 15 cm; the slant makes the path about 22 to 25 cm.
- One landing point against a second derivation of the optics: 0.0005 mm apart.
- The light that WebGL really draws, read back from the graphics chip, against a typed word: 0.991. It drew 373 square centimetres worth of plain sunlight out of 560 blocked. The difference is reflection at the faces, the rim, the strip along the side wall and the light through the side walls that leaves upwards.
- STL: 195,360 triangles, no open edge, 1199 cubic centimetres.
- Links: round trip, and ten malformed ones refused.
- In headless Chrome on this Mac: 60 frames a second at 1440 x 900 with pixel ratio 2, at 2560 x 1440, on a phone size with pixel ratio 2, and with the processor slowed four times. A word is ground in 1.7 s with the processor slowed four times, 3.3 s from the last key as played normally. Nothing is drawn while nothing changes.
- Tried: laptop, 2560 x 1440 (frame rate), phone upright and on its side, reduced motion, no WebGL, resizing in every direction, hiding the tab, keyboard, touch, pinch, wheel, finding the word of a link by hand.
- Not tried: a real phone, Safari, Firefox, five minutes without a break.

## Simplified on purpose

- Light that enters at the top and meets a side wall from inside, and light through the rounded rims, is left out. A real block throws it as faint extra threads. The light that enters through the side walls is drawn.
- Reflections of the sun off the faces into the room are not drawn onto the table (they go up). Light split at an inner face follows the stronger branch only.
- Very thin slivers of light are capped in brightness (18 times plain sun on the direct path, 1.2 times for light that bounced inside), which loses a little energy in far folds but none in the picture.
- The view through the glass uses one refractive index; only the light on the table is split into colours.
- The magnet and the pace of the grinding are staging.
- The curl near the wall and the swells of the underside are choices, not a necessity.
- The STL has both real surfaces. Nobody has milled one, and the page says so.

## Ideas not done

- Denting the glass with a finger, raking the lamp low.
- A second preset.
- Real scattering at ground edges.
