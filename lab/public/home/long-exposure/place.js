// Where everything is, in CSS pixels. One level camera with its lens shifted up, so that the horizon stays a straight line.
import { HIGH, write, curve, parse } from "./name.js";

const SLANT = Math.tan(17 * Math.PI / 180), LATITUDE = 21 * Math.PI / 180;
export const METRE = .009;                                                   // one unit of the lettering in metres: small letters are 0.9 m high
export const DECK = .3, FOOT = 2.11;                                        // heights over the water: the jetty, and the line on which the name stands

export function place(W, H) {
  const tall = W < H * .95, horizon = Math.round(H * (tall ? .575 : .64));
  let knots, dot, ex, x0, x1;
  if (tall) {
    // Two lines. The way from the x to the K is one long loop back.
    const a = write("Alex"), k = write("Kaminetzky"), up = 332, dx = 34;
    knots = [...a.knots.map(([x, y, ...q]) => [x + dx, y + up, ...q]), ...parse("452,322,-40 400,286,190 120,276,184 -60,214,256 -52,196,30 -26,262,58 -10,282,0", 0, 0, 1), ...k.knots];
    dot = k.at.i; ex = [a.at.x + dx, up]; x0 = -58; x1 = 1156;
  } else {
    const n = write("Alex Kaminetzky"); knots = n.knots; dot = n.at.i; ex = [n.at.x, 0]; x0 = -28; x1 = 1641;
  }
  // A hand in a hurry climbs a little.
  const climb = tall ? 0 : Math.tan(1.2 * Math.PI / 180), mid = (x0 + x1) / 2, bend = (x, y) => [x + y * SLANT, y + (x - mid) * climb];
  const unit = tall ? Math.min((W - Math.max(28, W * .09)) / (x1 - x0), H * .5 / 800) : Math.min(.62 * W / (x1 - x0), .43 * H / 444);
  // The scene is the same in metres for every window of one kind, so a flight stays valid when the window changes. Only the
  // camera is lower in a flat one.
  const S = unit / METRE, eye = tall ? .6 : Math.min(.45, H / 1500), axis = horizon + eye * S, base = axis - FOOT * S, left = (W - (x1 - x0) * unit) / 2 - x0 * unit;
  // The dot of the i sits on the pole star, the one star that stays where it is: the whole sky turns around it.
  const d = bend(dot + 27, HIGH), pole = [left + d[0] * unit, base - d[1] * unit], 
    e = bend(ex[0] + 12, ex[1] + 150), hush = [left + e[0] * unit, base - e[1] * unit, 125 * unit, 75 * unit], az = f => Math.atan((pole[0] - W / 2) / f);
  let f = W; for (let i = 0; i < 8; i++) f = (horizon - pole[1]) * Math.cos(az(f)) / Math.tan(LATITUDE);
  return { W, H, tall, horizon, unit, base, left, S, knots, bend, pole, hush, f, eye, axis, jetty: left - (tall ? -.9 : .58) * S, size: H / 900 };
}
// Nobody signs exactly the same way twice. Slow waves along the line move the letters a little, and tall strokes grow or shrink.
const hand = r => {
  const w = Array.from({ length: 5 }, () => [.006 + .011 * r(), 6.283 * r()]), at = (i, x) => Math.sin(w[i][0] * x + w[i][1]);
  return (x, y) => [x + 5 * at(0, x) + .035 * y * at(1, x), y * (1 + (y < 0 ? .10 : .055) * at(2, x)) + 5 * at(3, x) + 3 * at(4, 2.3 * x)];
};
// The stroke of the name in metres: x from the end of the jetty, y over the water, and how far the lamp is turned down.
export function stroke(p, r) {
  const sway = r ? hand(r) : (x, y) => [x, y];
  return curve(p.knots.map(k => k.fixed ? k : [...sway(k[0], k[1]), ...k.slice(2)]), 1).map(([x, y, dim]) => { const [a, b] = p.bend(x, y); return [(p.left + a * p.unit - p.jetty) / p.S, (p.axis - p.base + b * p.unit) / p.S, dim]; });
}
