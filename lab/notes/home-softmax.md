# softmax

1. Composition: the whole window is one sheet of flat type, edge to edge. One column for every character of ALEX KAMINETZKY, a hem at the bottom with the two links. Upright screens get two storeys.
2. Light: none. Flat inks, like a screen print.
3. Colours: night #0b0720 and periwinkle #6f9dff for every wrong letter, hot pink #ff4c9a with cream #ffeed6 for every right one, mint #4affc3 for the links and for nothing else.
4. Type: an own condensed grotesque, drawn in code. Letters are built for the size they get, never scaled, so strokes keep their weight at 12 px and at 800 px.
5. Event: a small language model learns the name. Each letter is as tall as the probability the model gives it. It begins as a woven field of 27 rows in which the name runs as a pink line, and ends as the name, as tall as the window.

## How it is organised

`lab/public/home/softmax/`, 29 KB, no fonts, no requests to anybody.

- `model.js`: the model. Reads the last three characters (an earlier character is heard more faintly, `fade`), embedding 10, tanh layer 40, softmax over 27. All 15 positions in every step, cross entropy, Adam. About 0.2 ms a step, so it runs between two frames, without a worker. Every visit starts from new random weights.
- `letters.js`: `glyph(ctx, letter, x, y, w, h, s, t)`, all 26 capitals. Overlapping strokes, filled with the nonzero rule. `across` gives a slanted stroke the weight that suits its slope.
- `poster.js`: inks, `layout` (columns, storeys, fields of the links), `paint` (one set of probabilities), `word` (link lettering as an svg path that fills its field).
- `main.js`: training pace, smoothing of the logits (70 ms), temperature of the columns, draught, sleeping, resizing.

What is drawn is always softmax(logits / T) of the current model, T = 1 at rest. Columns are as wide as their likely letters want (`ROOM`, weighted with p squared), so the name spaces itself while it is learned.

Order of time: 0.12 s first step, 42 steps a second, slower when nearly sure. Ends when the weakest column gives its right letter 90 percent. Heat: up to T = 5.4 under the hand, spreads to the neighbours, cools in about half a second; a mouse that lies still cools down after 1.6 s. Every 7 s at rest one warm draught (T up to 1.42) goes through at 30 frames a second for 6 s; in between nothing is drawn at all.

## Tried and dropped

- Three colours in turn for the 27 letters: lively, but the name was lost in the first frame and the end was restless. With warm only for right and cool only for wrong, one understands it without words.
- Night letters on pink: strong, but the first frame did not show the name.
- Mint across the whole hem: too loud. Two halves in mint and blue: stood on no column.
- A worker and snapshots: not needed, the model is live.
- Large starting weights: every column went straight to the right letter. Small weights and `fade` give the honest detours: first common letters (A, E, K), then what follows what (after K: A or Y, after A: L or M, after E: X or T, half and half), then the difference.
- Letters in slivers under 6 px: looked like dirt, they go over into plain stripes.
- A space column of the phone: the line break stands for it.

## Checked

- `node lab/tools/home/softmax/seeds.cjs 6000`: every start ends well, 93 to 172 steps, half need 121. On average 1.2 of 15 columns are led by a wrong letter. After 380 steps the page would learn from a start that is known to work.
- `node lab/tools/home/softmax/still.cjs out.png 390x844x2 .4 11 0`: prints any moment without a browser (size, share of the learning, seed, heat).
- Chrome: 60 frames a second while learning and under the hand, also with the processor slowed four times at 2880x1800. Console clean. Sizes, phone on its side with a notch, turning the phone, hiding the tab, reduced motion (finished picture at once), keyboard focus, page without the script.

## What is weak

- Safari and Firefox were not run, only Chrome.
- In the first half second the name is there as a pink zigzag, which one has to read across. It is easy from about 0.9 s on.
- The part of the hem between the links is a plain dark block, large on a laptop.
- Cream on pink is about 2.7 to 1. Fine at this size, the letters are hundreds of pixels tall.
- Where two or three wrong letters stay depends on the start: T over X, L over M, Y under A nearly always.
- "attitude" has tall condensed letters too. Side by side the two could be taken for relatives.
