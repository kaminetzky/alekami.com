# One Room Universe (`one-room-universe`)

## The idea

This universe is one room big, so when you look out of the door you see the back of your own head.

**First five seconds.** You stand in a small sunny room in flat mid century colours: a chair, a lamp, a plant, a note pinned to the wall. Through the open door ahead is another room with the same chair, and someone standing in it with their back to you. You raise your arm. They raise theirs. Beyond them is another, and another, all of them you.

**What you do.** Drag to look, hold to walk, one button to throw a paper plane. Walk through the door ahead and you arrive in the same room from behind. Look up through the skylight and see the soles of your own shoes. Throw the paper plane through the door and turn around, or do not. Then try the side door, which has a twist: the figure through it raises the other arm. Go through it once and the note on the wall reads backwards, the clock runs anticlockwise and the plant is on the wrong side. Go through again and all is normal. A second layer lets you pull the walls away to see the plain map of how the doors are joined, and stretch or shrink the universe.

**The payoff.** The paper plane leaves through the front door and hits you in the back of the head. Then, a minute later, the real shock: you walked through an ordinary door and came back as your own mirror image. Nothing in the room was flipped. You were. The page then says honestly that astronomers have looked for repeats like this in the sky, and have not found any so far.

**Technical core.** A genuine closed flat three dimensional space: a cube with opposite faces glued by translations, one pair glued with a reflection, which gives a Klein bottle times a circle. The renderer traces rays through signed distance geometry in WebGL2, and whenever a ray leaves the cell it is carried back in by the gluing transformation. There are no copies of the room and no portal tricks: one room and one body exist in memory, and every repeat is light going round again. Your own pose, handedness and the plane's flight use the same group elements. Tests: the group relations hold and closed walks return the expected orientation. Resolution adapts to frame time, step count is capped by distance fog, rendering pauses when nothing moves.

**Risks.** The body must look charming from behind and move well, or the central image fails; a simple stylised figure in a coat is safer than realism. Ray cost on phones needs a low step budget and half resolution with sharp edges. The mirror moment needs strongly asymmetric props such as handwriting and a clock so that nobody misses it. State that light delay is ignored.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A small sunny room in flat mid century colours: teal, mustard, coral, pale wood, a patterned rug, hard clean sunlight through a skylight. Crisp edges, a few materials, a hint of paper texture. You are a simple stylised figure in a long coat and a hat with a strong silhouette, charming from behind. Lettering only where it exists in the room: the handwritten note, the clock, the spine of a book.

**What matters most.**
- A paper plane is already in your hand. The first tap throws it. It leaves through the door ahead and hits you in the back of the head within about ten seconds. That happens before any text.
- Through the open door ahead you see the same room and your own back, and beyond it another, and another. Raise an arm and they all raise it. Look up through the skylight and see the soles of your own shoes.
- Then the side door. The figure through it is your mirror image. Walk through it once and the note reads backwards, the clock runs anticlockwise, the plant is on the wrong side. Nothing in the room was flipped. You were. Go through again and all is normal. Make sure that nobody can miss it: big handwriting, a clock, an asymmetric poster.
- Two events, staged perfectly, instead of many features. No wall pulling, no resizing.
- Moving is effortless: drag to look, tap or hold to walk, arrows or WASD on a keyboard, gentle head movement, no way to get stuck.
- One short, honest line at the end about what astronomers have looked for in the real sky, checked before it is written.

**Truth.** A closed flat three dimensional space, a cube with faces glued by translations and one pair glued with a reflection. One room and one body exist in memory. Every repeat is the ray going round again through the gluing. The plane, the body and the view all use the same group. Verify the group relations and the orientation of closed walks by script. State that the delay of light is ignored. Use analytic shapes (boxes, capsules, planes) rather than a heavy distance field so that many wraps fit on a phone.

## What three judges said would lift it most

- Have a paper plane already in hand, so the first tap throws it and it hits me from behind within ten seconds. Save the mirror door for afterwards and put handwriting in plain view.
- Remove the wall pulling and the resizing and stage two events perfectly: the paper plane, then the mirror door. Put handwriting and a clock where nobody can miss that they, not the room, were flipped.
- Use analytic boxes and simple shapes instead of a heavy distance field, so many wraps fit in a phone's budget. Make the props strongly asymmetric. The paper plane hitting your own back should happen within the first twenty seconds.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
