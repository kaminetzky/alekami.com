// What is said and where the head turns. Times are seconds of the fall; the horizon is at 61.76.
// Every number in here is checked by lab/tools/fall/verify.mjs.
export const LINES = [
  [0.8, 5.4, "You are falling into the black hole at the centre of our galaxy."],
  [6.4, 12, "The last ninety seconds have begun. They are real seconds."],
  [14, 17.4, "Drag to look around.", "hint"],
  [19, 24, "The dark under your feet has the mass of four million Suns."],
  [28, 32.5, "You weigh nothing. You feel fine."],
  [37, 41.5, "The gas looks brighter where it comes toward you."],
  [46, 51.5, "Seen from far away, you slow down, turn red, and never arrive."],
  [55.4, 59.8, "The horizon is close. Nothing marks it."],
  [61.8, 64.2, "That was it."],
  [65.6, 70, "The hole is stretching you now, like a paperclip hung from your feet."],
  [71.6, 75, "Every way you can move is now down."],
  [76.4, 80.6, "The best possible rocket would have bought you thirty eight more seconds."],
  [81.8, 84.4, "The rest of the universe is closing into a ring."],
  [85.2, 87.8, "You will feel nothing until the last second."],
];

// degrees. pitch: 0 looks at the hole, 90 sideways, 180 back up at the sky
export const GAZE = {
  pitch: [[0, 22], [14, 10], [34, 6], [50, 11], [62, 21], [65.5, 46], [69, 100], [73, 138], [78, 168], [84, 180], [90, 180]],
  yaw: [[0, -14], [20, 0], [40, 14], [55, 0], [90, 0]],
  roll: [[0, -9], [40, 7], [60, 0], [90, -6]],
  calm: [[0, 10, 0, 0], [45, 20, 0, 0], [65, 110, 0, 0], [77, 180, 0, 0]],
};
// degrees from the middle of the picture to its nearer edge. Down to the horizon the lens stays
// almost still, so the dark really grows as much as you see it grow. After 80 s the lens follows the
// ring and keeps it at a fixed size, and for the last two seconds it holds still. See main.js.
export const LENS = [[0, 40], [62, 44], [69, 82], [79, 124]];
export const LIGHT = [[0, 0.8], [45, 0.8], [61, 1.1], [66, 1.05], [70, 0.75], [75, 0.42], [82, 0.6], [87, 0.95], [89.2, 1.6], [90, 4]];
