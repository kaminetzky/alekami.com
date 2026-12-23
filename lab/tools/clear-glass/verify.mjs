// node lab/tools/clear-glass/verify.mjs
// Grinds the glass for the pears and for random scribbles, then sends an independent shower of sun rays through it and
// compares what lands on the table with what was wanted. Also checks the optics against plain textbook cases.
import * as O from "../../public/clear-glass/optics.js";
import { Grinder, blur } from "../../public/clear-glass/solver.js";
import { crisp, pears } from "../../public/clear-glass/picture.js";
import { PEN, soften, pack, unpack } from "../../public/clear-glass/ink.js";
import { forward, compare } from "./forward.mjs";

const n = 256; let bad = 0; const ok = (name, v, pass) => { if (!pass) bad++; console.log(pass ? "ok  " : "FAIL", name, v); };
// Glass: nd and Abbe number of window glass.
const nd = O.cauchy(.5876), V = (nd - 1) / (O.cauchy(.4861) - O.cauchy(.6563)); ok("nd, Abbe", nd.toFixed(4) + " " + V.toFixed(1), Math.abs(nd - 1.523) < .0005 && Math.abs(V - 58.5) < .6);
// Snell: a tilted top face over a flat bottom, against a vector solution written the other way round (tangential parts).
{ const l = O.LAYOUTS.wide, p = O.lockPose(l), f = O.frame(p.tx, p.ty), d = O.sunDir(l), g = O.IOR[1], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], m = Math.hypot(.1, .05, 1), N = [-.1 / m, -.05 / m, 1 / m], D = [dot(d, f.u), dot(d, f.v), dot(d, f.n)];
  const bend = (v, N, r) => { const c = dot(v, N), t = v.map((x, i) => (x - c * N[i]) * r), q = Math.hypot(...t); return t.map((x, i) => x - N[i] * Math.sqrt(1 - q * q)); };
  const o = [0, 0, 0, 0], b = [0, 0, 0]; O.makeTracer(l)(1, 2, .1, .1, .05, o); const v = bend(D, N, 1 / g); let t = 3; for (let i = 0; i < 40; i++) { O.under(1 + v[0] * t, 2 + v[1] * t, b); t = (2 * O.H + .1 - b[0]) / -v[2]; }
  const q = [1 + v[0] * t, 2 + v[1] * t, -O.H + b[0]], k = Math.hypot(b[1], b[2], 1), w = bend(v, [-b[1] / k, -b[2] / k, 1 / k], g), W = i => f.u[i] * w[0] + f.v[i] * w[1] + f.n[i] * w[2], Q = i => f.u[i] * q[0] + f.v[i] * q[1] + f.n[i] * q[2] + (i === 2 ? p.z : 0), s = -Q(2) / W(2), e = Math.hypot(Q(0) + W(0) * s - o[0], Q(1) + W(1) * s - o[1]);
  ok("landing point against a second derivation, cm", e.toExponential(1), e < 2e-3); ok("blur of the sun at the picture, mm", (o[3] * O.SUN * 10).toFixed(2), o[3] * O.SUN * 10 < 2.8); }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function scribble() { const c = new Float64Array(n * n), R = PEN * n / 2, k = 2 + (rnd() * 3 | 0); for (let s = 0; s < k; s++) { let x = .2 + .6 * rnd(), y = .2 + .6 * rnd(), a = rnd() * 6.28, w = 0; for (let i = 0; i < 160; i++) { w = w * .93 + (rnd() - .5) * .09; a += w; if (x < .12 || x > .88 || y < .12 || y > .88) a = Math.atan2(.5 - y, .5 - x); x += Math.cos(a) * .006; y += Math.sin(a) * .006; const X = x * n, Y = y * n; for (let q = Math.floor(Y - R); q <= Y + R; q++) for (let p = Math.floor(X - R); p <= X + R; p++) if (p >= 0 && q >= 0 && p < n && q < n) c[q * n + p] = Math.max(c[q * n + p], Math.min(1, R - Math.hypot(p + .5 - X, q + .5 - Y) + .5)); } } return soften(c, n); }
for (const name of ["wide", "tall"]) {
  const l = O.LAYOUTS[name], g = new Grinder(l, n), jobs = [["pears", pears(n)], ...(process.argv[2] === "quick" ? [] : [1, 2, 3].map(i => ["scribble " + i, scribble()]))];
  for (const [what, nu] of jobs) { const t = performance.now(); for (const _ of g.grind(crisp(n, nu, blur))); const ms = performance.now() - t, F = forward(l, g.h, n, { rays: 640 }), c = compare(F.img, F.bins, nu, n); ok(`${name}, ${what}: correlation, on the picture, let through, ms`, [c.corr.toFixed(4), F.inside.toFixed(4), F.through.toFixed(4), ms | 0].join("  "), c.corr > .955 && F.inside > .98);
    if (what === "pears") { const p = O.lockPose(l), G = forward(l, g.h, n, { rays: 400, pose: { ...p, tx: p.tx + 10 * Math.PI / 180 } }); console.log("     same glass leaned 10 degrees off: correlation", compare(G.img, G.bins, nu, n).corr.toFixed(3)); } }
}
// Links
{ const v = { strokes: [[.1, .2, .5, .9, .7, .1], [.3, .3]] }, r = unpack("#" + pack(v)); ok("link round trip", "", r.strokes.length === 2 && r.strokes.flat().every((x, i) => Math.abs(x - v.strokes.flat()[i]) < .002) && unpack("#" + pack({ word: "Hé 5%" })).word === "Hé 5%");
  ok("bad links refused", "", ["", "#", "#w=", "#w=%", "#w=%00%01", "#d=ab", "#d=abc..abc", "#d=<b>", "#x=1", "#d=" + "a".repeat(5000)].every(h => unpack(h) === null)); }
console.log(bad ? bad + " failed" : "all good"); process.exit(bad ? 1 : 0);
