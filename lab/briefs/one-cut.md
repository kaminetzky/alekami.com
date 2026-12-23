# One Cut (`one-cut`)

## The idea

Fold the paper however you like, make one straight cut, and unfold a perfect five-pointed star.

**First five seconds.** One square of vivid red paper lies on a bright white table with real-looking soft shadows. Its corner lifts slightly, asking to be pulled. Above it is a small outline of a star and the words 'one cut'. Drag any point of the paper and it folds exactly where you would expect, with a crisp crease sound.

**What you do.** Two gestures: drag to fold, swipe across to cut. A fold follows the finger and settles gently onto useful landmarks such as corners, edges and existing creases. The swipe is one straight snip through every layer. Then the paper opens fold by fold and shows what you made. Levels go from a diamond to a heart-like notch, a cross, the star, letters and rings of holes, each with a best number of folds. Free play has no target at all, and almost any careless fold and snip unfolds into something handsome. A finished design can be shared as a short link or printed as a crease pattern.

**The payoff.** The star opens. Four folds and one snip produced ten perfectly matched edges, and it feels like a magic trick, which it once was: Houdini published a version. Then you take a real sheet of paper, do the same four folds, cut once, and it works on your kitchen table. That is the photo people send.

**Technical core.** Exact geometry instead of approximation. Each fold is a reflection of everything on one side of a line, so the stack is a piecewise isometry, and the unfolded result is the set of points that land on the kept side of the cut. The paper is tracked as clipped convex polygons with transforms and layer order, which allows correct stacking, thickness, two-sided colour and a proper three-dimensional unfolding animation. The score compares the result with the target by exact area overlap. A search program over landmark folds proves every level solvable, finds the best known fold count, and helps discover new levels whose results look surprising. The known four-fold construction of the star serves as a numerical test. Folding, snipping and paper movement sounds are synthesised and follow the speed of the finger.

**Risks.** The folding feel decides everything: imprecise snapping or a fiddly drag would kill it. Spend most of the time on snapping, undo and the unfolding animation. The game allows only simple folds through all layers, which cannot make every shape in the theorem, so say that in one line and ship only targets the solver has found. Many layers get hard to read on a small screen, so cap the folds at around six and show a faint preview of where the creases will fall.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** One square of vivid red paper, white on the back, on a bright white table, with soft real shadows and visible thickness at the folds. Nothing else but a thin outline of the target. A small light sans for the few words. The paper must feel like paper.

**What matters most.**
- The very first careless fold and snip already opens into something handsome. Targets come after that, not before.
- Fold: drag any point of the paper and it follows the finger as a true reflection, settling gently on useful landmarks (corners, edges, existing creases, thirds). Undo by dragging back or one tap. Cut: swipe across, one straight snip through every layer.
- The unfolding is the reward every time. Slow, layer by layer, in three dimensions, the cut edges finding each other, small scraps falling away. Spend half of the time on fold feel and this.
- Eight targets that a search program has really solved, with the best known number of folds, from a diamond to a five pointed star. After each one, a small crease diagram to repeat with real paper and scissors.
- The design travels in the link as folds and cut, and the friend receives the folded packet and gets to unfold it.
- Sounds of paper and scissors, off by default, following the speed of the finger.

**Truth.** Exact polygon geometry. A fold is a reflection of everything on one side of a line. Score by exact area overlap. Prove every level by script. One line says that only simple folds through all layers are allowed, so not every shape of the theorem can be made. Check the history (Houdini, Betsy Ross, the fold and cut theorem) before mentioning any of it.

## What three judges said would lift it most

- Let any careless first fold and snip open into something pretty before setting a target. Spend the remaining time on fold snapping and the unfold animation, because the feel decides it.
- Put most of the time into the unfolding: slow, layer by layer, with the cut edges finding each other. End each solved level with a small crease diagram to repeat on real paper.
- Spend half the time on fold snapping and the unfold animation. Ship eight targets the solver has really found and keep free play one tap away, since careless snips give the prettiest results.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
