# Clear Glass (`clear-glass`)

## The idea

This block of glass is perfectly clear, but hold it in the sun and its shadow is a drawing.

**First five seconds.** A white tabletop in hard morning sun. A thick, plain looking square of clear glass floats over it, slowly turning. Its shadow is a mess of bright ripples, like the floor of a swimming pool. As it turns to face the sun the ripples slide, sharpen and suddenly lock into a crisp drawing of a hand made entirely of light, then dissolve again.

**What you do.** Tilt the glass with a finger, or by tilting the phone, and raise or lower it: the picture only exists at one angle and one distance, so finding it feels like focusing. Then draw something with your finger, or write a word. The page grinds a new piece of glass in front of you: the surface flows as the solver works and the shadow visibly organises itself into your drawing in a few seconds. Rub a finger on the glass to dent it and watch the light react. Rake the lamp low to see that the surface holds only faint, meaningless looking swells.

**The payoff.** You wrote a name, the page made a lump of clear glass with nothing visible in it, and the sun writes the name on the table. Nothing is printed, nothing is projected, no light is added or removed: all of it has only been moved. A quiet link saves the surface as an STL file, so someone with a milling machine can make the real object and hang it in a window.

**Technical core.** Inverse caustic design. An optimal transport map from uniform sunlight to the target brightness is solved on a grid of about 256 by 256 with a multigrid Poisson or Monge-Ampere iteration. The surface normals follow from Snell's law and are integrated to a height field, with a few correction passes for finite thickness. The picture on the table is then produced by a separate forward pass that knows nothing about the target: a fine mesh of refracted rays is landed on the table and splatted by area ratio in WebGL2, with slight dispersion and the sun's half degree width. Tests: total light conserved, and correlation between the landed light and the drawing reported by script. Glass drawn with real refraction of the table behind it.

**Risks.** Pure black areas and hard thin lines are difficult, because light cannot be removed; targets need a little base brightness and line weight, and the page should say so. The solver must be stable for any scribble. The sun's angular size blurs detail at long throw, so glass size and distance must be chosen by calculation. If the preset drawing is weak the first impression is lost, so its composition deserves real time.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A white tabletop in hard morning sun. A thick block of perfectly clear glass with real refraction, a little green at the edges, real weight. The light it throws is the only decoration: warm, bright, rippling, with the faintest dispersion at the edges. A single line of small, quiet type. Pale, calm, expensive.

**What matters most.**
- The page opens with ripples sliding on the table like the floor of a pool, and as the glass turns they lock into a drawing made only of light, then dissolve. The preset is composed of soft masses rather than thin lines and must be a beautiful picture in itself.
- The visitor finds the focus by hand: tilt the glass, raise and lower it. The picture exists at one angle and one height.
- Then draw or write something. The page grinds the glass while you watch: the surface flows, the light organises itself into your drawing within a few seconds. Show the solver as the grinding, never as a progress bar.
- A link sends the glass out of focus, so that the friend has to find the message. Link data is parsed strictly.
- Saving the surface as an STL file is one quiet link, labelled as never tested in a real workshop.

**Truth.** Inverse caustic by optimal transport, then an independent forward pass that refracts a dense mesh of rays through the surface and knows nothing about the target. The half degree width of the Sun blurs about 1.4 mm at 15 cm of throw and 4.7 mm at 50 cm, so choose a short throw and a glass about 20 cm wide. Verify light conservation and the correlation between target and result by script, for the preset and for random scribbles.

## What three judges said would lift it most

- Put my own word in fast: ripples lock into the preset drawing in the first five seconds, then a field appears. Share by link with the glass out of focus so the receiver has to find the message.
- Let the visitor hunt for the focus with their own hand from the first second, and choose a preset drawing with soft masses instead of thin lines, since light can only be moved. Show the solver grinding the glass, not a progress bar.
- Budget the sun's blur first: half a degree smears about 4.7 mm at 50 cm of throw but only 1.4 mm at 15 cm. Use a short throw and a glass about 20 cm wide or the picture will be mush. Give targets a base brightness. Label the STL export as untested in real material.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
