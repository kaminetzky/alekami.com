# falling-cat: The Cat Learns to Land

**In one sentence.** A picture-book cat is dropped upside down on a cushion, again and again, while a small network in your browser works out how to turn it over with zero total spin.

**First frame.** Egg-blue room, two hands holding a black and white cat upside down by the paws, large, and beside it title and story as one text: "The Cat Learns to Land. This cat has never landed on its feet." After a second it is let go. Flump. "It will practise until it can."

**Signature moment.** The first time it will land on its feet the page knows at release (the fall is worked out whole). "Wait." The rest of the wall clears, the camera leans in, the fall slows to an eighth of life, yellow arrows round each half show how much spin each has, one against the other, and the cushion says 0.000. It lands ("Oh."), sits down with its eyes shut, and an atomic-age starburst springs open on the wall behind it. Untouched this comes after about 20 to 30 seconds, on the fifth to seventh fall.

**Where the look comes from.** Mid century picture books printed in a few flat inks: egg blue, brick red, cream, a blue-black, a yellow for eyes, sleeves and arrows. Dry-brush second tone, flat offset shadow, slightly wonky edges, print grain. Type: Darumadrop One. The strips on the washing line are Marey's 1894 chronophotographs.

## Files

- `model.js` the mechanical cat. A small tracing compiler records one falling step and generates both the forward function and its exact reverse-mode adjoint. Also `parts()` and `momentum()`, a second, plain description of the same body used to measure the spin without asking the integrator.
- `learn.js` the worker: batches of 40 falls, backpropagation through all 64 steps of the fall, Adam. 1,900 weights, two hidden layers of 32. Three lessons every third of a second while it is still hopeless (at most 700), then one, and it stops after 1,600.
- `cat.js` the visible cat: 25 round bones and a head as one smooth implicit surface, marched only inside its bounding box (pass 1: flat colour, depth, part; pass 2: ink lines from depth steps, wall shadow). Face, belly, socks are painted in body coordinates. `plain()` is a canvas 2D cat for machines without WebGL2.
- `room.js` room, cushion with the readout, starburst, hands. Canvas 2D.
- `main.js` states (hold, fall, land, come, lift, grab, poise, replay), landing springs, faces, captions, strips, layout, camera.
- `sound.js` flump, let-go, one pleased chirrup at the first good landing. Off until asked for.
- `lab/tools/falling-cat/check.mjs` science checks and learning curves, `tricks.mjs` which joint does how much of the turning, `stage.mjs` after how many lessons the falls on the stage end on the feet, `after.mjs` the same for a cat that has already learned and is then changed.

## Tricks in main.js

- `foresee(rec)` finds the moment of contact in the recorded fall and judges it. Only then is `rec.first` set, once per kind of cat (Earth, Moon, dinner, wool), and only if it was let go upside down. Dropping it the right way up gets "That does not count."
- `#world` holds everything that is in the room and is scaled as one, about the foot of the cushion; words and links that must stay put are outside it. `sheets()` gives the canvases more pixels while the camera is close. Upright phones do not zoom, the cat already fills the width.
- `turns()` draws the arrows: length is the measured angular momentum of each half about the length of the cat. A ring seen edge on would be a line, so it is always drawn a little open. That is the one liberty.
- The strip of the first good landing gets a star and, like the very first fall, is never taken down.

## The physics

Two halves (chest with head, rump with tail) joined by a spine that bends two ways and twists; legs fold and stretch in pairs; the tail is a rod with two angles; the head is a ball that may look around. Masses 3.6 kg in all (4.1 kg after dinner, with a quarter more speed in the back). In free fall the angular momentum is zero, so the turn of the waist is `-I(s)^-1 h(s, ds)`: orientation is a function of the shape path alone. Exact exponential update, midpoint shape. Joint targets go through two muscle lags and a speed limit (twist 1,030 deg/s, legs 90 ms for the full stretch, spine fold about 110 deg in and 45 deg back).

The network sees down in the waist frame, joints, muscle targets and time left. Left and right are mirrored once at release, so it only learns one side.

A fall on screen is computed whole at release (256 steps) and then played back slower than life. The landing is a different thing: springs and poses made to look right, no claim of physics.

## Simplified on purpose

No air. Legs move in pairs. The spine is one joint with two halves (drawn as a curve). The head drawn is 13 percent too big. A small curl of the drawn tail is not in the mechanics. The Moon keeps the same cat and lowers g to 1.62. On the Moon it usually succeeds at once, because it has two and a half times as long; the captions say so.

## Verified, and how

- `check.mjs`: step gradient against central differences, worst relative error 4e-10; whole-fall gradient to 3e-10; total spin measured from the parts at most 7e-5 kg m2/s at 256 steps while each half reaches 0.08; a closed loop of shapes turns the body 61.51 degrees, as does a separate RK4 integrator (0.005 degrees apart at 256 steps). In the live page the largest total seen was 9e-5, so the three decimals are honestly zero.
- `stage.mjs`: from random weights the plain cat lands on its feet from the stage height after about 100 to 260 lessons, with tied legs after 260 to 420.
- `after.mjs`: the fat cat of the first version never landed on its feet. It was made a little lighter (4.1 kg) and got the back muscles to go with it; it now does within 44 lessons of dinner, five seconds or so, in three seeds of three, if it had already learned as a plain cat.
- Browser: 1440x900, 2560x1440, phone upright and on its side, no WebGL and no web fonts and reduced motion together, four times slower CPU, touch, keyboard, hidden tab (nothing moves, nothing is learned), sound (peak -3.4 dB, no clipped samples), console clean, 60 frames a second.

## Known limits, ideas not done

- After dinner it lands low and tilted at first; it counts as on its feet if the two halves are together clearly more up than sideways, and the cushion does the rest.
- How long the first good landing takes depends on the random start: 15 to 40 seconds.
- `self.cat` is a small window into the state for the test scripts.
- Not done: a no-tail switch, naming the trick from the measured shares, sharing a fall by link.
