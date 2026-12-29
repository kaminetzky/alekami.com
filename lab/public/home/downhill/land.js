// The land: the error of the network over the sheet of its weights, cut out of card.

// ---------- The map. The ground is measured in units of 300 metres, x to the right, z away from the eye, the lowest place at 0, 0.
// Near the valley the map is stretched, so that there is room to fly where the picture changes most.
export const TURNS = 128, RINGS = 48, EDGE = 5;
export const reach = r => r < 1.2 ? .27 * r ** 4 : .5599 * (1 + (r - 1.2) * 1.05);
const pull = z => .74 + .28 * z / Math.sqrt(z * z + .2);     // towards the eye the ground rises later
export function toSheet(x, z, turn, out = []) { z *= pull(z); const r = Math.hypot(x, z) + 1e-9, k = reach(r) / r, c = Math.cos(turn), s = Math.sin(turn); out[0] = k * (x * c - z * s); out[1] = k * (x * s + z * c); return out; }
// ---------- Heights on a square grid, from 0 to 1. `rings`: heights in rings around the lowest place, measured by store.mjs.
const G = 384, HALF = 4.6, A = G / 2 / HALF;
export function heights(rings, turn) {
  const h = new Float32Array(G * G), at = (r, t) => rings[Math.min(RINGS - 1, r) * TURNS + (t + TURNS) % TURNS];
  const w = t => [(1 - t) ** 3 / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6];
  for (let j = 0, i = 0; j < G; j++) for (let k = 0; k < G; k++, i++) {
    const x = (k - G / 2) / A, z0 = (j - G / 2) / A, z = z0 * pull(z0), r = Math.min(RINGS - 1.01, Math.hypot(x, z) / EDGE * (RINGS - 1)), t = ((Math.atan2(z, x) + turn) / 2 / Math.PI * TURNS + 2 * TURNS) % TURNS;
    const r0 = Math.floor(r), t0 = Math.floor(t), wr = w(r - r0), wt = w(t - t0); let s = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { let rr = r0 + a - 1, tt = t0 + b - 1; if (rr < 0) { rr = -rr; tt += TURNS / 2; } s += wr[a] * wt[b] * at(rr, tt); }
    h[i] = s;
  }
  return h;
}
export function height(h, x, z) {
  let u = x * A + G / 2, v = z * A + G / 2; u = u < 0 ? 0 : u > G - 2 ? G - 2 : u; v = v < 0 ? 0 : v > G - 2 ? G - 2 : v;
  const i = u | 0, j = v | 0, s = u - i, t = v - j, o = j * G + i; return (h[o] * (1 - s) + h[o + 1] * s) * (1 - t) + (h[o + G] * (1 - s) + h[o + G + 1] * s) * t;
}
// ---------- Light. Colours are mixed in linear light.
export const hex = s => [1, 3, 5].map(i => Math.pow(parseInt(s.slice(i, i + 2), 16) / 255, 2.2));
export function ramp(stops, t, out = []) {
  let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [a, p] = stops[i], [b, q] = stops[i + 1], k = Math.max(0, Math.min(1, (t - a) / (b - a))); for (let c = 0; c < 3; c++) out[c] = p[c] + (q[c] - p[c]) * k; return out;
}
// The hour between the two, k from 0 to 1.
export function between(k) { const mix = (p, q) => p.map((v, i) => Array.isArray(v) ? mix(v, q[i]) : v + (q[i] - v) * k), [a, b] = HOURS; return Object.fromEntries(Object.keys(a).map(n => [n, mix(a[n], b[n])])); }
const stops = list => list.map(([t, c]) => [t, hex(c)]);
// Two hours: just after sunset, and a while later. 0 is the top of the sky, 1 the horizon, beyond that the light that is already gone from here.
export const HOURS = [
  { sky: stops([[0, "#2C2152"], [.34, "#74386a"], [.66, "#B5536E"], [.86, "#ee8f70"], [1, "#FFB67D"], [1.3, "#FFDCA8"], [1.8, "#FFEFD2"]]),
    ink: stops([[0, "#2A0E46"], [.22, "#47155a"], [.45, "#8A2A6E"], [.7, "#d9535f"], [.88, "#ec8264"], [1, "#f0a070"]]), mist: hex("#a8486f"), air: hex("#ffb27c"), ridge: hex("#e2745f"), sun: [1, .66, .27] },
  { sky: stops([[0, "#171536"], [.34, "#3b2a5c"], [.66, "#7a4177"], [.86, "#b9637f"], [1, "#e39a86"], [1.3, "#F6C9A6"], [1.8, "#FBE3CB"]]),
    ink: stops([[0, "#1a0b38"], [.22, "#2f124c"], [.45, "#5c2468"], [.7, "#94406e"], [.88, "#b86076"], [1, "#c87c80"]]), mist: hex("#6f3a72"), air: hex("#dc8f86"), ridge: hex("#a65c78"), sun: [.86, .42, .27] },
];
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Paints the columns x0 to x1 of the land into rgba (w wide, h high, y down) and tells what is sky by alpha.
// Every column is walked from the eye to the horizon once. What is hidden behind something nearer is never painted.
// view: eye [x, y, z], horizon and centre in pixels, focal length in pixels, relief: height of the land in units of the ground.
export function paint(rgba, w, h, H, view, hour) {
  const { eye, horizon, centre, focal, relief, sheets: SHEETS } = view, SUB = view.coarse ? 1 : 2, STRIDE = view.coarse ? .007 : .0035, hair = focal / 720, line = new Float32Array(h * 4), c = [0, 0, 0], ink = [], core = [], edge = [], step = relief / SHEETS;
  for (let i = 0; i <= SHEETS; i++) { ink.push(ramp(hour.ink, Math.min(1, (i + .5) / SHEETS))); core.push(ramp(hour.ink, Math.min(1.05, (i + .5) / SHEETS + .16))); }
  const far1 = 1.75 / -eye[2]; let foot = h; // the light belongs to the picture, not to the distance in metres
  const fill = (a, b) => { // from row b up to row a
    if (b > h) b = h; if (a < 0) a = 0; if (a >= b) return;
    for (let y = Math.floor(a); y < b; y++) { const k = Math.min(b, y + 1) - Math.max(a, y); if (k <= 0) continue; const o = y * 4; line[o] += c[0] * k; line[o + 1] += c[1] * k; line[o + 2] += c[2] * k; line[o + 3] += k; }
  };
  // With distance the steps melt into the true height, so the skyline is one long line and not a row of little boxes.
  const melt = t => smooth(2.4, 4.4, t * far1), lie = (l, q, m) => (l + (q * SHEETS - l) * m) * step - eye[1];
  const colour = (base, T, y, shade) => {
    const t = T * far1;
    const near = .28 + .87 * smooth(.35, 2.5, t), fog = 1 - Math.exp(-.2 * Math.max(0, t - .9) ** 1.5), up = smooth(.1, .8, y) * smooth(1.6, 4, t), far = Math.max(up, smooth(2.8, 6.5, t));
    for (let k = 0; k < 3; k++) { const air = hour.mist[k] * .8 + ((hour.air[k] + (hour.ridge[k] - hour.air[k]) * .8 * up) * .92 - hour.mist[k] * .8) * far; c[k] = base[k] * near * shade; c[k] += (air - c[k]) * fog; }
  };
  for (let x = 0; x < w; x++) {
    line.fill(0);
    for (let s = 0; s < SUB; s++) {
      const dx = (x + (s + .5) / SUB - centre) / focal; foot = h + 1;
      let t = .3, last = height(H, eye[0] + dx * t, eye[2] + t), level = Math.floor(last * SHEETS);
      while (t < 7.4 && foot > 0) {
        const dt = t * STRIDE, t2 = t + dt, wx = eye[0] + dx * t2, wz = eye[2] + t2, q = height(H, wx, wz), next = Math.floor(q * SHEETS);
        if (next !== level) { // the edge of a sheet lies somewhere in this step
          while (next !== level) {
            const rise = next > level, cut = (rise ? level + 1 : level) / SHEETS, k = Math.max(0, Math.min(1, (cut - last) / (q - last || 1))), te = t + dt * k;
            if (rise) {
              const m = melt(te), a = horizon - lie(level, cut, m) * focal / te, b = horizon - lie(level + 1, cut, m) * focal / te;
              if (a < foot) { colour(ink[level], te, level / SHEETS, .5); fill(a, foot); foot = a; }
              if (b < foot) {
                // The lit edge is as wide as it faces the eye. Where a sheet turns its side to us, the light runs out in a point like the stroke of a brush, and the shaded rest fades into the sheet above.
                const X = eye[0] + dx * te, Z = eye[2] + te, e = .03, gx = height(H, X + e, Z) - height(H, X - e, Z), gz = height(H, X, Z + e) - height(H, X, Z - e), face = Math.abs(gx * dx + gz) / Math.hypot(dx, 1) / (Math.hypot(gx, gz) + 1e-9), c0 = Math.min(foot, b + (a - b) * face * (2 - face));
                if (c0 < foot) { const k = smooth(0, .35, face); for (let i = 0; i < 3; i++) edge[i] = ink[level + 1][i] + (ink[level][i] * .5 - ink[level + 1][i]) * k; colour(edge, te, level / SHEETS, 1); fill(c0, foot); }
                colour(core[level + 1], te, (level + 1) / SHEETS, 1.08); fill(b, c0); foot = b;
              }
              level++;
            } else {
              // The far side of a sheet: we see only its rim, where the last light from the horizon catches the cut.
              const m = melt(te), a = horizon - lie(level, cut, m) * focal / te;
              if (a <= foot + 1) {
                if (a < foot) { colour(ink[level], te, level / SHEETS, 1); fill(a, foot); foot = a; }
                const X = eye[0] + dx * te, Z = eye[2] + te, e = .03, gx = height(H, X + e, Z) - height(H, X - e, Z), gz = height(H, X, Z + e) - height(H, X, Z - e), face = Math.abs(gx * dx + gz) / Math.hypot(dx, 1) / (Math.hypot(gx, gz) + 1e-9), up = a - hair * face * (2 - face) * (1 - m);
                if (up < foot) { colour(core[level], te, level / SHEETS, 1.8); fill(up, foot); foot = up; }
              }
              level--;
            }
          }
        }
        const m = melt(t2), a = horizon - lie(level, q, m) * focal / t2;
        if (a < foot) {
          // The next sheet up throws a soft shadow on this one, longest towards the eye, because the light is behind it.
          const e = .02, gx = (height(H, wx + e, wz) - height(H, wx - e, wz)) / (2 * e), gz = (height(H, wx, wz + e) - height(H, wx, wz - e)) / (2 * e), g = Math.sqrt(gx * gx + gz * gz) + .02;
          const to = ((level + 1) / SHEETS - q) / g, dir = .5 + .5 * gz / g; colour(ink[level], t2, level / SHEETS, 1 - .6 * (1 - m) * dir * (1 - smooth(0, .04 + .07 * dir, to)));
          fill(a, foot); foot = a;
        }
        t = t2; last = q;
      }
    }
    for (let y = 0, i = x * 4, o = 0; y < h; y++, i += w * 4, o += 4) {
      const a = line[o + 3]; if (!a) continue; const n = view.coarse ? 0 : Math.random() - .5; // noise against bands, but none in the coarse picture, which is enlarged
      for (let k = 0; k < 3; k++) rgba[i + k] = Math.pow(Math.min(1, line[o + k] / a), 1 / 2.2) * 255 + n * 1.6 + .5;
      rgba[i + 3] = Math.min(1, a / SUB) * 255 + .5;
    }
  }
}
