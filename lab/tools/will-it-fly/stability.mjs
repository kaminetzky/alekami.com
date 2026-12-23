// Throws nasty drawings at the tunnels and counts how many blow up, for several collision settings.
//   node lab/tools/look.mjs "/will-it-fly/#bench" --script lab/tools/will-it-fly/stability.mjs --timeout 400
export default async (page) => {
  await page.wait(300);
  const r = await page.eval(async () => {
    const { openGL, makeTexture } = await import("/will-it-fly/gl.js");
    const { Survey } = await import("/will-it-fly/survey.js");
    const S = await import("/will-it-fly/shape.js");
    const ctx = openGL(document.createElement("canvas"));
    const { gl } = ctx, out = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const scribble = (n) => { let x = 0, y = 0, a = 0; const p = []; for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 2.4; x += Math.cos(a); y += Math.sin(a); p.push([x, y]); } return p; };
    const star = Array.from({ length: 11 }, (_, i) => { const a = i * Math.PI * 2 / 10, q = i % 2 ? 0.35 : 1; return [q * Math.cos(a), q * Math.sin(a)]; });
    const shapes = {
      wing: S.PRESETS.wing.path, fish: S.PRESETS.fish.path, chair: S.PRESETS.chair.path, line: [[-1, 0], [1, 0]], star,
      spiral: Array.from({ length: 80 }, (_, i) => [i / 80 * Math.cos(i / 5), i / 80 * Math.sin(i / 5)]),
      s1: scribble(14), s2: scribble(26), s3: scribble(40), v: [[-1, 0.6], [0, -0.4], [1, 0.6]],
    };
    const configs = {
      "trt .1 half": { tunnel: { half: true } },
      "trt .15 half": { tunnel: { half: true, smag: 0.15 } },
      "reg .0 half": { tunnel: { half: true, regular: true, smag: 0.0 } },
      "reg .1 half": { tunnel: { half: true, regular: true } },
      "reg .1 low half": { level: "low", tunnel: { half: true, regular: true } },
      "reg .1 low half 700": { level: "low", tunnel: { half: true, regular: true, Re: 700 } },
      "reg .1 full": { tunnel: { regular: true } },
    };
    for (const c in configs) {
      let line = c + ": ";
      const v = new Survey(ctx, configs[c]);
      const t0 = performance.now();
      for (const k in shapes) {
        const s = S.fromStroke(shapes[k]);
        const tex = makeTexture(gl, S.GRID, S.GRID, gl.R16F, gl.RED, gl.FLOAT, s.sdf, gl.LINEAR);
        v.start(tex);
        while (v.tun.t < v.goal) { v.run(40); gl.finish(); await new Promise((r) => setTimeout(r, 0)); }
        await new Promise((r) => setTimeout(r, 30)); v.run(0);
        const t = v.table(), want = Math.floor((v.goal - v.settle) / v.tun.every);
        const lost = v.bad ? "blown" : 0;
        line += k + (lost ? " LOST " + lost : " ok") + ` ${t[15][0].toFixed(2)}/${t[15][1].toFixed(2)}/${t[16][0].toFixed(2)}/${t[16][1].toFixed(2)}/${t[24][1].toFixed(2)}, `;
        gl.deleteTexture(tex);
      }
      v.tun.dispose();
      out.push(line + Math.round((performance.now() - t0) / 10) + " ms each");
    }
    return out;
  });
  console.log(r.join("\n"));
};
