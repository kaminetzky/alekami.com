// Surveys test shapes with the page's own code and writes their tables, for fly.mjs to throw.
//   node lab/tools/look.mjs "/will-it-fly/#bench" --script lab/tools/will-it-fly/survey-tables.mjs --out <folder> --timeout 300
import fs from "node:fs";
export default async (page) => {
  await page.wait(300);
  const r = await page.eval(async () => {
    const { openGL, makeTexture } = await import("/will-it-fly/gl.js");
    const { Survey } = await import("/will-it-fly/survey.js");
    const S = await import("/will-it-fly/shape.js");
    const ctx = openGL(document.createElement("canvas"));
    const { gl } = ctx, out = {};
    const paths = { ...Object.fromEntries(Object.entries(S.PRESETS).map(([k, v]) => [k, v.path])), line: [[-1, 0], [1, 0]], arc: Array.from({ length: 21 }, (_, i) => [i / 10 - 1, 0.12 * (1 - (i / 10 - 1) ** 2)]) };
    async function survey(name, path, o) {
      const s = S.fromStroke(path);
      const tex = makeTexture(gl, S.GRID, S.GRID, gl.R16F, gl.RED, gl.FLOAT, s.sdf, gl.LINEAR);
      const v = new Survey(ctx, o);
      if (o.slow) { v.tun.period *= o.slow; v.goal = v.settle + 3 * v.tun.period; }
      v.start(tex);
      const t0 = performance.now();
      while (v.tun.t < v.goal) { v.run(30); gl.finish(); await new Promise((r) => setTimeout(r, 0)); }
      await new Promise((r) => setTimeout(r, 80)); v.run(0);
      const ms = performance.now() - t0;
      out[name] = { ms: Math.round(ms), steps: v.goal, bad: v.bad, table: v.table(), pts: Array.from(s.pts), closed: s.closed, area: s.area, c: [s.cx, s.cy], inertia: s.inertia };
      v.tun.dispose(); gl.deleteTexture(tex);
    }
    for (const k in paths) await survey(k, paths[k], {});
    await survey("wing low", paths.wing, { level: "low" });
    await survey("wing wide", paths.wing, { tunnel: { w: 280, h: 280 } });
    await survey("wing slow rocking", paths.wing, { slow: 3 });
    return out;
  });
  fs.writeFileSync(page.out + "/tables.json", JSON.stringify(r));
  for (const k in r) {
    const v = r[k];
    console.log(k, "ms", v.ms, "steps", v.steps, v.bad ? "BAD" : "", "area", v.area.toFixed(3), "I", v.inertia.toFixed(5));
    console.log([13, 14, 15, 16, 17, 18, 19, 21, 24, 28, 32, 33, 34].map((i) => ((-150 + 10 * i)) + ": " + v.table[i].map((x) => x.toFixed(2)).join(" ")).join(" | "));
  }
};
