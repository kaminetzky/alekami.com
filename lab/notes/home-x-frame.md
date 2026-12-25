# x-frame: notes

**The picture in five sentences.** The page seen from straight above, at night, flat like a screen print: ALEX over KAMINETZKY in one solid block of heavy capitals across the whole width. The X is an X frame quadcopter, near black plum in front of a hard disc of its own lamp light, and that lamp is the only light on the page. The light falls off in flat rings, each wider than the last, from yellow over orange and crimson to plum and night; the letters are thick blocks, three steps lighter than the ground beside them, and each throws its exact shadow away from the X down to the edge of the page. The type is drawn for this page out of straight strokes, and the two links are low blocks in the same letters, bottom left on a laptop, as wide as the name on a phone. The event: the X leaves the word to learn to fly, flies one lap around the name with all shadows turning under it, comes home, and the shadows run out again as it sinks.

## What happens when (seconds)

- 0: finished picture, the X stands in the word. 0.35 rotors turn slowly.
- 0.7 to 4.5: three hops, flown by the real network after 0, 25 and 90 steps of learning. The first tips and skids about half a letter away, the second is better, the third ends in its place.
- 4.6 lift, 5.4 to 12 one lap clockwise with 900 steps of learning, 12 to 13 it sinks, then it hovers. Longer than the 8 s of the brief: 8 was too hurried for something with this much light in it.
- Afterwards: hover in light wind (sway up to 8 mm = 8 px on a laptop, 2 to 3 px on a phone, usually much less), 30 pictures a second, a slower lap (9 s) every 55 s.

## Gesture

Press anywhere: it flies its lamp to the finger. Press on the drone itself: the finger holds the frame at that point like a rubber band, so it can be dragged and thrown. Let go: home. If it lands on its back it rolls over its rotors onto its feet (0.7 s, the one scripted motion, `righten`), about one rough throw in eight. During the hops the finger waits until the learning is done (about a second).

## Files (`lab/public/home/x-frame/`)

- `fly.js`: the physics (rigid body with quaternion, four motors with 60 ms lag, thrust to weight 2.2, drag, gyroscopic term, Cheeseman and Bennett ground effect, four sprung feet with friction, the hand) and the network, 18 inputs, 32 hidden, 4 motor commands, 740 weights. Metres; an X is 30 cm. Works in the frame of the drone, so heading does not matter.
- `learn.js`: backpropagation through that physics by hand, 16 drones for 40 steps of 20 ms per lesson, Adam, 900 lessons. `good(w)` is the exam: hold still and recover from twelve throws.
- `school.js`: the worker. Sends snapshots at STOPS, then the result, then closes.
- `spare.js`: weights learned before. Loaded only if the worker fails, fails the exam or takes 9 s.
- `pilot.js`: order of events. Moves a target only, the network flies. All timings live here.
- `letters.js`: the face. Every glyph is a few convex pieces; `w` is a width axis (1 on a laptop, 0.66 on a phone).
- `light.js`: `layout` (everything that depends on the window) and `draw`. Tune the picture here: `INK`, reach of the rings (`far * 1.15`), length of the shadows (`1.1` wide, `.64` upright), spacing of the letters.
- `main.js`: canvas, loop, sizes, links, finger, reduced motion.

## How the picture is made

- Rings: equal illuminance, z / r^3 times ((1 + cos a) / 2)^3 for the lamp's own pattern, solved for 144 directions with a few fixed point steps. The lamp is fixed to the airframe, so rings slide and stretch when it leans.
- Shadows: hull of each convex piece and its projected top, all in one path (nonzero), used as a clip under which the rings are painted again two steps darker. Tops: same clip trick, three steps lighter.
- Thickness of the letters is chosen per window so that at hover height the shadows just leave the page on a laptop, and end above the links on a phone.
- The place of the X is printed one step lighter than the ground, so ALEX can be read while the X is away. It grows from hairlines with distance, otherwise it peeps out under the swaying X.
- The link blocks never get darker than orange (`paint(..., 3)`), so the plum words on them have 6 to 1 or better. The drone is drawn below them, and the finger's target keeps clear of them.

## Simplified on purpose

- The floor is one flat plane at the height of the page; the drone's feet do not notice the letters. Nobody can see it from above.
- Tops of letters use the ring of the ground below them (plus three steps), not their own smaller distance to the lamp. It looks printed, and contrast is the same everywhere.
- The drone gets a little bigger with height (eye 1.6 m above), the letters show no sides.
- Shade is not black: two steps darker, as in a print.

## Tried and dropped

- Tight letters in KAMINETZKY: all shadows merged into one black mass. They need gaps of .2 to let rays through.
- The place of the X one step darker: disappeared in the shade, the name read ALE.
- Translucent rotor discs: dirty grey over cream. Hairlines only, blades are seen only while they turn slowly.
- Links as cream words on dark plates (not recognisable as links) and as plain cream blocks (the brightest thing on the page). Now they take part in the light.
- "A hand's width" of hover height: the lamp has to stay at 12 cm or the shadows get short.

## Tests (`lab/tools/home/x-frame/`)

- `learn.test.mjs`: gradient against finite differences, worst relative error 5e-7; progress of the learning.
- `exam.mjs 30`: 30 seeds, 30 pass at once, 1.55 s typical, 1.94 s longest in node on this Mac; 1.0 to 1.1 s in Chrome.
- `opening.mjs`: flies the opening, prints each hop. The five seeds in `main.js` were picked out of 400 for hops that fail nicely (about 1 seed in 7 does); a new network, STOPS or physics needs a new pick (criteria: lean 11 to 17 degrees, skid 9 to 24 cm, third hop ends within 5 cm).
- `hands.mjs 200`: 200 rough throws for every seed and the spare weights: none lost, home after 5.8 s at most.
- `still.mjs`: stills without a browser (`node still.mjs out.png 1440 900 x y z leanx leany yaw`).
- `look1.mjs`, `look2.mjs`, `look3.mjs`, `slow.mjs`: scenarios for look.mjs.
