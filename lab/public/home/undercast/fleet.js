// The drones. They live in a frame, an upright plane that flies ahead of the aircraft: x along the name, y up, in metres of their
// own small world (the frame is some forty times larger). Each one is flown by the network, only ever told where its place is.
import { DT, G, SPIN, LIFT, think } from "./brain.js";

export const RATE = 1.4;                 // the drones' clock runs a little faster than ours: small things move quicker
const TINT = [[1, .56, .33, 1], [.9, .03, .03, 1.25], [.03, .85, .28, 1.25]], out = [0, 0]; // lamp colours and sizes: warm white, red, green
const glide = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (20 + u * (-45 + u * (36 - 10 * u)))); // quick away, soft arrival
const speed = u => (u <= 0 || u >= 1 ? 0 : 60 * u * u * (1 - u) ** 3);
const hash = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

export function createFleet(count, rnd = Math.random) {
  const row = () => new Float32Array(count), x = row(), y = row(), px = row(), py = row(), vx = row(), vy = row(), a = row(), w = row(), lit = row(), want = row();
  // the way of each drone, from a to b, when and how long; where on it it should be now; its place in the name
  const ax = row(), ay = row(), bx = row(), by = row(), t0 = row().fill(1e9), dur = row().fill(1), rx = row(), ry = row(), nx = row(), ny = row();
  const own = row().map(rnd), late = row(), home = new Uint8Array(count), pupil = new Uint8Array(count), tint = new Uint8Array(count);
  const f = { n: count, t: 0, brain: null, good: false, buffer: new Float32Array(count * 8) };
  let floor = 0, young = 1, patch = [], left = 0, mix = 0, sx = 0, sy = 0;

  // The word as places. Drones wait in the cloud below the letter they will write; a few of each letter's take the lessons, the others
  // glow faintly down there.
  f.brief = (word, unit, down) => {
    floor = down; const letters = Array.from({ length: word.letters }, () => []);
    word.pts.forEach((p, i) => { letters[p[2]].push(i); nx[i] = p[0] * unit; ny[i] = p[1] * unit; home[i] = p[2]; });
    patch = letters.map(l => l.reduce((s, i) => s + nx[i], 0) / l.length);
    // the top of a letter is written first, by those who leave first, and from the outside in
    for (const l of letters) l.sort((i, j) => ny[j] - ny[i] || Math.abs(nx[j] - patch[home[j]]) - Math.abs(nx[i] - patch[home[i]])).forEach((i, n) => { late[i] = n / l.length; pupil[i] = n % Math.ceil(l.length / 5) === 0; want[i] = pupil[i] || .035; if (!f.good) park(i); });
  };
  const put = (i, X, Y) => { x[i] = px[i] = rx[i] = X; y[i] = py[i] = ry[i] = Y; vx[i] = vy[i] = w[i] = 0; };
  const park = i => { put(i, patch[home[i]] + (pupil[i] ? (rnd() - .5) * 1.7 : (i % 3 - 1) * .2), floor + (pupil[i] ? rnd() * 1.2 - .5 : -.9)); a[i] = (rnd() - .5) * .5; };
  // The time for the way: up they are strong, down only as quick as falling allows, sideways as far as they dare to lean.
  const send = (i, X, Y, wait) => {
    ax[i] = rx[i]; ay[i] = ry[i]; bx[i] = X; by[i] = Y; t0[i] = f.t + wait * RATE;
    const dx = Math.sqrt(Math.abs(X - ax[i])), dy = Math.sqrt(Math.abs(Y - ay[i])); dur[i] = .2 + Math.max(1.65 * dx, (Y > ay[i] ? .93 : 1.3) * dy);
  };

  // Everybody up: letter after letter from the left, the stream of each letter opening into its strokes.
  f.launch = () => { f.good = true; for (let i = 0; i < count; i++) { if (pupil[i]) { rx[i] = x[i]; ry[i] = y[i]; } else park(i); want[i] = 1; send(i, nx[i], ny[i], home[i] * .064 + late[i] * .42); } };
  // Everybody in place at once, for a picture that stands still.
  f.stand = () => { f.good = true; young = 0; for (let i = 0; i < count; i++) { put(i, nx[i], ny[i]); a[i] = 0; ax[i] = bx[i] = nx[i]; ay[i] = by[i] = ny[i]; t0[i] = -9; want[i] = lit[i] = 1; } };
  // Another shape: places [x, y, colour]; those who are not needed go dark where they are. Without places: the name again.
  f.form = places => {
    if (!places) { for (let i = 0; i < count; i++) { tint[i] = 0; want[i] = 1; send(i, nx[i], ny[i], home[i] * .06 + late[i] * .2); } return; }
    const m = places.length, some = Array.from({ length: m }, (_, i) => Math.floor((i + .5) * count / m)), high = Math.max(...places.map(p => p[1])); want.fill(0);
    pair(some, places.map(p => [...p]), (i, p) => { want[i] = 1; tint[i] = p[2]; send(i, p[0], p[1], .015 * (high - p[1])); });
  };
  // Neighbours stay neighbours: halve both crowds along the longer side again and again.
  function pair(who, places, done) {
    if (who.length === 1) return done(who[0], places[0]);
    const span = k => Math.max(...places.map(p => p[k])) - Math.min(...places.map(p => p[k])), k = span(0) > span(1) ? 0 : 1, at = k ? ry : rx, m = who.length >> 1;
    who.sort((i, j) => at[i] - at[j]); places.sort((p, q) => p[k] - q[k]);
    pair(who.slice(0, m), places.slice(0, m), done); pair(who.slice(m), places.slice(m), done);
  }

  // how the frame itself is pushed about, in the drones' metres per second squared
  f.push = (X, Y) => { sx = Math.max(-5, Math.min(5, X)); sy = Math.max(-4, Math.min(4, Y)); };

  function step() {
    const t = f.t += DT, g = f.brain;
    for (let i = 0; i < count; i++) {
      px[i] = x[i]; py[i] = y[i]; let ux = 0, uy = 0;
      if (f.good) {
        // sideways in the middle of the way up
        const u = (t - t0[i]) / dur[i], q = u * 1.3 - .2, dx = bx[i] - ax[i], dy = by[i] - ay[i];
        rx[i] = ax[i] + dx * glide(q); ry[i] = ay[i] + dy * glide(u); ux = dx * speed(q) * 1.3 / dur[i]; uy = dy * speed(u) / dur[i];
      } else if (pupil[i]) {
        // lessons: a place over the tops that jumps somewhere else every second or so, high enough to be seen against the sky
        const n = Math.floor(t * (.9 + .5 * own[i]) + own[i] * 9), r = hash(i * 57 + n * 91);
        rx[i] = patch[home[i]] + (hash(i * 31 + n * 17) - .5) * 2.4; ry[i] = floor + 1 + r * 7;
      } else continue;
      if (g) think(g, rx[i] - x[i], ry[i] - y[i], vx[i] - ux, vy[i] - uy, a[i], w[i], out); else out[0] = out[1] = .4;
      // the wind goes through the formation in long waves; a little of it belongs to each drone alone
      const e = own[i] * 40, windx = .22 * Math.sin(x[i] * .45 - t) + .07 * Math.sin(t * 2.3 + e), windy = .15 * Math.sin(x[i] * .7 + t * .75) + .05 * Math.sin(t * 1.9 + e * 1.3), lift = (out[0] + out[1]) * LIFT / 2;
      vx[i] = (vx[i] + (windx - sx - lift * Math.sin(a[i])) * DT) * .995; vy[i] = (vy[i] + (windy - sy + lift * Math.cos(a[i]) - G) * DT) * .995;
      w[i] = (w[i] + (out[1] - out[0]) * SPIN * DT) * .96; a[i] += w[i] * DT; x[i] += vx[i] * DT; y[i] += vy[i] * DT;
      // who falls out of the lesson starts it again; who tumbles later comes up from the cloud once more
      if (!f.good) { if (y[i] < floor - 2 || y[i] > floor + 9 || Math.abs(x[i] - patch[home[i]]) > 3.5) { park(i); lit[i] = 2.6; } }                           // down again, with a flash in the cloud
      else if (Math.abs(a[i]) > 2.4) { const X = bx[i], Y = by[i]; park(i); lit[i] = 0; send(i, X, Y, .4); }
    }
  }
  f.update = dt => {
    left += dt * RATE; for (let n = 0; left > DT; left -= DT) if (n++ < 6) step();
    mix = left / DT; if (f.good) young *= Math.exp(-dt * 1.5); const c = 1 - Math.exp(-dt * 5);
    for (let i = 0; i < count; i++) lit[i] += ((!f.good || f.t > t0[i] - .25 ? want[i] : tint[i] ? 1 : lit[i]) - lit[i]) * c;
  };
  // Eight numbers for each lamp that is lit: where in the frame (S: metres for one of the drones'), how bright; colour, size.
  f.write = S => {
    const b = f.buffer; let o = 0, up = 0;
    for (let i = 0; i < count; i++) {
      if (lit[i] < .01) continue;
      const c = TINT[f.t > t0[i] + dur[i] * .7 ? tint[i] : 0];
      b[o] = (px[i] + (x[i] - px[i]) * mix) * S; b[o + 1] = (py[i] + (y[i] - py[i]) * mix) * S; b[o + 2] = 0; b[o + 3] = lit[i] * (lit[i] < .1 ? .5 + .5 * Math.sin(f.t * 2.3 + home[i] * 2.4) * Math.sin(f.t * 1.3 - home[i]) : .94 + .06 * Math.sin(f.t * 3 + own[i] * 40));
      b[o + 4] = c[0]; b[o + 5] = c[1]; b[o + 6] = c[2]; b[o + 7] = c[3] * (1 + .4 * young); o += 8; up += lit[i] * Math.max(0, Math.min(1, 1.2 - y[i] / floor));
    }
    f.high = up / count; return o / 8;                 // high: how much of the light has risen, 0 to 1
  };
  // For tests: how far from their places the drones are, on average and at worst; how many are farther away than d.
  const off = i => Math.hypot(x[i] - bx[i], y[i] - by[i]);
  f.error = () => { let s = 0, m = 0; for (let i = 0; i < count; i++) { s += off(i); m = Math.max(m, off(i)); } return [s / count, m]; };
  f.look = () => { let v = 0, l = 0; for (let i = 0; i < count; i++) if (lit[i] > .5) { v = Math.max(v, Math.hypot(vx[i], vy[i])); l = Math.max(l, Math.abs(a[i])); } return [v, l]; };  // fastest, and farthest leaning
  f.off = d => { let n = 0; for (let i = 0; i < count; i++) if (!(off(i) < d)) n++; return n; };
  return f;
}
