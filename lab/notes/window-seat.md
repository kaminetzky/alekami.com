# Window Seat

**One sentence.** The view from an airliner that is, by the true position of the Sun, on the edge of the night right now.

**First frame.** The shade is almost down, warm light glows through it and leaks round it. **Signature moment.** It goes up, by itself after two seconds or by hand, and the light comes in. **Look.** A photograph taken from a seat behind the wing: moulded plastic, two panes, frost round the breather hole, scratches that catch the Sun. Lettering like a seat card (Jost).

## What it does

- The first flight is taken only from the very best few (`slack` 0.35), with one of five weathers chosen by eye (`FIRST` in `main.js`). Later ones have random weather.
- Picks a flight at load: every route in `places.js`, both ways, both sides, is tried along its great circle for a place where the Sun is just above the horizon and inside the window. Sunsets are preferred, sunrises are used when they fit much better. The airplane is one that could be there, no schedule is claimed.
- Real time runs. Hold the light (or space) and time passes faster, up to about 700 times.
- Drag the shade, or up and down arrows. Wheel or + and - to lean in. Pointer or phone tilt moves the head (tilt only where no permission is needed, so not on iPhone). Left and right arrows too.
- "Other side", "Sound", and "Back to now" when the clock is ahead.
- "Somebody up there?", a ticket stub, opens the ticket: from, to, time it left in that city's own clock. It says at once where that airplane is, what time it is there and how long is left. As long as nobody types a time it proposes one that puts them 45% of the way. The address then holds the flight, and the page says so. "Surprise me" on the ticket gives any other sunset.
- Notes that come and go: what is out there and how far, how long ago the Sun set on the ground, which bright star or planet that is, how much of the Moon is lit.
- When the flight arrives the shade comes down, it says so, and another one opens.

## Files

- `astro.js` Sun, Moon, planets, sidereal time, refraction from 11 km, great circles, frames. Pure.
- `flight.js` choosing a flight, position, clocks, what is in view. Pure.
- `places.js` cities, sights, seas, routes, land outlines, empty regions. All typed by hand.
- `stars.js` about 155 real stars. 5200 fainter ones are invented in `render.js`.
- `shaders.js` all GLSL. `render.js` WebGL2 pipeline and the wing mesh. `main.js` state, input, words, loop. `sound.js`.

## How the picture is made

1. Transmittance and multiple scattering tables once (after Hillaire 2020), then a small sky map and a whole sphere map, redrawn only when the Sun has moved. Rayleigh and ozone numbers are for 620, 550 and 460 nm.
2. The Earth has an effective radius of 7323 km, the usual trick that makes straight rays behave like refracted ones. That gives a dip of 3.13 degrees at 36,000 ft. The Sun and the Moon are lifted by the refraction traced in `refraction.mjs`.
3. Clouds: ray marched at a quarter of the pixels, jittered, resolved over time with reprojection and clamping. Six steps toward the light, three octaves of scattering, coloured rings opposite the Sun (glory). Air in front of each cloud is integrated with the same tables.
4. Ground and sea in the same pass as the sky. Sea glitter from slope statistics. City light at the true places of real cities, small lights invented.
5. Wing: a mesh of aerofoil sections, 4x MSAA in half float, lit by the sky map. It flexes a few centimetres.
6. Only the part of the screen behind the window is computed. The cabin and glass are one shader at screen resolution over a blurred copy of what comes through.
7. Everything is stored already multiplied by exposure, because night is 10^8 darker than day and half floats would run out.

Outside runs at 30 frames a second at most. The cabin follows the screen while something is moved. The quality steps down when frames are late. With the shade shut, or the tab hidden, nothing runs.

## Night

`light()` in `render.js` sets the exposure. `dark` is 1 when no twilight is left, `mf` is the share of the light that comes from the Moon, `blind` is dark with no Moon. In the dark the exposure is raised up to 4 times and the faint stars are lifted against the bright ones (`uBlind`), as eyes do after half an hour. Lamps, strobes, lightning and town light are turned down by about as much, so they do not burn out. Airglow, starlight on cloud and the Milky Way keep little colour, and the glow near the horizon does not redden, because it is too faint for colour vision. The glass has its own tone curve (`uSquash.y`), the cabin keeps the old one.

The cabin: wash light from above, each wall panel bows toward its seams, a little light from the windows of the next rows, and by night a reading light on the wall. Its lamp is seen twice in the window, once from each pane, and moves against the head.

## Checked (`node lab/tools/window-seat/test-astro.mjs`)

Meeus examples for Sun, Moon, sidereal time and Venus. Three solar eclipses (Sun and Moon within 0.03 degrees). Full Moon. The 2020 Jupiter and Saturn conjunction. Known star separations, Polaris at 40 N. Dip, great circle lengths, first track New York to London, 450 kt. Sunset at 36,000 ft is about 14 minutes after sunset on the ground at the equator. Every city is on or near drawn land, no named sea is on land, land share of the Earth. A flight exists for every tried moment of the year.

`node lab/tools/window-seat/check-flights.mjs` is a second opinion with other formulas (NOAA Sun, slerp, haversine) for nine flights: position within 0.01 km, Sun within 0.01 degrees, distances within 1 km. Local clocks: the nearest of about 230 points with a time zone over land, or within 370 km of one at sea, otherwise the nautical zone by longitude. Near a border it can be an hour off.

In headless Chrome: 60 fps on the laptop with 16.7 ms at the 95th percentile, console clean, no WebGPU, no web fonts, reduced motion and a CPU slowed 4 times on a phone size, 2560x1440, 844x390, resizing while it runs, keyboard, hidden tab stops the loop, sound peak -6 dB with nothing clipped.

`refraction.mjs` traces rays through the standard atmosphere: 0.55 degrees at sea level (textbook 0.57), 1.03 for the ray that grazes the sea seen from 11 km, dip 3.17.

## Simplified on purpose

- Wings level, constant 450 kt over the ground and 36,000 ft. Climb and descent are skipped. In cruise that is true nearly always. The nose is 2.5 degrees up, so the horizon really does lean in the window.
- When time runs fast, clouds stream at about 20 to 30 times real speed, not 700, or they would strobe. Sun, stars, land outline and real cities keep the true position.
- No shadow of the airplane on the clouds: the umbra of a 4 m fuselage ends after about 430 m and the clouds are kilometres below. The glory is there when it should be.
- The navigation light is seen by its glow on the winglet. From the cabin you are outside its arc, so the lamp itself is kept small.
- Double white flash every 1.12 s, red beacon every 1.3 s. Both within the 40 to 100 a minute of the rules. Off with reduced motion, as is lightning.
- Faint stars, clouds, weather, ground detail and small lights are invented. Coasts are good to a few tens of km. The ticket says so.

## For tests

`?t=2026-12-23T10:20Z&from=HKG&to=LHR&f=0.44&seat=A&look=13&shade=1&cover=-0.03&cirrus=0.8&drift=300,50&storm`
`window.seat.jump(minutes)`, `seat.weather([x, y], cover, cirrus)`, `seat.strike()` (lightning), `seat.s` (state).

## Known limits

The nearest place in a note is the nearest one in `places.js`, so the note says "on our chart". The stub button and the ticket cover a corner of the window on small landscape screens. The first second is text and a plain shade in CSS while the shaders link. A real iPhone was seen only before the last round of changes. Schedules, winds and real routings are not used: a flight found by the ticket is a great circle at 450 kt from the time given.

## Ideas not done

Turns at waypoints with 15 degrees of bank, contrails of other traffic, aurora, flying through thin cloud with the strobe lighting it.
