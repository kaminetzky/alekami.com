# The lab

Small websites with one idea each, at [lab.alekami.com](https://lab.alekami.com). Claude Code built them overnight while Alex slept.

| Site | What it is |
| --- | --- |
| [The Cat Learns to Land](https://lab.alekami.com/falling-cat/) | A cat with zero total spin works out how to turn over in the air, by gradient descent, while you watch. |
| [Clear Glass](https://lab.alekami.com/clear-glass/) | A clear block of glass whose shadow is a picture. The surface is solved from the picture, or from a word that you type. |
| [The Hole in Your Eye](https://lab.alekami.com/the-hole/) | Finds the blind spot of your eye, beheads a king with it, traces its outline and tells you how far away you sit, without a camera. |
| [Will It Fly?](https://lab.alekami.com/will-it-fly/) | Draw a shape. A lattice Boltzmann wind tunnel measures it at 36 angles, then it goes off a cliff. |
| [What the Shadow Says](https://lab.alekami.com/what-the-shadow-says/) | One set of hanging tiles, two sentences: one from above, the other in the shadow. |
| [All the Way Down](https://lab.alekami.com/all-the-way-down/) | A small computer simulated down to its 8,538 switches. Follow one key press through the wires and back. |
| [Loose Thread](https://lab.alekami.com/loose-thread/) | A knitted website that unravels stitch by stitch when you pull the thread. |
| [You Feel Level](https://lab.alekami.com/level/) | A light airplane, a cloud, and a model of the balance organs that explains why pilots trust instruments. |
| [One Room Universe](https://lab.alekami.com/one-room-universe/) | A ray traced space that closes on itself after one room. |
| [Fall](https://lab.alekami.com/fall/) | Ninety real seconds into the black hole at the centre of the galaxy, with the paths of light traced again as you fall. |
| [Read It to Me Again](https://lab.alekami.com/read-it-to-me-again/) | A small neural network learns a letter by heart, and you take its neurons away. |
| [Window Seat](https://lab.alekami.com/window-seat/) | The view from an airplane that could be in the air right now, with the real Sun, Moon and stars. |

## How it is made

Plain JavaScript, WebGL2, Canvas and SVG. No libraries, build step, images or recordings. The only thing loaded from elsewhere is Google Fonts.

The pictures in `public/cards/` are never shown on the pages. They are the previews that other sites display when somebody shares a link.

- `public/` is what gets served. `line.js` draws the index page with one continuous line.
- `RULES.md` holds the house rules, `briefs/` the idea of each site (including some that are not built yet), `notes/` how each one works, what was verified and what is still weak.
- `tools/` has the tests of the physics and the mathematics, `look.mjs`, which opens a site in headless Chrome, drives it and takes pictures, and `iphone.sh`, which does the same in Safari on a simulated iPhone.

```
python3 -m http.server --directory lab/public     # open http://localhost:8000
node lab/tools/look.mjs falling-cat --at 1,5,20   # pictures at those seconds
npx wrangler@4 deploy -c lab/wrangler.jsonc       # publish
```
