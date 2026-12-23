// Runs the tunnel's own GPU code on bodies with known answers.
//   node lab/tools/look.mjs "/will-it-fly/#bench" --script lab/tools/will-it-fly/verify-tunnel.mjs --timeout 300
export default async (page) => {
  await page.wait(300);
  const r = await page.eval(async () => {
    const { openGL, makeTexture } = await import("/will-it-fly/gl.js");
    const { Tunnels } = await import("/will-it-fly/tunnel.js");
    const S = await import("/will-it-fly/shape.js");
    const ctx = openGL(document.createElement("canvas"));
    const { gl } = ctx;
    const field = (f) => {
      const d = new Float32Array(S.GRID ** 2);
      for (let j = 0; j < S.GRID; j++) for (let i = 0; i < S.GRID; i++) {
        const x = ((i + 0.5) / S.GRID - 0.5) * 1.25, y = ((j + 0.5) / S.GRID - 0.5) * 1.25;
        d[j * S.GRID + i] = f(x, y);
      }
      return makeTexture(gl, S.GRID, S.GRID, gl.R16F, gl.RED, gl.FLOAT, d, gl.LINEAR);
    };
    const tick = () => new Promise((r) => setTimeout(r, 0));
    async function go(o, tex, angles, settle, total, lock) {
      const t = new Tunnels(ctx, { every: 4, ...o });
      t.setAngles(angles.map((a) => a * Math.PI / 180));
      t.setShape(tex);
      const n = t.n, S1 = Array.from({ length: n }, () => [0, 0, 0, 0]), series = [];
      const q = 0.5 * t.U * t.U * t.size;
      const cb = (i, s, x, y, m) => {
        if (i === 0) series.push([s, y / q]);
        if (s < settle) return;
        const a = S1[i]; a[0]++; a[1] += -x / q; a[2] += y / q; a[3] += m / q / t.size;
      };
      const t0 = performance.now();
      for (let k = 0; k < total; k += 40) { t.run(40, true); t.collect(cb); if (k % 200 === 0) { gl.finish(); await tick(); t.collect(cb); } }
      gl.finish(); await tick(); await new Promise((r) => setTimeout(r, 60)); t.collect(cb);
      const ms = performance.now() - t0;
      const out = S1.map((a, i) => ({ a: angles[i], Cd: +(a[1] / a[0]).toFixed(3), Cl: +(a[2] / a[0]).toFixed(3), Cm: +(a[3] / a[0]).toFixed(3) }));
      const speed = Math.round(t.W * t.H * total / ms / 1000);
      t.dispose();
      return { out, series, speed, ms: Math.round(ms) };
    }
    const Re = 1000;
    const strouhal = (s, D, U, from) => {
      const v = s.filter((a) => a[0] > from); const m = v.reduce((a, b) => a + b[1], 0) / v.length;
      let first = null, last = null, c = 0, peak = 0;
      for (let i = 1; i < v.length; i++) {
        peak = Math.max(peak, Math.abs(v[i][1] - m));
        if (v[i - 1][1] < m && v[i][1] >= m) { const t = v[i - 1][0] + (v[i][0] - v[i - 1][0]) * (m - v[i - 1][1]) / (v[i][1] - v[i - 1][1]); first ??= t; last = t; c++; }
      }
      return { St: +(((c - 1) / (last - first)) * D / U).toFixed(4), amp: +peak.toFixed(3) };
    };
    const res = { float32: ctx.float32 };
    const disc = field((x, y) => Math.hypot(x, y) - 0.5);
    {
      const D = 20, U = 0.08;
      const a = await go({ w: 640, h: 400, size: D, U, Re: 100, pivotX: 440, lines: 4, slots: 8 }, disc, [7], 30000, 45000);
      res.cylinder100 = { ...a.out[0], ...strouhal(a.series, D, U, 30000), speed: a.speed };
      const b = await go({ w: 640, h: 400, size: D, U, Re: 40, pivotX: 440, lines: 4, slots: 8 }, disc, [7], 20000, 24000);
      res.cylinder40 = b.out[0];
    }
    const plate = field((x, y) => { const dx = Math.abs(x) - 0.47, dy = Math.abs(y) - 0.005; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(0, Math.max(dx, dy)) - 0.03; });
    {
      const a = await go({ w: 480, h: 400, cols: 2, rows: 3, size: 40, U: 0.08, Re, lines: 4, slots: 8, period: 1600, swing: 0.0005 }, plate, [0, 5, 10, 20, 45, 90], 10000, 16000);
      res.plateWide = a.out; res.speedWide = a.speed;
      const ang = Array.from({ length: 36 }, (_, i) => -150 + 10 * i);
      for (const [w, h, size, U] of [[160, 128, 32, 0.1], [160, 128, 32, 0.12], [112, 90, 22, 0.12]]) {
        const b = await go({ w, h, cols: 6, rows: 6, size, U, Re, lines: 4, slots: 8, period: 850, swing: 0.0009 }, plate, ang, 2100, 5500);
        res["sheet " + [w, h, size, U]] = { ms: b.ms, speed: b.speed, v: [15, 16, 17, 19, 24].map((i) => Object.values(b.out[i]).join(" ")), mirror: [14, 6].map((i) => Object.values(b.out[i]).join(" ")) };
      }
    }
    return res;
  });
  console.log(JSON.stringify(r, null, 1).replace(/\n\s{4,}/g, " "));
};
