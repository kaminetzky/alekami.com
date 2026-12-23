# Read It to Me Again (`read-it-to-me-again`)

## The idea

A small neural network learns one love letter by heart. Then you take its neurons away, one at a time.

**First five seconds.** Warm paper, one column of handwriting-like type. At first it is gibberish, being rewritten several times a second, and within seconds real words surface: 'the', 'you', a name. You are watching something learn a letter by heart. Under the text, a quiet row of a few hundred small ink dots, its neurons.

**What you do.** In about a minute the letter is perfect: a short letter from an old man to his wife about one ordinary afternoon at a lake. Then the page says: 'It knows this by heart now. Touch a dot.' Each touch removes a neuron for good and the network writes the letter out again, from what it has left. Early on nothing changes. Then a colour is wrong. Then the lake is a street. Then sentences start well and wander. There is only one other control: 'read it to me again', which really trains the damaged network on the letter for a few seconds. It comes back. A little slower each time, and each time a little less.

**The payoff.** Near the end, with a handful of dots left, you read it the letter again and it does not come back, except for a few characters it still gets right. Which ones is not scripted: it is whatever this particular network held in most of its remaining connections, and in a letter like this it tends to be what was said most often. The visitor is left with that fragment on an empty page, and a line: 'Nobody chose what it kept.' People will screenshot the last fragment, and everybody's is different.

**Technical core.** A real character-level network with position and context input, roughly 50 to 100 thousand weights, hand-written forward and backward pass with Adam in a worker on typed arrays, memorising about 600 characters live. Removing a dot masks a hidden unit in both training and inference. Relearning is real gradient descent on the surviving units, so the slower and poorer recovery is the true capacity limit, not a fade effect. Generation runs from the network's own output at every change, with letters that became uncertain drawn lighter according to their actual probability. The agent must run hundreds of random removal orders in advance to size the network so the decline takes three to five minutes and is gradual. Sound: a pencil, synthesised, writing at the speed of the network's confidence, and one held low note per living group of neurons.

**Risks.** The writing has to be excellent and plain, since the letter is read thirty times. The decay must pass through wrong but readable words, not straight to noise, which depends on architecture (word-piece tokens may degrade more gracefully than characters, so test both). It must not claim to model dementia: one line says it is a small network and not a brain, and leaves the rest to the reader.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A single sheet of pale blue airmail paper with faint texture, blue black ink, a great deal of empty space. The text looks written, in a hand or an old typewriter face that stays legible when it is wrong (test a few Google faces and choose with care). The neurons are small ink dots under the letter, like a row of stitches or seeds. No interface beyond the dots and one sentence. The quiet one of the collection.

**The letter.** Use this text, or improve it only if you are certain. It is written so that some phrases come back, because what is said most often is what lasts longest.

> Dear Ana,
>
> I went to the lake today. The water was cold and I went in anyway, because you would have gone in. The blue boat is still there. Nobody has painted it. I sat on our wall and ate my lunch, and I gave the crusts to the ducks, because you would have given the crusts to the ducks. Then it rained and I stayed, because you would have stayed.
>
> I talked to you all the way home. I put the kettle on. I put out two cups. I always put out two cups.
>
> Goodnight, Ana.
> Your Tomas

**What matters most.**
- Legible within twenty seconds, perfect within about a minute, really trained from random weights in a worker.
- The decay passes through wrong but real words, never straight into noise. Compare word, word piece and character tokens, and architectures, by running hundreds of removal orders headless. Tune until the decline is gradual over three to five minutes of touching dots and each relearning is honestly a little slower and a little poorer.
- Uncertain words are lighter in the ink according to their actual probability. Changes of a word are animated like a hand hesitating, not like a slot machine.
- "Read it to me again" is the only button. It trains the damaged network for a few seconds and you can see it trying.
- The end: a last fragment on an empty page, then one line: Nobody chose what it kept. Nothing after that except a quiet way to begin again and to keep the fragment as a link or picture.
- One small line somewhere says that this is a small neural network and not a brain. It never claims to model dementia.
- Sound is optional and off: a pencil whose pace follows the confidence of the network.

## What three judges said would lift it most

- Write the letter first and make it excellent, short and plain. Then tune the network by script so the decay passes through wrong but readable words. Speed up the opening so the letter is legible within 20 seconds.
- Write the letter first and treat it as the main asset: about 90 plain words with two or three natural repetitions. Then test hundreds of removal orders and choose the tokenisation that decays through wrong but real words, never through noise.
- Run hundreds of removal orders headless to size the network, and compare word piece and character tokens so the decay passes through wrong but readable words. The letter must be excellent, and it must not claim to model dementia.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
