// node lab/tools/one-room-universe/test-space.mjs
// Checks the claim: a closed, flat, non-orientable space, and walks that behave.
import * as S from "../../public/one-room-universe/space.js";
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log("FAIL", m); } else console.log("ok  ", m); };
const same = (g, h) => g.s === h.s && g.t.every((v, i) => Math.abs(v - h.t[i]) < 1e-9);
const { A, B, C, ONE, mul, inv, act } = S;

ok(same(mul(A, inv(A)), ONE) && same(mul(B, inv(B)), ONE) && same(mul(C, inv(C)), ONE), "inverses");
ok(same(mul(mul(A, B), inv(A)), inv(B)), "a b a^-1 = b^-1 (the Klein bottle relation)");
ok(same(mul(A, C), mul(C, A)) && same(mul(B, C), mul(C, B)), "c commutes with everything (times a circle)");
ok(A.s === -1 && mul(A, A).s === 1 && same(mul(A, A), { s: 1, t: [2 * S.LX, 0, 0] }), "side door twice is a plain translation");

// Acts freely: the shortest move of any point by any non trivial element.
let min = 1e9;
for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) {
  if (!i && !j && !k) continue;
  let g = ONE;
  const pow = (x, n) => { let r = ONE; for (let q = 0; q < Math.abs(n); q++) r = mul(r, n > 0 ? x : inv(x)); return r; };
  g = mul(mul(pow(A, i), pow(B, j)), pow(C, k));
  for (let n = 0; n < 60; n++) {
    const p = [Math.random() * 4 - 2, Math.random() * 3, Math.random() * 4.6 - 2.3], q = act(g, p);
    min = Math.min(min, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
  }
}
ok(min >= 3 - 1e-9, `no element has a fixed point, nearest repeat of you is ${min.toFixed(2)} m away (straight up)`);

// Random walks: carrying a walker back in step by step equals one group element,
// and its handedness is the parity of side door crossings.
let worst = 0, wrong = 0, N = 2000;
for (let w = 0; w < N; w++) {
  const o = { p: [Math.random() * 4 - 2, Math.random() * 3, Math.random() * 4 - 2], s: 1 };
  const cover = o.p.slice(); let G = ONE, side = 0;
  for (let k = 0; k < 400; k++) {
    const d = [(Math.random() - .5) * .9, (Math.random() - .5) * .9, (Math.random() - .5) * .9];
    for (let i = 0; i < 3; i++) cover[i] += d[i];
    // the walker's step, turned into room coordinates by his handedness
    o.p[0] += d[0]; o.p[1] += d[1]; o.p[2] += o.s * d[2];
    const s0 = o.s, before = o.p.slice(); S.wrap(o);
    if (o.s !== s0) side++;
    // the element that took the room to the walker's present room
    const lx = Math.round((before[0] - o.p[0]) / S.LX), ly = Math.round((before[1] - o.p[1]) / S.LY);
    let g = ONE;
    if (lx) g = mul(g, lx > 0 ? A : inv(A));
    if (ly) g = mul(g, ly > 0 ? C : inv(C));
    const zz = (before[2] - (g.s * o.p[2])) / S.LZ, lz = Math.round(zz);
    if (lz) g = mul({ s: 1, t: [0, 0, lz * S.LZ] }, g);
    G = mul(G, g);
  }
  const back = act(G, o.p);
  worst = Math.max(worst, ...back.map((v, i) => Math.abs(v - cover[i])));
  if (o.s !== (side % 2 ? -1 : 1) || G.s !== o.s) wrong++;
}
ok(worst < 1e-6, `${N} random walks of 400 steps: largest difference to the unfolded walk ${worst.toExponential(1)} m`);
ok(wrong === 0, "handedness after every walk is the parity of side door crossings");
process.exit(bad ? 1 : 0);
