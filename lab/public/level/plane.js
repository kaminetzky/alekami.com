// A small generic low wing airplane, built from sections. Body axes: x forward, y right, z up here
// (the sign of z is flipped from the simulation, where z points down).

const WHITE = 0, BLUE = 1, GLASS = 2, BODY = 3;

export function buildPlane() {
  const pos = [], nor = [], mat = [], tris = [];
  const add = (p, m) => { pos.push(p[0], p[1], p[2]); mat.push(m); return pos.length / 3 - 1; };

  // Joins rings of equal length into a skin. closed: the ring is a loop.
  const skin = (rings, m, { closed = true, cap0 = false, cap1 = false } = {}) => {
    const ids = rings.map((ring, i) => ring.map((p, j) => add(p, typeof m === "function" ? m(i, j, p) : m)));
    const n = rings[0].length;
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < (closed ? n : n - 1); j++) {
      const a = ids[i][j], b = ids[i][(j + 1) % n], c = ids[i + 1][(j + 1) % n], d = ids[i + 1][j];
      tris.push([a, b, c], [a, c, d]);
    }
    const cap = (row, flip) => { for (let j = 1; j + 1 < n; j++) tris.push(flip ? [row[0], row[j + 1], row[j]] : [row[0], row[j], row[j + 1]]); };
    if (cap0) cap(ids[0], false);
    if (cap1) cap(ids[ids.length - 1], true);
  };

  // Fuselage: x, half width, bottom, top, squareness.
  const F = [
    [2.42, 0.16, -0.14, 0.18, 2], [2.4, 0.36, -0.36, 0.33, 2.3], [2.2, 0.47, -0.5, 0.42, 2.6], [1.7, 0.53, -0.58, 0.5, 2.8],
    [1.0, 0.57, -0.62, 0.55, 3], [0.2, 0.59, -0.64, 0.56, 3], [-0.8, 0.56, -0.62, 0.54, 3], [-1.7, 0.45, -0.52, 0.48, 2.7],
    [-2.8, 0.29, -0.32, 0.4, 2.4], [-3.9, 0.16, -0.12, 0.34, 2.2], [-4.75, 0.05, 0.06, 0.3, 2],
  ];
  const M = 22;
  const ring = ([x, w, b, t, e]) => {
    const out = [];
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const y = Math.sign(ca) * Math.abs(ca) ** (2 / e) * w, h = (t - b) / 2;
      out.push([x, y, (t + b) / 2 + Math.sign(sa) * Math.abs(sa) ** (2 / e) * h]);
    }
    return out;
  };
  // Subdivide the stations smoothly so that the outline curves.
  const smooth = (S, n) => {
    const out = [];
    for (let i = 0; i + 1 < S.length; i++) for (let s = 0; s < n; s++) {
      const t = s / n, a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)];
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
    out.push(S[S.length - 1]);
    return out;
  };
  skin([...F.slice(0, 2).map(ring), ...smooth(F.slice(1), 2).slice(1).map(ring)], BODY, { cap0: true });

  // Canopy.
  const C = [[1.15, 0.36, 0.5, 0.52, 2], [0.75, 0.46, 0.4, 0.86, 2.3], [0.2, 0.5, 0.4, 1.08, 2.4], [-0.5, 0.49, 0.4, 1.1, 2.4], [-1.1, 0.42, 0.4, 0.96, 2.3], [-1.75, 0.26, 0.38, 0.62, 2.1], [-2.15, 0.1, 0.38, 0.44, 2]];
  skin(smooth(C, 2).map(ring), GLASS);

  // Spinner.
  const spin = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5, rr = 0.2 * Math.sqrt(1 - t * t * 0.995); const row = []; for (let j = 0; j < 12; j++) { const a = (j / 12) * 6.2832; row.push([2.42 + 0.42 * t, Math.cos(a) * rr, 0.02 + Math.sin(a) * rr]); } spin.push(row); }
  skin(spin, BLUE);

  // Lifting surfaces: a section, scaled and placed along a list of stations.
  const foil = [];
  for (let i = 0; i <= 8; i++) { const x = (1 - Math.cos((i / 8) * Math.PI)) / 2; foil.push([x, 1]); }
  for (let i = 7; i >= 1; i--) { const x = (1 - Math.cos((i / 8) * Math.PI)) / 2; foil.push([x, -0.55]); }
  const thick = (x) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const surface = (st, th, m, vertical = false) => {
    const rings = st.map(([lead, span, z, chord]) => foil.map(([x, s]) => { const h = s * thick(x) * th * chord; return vertical ? [lead - x * chord, h, z] : [lead - x * chord, span, z + h]; }));
    skin(rings, m, { cap0: true, cap1: true });
  };
  const half = (sgn) => {
    const st = [[0.98, 0.3, -0.5, 1.72], [0.92, 0.8, -0.46, 1.62], [0.82, 2.4, -0.31, 1.46], [0.7, 4.2, -0.15, 1.28], [0.62, 5.05, -0.07, 1.18], [0.5, 5.36, -0.03, 0.98], [0.2, 5.5, 0.0, 0.5]];
    const s2 = st.map(([a, b, c, d]) => [a, sgn * b, c, d]);
    surface(sgn > 0 ? s2 : s2.reverse(), 0.13, (i) => ((sgn > 0 ? i >= 4 : i <= 2) ? BLUE : WHITE));
    const ts = [[-3.75, 0.05, 0.2, 0.98], [-3.85, 0.9, 0.22, 0.84], [-3.95, 1.6, 0.24, 0.68], [-4.08, 1.78, 0.24, 0.4]].map(([a, b, c, d]) => [a, sgn * b, c, d]);
    surface(sgn > 0 ? ts : ts.reverse(), 0.09, WHITE);
  };
  half(1); half(-1);
  surface([[-2.7, 0, 0.32, 1.9], [-3.25, 0, 0.5, 1.4], [-3.62, 0, 1.0, 1.05], [-3.98, 0, 1.5, 0.78], [-4.2, 0, 1.66, 0.46]], 0.09, (i) => (i >= 3 ? BLUE : WHITE), true);

  // Wheels in fairings.
  const spat = (x, y, z, s) => {
    const rows = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, rr = s * 0.2 * Math.sqrt(Math.max(0.002, 4 * t * (1 - t))) * (1 - 0.45 * t), row = [];
      for (let j = 0; j < 10; j++) { const a = (j / 10) * 6.2832; row.push([x + s * (0.42 - t * 0.95), y + Math.cos(a) * rr * 0.62, z + Math.sin(a) * rr]); }
      rows.push(row);
    }
    skin(rows, WHITE);
    const leg = [];
    for (const [q, zz] of [[0.05, z + 0.1], [0.05, -0.4]]) leg.push([[x + q, y - 0.03, zz], [x + q - 0.07, y + 0.03, zz], [x + q - 0.14, y - 0.03, zz]]);
    skin(leg, WHITE);
  };
  spat(-0.1, 1.45, -1.12, 1); spat(-0.1, -1.45, -1.12, 1); spat(1.75, 0, -1.12, 0.9);

  // Smooth normals inside each part, by area.
  const n = pos.length / 3;
  const N = new Float32Array(n * 3);
  const faceN = [];
  const v = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (const t of tris) {
    const a = v(t[0]), b = v(t[1]), c = v(t[2]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    faceN.push(q);
    for (const i of t) for (let k = 0; k < 3; k++) N[i * 3 + k] += q[k];
  }
  for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] /= l; }

  // Edges by position, each with the faces on both sides, for the pencil outline.
  const key = (i) => `${Math.round(pos[i * 3] * 500)},${Math.round(pos[i * 3 + 1] * 500)},${Math.round(pos[i * 3 + 2] * 500)}`;
  const edges = new Map();
  tris.forEach((t, f) => {
    for (let e = 0; e < 3; e++) {
      const a = t[e], b = t[(e + 1) % 3], ka = key(a), kb = key(b);
      if (ka === kb) continue;
      const k = ka < kb ? ka + "|" + kb : kb + "|" + ka;
      const o = edges.get(k);
      if (o) o.f.push(f); else edges.set(k, { a, b, f: [f] });
    }
  });
  const E = [];
  for (const { a, b, f } of edges.values()) {
    if (Math.hypot(...faceN[f[0]]) < 1e-9) continue;
    const g = f.length > 1 ? faceN[f[1]] : [0, 0, 0];
    const l0 = Math.hypot(...faceN[f[0]]), l1 = Math.hypot(...g) || 1;
    const dot = (faceN[f[0]][0] * g[0] + faceN[f[0]][1] * g[1] + faceN[f[0]][2] * g[2]) / l0 / l1;
    const crease = f.length < 2 || dot < 0.45 || mat[a] !== mat[b] ? 1 : 0;
    // Lines of paint and glass: both ends on the border between two colours.
    const m0 = mat[tris[f[0]][0]] + mat[tris[f[0]][1]] + mat[tris[f[0]][2]], m1 = f.length > 1 ? mat[tris[f[1]][0]] + mat[tris[f[1]][1]] + mat[tris[f[1]][2]] : m0;
    const paint = mat[a] === mat[b] && m0 !== m1 ? 1 : 0;
    E.push([...v(a), ...v(b), ...faceN[f[0]], ...g, crease && mat[a] === mat[b] ? 2 : paint]);
  }
  return {
    position: new Float32Array(pos), normal: N, material: new Float32Array(mat),
    index: new Uint16Array(tris.flat()), edges: new Float32Array(E.flat()), edgeStride: 13,
  };
}
