# Registration: notes

Dec 25, 2026: the page runs, but its maker was stopped before the last round. These notes were put together from its code and test output.

- **What it is:** a poster in three inks (yellow, coral, blue) on white paper. Drones carry the pieces of the name into register, and one small network flies all of them. The camera sits in an airplane over farmland, and each ink sees a turn a little later (0, 0.09 and 0.18 s), so the print slips out of register in a bank.
- **Files:** main.js (layout, loop), print.js (the three plates in WebGL2), flight.js (airplane), drone.js (physics, network, training), school.js (worker), letters.js, brain.js (weights trained before, for slow devices).
- **Learning, many seeds:** at 50 lessons a second learnt after 3.7 s (half), 5.1 s (90 percent), 7.2 s (worst), then in register within 2.7 s. The page uses 60 lessons a second.
- **Checked:** static check, window sizes, 60 frames a second in the calm state and in a turn.
- **Open:** without WebGL, now() in main.js failed (phi of undefined). main.js was changed for it at 18:24 and not tested since. No final pictures yet. Needs a look with fresh eyes.
