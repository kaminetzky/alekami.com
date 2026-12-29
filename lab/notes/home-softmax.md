# softmax

1. Composition: the whole window is one sheet of flat type, edge to edge. One column for every character of ALEX KAMINETZKY, and a hem of two mint slabs: LINKEDIN GITHUB has fifteen characters too, so the links stand on the same columns, eight and six, and the one between them is the space, pink like the one in the name. Every window that is not clearly wider than high (up to 1.15 to 1) gets two storeys of equal height: on one, half a laptop screen showed fifteen thin bars and the links were read before the name.
2. Light: none. Flat inks, like a screen print. No half ink anywhere: no transparency, bands end on whole pixels.
3. Colours: night #0b0720 and periwinkle #6f9dff for every wrong letter, hot pink #fb3a8b with cream #ffeed6 for every right one, mint #4affc3 for the links and for nothing else.
4. Type: an own condensed grotesque, drawn in code. Letters are built for the size they get, never scaled, so strokes keep their weight at 12 px and at 800 px. All uprights of the name weigh the same.
5. Event: a small language model learns the name. Each letter is as tall as the probability the model gives it. It begins as a woven field of 27 rows, the giant letters fight for their columns, and it ends as the name, as tall as the window, with nothing else on the sheet. Afterwards, every nine seconds, one letter is not so sure any more, wavers, and makes up its mind.

## How it is organised

`lab/public/home/softmax/index.html`, one file, 35 KB, no fonts, no other requests. One file, because then the first painted frame is the picture and not the plain page behind it, and because no part can be missing. The script in the head has five parts under headings:

- THE MODEL: `createModel(seed)`. Reads the last three characters (an earlier character is heard more faintly, `fade`), embedding 10, tanh layer 40, softmax over 27. All 15 positions in every step, cross entropy, Adam. About 0.2 ms a step, so it runs between two frames, without a worker. Every visit starts from new random weights. `pace` is the clock, `softmax` the probabilities at a temperature, `COOL` the temperature at rest, `heatFor` finds the temperature at which a letter keeps a given share.
- THE LETTERS: `glyph(ctx, letter, x, y, w, h, s, t, crisp)`, all 26 capitals. Overlapping strokes, filled with the nonzero rule. `across` gives a slanted stroke the weight that suits its slope.
- THE POSTER: inks, `layout` (columns, storeys, fields of the links), `ground` (all that is not a column: the pink, the fields under the links, the night under them where a phone keeps room for itself), `edges` (the walls between the columns), `column` (prints one), `word` (link lettering as an svg path that fills its field).
- THE PAGE: `begin` (printing, links, hands, doubt, clock, events), `start` (runs it, and goes back to the plain page if anything throws).
- One line at the end of the body calls `start`.

What is printed is always softmax(logits / T) of the current model. T = 1 while it learns, then it cools to two thirds. Only columns that change are printed.

Order of time: 0.14 s first step. 88 steps a second until the right letters have a quarter of their columns, 25 a second while the big letters fight, up to 100 a second once every letter is above 70 percent. Ends when the weakest column gives its right letter 99 percent, then it cools and settles for about half a second, and the last thin stripes close. After 2 s the first doubt, then one every 9.1 s: 4.5 s long, down to 37 percent of the height, back to 51, down to 35, back to all (`WAVER`). The order is X, M, Y, A, L, T, the letters that had a real rival (T, L, A, Y, M, X), on two storeys Y, M, T, X, A, L. The height follows the curve, the temperature is computed from it. Between two doubts nothing runs.

Heat: up to T = 6.4 under the hand (`HOT` above the rest), spreads to the neighbours, melts in 0.16 s, freezes in 0.42 s; a mouse that lies still cools down after 1.6 s. Every finger is a hand of its own.

## Tried and dropped

- Three colours in turn for the 27 letters: lively, but the name was lost in the first frame and the end was restless. With warm only for right and cool only for wrong, one understands it without words.
- Large starting weights: every column went straight to the right letter. Small weights and `fade` give the honest detours: first common letters (A, E, K), then what follows what (after K: A or Y, after A: L or M, after E: X or T, half and half), then the difference.
- Links in the two corners with a dark bar between them: a hole in the poster. A joint of 2 px on the phone: the two words ran into one. A joint of 10 px: as heavy as the letters, read as another I. 19 px in night: still a letter I or a cursor, above all in windows 760 to 900 px wide. In pink it is a gap.
- Resting at 99 percent and temperature one: 7 blue and black dashes of 2 to 7 px on a laptop, 13 on a large screen, and their neighbours a little shorter than the rest. They looked like misprints. Learning on until they are gone takes 230 more steps, as many as the whole learning. Cooling takes half a second.
- Upright, the X as the first letter in doubt: the columns of ALEX are so wide that its small letters are only stripes. The Y comes first there.
- Stopping at 90 percent: the leftovers (T over X, L over M) looked like spelling mistakes. A weak warm draught through all columns: nobody saw it. One letter in real doubt tells the joke again.
- Deeper pinks (#f8347f, #f5307f): stronger, but they turn to crimson. #ff4c9a: as bright as the blue, the name was hard to find in the first frame.
- Letters fading out in thin stripes, and letters growing out of the middle of a stripe: dirt, and dots. Now a stripe has a whole letter or none.
- Band edges between two pixels while they move: the soft edge left dark hairlines on the neighbours, even with a clip. Whole pixels, and only the letters inside move smoothly.

## Values found by trying

`ROOM` (space 1.15, M 1.42, I .48), stems .37 of a unit on one line, .38 for ALEX and .4 for KAMINETZKY on two; `TALL` lets tall letters be heavier for their width than flat ones. Flat letters get uprights of at most 1.45 times their height, or they close up. Hem .095 of the height, .092 upright, at least 56 px. HOT 5.7 above COOL. COOL two thirds: the largest leftover of 1000 starts is 0.08 percent of the height, less than the 2 px that `column` gives away at rest, up to 2600 px of poster. The hem begins on a whole point, because the links are boxes of the page and the poster is a canvas: on half a point a dark hairline showed between them.

## Checked

- `node lab/tools/home/softmax/seeds.cjs 1000`: every start ends well. 193 to 313 steps, half need 233; 4.2 s for half, 5.3 s for 99 percent, 5.9 s for the slowest. At 0.85 s the right letters have 52 percent of their columns and 0.8 of 15 columns are led by a wrong one, at 1 s 60 percent and 0.4. Leftovers on the resting poster: none, in no start, at 1440x900, 2560x1440, 390x844, 768x1024, 360x640 and 844x390. (3000 starts before the cooling came in: 189 to 313 steps, slowest 6.2 s.) After 460 steps the page would learn from a start that is known to work.
- `node lab/tools/home/softmax/still.cjs out.png 390x844x2 .9 11`: prints any moment without a browser (size, second, seed, column in doubt, its share).
- Chrome, 60 frames a second in the opening, in a doubt and under the hand, also with the processor slowed four times at 2880x1800, and at 5120x2880. Calm state, 9.1 s with one doubt: 23 ms of script at 2880x1800, 0.3 percent (112 ms with the processor slowed four times); nothing is drawn in between.
- The line between poster and links, pixel by pixel, at two and three pixels a point and at 2.625: pink meets mint, no dark row. At three one row is a mix of the two, because the canvas has two pixels a point.
- A tap on a link with touch: both are mint again afterwards.
- The end of the learning, filmed frame by frame: the last stripes shrink in steps of a pixel within 0.2 s, nothing jumps.
- Pixels after a doubt and a stroke of the hand: only the four inks and the soft slants between cream and pink, no leftovers.
- All sizes of `sizes.mjs`, phone on its side with a notch, turning the phone during the opening, hiding the tab during a doubt, reduced motion (finished picture at once, no drawing in 11 s; also when it is switched on during a doubt), window carried from one to two pixels per point, late frames (half the pixels, or half the frames), canvas lost and restored, two fingers, keyboard focus, page without script, without canvas, and with an error in the drawing (plain name and links).
- The strips for the edges of an iPhone, simulated in Chrome: they have their own 6 px and cover no letter.

## What is weak

- Safari and Firefox were not run, only Chrome. The iPhone strips were only simulated.
- In the first half second the name is there as a pink zigzag, which one has to read across. Easy from about 0.85 s on.
- On a small phone with one pixel per point the thinnest letters of a doubt are plain stripes. Real phones have two or three. The X, L and A of ALEX upright stay mostly stripes, only their real rivals can be read.
- On phones with three pixels a point the edges of the big letters are a third of a point soft, the links are not.
- Between two doubts, for 4.6 s, the poster is only the name. Who looks just then sees no sign of the learning.
- Cream on pink is 3.0 to 1. Fine at this size, the letters are hundreds of pixels tall.
- In a doubt that takes the M, the surname has a blue break in the middle for three seconds. The M stays readable, as the largest letter of its column.
- "attitude" has tall condensed letters too. Side by side the two could be taken for relatives.
