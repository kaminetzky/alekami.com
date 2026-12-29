// node lapfilm.mjs out.png W H [every .5 s] [columns 4] [notch 0]: a contact sheet of the lap, flown with the spare weights, until the drone is down again.
import { svg, save } from "./still.mjs"; import fs from "node:fs"; import vm from "node:vm"; import { execFileSync } from "node:child_process";
globalThis.SPARE = null; vm.runInThisContext(fs.readFileSync(new URL("../../../public/home/x-frame/spare.js", import.meta.url), "utf8"));
const [out, W, H, every = .5, columns = 4, notch = 0] = [process.argv[2], ...process.argv.slice(3).map(Number)], e = { t: 0, r: notch, b: notch ? 21 : 0, l: notch }, v = LIGHT.layout(W, H, e), p = new PILOT.Pilot(314), s = p.d.s, files = [];
p.finish(Float64Array.from(SPARE)); p.route(v.lap); p.breath = v.breath; p.hop = 3; while (p.mode !== "lap") p.step();
for (let t = 0, next = 0; p.mode !== "hover"; t += .02) { if (t >= next - 1e-6) { next += every; const f = `${out}.${files.length}.png`; save(f, svg(W, H, { x: s[0], y: s[1], z: s[2], R: p.d.R.slice(), spin: p.spin, speed: s.slice(13, 17) }, 1, e)); files.push("-label", `${t.toFixed(1)} ${p.mode}`, f); } p.step(); }
execFileSync("magick", ["montage", ...files, "-geometry", `${W > H ? 480 : 260}x+4+4`, "-tile", columns + "x", out]); files.filter(f => f.endsWith(".png")).forEach(f => fs.unlinkSync(f));
