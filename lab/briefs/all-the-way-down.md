# All the Way Down (`all-the-way-down`)

## The idea

A small machine is running a small program. Press one key. Then scroll, and follow that same key press all the way down: from the picture on the screen, into the chip, to the block that is working, to the logic gates, to the transistors, and to the charge moving in one channel. One continuous zoom. At every level you see the same event, really simulated, and one sentence says what is happening there, in the words of that level.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** The world of 1980s chip design. The deep levels use the Mead and Conway layout colours (green diffusion, red polysilicon, blue metal, black contacts) as designers drew them on plots, on a dark blue grey silicon ground with the faint interference colours of a die photograph from far away. The machine at the top is a small, plain, handsome object with a tiny pixel display and four keys. Lettering in the spirit of a data book of the period: a condensed grotesque plus a small typewriter or plotter face. No generic neon circuit board.

**What matters most.**
- One netlist is the source of truth for every level. Build a very small real CPU (about one to two thousand gates, 8 bit, simple instruction set) from gates in a small hardware description layer in JS, simulate it at gate level, place it and route it on a die, and draw exactly that. The program on the little screen (a tiny game or animation driven by the keys) really runs on it.
- The key press. You press a key at the top. The clock slows as you descend, and that press travels: a pixel moves, an instruction reads the key, a register changes, a carry ripples, one NAND gate flips, one transistor opens. The camera has a guided path to the event, but the visitor can also roam and zoom anywhere.
- One sentence at a time, the same instant told in the language of each level, for example "the ball moves left", then "SUB A, 1", then "bit 3 borrows from bit 4", then "gate 611 goes low", then "this switch closes". This is the heart of the piece.
- The video memory on the die: each bit is a visible cell that lights when it holds a one, so from far away the picture on the screen can be seen in the silicon itself. Do not miss this.
- No visible seams between levels. Crossfade by scale, keep positions continuous, keep the motion smooth and springy, with scroll, pinch, drag and keys.
- Fewer levels done perfectly beat more. No circuit board level. The charge level is labelled as an illustration, driven by the real gate voltage of that transistor.

**Truth.** Verify by script that the CPU executes its program correctly against a plain interpreter, that the gate level and switch level models agree, that drawn CMOS cells are correct (NAND: two PMOS in parallel to the supply, two NMOS in series to ground), and that the numbers in the captions are computed.

## What three judges said would lift it most

- Let me press one key at the top and follow that same press all the way down. Build fewer levels with perfect transitions, since a visible seam kills it. This one deserves the longest build slot.
- Follow one single bit all the way: one key press, visible at every level, slowed down as you descend. Build a tiny real CPU at gate level and keep the electron level simple and labelled as a model.
- Use a tiny CPU of about a thousand gates so one netlist is the source of truth for every level. Really simulate program, blocks, gates and switch level transistors, and label the electron view as an illustration driven by the real gate voltage. Give it two agents or drop the board level.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
