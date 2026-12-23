# Square Wheels (`square-wheels`)

## The idea

Draw the worst wheel you can, and the page builds the one road on which it rides perfectly smoothly.

**First five seconds.** A cheerful flat illustration on a solid yellow ground: a cyclist with a full glass of water on her head, riding a bicycle with square wheels. The road beneath is a row of odd rounded bumps. The wheels clunk round, the bumps fit them exactly, and the water does not move at all. The cyclist looks pleased.

**What you do.** Draw a closed shape with a finger: a star, a heart, a fish, a potato. It is mounted as both wheels, and the road rolls out ahead with exactly the bumps it needs, while the axle draws a dead straight line. Drag the axle to another point in the shape and the whole road changes at once. Press the only button, 'normal road', and the same bicycle meets flat ground: real rigid body physics, the water goes everywhere, the cyclist complains. Second layer: draw the road and get the wheel. Third layer: pull two axles together and your shape becomes a gear, with the page cutting the one partner that turns with it without a slip.

**The payoff.** You draw your dog, and somebody rides away on two dogs without spilling a drop. Then you press 'normal road'. People will send each other their wheels, so the shape is packed into the link and the friend opens the page on your ridiculous bicycle, already riding.

**Technical core.** The road is the exact solution of rolling without slipping at constant axle height: for a wheel with outline r(angle), the road is height minus r and distance equal to the integral of r over angle. The gear partner uses the same rolling condition between two centres, with the centre distance solved numerically so that the partner closes after a whole number of turns. Shapes that cannot be seen whole from the axle are detected and handled openly: the page shows which part would have to pass through the road and trims it, with a comment from the cyclist. Collision of wheel and road is checked for the whole revolution. The normal road mode is a small rigid body solver with a contact polygon, springs and a sloshing water surface. Canvas or SVG, synthesised clatter and squeaks. Tests: arc lengths of wheel and road agree, axle height constant to numerical precision.

**Risks.** Deep notches make the wheel hit its own road on neighbouring bumps, so the clearance check and a graceful, funny answer matter more than the main formula. Front and rear wheels sit at different phases of the road unless the wheelbase is adjusted to a whole number of periods, so the bicycle must stretch to fit. The character animation carries the charm and needs a proper polish pass.

## Direction

Where this disagrees with the idea above, this wins.

**Look.** A solid, cheerful yellow field and flat illustration in three more colours, thick confident shapes, one great character: a cyclist with a full glass of water on her head and total composure. Chunky, friendly display lettering that is drawn or chosen with taste. This one is for laughing.

**What matters most.**
- It opens already riding: square wheels, a road of rounded bumps that fits them exactly, the water perfectly still, the rider pleased with herself. Clear in two seconds without a word.
- Draw any wheel with a finger. Within a second it is mounted twice and the road rolls out ahead with exactly the bumps it needs. The axle draws a dead straight line.
- One button: normal road. Real rigid body physics, bouncing frame, water everywhere, outrage. This disaster is the star of the show. The face and the water carry every state.
- Shapes that cannot work get an honest and funny answer: the page trims what would have to pass through the road, shows the trimmed part, and the rider comments on it with a look or three words.
- Drag the axle to another point inside the wheel and the road changes at once.
- The wheel is packed in the link: the friend opens the page and is already riding it. Best distance or longest time dry on the normal road can be a small score if it helps.
- No gears, no second machine. The ride, polished.

**Truth.** Road from the rolling condition: height minus r, horizontal distance the integral of r over angle. Wheelbase stretched to a whole number of road periods. Check by script: arc lengths agree, axle height constant to numerical precision, no overlap between wheel and road through a whole turn.

## What three judges said would lift it most

- Make the 'normal road' disaster the star: water, wobble and an outraged cyclist. Drop the gear layer if time is short.
- Make the glass of water and the cyclist's face carry every state, and give impossible shapes the best jokes. Drop the gear layer in the first version and polish the ride.
- Do the clearance check first, because deep notches hit neighbouring bumps, and have the page show the trimmed part honestly. Stretch the wheelbase to a whole number of road periods. Then put all the remaining time into the rider and the glass of water.

## Looks already taken by the other pieces

Yours must not resemble any of these except its own.

falling-cat: flat picture book, robin's egg blue. will-it-fly: black smoke tunnel photograph with orange, pale winter field. level: soft painterly daylight and luminous grey. what-the-shadow-says: cool white plaster, saturated letters, violet shadows. read-it-to-me-again: pale blue airmail paper, ink. loose-thread: real wool. fall: ivory and blue white light on black. all-the-way-down: chip layout colours on dark blue grey. window-seat: photographic, warm low sun. one-room-universe: mid century teal, mustard, coral. unsmash: one ink on tinted paper. clear-glass: white tabletop in sun with bright caustics. square-wheels: solid yellow with flat illustration. the-hole: white, black and one red dot, large Swiss type. one-cut: red paper on white. needles: fog grey with instrument yellow and blue. fugue: white with four printing inks. first-steps: squared school paper and crayon. the-stone-sings: coloured engraving, green field. listening-pond: pale sunlit water and stone. no-two-alike: photomicrograph with coloured oblique light. shortwave: an old receiver at night. black-start: blue dusk relief map.
