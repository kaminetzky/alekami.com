# flat-planes: a homepage option

The last minute of the sun over a desert, seen from an airplane: fourteen mesas lie on the land and spell ALEX KAMINETZKY. The ground is already in the shade, large planes of one ink each, from apricot where the sky still glows (upper left) to night blue (lower right); only what stands thirty metres high still burns, and that is the name. When the page opens ALEX is alight and KAMINETZKY lies in the dusk, rose on violet, an unruly row: every letter a little turned and off its line. Then one letter after the other finds its place and rises into the light, from the K to the Y, finished after 2.8 s. At 3 s a small white Super Cub comes in from the edge, rolls into a steep turn and circles, calm, while the evening climbs slowly up the cliffs. Under a finger the letters sink into the shade, and when it lets go the network learns them back into the sun.

## What happens

- 0 s: the picture, ALEX in the sun and almost exact; KAMINETZKY whole and easy to read, but only a third as high as it should be, every letter turned by up to 3.6 degrees and up to 11 m off its line. The strokes of one letter stay together: errors of their own left small steps in the joints that looked like cutting mistakes.
- 0 to 2.8 s: 677 steps of learning, 240 a second. A letter takes one second, the next one starts 0.18 s later. In its first half its strokes slide and turn into place, each by itself; then it catches fire, when its top is higher than the evening at its place (0.45 s from rose to gold).
- 0 to 6 s: the eye glides 4 degrees to the side and 3 down into its place.
- 3 s (phone 3.6 s): the aircraft comes in. A round takes 16.6 s. Laptop, landscape phone and very wide windows: the whole aircraft always in the picture, 44 to 65 px from tip to tip at 1440 px, about 1 s of a round over letters. Once a round, at the right, the wing is a mirror for the sun: it turns from cream to white for 0.7 s. Phone: 10 s of a round in the picture, 33 to 54 px, 0.2 s over letters. Never over the links.
- 0 to 45 s: the evening rises five metres: its edge climbs the lit cliffs and crosses one of the other mesas, and the land sinks a little deeper into the night. Then the light stands still. The name is never touched by it.
- Finger or mouse button: letters within about one letter of it sink to a tenth of their height, dark in 0.16 s, outline unchanged. After letting go they are learned again and burn after 0.4 to 0.8 s.

## The code (89 KB with the drawings in the page, 10 files, classic scripts in the head; the last line of the body draws, so the first painted picture is complete)

Metres everywhere: x to the right, y away from the eye, z up. The camera is a plain pinhole, no shift, no roll.

- `land.js`: the sun, `camera()`, the letters as forty convex strokes (every joint ends exactly in a corner of its neighbour, so that no outline has a step), `COUNTRY` (the desert as it is seen: planes and mesas with their corners on the screen, in parts of the picture, so that no crease ever moves into the name), `layout()` for every window, `strokes()` (as they should be, or with dice as they begin: an error for each letter of the second word and a smaller one for each of its strokes; the first is measured by the gap between the letters, so that two letters hardly ever touch), `facets()` (the visible sides of a stroke, by cutting).
- `light.js`: every colour. `LAND` is the ramp from glow to night, `TOP` the row of tops, `side()` and `ink()` say what a side is made of and what ink a point of it has. The shader in `draw.js` says the same.
- `net.js`: the network. A unit is the lowest of five planes, the land is the highest unit. `step()` corrects only the plane that is responsible, with the gradient divided by what each plane has seen (Gauss-Newton, a 3x3 matrix per plane).
- `school.js`: the timetable of the letters, the dice of the beginning (`SEED`), the lesson after a finger, and the check at the end: if a corner is more than a pixel off, known good weights take over. That never happened in the tests.
- `view.js`: solids, triangles, the walls of the shadows that one letter throws on the cliffs of the next, and two rules against crumbs of light: a lit cliff narrower than 4 px stays dark, and a lit stretch between two shadows is taken away when it is shorter than 14 px (limits for 1440 px, they grow with the letters) or than two fifths of its edge.
- `flight.js`: the aircraft from convex parts, its light, its lamps (red left, green right, white at the tail, each only in its own sector), the flash (every side of the body turns white when it mirrors the sun into the eye, and a small glow over the wing), and the way it flies.
- `draw.js`: WebGL2. The land is drawn only when something in it changed, with multisampling, into a texture. A frame is that texture and one small patch with the aircraft.
- `main.js`: clock, finger, sizes, quality. `globalThis.PAGE` lets the tools read the state and set the time.
- `index.html`: the same land as two flat drawings (wide and tall) for browsers without WebGL2 or scripts, after the script that starts the page, so that they are never painted before the real picture; and the words of the links as drawings in the strokes of the name. Both are written by a tool, see below.

Tools in `lab/tools/home/flat-planes/`. In node: `still.mjs` (any moment as a picture without a browser, with the page's own code, also only a part of the window), `begin.mjs` (the opening, several moments below each other), `learn.mjs` (does it always learn the name), `fly.mjs` (where the aircraft goes on the screen), `page.mjs` (**run it after every change of land, letters or colours**: it writes the drawings into `index.html`), `words.mjs`, `eye.mjs`. Through look.mjs: `opening.mjs`, `later.mjs`, `life.mjs`, `finger.mjs`. Trying another value without touching the page: `SWAP="PALE = .72=>PALE = .5" node still.mjs ...`.

## What was tried and dropped

- The first version: a poster with a horizon, long shadows and a whole day in five minutes. It looked like the title of an old western. New picture, new code.
- Hills of real height around the name: soft and noisy next to the hard letters. The desert is flat now, and its planes are drawn like a poster.
- Shadows on the ground: with the sun under one degree the ground has no light that a shadow could take away.
- Bloom around the lit tops: looks like a cheap neon sign.
- Blunt wedges as the beginning: a nice picture of a network, but letters shrank to threads on their way up. Now the lesson itself grows from a third to the full height, and a letter keeps its outline while it rises (never below 88 percent of its tops).
- A finger that teaches the network a lower land: fast sinking made the strokes fat (an N became a block). The finger pushes the weights now, all planes of a stroke together; only the way back is learned.
- Lifting every plane of the desert by a tenth of a metre so that they sort by depth: creases moved. They are painted in order instead.
- A Cessna 172 at 65 knots and 45 degrees: a circle of 114 m does not fit beside the name. A Super Cub at 60 knots and 50 degrees flies 81 m. It stalls clean at 41 knots at full weight (AOPA fact sheet), times 1.25 for the bank is 51, less when it is light, so 60 is slow but honest.
- A larger aircraft (a circle nearer to the eye): it leaves the picture for seconds or flies through the letters.
- Lighting two thirds of the letters from the start, as one critic asked: then the opening has nothing left to tell. Instead the dusk ink is light enough to read the whole name at once.

- A beginning where only the strokes are off, by one degree and one percent: nobody saw that something was learned, and the few larger errors looked like mistakes (a foot of the E, a corner of the N). Three times as much, stroke by stroke, was visible but left crumbs on every joint. Whole letters off, strokes only a little: the row dances, the letters stay whole.
- A larger glow for the flash of the wing: a soft ball of light, foreign to a picture of flat planes. Now the wing is cream in the last sun and turns white; the glow is small.

## Values found by trying

- The beginning: letters turned by .55 of the gap (in radians, the gap in heights of a letter), sideways .25 of the gap, across the line .045 of the height; strokes .02 radians and .007. Every error is at least a third of these. `SEED` 164 is the row out of 400 that keeps its gaps best on laptop and phone and still changes sides from letter to letter. The outline is 11 m off at the start, 3 m after .4 s of the lesson of a letter, half a metre after .7 s.

- Sun 0.8 degrees high, 58 degrees from the left towards the back. Higher: the evening is too steep and letters at the right stay dark or the left ones never do.
- Eye 1500 m away, 55 degrees down (phone 1300 m, 58 degrees). Letters 240 m long and 30 m high, cliffs 7 to 1. Higher letters look like an extruded logo.
- Ground under KAMINETZKY .50, under ALEX .38 on the ramp: tops against ground at least 5 to 1.
- `PALE` .8 with `ROSE` #F58C86: ink of a top in the dusk, 2.9 to 3.2 to 1 against its ground. With .72 and #E8767A it was 2.2 to 2.5, with .46 the name could hardly be read in the first picture.
- The middle of the circle of the aircraft 52 m to the right, 152 m ahead, 192 m below the eye (54, 157, 204 from 1.95 to 1; 54, 169, 222 from 2.15 to 1). On an upright phone 36 m to the right and 110 m ahead: at 30 m it slid down the left edge half cut off for two seconds of every round.
- Learning rate .03 to .18 over a letter, points closing in on the edges from 1 to .2 of half a stroke.

## What was checked

All through look.mjs in Chrome, on a computer that was busy with other work (load 16 to 73).

- `check.mjs`: ok, 89 KB in 10 files. Console clean in every run.
- Learning (`learn.mjs 8`, 8 beginnings at 6 window sizes, 40 strokes each): 0 of 1920 strokes more than a pixel off, worst 0.33 px after the opening and 0.29 px after a finger. The check at the end never had to help. 0.1 to 0.2 ms a step.
- Contrast of the name in the dusk against its ground, computed from the inks: 2.9 to 3.2 (it was 2.2 to 2.5). Burning tops against their ground 4.3 to 7.2 and links at least 7.1, measured before the last round, their inks have not changed.
- Sizes: 1440x900, 2560x1440, 1280x640, 768x1024, 844x390, 360x640, 390x844, 430x932: no problem reported, links 45 to 73 px high.
- Aircraft (computed from its silhouette in node, 21 windows from 667x375 to 3440x1440): never cut by an edge in a window that is wider than high, 0.5 to 1.4 s of a round over letters, links never touched. The flash is complete in each of 12 rounds, 0.6 to 0.9 s long, at 1362 of 1440 px.
- Frames while it learns and glides, laptop: 333 frames, all within 16.8 ms.
- Calm: 30 pictures a second while the aircraft is in the picture, on a phone 8.5 on average over 12 s. The land is not drawn at all then. Main thread 1.6 percent on the laptop, 1.2 on the phone, 2.3 while the evening rises.
- `--slow 4` (laptop and phone): the same picture, learned in time. `--no-fonts`: the same (no fonts are used). `--no-webgl`: the drawings.
- `life.mjs`: turned twice while it learns, a finger while it learns, hidden for 3 s (no pictures, the clock stands), focus of the window lost under a finger, graphics context lost (drawing) and back, less motion asked for in the middle (finished picture, 0 pictures after it), keyboard focus on both links.
- `--reduced`: one finished picture with the aircraft in it; two pictures 3.6 s apart are the same in every pixel.

## What is weak

- Never seen in Safari, in Firefox or on a real iPhone. The strips for the browser bars and the picture after a lost graphics context follow what is known, but nobody has looked.
- KAMINETZKY on a phone is 82 px high and narrow. It has to fit in one row; the lower opening of the K is only a slit.
- On a phone the aircraft is out of the picture for 6.6 s of every round, it is cut by the edge when it comes and goes, and its flash happens outside.
- In the far half of its turn the aircraft is a small pale cross. Its shape is best at the lower right.
- The lighter dusk ink makes the last letters change less when they catch fire (1.5 to 1 at the Y, 2.1 at the K); there the hue does the work, from rose to orange.
- While a letter learns, thin lines show for a moment where two of its strokes stand at different heights. That is what really happens, but it is not as clean as the rest.
- A finger in the first 2.8 s ends the lesson early: the letters that have not had their turn come up at once.
- The lit cliffs are red only at T, Z and Y, where the perspective turns them to us.
