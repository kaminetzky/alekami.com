/* The cat as a mechanical object.
 *
 * Frames. x points to the nose, y to the back (dorsal), z to the cat's right.
 * M is the frame at the waist. The front half hangs on it by +half the spine
 * angle, the rear half by -half. Seven joints:
 *   0 yaw   sideways bend     (sine of a quarter of the full bend angle)
 *   1 pitch fold              (same unit, negative curls the belly in)
 *   2 twist rear to front, radians, full angle
 *   3 front legs 0 folded, 1 stretched
 *   4 rear legs  0 folded, 1 stretched
 *   5 tail sideways, 6 tail up/down (sine of half the angle from straight back)
 *
 * In free fall the angular momentum stays what it was when the hand let go:
 * zero. So the waist frame turns by w = -I(s)^-1 h(s, ds): the shape change
 * alone decides the turn.
 *
 * The step is traced once into a list of scalar operations, and from that list
 * both a straight-line forward function and its exact reverse-mode adjoint are
 * generated.
 *
 * A classic script on purpose: page, worker and Node tests all load it.
 */
(function (root) {
  'use strict';

  const NJ = 7, NS = 3 + NJ + NJ; // state: down(3), joints(7), muscle targets(7)
  const STRIDE = NS + 6; // plus the turn(3), how far off front and rear are, effort
  const TAU_Y = 0.018, TAU_S = 0.026; // seconds, muscle lag then joint lag

  function makeCat(opt) {
    opt = opt || {};
    const fat = !!opt.fat, tied = !!opt.tied;
    const c = {
      opt: { fat, tied, moon: !!opt.moon },
      g: opt.moon ? 1.62 : 9.81,
      // front lump: chest and head, in the front frame
      chest: { m: fat ? 1.4 : 1.2, x: 0.095, y: fat ? -0.004 : 0, r: fat ? 0.062 : 0.06, L: 0.17 },
      head: { m: 0.36, x: 0.225, y: 0.05, r: 0.055 },
      rump: { m: fat ? 1.6 : 1.25, x: -0.09, y: fat ? -0.008 : 0, r: fat ? 0.065 : 0.062, L: 0.17 },
      fleg: { m: 0.13, x: 0.13, z: fat ? 0.046 : 0.042, top: fat ? 0.042 : 0.03, len: 0.2, fold: 0.055 },
      rleg: { m: 0.22, x: -0.14, z: fat ? 0.05 : 0.046, top: fat ? 0.038 : 0.025, len: 0.215, fold: 0.065 },
      tail: { m: 0.065, x: -0.18, y: 0.025, len: 0.27 },
      lo: [-0.33, -0.42, -1.6, 0, 0, -0.64, -0.64],
      hi: [0.33, 0.2, 1.6, 1, 1, 0.64, 0.64],
      // fastest joint speeds, units per second
      v: [4.0, 4.2, 18, 11, 11, 9, 9],
      rest: [0, -0.06, 0, 0.62, 0.62, 0, 0.1],
    };
    if (fat) { c.lo[1] = -0.46; c.v[0] = 5; c.v[1] = 5.2; c.v[2] = 21; } // more to carry, and the back muscles for it
    if (tied) { c.lo[3] = c.hi[3] = 0.42; c.lo[4] = c.hi[4] = 0.42; c.rest[3] = c.rest[4] = 0.42; }
    return c;
  }

  // ---- a very small tracing compiler -------------------------------------
  const MIRROR = [0, 2, 5]; // sideways bend, twist, sideways tail
  const PRIM = {
    // sin(sqrt x)/sqrt x and (1-cos sqrt x)/x with their slopes, smooth at 0
    sa(x) { return x < 1e-3 ? 1 - x / 6 + x * x / 120 : Math.sin(Math.sqrt(x)) / Math.sqrt(x); },
    sb(x) { return x < 1e-3 ? 0.5 - x / 24 + x * x / 720 : (1 - Math.cos(Math.sqrt(x))) / x; },
    dsa(x) { if (x < 1e-3) return -1 / 6 + x / 60; const r = Math.sqrt(x); return (Math.cos(r) - Math.sin(r) / r) / (2 * x); },
    dsb(x) { if (x < 1e-3) return -1 / 24 + x / 360; const r = Math.sqrt(x); return (Math.sin(r) / (2 * r) - (1 - Math.cos(r)) / x) / x; },
  };

  function Tracer() {
    const ops = []; // [op, a, b] ; values are ids or {k:number}
    const isK = (v) => typeof v === 'number';
    const N = (op, a, b) => { ops.push([op, a, b]); return { id: ops.length - 1 }; };
    const t = {
      ops,
      input: (name) => N('in', name),
      add: (a, b) => isK(a) && isK(b) ? a + b : a === 0 ? b : b === 0 ? a : N('+', a, b),
      sub: (a, b) => isK(a) && isK(b) ? a - b : b === 0 ? a : N('-', a, b),
      mul: (a, b) => isK(a) && isK(b) ? a * b : a === 0 || b === 0 ? 0 : a === 1 ? b : b === 1 ? a : N('*', a, b),
      div: (a, b) => isK(a) && isK(b) ? a / b : a === 0 ? 0 : N('/', a, b),
      fn: (name, a) => isK(a) ? (name in PRIM ? PRIM[name](a) : Math[name](a)) : N('f', name, a),
    };
    return t;
  }

  function generate(t, inputs, outputs) {
    const { ops } = t;
    const ref = (v) => typeof v === 'number' ? '(' + v + ')' : 'v' + v.id;
    const F = [];
    ops.forEach((o, i) => {
      const [op, a, b] = o;
      if (op === 'in') F.push(`const v${i}=${a};`);
      else if (op === 'f') {
        const call = a in PRIM ? 'P.' + a : 'Math.' + a;
        F.push(`const v${i}=${call}(${ref(b)});`);
      } else F.push(`const v${i}=${ref(a)}${op}${ref(b)};`);
    });
    const fwd = new Function('P', `return function(S,o,U,u,O,p,C){${F.join('')}${outputs.map((v, i) => `O[p+${i}]=${ref(v)};`).join('')}}`)(PRIM);
    // which nodes matter to the outputs, and which depend on a real input
    const live = new Uint8Array(ops.length), dep = new Uint8Array(ops.length);
    ops.forEach((o, i) => {
      if (o[0] === 'in') dep[i] = /^C/.test(o[1]) ? 0 : 1;
      else for (const v of o.slice(1)) if (v && v.id !== undefined && dep[v.id]) dep[i] = 1;
    });
    outputs.forEach((v) => { if (v.id !== undefined) live[v.id] = 1; });
    for (let i = ops.length - 1; i >= 0; i--) if (live[i]) for (const v of ops[i].slice(1)) if (v && v.id !== undefined) live[v.id] = 1;
    const R = [];
    const act = (v) => v && v.id !== undefined && dep[v.id] && live[v.id];
    const seeds = {};
    outputs.forEach((v, i) => { if (act(v)) (seeds[v.id] = seeds[v.id] || []).push(`G[g+${i}]`); });
    const decl = [];
    ops.forEach((o, i) => { if (dep[i] && live[i]) decl.push(`a${i}=${seeds[i] ? seeds[i].join('+') : '0'}`); });
    for (let i = ops.length - 1; i >= 0; i--) {
      if (!dep[i] || !live[i]) continue;
      const [op, a, b] = ops[i];
      if (op === 'in') { R.push(`${a.replace(/^S\[o/, 'SA[o').replace(/^U\[u/, 'UA[u')}+=a${i};`); continue; }
      if (op === '+') { if (act(a)) R.push(`a${a.id}+=a${i};`); if (act(b)) R.push(`a${b.id}+=a${i};`); }
      else if (op === '-') { if (act(a)) R.push(`a${a.id}+=a${i};`); if (act(b)) R.push(`a${b.id}-=a${i};`); }
      else if (op === '*') { if (act(a)) R.push(`a${a.id}+=a${i}*${ref(b)};`); if (act(b)) R.push(`a${b.id}+=a${i}*${ref(a)};`); }
      else if (op === '/') { if (act(a)) R.push(`a${a.id}+=a${i}/${ref(b)};`); if (act(b)) R.push(`a${b.id}-=a${i}*v${i}/${ref(b)};`); }
      else if (op === 'f') {
        const x = ref(b), d = { sin: `Math.cos(${x})`, cos: `-Math.sin(${x})`, sqrt: `0.5/v${i}`, tanh: `(1-v${i}*v${i})`, sa: `P.dsa(${x})`, sb: `P.dsb(${x})` }[a];
        R.push(`a${b.id}+=a${i}*(${d});`);
      }
    }
    // adjoint offsets match the arrays they shadow: same o and u
    const adj = new Function('P', `return function(S,o,U,u,C,G,g,SA,UA){${F.join('')}let ${decl.join(',')};${R.join('')}}`)(PRIM);
    return { fwd, adj, size: ops.length };
  }

  // Build the falling step for one cat. C = [ay, as, dt].
  function compile(cat) {
    const t = Tracer();
    const { add, sub, mul, div, fn } = t;
    const v3 = {
      add: (a, b) => [add(a[0], b[0]), add(a[1], b[1]), add(a[2], b[2])],
      sub: (a, b) => [sub(a[0], b[0]), sub(a[1], b[1]), sub(a[2], b[2])],
      sc: (a, k) => [mul(a[0], k), mul(a[1], k), mul(a[2], k)],
      cross: (a, b) => [sub(mul(a[1], b[2]), mul(a[2], b[1])), sub(mul(a[2], b[0]), mul(a[0], b[2])), sub(mul(a[0], b[1]), mul(a[1], b[0]))],
      dot: (a, b) => add(add(mul(a[0], b[0]), mul(a[1], b[1])), mul(a[2], b[2])),
    };
    const mv = (R, a) => [0, 1, 2].map((i) => add(add(mul(R[i][0], a[0]), mul(R[i][1], a[1])), mul(R[i][2], a[2])));
    const d = [0, 1, 2].map((i) => t.input(`S[o+${i}]`));
    const s = [...Array(NJ)].map((_, i) => t.input(`S[o+${3 + i}]`));
    const y = [...Array(NJ)].map((_, i) => t.input(`S[o+${3 + NJ + i}]`));
    const u = [...Array(NJ)].map((_, i) => t.input(`U[u+${i}]`));
    const ay = t.input('C[0]'), as = t.input('C[1]'), dt = t.input('C[2]'), turn = t.input('C[3]');
    const y1 = [], s1 = [], ds = [], sm = [];
    for (let i = 0; i < NJ; i++) {
      const mid = (cat.lo[i] + cat.hi[i]) / 2, half = (cat.hi[i] - cat.lo[i]) / 2;
      if (half === 0) { y1.push(y[i]); s1.push(s[i]); ds.push(0); sm.push(s[i]); continue; }
      const target = add(mid, mul(half, fn('tanh', u[i])));
      y1.push(add(y[i], mul(sub(target, y[i]), ay)));
      const cap = mul(cat.v[i], dt);
      const D = mul(cap, fn('tanh', div(mul(sub(y1[i], s[i]), as), cap)));
      ds.push(D); s1.push(add(s[i], D)); sm.push(add(s[i], mul(0.5, D)));
    }
    const { I, h } = shapeMomentum(cat, sm, ds, t, v3, mv, turn);
    // phi = -I^-1 h
    const [a, b, c, e, f, g] = [I[0], I[1], I[2], I[3], I[4], I[5]]; // xx yy zz xy xz yz
    const A00 = sub(mul(b, c), mul(g, g)), A01 = sub(mul(f, g), mul(e, c)), A02 = sub(mul(e, g), mul(f, b));
    const A11 = sub(mul(a, c), mul(f, f)), A12 = sub(mul(e, f), mul(a, g)), A22 = sub(mul(a, b), mul(e, e));
    const det = add(add(mul(a, A00), mul(e, A01)), mul(f, A02));
    const k = div(-1, det);
    const phi = [
      mul(k, add(add(mul(A00, h[0]), mul(A01, h[1])), mul(A02, h[2]))),
      mul(k, add(add(mul(A01, h[0]), mul(A11, h[1])), mul(A12, h[2]))),
      mul(k, add(add(mul(A02, h[0]), mul(A12, h[1])), mul(A22, h[2]))),
    ];
    // down seen from the body turns the other way: d' = exp(-[phi]) d
    const th = v3.dot(phi, phi), sa = fn('sa', th), sb = fn('sb', th);
    const pxd = v3.cross(phi, d), ppd = v3.cross(phi, pxd);
    const d1 = v3.add(v3.sub(d, v3.sc(pxd, sa)), v3.sc(ppd, sb));
    // how far each half still is from belly down (0 good, 2 upside down)
    const off = [1, -1].map((side) => {
      const p = mul(side, s1[0]), q = mul(side, s1[1]), w = fn('sqrt', sub(1, add(mul(p, p), mul(q, q))));
      const ta = mul(0.5 * side, s1[2]), c = fn('cos', ta), sn = fn('sin', ta);
      // the half's own up axis in M: bend applied to (0, c, sn)
      const up = [
        sub(mul(2, mul(p, sn)), mul(2, mul(c, mul(w, q)))),
        add(mul(c, sub(1, mul(2, mul(q, q)))), mul(sn, mul(2, mul(p, q)))),
        add(mul(c, mul(2, mul(p, q))), mul(sn, sub(1, mul(2, mul(p, p))))),
      ];
      up[0] = sub(mul(2, mul(w, mul(p, sn))), mul(2, mul(w, mul(q, c))));
      return add(1, v3.dot(up, d1));
    });
    let work = 0;
    for (let i = 0; i < NJ; i++) if (ds[i] !== 0) { const e = div(ds[i], mul(cat.v[i], dt)); work = add(work, mul(e, e)); }
    return generate(t, null, [...d1, ...s1, ...y1, ...phi, ...off, work]);
  }

  // Locked inertia (about the common centre, in M) and the momentum h that the
  // shape change alone would carry. Works for traced values and plain numbers.
  function shapeMomentum(cat, s, ds, t, v3, mv, turn) {
    const { add, sub, mul, fn } = t;
    const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => add(add(mul(r[0], B[0][j]), mul(r[1], B[1][j])), mul(r[2], B[2][j]))));
    // bend rotation for unit quaternion (w, 0, p, q) and its body rate
    function bend(p, q, dp, dq) {
      const w = fn('sqrt', sub(1, add(mul(p, p), mul(q, q))));
      const dw = mul(-1, t.div(add(mul(p, dp), mul(q, dq)), w));
      const R = quatMat(w, 0, p, q);
      // body rate = 2 * conj(Q) * dQ, vector part
      const om = [
        mul(2, sub(mul(q, dp), mul(p, dq))),
        mul(2, sub(mul(w, dp), mul(p, dw))),
        mul(2, sub(mul(w, dq), mul(q, dw))),
      ];
      return { R, om };
    }
    function quatMat(w, x, y, z) {
      const T = (a, b) => mul(2, mul(a, b));
      return [
        [sub(1, add(T(y, y), T(z, z))), sub(T(x, y), T(w, z)), add(T(x, z), T(w, y))],
        [add(T(x, y), T(w, z)), sub(1, add(T(x, x), T(z, z))), sub(T(y, z), T(w, x))],
        [sub(T(x, z), T(w, y)), add(T(y, z), T(w, x)), sub(1, add(T(x, x), T(y, y)))],
      ];
    }
    const lumps = []; let spin;
    for (const side of [1, -1]) {
      const L = side > 0 ? cat.fleg : cat.rleg, B = side > 0 ? cat.chest : cat.rump, e = side > 0 ? s[3] : s[4], de = side > 0 ? ds[3] : ds[4];
      const B1 = bend(mul(side, s[0]), mul(side, s[1]), mul(side, ds[0]), mul(side, ds[1]));
      const ta = mul(0.5 * side, s[2]), c = fn('cos', ta), sn = fn('sin', ta);
      const T = [[1, 0, 0], [0, c, mul(-1, sn)], [0, sn, c]];
      const R = mm(B1.R, T);
      // body rate in the half's own frame: T^T om_bend + twist rate
      const om = [add(B1.om[0], mul(0.5 * side, ds[2])), add(mul(c, B1.om[1]), mul(sn, B1.om[2])), sub(mul(c, B1.om[2]), mul(sn, B1.om[1]))];
      // assemble the half in its own frame
      const parts = [solid(B)];
      if (side > 0) parts.push(ball(cat.head));
      const reach = add(L.fold, mul(L.len - L.fold, e)); // length of the leg below the hip
      const cy = mul(-1, add(L.top, mul(0.5, reach))), dcy = mul(-0.5 * (L.len - L.fold), de);
      const own = mul(L.m / 12, mul(reach, reach));
      parts.push({ m: 2 * L.m, c: [L.x, cy, 0], v: [0, dcy, 0], I: [add(mul(2, own), 2 * L.m * L.z * L.z), 2 * L.m * L.z * L.z, mul(2, own)] });
      for (const p of parts) {
        const pc = p.c, pv = v3.add(p.v, v3.cross(om, pc));
        lumps.push({ m: p.m, c: mv(R, pc), v: mv(R, pv), R, om, I: p.I });
      }
      // looking around: the head is a ball turning on the neck, about the front's y
      if (side > 0) spin = v3.sc([R[0][1], R[1][1], R[2][1]], mul(0.4 * cat.head.m * cat.head.r ** 2, turn));
      if (side < 0) {
        // the tail: a rod
        const Tl = cat.tail, tb = bend(s[5], s[6], ds[5], ds[6]);
        const ax = [mul(-1, tb.R[0][0]), mul(-1, tb.R[1][0]), mul(-1, tb.R[2][0])];
        const otail = mv(tb.R, tb.om);
        const wt = v3.add(om, otail);
        const arm = v3.sc(ax, Tl.len / 2), base = [Tl.x, Tl.y, 0];
        const pc = v3.add(base, arm), pv = v3.add(v3.cross(om, base), v3.cross(wt, arm));
        const J = Tl.m * Tl.len * Tl.len / 12;
        lumps.push({ m: Tl.m, c: mv(R, pc), v: mv(R, pv), rod: J, ax: mv(R, ax), w: mv(R, wt) });
      }
    }
    let M = 0; for (const l of lumps) M += l.m;
    let c = [0, 0, 0], vc = [0, 0, 0];
    for (const l of lumps) { c = v3.add(c, v3.sc(l.c, l.m / M)); vc = v3.add(vc, v3.sc(l.v, l.m / M)); }
    let h = spin, I = [0, 0, 0, 0, 0, 0];
    for (const l of lumps) {
      const r = v3.sub(l.c, c), v = v3.sub(l.v, vc);
      h = v3.add(h, v3.sc(v3.cross(r, v), l.m));
      const xx = mul(r[0], r[0]), yy = mul(r[1], r[1]), zz = mul(r[2], r[2]);
      const add6 = (k) => { I = I.map((q, i) => add(q, k[i])); };
      add6([mul(l.m, add(yy, zz)), mul(l.m, add(xx, zz)), mul(l.m, add(xx, yy)), mul(-l.m, mul(r[0], r[1])), mul(-l.m, mul(r[0], r[2])), mul(-l.m, mul(r[1], r[2]))]);
      if (l.rod) {
        const a = l.ax, J = l.rod;
        add6([mul(J, sub(1, mul(a[0], a[0]))), mul(J, sub(1, mul(a[1], a[1]))), mul(J, sub(1, mul(a[2], a[2]))), mul(-J, mul(a[0], a[1])), mul(-J, mul(a[0], a[2])), mul(-J, mul(a[1], a[2]))]);
        const aw = v3.dot(a, l.w);
        h = v3.add(h, v3.sc(v3.sub(l.w, v3.sc(a, aw)), J));
      } else {
        h = v3.add(h, mv(l.R, [mul(l.I[0], l.om[0]), mul(l.I[1], l.om[1]), mul(l.I[2], l.om[2])]));
        const R = l.R, D = l.I, q = (i, j) => add(add(mul(D[0], mul(R[i][0], R[j][0])), mul(D[1], mul(R[i][1], R[j][1]))), mul(D[2], mul(R[i][2], R[j][2])));
        add6([q(0, 0), q(1, 1), q(2, 2), q(0, 1), q(0, 2), q(1, 2)]);
      }
    }
    return { I, h };
    function solid(b) { const tr = b.m * (3 * b.r * b.r + b.L * b.L) / 12; return { m: b.m, c: [b.x, b.y, 0], v: [0, 0, 0], I: [b.m * b.r * b.r / 2, tr, tr] }; }
    function ball(b) { const i = 0.4 * b.m * b.r * b.r; return { m: b.m, c: [b.x, b.y, 0], v: [0, 0, 0], I: [i, i, i] }; }
  }

  // ---- the same cat, a second time, written plainly ------------------------
  // Places every part in the world from the pose alone. Used to draw the cat
  // and to measure its angular momentum without asking the integrator.
  const qmul = (a, b) => [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  const qrot = (q, v) => {
    const [w, x, y, z] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
  };
  const qconj = (q) => [q[0], -q[1], -q[2], -q[3]];
  const qnorm = (q) => { const n = Math.hypot(...q); return q.map((v) => v / n); };
  const qexp = (v) => { const a = Math.hypot(...v); if (a < 1e-12) return [1, v[0] / 2, v[1] / 2, v[2] / 2]; const k = Math.sin(a / 2) / a; return [Math.cos(a / 2), v[0] * k, v[1] * k, v[2] * k]; };
  const bendQ = (p, q) => [Math.sqrt(Math.max(0, 1 - p * p - q * q)), 0, p, q];
  const halfQ = (s, side) => qmul(bendQ(side * s[0], side * s[1]), [Math.cos(side * s[2] / 4), Math.sin(side * s[2] / 4), 0, 0]);

  function parts(cat, q, s) {
    const out = [], F = qmul(q, halfQ(s, 1)), R = qmul(q, halfQ(s, -1));
    const cyl = (b) => { const tr = b.m * (3 * b.r * b.r + b.L * b.L) / 12; return [b.m * b.r * b.r / 2, tr, tr]; };
    out.push({ g: 0, m: cat.chest.m, p: qrot(F, [cat.chest.x, cat.chest.y, 0]), q: F, I: cyl(cat.chest) });
    const hi = 0.4 * cat.head.m * cat.head.r ** 2;
    out.push({ g: 0, m: cat.head.m, p: qrot(F, [cat.head.x, cat.head.y, 0]), q: qmul(F, [Math.cos((s[7] || 0) / 2), 0, Math.sin((s[7] || 0) / 2), 0]), I: [hi, hi, hi] });
    out.push({ g: 1, m: cat.rump.m, p: qrot(R, [cat.rump.x, cat.rump.y, 0]), q: R, I: cyl(cat.rump) });
    for (const z of [-1, 1]) for (const [L, Q, e, g] of [[cat.fleg, F, s[3], 0], [cat.rleg, R, s[4], 1]]) {
      const len = L.fold + (L.len - L.fold) * e, i = L.m * len * len / 12;
      out.push({ g, m: L.m, p: qrot(Q, [L.x, -L.top - len / 2, z * L.z]), q: Q, I: [i, 0, i] });
    }
    const T = cat.tail, tq = qmul(R, bendQ(s[5], s[6])), b = qrot(R, [T.x, T.y, 0]), a = qrot(tq, [-T.len / 2, 0, 0]), J = T.m * T.len ** 2 / 12;
    out.push({ g: 1, m: T.m, p: [b[0] + a[0], b[1] + a[1], b[2] + a[2]], q: tq, I: [0, J, J] });
    return out;
  }

  // Angular momentum about the common centre from two nearby poses: every part
  // contributes m r x v and its own spin. Returns [total(3), front(3), rear(3)].
  function momentum(cat, qa, sa, qb, sb, dt) {
    const A = parts(cat, qa, sa), B = parts(cat, qb, sb), c = [0, 0, 0], vc = [0, 0, 0];
    let M = 0;
    for (let i = 0; i < A.length; i++) { M += A[i].m; for (let k = 0; k < 3; k++) { c[k] += A[i].m * (A[i].p[k] + B[i].p[k]) / 2; vc[k] += A[i].m * (B[i].p[k] - A[i].p[k]) / dt; } }
    for (let k = 0; k < 3; k++) { c[k] /= M; vc[k] /= M; }
    const L = [[0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < A.length; i++) {
      const a = A[i], b = B[i], r = [0, 1, 2].map((k) => (a.p[k] + b.p[k]) / 2 - c[k]), v = [0, 1, 2].map((k) => (b.p[k] - a.p[k]) / dt - vc[k]);
      const D = qmul(b.q, qconj(a.q)), sg = D[0] < 0 ? -1 : 1, n = Math.hypot(D[1], D[2], D[3]), ang = 2 * Math.atan2(n, sg * D[0]), k = n < 1e-14 ? 2 : ang / n;
      const w = [1, 2, 3].map((j) => sg * D[j] * k / dt);
      const mid = qnorm(a.q.map((x, j) => x + (a.q[0] * b.q[0] + a.q[1] * b.q[1] + a.q[2] * b.q[2] + a.q[3] * b.q[3] < 0 ? -1 : 1) * b.q[j]));
      const wb = qrot(qconj(mid), w), s = qrot(mid, [wb[0] * a.I[0], wb[1] * a.I[1], wb[2] * a.I[2]]), l = L[a.g];
      l[0] += a.m * (r[1] * v[2] - r[2] * v[1]) + s[0]; l[1] += a.m * (r[2] * v[0] - r[0] * v[2]) + s[1]; l[2] += a.m * (r[0] * v[1] - r[1] * v[0]) + s[2];
    }
    return [[L[0][0] + L[1][0], L[0][1] + L[1][1], L[0][2] + L[1][2]], L[0], L[1]];
  }

  // Centre of mass relative to the waist, in the world.
  function centre(cat, q, s) { let M = 0; const c = [0, 0, 0]; for (const p of parts(cat, q, s)) { M += p.m; for (let k = 0; k < 3; k++) c[k] += p.m * p.p[k]; } return c.map((x) => x / M); }

  const stepConst = (dt, C) => { C[0] = 1 - Math.exp(-dt / TAU_Y); C[1] = 1 - Math.exp(-dt / TAU_S); C[2] = dt; return C; };

  // ---- the small brain -----------------------------------------------------
  const NI = 3 + NJ + NJ + 2, NH = 32;
  const NW = NI * NH + NH + NH * NH + NH + NH * NJ + NJ;
  function initWeights(rnd) {
    const w = new Float64Array(NW), g = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283185307 * rnd());
    let k = 0;
    for (let i = 0; i < NI * NH; i++) w[k++] = g() * 0.9 / Math.sqrt(NI); k += NH;
    for (let i = 0; i < NH * NH; i++) w[k++] = g() * 0.9 / Math.sqrt(NH); k += NH;
    for (let i = 0; i < NH * NJ; i++) w[k++] = g() * 0.12 / Math.sqrt(NH);
    return w;
  }
  function features(cat, S, o, left, X, x) {
    X[x] = S[o]; X[x + 1] = S[o + 1]; X[x + 2] = S[o + 2];
    for (let i = 0; i < NJ; i++) {
      const m = (cat.lo[i] + cat.hi[i]) / 2, h = Math.max(0.05, (cat.hi[i] - cat.lo[i]) / 2);
      X[x + 3 + i] = (S[o + 3 + i] - m) / h; X[x + 3 + NJ + i] = (S[o + 3 + NJ + i] - m) / h;
    }
    X[x + 3 + 2 * NJ] = Math.min(left, 1.5) * 2 - 0.5; X[x + 4 + 2 * NJ] = Math.exp(-left / 0.12);
  }
  function brain(w, X, x, H1, a, H2, b, U, u) {
    let k = 0; const bi = NI * NH;
    for (let j = 0; j < NH; j++) { let z = w[bi + j]; for (let i = 0; i < NI; i++) z += w[k++] * X[x + i]; H1[a + j] = Math.tanh(z); }
    k += NH; const b2 = k + NH * NH;
    for (let j = 0; j < NH; j++) { let z = w[b2 + j]; for (let i = 0; i < NH; i++) z += w[k++] * H1[a + i]; H2[b + j] = Math.tanh(z); }
    k += NH; const b3 = k + NH * NJ;
    for (let j = 0; j < NJ; j++) { let z = w[b3 + j]; for (let i = 0; i < NH; i++) z += w[k++] * H2[b + i]; U[u + j] = z; }
  }

  // One complete fall with full orientation, for showing and for checking.
  // look(q, s, yaw, dt) may turn the head during the fall; it has inertia too.
  function fall(cat, step, w, q0, s0, T, n, look) {
    const S = new Float64Array(NS), O = new Float64Array(STRIDE), C = stepConst(T / n, new Float64Array(4));
    const X = new Float64Array(NI), H1 = new Float64Array(NH), H2 = new Float64Array(NH), U = new Float64Array(NJ);
    let q = qnorm(q0); const d = qrot(qconj(q), [0, -1, 0]);
    S.set(d); S.set(s0.slice(0, NJ), 3); S.set(s0.slice(0, NJ), 3 + NJ);
    // left and right are the same problem: seen in a mirror, a cat that leans one
    // way at the start is a cat that leans the other way
    const flip = S[2] < 0, mirror = (a, o) => { for (const j of MIRROR) a[o + j] = -a[o + j]; };
    let yaw = s0[7] || 0; const Q = [q], SS = [[...Array.from(s0).slice(0, NJ), yaw]];
    for (let i = 0; i < n; i++) {
      if (w) { features(cat, S, 0, T * (1 - i / n), X, 0); if (flip) { X[2] = -X[2]; mirror(X, 3); mirror(X, 3 + NJ); } brain(w, X, 0, H1, 0, H2, 0, U, 0); if (flip) mirror(U, 0); }
      if (look) { const y = look(q, SS[i], yaw, T / n); C[3] = y - yaw; yaw = y; }
      step.fwd(S, 0, U, 0, O, 0, C);
      q = qnorm(qmul(q, qexp([O[NS], O[NS + 1], O[NS + 2]])));
      S.set(O.subarray(0, NS)); Q.push(q); SS.push([...S.subarray(3, 3 + NJ), yaw]);
    }
    return { T, n, q: Q, s: SS, down: Array.from(S.subarray(0, 3)) };
  }

  root.Cat = { STRIDE, NJ, NS, NI, NH, NW, makeCat, compile, parts, momentum, centre, fall, stepConst, initWeights, features, brain, qmul, qrot, qconj, qnorm, qexp, bendQ, halfQ };
})(typeof self !== 'undefined' ? self : globalThis);
