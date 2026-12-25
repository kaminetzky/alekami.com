# Seven clicks

The name as an airport after sunset. Every straight stroke of ALEX KAMINETZKY is a lit runway, 40 of them, and the lights come up the way they do at small airfields: the pilot clicks the microphone.

## The picture

1. Composition: the horizon in the upper fifth with a volcano and a town on the left, a river and a thin moon on the right. The airport fills 86 percent of the width in the middle. One country road and thin mist in front, two airfield signs at the bottom.
2. Light: the last ember of the sunset along the horizon, blue green above it, the land almost black.
3. Colours: the lamps are the only bright colours, and they are the real ones.
4. Type: runways. The signs are set in Overpass, which comes from Highway Gothic, black on yellow like direction signs on a taxiway.
5. Event: seven clicks in a second and a half. The lights come up low and warm at the third, medium at the fifth, high at the seventh.

## What is true

- Three, five or seven clicks within five seconds give low, medium and high, and the lights go out 15 minutes after the last click (FAA AIM, pilot control of airport lighting).
- Edge lights 200 ft apart at most, white, yellow over the last 2,000 ft or half the runway for whoever looks that way. Ends green from outside, red from the runway. Centreline lamps every 50 ft: white, then red and white in turn from 900 m, red over the last 300 m. Two approach light systems with flashers that run twice a second. Blue taxiway edges, green taxiway centrelines. The beacon gives 26 flashes a minute, white and green.
- Every colour follows from where the camera stands, so it changes when somebody looks round.
- The lamps are filaments: three current steps, temperature with the fourth power of loss, so low is orange and slow.
- Airliners cross the plain from the right at 1,500 ft, turn left at 24 degrees of bank, come down 3 degrees at 134 knots, touch down 360 m behind the threshold on the long stroke of the first K, brake with about 2 m/s2, turn off at 15 knots and go dark at the terminal. Red on the left wing, green on the right, white behind, white strobes, a red beacon. One lands every 200 seconds or so, never more than two in the picture. None sets out that would find the runway dark.

What is not true: the planet is very small. The land bends away behind the airport, so that a camera that looks down at 38 degrees still sees the horizon.

## How the code is organised

- `airport.js` the plan: letters, spacing, every lamp. `view.js` the camera and its inverse, and `painted()`, see below. `scene.js` the composition for a window of any shape. `lights.js` clicks, regulators, beacon. `planes.js` the traffic. `sky.js` the colours of the dusk. All of these are pure and are tested in node.
- `draw.js` WebGL2: land, pavement, lamps, mist, glow, tone curve, noise. `clouds.js` the mist. `main.js` time, hand, loop. `plain.js` a still picture without WebGL2.
- `painted()` is the trick that makes the name legible. The runways are laid out like letters painted on a road: on the ground they fan out a little, so that from where we stand they look as if a lens ten times as long saw them, and the uprights stay upright. The land, the river and the spacing of the lamps keep their real perspective.
- For tests the page has `field` (stop, skip, click, state).

## Second round, by a second maker

- Letters: `painted()`, a lens a little longer (1.9 instead of 1.64 name widths), camera almost straight in front (1.1 degrees to one side), Z a quarter wider, more space between N, E, T, Z, K and Y and between the words, shorter crossings. Uprights leaned up to 21 degrees, now at most 5.4.
- The dark clouds are gone. Thin mist, fields a little lighter, one road with nine lamps at the terminal.
- One late tap used to turn the lights down to low, because it was counted together with the last of the opening clicks. The count now begins anew five seconds after the first click of a series, or 1.6 seconds after a complete seven.
- After 15 minutes one tap is enough, the other six follow by themselves.
- Traffic used to appear above the horizon although it flew at 1,500 ft. It now comes in from the side, below the horizon.
- The runways are a little lighter before the lights come on, so that the name can be read in the first frame.

Dropped on the way: a really long lens (the landscape becomes a map without depth), a deck of stratocumulus (looks like rock), letters without a turn (looks like a sign).

## What was checked

- `node lab/tools/home/seven-clicks/test.mjs`: twelve window sizes, lean and spacing of the letters with the drift of the camera, all lamp colours and distances, clicks, 15 minutes, beacon, one hour of traffic, the way of the airplanes, the colours of the sky.
- `node lab/tools/home/seven-clicks/preview.mjs <prefix>` draws the lamps as dots without a browser, to judge letters.
- In Chrome: see the list at the end.

## What is weak

- At one pixel per point the lamps are dense and the uprights read as beaded lines. On dense screens they are single lamps.
- The horizontals are shorter runways seen from the side, so they are thinner and dimmer than the uprights. True, but E, T and Z live from it a little less.
- An airplane is a few points of light. Rolling out between the lamps it is hard to follow.
- Three quick taps turn the lights down to low, which is right and surprises everybody who does not know it. Seven bring them back.
- Never seen in Safari or Firefox or on a real phone.
