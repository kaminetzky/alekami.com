# The Cat Learns to Land (`falling-cat`)

## The idea

Drop a cat upside down with nothing to push against: this one was never told how to land on its feet, and it is about to work it out.

**First five seconds.** A plain, bright, flat-coloured room. A cat is held upside down by two hands and let go. It lands on its back with a soft flump and an offended look. Again. Flump. A faint row of its earlier falls hangs beside it, like a strobe photograph. By the thirtieth attempt it bends in the middle, and something begins to happen.

**What you do.** Pick the cat up with a finger, turn it any way you like in 3D, and drop it. Pinch to change the height. A scrubber lets you hold the fall still and walk through it. A few physical changes to try: no tail, legs taped, on the Moon, a very fat cat. It relearns after each one, and you can see which trick it finds instead.

**The payoff.** The cat turns over in mid air while the page shows its total spin: zero, zero, zero, all the way down. It looks forbidden, and it is not. Physicists argued about this in the 1890s, and a small network has just rediscovered an answer by itself, in your browser, after a few thousand falls. You will drop the cat at every angle you can think of, and then send it to somebody.

**Technical core.** An articulated cat: front half, rear half, a bending and twisting spine, legs that tuck and extend, and a tail, all with mass and inertia. In free fall angular momentum is conserved at zero, so whole-body rotation follows exactly from the change in shape through the locked inertia tensor (the falling cat as a geometric phase problem, in the tradition of Kane and Scher, 1969). That gives a compact differentiable system: a small MLP sees body-relative down, joint state and time left, and commands joint rates within limits. Gradients flow back through about 100 steps of the fall, over batches of random starting poses, on the CPU in a worker. Orientation uses quaternions with an exact exponential update. Checks: total angular momentum computed independently from all body parts stays at numerical zero, a closed shape loop reproduces a reference rotation from a separate rigid body integrator, and gradients match finite differences. Rendering is a flat-shaded implicit or skinned cat with real weight in the landing, plus synthesised thumps.

**Risks.** The cat must be charming: a stiff or uncanny model kills it, so most of the polish budget goes into silhouette, face and landing. Perfectly upside down is a symmetric point where gradients can stall, so starting poses need noise. Joint limits and speeds must be chosen from plausible animal values or the solution will look like a blender. Say plainly that this is a simplified cat, that air drag is ignored and that real cats may mix strategies. No harm is ever shown: it always lands on something soft.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A mid century picture book, printed in few flat inks. One room, one strong wall colour (robin's egg blue), a warm floor, one huge soft cushion. The cat is a dark, flat, two tone silhouette with a pale belly and two eyes that carry all the acting. It is a true 3D body (smooth skinned or implicit surface) drawn flat with a clean ink edge, so it reads as an illustration from every angle. Rounded, slightly wonky display type with real character, not Fredoka or Baloo. This is the funny one of the collection.

**What matters most.**
- The cat is a character first. Design silhouette, face, tail and landing reactions before polishing anything else. Offended, dignified, then insufferably proud. Spend at least half of the time here. A stiff or uncanny cat kills the piece.
- Within three seconds of loading the cat has been dropped and has gone flump on its back. The visitor can grab it from the first second, while it is still hopeless, turn it any way, and drop it. Learning runs all the time in a worker, on the visitor's machine, for real.
- The only number on screen is the total spin (angular momentum), reading 0.000 all the way down, computed from the body parts independently of the integrator.
- A strip of stills of recent falls, like Marey's 1894 chronophotographs of a falling cat, shows the progress. Tap a strip to replay it slowly and scrub through it.
- The controls are things in the room, not a panel. A framed picture of the Moon on the wall (tap: Moon gravity), a food bowl (tap: a very fat cat), a pair of socks or a scarf (tap: legs tied, or no tail). Three at most. After each change it is bad again, relearns, and finds another trick.
- It always lands on something soft and is never hurt.

**Truth.** Zero angular momentum reorientation by shape change (Kane and Scher 1969). Verify: momentum from body parts stays at numerical zero, gradients match finite differences, a reference shape loop gives the right net rotation. Joint limits and speeds plausible for a cat. State in one quiet line that this is a simplified cat without air.

## What three judges said would lift it most

- Put half the build time into the cat's silhouette, face and landing reaction. Let me drop it within the first three seconds, while it is still hopeless, so I feel the improvement is mine.
- Design the cat as a character before writing the optimiser: one strong flat silhouette, one offended look, one landing with weight. Keep the zero spin readout as the only number on screen.
- Get the physics and training passing in the first 30 minutes, then spend the rest on the cat: silhouette, face, soft landing. Keep the total spin readout visible throughout and compute it from the body parts, independently of the integrator.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
