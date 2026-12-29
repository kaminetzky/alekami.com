// Where everything stands in a window of w by h pixels. style.css places the plain outlines and the links by the same numbers.
export function arrange(w, h) {
  const tall = w < h * .9, low = h < 480;
  const horizon = Math.round(h * (tall ? .52 : low ? .56 : .53)), focal = tall ? Math.min(.78 * h, w * 1.59) : Math.max(h * 1.07, w * .56);
  const half = tall ? Math.min(w * .44, h * .27) : Math.min(w * .439, h * .85), y = h * (tall ? .25 : low ? .263 : .289);
  return { w, h, kind: tall ? "tall" : "wide", name: { x: w / 2, y, half },
    // The land is turned so that the training began behind the ridge on the left, where the plane comes from.
    turn: (tall ? 245 : 230) * Math.PI / 180, glow: tall ? .6 : .57,
    // The eye: a little left of the valley on a wide window, in line with it on an upright one, 186 and 285 metres over the lowest ground.
    view: { eye: tall ? [0, .95, -1.95] : [-.2, .62, -1.87], horizon, centre: w / 2, focal, relief: 1, sheets: tall ? 18 : 20, ring: tall ? .92 : 1 } };
}
export const top = v => Math.max(0, Math.floor(v.horizon - v.focal * .3)); // the first row the land can reach
// From the ground (300 metre units) to the window and back.
export const project = (v, x, y, z) => { const d = Math.max(.05, z - v.eye[2]); return [v.centre + (x - v.eye[0]) / d * v.focal, v.horizon - (y - v.eye[1]) / d * v.focal, v.focal / d]; };
// Where a finger asks the plane to go. Around the valley it is exactly the place under it, at the height of the lower terraces. Farther out,
// and on the name, the finger gives the direction only: beyond a ring around the valley, a tenth longer than wide, the strips grow into sheets that hide each other.
export function touch(v, px, py) {
  const d = Math.min(4.8, (v.eye[1] - .3) * v.focal / Math.max(1, py - v.horizon)), x = v.eye[0] + (px - v.centre) / v.focal * d, z = Math.max(-.7, v.eye[2] + d), k = Math.min(1, v.ring / Math.hypot(x, z / 1.1));
  // The plane circles there with room to the edges of the window, so its own place is a little farther in: the last two numbers.
  const deep = Math.max(-.45, z * k), room = Math.max(0, v.centre / v.focal * (deep - v.eye[2]) - .56), side = Math.max(v.eye[0] - room, Math.min(v.eye[0] + room, x * k));
  return [x * k, z * k, side, deep];
}
