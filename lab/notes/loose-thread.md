# Loose Thread

**In one sentence:** the page is a real stockinette cloth made of one yarn; pull the loose end and it comes undone row by row, heaps up on the floor, and two needles knit the next, slightly more annoyed message from the same yarn.

- **First frame:** grey wool filling the window, THIS WEBSITE IS KNITTED. PLEASE DO NOT PULL THE LOOSE THREAD., the last two words and the thread in the same madder red.
- **Signature moment:** the run. Single pops become a purr, the cloth narrows, kinked yarn pours out of the hand onto the pile.
- **Where the look comes from:** a hand knitted jumper on dark felt in north light, Nordic bands, a woven neck label for the few controls.

## The story

`LINES` in `main.js`. open, count (the true number of stitches that were on the cloth), moved (thread is at the other corner), none (short, undyed), fine (long, with a knitted arrow), write (type, then KNIT IT), own (SEND IT copies a link). A link `#WORDS` opens as `gift`: the cloth is still on the needles and finishes in front of you; pulling it gives guilt (SOMEBODY LIKED YOU.) and then write. In the first second the end of the thread lifts off the floor and falls back (`stir` and `sim.heave`), at 2.3 s it gives itself a small tug that only makes it longer, twice more later, and after about 25 s untouched it gives in. Pulling while the needles work takes the cloth down again.

## Code

- `knit.js`: alphabets (small 4x7, tall 5x9, big = tall drawn with a 2x2 pen, huge = big doubled), bands, gauge for a window, layout. Output is a chart, one byte per stitch.
- `yarn.js`: WebGL2. One ribbon shader for all yarn. The cross section (two plies, fibre normals, fuzz) is baked once on the CPU into two small textures. Cloth stitches are computed in the vertex shader from the stitch number, so the cloth has no geometry in memory. Free yarn reads points from a float texture (texelFetch only, no filtering). Opaque pass with alpha to coverage, then a blended pass for the fuzz. No float render targets are needed.
- `sim.js`: free yarn, one point per stitch. `strand` is a fixed number of nodes between cloth and hand that yarn runs through; `chain` is what has left the hand. A hand above the hem holds a bight (`sag`, `drop`, `down`, `fold`): yarn goes up to the finger and straight down again, and only opens into loops below the hem, so the words stay clear. The way down is part of the strand and is paid for in stitches. Letting go turns up and down into one free strand. The pile is a height field; a landed point raises it and sleeps for good.
- `main.js`: story, hand, clock, needles, labels, input.
- Phone keyboard: `keyboard()` in `main.js` reads visualViewport, puts the label on top of the keyboard and slides the canvas up until the cursor shows (`shift`; pointer positions add it back). A resize while the yarn is being ripped for KNIT IT starts the rip again (`rip`).
- Links: everything except letters and digits is percent escaped, because chat programs drop a full stop at the end of a link.
- `sound.js`: synthesised pops, needle clicks, hush; limiter; pops above 95 a second are thinned and raised in pitch.
- `window.__loose` is for tests: `__loose.s` state, `__loose.go("fine", .5)` jumps to a line with half the cloth left.

## What is true

- One continuous yarn. Rows go back and forth, the last row knitted is the first to go, loops leave one at a time along the row. The cloth is knitted from the top down, so the stitches are seen upside down, as on a top down jumper.
- Yarn is conserved: cloth + strand + chain is constant (checked every 8 ms through a pull, a full run and a knit: largest error 0.63 stitch, which is the loop that is just slipping).
- One stitch holds as much yarn as the drawn loop is long (about 3.2 stitch widths), and the depth of the kinks follows from how much slack a piece of yarn has.
- The pile is last in, first out, so the needles take back the end that was freed last.
- "SIX HOURS BY HAND": stitches / 1500, that is 25 stitches a minute, an ordinary pace.

## Simplified on purpose

- Lettering is one yarn dyed along its length, where real colourwork carries two yarns. When the needles start, the pile takes the colours of the next chart.
- The hand is a winch: far or long pulls make yarn run through the fingers, otherwise a cloth would need several hundred arm lengths.
- Yarn does not collide with yarn, only with the pile's surface.
- At speed the needle tips sweep less than the working stitch does; a tip crossing the window ten times a second is only flicker.
- Typed letters are worked over the finished cloth first (duplicate stitch), then knitted properly after KNIT IT.

## Checked

- `node lab/tools/loose-thread/fit.mjs`: 1311 layouts in 19 window sizes, story and random 60 character texts: nothing cut off, no story word broken.
- `lab/tools/loose-thread/chart.mjs` prints a chart as text.
- 3999 random texts made into links and read back through the URL parser: all the same.
- Pulls with a mouse at 1440x900 and a synthetic finger at 390x844 and 844x390: slow, fast, diagonal, in circles, let go in the air. Yarn conserved within 0.63 stitch at every sample.
- Frame times on the laptop in the middle of a run: 60 fps, worst 16.8 ms, at 1440x900, at 2560x1440, at 390x844 with pixel ratio 2, and at 1440x900 with a four times slower processor.
- Sound during a pull: peak -4.8 dB, no clipped samples. Hidden tab: loop stopped, stitch count unchanged.
- No WebGL2: flat drawing and a label that says so. Reduced motion, no web fonts, no WebGPU: complete.
- Resize during the rip, during knitting and while typing. Phone keyboard only imitated, by faking the height of visualViewport.

## Known limits

- On a phone the first pull is silent until the finger lifts: browsers only allow sound after a touch has ended.
- Safari and Firefox and a real phone keyboard were not tried after the last changes.
- A very fast run draws the freed yarn in long flat swings before it lands, and a hand held still for the whole run leaves a rather pointed heap.
- After a resize the heap is laid out afresh, so it does not keep its shape.
