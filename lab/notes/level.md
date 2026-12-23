# You Feel Level (`level`)

**One sentence.** You fly a small airplane into cloud, keep a pencil line level because it is what your body says is level, and fall out of the bottom of the cloud in a steep bank with the line still level.

**First frame.** View over the nose of a light airplane: hazy fields, low sun, a cloud bank coming in from the right, and six instruments taped over with paper. The pencil line lies exactly on the horizon.

**Signature moment.** The break-out with the ground on its side, followed at once by the replay: a pencil drawing of the flight you felt beside a painted view of the flight you flew.

**Where the look comes from.** Gouache landscape, graphite, paper covers as used in instrument training, B612 (the cockpit typeface). No HUD, no glow, no warning of any kind in the cloud.

## Flow

ready (a hand flies: a ring marks where it took hold, a dot where it pulls, and the airplane banks and levels with it) > first touch > solid cloud after 9 s, clock starts > control lost (clock stops, nothing shown) > break-out at 150 m > stillness before the ground > replay plays by itself > time, study, buttons > second flight with the attitude indicator uncovered. The second flight starts in a turn of about 25 degrees that a hand holds until the visitor touches the controls. Its cloud is 60 s wide, then clear air.

If nobody touches anything for 45 s, a flight flown by a simple rule plays through to the replay, says so, and returns to the start. Any touch before its replay gives the visitor a fresh flight.

While the replay plays, the lower band shows only the graph and the seconds, so that the two pictures are large, above all on a phone. It grows when the replay ends or when the visitor lets go of the slider.

## Code

- `sim.js`: airplane, turbulence, balance organs, loss of control test, `Hand` (a rule that levels a line). No DOM, runs in Node.
- `ground.js`: paints the 6 km country tile in Canvas 2D, lists 20 000 or so trees and the houses.
- `plane.js`: airplane mesh and its edges. `world.js`: WebGL2 (sky and ground, trees, houses, cloud march at 0.4 scale, airplane, ribbon, pencil).
- `panel.js`: cockpit and attitude indicator in Canvas 2D. `sound.js`: engine and wind. `main.js`: input, states, cameras, replay, words.
- `window.level` is a test hook: `seed(n)`, `skip(seconds, "felt" | "true")`, `replayAt(0..1)`, `second()`, `idle(s)`, `info`.

## The two big moments

- Into the cloud: the lit edge is a little over exposed (`world.expo`), shreds tear past (`uRush`, three tubes of noise around the flight path in `CLOUD`), the air is rougher for three seconds (`edge(t)` in `sim.js`, real turbulence that the airplane feels), the wind buffets, and the panel jolts. The jolt is the high pass of the load factor, so a steady pull in a turn never shows.
- Out of it: shreds between 250 and 160 m, all gone when the ground is clear. The light drops under the cloud. At the stop the sound ends within a quarter of a second and nothing moves for 2.6 s.
- The panel is painted once per size: leather with a seam, hammered paint, matt paint on the nose against glare. Key, switches and map door appear only where there is room.

## Model

- Six degrees of freedom, linear derivatives of textbook size for a four seat single, no particular type. Low dihedral makes the spiral mode slightly unstable. Feet are automatic (adverse yaw cancelled, slip eased). Fixed pitch propeller with engine torque, so rpm follows airspeed. Dryden turbulence, sigma 1.5 m/s, in Euler steps.
- Balance: canals are high passes (6 s roll and pitch, 15 s yaw), a soft gate at 2 degrees a second, felt down is turned by the felt rotation and pulled towards the direction of gravity plus acceleration with 3 s. That is the usual observer form (Mayne, later Merfeld, Laurens and Angelaki). Published time constants vary a lot; these are inside the range.
- In clear air before the cloud the eye corrects the line. After entering cloud the eye is left out for good, also below the cloud, so that the line can be compared with the ground. Real eyes would win back within seconds. This is on purpose.
- Clock: stops at a bank past 45 degrees, 69 m/s (134 kt), a stall held for 0.7 s, or 305 m lost. The 1954 study used the same four signs (stall, more than a medium bank of 45, more than fast cruise, prolonged loss of altitude).

## Checked

`node lab/tools/level/test.mjs [flights]` (400 flights take about a minute):
- turn rate against g tan(bank) / V at 16, 32, 50 and 56 degrees: within 1 percent. Load factor against 1 / cos(bank): within 0.5 percent.
- canal step response against its exponential: worst error 0.003 deg/s. 1 deg/s is not felt, 6 deg/s is.
- hands off from 3 degrees: bank doubles every 12.4 s.
- a rule that only levels the felt line: 400 of 400 lost control, 52 to 257 s, median 92, mean 99 (with the rough air at the edge of the cloud). Bank at the cloud base 47 to 59 degrees (10 to 90 percent) with the felt bank under 1 degree. The notes on the page quote 52 to 257: run the test again and change them if the model changes.
- the same rule on the attitude indicator: 0 of 400, worst bank 6.3 degrees.

Study: read in the scan at archive.org (180degreeturnexp11brya). Bryan, Stonecipher, Aron, University of Illinois, September 1954. 20 subjects, 19 spirals, 1 whip-stall attitude, 20 to 480 s, "The average time was 178 seconds". The page says "people", because the certificate table in the scan is not readable. Their artificial horizon, directional gyro and rate of climb were covered. The scan implies, but does not list, that airspeed and altimeter stayed visible; a published summary says so. Ours has every instrument covered, which is harder.

Page, last pass: 1440x900, 2560x1440, 390x844, 844x390 with notch, 390x692 and 375x553 (iPhone with the bars of Safari), reduced motion with no WebGPU, no web fonts and CPU slowed 4 times (60 frames), turning the phone in flight, hidden tab (clock stands still), start by keyboard, mute. Sound: cruise -18 dB, fast -14 dB, peak -4.5 dB, nothing clips, silence at the stop. 60 frames in cloud and in the replay on the laptop. Earlier: no WebGL, notes open pauses the flight.

Checked by eye against the model: right bank lifts the right end of the horizon and of the card, the sky pointer goes left of the top mark, nose up lowers the card, key order off, R, L, both, start, black throttle and red mixture.

## Simplified on purpose

- The cloud comes to meet the airplane faster than it flies, so that nobody waits.
- Deep in cloud the drifting light is sampled in the airplane's axes. It shows speed, never the bank.
- The felt path in the replay is dead reckoning from the felt attitude at cruise speed. In the pull-back the airplanes are drawn larger than scale.
- No structural limits, no ground effect, constant air density.

## Known limits

- On iPhone only the opening was seen (Safari in the simulator), before the last changes. Firefox not tried. Tilt steering is untested on a device.
- With a slow sink the ground takes four or five seconds to come clear, with a fast one about two.
- After the first roll-out of the second flight, the line is wrong only by a few degrees unless the visitor rolls again.

## Not done

- A turn to fly in the second flight, which would keep the body wrong for longer.

**Edges of an iPhone.** Safari paints the areas behind its bars in the colour of whatever is fixed at the edges of the window, so thin strips (`.edge`) hand it the colour of the instrument panel.
