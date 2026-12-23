# Black Start (`black-start`)

## The idea

The whole country has gone dark, you have one small dam that still works, and everybody left their kettle on.

**First five seconds.** A paper-like relief map of an invented island country at blue dusk, completely unlit. One valley glows. A deep hum starts, the actual sound of the grid's frequency, and one power line pulses, waiting for your finger.

**What you do.** Trace a line from the lit area to a dark town to energise it. Every load drags the hum flat, because the turbines really slow down, and you push the dam's gate to bring it back. Wake the next power station by feeding it. Its generator arrives as a separate island with its own rhythm, and a single rotating needle shows the difference. Close the switch as the needle passes twelve. Closing it badly gives a bang, a trip and darkness again. A full game is about ten minutes, with one screen, one finger and no menus.

**The payoff.** Joining the two halves of the country. Two hums beat against each other, slower and slower, the needle creeps to the top, you close, and they lock into one note while the lights of both coasts brighten together. The other story people tell is the failure: you greedily lit the capital, its cold fridges and heaters drew several times normal load, and the entire country went out in four seconds, town by town.

**Technical core.** Swing equations for every generator on a network of about 40 buses, with AC power flow angles, line limits, turbine governors with droop and water inertia, under-frequency load shedding, protective trips and cold load pickup that decays over minutes. Cascades emerge from the solver. The hum is synthesised directly from the simulated frequency and phase, so the beating is the physics and not an effect. Tests: steady droop error, initial rate of change of frequency against power imbalance / 2H, two-machine oscillation frequency against the analytic value, and a solvability check by an automatic operator. Canvas or WebGL2 map with procedural terrain, settlements and roads; the simulation costs almost nothing, so it suits a phone.

**Risks.** It could become a management dashboard, so numbers stay off the map and light and sound carry the state. Time is compressed (hours into minutes) and voltage is simplified, which the page should say in one line. Phone speakers cannot play 50 Hz, so the hum needs its harmonics and the needle must work alone when muted.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A relief map of an invented island country at blue dusk, as if modelled in paper and seen from above, unlit. Light is the score: warm windows, streets, harbour lamps, spreading along the lines. No numbers on the map. One instrument, a synchroscope with a single rotating needle, drawn like the real one. One typeface in the spirit of the lettering on old power station panels.

**What matters most.**
- The first minute contains the hook: light one small town from the dam, wake one generator, and close the switch as the needle passes twelve. Two hums beat against each other, slower and slower, and lock into one note while the lights brighten together.
- A complete game in about four minutes, one finger, three synchronisations, the last one joins the two halves of the country.
- Greed is punished truthfully: a cold city draws several times its normal load, the frequency sags, relays trip and the country goes dark town by town in a few seconds. Losing is spectacular and quick to restart.
- The hum is the simulation. It is synthesised from the actual frequency and phase of the machines, with enough harmonics for phone speakers, and it is off until the visitor turns it on. Muted, the needle and the light carry everything.
- Every visit has a different country from a seed, and today's country is the same for everybody, with the time it took to light it as the score.

**Truth.** Swing equations for each generator, a power flow on the network, governors with droop and water inertia, load that depends on frequency, cold load pickup, protective trips. Verify droop error, initial rate of change of frequency against power imbalance over 2H, two machine oscillation frequency against the analytic value, and solvability with an automatic operator. One line says that hours are compressed into minutes and voltage is simplified.

## What three judges said would lift it most

- Make the first round 90 seconds: wake one town, sync one generator, lose it all by being greedy. Put the synchronising moment in the first minute, because that is the hook.
- Shorten it to five minutes and three synchronisations, with the last one as the climax. No numbers on the map at all: light, hum and one needle must say everything.
- Cut the first session to about four minutes: one dam, three towns, one synchronisation, one join. Keep numbers off the map. Give the hum strong harmonics because phone speakers cannot play 50 Hz, and test solvability with an automatic operator.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
