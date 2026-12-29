// The northern sky at dusk in June: a few real stars by right ascension (hours), declination, magnitude and colour (B-V),
// and faint ones made up in the right proportions. They turn around the pole, and the pole star
// stands still: here it is on the pole, in the real sky it is off by two thirds of a degree.
import { dice } from "./drone.js";
const REAL = `2.53 90 1.98 .6;14.85 74.16 2.08 1.47;15.35 71.83 3.05 .05;17.54 86.59 4.35 .02;16.77 82.04 4.2 .9;15.73 77.79 4.3 .04;11.06 61.75 1.79 1.07;11.03 56.38 2.37 0;12.26 57.03 3.31 .08;11.9 53.69 2.41 .04;12.9 55.96 1.77 0
13.4 54.93 2.23 .02;13.79 49.31 1.86 -.19;17.94 51.49 2.24 1.52;17.51 52.3 2.79 .98;17.15 65.71 3.17 -.12;16.4 61.51 2.74 .91;15.42 58.97 3.29 1.16;14.07 64.38 3.65 -.05;12.56 69.79 3.87 -.13;11.52 69.33 3.84 1.62
19.21 67.66 3.07 1;18.35 72.73 3.57 .49;21.31 62.59 2.45 .22;21.48 70.56 3.23 -.22;23.66 77.63 3.21 1.03;22.83 66.2 3.52 1.05;22.49 58.42 3.75 .6;20.69 45.28 1.25 .09;19.75 45.13 2.87 0;20.37 40.26 2.23 .68;18.62 38.78 .03 0
.68 56.54 2.24 1.17;.15 59.15 2.28 .34;.95 60.72 2.47 -.15;1.43 60.24 2.68 .13;1.91 63.67 3.37 -.15;5.28 46 .08 .8;3.41 49.86 1.8 .48;9.52 51.68 3.17 .46;8.99 48.04 3.14 .19;10.28 42.91 3.45 .03;9.88 59.04 3.8 .3;8.5 60.72 3.37 .85`;
const RAD = Math.PI / 180, ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const colour = bv => [1 + .35 * Math.min(1, Math.max(-.2, bv - .3)), 1 - .02 * bv, 1 - .5 * Math.min(1.2, Math.max(-.35, bv - .2))];

export function stars(p, count = 900) {
  const r = dice(31), all = REAL.split(/[;\n]/).map(t => t.split(" ").map(Number)).map(([a, d, m, bv]) => ({ a: a * 15 * RAD, d: d * RAD, m, bv }));
  for (let i = 0; i < count; i++) all.push({ a: r() * 6.28318, d: Math.asin(.42 + .58 * r()), m: 3.4 + 2.6 * Math.pow(r(), .45), bv: -.1 + 1.5 * r() * r() });
  return all.map(s => ({ ...s, c: colour(s.bv), e: Math.pow(10, -.4 * (s.m - 2)) }));
}
// Where a star is on the screen when the sky has turned by "turn" radians. Looking north the sky turns against the clock.
export function camera(p) {
  const north = Math.atan((p.pole[0] - p.W / 2) / p.f), lat = 21 * RAD, sl = Math.sin(lat), cl = Math.cos(lat), T0 = (p.tall ? 12.4 : 15.2) * 15 * RAD;
  return (s, turn, out) => {
    const h = T0 + turn - s.a, sd = Math.sin(s.d), cd = Math.cos(s.d), n = cl * sd - sl * cd * Math.cos(h), e = -cd * Math.sin(h), u = sl * sd + cl * cd * Math.cos(h);
    const z = n * Math.cos(north) - e * Math.sin(north), x = n * Math.sin(north) + e * Math.cos(north);
    if (z < .12 || u < -.05) return false;
    out[0] = p.W / 2 + p.f * x / z; out[1] = p.horizon - p.f * u / z; return true;
  };
}

// Beside the letters the stars are nearly out, so that the name is the only handwriting in the sky: a coarse map of how far it is
// to the line, the thin thread between x and K as well, read as the share of light that is left. A bright star fades from
// further away, or its arc would look like a stroke of the pen, and so it does in the haze low over the trees. The dot of the i keeps the small rings around the pole.
export function hush(p, name) {
  const w = Math.ceil(p.W / 4) + 1, h = Math.ceil(p.axis / 4) + 1, d = new Float32Array(w * h).fill(1e3), k = Math.max(.6, p.unit / .539), at = (x, y) => Math.min(h - 1, Math.max(0, Math.round(y / 4))) * w + Math.min(w - 1, Math.max(0, Math.round(x / 4)));
  for (let i = name.on; i < name.tail; i++) if (name.lamp[i] > .05) d[at(p.jetty + name.x[i] * p.S, p.axis - name.y[i] * p.S)] = 0;
  const pass = (i, x, y, o) => { if (x) d[i] = Math.min(d[i], d[i - o] + 4); if (y) { d[i] = Math.min(d[i], d[i - o * w] + 4); if (x) d[i] = Math.min(d[i], d[i - o * w - o] + 5.7); if (x !== 2) d[i] = Math.min(d[i], d[i - o * w + o] + 5.7); } };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pass(y * w + x, x && (x === w - 1 ? 2 : 1), y, 1);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) pass(y * w + x, w - 1 - x && (x === 0 ? 2 : 1), h - 1 - y, -1);
  const [a, b, q, r] = p.hush;                                // and no star may put an accent on the e of Alex
  return (x, y, s) => (.1 + .9 * ease(10 * k, 44 * k, d[at(x, y)])) / (1 + (s.d > 1.4 ? 0 : 3 * s.e) * (1 - Math.min(ease(30 * k, 110 * k, d[at(x, y)]), ease(.4, .95, (p.horizon - y) / (p.horizon - p.pole[1]))))) * (1 - .92 * Math.exp(-((((x - a) / q) ** 2 + ((y - b) / r) ** 2) ** 2)));
}
