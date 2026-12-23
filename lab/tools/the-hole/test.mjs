// Checks the numbers behind lab/public/the-hole. Run: node lab/tools/the-hole/test.mjs
import "../../public/the-hole/eye.js";
const E = globalThis.Eye, R = E.RAD;
console.log("slope", E.SLOPE.toFixed(4), "unit", E.UNIT.toFixed(4), "dot degrees at the hole", (0.166 / E.UNIT).toFixed(2));

// 1. The first sweep. Same limits as main.js. For every viewer: how long is the whole dot inside the hole?
const eyes = [ // PLoS ONE 2021, table 2: side, below, wide, high
  [15.21, 1.51, 5.97, 6.35], [15.17, 2.19, 5.79, 6.45], [16.51, .52, 6.71, 7.57], [16.42, .5, 7.12, 6.83], [15.91, 2.4, 6.72, 5.79], [16.38, 1.4, 6.57, 7.4],
  [16.24, 2.01, 5.39, 7.47], [16.18, 2.27, 5.92, 5.91], [15.92, 4.33, 7.44, 8.14], [15.31, 3.03, 6.15, 7.91], [16.05, 3.66, 5.88, 7.54], [16.73, .74, 5.71, 6.94]];
const K = 0.166, RATE = 0.1;
function inside(x, d, eye) { // is the whole dot within the measured outline?
  const y = x * E.SLOPE, r = x * K / 2;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * 2 * Math.PI, [ax, ay] = E.toDegrees(x + r * Math.cos(a), y + r * Math.sin(a), d);
    if (((ax - eye[0]) / (eye[2] / 2)) ** 2 + ((ay - eye[1]) / (eye[3] / 2)) ** 2 > 1) return false;
  }
  return true;
}
const screens = [["iPhone 390 portrait", 390, 29, 6.04, [14, 16, 18, 20, 22, 24, 26]], ["iPhone 402 portrait", 402, 29, 6.04, [14, 16, 18, 20, 22, 24, 26]], ["Android 360 portrait", 360, 29, 6.2, [14, 16, 18, 20, 22, 24]],
  ["iPhone 844 landscape", 844, 79, 6.04, [20, 25, 30, 35, 40, 45]], ["MacBook 1440", 1440, 96, 5.05, [35, 40, 45, 50, 55, 60, 70, 80]], ["27 inch 2560", 2560, 158, 4.25, [45, 55, 65, 75, 85, 100]]];
for (const [name, W, m, ppm, ds] of screens) {
  const { lo, hi } = sweep(W, m, ppm);
  const out = ds.map((cm) => {
    let n = 0, ts = [], first = [];
    for (const e of eyes) {
      let t = 0, f = null;
      for (let u = Math.log(lo); u < Math.log(hi); u += RATE * 0.05) if (inside(Math.exp(u), cm * 10 * ppm, e)) { t += 0.05; f ??= (u - Math.log(lo)) / RATE; }
      if (t > 0.4) { n++; ts.push(t); first.push(f); }
    }
    return `${cm}cm ${n}/12 ${n ? E.median(ts).toFixed(1) + "s from " + E.median(first).toFixed(1) : ""}`;
  });
  console.log(name, `x ${lo | 0}..${hi | 0}`, ((Math.log(hi / lo)) / RATE).toFixed(1) + "s one way |", out.join(" | "));
}
export function sweep(W, m, ppm) {
  if (W < 600) { const hi = W - m - 2; return { lo: hi * 0.6, hi }; }
  const far = ppm > 5.8 ? 430 : ppm > 4.8 ? 780 : 950, near = ppm > 5.8 ? 200 : ppm > 4.8 ? 380 : 450;
  return { lo: near * ppm * 0.2493, hi: Math.min(W - m - W * 0.05, far * ppm * 0.3134) };
}

// 1b. The king: do his crown and his whole head go at once, and for how long? Points on his outline, in degrees about the centre of the line.
const headPts = [[-1.44, -1.62], [1.44, -1.62], [0, -2.05], [-1.17, .87], [1.17, .87], [0, 2.04], [-.83, 1.7], [.83, 1.7], [-1.02, .02], [1.02, .02]];
for (const [name, lo, hi, d] of [["phone 20 cm", 223, 371, 1208], ["phone 18 cm", 223, 371, 1087], ["laptop 55 cm", 478, 1173, 2778], ["laptop 45 cm", 478, 1173, 2273]]) console.log("king,", name, eyes.map((e) => {
  let t = 0; for (let u = Math.log(lo); u < Math.log(hi); u += 0.065 * 0.05) { const x = Math.exp(u), k = E.UNIT * x; if (headPts.every(([a, b]) => { const [ax, ay] = E.toDegrees(x + a * 0.8 * k, x * E.SLOPE + (0.408 + b * 0.8 - 0.2) * k, d); return ((ax - e[0]) / (e[2] / 2)) ** 2 + ((ay - e[1]) / (e[3] / 2)) ** 2 <= 1; })) t += 0.05; } return t.toFixed(1); }).join(" "), "seconds each way");

// 2. The outline. Simulated people with a known hole, slow fingers, noise and wandering eyes.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
function observer(eye, d, react, jitter, drift, probeDeg = 0.6) {
  const x0 = E.place(d, eye[0]), unit = E.UNIT * x0, probe = probeDeg * unit / 2, v = 2.6 * unit;
  const cx = x0 * (1 + 0.04 * gauss()), cy = cx * E.SLOPE, reach = 5.4 * unit, pts = [];
  const seen = (x, y, gx, gy) => { // any part of the probe outside the hole
    for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI, [ax, ay] = E.toDegrees(x + probe * Math.cos(a) - gx, y + probe * Math.sin(a) - gy, d); if (((ax - eye[0]) / (eye[2] / 2)) ** 2 + ((ay - eye[1]) / (eye[3] / 2)) ** 2 > 1) return true; }
    return false;
  };
  const rt = () => Math.max(0.18, react + jitter * gauss());
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6, gx = drift * gauss() * unit, gy = drift * gauss() * unit; let gone = null, back = null;
    for (let t = 0; t < 2 * reach / v; t += 0.01) {
      const r = reach - v * t, s = seen(cx + r * Math.cos(a), cy + r * Math.sin(a), gx, gy);
      if (gone === null && !s) gone = t; else if (gone !== null && back === null && s) back = t;
    }
    if (gone === null || back === null) continue;
    pts.push({ a, r: reach - v * (gone + rt()), going: 1 }, { a: a + Math.PI, r: v * (back + rt()) - reach, going: -1 });
  }
  const measured = E.median([rt(), rt(), rt(), rt()]);
  return { o: E.outline(pts, { cx, cy, v, react: measured, probe }), n: pts.length };
}
for (const [label, react, jitter, drift] of [["perfect", 0.3, 0, 0], ["normal", 0.45, 0.08, 0.3], ["slow and restless", 0.7, 0.18, 0.6]]) {
  let refused = 0; const ew = [], eh = [], ed = [], er = []; let inR = 0, n = 0;
  for (let i = 0; i < 300; i++) {
    const eye = eyes[i % 12], d = 2600 * (0.7 + 0.6 * rnd()), { o } = observer(eye, d, react, jitter, drift);
    if (!(o.sd < 1.2 * E.UNIT * E.place(d) && o.wide > 3.5 && o.wide < 10 && o.high > 3.5 && o.high < 12)) refused++; ew.push(o.wide - eye[2]); eh.push(o.high - eye[3]); ed.push(o.d / d - 1);
    const g = E.range(o.d, 5, 0.01); n++; if (g.lo <= d / 5 && d / 5 <= g.hi) inR++;
  }
  const st = (v) => { const m = v.reduce((a, b) => a + b) / v.length; return `${m.toFixed(3)} sd ${Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length).toFixed(3)}`; };
  console.log(label, "| width error deg", st(ew), "| height error deg", st(eh), "| distance error", st(ed), "| sent back", refused, "of 300 | true distance inside the range", (100 * inR / n).toFixed(0) + "%");
}

{ // Somebody who just taps. How often would the page draw a hole anyway?
  let drawn = 0; for (let i = 0; i < 300; i++) { const d = 2600, x0 = E.place(d), unit = E.UNIT * x0, v = 2.9 * unit, pts = [];
    while (pts.length < 24) { const a = pts.length / 2 * Math.PI / 6, t1 = 0.3 + rnd() * 2.5, t2 = t1 + 0.4 + rnd() * 2; const p = 5.5 * unit - v * t1, q = v * t2 - 5.5 * unit; if (p + q > 1.2 * unit && p < 5.2 * unit && q < 6.4 * unit && p > -2.6 * unit) pts.push({ a, r: p, going: 1 }, { a: a + Math.PI, r: q, going: -1 }); }
    const o = E.outline(pts, { cx: x0, cy: x0 * E.SLOPE, v, react: 0.4, probe: 0.3 * unit }); if (o.sd < 1.2 * unit && o.wide > 3.5 && o.wide < 10 && o.high > 3.5 && o.high < 12) drawn++; }
  console.log("random taps that pass every single check: a hole is drawn in", drawn, "of 300 (before the two moments when the dot really goes, which stop most of them)");
}

// 3. What fits. Sizes in metres at distances in metres, against the average hole and the smallest measured.
for (const [n, w, h, d] of [["egg at arm's length", .045, .058, .65], ["face across a room", .155, .235, 3], ["person across a street", .5, 1.75, 20], ["747-400 half a mile away", 70.66, 19.41, 804.7]])
  console.log(n, "degrees", (2 * Math.atan(w / 2 / d) / R).toFixed(2), "x", (2 * Math.atan(h / 2 / d) / R).toFixed(2));
console.log("hole at a nautical mile, metres:", (2 * 1852 * Math.tan(E.WIDE / 2 * R)).toFixed(0), "smallest eye:", (2 * 1852 * Math.tan(5.39 / 2 * R)).toFixed(0));

// 4. The jumbo jet on the red poster: for each of the twelve eyes, the distance at which all of the drawing goes into the hole.
globalThis.window = globalThis; await import("../../public/the-hole/draw.js");
const hole = (w, h) => Array.from({ length: 96 }, (_, i) => [w / 2 * Math.cos(i / 48 * Math.PI), h / 2 * Math.sin(i / 48 * Math.PI)]);
console.log("jumbo jet, average hole:", Draw.jumbo(hole(E.WIDE, E.HIGH), true).where, "|", Draw.jumbo(hole(E.WIDE, E.HIGH), false).where);
console.log("jumbo jet, twelve eyes:", eyes.map((e) => Draw.jumbo(hole(e[2], e[3]), true).d.toFixed(0)).join(" "), "metres; it spans", (2 * Math.atan(35.33 / 804.7) / R).toFixed(2), "degrees at half a mile");
const all = Draw.jumbo(hole(6, 7), true).parts.map((p) => p[1]).join(" ").replace(/([a-zA-Z])/g, " ").trim().split(/\s+/).map(Number), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2);
console.log("jet drawing, metres: long", (Math.max(...xs) - Math.min(...xs)).toFixed(2), "| top of the tail above the parked ground", (9 - Math.min(...ys)).toFixed(2), "| lowest point (engine)", (9 - Math.max(...ys)).toFixed(2));
