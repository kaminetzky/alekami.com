# long-exposure

A photograph taken in the last blue of dusk, the shutter still open. The lower third is a still lake, the horizon a straight line, a low black ridge with firs on the right, far hills in mauve on the left, a jetty at the left edge with a small drone standing against the light. Above it the sky goes from the warm rim through teal to deep blue, and the stars have drawn long arcs around the pole. The name stands in the sky in one flowing hand, about 62 percent of the width, in the gold of a lamp, and again in the water, broken by ripples; the dot of the i is on the pole star. A drone learns to fly, falls into the lake twice, writes it, sets the dot, and then the whole sky turns around that dot. Under the picture, like a caption, one quiet line in Libre Franklin: the name, LinkedIn, GitHub.

## What happens

| seconds | |
|---|---|
| 0 | The finished picture, with arcs of 34 degrees. (The SVG print in the HTML, with the same stars, letters, shore, jetty and drone, is there before JavaScript. The real one fades in over it as soon as the graphics card has finished it.) |
| 0.7 to 2.7 | The newborn drone hops off the jetty under the name and falls into the water. The name stays in the sky all the time. |
| 2.8 to 5.3 | New film (a blink of the shutter, .08 s to close and .15 s to open). Nearly the whole name, then it loses the line and falls. |
| 5.4 to 8.7 | New film. The signature by the fully trained brain: 54 s of real flight in 3.2 s. The t is crossed at once, so from the first letter to the last the name can never be read wrongly; the pole star already stands where the dot of the i will be. |
| 8.7 to 9.7 | Time slows down. One sees the drone rise to the pole star, hover with the lamp on, and the dot burns in. |
| 9.7 to 16.5 | The whole sky turns around the dot, 22 degrees in about six seconds, while the drone leaves gently, flies home under its line and lands. |
| after | Calm for three minutes: the arcs grow by .12 degrees a second, only the lake moves. Then the old light burns down like embers while the drone is already on its way to the A, and it signs again, never exactly the same. The dusk never goes black. |

Polaris is put exactly on the pole for this. In the real sky it is off by about two thirds of a degree. Looking north the sky turns against the clock, and the dusk is on the left (west). The turn is time lapse, like the writing.

Gesture: a drag is a line for the drone. It comes at once and flies it, bounded by its physics; 2.4 s after the last line the drawing burns down, the drone goes from where it hovers to the first letter, and the name is written again. A line on the water is taken as the reflection, and the drone flies above it. A tap asks for one more star: a small ring appears at once, the drone goes there and hovers with the lamp on, on the same film, so the name stays. During the opening a tap skips to the signature.

## Code (`lab/public/home/long-exposure/`)

- `main.js` the show: scenes PRINT, FIRST, SECOND, THIRD, CALM, AGAIN and DRAW, light on film, gesture, resize, frame loop. It waits for the first paint before it touches the graphics card, and for the finished first picture (a fence) before it fades it in.
- `film.js` WebGL2: floating point exposure, three soft copies for the glow, film curve, the sky, the lake (26 waves, 11 samples of the mirror picture and its smaller copies), jetty, drone. `now.shut` is the shutter (the whole picture), `now.film` is how much of the light on the film is left (only stars and lamp).
- `name.js` the lettering: knots and Hobby's curves, lamp dimming (fifth number of a knot: 1 is nearly out, OFF is out, below zero is brighter), the dot, and the speed plan.
- `place.js` composition for wide and upright windows. `look.js` colours. `sky.js` stars, and the map that keeps them out of the letters (`hush`). `shore.js` ridge and trees; behind the end of the jetty it runs out to a thin line.
- `drone.js` planar quadcopter (gravity, two motors, drag, gusts), the network (11 inputs, 24 hidden, 2 outputs, 360 weights) and backpropagation through time. `flights.js` what it flies (with the ticks `on`, `tail` and `dot`) and how a flight is judged. `school.js` the worker. `shelf.js` brains trained before, for slow devices. `chase.js` the gesture without a screen.
- `index.html` contains the SVG print (stars, shore, jetty with drone, letters) and the icon, written by `lab/tools/home/long-exposure/make-print.mjs` from the page's own modules. Stars, jetty and letters are in the units of the lettering, so they lie exactly under the real ones in every window at least 675 px high, and on every upright one.

After a change of the lettering run, in this order: `make-shelf.mjs` (about 40 s of computing, through quiet.local.mjs), `make-print.mjs`, `school.test.mjs`, `chase.test.mjs`, `home.test.mjs`. After a change in `sky.js`, `look.js` or `place.js` run `make-print.mjs` again. If the width of the name changes, x1 in `place.js`, the numbers 1669, 834.5, 1214, 607 in `page.css` and the two viewBoxes in `make-print.mjs` go with it.

## Fourth round: changed

- The stray pen stroke beside the K: the thin thread from x to K counts in `hush` now (lamp above .05). That alone left a piece of 45 px on the phone that still looked like a stroke, so bright stars also fade from further away (30 to 110 px from the letters on a laptop: light e becomes e / (1 + 3e)), and low over the trees (below .4 to .95 of the height of the pole star). Faint arcs are untouched, and so are the rings within ten degrees of the pole.
- First paint does not wait for the graphics card any more. The print has 170 star arcs (150 upright), the jetty and the drone, so that the change to the real picture is hardly seen.
- The drone leaves the dot without a kick: in the first second the clock of its plan runs up from 0 to 1 (`soon` in `home()`).
- Found while testing that: after a star that was touched above or behind the jetty, the way home was nonsense (a course of more than a minute, 24 m out of the picture and into the lake, then suddenly back on the wood). `home()` comes from the left now, or simply sinks when it is above. Nothing is flown lower than 45 cm over the planks.
- The light vertical line at the right edge of the print is gone (`outline()` goes to the full width).

## Third round: changed

- The clock, see the table. The bar of the t is a trip of its own: lamp out at the foot of the t, bar, lamp out, back to the foot, and on into the z. The drawn letters are exactly the old ones. The dot is the last act.
- New: the sky turns around the dot (22 degrees, at most 7 a second, slower over the last nine). What is left of the turn is kept in degrees (`CALM.left`): a touch only interrupts it, and as soon as the visitor's star is set the sky goes on. Before, one early tap cost the long arcs. Long arcs are the most beautiful state of the picture, so the first frame has them too.
- Every film begins with 5 degrees of arcs. No take begins with an empty sky, and the lamp is on in the first frame.
- Stars are nearly out beside the letters (10 percent within 10 px, all of it from 44 px on). The rings around the pole star stay.
- The lamp is golden: lamp 2.3 to 1.95, core [1, .67, .36] to [1, .62, .275], skirt .40 to .46, and its light in the water has its own warmer colour.
- The drone at rest can be recognised, because the shore behind it is a hairline.
- The end of an exposure was a fade to black with one bright frame in it. Now only the light on the film fades.
- The mirror picture has mipmaps, so the reflection near the shore is no longer sand, and the mirrored posts are soft instead of a barcode.
- The SVG print had no dot on the i and a wavy tail over the n (it asked the wrong end of a segment whether the lamp is out). It stands in the right place on iPhones now (percent of the body, dvh).
- The font no longer blocks the first picture. Links 17 px, on large windows 22 px; the small name is lighter than the links.
- Frame rate: when frames are late the page first draws nothing for seven frames and measures. A device that gives thirty a second to everybody (power saving) keeps all its pixels. A slow one goes to 60 percent, but not below 1.5 pixels on phones and 1 on laptops, and to thirty pictures a second.

## Tried and dropped

- Only the thread in the star map, as proposed: the arc still ended close above the loop of the K and looked like a stroke.
- A steeper haze at the horizon for all stars in `film.js`: on phones the pole star stands low, and its rings would have gone with it.
- t and z separate, or joined by a faint thread from the bar: the word fell apart at that place, or the t read as an l with a flag. Going back to the foot of the t keeps the flow.
- Dotting the i on the way: the line from i to n is broken, and the page loses its ending.
- A lamp still warmer (1.7, core .56 and .20): beautiful in the water, but the line begins to look yellow on teal.
- Painting only a box around the drone while it flies home, and a table for the waves of each row: the stars turn at that time, so the whole sky has to be painted anyway, and the lake costs 2 ms at 2880x1800. Not worth the code.
- A lower camera for laptops instead of the thin shore: changes the reflection, which was right.
- The lake on a plate of its own in 1.25 pixels to the CSS pixel (second round): saved less than half a millisecond.

## Checked, fourth round

All on a busy computer (load 30 to 130 on 12 cores).

- First paint in a fresh browser at 1440x900, three times each in turn: before 172, 260, 188 ms, now 132, 72, 88 ms. With shaders that the system had never seen, once each: before 384 ms, now 80 ms, with the real picture on at about 700 ms. (The 1412 ms of the judge did not come back.)
- Leaving the dot, 80 hands: largest lean 22 degrees in the middle case and 31 at worst on the laptop (before 45 and 69), 19 and 28 on the phone (before 33 and 58). Way home .4 s longer.
- Way home from 1025 places in each of four windows (`home.test.mjs`): none in the water, at worst 4 cm beside the place. Before: 125 of 1025 in the water on wide windows, 14 on phones.
- 24 pupils: none failed, none of 216 flights in the water, 2.0 to 2.1 cm off the line. 240 invented fingers and 120 starts from anywhere: none in the water.
- Frames at 1440x900 @2 and 390x844 @2 over 24 s: 16.7 ms median, 16.8 worst. The script needs .1 ms, single frames up to 25 ms when a flight is planned, no frame lost by it. Processor four times slower: sixty a second.
- Calm at 2880x1800, old and new one after the other: 3.5 ms a picture for both on the busy computer (2.0 on a quiet one, `film.js` is the same), about 5 ms of script a second.
- Reduced motion, no fonts, no WebGL, hidden tab (nothing drawn), turned and back, graphics context lost and restored, all sizes: looked at, no problem, console clean.

## Checked, third round

- 48 pupils (24 wide, 24 upright): none failed the exam, none of 432 flights in the water, 2.0 cm off the line (worst 2.6), worst single moment 11 cm for letters of 90 cm. School ready after about 1 s of computing (worst 2.1).
- 240 invented fingers: no drone in the water, median 1 to 2 cm off the line. 120 starts from anywhere in the picture to the first letter: none in the water.
- Brightness of every frame over 23 s with one restart: only the two blinks of the shutter are steps, darkest frame after that 58 of 255, no flash.
- Frames at 390x844 @2 and 1440x900 @2: 16.7 ms median, worst 16.8, script .1 ms median, one frame of 10 ms when a take is prepared. Calm: thirty pictures a second, 2.0 ms of graphics time at 2880x1800, the same as before.
- Capped at thirty a second: keeps 780 of 780 pixels. Really slow drawing: 585 on the phone, 1440 of 1440 on the laptop at thirty a second. Processor four times slower: sixty a second.
- Hidden tab: nothing drawn. Turned to the side and back while it runs, lost and restored graphics context, reduced motion, no fonts, no WebGL, all sizes of sizes.mjs.
- Contrast of the words against the worst pixel behind them, over 38 s: links 14.5 to 1 or better on laptop and upright phones, the small name 9.2; on a phone on its side, where the words lie over the reflection, 5.9 and 4.9 (the name has been made a little brighter there since).

## Not perfect

- Between the first blink at 2.7 s and the last letter at 8.7 s the good name is not in the sky (small and plain in the caption it always is). That is the story.
- During a restart, every three minutes, about half a second passes without a line of light; the drone on its way is all that moves.
- The jump of the print on iPhones, and power saving, were tested by calculation and in Chrome only, not on a phone.
- The dot and the pole star are about two pixels apart, because a drone in the wind hovers like that.
- On a first visit with a slow graphics card the print may stand for a second. Its reflection has no ripples, so the water changes when the real picture comes.
- Where a finger has drawn, the stars are not quietened, so a bright arc may cross that line.
- In windows less high than 675 px the stars of the print lie a few pixels beside the real ones.
- A phone on its side has its own print since the last round: the lower part of a sky at least 540 px high, as in the real picture, its own firs (`land(844, 390, "low")`), and no mirrored name, because the links stand there. The band under the horizon is solved from the real first picture on every kind of screen, so nothing lights up when the camera takes over.
