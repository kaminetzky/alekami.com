# Fall

**In one sentence:** you fall feet first into Sagittarius A*, in first person, and it takes exactly the ninety seconds it would take.

**First frame:** already falling, looking down past your feet at the dark, with gas streaming around it, blue white where it comes at you and dull gold where it leaves. One line of text at the bottom.
**Signature moment:** the end. The view turns up, the whole sky closes into a thin blazing ring, the ring contracts, and at 90.000 s everything is cut to black, silence and two stopped clocks.
**Where the look comes from:** the physics. The gas is an ivory black body and every other colour is a Doppler or gravitational shift of it. Text is Spectral, one line at a time, between the two clocks.

## Files

- `physics.js` Pure geometry, no browser. Used by the page and by the tests. `traceTable(tab, r)` traces 448 rays for one radius in about 1 ms on the CPU.
- `shaders.js` GLSL: sky bake, gas noise bake, the view, bloom, grade.
- `render.js` WebGL2 plumbing, black body table, gas flow table, adaptive resolution.
- `main.js` Time, gaze, words, clocks, hands, tilt, start and end.
- `story.js` The lines, the camera path, the lens and the exposure, all as keyframes in seconds. Edit this to change the direction of the piece.
- `sound.js` The drone.
- `plain.js` Canvas 2D version for browsers without WebGL2 (or `?plain`): stars and the shadow edge from the same table of rays, no gas. The line about the gas is dropped there.
- `lab/tools/fall/verify.mjs` Science tests (Node). `lab/tools/fall/contrast.mjs` Text contrast through the whole fall, a scenario for look.mjs.

`?t=70` starts at second 70. `window.fall` has debugging handles: `fall.S.t`, `fall.S.freeze = 1`, `fall.aim(pitch, yaw, roll)`.

## How the picture is made

1. Units G = c = M = 1. The faller starts from rest at infinity, so proper time left is (2/3) r^(3/2) / sqrt(2). Ninety seconds for 4.3 million Suns is r = 4.331.
2. Spherical symmetry: a ray depends only on the angle theta between the look direction and straight up. For the current r the CPU integrates u'' = 3u^2 - u for 224 angles on the sky side and 224 on the dark side of the shadow edge, spaced as the cube root of the distance to the edge, and stores u, du/dphi and travel time against the swept angle phi (112 steps, Hermite interpolated in the shader).
3. The gas is five thin sheets (three on phones) on shallow cones around one plane. A ray meets each sheet at phi values that follow from plane geometry, so there is no ray marching. Three orders of images are drawn.
4. Gas: circular geodesics down to r = 6, then the free plunge with the energy and angular momentum of the last stable orbit, valid through the horizon. Its light is a black body, so a shift by g is exactly a black body at g T. Density in the plunge follows mass conservation. The pattern is fixed to the flow and evaluated at the time the light left.
5. Stars are points: each pixel asks where the nearby stars land in the image, using the analytic derivative of the lens map, so they stay round and sharp and get brighter by the true magnification. Fine layers melt into their mean when they get smaller than a pixel.
6. The shadow edge holds infinitely many images. Pixels near it are integrated with samples spaced evenly in the logarithm of the distance to the edge.
7. The projection is stereographic, so circles stay circles. The lens widens when you look up near the end, to keep the ring in the frame. For the last two seconds it holds still, so the contraction you see is real.

## Verified (`node lab/tools/fall/verify.mjs`)

- Fall time 90.000 s by integration, 28.24 s of it inside. Horizon at 61.76 s. One untouched run in the browser took 90.012 s on the wall clock.
- Shadow radius, traced against closed form, at 11 radii from 30 to 0.1. Outside also against the static observer formula plus special relativistic aberration. At the start 29.2 degrees falling, 61.7 hovering.
- Deflection against 4/b + 15 pi / (4 b^2) + 128 / (3 b^3), and against Darwin's logarithm just outside b = 3 sqrt 3.
- Gas shift for 879 rays inside and outside against the dot product written out in Painleve Gullstrand coordinates: within 1e-5.
- Sky shift straight up 1/(1 + sqrt(2/r)), and the far clock as its integral: it shows 46.3 s at the end. You do not see the future of the universe.
- Tides: the stretch along a 1.75 m body at the horizon is 1/10000 g. The tension through the middle of a 70 kg body there is the weight of 0.87 g, a paperclip. The brief said tides are weaker than the pull between two hands. That is false by several orders of magnitude, so the line is different.
- The stretch reaches 1 g over the body 0.28 s before the end, for a hole of any mass. Hence "the last third of a second".
- Longest possible time inside is pi GM/c^3 = 66.5 s, 38.3 s more than this fall. The usual line "struggling makes it shorter" is wrong for somebody who fell from far away: the right short burn helps. Hence the rocket line, which is in the past tense because it counts from the horizon.
- Text contrast at least 4.5 to 1 at every moment on laptop, big screen, phone and phone on its side.

A false thin ring appeared inside the horizon during the work. It came from rays that graze the horizon and were never stopped. The fix is in `traceRay` and verify.mjs guards it.

## Simplified on purpose

No spin. The stars and the dust are invented. The gas is brighter, thinner, cooler and more opaque than the real one, which is a very hot, almost transparent fog that would hardly shine for an eye. Sheets off the central plane use the orbits of the central plane. The gas drifts inward slightly outside r = 6 to give its pattern a direction. Exposure and lens change during the fall. The feeling of "nothing" ignores radiation.

## Sound

Off until asked for. The low voices follow the pace of the far clock as you see it, so they sink. The high voices follow the blue shift of the ring's edge, so they climb. Cut in 8 ms at the end.

## Not done

- Not tried on a real iPhone, in Safari or in Firefox. Tilt was tested only with made up events.
- An honest option to fall with a rocket.
