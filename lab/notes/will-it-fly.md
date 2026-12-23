# Will It Fly?

**One sentence.** Draw anything with one stroke; thirty six live smoke tunnels measure it all the way round; you throw it off a cliff and it flies on exactly those numbers.

**First frame.** A black smoke tunnel, fine white filaments, a pencil already halfway through a fish, the smoke bending round the line, and in large stencil letters: Draw anything.
**Signature moment.** The view draws back from one tunnel to a contact sheet of thirty six, each with the shape at another angle, all alive.
**Second half.** The same smoke, now as dark threads round the shape in a cold bright valley at first sun. An arrow shows what the air does to it. Pale copies of the shape stay behind along the way, so pitching, flutter, stall and dive can be read off the path afterwards.
**Look.** 1930s smoke tunnel photograph against a winter morning with a low sun from the right and behind. One flat international orange. Saira Stencil One and Saira Condensed. Distances are dyed into the snow like runway numbers.

## Files (public/will-it-fly/)

- `main.js` phases (tunnel, sheet, hold, fly, rest), pointer, keyboard, camera, layout of the tunnel pictures, words, verdict.
- `tunnel.js` lattice Boltzmann on the GPU, any number of tunnels in one texture. D2Q9, two relaxation times, Bouzidi walls, momentum exchange, smoke as chains of points.
- `survey.js` the thirty six tunnels, gentle rocking to get pitch damping, least squares into a table.
- `smoke.js` draws tunnels as a photograph; `halo()` draws the big tunnel's threads round the flying shape, turned to its direction of flight.
- `winter.js` everything outside. Mountains: a ridged height field in a map whose columns are lines of sight, marched once into a 4096 x 768 picture, one strip per frame while the tunnel is on show (`bake`). Valley floor: one shader (drifts, cloud shadows, frozen river, crystals, dyed figures). Firs: instanced cut outs with their shadows. Cliff: a distance field marched live, only inside a scissor box.
- `ink.js` all sharp things on a 2D canvas with the same camera: shape, echoes, arrow, clip, stake, flags, pencil, powder snow.
- `flight.js` rigid body, own sine and arctangent so that a link replays to the last digit. `codec.js` the link. `shape.js` stroke to outline, distance field, inertia, presets.
- `sound.js` fan, wind, torn air, rubber, snow. Filtered noise and plain tones through one limiter.
- `plain.js` without WebGL2: the one flow that can be written down, and a sentence saying so.

## Tricks worth knowing

- Every map column is one ray, so the mountain march is a walk along one texture column.
- Ribbon quads must be thrown away by a test that both ends agree on. The old test was per vertex and left long white slivers all over the smoke.
- The first clip is chosen by flying six (or nine) places with three throws each and taking a middling one, nose first if that gives anything at all. Good places are left to be found.
- The hint after a landing is computed: the same flight is flown again with the clip moved both ways and with a softer and a harder throw. The best of those is what it says.
- After a landing a drag anywhere is already the next pull: `pointerdown` in `rest` calls `hold()` and starts the pull at the scale the camera is moving to.
- A finger only unlocks sound when lifted, so `sound.wake()` runs on pointer up for touch and on pointer down for a mouse.
- Rock behind the big figures switches them to a light colour (`body.rock`).

## Simplified on purpose

- Two dimensional section at Reynolds number 1,000, said on the page. The real thing at this size and speed would be near 170,000.
- Pitch damping comes from rocking the shape at one rate, plus a small extra spin drag (`WORLD.spin`).
- The speed of the smoke round the flying shape is far below real speed, for the eye. Its pattern is the live flow at that angle, computed with a still shape that is turned step by step.
- The echoes and the shape are drawn larger than scale in the wide picture at the end.
- 24 m cliff, still air, snow that crushes and grips.
- The Wrights: 120 feet, 36.6 m, 17 December 1903, first of four flights that day.

## Checked

- Tunnel (`tools/will-it-fly/verify-tunnel.mjs`): cylinder at Re 100 Cd 1.403, Strouhal 0.169 (books: about 1.33 to 1.40 and 0.164 to 0.169, walls 20 diameters apart raise it a little). Re 40 Cd 1.637 (books 1.5 to 1.6). Plate square to the flow 2.94 in the wide tunnel, 3.18 in the survey tunnels. Symmetric plate at zero: lift within 0.03. Plus and minus 10 degrees: lift 0.56 and -0.65, which is the size of the noise in a short survey.
- Flight (`tools/will-it-fly/fly.mjs`): steady glide path slope 0.587, drag over lift in the table 0.587.
- First clip over nine surveyed shapes: 6 to 42 m on the first throw, 27 to 53 ms of work on this machine.
- Link: 420 characters, replays to the same distance.
- Looked at in headless Chrome: 1440x900, 2560x1440, 390x844 at 2x with touch, 844x390 at 2x with notch. 60 frames a second in all, also in flight at 2560x1440. With the CPU slowed four times: 47 while drawing, 60 in flight. Reduced motion, no WebGPU and no web fonts together: works. Resize during a flight keeps it going. A hidden tab stops the flight clock and the frame loop. Keyboard only: Tab to a preset, Enter, Tab to the throw, arrows, Enter, and Enter again after landing.
- Sound: peak -4 dB, no clipped samples in a nine second flight.

## Limits, ideas

- The new valley has not been seen in real Safari or Firefox, nor on a real phone.
- Shapes made of a bare arched line are hard to trim, as they are in life: too fast and they tuck under.
- Lift at small angles differs by 10 to 15 percent between two surveys of the same shape. A longer survey would fix it and cost seconds.
- Near the wall in a close fall the rock looks a little polished.

**Edges of an iPhone.** Safari paints the areas behind its bars in the colour of whatever is fixed at the edges of the window, so thin strips (`.edge`) hand it the colour of the sky and the snow.
