# First Steps (`first-steps`)

## The idea

Draw an animal, any animal, however bad, and it will learn to walk in about half a minute.

**First five seconds.** A sheet of squared school paper. A lopsided crayon creature with five legs is already lying on the pencil line that serves as the ground. It twitches, falls on its nose, twitches differently. Behind it, pale tracings of each failed attempt. Then one leg catches the ground, and it lurches forward two squares. The page says only: draw yours.

**What you do.** Draw a closed shape with a finger. It fills with crayon, goes soft, drops onto the line and starts trying. Poke it, drag it or tilt the line while it learns. Erase a leg and it must find another gait. A second pen draws terrain: steps, a hill, ice. Creatures you have made stay and line up for a race.

**The payoff.** Your terrible drawing of your dog gets up and walks off the edge of the page. You send the link, and it walks into your friend's screen, with its own body and its own learned gait, carried entirely in the address. Each creature moves in a way nobody designed, and most of them are very funny.

**Technical core.** The drawing is triangulated into a soft body of roughly 60 to 150 masses with springs and area preservation. Springs in different regions act as muscles, grouped automatically. The controller is a small network fed with a few phase-shifted clocks plus the body's own pose and contacts. Learning is gradient descent straight through the physics: a differentiable time stepper with smooth contact and friction, and backpropagation through 600 to 1,000 steps on typed arrays in a worker, several variants in parallel, with gradient clipping and restarts. Differentiable mass-spring robots have been shown in the literature to learn gaits in tens to hundreds of iterations, which is what makes half a minute a realistic target, to be measured. An optional view draws the gradient itself as small arrows on the body: at each instant, which way each part should have moved. Checks: gradients against finite differences, momentum conservation in free flight, no gain in energy with muscles off. Body outline and quantised weights are packed into the URL fragment.

**Risks.** Gradients through contact can explode or stall, and some drawings, a circle or a thin line, will never walk. That needs smooth contact, truncated backpropagation, a random-search kick when progress stops, and good comic behaviour for hopeless shapes: rolling, inching or giving up with a sigh. Triangulating messy finger drawings must be robust, including open outlines and self-crossings. Without damping and muscle limits the optimiser will exploit the solver and vibrate forward, so effort and frequency penalties are required.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A sheet of squared school paper and wax crayon with real grain. Creatures look drawn by a child and move like living things. Two or three crayon colours. The handwriting on the page is a good, natural one, used for very few words. Failed attempts stay as pale tracings.

**What matters most.**
- Already happening when you arrive: a lopsided creature is trying, falls on its nose, tries again, lurches forward. Then: draw yours.
- Visible forward progress within ten seconds for almost any drawing, real walking within half a minute. Build a headless test bench of thirty ugly drawings first and make most of them work on a throttled CPU. Use a random search kick when gradients are stuck.
- Hopeless shapes (a circle, a line, a dot) get their own comic behaviour: rolling, inching, sulking, giving up with a sigh. Nobody ever sees a failure message.
- The body has weight and softness, the ground holds it, feet plant and push. Penalise jitter and sliding so that no creature vibrates forward.
- Poke it, pick it up and drop it, rub out a leg with the eraser and watch it find another way.
- The link carries the body and the learned gait, and it walks into your friend's screen.
- The creatures you have made line up at the edge and can race. Only if everything else is excellent.

**Truth.** Real gradient descent through a real mass spring simulation, in a worker, on the visitor's machine. Gradients checked against finite differences, momentum conserved in flight, no energy gained with the muscles off.

## What three judges said would lift it most

- Guarantee visible forward progress within ten seconds, even if it is only a lurch. Give hopeless shapes (circles, lines) their own comic behaviour so nobody gets a failure screen.
- Build a headless test bed of thirty ugly drawings and require visible progress for most of them within 30 seconds on a throttled CPU. Fall back to random search kicks when stuck, and give hopeless shapes a funny way to give up.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
