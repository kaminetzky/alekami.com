// The colours of the evening. The sky is painted: three ramps (towards the Sun, beside it, away from it) by height above the
// horizon, given as the colours that are meant to arrive on the screen, and turned back into light so that cloud, haze and lamps
// can be added to them in linear light. Everything else (haze, the light in the shadows) is taken from this same sky.
const RAD = Math.PI / 180;
export const UP = [-3, 0, 1.4, 3.4, 6.2, 9.6, 14, 20, 32, 90];
export const RAMP = {
  sun: ["#ffbb7d", "#ffbb7d", "#fdb17a", "#f49f7f", "#dc8b8d", "#af7b9c", "#76639a", "#414887", "#262f6a", "#131944"],
  side: ["#eda98a", "#eda98a", "#e9a08a", "#d79093", "#b57f9b", "#866c9b", "#575691", "#323c78", "#1f295c", "#141a45"],
  anti: ["#7f789e", "#7f789e", "#8f80a4", "#ab8ca9", "#b494b0", "#9489b2", "#6d78ab", "#45558f", "#2a386b", "#141a45"],
};
const decode = v => (v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
export const encode = v => (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055);
// The film: light in, share of white out, and back. The same two lines are in the shader.
export const film = x => 1 - Math.exp(-x);
export const light = y => -Math.log(1 - Math.min(.985, y));
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const lightOf = h => rgb(h).map(v => light(decode(v)));

// A smooth curve through the stops that never overshoots (Fritsch and Carlson), so the sky shows no edges where the stops are.
function curve(xs, ys) {
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = Math.max(0, Math.min(1, (x - xs[i]) / h)), u = 1 - t;
    return u * u * (1 + 2 * t) * ys[i] + u * u * t * h * m[i] + t * t * (3 - 2 * t) * ys[i + 1] - t * t * u * h * m[i + 1];
  };
}
const warp = e => Math.sign(e) * Math.sqrt(Math.abs(e)); // stops are close together near the horizon
let fns = null;
const build = () => { fns = {}; for (const k in RAMP) { const c = RAMP[k].map(rgb); fns[k] = [0, 1, 2].map(i => curve(UP.map(warp), c.map(v => v[i]))); } };
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Colour on the screen for a height above the horizon and an angle from the Sun along it, both in degrees.
export function shown(el, az) {
  if (!fns) build();
  const x = warp(Math.max(-3, Math.min(90, el))), s = Math.exp(-((az / 40) ** 2)), a = step(80, 170, az), o = 1 - s - a * (1 - s);
  return [0, 1, 2].map(i => fns.sun[i](x) * s + fns.side[i](x) * o + fns.anti[i](x) * a * (1 - s));
}
export const skyLight = (el, az) => shown(el, az).map(v => light(decode(v)));

// The table the shaders read: across, the sine of half the angle from the Sun; up, the square root of the height.
export function skyTable(w = 96, h = 256) {
  if (!fns) build();
  const out = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const v = ((j + .5) / h - .5) * 2, el = Math.sign(v) * v * v * 90;
    for (let i = 0; i < w; i++) { const c = skyLight(el, 2 * Math.asin((i + .5) / w) / RAD), o = (j * w + i) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 1; }
  }
  return { w, h, data: out };
}
// Mean light from a cone of sky: what a cloud sees from where it stands. lo and hi in degrees, az and spread too.
export function mean(lo, hi, az, spread) {
  const s = [0, 0, 0]; let w = 0;
  for (let e = lo + 1; e < hi; e += 3) for (let a = -spread; a <= spread; a += 15) { const k = Math.cos(e * RAD), c = skyLight(e, Math.abs(az + a) > 180 ? 360 - Math.abs(az + a) : Math.abs(az + a)); for (let i = 0; i < 3; i++) s[i] += c[i] * k; w += k; }
  return s.map(v => v / w);
}
