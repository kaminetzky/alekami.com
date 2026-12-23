# One Room Universe

**One sentence.** The universe is one room big, so when you look out of the door you see your own back.
**First frame.** The same view as a flat drawing at once (inline SVG), then the real room fades in over it: a paper plane in your hand, and through the open door the same room with you in it, in a mustard coat and a hat, seen from behind, waving.
**Signature moments.** (1) The plane leaves by the front door, comes from behind and flies past your ear, goes round once more and hits you in the back of the head about four seconds after the throw. A dotted line stays in the air, the hat jumps, turns over and lands on your eyes. (2) You walk through the coral door and come back as your own mirror image: the note, the clock and the poster read backwards.
**Look.** Mid century picture book: teal, mustard, coral, pale oak, hard sun through a skylight. Lettering lives on things in the room.

## How it is organised (`lab/public/one-room-universe/`)

- `space.js` the shape of the universe: box size, doors, group elements, `wrap()`. Everything else uses it. No DOM, runs in Node.
- `shaders.js` the ray. One room, one body. When a ray leaves the box by a door or the glass it is put back in on the other side (`// the gluing`); through the left/right face z also changes sign. Room, plant, lamp, planes are exact shapes; chair and figure are small distance fields inside a tight bounding box or cylinder.
- `gpu.js` programs, targets, light baking. `art.js` note, poster, clock face, rug, book, picture, drawn once with canvas.
- `you.js` walking, collision, door magnet, springs, the pose. `plane.js` flight. `sound.js` sounds. `main.js` input, captions, autopilot, uniforms, resolution control.

## Tricks

- Handedness is one number, `s` = +1 or -1, for you and for each plane. The yaw is kept in the walker's own frame and never jumps; room directions are that frame with z multiplied by `s`. The camera basis simply becomes left handed.
- Bounced light is really gathered: rays from the six inner faces run through the same gluing (so light goes round too), a few hundred passes over the first seconds, then stop. `tLight` is irradiance per wall, `tGlow` an 8 x 8 blur of what each wall looks like, used to light furniture and figure.
- Antialiasing: the first pass stores a surface key in alpha, the second pass traces three more rays only on edges.
- A body or plane in a doorway sticks out of both sides of the box, so the same body is tested at its second place too (`U[19]`). Your own head is skipped only for the copy whose eye is the camera (`isSelf`).
- Paper plane: a throw roughly towards a repeat of you, with an open door on the line, is guided gently to it. The first lap aims beside the head (`pass`), the second at it. Other throws fly straight and land.
- The dotted line and the stars at the hit are at most 48 balls in the same uniform array (`DOT0`), one set for the whole universe, repeated by the ray like everything else. They shrink close to the eye.
- Hat: `you.hatTrick`. For your own copy the hat is normally not drawn; `U[9].w` (brim) lets it down over the eye after a hit.
- The pointer moves you: height lifts the arm on its side, the head turns, the camera follows by a few degrees (not with reduced motion). On a phone the dragging finger does the same.
- The sun (`SUN`) comes from high behind you, so that it lands on coat, rug and chair and never on the note. The skylight was made longer for that.
- `tone` keeps hue in bright places by scaling with the brightest channel, otherwise the sunlit coat turns lemon.
- The edge pass calls the ray once in a loop. Four written out calls doubled the compile time (4.4 s to 2.3 s cold in headless Chrome). `gpu.settled()` waits for the first real picture before the drawing is faded out.
- Left alone for about 6 seconds the figure throws the plane, looks up, walks a lap, goes through the coral door and back.
- Speed: resolution falls when frames are slow, never more than about 60 pictures a second, about 30 after 3 s without input, about 15 after 20 s, nothing when hidden.
- `?fixed` keeps the resolution, `?small` forces the phone budget, `window.__room` is for tests.

## Verified

- `node lab/tools/one-room-universe/test-space.mjs`: a b a^-1 = b^-1, c commutes, no fixed points (nearest repeat 3.00 m), 2000 random walks of 400 steps agree with the unfolded walk to 3e-14 m, handedness = parity of side door crossings.
- `node lab/tools/look.mjs one-room-universe --wait 9 --script lab/tools/one-room-universe/test-page.mjs`: throws through both doors in both directions hit after 4.0 to 4.2 s, twice round, so a plane that went through the coral door twice is not mirrored when it hits; 400 random walks (27 minutes) never leave the box, never get stuck; the rendered empty room seen by the mirrored walker equals the left-right flip of the ordinary picture in every pixel.
- Astronomy: Planck 2013 and 2015 (papers XXVI and XVIII) and earlier WMAP work searched the microwave background for matched circles and found none. The text says "none found so far", because small or oddly placed circles could still be missed.
- One lap of 4.6 m takes light 15.3 ns.

- Last round of looks: 1440x900, 2560x1440, 844x390, 390x844 with touch; keyboard only; reduced motion, no web fonts and four times slower CPU together; no WebGL (the drawing with one sentence); hidden tab stops the clock of the figure. 60 pictures a second in all of them on the laptop. Sound peaks at -2.4 dB, no clipped samples.
- Not checked after the last changes: a real iPhone, Firefox, and the console on Safari.

## Simplified on purpose

- Light delay is ignored (said in the panel). The sun and the sky light come in at the skylight from nowhere, since such a universe has no outside (also said). Shadows of the repeat upstairs are not in the sunbeam.
- The body and planes do not take part in the bounced light, only in sun shadows and soft contact shadows.
- The plane's flight is a guided glide, not aerodynamics. Nothing on the page claims otherwise.
- Straight ahead you see only one clear figure: repeats along one direction lie exactly behind each other as seen from your own eye. That is correct. Through the coral door they alternate and spread out.

- The head and gaze of the figure turn further than the camera does when the pointer moves, so that the answer can be seen from 4.6 m.
- From a corner, a plane can miss the door on its second lap and hit the wall.

## Ideas not done

Reflections in the glass floor; a repeat of you knocking on the door; more to throw.
