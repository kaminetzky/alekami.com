// The two arrangements of the picture. All sizes are in units: the sun is always 430 units wide, so one unit is
// always the same angle, and what the air has learnt holds for every window. A layout only says how big a unit is.
import { Air, K0, NEUTRAL, RANGE, dip } from "./air.js";
import { SPARE } from "./spare.js";
export const SUN = 215, UNIT = .533 / 430 * Math.PI / 180;   // half the width of the sun, one unit in radians
export const SINK = 15.04 / 3600 / (.533 / 430);             // units a second: the sky turns 15 arcseconds a second
const COUNT = 29;

export function make(eye, lines, bands, sunAt, amount, calm, above, lift, forecast = []) {
  const small = eye / 194, D = Math.round(RANGE * Math.sqrt(small) / 500) * 500, level = dip(eye) / UNIT;
  const lowest = row => eye * (1 - (1 - row / level) ** 2);     // the lowest point of the ray that is seen in this row
  const layers = bands.map(([row, thick, grip = 1.2]) => { const w = lowest(row + thick / 2) - lowest(row - thick / 2); return [lowest(row), w, grip * NEUTRAL]; });
  const soft = (x, e) => x > 30 * e ? x : e * Math.log1p(Math.exp(x / e));
  // The water is a little warmer than the air. Each layer grows warmer with height just as fast as it takes to
  // carry light along with the curve of the earth, and cools off again above.
  const water = z => 2.2 * Math.exp(-z / 1.6);
  const thin = z => {
    let t = 0;
    for (const [c, w, s] of layers) { const lo = z - c + w / 2, hi = z - c - w / 2; t += s * (soft(lo, w * .12) - soft(hi, w * .12)); if (hi > 0) t -= s * w * (1 - Math.exp(-hi / (w * 2.5))); }
    return t;
  };
  const spacing = 7 * small, air = () => new Air(COUNT, spacing).weather(z => water(z) + thin(z), thin);
  // What a quiet evening would show, with nothing in the air but the warm breath of the water: this is what the learning aims for.
  const quiet = new Air(COUNT, spacing).weather(water).fill(), ray = {}, seen = (y, a = quiet) => a.trace(eye, -dip(eye) + y * UNIT, D, ray);
  // Just above the water the picture turns over and is seen again upside down. The city stands right above that fold.
  let fold = 40, floor = 1e9, low = 1e9, y = 40; for (; y > -40 && !seen(y).hit; y -= .5) { const z = ray.z / D / UNIT; if (z < floor) { floor = z; fold = y; } low = Math.min(low, ray.exit / UNIT); }
  const breath = fold - y, feet = floor + lift, tall = lines[lines.length - 1][2], up = feet - 15.4 * Math.sqrt(small), rows = [];
  for (const [, a, b] of lines) for (let y = a ? a + up : fold + 1; y <= b + up + 6; y += a ? 4 : 2) rows.push(y);
  const slopes = rows.map(y => -dip(eye) + y * UNIT), want = rows.map(y => seen(y).z), high = seen(sunAt, new Air(COUNT, spacing).fill()).exit / UNIT;
  return { eye, D, level, lines, air, feet, tall, breath, roof: lines[0][2] + breath, rows, slopes, want, amount, calm, above, forecast, high, set: low - SUN, spare: SPARE[lines.length > 1 ? "tall" : "wide"] };
}
// lines: text, feet and roof in units above the city's ground. bands: row and thickness of the warm layers under the eye.
export const SCENES = {
  wide: make(194, [["ALEX KAMINETZKY", 0, 190]], [[240, 13], [262, 15], [284, 20], [308, 26]], 283, 1.15, .55, .25, 1.5,
    [.04, -.06, -.39, -.53, -.56, -.5, -.4]),
  tall: make(128, [["KAMINETZKY", 0, 172], ["ALEX", 244, 464]], [[240, 8], [224, 6], [208, 4.5], [194, 3]], 366, .55, .5, .4, 1.8),
};
export function layout(W, H, left = 0, right = 0) {
  const kind = W / H < .86 ? "tall" : "wide", wide = kind === "wide";
  const k = wide ? Math.min(W / 1440, H / 900 * 1.15) : Math.min(W / 390, H / 844 * 1.1) * .819;
  let m = Math.max(wide ? W * .061 : W * .041, Math.max(left, right) + 12); m = Math.max(m, (W - (wide ? 9.2 * 190 : 5.6 * 174) * k) / 2);
  // In a small window the strip of sky under the feet would be a hairline: there the city stands a little higher.
  return { kind, W, H, k, horizon: Math.round(H * .7), margin: Math.round(m), lift: wide ? Math.max(0, .85 - k) * 5 : 0 };
}
// What never stops moving: slow waves in the warm layers, and the quick shimmer of the air on the water.
export function waves(scene, t) {
  const e = scene.eye, q = e / 194, a = .024 * q, b = .014 * q, s = .22 * Math.sin(t * 2.3) * Math.sin(t * .71 + 1) + .12 * Math.sin(t * 4.1 + 2);
  return z => (a * Math.sin(z / q * .062 - t * .62) + b * Math.sin(z / q * .11 + t * .41 + 1.3)) * (z > .7 * e ? .4 : 1 - .6 * z / (.7 * e)) + s * Math.exp(-z / 1.6);
}
