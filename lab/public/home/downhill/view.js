// Where everything stands in a window of w by h pixels.
import { LAYOUT } from "./letters.js";
export function arrange(w, h) {
  const tall = w < h * .9, low = h < 480, kind = tall ? "tall" : "wide";
  const horizon = Math.round(h * (tall ? .5 : low ? .56 : .53)), focal = tall ? Math.min(1.07 * h, w * 1.6) : Math.max(h * 1.07, w * .56);
  const half = tall ? Math.min(w * .44, h * .27) : Math.min(w * .439, h * .85), y = tall ? h * .245 : horizon * (low ? .47 : .545);
  return { w, h, kind, turn: TURN[kind], name: { x: w / 2, y, half },
    // The eye: a little left of the valley on a wide window, in line with it on an upright one, 144 metres over the lowest ground.
    view: { eye: tall ? [0, .64, -1.75] : [-.2, .48, -1.75], horizon, centre: w / 2, focal, relief: .75 } };
}
export const TURN = { wide: 178 * Math.PI / 180, tall: 176 * Math.PI / 180 };
export const top = v => Math.max(0, Math.floor(v.horizon - v.focal * .24)); // the first row the land can reach
// From the ground (300 metre units) to the window and back.
export const project = (v, x, y, z) => { const d = Math.max(.05, z - v.eye[2]); return [v.centre + (x - v.eye[0]) / d * v.focal, v.horizon - (y - v.eye[1]) / d * v.focal, v.focal / d]; };
export function touch(v, px, py, y = .22) { const d = Math.min(4.8, (v.eye[1] - y) * v.focal / Math.max(1, py - v.horizon)); return [v.eye[0] + (px - v.centre) / v.focal * d, v.eye[2] + d]; }
