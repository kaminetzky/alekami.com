# attitude

## The picture

**Composition:** two flat fields, sky above and earth below, meet in one straight line through the very middle of a name that is as wide as the page; the links stand at the bottom, exactly below the first and the last letter. **Light:** none, no shadow, no gradient, nothing but edges. **Colours:** three inks, clear sky `#8bd4f4`, deep earth `#561f0e` (8.0 to 1), and orange `#ff7426` for everything that is bolted to the airplane. **Type:** letters drawn for this page from straight strokes only, tall, heavy and square; the notch of the M and both open corners of the N end in the middle of their height, where the horizon comes to rest, and in the M sits the nose of the airplane. **Event:** the horizon rocks behind the name like with a student who overcorrects, every letter changing its ink exactly on the line, until the line rests in the middle of the name; then the pilot flies one aileron roll and settles into slow turns.

## What it is

The whole page is an attitude indicator. The name stands still, the world moves.

- **The rule of the inks.** What belongs to the world (horizon, pitch lines) moves and is printed in the ink that is not behind it. What belongs to the airplane (wings, nose or dot, links) is orange and never moves.
- **Upright.** ALEX over KAMINETZKY, and the horizon comes to rest between the two lines. On every page the airplane is as large as the page: wing tips at both edges, on wide pages the nose in the M, upright a dot in the middle.
- **The airplane.** An aerobatic trainer at 100 knots: 120 degrees a second at full aileron, 0.2 s to answer, 3 g at full back stick, controls that take 0.2 s to move. Attitude is kept as the direction of gravity in the axes of the airplane, so loops and rolls have no bad angles.
- **The pilot.** A network of 6 inputs, 16 neurons and 2 hands (128 weights). It starts with the habits of a student: weights that were fitted beforehand to a rule that overcorrects. Then it gets 720 lessons, live: 16 flights of 4.5 s each, the error followed back through every step of the flight (backpropagation through time, Adam). That is 14 hours of flying in 0.4 s of computing.

| clock | what one sees | lessons |
|---|---|---|
| 0 to 0.5 s | right bank of 20 degrees, finished picture, still, so that it can be read | 0 |
| 2.2 s | overcorrected, 21 degrees to the left; the nose was 4 up and goes 5 down | 36 |
| 3.6 s | only 8 degrees to the right | 145 |
| 4.2 s | within one degree of level | 233 |
| 4.6 s | within half a degree, no swing back; it rests for three seconds | 307 |
| 6.7 to 7.1 s | nothing to see: the last lesson, then the exam | 720 |
| 7.7 s | the exam is passed: with the wings level the nose comes up 11 degrees, then one slow roll to the right (96 degrees a second), every letter turns over twice; level again after 7 s | |
| 15 to 50 s | a standard rate turn to the right through 90 degrees: 3 degrees a second takes 15.35 degrees of bank at this speed | |
| every two minutes | one turn to the right, one to the left, 25 s level between them | |

**The gesture.** Dragging is a yoke: right rolls right, down is nose up. Let go and the network flies home. A sideways flick rolls all the way round at full aileron. Near level the stick comes back with the angle that is left, and between 20 and 6 degrees the network takes over (`around` in `flight.js`). The arrow keys do the same as the yoke. Links always win. Whoever touches the page before the seventh second does not get the roll of the pilot: they have the controls.

**With reduced motion** the page is the level picture and stands still. The yoke still works, the flick does not roll. Switching the setting in the open page starts it again.
**Without scripts**, or when one of the files is missing, the same poster in a heavy system face, letters still two inks on the horizon.

## The code (40 KB, five files, nothing from outside)

- `index.html`: head, heading, two links, two strips for the iPhone. The scripts come first and the last line of the body draws, so the first picture that is painted is already complete. If anything throws there, the page goes back to the poster without scripts.
- `style.css`: the three inks, the margins (the picture reads its column from here), the links, the page without scripts.
- `letters.js`: every letter as a list of corner points, and `line()`, which sets a line on whole pixels. Used for the name and the two links.
- `flight.js`: airplane, pilot, lessons, exam, wind. The same file runs in the tests.
- `main.js`: layout, one frame, the clock, the hands. The change of ink is one trick: earth is printed on a clear canvas over a sky coloured page, and where two shapes of earth meet they cancel (`xor`). No clipping, no second copy, no seam. The name is a path, not a bitmap, so a lost canvas can always be printed again.

Tools in `lab/tools/home/attitude/`. In node: `gradient.cjs`, `learn.cjs`, `student.cjs` (makes the student; its aileron was then turned down to 0.83, by hand, in `student.json`), `plan.cjs` (searches the timetable of the lessons), `weights.cjs` (writes both sets of weights into `flight.js`), `school.cjs` (the opening as the page flies it, and other seeds), `show.cjs` (the roll after the exam), `calm.cjs` (turbulence, turns, headings, flick), `hands.cjs` (wild visitors). In the browser through `look.mjs`: `roll.mjs` (opening and roll, moment by moment), `opening.mjs`, `phone.mjs`, `states.mjs`, `still.mjs`, `slow.mjs`, `robust.mjs`, `edges.mjs`, `final.mjs`.

## Second round: what changed after two critics

- **The bank scale is gone**, everywhere, with its zero mark and the orange pointer. Alex had removed the same thing from the live page, and in a bank it was a handful of loose dashes. Horizon, wings, nose and two numbered pitch lines are enough for a pilot. The 5 degree lines went too. A pitch line that comes near the name now gets smaller as a whole; stubs of lines were the last crumbs.
- **The name grew**: 42 percent of the height on wide pages (was 38), 26 for each line upright (was 22). ALEX is lighter, so the two lines come closer in weight. M I N and E T Z are more open.
- **The N** has a diagonal chosen so that both open corners end at the middle of the height. At rest the horizon passes through three points: M, N, N.
- **The airplane on the phone** is as wide as the page. When the horizon lands it slides under both wings.
- **The opening** holds its first picture for half a second, swings less hard (40 degrees a second at most, was 52) and lands in one second with at most 17 degrees a second (was 28 in half the time).
- **The roll after the exam** is new. Most visitors never touch a page, and the best thing this one can do was hidden from them. It also shows, without a word, that the page can be flown.
- **The turns** are true quarter circles now, and the banked picture fills more than half of every two minutes.
- **The links** have smaller cut corners, no bite in the B.
- **The sky** is clearer, `#8bd4f4` instead of `#a6dbf0`.
- **Sturdier**: canvas printed again after a lost context, after sleep and on return; keys let go under Cmd or Alt; a mouse button that came up elsewhere; no resolution below one pixel per point; a pressed look for links on the iPhone; late lessons may wait when a device is slow.

Not followed: putting all files into one `index.html`. The page now survives every missing file, and separate files stay readable and are what the tests load.

## Values found by trying

- Timetable: `plan.cjs`, 1600 tries in two searches. First lesson after 1.2 s, 77 lessons a second for 170 lessons, step size growing from 6e-5 (e-fold in 49 lessons) up to 0.0138, dice 17. The price of rolling fast in the lessons went from 0.3 to 0.4: it makes the landing softer, and turbulence had to go down with it (0.24 to 0.15).
- The roll after the exam: 1.6 s of pulling first, eased in, so that the nose rises with 11 degrees a second at most and not 19; 80 percent aileron. Less pull and the nose falls 7 degrees; full aileron looks hurried when nobody asked for it. The plan of the turns waits until the roll is over: before, the network already wanted the bank of the coming turn while the roll came round, and the horizon caught itself 5 degrees before level.
- Marks: 0.46 of the free sky above the name, 7 pixels thick on a laptop. Thinner and smaller ones looked like dust next to letters this large.

## What was checked

- **Slopes** of the lessons against measured ones: worst relative error 5e-7.
- **The opening** with the page's own dice and 40 other seeds: all 41 end level, half a degree after 4.05 to 4.27 s of flight, none swings back past level. The same with errors of 1e-12 to 1e-4 in the weights, because another browser may round differently.
- **The exam** on the page: 24 upsets, at most 3 degrees left after 6 s, otherwise the spare pilot takes over. The page's pilot has 0.8 at worst, the 40 others 0.5 to 1.4.
- **The roll after the exam** in the real page, 14 flights: nose 11 up at the start, 3 up when inverted, at most 3 down at the end; near the end the horizon never speeds up again and never stops short of level; within 1.5 degrees 7 s after the first pull.
- **The turns:** headings change by 89.4 and 90.3 degrees, bank 15.3.
- **Recovery:** 300 visitors who throw it about for five seconds: within two degrees after 2.7 s in the middle, 5.7 s at worst, nobody left hanging. A flick at any moment ends well, 4.0 to 5.1 s later (in the first three seconds the nose may fall to 37 down, the pilot is a student then).
- **Turbulence:** 0.6 degrees of bank on average, 1.6 at most.
- **Speed:** 60 pictures a second in the opening and in the roll, worst frame 17 ms, laptop and phone size. All lessons 0.4 s of computing. On a computer four times slower they take 1.6 s and everything still runs at 60 pictures a second. Calm: 28 pictures a second when nothing turns, 37 while a turn is rolled in, 4 ms of script a second.
- **Sizes:** 1440x900, 2560x1440, 3440x1440, 1280x640, 1024x768, 1000x1060, 768x1024, 844x390 with and without notch, 667x331, 430x932, 390x844, 390x664, 360x640, every picture looked at, no problem reported. Resizing in flight, hidden tab, hover, focus, keys, reduced motion, no scripts, each of the four files missing.
- **iPhone strips:** simulated in 17 attitudes. They take the ink in the middle of the edge and end where the horizon crosses it. On the phone at most 9 pixels differ from the picture below; on its side a pitch number that leaves the page is cut off 6 points early.
- **Aviation:** a right bank lifts the right end of the horizon, nose up moves it down; labels every 10 degrees of pitch, arrows back to the horizon beyond 50 up and 30 down, a strip of sky or earth that stays in steep attitudes: as in the [G1000 guide](https://www.manualslib.com/manual/413911/Garmin-G1000h.html?page=91) and the [G500 guide](https://www.manualslib.com/manual/1230544/Garmin-G500.html?page=50). Roll rate from two flight tests of the Super Decathlon ([AOPA](https://www.aopa.org/news-and-media/all-news/2002/october/pilot/avalanche-american-champion-super-decathlon), [Plane & Pilot](https://www.planeandpilotmag.com/article/the-new-super-decathlon/)), which say 180 and 90; this one has 120.

## What is different from the plan, and why

- No bank scale (see above).
- The second swing is 8 degrees, not 25. A swing of 25 degrees takes too long to come back from.
- The student is prepared, not random. Of 40 networks with random weights 13 rolled away beyond 60 degrees, most of the others drifted, and only 2 rocked to and fro like a student.
- Earth is a little redder and orange a little lighter than planned, so that the words on the links reach 4.9 to 1.
- A roll needs a flick, not only a fast drag, so that nobody rolls by accident.

## What is not perfect

- Seen only in headless Chrome. Real Safari, a real iPhone and Firefox are still to do: the strips behind the iPhone's bars, the canvas after a long time in the background, the pressed links.
- Nothing says that somebody learns to fly here. Who does not know sees a page that finds its balance and then shows off.
- The opening is the same film at every visit, because the dice are fixed.
- Upright, KAMINETZKY is necessarily narrow: its strokes are 25 pixels where ALEX has 46.
- On screens with one pixel per point the gaps between E, T and Z are only a few pixels wide on a 360 point page.
- Recovery from inverted takes nearer four seconds than three.
- The canvas stops at two pixels per point, so on phones with three the name is a touch softer than the links.
