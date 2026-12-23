# Unsmash (`unsmash`)

## The idea

Smash a glass, then rewind it perfectly, unless you touch a single atom.

**First five seconds.** A pale, warm page with a wine glass standing at the edge of a shelf, drawn flat in one ink colour. On a close look it is made of about eight thousand visible atoms, faintly trembling. Your finger pushes it, it tips, falls, hits the floor and shatters: cracks run through the crystal, shards spin away, splinters skitter. Then the debris lies still and one control appears: a rewind arrow.

**What you do.** Push or throw the glass as you like; every smash is different because it is computed. Press rewind: every atom's velocity is reversed and the same forward laws keep running. Nothing is played back from a recording. The shards twitch, slide together, the cracks heal and the glass leaps back onto the shelf. Then the page says: 'Now move one atom.' Pinch in, pick any atom in the debris, nudge it by a millionth of its width, and press rewind again. A second layer offers other objects (a plate, an egg shape, a block you draw), a choice of nudge size, and a small line showing how far the two histories have drifted apart.

**The payoff.** The second rewind starts out identical. The shards gather and for a moment you believe it. Then it goes subtly wrong, the pieces meet but do not join, and the heap just lies there, warm. One atom out of eight thousand, moved by a millionth of its width, and the glass can never come back. The closing line: no law of physics forbids a broken glass from jumping back together, it only needs every atom to be exactly right. You have just seen why time has a direction.

**Technical core.** 2D molecular dynamics with a short range pair force, cell lists and typed arrays in a worker, thousands of atoms at several steps per frame. The key trick is a bit exact reversible integrator: positions are stored as integers and each pair force is rounded to an integer before summing, so the Verlet step x(n+1) = 2x(n) - x(n-1) + F(x(n)) has no rounding drift and does not depend on summation order. Reversal is therefore exact to the last bit, and the page can prove it by comparing the final state with the initial one and showing 'atoms out of place: 0'. Floor and walls are conservative potentials, so energy is conserved and testable. Canvas or WebGL2 instanced drawing, idle when settled.

**Risks.** Fracture has to look brittle and satisfying, so the force range, crystal orientation, flaws and impact speed need tuning. The nudge must have time to grow, so the wait after the smash and the size of the nudge need measuring by script. The page should say plainly that this is a two dimensional glass a couple of hundred atoms tall, falling very fast for its size.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A print in one ink. Deep ink on a tinted paper of your choice (not cream, not white), every atom a dot, so the glass is a halftone picture that turns out to be alive. Heat is shown only as trembling and a slightly lighter dot. One plain, sober text face. Eerie, quiet, exact.

**What matters most.**
- The smash is wonderful: brittle cracks running through a crystal, shards spinning, splinters. Then real stillness. Solve where the energy goes first: with no friction in reversible physics, make the shelf and the floor out of atoms in the same simulation so that they soak up the impact as heat.
- The rewind is not a recording. Velocities are reversed and the same forward laws run. It heals, leaps back onto the shelf, and the page shows one number: atoms out of place: 0.
- Then: "Now move one atom." Zoom in with a pinch or a tap, choose any atom, nudge it by a millionth of its width, and rewind again. It starts identically, you believe it for a moment, and then it goes wrong and never comes back. This failed rewind is the dramatic scene. Measure by script how long the debris must wait for this to be certain.
- The finger gives a starting velocity and then lets go, so the run stays exactly reversible.
- The page opens with a glass standing at the edge, and if nobody touches it within a few seconds it is tipped by itself.
- A closing sentence, once, about why time has a direction. Accurate and short.

**Truth.** Bit exact reversible integer Verlet, pair forces rounded to integers so that the order of summation does not matter. Verify by script: forward and back gives the identical state to the last bit after tens of thousands of steps, energy stays bounded, the nudged run diverges. Say plainly that this is a two dimensional glass a couple of hundred atoms tall.

## What three judges said would lift it most

- Apply the finger push as a starting velocity, not a continuing force, or the reversal will not be exact. Nothing dissipates energy, so shards will keep jiggling: design the wait and the 'lying still' look around that.
- Solve where the energy goes first. With no damping the shards will keep bouncing, so make the floor and shelf out of atoms too, let them absorb the impact as heat, and show that heat faintly. The debris then really settles and the reversal stays exact.
- The hidden problem is settling: a conservative system has no friction, so shards may bounce for ever. Make the floor a soft bed of atoms inside the same reversible simulation so it absorbs energy as heat. Measure by script how long the nudge needs to grow before promising the failure.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
