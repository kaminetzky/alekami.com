// node clear.mjs [picture.png]: what the drone hides on its lap. The links lie above it in the page, so it may never go near them, not even with a
// rotor. And how long how many letters of the name are more than half covered. With a picture: where it was, every quarter of a second.
//   ONLY=1440x900 node clear.mjs out.png    CHECK=1 stops with an error if a link is touched
import { svg, save } from "./still.mjs"; import fs from "node:fs"; import vm from "node:vm"; import { execFileSync } from "node:child_process";
globalThis.SPARE = null; vm.runInThisContext(fs.readFileSync(new URL("../../../public/home/x-frame/spare.js", import.meta.url), "utf8"));
const brains = [["spare", Float64Array.from(SPARE)]]; if (process.env.ALL) for (const seed of [314, 128, 17, 320, 313]) { const s = new School(seed); for (let i = 0; i < 900; i++) s.step(900); brains.push([seed, s.w]); }
const sizes = (process.env.ONLY || "1440x900,1440x789,1512x860,1512x982,1728x1000,1728x1117,1920x970,2560x1440,1366x650,1280x640,1180x820,1024x768,844x390x59,667x375,1000x990,768x1024,820x1180,390x844,360x640").split(",").map(s => s.split("x").map(Number)), files = []; let bad = 0;
for (const [W, H, n = 0] of sizes) for (const [name, w] of brains) for (const pace of process.env.ALL ? [1, .75] : [1]) {
  const e = { t: 0, r: n, b: n ? 21 : 0, l: n }, v = LIGHT.layout(W, H, e), p = new PILOT.Pilot(314), s = p.d.s; p.finish(w); p.route(v.lap); p.breath = v.breath; p.hop = 3;
  while (p.mode !== "lap") p.step(); p.pace = pace;
  const X = LETTERS.X, inArm = (a, b) => X.some(q => { for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length; if ((q[j] - q[i]) * (b - q[i + 1]) - (q[j + 1] - q[i + 1]) * (a - q[i]) < 0) return false; } return true; });
  // Points on every letter of the name, a grid of them.
  const wide = Math.max(.66, Math.min(1, 1.1 - (H / W - .55) * .42)), dots = []; { let i = 0; for (const part of v.solid) { const xs = part.filter((_, i) => i % 2 === 0), ys = part.filter((_, i) => i % 2); dots.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }); } }
  const boxes = []; for (const d of dots.sort((a, b) => (a.y0 > v.home[1] + v.U * .55) - (b.y0 > v.home[1] + v.U * .55) || a.x0 - b.x0)) { const l = boxes.at(-1), row = d.y0 > v.home[1] + v.U * .55; if (l && l.row === row && d.x0 < l.x1 - .5) { l.x1 = Math.max(l.x1, d.x1); l.y0 = Math.min(l.y0, d.y0); l.y1 = Math.max(l.y1, d.y1); } else boxes.push({ ...d, row }); }
  let t = 0, arms = 0, rotors = 0, near = 1e9, lost = 0, most = 0, lit = 0, deep = -1e9, lean = 0, top = 0, slow = 9; const poses = []; let shot = 0;
  while (p.mode === "lap") { p.step(); t += .02; const R = p.d.R, cx = v.home[0] + s[0] * v.S, cy = v.home[1] - s[1] * v.S, k = 1.6 / (1.6 + .12 - s[2]) * v.S, at = (a, b) => [cx + (R[0] * a + R[1] * b) * k, cy - (R[3] * a + R[4] * b) * k];
    const gap = (x, y) => Math.min(...v.links.map(q => Math.max(q.x - x, x - q.x - q.w, q.y - y, y - q.y - q.h))); let a = 1e9, b = 1e9;
    for (const q of X) for (let i = 0; i < q.length; i += 2) for (let j = 0; j < 12; j++) { const n = (i + 2) % q.length, f = j / 12; a = Math.min(a, gap(...at((q[i] + (q[n] - q[i]) * f - .5) * .3, (.5 - q[i + 1] - (q[n + 1] - q[i + 1]) * f) * .3))); }
    for (const [mx, my] of [[.11, .11], [-.11, .11], [-.11, -.11], [.11, -.11]]) for (let i = 0; i < 36; i++) b = Math.min(b, gap(...at(mx + .075 * Math.cos(i / 18 * Math.PI), my + .075 * Math.sin(i / 18 * Math.PI))));
    if (cy > v.block[3] + .08 * v.U) lit += .02; deep = Math.max(deep, cy - v.block[3]);
    if (a < 0) arms += .02; if (b < 0) rotors += .02; near = Math.min(near, a, b);
    let hidden = 0; for (const q of boxes) { let n = 0, m = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const x = q.x0 + (q.x1 - q.x0) * (i + .5) / 7 - cx, y = cy - q.y0 - (q.y1 - q.y0) * (j + .5) / 7, a = (R[0] * x + R[3] * y) / k / .3 + .5, b = .5 - (R[1] * x + R[4] * y) / k / .3; n++; if (inArm(a, b)) m++; } if (m > n * .5) hidden++; }
    if (hidden) lost += .02; most = Math.max(most, hidden); lean = Math.max(lean, Math.acos(Math.min(1, R[8])) * 57.3); const V = Math.hypot(s[3], s[4]); top = Math.max(top, V); if (t > .8 && t < 4.5) slow = Math.min(slow, V);
    if (t >= shot) { shot += .25; poses.push([at(-.15, .15), at(.15, -.15), at(.15, .15), at(-.15, -.15), [cx, cy]]); } }
  if (rotors) bad++;
  const lap = t; while (p.mode !== "hover" && t < 30) { p.step(); t += .02; }
  console.log(`${(W + "x" + H).padEnd(9)} ${name} ${pace} | lap ${lap.toFixed(1)} s, home ${t.toFixed(1)} s, speed ${slow.toFixed(2)}..${top.toFixed(2)} m/s, lean ${lean.toFixed(0)} | under the links: arms ${arms.toFixed(2)} s, rotors ${rotors.toFixed(2)} s, nearest ${near.toFixed(0)} px | letters more than half hidden for ${lost.toFixed(2)} s, ${most} at most | lamp clearly below the name for ${lit.toFixed(2)} s, ${deep | 0} px at most`);
  if (process.argv[2] && name === "spare" && pace === 1) { const still = svg(W, H, { x: 0, y: 0, z: .1113, R: Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1), speed: [0, 0, 0, 0], spin: [0, 0, 0, 0] }, 1, e), f = `${process.argv[2]}.${W}x${H}.png`;
    save(f, still.replace("</svg>", poses.map(q => `<path d="M${q[0]}L${q[1]}M${q[2]}L${q[3]}" stroke="#7ff" stroke-width="2" fill="none"/><circle cx="${q[4][0]}" cy="${q[4][1]}" r="${.633 * v.U}" fill="none" stroke="#7ff" stroke-opacity=".35"/>`).join("") + "</svg>")); files.push("-label", W + "x" + H, f); }
}
if (files.length) { execFileSync("magick", ["montage", ...files, "-geometry", "800x+6+6", "-tile", "2x", process.argv[2]]); files.filter(f => f.endsWith(".png")).forEach(f => fs.unlinkSync(f)); }
if (process.env.CHECK && bad) { console.log("PROBLEM: a rotor or an arm slides under a link in", bad); process.exit(1); }
