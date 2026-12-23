# The Pond That Understands You (`listening-pond`)

## The idea

This pond can tell whether you said ah, ee or oo, and there is no computer in it, only ripples.

**First five seconds.** Seen from above: a small, pale, sunlit pond with three stone harbours on the far shore marked ah, ee and oo. A voice says 'ah', rings of water leave the near shore, bend over the shallows, and pile up in the wrong harbour. The floor of the pond shifts slightly, and it tries again. A child can see it getting warmer.

**What you do.** Watch the pond train for a minute or two, or press and hold to speak a vowel into it (microphone, processed only in the tab). Without a microphone, slide a finger over a mouth-shaped vowel pad that sings with a synthesised voice. After it has learned, drag a finger through the pond to dig or fill the floor and ruin its mind, then let it relearn from there. One time control slows the ripples down so you can follow a single wave to its harbour.

**The payoff.** You say 'ee' in your own voice, the ripples cross the pond, and the water in the ee harbour rises while the others stay calm. Then the page tells you the plain truth: the depth of the water is the neural network. The bumps on the floor are its weights, found by backpropagation through the wave equation. You did not talk to a program that draws water. The water did the recognising.

**Technical core.** Linear shallow water waves, where local speed is sqrt(g h), so the depth map is exactly the trainable parameter. 2D finite difference wave solver, about 96 by 64 cells and 2,000 to 2,500 steps per utterance, absorbing edges, sound sample rate mapped to wave time. The hand-written adjoint (backprop through every time step) runs in Web Workers on typed arrays, about 45 million cell updates per example, so a small batch should take on the order of a second. The output is time-integrated wave energy at three points, normalised, with cross entropy loss. The depth map is smoothed and bounded so it stays a plausible pond floor. Training vowels come from a source and formant synthesiser with random pitch, vocal tract length and formant spread, with held-out synthetic speakers for an honest test score. Rendering in WebGL2: refraction of the floor, caustics, soft daylight. Checks: gradient against finite differences, wave speed against sqrt(g h), energy conservation with closed walls.

**Risks.** Real voices may differ from the synthetic training voices. Mitigate with wide augmentation, level normalisation, three well separated vowels and an optional 'teach it my voice' step that fine tunes on three samples. High formants need enough cells per wavelength, so band limit the input to about 3 kHz. If live training is too slow on a phone, start from a half-trained floor computed by the same code and say so. The page must state that time and size are scaled and that a real pond would lose more energy.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** Looking straight down into a shallow pond in soft sun: pale sand and stone under clear water, caustics on the floor, rings of real waves, three small stone harbours. Fresh, light, natural, precise. The few words are carved or painted on the stones. No interface graphics.

**What matters most.**
- It answers within the first ten seconds: a voice says a vowel, waves cross the pond, bend over the shallows, and gather in the right harbour while the others stay calm. Start from a floor already half trained by the same code and say so, and offer to flatten the sand and train from nothing.
- The vowel pad is the main instrument: a mouth shaped area that sings as you slide a finger through ah, ee and oo. The microphone is a bonus behind one quiet button, never asked for at the start, processed only in the page, with "teach it my voice" right after the first miss.
- Dig or fill the floor with a finger and see it get confused at once, then let it learn again from there.
- One control slows time so that a single wave can be followed.
- The truth of it, told in under forty words after the first success: the depth of the water is the neural network, its bumps are the weights, and they were found by backpropagation through the wave equation.

**Truth.** Linear shallow water waves with speed sqrt(g h), a hand written adjoint checked against finite differences before any water is drawn, held out synthetic speakers for an honest score that the page can show, energy conserved with closed walls. The page says that time and size are scaled.

## What three judges said would lift it most

- Start with a nearly trained floor so it answers in the first ten seconds, then offer to wipe it and train from zero. Offer 'teach it my voice' straight after the first miss.
- Make the vowel pad the main instrument and the microphone the bonus, so the piece works for everyone. Let the visitor dig a hole in the floor and see the wrong harbour rise at once.
- Start from a half trained floor computed by the same code, and say so. Use small batches across workers and the finger operated vowel pad as the default, with the microphone second. Verify the adjoint against finite differences before drawing any water.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
