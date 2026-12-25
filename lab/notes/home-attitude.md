# attitude

## The picture

**Composition:** two flat fields, sky above and earth below, meet in one straight line through the very middle of a name that is as wide as the page; the links stand at the bottom, exactly below the first and the last letter. **Light:** none, no shadow, no gradient, nothing but edges. **Colours:** three inks, pale sky `#a6dbf0`, deep earth `#561f0e` (8.8 to 1), and orange `#ff7426` for everything that is bolted to the airplane. **Type:** letters drawn for this page from straight strokes only, tall, heavy and square; the notch of the M ends in the middle of its height, and there the nose of the airplane sits. **Event:** the horizon rocks behind the name like with a student who overcorrects, each swing smaller, every letter changing its ink exactly on the line, until the line rests in the middle of the name.

## What it is

The whole page is an attitude indicator. The name stands still, the world moves.

- **The rule of the inks.** What belongs to the world (horizon, pitch lines, bank scale with its zero mark) moves and is printed in the ink that is not behind it. What belongs to the airplane (index at the top, wings, nose, links) is orange and never moves.
- **Upright.** ALEX over KAMINETZKY, and the horizon comes to rest between the two lines, where a small airplane of two wings and a dot sits. On wide pages the airplane is as large as the page: wing tips at both edges, the nose in the M.
- **The airplane.** An aerobatic trainer at 100 knots: 120 degrees a second at full aileron, 0.2 s to answer, 3 g at full back stick, controls that take 0.2 s to move. Attitude is kept as the direction of gravity in the axes of the airplane, so loops and rolls have no bad angles.
- **The pilot.** A network of 6 inputs, 16 neurons and 2 hands (128 weights). It starts with the habits of a student: weights that were fitted beforehand to a rule that overcorrects. Then it gets 720 lessons, live: 16 flights of 4.5 s each, the error followed back through every step of the flight (backpropagation through time, Adam). That is 14 hours of flying in 0.38 s of computing.

| time | what one sees | lessons |
|---|---|---|
| 0 s | right bank of 20 degrees, finished picture | 0 |
| 1.5 s | overcorrected, 27 degrees to the left; the nose was 4 up and will go 5 down | 10 |
| 2.75 s | only 11 degrees to the right | 121 |
| 3.3 s | within one degree of level | 172 |
| 3.6 s | within half a degree, then still | 200 |
| 4.5 to 10 s | light turbulence fades in, 0.6 degrees of bank on average, 1.5 at most | 720 at 7.9 s, then the exam |
| 9 to 32 s | the first standard rate turn: 3 degrees a second takes 15.35 degrees of bank at this speed, rolled in and out over 5 s each | |
| every minute | the next turn, the other way | |

**The gesture.** Dragging is a yoke: right rolls right, down is nose up. Let go and the network flies home. A sideways flick rolls all the way round: nose up first, full aileron, the network rolls out the last 30 degrees. The arrow keys do the same as the yoke. Links always win.

**With reduced motion** the page is the level picture and stands still. The yoke still works, the flick does not roll.
**Without scripts** the same poster in a heavy system face, letters still two inks on the horizon.

## The code (39 KB, five files, nothing from outside)

- `index.html`: head, heading, two links, two strips for the iPhone. The scripts come first and the last line of the body draws, so the first picture that is painted is already complete.
- `style.css`: the three inks, the margins (the picture reads its column from here), the links, the page without scripts.
- `letters.js`: every letter as a list of corner points, and `line()`, which sets a line on whole pixels. Used for the name and the two links.
- `flight.js`: airplane, pilot, lessons, exam, wind. The same file runs in the tests.
- `main.js`: layout, one frame, the clock, the hands. The change of ink is one trick: earth is printed on a clear canvas over a sky coloured page, and where two shapes of earth meet they cancel (`xor`). No clipping, no second copy, no seam.

Tools in `lab/tools/home/attitude/`. In node: `gradient.cjs`, `learn.cjs`, `student.cjs` (makes the student), `plan.cjs` (searched the timetable of the lessons), `weights.cjs` (writes both sets of weights into `flight.js`), `school.cjs` (the opening as the page flies it, and other seeds), `calm.cjs` (turbulence, turn, roll), `hands.cjs` (wild visitors). In the browser through `look.mjs`: `opening.mjs`, `phone.mjs`, `states.mjs`, `still.mjs`, `slow.mjs`, `edges.mjs`, `final.mjs`.

## What was checked

- **Slopes** of the lessons against measured ones: worst relative error 8e-8.
- **The opening** with the page's own dice and with 40 other seeds: all 41 end level, within one degree after 3.2 to 3.7 s. The same with errors of 1e-12 to 1e-4 in the weights, because another browser may round differently.
- **The exam** on the page: 24 upsets, at most 3 degrees left after 6 s, otherwise the spare pilot takes over. The page's pilot has 0.7 at worst, the 40 others 0.5 to 1.4. The spare pilot was never needed.
- **Recovery:** 80 random upsets up to inverted, within one degree after 3.9 s in the middle and 6.2 s at worst. 300 visitors who throw it about for five seconds: within two degrees after 2.7 s in the middle, 5.8 s at worst, nobody left hanging. A flick at any moment of the opening ends well too, 3.8 to 5.1 s later.
- **The roll:** once around in 3.2 to 3.6 s, nose between 6.5 up and 7 down (17 down if the flick comes out of a steep bank), level 3.8 to 4.7 s after the flick. Tried with mouse and thumb.
- **Speed:** 60 pictures a second in the opening and in the roll, worst frame 17 ms. All lessons 0.38 s of computing. On a computer four times slower they take 1.6 s, and the opening still runs at full speed with 60 pictures a second. Calm: 28 pictures a second and 4 ms of script a second.
- **Sizes:** 1440x900, 2560x1440, 1280x640, 1024x768, 768x1024, 844x390 with and without notch, 430x932, 390x844, 360x640, every picture looked at. Resizing in flight, hidden tab, hover, focus, keys, reduced motion, no scripts.
- **iPhone strips:** simulated in 17 attitudes. They take the ink in the middle of the edge and end where the horizon crosses it; never more than 12 pixels differ from the picture below.
- **Aviation:** scale marks at 10, 20, 30, 45, 60 with longer ones at 30 and 60, zero mark that rides with the horizon under a fixed index, labels every 10 degrees of pitch, arrows back to the horizon beyond 50 up and 30 down, a strip of sky or earth that stays in steep attitudes: as in the [G1000 guide](https://www.manualslib.com/manual/413911/Garmin-G1000h.html?page=91) and the [G500 guide](https://www.manualslib.com/manual/1230544/Garmin-G500.html?page=50). Roll rate from two flight tests of the Super Decathlon ([AOPA](https://www.aopa.org/news-and-media/all-news/2002/october/pilot/avalanche-american-champion-super-decathlon), [Plane & Pilot](https://www.planeandpilotmag.com/article/the-new-super-decathlon/)), which say 180 and 90; this one has 120.

## What is different from the plan, and why

- The second swing is 11 degrees, not 25. The timetable of the lessons was searched for an arrival at about three seconds without a kink, and a swing of 25 degrees takes too long to come back from.
- The student is prepared, not random. Of 40 networks with random weights 13 rolled away beyond 60 degrees, most of the others drifted, and only 2 rocked to and fro like a student.
- Earth is a little redder and orange a little lighter than planned, so that the words on the links reach 4.9 to 1.
- The 5 degree lines lie behind the name most of the time and are left out there.
- A roll needs a flick, not only a fast drag, so that nobody rolls by accident.

## What is not perfect

- Seen only in headless Chrome. Real Safari, a real iPhone and Firefox are still to do; the strips behind the iPhone's bars above all.
- Nothing says that somebody learns to fly here. Who does not know sees a page that finds its balance.
- The opening is the same film at every visit, because the dice are fixed.
- To somebody who has never seen the instrument the scale is a handful of dashes, most of all in a steep bank.
- Recovery from inverted takes nearer four seconds than three.
- The canvas stops at two pixels per point, so on phones with three the name is a touch softer than the links.
- Between its turns the page is very quiet. That is on purpose, but it is the least eventful of pages if nobody touches it.
