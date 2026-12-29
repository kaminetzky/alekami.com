// The sky: one sunset, and strips cut out of it through which the light from lower down shines. The strips are the boxes of the
// network. While the error is large every strip has a tone of its own and floats over the sky, when it is small they lie flat and are one shape, the name.
import { N, thickness, weights } from "./net.js";
import { LAYOUT } from "./letters.js";
import { ramp, toSheet, smooth, between } from "./land.js";
import { UNIT } from "./flight.js";

// ---------- The sunset, painted once for each hour: from dark above to bright at the horizon, and a wide low glow behind the ridge,
// where the sun has gone down. Mixed in linear light, with a grain finer than one step of colour, so that nothing bands.
const CURVE = Float32Array.from({ length: 4097 }, (_, i) => Math.pow(i / 4096, 1 / 2.2) * 255);
export function sunset(rgba, w, h, { horizon, high, glow, hour }) {
  const wide = Float32Array.from({ length: w }, (_, x) => { const u = ((x + .5) / w - glow) / .42; return Math.exp(-u * u); }), c = [];
  for (let y = 0, i = 0; y < h; y++) {
    ramp(hour.sky, y / horizon, c); const v = (y - horizon) / (high * .11), k = .6 * Math.exp(-v * v), [r, g, b] = c, [r1, g1, b1] = hour.sun;
    for (let x = 0; x < w; x++, i += 4) { const q = k * wide[x], n = Math.random(); rgba[i] = CURVE[(r + (r1 - r) * q) * 4096 | 0] + n; rgba[i + 1] = CURVE[(g + (g1 - g) * q) * 4096 | 0] + n; rgba[i + 2] = CURVE[(b + (b1 - b) * q) * 4096 | 0] + n; rgba[i + 3] = 255; }
  }
}
// ---------- The colours of the paper: the same sunset, taken from that much further down.
const css = c => `rgb(${c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)).join()})`, TONES = 7, order = Float32Array.from({ length: N / 6 }, (_, i) => (i * .618034 + .1) % 1);
export function tones(ctx, k, horizon) {
  const hour = between(k), lower = d => { const g = ctx.createLinearGradient(0, 0, 0, horizon); for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, css(ramp(hour.sky, i / 24 + d))); return g; };
  return { top: css(ramp(hour.sky, 0)), shade: css(ramp(hour.sky, .12)), name: lower(.78), strips: Array.from({ length: TONES }, (_, i) => lower(.3 + .75 * i / (TONES - 1))) };
}
// The name as it should be, with edges as sharp as a knife.
export function letters(ctx, kind, { x, y, half }, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  for (const r of LAYOUT[kind].rings()) { r.forEach((p, i) => { const a = x + p[0] * half, b = y - p[1] * half; i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath(); }
  ctx.fill("evenodd");
}
// The strips. name: centre and half width in pixels. loose: 0 for one flat shape, 1 for strips on their own, high over the sky.
export function strips(ctx, w, { x, y, half }, tone, loose, alpha = 1) {
  const all = [];
  for (let j = 0; j < N; j += 6) {
    const seen = smooth(.003, .009, thickness(w, j)), k = Math.sqrt(seen); if (!seen) continue; // no hair lines and no crumbs: a sheet that comes or goes is small and faint
    const cx = x + w[j] * half, cy = y - w[j + 1] * half, s = w[j + 2] * w[j + 5] - w[j + 3] * w[j + 4] < 0 ? -half : half, ax = w[j + 2] * half * k, ay = -w[j + 3] * half * k, bx = w[j + 4] * s * k, by = -w[j + 5] * s * k;
    all.push([cx - ax - bx, cy - ay - by, cx + ax - bx, cy + ay - by, cx + ax + bx, cy + ay + by, cx - ax + bx, cy - ay + by, order[j / 6], Math.min(1, seen * 4)]);
  }
  const trace = (q, d) => { ctx.moveTo(q[0] + d, q[1] + d); ctx.lineTo(q[2] + d, q[3] + d); ctx.lineTo(q[4] + d, q[5] + d); ctx.lineTo(q[6] + d, q[7] + d); ctx.closePath(); };
  if (loose > .004) {
    all.sort((a, b) => a[8] - b[8]);
    for (const q of all) { // the higher a strip floats, the longer and the softer its shadow
      const lift = loose * half * (.004 + .009 * q[8]); ctx.fillStyle = tone.shade; ctx.globalAlpha = .062 * alpha * q[9] * Math.min(1, loose * 3);
      for (const d of [.4, .7, 1, 1.3, 1.6]) { ctx.beginPath(); trace(q, lift * d); ctx.fill(); }
      ctx.globalAlpha = alpha * q[9]; ctx.fillStyle = tone.strips[Math.floor(q[8] * TONES)]; ctx.beginPath(); trace(q, 0); ctx.fill();
    }
  }
  ctx.globalAlpha = (1 - loose) * alpha; ctx.fillStyle = tone.name; ctx.beginPath(); for (const q of all) trace(q, 0); ctx.fill(); ctx.globalAlpha = 1;
}
// ---------- What the sky shows. Where the plane is, or where a hand pulls, are the weights, and the strips are cut by them.
const spot = [0, 0], here = new Float32Array(N);
export class Show {
  constructor() { this.w = new Float32Array(N); this.open = 0; this.shown = 0; this.mix = 0; this.bend = 0; this.set = 1; this.lost = 0; this.off = 0; this.gain = 0; }
  // place: { x, z } in metres. arriving: how much of the way in is flown, 0 to 1, or -1 when the plane is not arriving.
  // Then the picture is not the flat sheet but what the training really had on its way, mark after mark.
  step(dt, place, arriving, school) {
    const { sheet, way, marks, turn } = school, { end, u } = sheet, w = this.w; toSheet(place.x / UNIT, place.z / UNIT, turn, spot); weights(sheet, spot[0], spot[1], here);
    let r = Math.hypot(spot[0], spot[1]);
    if (arriving >= 0) { this.bend = 1; this.open = smooth(.075, .2, arriving); } else { this.bend = this.set === 1 ? 0 : this.bend * Math.exp(-dt / .7); this.open = Math.min(1, this.open + dt); }
    if (this.bend > .002) {
      // It never shows more than has been learned, and a late mark is not made up for in a hurry.
      let last = marks.length - 1; while (last > 0 && !marks[last]) last--;
      const want = arriving < 0 ? 1 : ease((arriving - .12) / .6), known = school.done || last < 0 ? 1 : way[last]; this.shown += Math.min(dt * .5, Math.max(0, Math.min(want, known) - this.shown)); const s = this.shown;
      let i = 0; while (i < way.length - 2 && way[i + 1] < s) i++; const k = Math.max(0, Math.min(1, (s - way[i]) / (way[i + 1] - way[i] || 1))), m = marks[i], n = marks[i + 1] || (school.done && end); this.gain = m && n ? Math.min(1, this.gain + dt * 2) : this.gain;
      for (let j = 0; j < N; j++) { const line = end[j] + (1 - s) * u[j], v = m && n ? line + (m[j] + (n[j] - m[j]) * k - line) * this.gain : line; w[j] = here[j] + (v - here[j]) * this.bend; }
      r += (1 - s - r) * this.bend;
    } else w.set(here);
    // Some strips are nothing in the end. They go early, so that no crumb lies beside a name that can already be read.
    const q = smooth(.36, .6, r); if (q < 1) for (let j = 0; j < N; j += 6) if (!end[j + 2] && !end[j + 3] && !end[j + 4] && !end[j + 5]) for (let i = 2; i < 6; i++) w[j + i] *= q;
    this.lost = r * this.open;
    // The end: when the strips have found their places they are pressed flat onto the true edges, in half a second.
    const rest = this.set > .5 ? this.lost < .06 : this.lost < .042; this.set = Math.max(0, Math.min(1, this.set + (rest ? dt / .5 : -dt / .35)));
    const k = this.open * (1 - smooth(0, 1, this.set)); this.off = this.set === 1 ? 0 : r * k; if (k < 1) for (let j = 0; j < N; j++) w[j] = end[j] + (w[j] - end[j]) * k;
  }
  get loose() { return smooth(.03, .3, this.lost) * (1 - this.set); }
  draw(ctx, { kind, name }, tone) {
    // While the strips are within a pixel or two of their places the true outlines come in under them, then the strips go. So nothing jumps.
    const s = this.off ? 1 - this.off / .02 : 1; if (s < 1) strips(ctx, this.w, name, tone, this.loose, Math.min(1, 2 - 2 * s));
    if (s > 0) { ctx.globalAlpha = Math.min(1, 2 * s); letters(ctx, kind, name, tone.name); ctx.globalAlpha = 1; }
  }
}
const ease = t => { t = Math.max(0, Math.min(1, t)); return 1 - (1 - t) ** 2.2; };
