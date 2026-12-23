# The Stone Sings (`the-stone-sings`)

## The idea

One woman sings one line of music while a cathedral is built around her, and you hear the walls arrive.

**First five seconds.** A green field in flat morning light, drawn like a coloured architectural engraving. A tiny figure stands in it and sings a phrase, alone and completely dry, the way a voice sounds outdoors. A date in the corner: 1163. Foundations trace themselves around her feet and the second phrase already sounds slightly different.

**What you do.** It plays as a six-minute film with no input, or you drag the year yourself, forwards and backwards. Walls, arcades, vaults and glass rise in cutaway, with scaffolding, seasons and light moving across the floor. Drag the singer to stand anywhere and tap any spot to clap there. The song is always the same line, and the building is the only thing that changes it. After the vault closes it stands for centuries, then a fire takes the roof, then grass comes back.

**The payoff.** The melody is written so that its notes, sung one after another, stack into chords if each one hangs in the air for long enough. In the field it is a lonely tune. When the last stone of the vault goes in, seven seconds of echo appear and one woman suddenly becomes a whole choir singing harmony with her own past. Then the roof burns, and in the ruin she is one voice again, with a bird. Dragging the year back across the closing of the roof, again and again, is what people will show each other.

**Technical core.** Real geometric acoustics: the building at each stage is a polygon model with per-material absorption in octave bands. A worker traces tens of thousands of sound rays with scattering and air absorption from singer to listener, builds a stereo energy histogram per band, and turns it into an impulse response for a WebAudio convolver. About twenty stages plus the listener's own positions are computed live and crossfaded. Checks: reverberation time against Sabine and Eyring formulas for a closed box, near-zero reverberation in the open field, about six to eight seconds in the finished nave. The voice is a source-filter model with vibrato, formant movement and breath, rendered dry. The harmony effect is never faked with extra voices, and a button proves it by soloing the dry line. Visuals: procedural Gothic geometry in WebGL2, flat shaded with ink edges and soft shadows, on a light ground.

**Risks.** The sung voice is the whole site. A cheap synthetic voice kills it, so the agent should spend a third of its time there: vowels only, distant placement, slow phrases, expressive pitch. Vault geometry must stay simple enough to trace quickly on a phone. The cathedral must be an invented one, with plausible dates and building order, and labelled as such.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A coloured architectural engraving on a light ground: a green field, flat morning light, fine dark line, thin washes of colour, a cathedral that grows stone by stone in cutaway with scaffolding and seasons. An invented cathedral with plausible dates and building order, named as invented. Lettering like the captions of an old survey plate, restrained.

**What matters most.**
- Prove the sound before drawing any stone. The melody is written so that its notes, one after another, stack into chords when each of them hangs in the air long enough. In the open field it is a lonely tune. Under the closed vault, one voice becomes a choir singing with its own past. The dry voice must be beautiful: distant, wordless, slow, with breath and vibrato. If a synthetic voice is not beautiful after honest effort, use a simple wooden flute or a handbell and keep the idea.
- The year slider works from the first second. Left alone, the building rises by itself and the vault closes after sixty to ninety seconds. Dragging the year back and forth across the closing of the vault is what people will show each other, so that moment must be immediate and overwhelming.
- After the vault come centuries, then the fire takes the roof and she is one voice again, with grass and a bird.
- Drag the singer anywhere, tap anywhere to clap there.
- It needs sound, and says so with one clear, elegant tap. Muted, it is still a lovely film of a building growing, with the echo drawn as rings.

**Truth.** Real geometric acoustics from the same polygon model that is drawn: rays with absorption per octave band and scattering, an impulse response per stage, convolved with the dry voice and crossfaded. Never extra voices. A button plays the dry line to prove it. Verify reverberation time against Sabine and Eyring for a closed box, almost none in the field, about six to eight seconds in the finished nave. Check level and clipping of the convolved sound.

## What three judges said would lift it most

- Reach the roof closing within 60 to 90 seconds in the default version, not at minute four. If the synthetic voice is not beautiful, change the singer to a simple flute or bell and keep the idea.
- Prove the voice and the melody in a plain test page before drawing any stone. If the dry voice is not beautiful, use a simpler wordless timbre and keep the singer distant. Let the year slider work from the first second instead of hiding it behind a film.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
