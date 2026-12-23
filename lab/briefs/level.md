# You Feel Level (`level`)

## The idea

You are about to lose control of this airplane, and right up to the end you will feel perfectly level.

**First five seconds.** Soft daylight, a small airplane, a clean horizon, and one instruction: keep the wings level. The controls respond at once and it is easy. Then you drift into cloud and the world turns to blank luminous grey. The only thing left is a faint pencil line, labelled 'what your body says is level'.

**What you do.** One control: drag, tilt the phone or use the arrow keys to bank and pitch. Keep the pencil line level for as long as you can. The wind noise and engine note come from the true airspeed, so a careful listener gets the only honest clue. When the flight ends, a slider replays it with two airplanes side by side: the one you felt and the one you flew. Then you try again with a single instrument uncovered and have to obey it while your body insists it is wrong.

**The payoff.** You fall out of the bottom of the cloud and the ground is on its side: steeply banked, nose down, close, while the pencil line still says level. Then the score, such as '141 seconds', next to the 178 second average from the University of Illinois study in the 1950s that put pilots without instrument training in this position. People send their number to a friend and dare them to beat it.

**Technical core.** Six degree of freedom dynamics for a generic light single, with a slightly unstable spiral mode and Dryden turbulence. Felt attitude comes from a published style of vestibular model: semicircular canals as overdamped torsion pendulums that forget a steady rotation within seconds, a detection threshold of around two degrees per second, and otoliths that sense only the combined gravity and acceleration vector, which in a coordinated turn points straight through the floor. Nothing is scripted; the spiral emerges. Tests: turn rate against g tan(bank) / V, load factor against 1 / cos(bank), canal decay against its analytic step response, and a bot that nulls the felt horizon must end in a spiral while a bot using the instrument stays level. Rendering is a light raymarched fog and a simple landscape, with synthesised wind and engine.

**Risks.** A screen cannot move your body, so the page must say plainly that the pencil line is a model of what you would feel. Tuning matters: if the spiral looks imposed, the lesson fails. The tone must stay calm and respectful. Check the study's date, sample and figure before printing them, and claim no specific aircraft type.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** Very quiet, very soft daylight. The landscape is a few flat, painterly planes: fields, a lake, a low sun behind haze. In cloud, the whole screen is a slightly moving luminous grey with real depth and no edges. The body line is a thin graphite pencil stroke. Type is B612, the typeface drawn for airliner cockpits, small and calm. No glow, no HUD, no green.

**What matters most.**
- In cloud within ten seconds of the first touch. First flight under about two minutes. The ground reappears a few seconds before the end, on its side.
- Never hint that something is wrong while in cloud. No warning, no colour, no music. The only honest clues are the wind noise and the engine note, for people who know how to listen.
- The side by side replay starts by itself right after the end: the flight you felt and the flight you flew. That is the moment people understand. Give it the most care of all, then the time in seconds, then the figure from the study.
- Then a second flight with one instrument uncovered, a correctly drawn attitude indicator, and the body line still insisting. Obeying it is hard. The page says so in very few words.
- The tone is respectful. People have died of this. No jokes, no game over, no crash effects: cut to stillness before contact.

**Truth.** Six degree of freedom light single with a slightly unstable spiral mode, coordinated by default, light turbulence. Vestibular model from the literature: semicircular canals as overdamped torsion pendulums with a threshold near two degrees a second, otoliths that sense the combined gravity and acceleration vector. Nothing scripted. Verify: turn rate equals g tan(bank)/V, load factor equals 1/cos(bank), analytic canal step response, a bot that nulls the felt horizon loses control in a spread of times, a bot that follows the instrument does not. Look up the University of Illinois 1954 study (Bryan, Stonecipher and Aron, 20 subjects, 178 seconds average) and word it exactly as the sources support. Say plainly that the pencil line is a model of what you would feel. Attitude indicator: blue above brown, bank scale and pointer behaving correctly.

## What three judges said would lift it most

- Get into the cloud within ten seconds and keep a first flight under about two minutes. Make the side by side replay start by itself, because that is where people understand what happened.
- Never hint that something is wrong while in cloud. All the power is in the break-out, so tune the cloud base so the ground appears a few seconds before the end, then go straight to the side by side replay. Verify the 178 second study before printing it.
- Tune the spiral mode and roll rates so a bot that nulls the felt horizon loses control in a spread of times, not one fixed time, and show that spread. Verify the 178 second study (small sample, 1950s) before quoting it. Make the side by side replay the hero moment.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
