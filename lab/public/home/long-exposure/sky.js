// The northern sky at dusk in June: a few real stars by right ascension (hours), declination, magnitude and colour (B-V),
// and faint ones made up in the right proportions. They turn around the pole, and the pole star
// stands still: here it is on the pole, in the real sky it is off by two thirds of a degree.
import { dice } from "./drone.js";
const REAL = `2.53 90 1.98 .6;14.85 74.16 2.08 1.47;15.35 71.83 3.05 .05;17.54 86.59 4.35 .02;16.77 82.04 4.2 .9;15.73 77.79 4.3 .04;11.06 61.75 1.79 1.07;11.03 56.38 2.37 0;12.26 57.03 3.31 .08;11.9 53.69 2.41 .04;12.9 55.96 1.77 0
13.4 54.93 2.23 .02;13.79 49.31 1.86 -.19;17.94 51.49 2.24 1.52;17.51 52.3 2.79 .98;17.15 65.71 3.17 -.12;16.4 61.51 2.74 .91;15.42 58.97 3.29 1.16;14.07 64.38 3.65 -.05;12.56 69.79 3.87 -.13;11.52 69.33 3.84 1.62
19.21 67.66 3.07 1;18.35 72.73 3.57 .49;21.31 62.59 2.45 .22;21.48 70.56 3.23 -.22;23.66 77.63 3.21 1.03;22.83 66.2 3.52 1.05;22.49 58.42 3.75 .6;20.69 45.28 1.25 .09;19.75 45.13 2.87 0;20.37 40.26 2.23 .68;18.62 38.78 .03 0
.68 56.54 2.24 1.17;.15 59.15 2.28 .34;.95 60.72 2.47 -.15;1.43 60.24 2.68 .13;1.91 63.67 3.37 -.15;5.28 46 .08 .8;3.41 49.86 1.8 .48;9.52 51.68 3.17 .46;8.99 48.04 3.14 .19;10.28 42.91 3.45 .03;9.88 59.04 3.8 .3;8.5 60.72 3.37 .85`;
const RAD = Math.PI / 180;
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
