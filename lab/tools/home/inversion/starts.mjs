// Looks for beautiful torn starts. The page opens with one of them, taken at random; each was also looked at by a person.
//   node lab/tools/quiet.local.mjs run --wait 9 node lab/tools/home/inversion/starts.mjs find <file.json> [climbs] [wide|tall] [first]
//   ... starts.mjs way <file.json | page> <wide|tall> <3,17,... | all>    plays the learning that follows and says what is seen on the way
//   node lab/tools/home/inversion/starts.mjs keep <file.json> wide 3,17,... tall 0,5,...        writes starts.js
import fs from "node:fs";
import { hush, look } from "../../../public/home/inversion/rows.js";
import { SCENES, UNIT, layout, waves } from "../../../public/home/inversion/scene.js";
import { miss, train } from "../../../public/home/inversion/school.js";

export const random = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647;
// Any air near the trained one, wildest at the feet. soft: neighbouring layers agree more, which makes fewer and larger slices.
export function torn(scene, rnd = Math.random, high = 1) {
  const n = scene.spare.length, soft = rnd() * .8, big = .7 + rnd() * .9, raw = Array.from({ length: n + 2 }, () => (rnd() - .5) * 2), out = new Float64Array(n);
  for (let j = 0; j < n; j++) out[j] = scene.spare[j] + (raw[j + 1] * (1 - soft * .5) + (raw[j] + raw[j + 2]) * soft * .5) * big * scene.amount * Math.min(1, (j + 1) / 5) * (j < 11 ? 1 : j < 25 ? scene.calm * high : scene.above);
  return out;
}
// What is seen of each line of the name in a window: slices from the top down, with their edges in the window (px) and on the letters (0 feet, 1 roof).
const no = new Float32Array(40); let data = new Float32Array(0);
export function slices(scene, la, air, settled = 0) {
  if (data.length !== (la.H + 2) * 4) data = new Float32Array((la.H + 2) * 4);
  const shore = look(air, scene, la, scene.eye, data), q = la.k * scene.tall / 1024; hush(data, scene, la, shore, no); const out = scene.lines.map(() => []);
  for (let i = 0; i < (Math.floor(shore) - 1) * 4; i++) {
    const y = i / 4 + .125, o = (i >> 2) * 4, f = (i & 3) / 4 + .125, a = data[o], b = data[o + 4]; 
    const top = (shore - y) / la.k > scene.roof - 7; if (Math.abs(b - a) * q >= (top && settled > .5 ? 2 : 5) || (data[o + 3] + data[o + 7]) / 2 > (top ? 9 + (2.5 - 9) * settled : 9)) continue;
    let gone = false; for (let j = 0; j < 40; j += 2) gone ||= y > no[j] && y < no[j + 1]; if (gone) continue;
    const z = (a + (b - a) * f) / 1024 * scene.tall;
    scene.lines.forEach(([, lo, hi], l) => { if (z <= lo || z >= hi) return; const v = (z - lo) / (hi - lo), L = out[l], s = L[L.length - 1]; if (s && y - s.y1 < .2) { s.y1 = y + .125; s.z.push(v); } else L.push({ y0: y - .125, y1: y + .125, z: [v] }); });
  }
  return { shore, lines: out };
}
const BAR = .165, LEVELS = [[0, BAR], [.5 - BAR * .44, .5 + BAR * .56], [1 - BAR, 1]];
// Judges one line. roof: visible share of the roof bars of T, E and Z. over: thinnest slice above them. scratch: length of all lines and cracks too thin for the eye.
export function judge(list, high, la) {
  if (!list.length) return null; const body = list.reduce((m, s) => s.y1 - s.y0 > m.y1 - m.y0 ? s : m), full = BAR * high * la.k, r = { count: list.length, body: (body.y1 - body.y0) / high / la.k };
  // the roof bar that belongs to the letters: the lowest one that stands upright
  const at = s => { let n = 0, up = 0; s.z.forEach((v, i) => { if (v > 1 - BAR) { n++; if (i && s.z[i - 1] > v) up++; } }); return { n: n / 4 / full, up }; };
  let host = list.indexOf(body); while (host > 0 && at(list[host]).n < .6 && list[host].y0 - list[host - 1].y1 < 12 * la.k) host--;
  r.roof = at(list[host]).n; r.over = list.slice(0, host).map(s => s.y1 - s.y0); r.fly = host ? list[host].y0 - list[0].y0 : 0;
  r.scratch = 0; const fine = Math.max(2.2, 3 * Math.min(1, la.k));
  list.forEach((s, i) => {
    if (s.y1 - s.y0 < 5) r.scratch++; if (i && s.y0 - list[i - 1].y1 < fine) r.scratch += .5;
    let n = 0, was = null; const cut = []; for (const v of s.z) { const c = LEVELS.some(([a, b]) => v > a && v < b); if (c === was) n++; else { if (was !== null) cut.push(n); was = c; n = 1; } } cut.push(n);
    for (const c of cut) if (c / 4 < fine) r.scratch++;
  });
  // Without its foot E reads as F and L as I: how much of the foot bar stands upright under its stem.
  r.foot = Math.max(...list.map(s => s.z.some(v => v > BAR + .06) ? s.z.reduce((n, v, i) => n + (i && v < BAR && v < s.z[i - 1] ? 1 : 0), 0) / 4 / full : 0));
  // the share of the largest slice that is upside down
  r.wrong = body.z.reduce((n, v, i) => n + (i && v > body.z[i - 1] ? 1 : 0), 0) / body.z.length;
  // how much the slanted sides wobble inside the largest slice
  let turn = 0, old = null; for (let i = 16; i < body.z.length; i += 8) { const g = body.z[i - 16] - body.z[i]; if (old !== null) turn += Math.abs(g - old); old = g; } r.wobble = turn / Math.max(.2, body.z[0] - body.z[body.z.length - 1]);
  return r;
}
// The rows between a third and nine tenths of the letters: how many are in their place, and how far the feet are off.
export function reading(scene, air) {
  const ray = {}, S = scene.D * UNIT, roof = scene.lines[0][2]; let good = 0, n = 0, wild = 0, low = 0;
  for (let q = 0; q < scene.rows.length && scene.rows[q] < roof + 20; q += 2) { const h = (scene.want[q] / S - scene.feet) / roof; if (h < 0 || h > 1) continue; air.trace(scene.eye, scene.slopes[q], scene.D, ray); const e = ray.hit ? 25 : Math.min(25, Math.abs(ray.z - scene.want[q]) / S); if (h > .33 && h < .9) { n++; if (e < 6) good++; } else if (h < .33) { low++; wild += e; } }
  return { good: good / n, wild: wild / low };
}
export const WINDOWS = { wide: [[1440, 900], [844, 390, 47, 47], [2560, 1440], [1280, 640]], tall: [[390, 844], [360, 640], [768, 1024], [430, 932]] };
const TIMES = [0, .3, .7, 1.2];
// How good an opening is: 0 and below has a fault, 3 is very good. floats: slices over the roofs that are wanted.
function worth(scene, w, windows, times, floats) {
  const air = scene.air(); let s = 0; const px = (v, k) => v / Math.min(1, k);
  for (const [W, H, a = 0, b = 0] of windows) for (const t of times) {
    const la = layout(W, H, a, b); air.fill(w, waves(scene, t)); const L = slices(scene, la, air), l = L.lines[0], j = judge(l, scene.lines[0][2], la); if (!j) return -20;
    let c = -4 * Math.max(0, .7 - j.roof) - 3 * Math.max(0, .7 - j.foot) - 2 * Math.max(0, j.roof - 1.2) - Math.max(0, j.wrong - .05) * 5 - j.scratch * .4 - Math.max(0, j.wobble - .25) * 1.5 - Math.max(0, .42 - j.body) * 4 - Math.abs(j.count - 4 - floats) * .15 - Math.max(0, j.fly / la.k - 60) * .012;
    for (const t of j.over) c -= Math.max(0, 9 - px(t, la.k)) * .15; c -= Math.max(0, j.over.length - 2); if (floats) c += 1.6 * Math.min(1, j.over.reduce((m, v) => m + v, 0) / la.k / 13 / floats) - .8 * Math.max(0, floats - j.over.length);
    for (let i = 1; i < l.length; i++) c -= Math.max(0, 5 - px(l[i].y0 - l[i - 1].y1, la.k)) * .06;
    if (scene.lines.length > 1) { const x = judge(L.lines[1], 220, la); if (!x) return -20; c -= Math.max(0, .95 - x.body) * 5 + Math.max(0, .9 - x.roof) * 3 + x.scratch * .4 + x.wobble + Math.max(0, x.count - 2); }
    s += c;
  }
  s /= windows.length * times.length; const r = reading(scene, air.fill(w)); return s + 2.5 * Math.min(.9, r.good) + Math.min(1, r.wild / 13);
}
// The hard conditions, in every window and at every moment before the first step of the learning can be seen.
export function faults(scene, w, name, times = TIMES) {
  const air = scene.air(), out = [];
  for (const [W, H, a = 0, b = 0] of WINDOWS[name]) for (const t of times) {
    const la = layout(W, H, a, b); air.fill(w, waves(scene, t)); const L = slices(scene, la, air), j = judge(L.lines[0], scene.lines[0][2], la), say = m => out.push(`${W}x${H} ${t}s ${m}`);
    if (!j) { say("no name"); continue; } if (j.roof < .6) say("roof " + j.roof.toFixed(2)); if (j.foot < .4) say("foot " + j.foot.toFixed(2)); for (const t of j.over) if (t < 6) say("slice " + t.toFixed(1));
    if (scene.lines.length > 1) { const x = judge(L.lines[1], 220, la); if (!x || x.roof < .6 || x.over.some(t => t < 6)) say("ALEX"); }
  }
  return out;
}
if (process.argv[2] === "find") {
  const [, , , file, tries = 60, only, first = 1] = process.argv, out = {}, t0 = Date.now();
  for (const [name, s] of Object.entries(SCENES)) {
    if (only && only !== name) continue; const all = [], air = s.air(), few = WINDOWS[name].slice(0, 2); let clean = 0;
    for (let seed = +first; seed < +first + +tries; seed++) {
      // Take the best of a few, then change a few temperatures at a time and keep what is better.
      const rnd = random(seed * 7919), floats = seed % 4 === 3 ? 2 : seed % 4 ? 1 : 0; let w = null, best = -99;
      for (let i = 0; i < 14; i++) { const c = torn(s, rnd, floats ? 1.8 : 1), v = worth(s, c, few.slice(0, 1), [.15], floats); if (v > best) { best = v; w = c; } }
      best = worth(s, w, few, [.15], floats);
      for (let i = 0; i < 130; i++) { const c = Float64Array.from(w), at = rnd() * c.length | 0, by = (rnd() - .5) * s.amount * (rnd() < .5 ? .3 : 1); c[at] += by; if (rnd() < .6 && at + 1 < c.length) c[at + 1] += by * rnd(); const v = worth(s, c, few, [.15], floats); if (v > best) { best = v; w = c; } }
      const bad = faults(s, w, name); if (!bad.length) clean++; else if (bad.length > 3) continue;
      all.push({ seed, floats, bad: bad.length, score: worth(s, w, WINDOWS[name], TIMES, floats), ...reading(s, air.fill(w)), w: [...w].map(v => Math.round(v * 1e3)) });
    }
    all.sort((a, b) => b.score - a.score);
    // the best ones that do not look alike
    const picked = [], print = w => slices(s, layout(...WINDOWS[name][0]), air.fill(w.w.map(v => v / 1e3), waves(s, .2))).lines[0].flatMap(l => [l.y0, l.y1]);
    for (const c of all) { c.print = print(c); if (!c.bad && picked.length < 60 && !picked.some(p => p.print.length === c.print.length && p.print.reduce((m, v, i) => m + Math.abs(v - c.print[i]), 0) / c.print.length < 4)) picked.push(c); }
    for (const c of picked) { const { kept } = train(s, c.w.map(v => v / 1e3)); c.miss = miss(s, s.air().fill(kept[kept.length - 1])); }
    out[name] = picked; console.log(name, "climbs", tries, "without fault", clean, "different", picked.length, "worst miss", Math.max(...picked.map(c => c.miss)).toFixed(2), "scores", picked.slice(0, 3).concat(picked.slice(-1)).map(c => c.score.toFixed(2)).join(" "), ((Date.now() - t0) / 1e3).toFixed(0) + " s");
  }
  fs.writeFileSync(file, JSON.stringify(out));
}
// The opening as main.js shows it, 60 pictures a second.
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function opening(scene, w) {
  const { kept, error } = train(scene, w), a = scene.air(), ray = {}, d = [0], now = []; let was = null;
  for (const k of kept) { a.fill(k); const z = []; for (let j = 0; j < scene.rows.length; j += 4) { a.trace(scene.eye, scene.slopes[j], scene.D, ray); z.push(ray.hit ? 0 : ray.z / scene.D / UNIT); } if (was) d.push(d[d.length - 1] + z.reduce((t, v, j) => t + Math.min(12, Math.abs(v - was[j])), 1)); was = z; }
  return { error, at(t) { const p = ease(.25, 3.15, t), goal = p * d[d.length - 1]; let i = 0; while (i < d.length - 2 && d[i + 1] < goal) i++; const f = Math.min(1, Math.max(0, (goal - d[i]) / (d[i + 1] - d[i]))); for (let j = 0; j < w.length; j++) now[j] = kept[i][j] + (kept[i + 1][j] - kept[i][j]) * f; return { w: now, settled: ease(.9, 1, p) }; } };
}
if (process.argv[2] === "way") {
  const [, , , file, name, which] = process.argv, s = SCENES[name], all = file === "page" ? (await import("../../../public/home/inversion/starts.js")).STARTS[name].map(w => ({ w })) : JSON.parse(fs.readFileSync(file, "utf8"))[name], air = s.air();
  for (const n of which === "all" ? all.keys() : which.split(",").map(Number)) {
    const w = Float64Array.from(all[n].w, v => v / 1e3), film = opening(s, w), says = [];
    for (const [W, H, l = 0, r = 0] of WINDOWS[name].slice(0, 2)) {
      const la = layout(W, H, l, r); let hair = 0, low = 0, foot = 0, lost = 0, jump = 0, alex = 0, old = null, when = 0;
      for (let f = 0; f <= 200; f += 2) {
        const t = f / 60, g = film.at(t); air.fill(g.w, waves(s, t)); const L = slices(s, la, air, g.settled), j = judge(L.lines[0], s.lines[0][2], la), ink = new Float32Array(H + 1);
        if (!j) { lost++; continue; } if (j.over.some(t => t < 5)) hair++; if (j.roof < .6) low++; if (j.foot < .4) foot++; if (L.lines[1] && judge(L.lines[1], 220, la).over.some(t => t < 5)) alex++;
        // the largest piece of the picture that comes or goes between two pictures
        for (const l of L.lines) for (const c of l) for (let y = Math.floor(c.y0); y <= c.y1; y++) ink[y] += Math.min(c.y1, y + 1) - Math.max(c.y0, y);
        if (old) { let run = 0; for (let y = 0; y < H; y++) { run = Math.abs(ink[y] - old[y]) > .5 ? run + 1 : 0; if (run > jump) { jump = run; when = t; } } } old = ink;
      }
      says.push(`${W}: thin ${hair} roof low ${low} foot low ${foot} ALEX thin ${alex} of 101, jump ${jump} px at ${when.toFixed(1)}s`);
    }
    console.log(n, "miss", film.error.toFixed(2), "faults at the start", faults(s, w, name).join(", ") || "none", "|", says.join(" | "));
  }
}
if (process.argv[2] === "keep") {
  const [, , , file, ...rest] = process.argv, all = JSON.parse(fs.readFileSync(file, "utf8")), out = {}; for (let i = 0; i < rest.length; i += 2) out[rest[i]] = rest[i + 1].split(",").map(n => all[rest[i]][n].w);
  fs.writeFileSync(new URL("../../../public/home/inversion/starts.js", import.meta.url), "// Torn airs that open well: temperatures in thousandths of a kelvin. Found and chosen with lab/tools/home/inversion/starts.mjs.\nexport const STARTS = {\n" + Object.entries(out).map(([k, v]) => `  ${k}: [\n${v.map(w => "    " + JSON.stringify(w)).join(",\n")},\n  ],\n`).join("") + "};\n");
  console.log(Object.entries(out).map(([k, v]) => k + " " + v.length).join(", "));
}
