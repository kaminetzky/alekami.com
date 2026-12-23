# Read it to me again

One sentence: a small network learns a love letter by heart in front of you, you take its dots away one by one, and each time you read it the letter again it gets less of it back.

## Intent

- **First frame.** A folded sheet of pale blue airmail paper on a kitchen table, morning light through a window, a hand already writing nonsense in light ink, hair lines running between words and dots. Printed line: "144 dots are learning a letter by heart."
- **Signature moment.** The end. The words that are wrong lose their ink, the sun goes, a lamp comes on, and what is left hangs by ink lines from the last dots. "Nobody chose what it kept."
- **Where the look comes from.** Air letters: blue paper, blue black ink, printed instructions in a plain English sans. Two cups stood on it, because he always puts out two cups. No text points at the rings.
- **One day passes.** The light follows the number of dots that are gone: morning, afternoon, low sun, dusk, lamp.
- **Tone.** "This is a small neural network. It is not a brain." Nothing on the page speaks of illness or of people who forget. Keep it so.

## How a visitor understands it without being told

1. While it learns, lines run between words and the dot that answers most strongly for them, and dots swell as they work.
2. Pointing at a dot (or choosing it with the arrow keys) draws a line from it to every word it holds, and underlines the word. About half of the dots hold no word on their own; they show one faint line to the word they help most.
3. Taking a dot drains the ink from exactly those words, and the letter is written again from what is left.
4. "Read it to me again" is the only button. The result is compared with the last time: "It has 81 of 99 words. Last time, 97."
5. If nobody touches anything, the page points at five dots, then takes some away and asks to be read to, by itself, round after round to the end, and begins again. The first pointer press or key stops that for good. With reduced motion it only points.

## Files

- `net.js` the network, forward, backward and Adam by hand. 144 hidden units that compete (softmax), 22,896 weights, 48 position inputs and the last two words. Also the letter itself. Used by the page and by the tests.
- `worker.js` training at a fixed pace, so fast and slow machines learn equally fast. 600 passes in about 17 s. A reading is 32 passes in 5 s.
- `hand.js` the handwriting: points per letter, one spline per word, pressure from direction, ink load from how sharply the pen turns. A piece is 12 numbers.
- `ink.js` WebGL2. Four programs: `PAPER` (fibres, folds, ruled underlay, cup rings, table; once per size), `DAY` (window light, 200 pixels wide, only when the hour changes), `PEN` (capsules joined with MAX blending), `SHEET` (paper in light seen through ink, by absorption in linear light). `Flat` is the plain 2D version for browsers without WebGL2. `shade()` repeats the sum of `DAY` for the page background and theme-color.
- `main.js` layout, the state machine (learn, known, hurt, read, ending, ended, kept), threads, idle performance, ending, link and picture.
- `pencil.js` synthesised pencil, off until asked for.

Layouts: `side` (laptop: letter left, dots as a block right, table around it), `low` (phone on its side), `tall` (tablet upright), `phone`. The name is on `<html data-lie>`.

## Tricks

- Threads are ordinary pen strokes with k = 1 and coordinates in pixels, so they need no program of their own.
- Shaking is stored next to each point and not in it, so a word can grow steady without being written again.
- The lines come from the activations of the network at the last writing (`acts`, more than 0.12), and never from a list.
- Seeds are limited to 1, 2, 3, 10, 11, 13. All learn the whole letter in time, and in them few single dots carry too much. In seeds 4, 9 and 15 one dot can cost more than 90 words.
- The kept page is a link: 1 bit per word and per dot in the hash.

## What was checked, and how

- `node lab/tools/read-it-to-me-again/decline.mjs 1 26`: gradient against finite differences, worst relative error 8.0e-4. Words right after a reading, 12 dots taken before each. With 36 passes per reading, 26 networks: 90 93 92 93 93 91 92 83 73 65 43 19. With 24 passes, 7 networks: 89 75 81 78 87 78 77 73 64 50 29 17. The page uses 32, which was not swept on its own. So the loss is slow for the first half and clear after that; single readings can beat the one before.
- `node lab/tools/read-it-to-me-again/first.mjs 1 2 3 10 11 13`: a single first dot costs 0 to 2 words in the median and at worst 44 to 56. After 14 random dots, 48 to 87 words are right, and after one reading 90 to 99.
- In the browser (look.mjs): known after 17.0 s on the laptop, 17.2 s on a phone with the processor slowed 4 times. 60 frames a second at 1440x900, 2560x1440 and the slowed phone. No console messages.
- Hidden tab: training and drawing stop, and go on afterwards. Nothing is drawn when nothing changes.
- Pencil: peak -9.8 dB, no clipped samples.
- Without WebGL2, with reduced motion and without web fonts, by keyboard only.
- The picture made by "keep the page", the kept link, and "begin again". Text on the darkest paper of the end has at least 4.5 to 1.
- 390x844, 390x690, 844x390, 820x1180, 1440x900, 2560x1440, and changing between them while running.

## Known limits

- The network is a table with competition more than a language model. It has seen one text and it knows 61 different words. That is on purpose: it decays through real words.
- Later words can shift by one place, so "right" (same word in the same place) can look harsher than the text reads.
- When a line gets longer words than it had, it is squeezed to fit.
- A page opened from a kept link shows the words and dots without the lines, because the weights are not in the link.
- Not tried on a real iPhone, in Safari or in Firefox after the redesign.
- Idea not done: reading the letter aloud with the visitor's own voice or typing. It would change what the button means.
