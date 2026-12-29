# Home, option "contrails"

**The picture in five sentences.** You stand in a flat field after sunset and look up: a dark strip of land with trees, a breath of mist and one windsock closes the picture, everything above it is sky, and in it stands ALEX over KAMINETZKY, both equally wide, on a laptop as on a phone. The Sun is already four degrees under the horizon, so the only strong light is the glow low on the right, which grazes the grass and is the last sunlight that still reaches the trails eleven kilometres up. The colours run from dark blue overhead through a green blue and a dusty rose to peach and orange; the trails are cream toward the glow, pink away from it, and lilac on the side that is turned away. The letters are light capitals in the proportions of Futura, and they consist of 40 straight strokes, each one a condensation trail that begins as two sharp lines and grows into a real cloud. The event: forty airliners cross the sky, everyone draws one stroke, the old cloud dissolves behind them, and the last stroke of all fourteen letters closes in the same quarter of a second with a flash of the Sun.

## What it is

- **0 s.** The sky is there at once with last time's name in it, soft as cloud, and the new flights are already writing: sharp double lines grow into the old letters.
- **Up to 6.4 s.** Every stroke is drawn by its own aircraft. Where one flies through the old cloud, the cloud is gone half a second later. That is a real thing: the wake of an aircraft clears a lane in thin cloud, a distrail. Between 6.15 and 6.4 s the last stroke of every letter closes and those fourteen aircraft catch the Sun together, once.
- **After 6.4 s.** ALEX leaves upward and grows overhead, KAMINETZKY sinks toward the horizon and shrinks to points, whoever drew a horizontal line leaves along it. The last one is out of the name after about 14 s, some points near the horizon can be seen for half a minute longer.
- **Then** the name only ages: the two lines merge into one soft trail, gold on the side of the glow and fading into the sky on the other, get billows, bend a little. On a laptop it has the sky to itself from about 25 to 40 s, with a few points far away, low over the horizon. From 40 s on the next ones come in from the sides, small and slow, and from 54 s on the big ones come in over the upper edge, as if from behind the visitor. Nobody fades in: everybody flies in over the edge or grows out of the haze as a point. 72 s after the first close the name closes again. The evening gets darker very slowly (half way after three minutes) and never quite night.
- **The gesture.** Draw a line across the sky and let go: an airliner flashes at the point where the finger went down and flies the line. It flies lower than the others, so it is about twice as large and twice as fast in the picture. Half of all lines are done within 8 s (12 s on a phone on its side), long ones that begin at the horizon take up to half a minute. The thin line of the finger stays in front of the aircraft, faint, until it has flown it, like the course line on a map. A tap or a click sends a short one. Twelve at most, they fade after 20 to 34 s.
- **The links** stand on the land under the first and the last letter, in Jost, 24 to 36 px, with a thin line under them that looks like a trail and is drawn again on hover.

One line instead of two only where the window is lower than 560 px or flatter than 9 to 4: a phone on its side, very flat windows.

## Files (61 KB, no libraries, no pictures)

- `plan.js` Where every flight goes and when. No drawing and no memory: the whole sky is a function of the time. The letters, the camera, the flight levels, who keeps clear of whom.
- `scene.js` What is in the picture at a given second: which trails, which old stroke gives way to which new one, stars, windsock, the visitor's flights.
- `draw.js` The painter: turns that into numbers for the graphics chip. `shaders.js` holds the six small programs. `sky.js` the colours, the noise and the trees.
- `main.js` Sizes, the clock, the gesture. `style.css` decides how high the strip of land is, the picture reads it from there.
- Tools in `lab/tools/home/contrails/`: `test.mjs` checks the flight plan, `legible.mjs` measures the contrast of the strokes second by second, `pops.mjs` looks for anything that jumps from one picture to the next, `shot.mjs` makes stills of any second at any size without a browser (it records the WebGL calls and `replay.m` plays them back with OpenGL, Mac only).

Without WebGL2, without JavaScript, or while the graphics context is lost, the name is set in Jost over the same evening as a CSS gradient, in the same place and size. With reduced motion the page shows one still picture, 3 s after the name has closed, draws nothing more, and a line that somebody draws is simply there.

## What is right up there

- **Speed.** Time is not lapsed any more. The aircraft fly 250 m/s, about four times their own length in a second, as real ones do.
- **Trails.** Two streams begin about one wing span behind the engines, are caught by the two wing tip vortices, spread with the square root of their age, and after a minute the instability that Crow described begins to pull them into loops 380 to 440 m long, about 8.6 times the distance of the vortices of a 63 m wing. The wind differs from level to level, which is what bends the letters in the end. Only where the air is moist does a trail last. Everywhere else an aircraft has a wisp of three wing spans, and small ones have none.
- **Airways.** Tracks from 000 to 179 degrees fly at odd levels (FL310 to 410), 180 to 359 at even ones (FL300 to 400). The lower trail passes in front of the higher one. On the same line everybody flies in the same direction.
- **Light and sky.** Venus, Vega, Altair and the others stand where they stood on 10 December 2024 at 40 degrees north with the Sun four degrees down. With refraction the last sunlight still reaches down to about 8 km there, so trails at 9 to 12 km may shine. The aircraft flash when their round body lies in the direction that mirrors the Sun.
- **Windsock.** 6 m high, the cloth hangs as in 7 knots of wind (it would be straight at 15). A frame holds its ring upright at the mast, only the cloth behind it droops.

## The fourth round: what changed and why

- **Vapour instead of torn paper.** Aged strokes were a flat lilac strip with an edge of three pixels, fine teeth along it and one thin bright line on one side. Four things in the trail shader made that, and all four are gone:
  - *The edge.* The noise that bites into the trail now has a soft end instead of a hard zero, it bites less (.36, it was .56), and most of it is as large as the stroke is wide (weights .45, .42, .13 from large to fine, they were .40, .25, .35).
  - *The body.* An old trail spreads faster (7 instead of 2 under the root) and its two vortices stay closer (17 m instead of 21), so that its middle is round and not flat. While it is young nothing has changed: the two sharp lines at the close are as they were.
  - *The far side.* Away from the glow the ice thins out until the sky shows through.
  - *The light.* It fades across the whole width, from gold to lilac, and is blurred a little on the way. Before, one hard sample decided it.
- **Slimmer strokes.** They have the width that they have in the world (`uWide` 1, it was 1.2). The short dry trails moved out with the engines (9.7 m from the middle instead of 8), so they still begin there.
- It costs the same: 3.4 ms for one picture at 2880x1800, before and after, with waiting for the graphics chip, on a computer that was busy with other work (1.7 ms when it was not, in an earlier round).

Tried and dropped in this round: the three changes in the noise alone (softer, but still a strip with a bright rim); billows that change the width of the stroke (barbs, like a caterpillar); billows that only multiply the density (hairs, like wool); no fine noise at all (looks knitted on dense screens); more ice than now (solid again), less (up to .5 less contrast on the phone).

## The third round: what changed and why

- **Nobody comes out of nowhere.** The next forty used to fade in 20 s before their close, in the middle of the sky, up to 20 px wide. Now they are in the air 64 s before it (`LEAD` in `scene.js`), when all of them are still outside the picture or too far away to be seen. At 60 s one of 3 px was already inside in four of forty names on a phone on its side, at 48 s two to nine were.
- **K, A and Y stand apart.** The space around every letter of KAMINETZKY was set again by eye: more beside K, A, M, T and Y, a little less beside I and N, and the line as a whole wider (.09 of a height, it was .06). The letters are 5 percent lower for it (91.5 px instead of 96.3 at 1440x900), the line is as wide as before. Only more space everywhere (.10) looked less even: E, T and Z close together, M, I and N far apart.
- **The line of the visitor stays** until it is flown, at strength .16 after the first flash of .5. It is taken from the flight and not from the finger, so it is still right when the phone has been turned.
- **They keep clear of each other on the way in, too.** The planner looks once more at the time from 39 to 16 s before the close and gives whoever would touch somebody there another free place. In twelve names at 1440x900 that leaves .1 overlapping pairs in every name, it was 1.9. The distances at the close are as they were.
- **Planning in small steps.** That takes three times as long, so the next name is planned while the last aircraft leave, two milliseconds in every picture. No picture is late for it, also not with the processor four times slower.
- **Sixty pictures a second from 20 s before the close**, it was 11, because the large aircraft come in over the edge then. That is 28 of 72 seconds instead of 19.

## The second round: what changed and why

- **Two lines on a laptop.** ALEX is 246 px high at 1440x900, it was 97, and KAMINETZKY has kept its size. The strokes are long straight trails now, which is what people love in contrails.
- **Vapour instead of tubes.** The trail shader was written again: the wake is turbulent, noise in three sizes bites into the edge and into the inside, and the light from below the horizon has to pass through it. That gives billows with a bright and a dark side. Strokes far away are widened a little, near ones made thinner (the square root of the perspective), so that the strokes of one letter belong together. All ends fray beyond the corner, like the crossed corners in an architect's lettering.
- **Airliners that are airliners.** The aircraft that draw ALEX are 12 to 15 px wide on a laptop and 17 px at the upper edge, it was 5 to 12.
- **No comets.** The tail in dry air was 800 m, now it is 260 m and fades from its first metre. So one sees where the pen goes down and where it goes up.
- **They keep clear of each other where it counts.** Every flight chooses its time and level so that in the picture, too, it stays away from the others, from 16 s before the close to 7 s after it. In that time the nearest neighbour is typically 1.9 to 2.5 wing spans away, one in twenty comes closer than about 1.1, and the closest in 40 names at eight sizes was .58. After that time the planner does not look: about one pair in every name overlaps for a moment, mostly 4 px points near the horizon, now and then two of 8 to 10 px on the same line. On one line of text (a phone on its side) those who fly a horizontal stroke leave by the nearer side, so about eight pairs in every name meet head on, one above the other, as aircraft of 4 to 5 px.
- **The land has light.** The glow grazes the grass, there is some mist at the feet of the trees, the horizon rises and falls by some pixels, trees keep their shape when the window or the quality changes.
- **The sky is painted twice a second, not sixty times**, at half the size into ten bits (as the root of the light, dithered), because it hardly changes.
- **The sky behind the last name** stays blue longer.

Found by trying: ends fray over 40 to 60 m, at 70 m the bars of E, T and Z run together; the old cloud goes within .65 s, 1.5 s looked like dirt at the moment of the close; the first name of all is drawn 26 s younger than later ones, because the first picture decides; shade #cbb4c0 in the trails, darker reads as dirt, brighter as paper.

Tried and dropped: one line with letters a quarter taller (still a strip over a wallpaper); no tail at all (they look like birds); a tail cut off after 150 m (looks like an equals sign behind the aircraft); fine noise only (looks like torn paper at single density); two seconds of the world in one second here; fading the old name as a whole (dirt until 11 s); planning the distances for 34 to 46 s instead of 24 (on the laptop nearly three touches while the name is written instead of none, and three to four times the planning time).

## What was checked

In the fourth round, with the page as it is now. Only the trail shader and one number in `draw.js` have changed since the third.

- `lab/tools/home/check.mjs contrails`: ok, 61 KB. `sizes.mjs`: no problem at any of the eight sizes, pictures looked at.
- `legible.mjs`, the light of the strokes against the same place in a sky without flights, over 82 s, sampled every 3 s: the middle stroke has 3.1 to 3.4 to 1 on the laptop, 4.0 to 4.5 on the phone, 3.5 to 3.8 on a phone on its side. That is .1 less than before on the laptop and up to .3 less on the phone. The weakest single stroke has 2.0, 3.0 and 1.5 (low on the left, where the sky turns rose, and on a phone on its side for some seconds while the old name gives way, it was 1.7 there).
- In Chrome through `look.mjs`, while the computer was very busy (load 20 to 40): at 1440x900 and double density no late frame in 3.5 s of writing and 3 s of calm, .3 ms of JavaScript for a picture. In the calm it draws 30 a second. A phone with the processor four times slower: no late frame while the name is written, one of 50 ms in the calm, .9 ms of JavaScript in the middle.
- A hidden tab: no frames and no pictures in 2.5 s, and it goes on where it was. Three lines on a phone, turned on its side and back while they are flown: lines, aircraft and trails stay together, nothing is stretched.
- Reduced motion (laptop and phone), no web font, no WebGL (laptop and phone): looked at, all right.
- `test.mjs`: 92,179 checks at eight sizes, 41 names each, 4,000 visitors' lines at each size and two hours of evening, none bad. Nobody is seen inside the picture at the moment the forty are put into the air.
- `pops.mjs`, one picture every thirtieth of a second, at 1440x900 from 12 to 84 s, at 844x390 and 390x844 from 12 to 70 s: no single step stands out (at most 87, 14 and 23 blocks of 8 pixels change, it was 86, 14 and 23), all of them while the next aircraft come in.
- The standard pictures of `shoot.mjs`, the gesture among them (a slow line and a quick one across the name), looked at.

In the third round, and not touched since:

- .1 to .3 pairs in every name overlap on the way in, measured from 48 s before the close.
- Two whole rounds at 1440x900 and on a phone on its side, with a clock that runs four times as fast in the calm: the slowest frame 16.8 ms, also while the next name is planned.

In the rounds before, and not touched since: losing the graphics context (the name in type stands there), keyboard focus, one picture costs 1.7 ms at 2880x1800 and .4 to .9 ms at 780x1688 with waiting for the graphics chip, and the strip for the bar of iPhone Safari has the colours of the sky under it from left to right (looked at in Chrome with the strip switched on).

## What is not perfect

- **It is not to scale.** Aircraft look about 4.6 times as large as they would from the ground (2.4 times on a phone), so they cross the sky at 2 to 6 degrees a second instead of about 1. Speed, size and trail fit each other.
- **Real controllers would faint.** Forty airliners some hundred metres apart, at the same level sometimes only 100 m. The rule for the levels is right, the separation is not.
- The wake sinks and the trails drift less than in reality, otherwise the letters would fall apart before the next round.
- After a few minutes the trails should lie in the shadow of the Earth. They stay lit, because the name must be readable.
- The last twenty five seconds of every round are lively: the next forty come in over the upper edge and fly through the old letters.
- After a turned phone or a changed window the next name is planned at once and without the second look at the way in, so in that one name two aircraft may overlap for a moment.
- A long line from the horizon to the top of a phone still takes up to 36 s to fly. That is the true perspective, and now the thin line says what is coming.
- A tenth of the strokes on the laptop and on a phone on its side has less than 2.7 to 1 against the sky, the weakest about 2 (1.5 for some seconds on a phone on its side). The name as a whole reads easily, these strokes alone would not.
- At 1440x900 Venus stands exactly where KAMINETZKY is and is left out. On a phone she is there.
- On a dense phone screen, looked at magnified, the strokes of KAMINETZKY are still firmer than those of ALEX. At its real size that is hard to see.
- Not tried on a real iPhone, in Safari or in Firefox, only in Chrome. Whether Safari takes the plain colour under the gradient of the strip has to be seen once.
- Nothing tells a visitor beforehand that the sky can be drawn on, except the crosshair cursor on a computer.
