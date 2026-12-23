# What the Shadow Says (`what-the-shadow-says`)

## The idea

Every sentence on this page is polite, until you move the sun and its shadow says what was really meant.

**First five seconds.** A bright plaster-coloured table seen from directly above. Chunky little solid letters read 'PER MY LAST EMAIL'. A low sun drifts slowly and the long shadows of the letters slide as unreadable scraps, then for one moment they snap together into clean dark words: 'YOU DID NOT READ IT'. Then they fall apart again.

**What you do.** Drag anywhere to move the sun and hunt for the angle where the shadow speaks. Each phrase has its own angle, so finding it is a small, satisfying lock to pick. Tilt the view with a second finger or right drag and the trick is revealed: the word was never flat, it is hundreds of small tiles hanging at different heights on fine threads. Swipe through a dozen written pieces, funny at first ('WE SHOULD CATCH UP SOON', 'NO WORRIES AT ALL', 'INTERESTING IDEA') and one or two that are quietly kind. Then two fields: what you say, and what you mean.

**The payoff.** You write your own pair and send the link. Your friend receives a perfectly innocent sentence, plays with the light, and finds the second message. It can be an insult, a joke or a declaration of love. The whole sculpture lives in the link, so nothing is stored anywhere.

**Technical core.** Real shadow-art geometry, not two swapped textures. Under parallel light, a tile floating at height z casts its shadow displaced by z along the light direction, so for every row along that direction the solver matches the filled cells of word A to the filled cells of word B and gives each tile the height that sends its shadow to the right place, with extra tiles stacked in the line of sight where B has more cells than A. An optimiser then shuffles the matching to keep heights low and to keep the shadow unreadable at every other angle. Rendered in WebGL2 with an analytic or shadow-mapped sun, a soft penumbra from the sun's real half-degree width, bounce light and a plaster surface. Built-in check: rasterise the front view and the solved shadow and compare both with the target words. Letters are drawn on a custom grid typeface designed for the piece. It redraws only when something moves.

**Risks.** Legibility: a coarse grid gives rough letters and long phrases get small on phones. Limit to about 24 characters on two lines and tune the typeface and cell size first. The copy must be genuinely funny, so write forty pairs and keep the best twelve. Text from a link must be drawn as plain glyphs only, never as markup.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A cool white plaster table in hard sun, seen from above, almost no perspective. Chunky enamelled letters in one saturated colour per phrase (tomato, cobalt, mustard, leaf green), and long violet blue shadows that are the real typography of the piece. Bright, crisp, funny. Not cream. The letters use a grid typeface you design for this piece with equal height capitals, and it must be good enough to stand alone. Interface text, if any, in one plain warm grotesque.

**What matters most.**
- The snap. The shadow is scraps, scraps, almost something, and then within about two degrees it locks into clean words, with visible near misses on both sides. A very slight pull helps a thumb to find it. A soft click when it locks.
- The reveal of the trick by tilting the view: the word is hundreds of small tiles hanging at different heights on fine threads. It must look gorgeous from the side.
- The writing. Write forty pairs, keep the best twelve, order them from funny to one that is truly kind. Short words, real things people say. The front is always polite and innocent, the shadow is what was meant. Test each for legibility on a phone.
- Right after the first reveal, a quiet invitation to write your own: what you say, what you mean. The link opens with the shadow scrambled so the friend has to find it. Text from a link is drawn as glyphs only, strictly limited in length and characters, and never touches innerHTML.
- Redraw only when something moves. It should cost nothing when idle.

**Truth.** Real shadow geometry. One set of tiles, one sun, one solver, no texture swap. Check by script that the front view and the solved shadow match the two texts for every built in pair and for hundreds of random pairs, and that the shadow is unreadable away from the angle.

## What three judges said would lift it most

- Open the 'write your own' fields right after the first reveal, not after a dozen examples. Add a slight pull near the correct angle so a thumb can lock it in.
- Make the unlock physical: the shadow should snap into words within about two degrees, with visible near misses on either side. Then spend half the time on the grid typeface and on twelve pairs that move from funny to one that is truly kind.
- Guarantee solvability: every row filled in the shadow must have at least one tile in the front word, so design the grid typeface with equal height capitals. Limit it to about 12 letters a line, and write forty pairs to keep twelve.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
