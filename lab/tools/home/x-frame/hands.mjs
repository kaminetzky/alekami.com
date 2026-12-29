// node hands.mjs [throws]: rough hands. Grabs, drags and throws at random, then checks that the drone is back in the word, for each seed of the page.
import fs from "node:fs"; import vm from "node:vm";
globalThis.SPARE = null; const D = new URL("../../../public/home/x-frame/", import.meta.url); for (const f of ["fly.js", "learn.js", "letters.js", "light.js", "pilot.js", "spare.js"]) vm.runInThisContext(fs.readFileSync(new URL(f, D), "utf8"));
const n = +process.argv[2] || 100, views = [[1440, 900], [390, 844], [844, 390]].map(q => LIGHT.layout(...q, { t: 0, r: 0, b: 0, l: 0 }));
for (const seed of [0, 314, 128, 17, 320, 313]) {
  let w; if (seed) { const s = new School(seed); for (let i = 0; i < 900; i++) s.step(900); w = s.w; } else w = Float64Array.from(SPARE);
  const p = new PILOT.Pilot(1), r = FLY.random(9), s = p.d.s; let resets = 0, longest = 0, lost = 0, lean = 0, far = 0, crooked = 0; const old = p.go.bind(p); p.go = m => { if (m === 'over') resets++; old(m); };
  p.finish(w); p.route(views[0].lap); let t0 = 0; while (p.mode !== "hover" && t0 < 30) { p.step(); t0 += .02; }
  for (let k = 0; k < n; k++) {
    const v = views[k % 3], X = () => (r() * v.W - v.home[0]) / v.S, Y = () => (v.home[1] - r() * v.H) / v.S; p.route(v.lap);
    let x = k % 2 ? s[0] + (r() - .5) * .2 : X(), y = k % 2 ? s[1] + (r() - .5) * .2 : Y(); const kind = r();
    for (let leg = 0; leg < 3; leg++) { const a = X(), b = Y(), T = .1 + r() * (kind < .5 ? .15 : 1.5), m = Math.ceil(T / .02), x0 = x, y0 = y; for (let i = 1; i <= m; i++) { x = x0 + (a - x0) * i / m; y = y0 + (b - y0) * i / m; p.touch(x, y); p.step(); lean = Math.max(lean, Math.acos(Math.min(1, p.d.R[8])) * 57.3); } }
    p.release(); let t = 0; while (p.mode !== "hover" && t < 15) { p.step(); t += .02; lean = Math.max(lean, Math.acos(Math.min(1, p.d.R[8])) * 57.3); far = Math.max(far, Math.hypot(s[0], s[1])); } longest = Math.max(longest, t); { const q = p.yaw / (Math.PI / 2); crooked = Math.max(crooked, Math.abs(q - Math.round(q)) * 90); } if (t >= 15) lost++;
  }
  let sway = 0, zlo = 9, zhi = 0, tilt = 0; for (let i = 0; i < 2500; i++) { p.step(); if (p.mode === "hover" && p.t > 3) { sway = Math.max(sway, Math.hypot(s[0], s[1])); zlo = Math.min(zlo, s[2]); zhi = Math.max(zhi, s[2]); tilt = Math.max(tilt, Math.acos(Math.min(1, p.d.R[8])) * 57.3); } }
  let err = 0; for (const v of views) { p.route(v.lap); p.fly(1); while (p.mode === "lap") { p.step(); err = Math.max(err, Math.hypot(s[0] - p.to.x, s[1] - p.to.y)); } while (p.mode !== "hover") p.step(); }
  console.log(`${seed || "spare"}: first home ${t0.toFixed(1)} s | ${n} throws: ${lost} lost, ${resets} rolled over, at most ${crooked.toFixed(1)} deg crooked at home, back in ${longest.toFixed(1)} s at most, lean ${lean.toFixed(0)}, ${far.toFixed(1)} m off | hover sway ${(sway * 1000).toFixed(1)} mm, height ${zlo.toFixed(4)}..${zhi.toFixed(4)}, lean ${tilt.toFixed(1)} | lap error ${(err * 1000).toFixed(0)} mm`);
}
