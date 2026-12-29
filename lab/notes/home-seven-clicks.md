# Seven clicks

The name as an airport after sunset. Every straight stroke of ALEX KAMINETZKY is a runway, 40 of them, flat on the ground, and the lights come up the way they do at small airfields: a pilot on the way in clicks the microphone.

## The picture

1. Composition: we fly 1,500 ft over flat farm land and look at the horizon in the upper quarter, with a snowy volcano on the left, a river and a thin moon on the right. The airport lies across the middle, the name as large as the window allows, and the two links are yellow airfield signs under the first letter (centred under the thumb on a phone).
2. Light: the sun has just gone. An orange band on the horizon is mirrored by the river, by flooded fields far out and, weaker, by the wet runways; the land itself is still visible in blue and violet down to the last pixel.
3. Colours: indigo and rose for the land, warm white and amber for the lamps, one thin row of green and one of red at the ends of the runways, blue only as a thread along the taxiways.
4. Type: runways in the perspective of the ground, near ends large and far ends small. The signs are Overpass 800, which comes from Highway Gothic, black on yellow like direction signs beside a taxiway.
5. Event: an airplane comes in under us and clicks seven times. The lamps are embers at first, low at the third click, medium at the fifth, high at the seventh, and each step runs over the field from the place of the click. The airplane lands on the T, which has dark grass on both sides, rolls, and climbs away over the river into the sunset.

## Time

- 0 s: the finished picture with the lamps as embers, the runways readable as letters because the wet asphalt mirrors the sky. 0.6 to 2.2 s: seven clicks, 0.27 s apart, full light just before 3 s. In the first ten seconds we sink a little and come to rest.
- Touchdown after 21 s on a laptop, 13 s on a phone upright, 17 s on its side; off again 7 s later, over the horizon after about 70 s (on a phone upright, where we fly higher, after 160 s). The next one comes after 75 to 90 s.
- Calm: the beacon turns, mist drifts over the meadows, the town glitters, the camera sways half a degree in 50 s.
- Ten minutes after the last touch no more airplanes set out, 15 minutes after the last click the lamps fall back to embers, as in reality. One tap then brings all seven clicks.

## The gesture

- A tap is one click of the microphone: the approach flashers run once and a white flash runs along the near ends of the runways from the finger outwards. Three, five or seven within five seconds set the level. The eye opens when the lamps are low (land, river, stars and lamps get brighter), so low light is a picture of its own and not a punishment. Eight seconds after the last tap the next airplane is called in and clicks the lights up again.
- A drag flies up to 6.5 degrees round the name and a little higher or lower, with weight, and swings back.

## What is true

- Three, five and seven clicks within five seconds, 15 minutes (FAA AIM, pilot control of airport lighting). The lamps are filaments: currents of 4.8, 5.5 and 6.6 A give 14, 32 and 100 percent, low is orange, a change takes about half a second.
- Edge lights 200 ft apart at most, amber over the last 2,000 ft or half of the runway for whoever looks that way. Ends green from outside, red from inside. The end of a runway has its row of lamps also where two runways meet in a point (the tops of A, M and N, the foot of N, the point of M), one row for both. MALSR: seven bars of five lamps every 200 ft to 1,400 ft, a crossbar at 1,000 ft, five flashers from 2,400 to 1,600 ft, twice a second and only while somebody is on final. Left on their lowest step after hours, so the embers of the first picture are right too.
- Runway numbers behind the threshold stripes, at the ends we look at: the heading in tens of degrees, with the T, where the airplane lands, as 27. So the A has 24 and the Y 28. On a phone upright they would be under three pixels high and are left out.
- The airplane: 134 knots, 3 degrees, a flare, about 1 m/s at the ground, a touch and go. We are always behind it, so its position lights are white, never red or green. White strobes at the wing tips, a red beacon, a landing light that falls on the ground where it would. Under it the ground sees less of the sky: a shadow, wide and faint while it is high, that meets the wheels at touchdown. It hides the lamps behind it and their glow.
- The apron: two links to the parallel taxiway with blue lamps, a line along the stands and one into each of them, three airliners nose in, a paved way round the hangars to the ground before their doors, a road up to the terminal.
- The beacon gives 26 flashes a minute, white and green in turn.

What is not true: the airplane is drawn 1.6 times too large near us and 1.3 times at touchdown (2.3 and 1.8 on a phone upright, where the airport is seen from 3,400 ft), so its wings reach over the edge lamps of a runway that is only 75 ft wide, the crossings of E, L, T, Z and A are deeper than a runway is wide so that they stay visible from this angle, the runway numbers are stretched to 30 m so that they survive the flat view, several runways carry the same number without L, C or R, and nobody builds an airport like that.

## How the code is organised

- `airport.js` the plan: letters, runways, taxiways, every lamp and the light it throws. `view.js` the camera: flat ground, upright picture. `scene.js` the three compositions (wide, upright, on its side) and how a window shows them. `lights.js` clicks, regulators, beacon. `planes.js` the traffic. All of these are pure and are tested in node.
- `land.js` the sky and the country as one program for the graphics chip. `craft.js` the airliner, the terminal, the hangars and the tower as small meshes. `draw.js` puts it together. `main.js` time, hand, loop, sizes. `plain.js` a still picture without WebGL2.
- The country is dear to paint (trees by ray marching, fields, hedges, water), so it is painted once, 12 samples a point in small tiles, into a picture a little larger than the window. Because the ground is flat, that picture can be laid under every place of the camera without an error. The light of the lamps on the ground is a second picture, multiplied by what the regulators give at that place. So a click costs nothing, and a calm picture is one pass, about 3,000 small points, a small mesh and a glow that comes from the lamps alone.
- `airport.js` writes for both ends of every stroke what they meet: nothing, the side of another runway, the end of another runway, or a crossing with which they make a corner. From that follow the end lamps, the closed corners of L, E and Z, and the edges that run through where a crossing only touches from inside (`free`).
- Whatever is solid is stamped twice: into the picture, where it also takes the mist away (the last pass makes the glow stronger in mist), and black into the glow, before the lamps of the airplane itself are added.
- The first picture is painted by a smaller program without trees, because the full one takes long to translate. The fine one takes its place in small steps.
- For tests the page has `field` (stop, go, skip, finish, click, look, state).
- `lab/tools/home/seven-clicks/test.mjs` checks the plan, lamps, camera, clicks, beacon and traffic.

## Tried and dropped

- Letters straightened by a longer lens than the land, on a planet that bends away behind the airport (the version before): the name stood upright like a neon sign.
- Centreline lamps and blue and green taxiway lamps in the letters: too many colours, beads.
- A landing with a turn off to the terminal: the airplane went dark and was gone. A touch and go closes the picture, it leaves into the light.
- Mist as wide as it is deep: at this angle it becomes streaks. It is now 2.5 times as deep as wide on the ground and looks like banks.
- The landing on the I: a pale speck on a pale runway between the lamps of M, I and N.
- One patch of light per lamp: patches as small as 25 m, 44 m apart, showed as fine lines beside the stems, like an old television picture. Longer patches would have made the band wider too, so there are more of them instead (`k` in `lamps`), each weaker.
- Landing light as the colour of the field times a number: lavender fog. It now lights the ground with its own colour.
- Flooded fields everywhere: the ones close behind the letters looked like more bars. They begin further out.
- Airfield edge as a straight line or a dark plate: now it follows the fields with a hedge here and there.

## Values found by trying

Camera f 1500, 457 m on a laptop, 1,029 m on a phone upright. Pools of light 25 m (10 m upright), at most 0.93 of that apart, 0.6 as strong on the wide pavement where two runways of a letter meet. Shadow of the airplane 0.62 deep on the ground, a fifth of that at 32 m. Lamp radius 0.66 px at the feet of the letters, 0.34 of that plus the distance. Eye 1.55 times on the land, 1.9 on the lamps, 1.1 s. Click wave 0.62 s across the field. Spring of the drag 13 held, 1.3 released. Pond share 11 percent (7.5 upright). Second program after the first picture: 1,060 ms to the first picture before, 254 ms after, both with a load of 50 on the machine (one run each, and the system may have kept parts of the programs).

## Checked

- `check.mjs seven-clicks` ok, 101 KB in 11 files. `test.mjs` all right: name whole and clear of the edges in 14 window sizes, also looked round to the limit; no lamp stands on a runway; no end lamp stands alone; no gap in an edge where nothing crosses; colours, spacing, approach lights; 3/5/7 clicks, 15 minutes; glide path 3.00 degrees.
- `sizes.mjs`: 8 sizes, no problem, all pictures looked at. Links at least 44 px high, 17 px or more, 18.5 px on phones. Black on the signs: 7.8 to 1 while the power is low, 10.4 to 1 normally, 13 and more under the pointer (measured in the round before, the signs have not changed).
- The airplane in front of the lamps, twice the pixels, at 8, 10, 14, 15 and 18.5 s on a laptop and 3.2, 5.4, 9.5, 11 and 13 s on a phone upright: no yellow and no green in it any more.
- Evenness of the light beside the stems, along the stem at twice the pixels: 1.0 percent right beside the L (peak 2.8), 0.8 between A and L and beside the T. The judge had measured about 9 and 3.
- First picture 175 to 216 ms after the start (494 ms with the processor slowed 4 times), on a machine with a load of 40 to 60 on 12 cores.
- Frame times at 1440x900, twice the pixels: 59.3 a second, 95 percent within 16.8 ms, one of 238 took 50 ms, with that load; with the processor slowed 4 times at normal density 60 a second, worst 16.8 ms. When calm it draws 30 a second (119 counted in 4 s on a phone), 0.12 ms of script each.
- In the browser: the phone turned while it ran and while the lamps were low (time, level and airplane stay), three taps (low), a swipe and the swing back, the tab hidden for 1.5 s (time stood still) and shown again, 29 minutes without a touch (embers, no airplanes), looking round to all limits on laptop and phone, reduced motion, blocked fonts, no WebGL.

## Weak

- Not seen on a real iPhone, in Safari or in Firefox, only in Chrome. Nothing in it is special to Chrome, but the first look there is still to come.
- The quality step (fewer pixels when frames come late) never had to act here; only its condition was read, not seen.
- On the ground the airplane is 35 px wide on a laptop and gets smaller as it rolls. It can be followed now, but it is small.
- K, A, M, I and N stand close together at the feet on an upright phone.
- On a phone the signs are the largest plain surface in the picture.
- On a tablet held upright the airplane comes in from under the sign on the right.
- Without WebGL2 the picture is only a poster of itself: no fields, no mist, no airplane.
