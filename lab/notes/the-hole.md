# The Hole in Your Eye (`the-hole`)

**One sentence.** A Swiss poster that makes its own red dot vanish from your eye, beheads a king with the same hole, then measures the hole and tells you how far away your face is.

**First frame.** White, black, one red dot, which is the o of "The hole". The dot leaves the word and drifts along a line away from a small cross. The word stays "The h le", and everybody still reads it.

**Signature moment.** The dot goes, you press, the headline says "It never left."

## The arc

1. `find`: the dot drifts out and back, forever, with no start button. Two small eyes beside the words shut one lid, for people who do not read. Press or tap when it is gone. After about three turns the words change (cover the eye with a hand, come closer).
2. `gone`: the dot stays exactly where it was lost, inside a ring as large as an average hole there.
3. `king`: the dot gets a crown and a body. He paces a striped wall behind a black balcony. His head and crown fit in the hole, his collar and sceptre do not. Drag him, or use the arrow keys.
4. `map`: his head comes off and is the dot again. One long pass to find the hole, then 12 passes in random order along 12 directions, and 2 where the dot really is switched off. Between passes the dot walks around the hole to its next start. On a narrow phone the page draws itself sideways ("This way."), so it works with rotation lock too.
5. `result`: the 24 taps come back around the clock, the dot goes to the middle and fills them, then "You are 51 to 61 cm away." `card` (optional) sets the screen's scale with a bank card.
6. `fits`: the shape grows until everything is red. The visitor's own outline with a jumbo jet, large, and an egg, a face and a person, all at their true size in degrees. "Save poster" makes a 1200 x 1600 PNG (share sheet on phones).
7. `both`: after the second eye. Both holes left and right of the cross at true angles. "Each covers for the other."

"Left eye / Right eye" mirrors everything. "Why" is the short explanation.

The brief wanted the map before the special use. The king comes first, because he needs no measuring and everybody gets to see him; the minute of tapping is for those who are hooked.

## Files

- `eye.js`: geometry, the outline estimator, the distance range, the guess of pixels per millimetre. No DOM; the tests load the same file.
- `draw.js`: king, silhouettes and the 747 as path strings, used by the page (SVG) and the saved poster (canvas). `Draw.jumbo(shape, us)` picks the shortest distance at which the whole jet goes into that hole. `Draw.poster` is the PNG.
- `main.js`: clock, layout, scenes, input. `window.__hole` lets scenarios jump to a scene (`__hole.go.king()`) and set the units (`__hole.us = true`).
- `lab/tools/the-hole/test.mjs`: all numbers below. Runs in about a second.

## Tricks

- **One red thing.** `red` in `main.js` always knows where the red is ([x, y, radius]), whether a scene draws it as a dot, a face, a shape, a card's handle or a flood. Every scene starts from there, so no change is a cut. `bow` is how the king leaves, `shut2` closes the white holes, `drawBlob` turns a circle into an outline.
- **Lost visitors.** Two empty searches, three missed passes in a row or eight in all, or taps that fit no hole: `stuck()` says why in two words and offers "Try again" and "Skip this".
- **Units.** Inches and miles first when the browser is en-US and the time zone is in the United States, otherwise centimetres and metres. The other unit is in the small print.
- **Headlines make room**: `fitAround` shrinks them until they touch neither the hole nor the buttons.
- The red shape is drawn at 96 percent of the measured outline, so that it really goes when you look at the cross. The page does not call it true size.
- **Scale free.** Position, height and size of the dot are all fixed fractions of its distance from the cross (down 0.1226, width 0.166), and it moves by a fixed percentage per second. So when it meets the hole it is 2.5 degrees wide and 1.9 degrees below the horizontal at any viewing distance, with no calibration.
- **Reaction time.** Each pass crosses the hole: one tap going in (late, too small), one coming out (late, too large). They cancel. The two passes where the dot really is switched off measure the delay and catch people who tap in a rhythm.
- **Words live at the cross** during the experiment, because that is where the eye has to be.
- The outline is a robust fit of three harmonics (Tukey weights). Taps that agree with no hole are sent back.
- Headlines are measured and fitted to the width, and make room for the ring.

## Checked by script

- Blind spot: PLoS ONE 2021, PMC8568268, twelve people: 16.0 degrees to the side (SD 0.5), 2.05 below (SD 1.2), 6.3 wide, 7.0 high, smallest 5.4 and 5.8. Textbooks say about 15.5 to the side; the page uses 15.7.
- First sweep, against those twelve eyes, whole dot inside the outline:
  - iPhone 402 wide: all 12 from 14 to 20 cm, 11 at 22, 3 at 24, none at 26. iPhone 390: 12 to 20 cm, 7 at 22. A 360 wide Android: 12 to 18 cm, 5 at 20.
  - MacBook: all 12 from 35 to 80 cm, gone for 2.2 s each way (1.6 at 35 cm, 1.7 at 80). At 50 cm it starts 3.1 s into the sweep, about 5 s after loading.
  - 27 inch monitor: all 12 from 45 to 100 cm.
- King: head and crown wholly inside for 1.2 to 3.9 s each way in all twelve eyes.
- Estimator, 300 simulated people each: normal observer (450 ms delay, 80 ms jitter, 0.3 degree gaze wander) width error -0.14 (SD 0.29) degrees, height -0.25 (SD 0.34), distance +2.3 percent (SD 3.5). True distance inside the printed range 95 percent of the time with a known screen scale, 89 percent for a restless observer.
- Pure random taps that pass each single check give a drawn hole in 5 of 300 cases.
- In the real page, with a simulated eye pressing the space bar at 55 cm: "51 to 61 cm" with either eye. Left eye 6.3 x 7.0 degrees came back as 6.35 x 6.76, distance 2825 px for 2780. Also on a phone drawn sideways.
- Three lost visitors were simulated: one who never sees it, one who stops in the middle, one who taps at random. All three end at a way out.
- A whole tracing takes about 75 seconds at full speed.
- Sizes: egg 4.0 x 5.1 degrees at 65 cm, face 3.0 x 4.5 at 3 m, person 5.0 high at 20 m, a 747-400 (70.66 m) 5.03 long at half a mile. It fits at half a mile in all twelve measured eyes. The hole at one nautical mile is about 200 m across.
- The jet drawing: 70.7 m long, tail 19.41 m, engine 0.9 m above the parked ground. Engine, wing and window positions are computed from general dimensions known by heart (engines 11.8 and 21.2 m out, quarter chord 31.7 m behind the nose), not traced from a drawing. Gear up, wings a little flexed.
- Pilots, checked by the editor: New Zealand CAA, Vector 2015/2, "So you think you can see and avoid" (https://aviation.govt.nz/assets/publications/vector/vector-article-archive/2015/vector-article-2015-2-so-you-think-you-can-see-and-avoid.pdf), and FAA lessons learned, N952DB, Ketchikan 2019 (https://www.faa.gov/lessonslearned/smallairplane/accidents/N952DB). Read through search extracts.
- Charles II: a story, told by A. M. Hoste (Bulletin of the Belgian ophthalmological society) and Ramachandran 1992, no source from his time. "Is said to have" must stay. Charles I was beheaded in 1649.
- Mariotte: 1668, encyclopedia.com and Museo Galileo.
- Browser: 1440x900, 2560x1440, 1000x700, 390x844, 402x714, 360x640, 320x568, 844x390 with a notch; reduced motion, no WebGPU, no web fonts; resize while a scene is moving; hidden tab stands still; keyboard; touch and swipe do not scroll; card dragging; saving. Four times slower CPU: 60 frames a second in every scene, worst frame 16.8 ms. Console clean. The page makes no sound.

## The edges of an iPhone

Safari paints the areas behind its bars in the colour of whatever is fixed at the edges of the window. Two thin strips (`.edge`) give it white, black or red, so the balcony and the red poster fill the whole phone. Safari looks only at new elements, so the strips are replaced when the colour changes.

## Known limits

- **No human has looked at it.** The vanishing is checked with geometry only.
- Every scene was opened in Safari on a simulated iPhone 18 Pro (60 frames a second, no errors), not on a real phone and not in Firefox.
- Portrait phones need the eye within about 21 cm.
- The screen scale is a guess from the browser (6.04 px/mm for new iPhones, 5.05 for MacBooks). Outside Apple's own screens the printed range is widened by 15 percent both ways until the card is used; a scaled Windows laptop can be further off than that.
- The eye is assumed to be straight in front of the cross, and the outline comes out about 0.1 to 0.3 degrees too small.

## Not done

A second person's outline next to the first.
