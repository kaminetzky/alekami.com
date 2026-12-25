# Home, option "contrails"

**The picture in five sentences.** You stand in a flat field after sunset and look up: a thin dark strip of land with trees and one windsock closes the picture, everything above it is sky, and the name stands in its upper middle, one line on a wide screen, two lines of the same width on an upright one. The Sun is already four degrees under the horizon, so the only strong light is the glow low on the right, and the last sunlight that still reaches the trails eleven kilometres up. The colours run from dark blue overhead through a green blue and a dusty rose to peach and orange, the trails are pale gold toward the glow and pink away from it. The letters are light capitals in the proportions of Futura, and they consist of 40 straight strokes, each one a condensation trail with soft and slightly uneven edges. The event: forty airliners cross the sky, everyone draws one stroke, and the last stroke of all fourteen letters closes in the same quarter of a second.

## What it is

- **0 s.** The sky is there at once with last time's name in it, already soft and pulled into loops, so it can be read from the first picture on. The new flights are on their way in.
- **0.5 to 6.4 s.** The strokes are drawn, each by its own aircraft, from all sides. Where the new trail is drawn the old one gives way, stroke by stroke. Between 6.15 and 6.4 s the last stroke of every letter closes.
- **After 6.4 s.** They fan out. On a wide screen half of them rise over the name, half sink toward the horizon, whoever drew a horizontal line leaves by the nearer side. On a phone ALEX leaves upward and KAMINETZKY downward. The last one has left the name after 18 s (10 s on a phone), and until 31 s (40 s) nobody crosses it.
- **Afterwards.** The trails age like real ones and after 50 s the next forty draw the name fresh. The evening gets darker very slowly (half way after three minutes), and never quite night.
- **The gesture.** Draw a line across the sky and let go: an airliner flies it, 5 to 28 s long as a rule, never more than 45 s. A tap or a click sends a short one. Twelve at most, they fade after 20 to 34 s.
- **The links** stand on the strip of land in Jost, 22 px (up to 30 px on very large screens), with a thin line under them that looks like a trail and is drawn again on hover.

## Files (52 KB, no libraries, no pictures)

- `plan.js` Where every flight goes and when. No drawing and no memory: the whole sky is a function of the time. The letters, the camera, the flight levels.
- `scene.js` What is in the picture at a given second: which trails, how faded, stars, windsock, the visitor's flights.
- `draw.js` The painter: turns that into numbers for the graphics chip. `shaders.js` holds the five small programs. `sky.js` the colours, the noise and the trees.
- `main.js` Sizes, the clock, the gesture. `style.css` decides how high the strip of land is, the picture reads it from there.
- Tools in `lab/tools/home/contrails/`: `test.mjs` checks the flight plan, `legible.mjs` measures the contrast of the strokes second by second, `shot.mjs` makes stills of any second at any size without a browser (it records the WebGL calls and `replay.m` plays them back with OpenGL, Mac only).

Without WebGL2 or without JavaScript the name is set in Jost over the same evening as a CSS gradient, in the same place and size. With reduced motion the page shows one still picture, 3.8 s after the name has closed, draws nothing more, and a line that somebody draws is simply there.

## What is right up there

- **Trails.** Two streams begin about one wing span behind the engines, are caught by the two wing tip vortices, spread with the square root of their age, and are pulled into loops by the instability that Crow described: waves 380 to 440 m long, about 8.6 times the distance of the vortices of a 63 m wing. Then puffs. They start only where the air is moist, before and after its stroke an aircraft has only a short thin trail. The wind differs from level to level, which is what bends the letters in the end.
- **Airways.** Tracks from 000 to 179 degrees fly at odd levels (FL310 to 410), 180 to 359 at even ones (FL300 to 400). The lower trail passes in front of the higher one. Every flight takes the level with the most room around it: at the same level two never come closer than 480 m on the scale of the picture.
- **Light and sky.** Venus, Vega, Altair and the others stand where they stood on 10 December 2024 at 40 degrees north with the Sun four degrees down. With refraction the last sunlight still reaches down to about 8 km there, so trails at 9 to 12 km may shine. The aircraft flash when their round body lies in the direction that mirrors the Sun.
- **Windsock.** 6 m high, the cloth hangs as in 7 knots of wind (it would be straight at 15).

## What was checked

- `lab/tools/home/check.mjs contrails`: ok. `sizes.mjs`: no problem at any of the eight sizes, every picture looked at one by one.
- `test.mjs`: 79,691 checks at eight sizes, 41 names each, 4,000 visitors' lines at each size and two hours of evening, none bad. Strokes take 0.7 to 9.7 s, the aircraft move at 9 to 55 px/s (up to 90 on 2560 px). At most 93 flights at once.
- `legible.mjs`, light of the strokes against the sky beside them: the middle stroke never falls below 3.2 to 1 on the laptop and on the phone and 2.7 on a phone on its side, usually 3.5 to 4.9. The weakest single stroke falls to 1.4 for a moment while it is being replaced.
- In Chrome through `look.mjs`: 60 pictures a second at 1440x900 at double density, also with the processor four times slower (first paint after 236 ms, slowest frame 16.8 ms), and on both phone formats. When the shared computer was busy with other work I also saw 780 ms until the first paint and 56 pictures a second. Afterwards it draws 30 a second, and nothing while the tab is hidden.
- Resizing from 1440x900 to 900x700 and back, turning a phone while flights are in the air, losing and restoring the graphics context, hiding and showing the tab, keyboard focus, hover, drag, swipe, tap, no web font, no WebGL, reduced motion (0 frames at rest).
- Facts looked up: distance at which a trail becomes visible, the Crow wave length, the 15 knots of the windsock (FAA AC 150/5345-27E).

## What is not perfect

- **It is not to scale.** Aircraft and distances look about twice as large as they would from the ground (1.7 to 2.7 times, 3.6 on a phone on its side), and time runs twice as fast. Together the airliners move at 1 to 6 degrees a second instead of about 1.
- **Real controllers would faint.** Forty airliners a few hundred metres apart. The rule for the levels is right, the separation is not. They also share one gap in the air where trails last.
- The wake sinks and the trails drift less than in reality, otherwise the letters would fall apart before the next round.
- After a few minutes the trails should lie in the shadow of the Earth. They stay lit, because the name must be readable.
- On a wide screen some airliners cross the old letters along the lines of the text for the last 25 s before every new name, as thin scratches. Whoever draws a horizontal line straight has to come from there.
- Not tried on a real iPhone, in Safari or in Firefox, only in Chrome. The strips for the bars of iPhone Safari follow the rule of the house. On a phone on its side the upper one is a little darker than the sky in the corners.
- Nothing tells a visitor that the sky can be drawn on, except the crosshair cursor on a computer.
