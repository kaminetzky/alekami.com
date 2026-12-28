// node name-test.mjs   does the name ever leave the window? The page's own flight and frame, in every window, with twenty-one ways to fly, and a phone that is turned
const D = new URL("../../../public/home/undercast/", import.meta.url);
const { createFlight } = await import(new URL("flight.js", D)), { layout, createFrame } = await import(new URL("stage.js", D));
const SIZES = [[1440, 900], [2560, 1440], [1280, 640], [768, 1024], [844, 390], [360, 640], [390, 844], [430, 932]];
let bad = 0;
for (const [W, H] of SIZES) {
  const L = layout(W, H), all = []; let worst = 1e9, far = 1, jump = 0, foot = 1e9, what = "";
  const plans = [["calm", null]]; for (const x of [.3, .6, 1, -.3, -.6, -1]) for (const y of [0, .7, -.7]) plans.push([`pull ${x} ${y}`, (F, t) => { if (t === 2) { F.grab(); F.move(x, y); } if (t === 6) F.release(); }]);
  plans.push(["left right left", (F, t) => { if (t === 2) F.grab(); if (t > 2 && t < 9) F.move(Math.sin((t - 2) * 2.4), 0); if (t === 9) F.release(); }]);
  plans.push(["around", (F, t) => { if (t === 2) F.grab(); if (t > 2 && t < 12) F.move(Math.sin((t - 2) * 1.7), Math.cos((t - 2) * 1.3)); if (t === 12) F.release(); }]);
  for (const [name, act] of plans) {
    const F = createFlight(L.course, 175), R = createFrame(F); let p = null;
    for (let i = 0; i <= 25 * 60; i++) {
      const t = i / 60; act?.(F, t); F.step(1 / 60); R.update(F, L, 1 / 60);
      const c = R.corners(0).map(([x, y]) => [W / 2 + x, H * (1 - L.hor) - y]), m = Math.min(...c.map(([x, y]) => Math.min(x, W - x, y)));
      if (m < worst) { worst = m; what = name + " at " + t.toFixed(1); } far = Math.max(far, R.far); foot = Math.min(foot, ...c.map(q => H - q[1]));
      const mid = [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2]; if (p && t > 1) jump = Math.max(jump, Math.hypot(mid[0] - p[0], mid[1] - p[1]) * 60 / W); p = mid;
    }
  }
  if (worst < 0) bad++;
  console.log(worst < 0 ? "BAD " : "ok  ", `${W}x${H}`.padEnd(10), "nearest to an edge", worst.toFixed(1), "px (" + what + ")", "farthest", far.toFixed(2), "lowest", foot.toFixed(0), "px over the foot, fastest", (jump * 100).toFixed(0), "% of the width a second");
}
// a phone that is turned
{ const A = layout(844, 390), B = layout(390, 844), F = createFlight(A.course, 175), R = createFrame(F); for (let i = 0; i < 600; i++) { F.step(1 / 60); R.update(F, A, 1 / 60); } R.turn(F.turn(B.course)); let m = 1e9; for (let i = 0; i < 1800; i++) { F.step(1 / 60); R.update(F, B, 1 / 60); m = Math.min(m, ...R.corners(0).map(([x]) => Math.min(195 + x, 195 - x))); } console.log("turned upright: nearest", m.toFixed(1), "px, course", (F.psi * 57.29578).toFixed(1)); }
process.exit(bad ? 1 : 0);
