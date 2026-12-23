# All the Way Down

One key press on a small machine, followed without a cut from the pixel fish on its screen into the chip, the adder, one gate, one transistor and the charge under it, and back up to the fish, which only then moves.

- **First frame:** the machine, whole, with its fish, its chip in a window, four keys, engraved lines from the keys to the chip. "Press a key."
- **Signature:** one glowing line that is the press. It leaves the key, crosses the die through the real wires, enters the gate, arrives at the transistor, gathers the electrons, and runs on to the picture memory.
- **Look:** Mead and Conway layout colours on dark blue grey. The die is a colour field from far away and a layout drawing from close by.

## The arc

If nobody touches it, the machine presses its own left key after 3.4 s and rides down and up once (about 45 s), then again after 11 s. A visitor's first press starts the same ride at once. Any wheel, swipe or key takes over; the view then settles on the nearest level. Past the last level the way leads back up (scroll on, swipe on, Page Down, or the button). After the first ride a press moves the fish at once and "Scroll down to follow it".

Keys: arrows press the machine, Page Down / Space / + and Page Up / - change level, Home, End, Escape. Drag to roam, pinch or wheel to zoom while roaming.

## Files

- `cpu.js` the netlist (gates only), `program.js` the program, assembler and reference interpreter, `sim.js` event driven gate level simulation with one tick per gate, `placement.js` (made by `lab/tools/all-the-way-down/place.mjs`) and `layout.js` cells, routing, memories, pads.
- `story.js` records one press as every flip in the chip, picks the gate, solves its four transistors (square law), writes the sentences.
- `trace.js` finds the route of the press. From the followed gate it walks back through the recorded flips, always to an input that forced the output (for a NAND at 0 all inputs, at 1 only inputs at 0), breadth first, until it reaches the pad of the key. The same from the first later flip in the picture memory back to the gate. Then it finds the shortest way through the rectangles of every net, so the line lies on real wires.
- `main.js` camera path, the ride (`roll`), time, electrons, words, input. `placeAt` and `timeAt` translate between time and distance on the route.
- `gl.js` drawing, `machine.js` the machine shader, `notes.js` the 2D layer (light, digits, symbols, voltages).

## Tricks

- The waiting loop of the program clears the accumulator in its jump slot (`>LDI 0`). Without that a key could arrive on a bit that was already 1 and there would be no chain of flips from the key.
- On the chip, time follows the light, not the other way round: the light moves evenly along the wires and the log is replayed to the moment at which the press was there. So the fish really is erased and redrawn on the die as the light goes by.
- The fish starts at position 9 and the page makes one press before anything is shown, so that the first press a visitor sees or makes to the left is 8 minus 1, the one in which a borrow runs through three bits.
- From far away single wires do not flicker (their state is flattened until depth 1.5), which removed the shimmer.
- `buildTint` splats one hue per block into a 72 x 72 texture; the die keeps its fine structure as brightness only.
- `focus` in the shaders dims everything but the adder or the gate.
- Electrons are point sprites with a halo, wells have round corners cut in the shader, and the glow under the gate follows the computed charge.
- On an upright phone the chip fills the height and the camera walks along with the light; the adder shows bits 0 to 4 (a position is never more than 15).

## Simplified on purpose

- Every gate takes the same 5 ns. The route is the shortest chain of causes, there are many others. Between levels the replay restarts a few ticks before the event.
- The charge level is an illustration and says so: electron motion is a random walk steered by the computed gate, node and output voltages. The number comes from the oxide capacitance of a 3 micrometre process with 50 nm oxide and a threshold of 0.8 V, uniform channel. One dot is 20,000 electrons only in the channel; the count of dots in the wells is free.
- Colours of the blocks are a map, not what a microscope shows.

## Verified

See `lab/tools/all-the-way-down/`: `test-cpu.mjs` (gates against the interpreter), `check-layout.mjs` (shorts, opens, extracted transistors, and 1,500 clocks at switch level against the gates; it takes two minutes), `test-story.mjs` (200 presses, moves and replay), `test-trace.mjs` (40 presses from random moments: starts at the right key pad, ends in the picture, every step enters a real input of the next gate).
Looked at in headless Chrome at 1440x900, 2560x1440, 844x390 and 390x844, with touch, reduced motion, without web fonts, and with the CPU slowed 4 times: 60 frames a second, clean console. A hidden tab stops everything.

## Known limits

- No sound.
- Not tried on a real phone after the last changes, nor in Firefox.
- While a position is being rewritten the fish is gone from the die; that is what the program does.
- `window.__chip` is left in for tests; it does nothing by itself.
