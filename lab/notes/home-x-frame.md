# x-frame: notes

**The picture in five sentences.** The page seen from straight above, at night, flat like a screen print: ALEX over KAMINETZKY in one solid block of heavy capitals across the whole width. The X is an X frame quadcopter, near black plum in front of a hard disc of its own lamp light, and that lamp is the only light on the page. The light falls off in flat rings, each wider than the last, from yellow over orange and crimson to plum and night; the letters are thick blocks, three steps lighter than the ground beside them, and each throws its exact shadow away from the X, long enough to be seen from head to foot. The type is drawn for this page out of straight strokes, and the two links are low blocks in the same letters that end flush with a letter of the name. The event: the X leaves the word to learn to fly, flies one lap around the name with all shadows turning under it, comes home, and the shadows run out again as it sinks.

## What happens when (seconds)

- 0: finished picture, the X stands in the word. 0.35 rotors turn slowly.
- 0.7 to 4.5: three hops, flown by the real network after 0, 25 and 90 steps of learning. The first tips and skids about half a letter away, the second is better, the third ends in its place.
- 4.6 lift, 5.3 to 11.2 one lap clockwise with 900 steps of learning, 11.2 to 13 it sinks and the shadows grow, then it hovers.
- Afterwards: hover in light wind. The height swells by up to 5 mm in two slow waves (7.1 and 11.2 s), the feet of the shadows go up and down by 29 px on a laptop and 40 px on a phone. At most 30 pictures a second. A slower lap (8 s) every 55 s.

## Gesture

Press anywhere: it flies its lamp to the finger, high while it is on the way, and once it is there it sinks a little and the shadows grow. A short tap or click works too: the flight there is finished, it stays for a third of a second and goes home. Press on the drone itself: the finger holds the frame at that point like a rubber band, so it can be dragged and thrown. Let go: home. If it lands on its back it rolls over its rotors onto its feet (0.7 s, the one scripted motion, `righten`), about one rough throw in eight. During the hops the finger waits until the learning is done (about a second).

## Files (`lab/public/home/x-frame/`)

- `fly.js`: the physics (rigid body with quaternion, four motors with 60 ms lag, thrust to weight 2.2, drag, gyroscopic term, Cheeseman and Bennett ground effect, four sprung feet with friction, the hand) and the network, 18 inputs, 32 hidden, 4 motor commands, 740 weights. Metres; an X is 30 cm. Works in the frame of the drone, so heading does not matter.
- `learn.js`: backpropagation through that physics by hand, 16 drones for 40 steps of 20 ms per lesson, Adam, 900 lessons. `good(w)` is the exam: hold still and recover from twelve throws.
- `school.js`: the worker. Sends snapshots at STOPS, then the result, then closes.
- `spare.js`: weights learned before. Loaded only if the worker fails, fails the exam or takes 9 s.
- `pilot.js`: order of events. Moves a target only, the network flies. All timings live here. `route` turns the line of the lap into a table of places, one for every step of the clock. `square` turns the frame to the nearest quarter turn, because an X looks the same after it.
- `letters.js`: the face. Every glyph is a few convex pieces; `w` is a width axis (1 on a laptop, 0.66 on a phone).
- `light.js`: `layout` (everything that depends on the window, the links too) and `draw`. `change` says how many pixels two poses differ. Tune the picture here: `INK`, reach of the rings (`far * 1.15`), length of the shadows (`feet`), the line of the lap, spacing of the letters.
- `main.js`: canvas, loop, sizes, links, finger, reduced motion, late pictures.

## How the picture is made

- Rings: equal illuminance, z / r^3 times ((1 + cos a) / 2)^3 for the lamp's own pattern, solved for 144 directions with a few fixed point steps, each only half as long as it could be: with whole steps the radius swings to and fro when the frame leans more than 28 degrees, and the disc under a thrown drone had a bite. The lamp is fixed to the airframe, so rings slide and stretch when it leans.
- Every ring is one band (its rim and the next one 1.5 px inside, evenodd), kept as a Path2D for all seven coats of a picture.
- Shadows: hull of each convex piece and its projected top, all in one path (nonzero), used as a clip under which the rings are painted again two steps darker. Tops: same clip trick, three steps lighter.
- Thickness of the letters is solved per window from where the feet of the shadows should be while the X stands: a little below the lower edge of the links in every wide window (21 px at 1440x900), 84 percent of the way down to the links on an upright one. In the hover they are some 20 to 60 px shorter, so in a wide window they stay behind the links (782 to 811 at 1440x900, links 752 to 828) and never stand on them.
- In wide windows the letters of ALEX are thicker than the surname, just enough for the shadow of the E to reach the top of the page before the L does (`thick1`). Before, a wedge of light hung from the edge between the two.
- The place of the X is printed two steps lighter than the light around it (one step in the shade) and never darker than crimson, so ALEX can be read while the X is away. It grows from hairlines with distance, otherwise it peeps out under the swaying X.
- The link blocks never get darker than orange (`paint(..., 3)`), so the plum words on them have 6.7 to 1 or better. The drone is drawn below them, and the finger's target keeps clear of them.
- Corners of the letters and edges of the links lie on whole pixels of the canvas.
- The lap: a rounded box with home on its right side. In a wide window its lower side keeps .68 of a letter height above the links, because they lie above the canvas and would cover the drone: that is the frame with its rotor circles (.63) and a gap as wide as the one between the two links (13 px at 1440x900). Where there is room (tablets) it stays just clear of the name instead. The frame flies as an upright X until it has passed them and makes its quarter turn in the second half of the lap. 0.62 m/s, away with 0.9 and braking with 0.5 m/s2, at most 1.6 m/s2 in a bend, then averaged over a third of a second twice. The target runs 0.045 s2 times the acceleration ahead, that is what the network lags (fitted, see the values below).

## Simplified on purpose

- The floor is one flat plane at the height of the page; the drone's feet do not notice the letters. Nobody can see it from above.
- Tops of letters use the ring of the ground below them (plus three steps), not their own smaller distance to the lamp. It looks printed, and contrast is the same everywhere.
- The drone gets a little bigger with height (eye 1.6 m above), the letters show no sides.
- Shade is not black: two steps darker, as in a print.

## Tried and dropped

- Shadows that run off the page (the first version): one black field with a few slivers, nobody saw that they are the shadows of letters. With their feet on the page the ground below them is lit and the picture has three more colours.
- Very short shadows in flat windows (feet above links that stand close under the name): looked like the drop shadow of a cheap 3D title. There they now run on behind the links.
- The lap through seven points with an easing: crawled, was flung through the turn at the A (92 px off, 992 px/s), overshot, and the lamp left the page.
- Turning the state by a quarter at the end of a lap: one picture with an X 30 percent smaller. Now the wanted heading just goes on counting.
- Tight Z and K on phones: a hairline of light that blinked. ZK +.07 keeps a clear ray of 1 to 5 px between them there, a second beam next to the one between K and Y. Closing the gap (-.05) also worked and was duller. On wider letters no ray ever passes, so there it only tore the word apart (30 px next to 17 at 1440x900): now +.07 is for the narrow face alone (w below .7), and T, Z, K stand 17 and 22 px apart like E, T and N, E. TZ at 0 was tried too: on tablets it lets a hairline of light through between T and Z.
- Feet of the shadows just above the links (windows of 16:10 and taller): a row of small saw teeth on the links like a crown, and the ray between K and Y was short.
- The lap lower in wide windows: for up to 1.2 s the arms and rotors slid under the links. Half a letter height above them keeps only the arms clear, the rotor circles were still cut for .7 s.
- A lap that dips on the right, below K and Y, and climbs over the links (with a full quarter turn or without): in a flat window the lamp got below the name for .4 s at best, and only when the rotors touched GITHUB. Not worth a second kind of line.
- Hot inks in Display P3: more vivid, but the crimson drifts to magenta, and it could not be looked at on a real screen here.
- Tight letters in KAMINETZKY: all shadows merged into one black mass. They need gaps of .2 to let rays through.
- The place of the X one step darker: disappeared in the shade, the name read ALE.
- Translucent rotor discs: dirty grey over cream. Hairlines only, blades are seen only while they turn slowly.
- Links as cream words on dark plates (not recognisable as links) and as plain cream blocks (the brightest thing on the page). Now they take part in the light.

## Values found by trying

- Height of the lamp: 111 standing, about 121 in the hover, 160 on the lap, 148 to 190 for the finger (mm). Lower than 148 a foot touches the floor when it leans.
- Lead of the target in the lap: without it the drone lags 0.029 s2 times the acceleration (fitted over two nets and the spare weights), with .1 it overshoots, .045 leaves 6 px on a phone and 24 px on a laptop, gusts included.
- Turn on the lap: `ease(2 t / T - .8)`. With -1 it was not square yet when it came home and waited half a second, with less than -.7 it saves nothing more.
- Top line of the lap: lamp .34 of a letter height below the edge. Then never more than 18 percent of the frame is outside (60 before), and it covers the upper half of L and E for about half a second each. The name is whole again below it.
- Rotor circles: U / 140, from 1 to 3 px.

## When things go wrong

- Late pictures: the middle of 40 picture times over 24 ms means one try with .7 of the pixels. If that does not make them at least 20 percent faster, the browser itself holds back (a phone that saves power) and it goes back to sharp and never tries again. Never fewer than one pixel of the canvas per pixel of the page.
- A script that is missing or throws at the start: the class js is taken away again and the plain poster with the links appears (`index.html`).
- The browser takes the canvas away and gives it back: the scale is set again before every picture.
- The window changes during the lap: the old line leads nowhere, it flies home.

## Tests (`lab/tools/home/x-frame/`)

- `learn.test.mjs`: gradient against finite differences, worst relative error 5e-7; progress of the learning.
- `exam.mjs 30`: 30 seeds, 30 pass at once, 1.55 s typical, 1.94 s longest in node on this Mac; 1.0 s in Chrome.
- `opening.mjs 0,25,90 page`: flies the opening of the five seeds, prints each hop. They were picked out of 400 for hops that fail nicely (about 1 seed in 7 does); a new network, STOPS or physics needs a new pick (criteria: lean 11 to 17 degrees, skid 9 to 24 cm, third hop ends within 5 cm).
- `hands.mjs 200`: 200 rough throws for every seed and the spare weights: none lost, home and square with the line after 6.6 s at most, at most 4.2 degrees crooked.
- `clear.mjs`: what the drone hides on its lap, in 19 window sizes: distance of arms and rotors to the links, seconds in which letters are covered, seconds with the lamp below the name. `ALL=1 CHECK=1` flies all six sets of weights at both speeds (228 laps, nearest rotor 5 px, on a phone on its side) and fails if anything touches a link. With a file name it draws the way.
- `lapfilm.mjs out.png W H`: a contact sheet of the lap without a browser. `look6.mjs`: the same moments in the real page in ordinary window sizes.
- `lap.mjs`: the lap and a minute of calm air in eight window sizes. Speed 0.63 to 0.68 m/s, lean 7 to 13 degrees, home within 1 cm, down in 1.8 s.
- `still.mjs`: stills without a browser, and `fly` for a contact sheet of the opening. The quickest way to judge a change of the picture. `FROM=/some/folder` draws an older copy of the page, to compare.
- `look4.mjs` (laptop, watched from the inside), `look5.mjs` (phone and everything that goes wrong), `slow.mjs`, and the older `look1.mjs` to `look3.mjs`: scenarios for look.mjs.

## Checked in the page (headless Chrome on this Mac)

- 60 pictures a second in the opening, 1440x900 and 390x844 at two pixels, also with the processor slowed down four times. One picture takes 0.2 ms of script.
- Calm at 1440x900: 1.5 to 2.4 percent of the main thread in four runs on a busy computer (5.6 before), 25 to 29 pictures a second.
- A picture never shows a shrunken or jumping X, also when the lap is interrupted.
- 30 pictures a second forced on a phone with three pixels per point: 780, 546, 780 pixels wide, sharp after about three seconds.
- Graphics process stopped on purpose, one script blocked, worker blocked, tab hidden and shown, phone turned during the lap and back, reduced motion (no step, no learning), keyboard focus.
- Not relevant here: no web font, no WebGL.

## What is weak

- Not seen on a real iPhone, in Safari or in Firefox. The colours of the strips behind the bars were chosen from the picture: plum at the top, near black at the foot, crimson at the foot when the phone lies on its side.
- On the lap the drone covers letters. In a wide window two or three at a time are more than half hidden for about two seconds in all (1.1 before, but then it slid under the links), in flat windows (1440x789, 1920x970) it passes over the surname and the feet of ALEX, because there is no room between the name and the links. The other line can always be read. On phones about one second.
- On its way at the height of the lap the shadows are shorter, so in tall wide windows their feet stand just above the links for a moment, only while it moves.
- Now and then in the lap a wedge of light still shows at the top edge above A, between the shadows of L and E. It is gone in the first picture and in calm air.
- The first two hops can skid so far that one rotor crosses the right edge of the page for a second.
- When a window is resized through a square, letters, shadows and links change to the upright layout in one step.
