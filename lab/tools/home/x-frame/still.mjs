// Stills without a browser: runs light.js with a canvas that writes SVG, and lets sips make a PNG of it.
//   node still.mjs out.png W H [x y z leanx leany yaw]                         one pose
//   node still.mjs out.png W H fly 0.2,5,9 [seed] [columns]                    a contact sheet of the opening, flown by the real network
// FROM=/some/folder takes the page from there, to compare with an older version.
import fs from "node:fs"; import vm from "node:vm"; import { execFileSync } from "node:child_process"; import { pathToFileURL } from "node:url";
const D = process.env.FROM ? pathToFileURL(process.env.FROM + "/") : new URL("../../../public/home/x-frame/", import.meta.url), n2 = v => v.toFixed(2);
globalThis.Path2D = class { constructor() { this.d = ""; } moveTo(x, y) { this.d += `M${n2(x)} ${n2(y)}`; } lineTo(x, y) { this.d += `L${n2(x)} ${n2(y)}`; } closePath() { this.d += "Z"; } rect(x, y, w, h) { this.d += `M${x} ${y}h${w}v${h}h${-w}Z`; } };
for (const f of ["fly.js", "learn.js", "letters.js", "light.js", "pilot.js"]) vm.runInThisContext(fs.readFileSync(new URL(f, D), "utf8"));
export function svg(W, H, pose, scale = 1, e = { t: 0, r: 0, b: 0, l: 0 }) {
  let out = "", defs = "", id = 0, path = new Path2D(); const open = [0];
  const c = { fillStyle: "", strokeStyle: "", globalAlpha: 1, lineWidth: 1, beginPath() { path = new Path2D(); }, moveTo(x, y) { path.moveTo(x, y); }, lineTo(x, y) { path.d ? path.lineTo(x, y) : path.moveTo(x, y); }, closePath() { path.closePath(); },
    arc(x, y, r) { path.d += `M${n2(x - r)} ${n2(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`; }, fill(p, rule) { if (typeof p === "string" || !p) p = path; out += `<path d="${p.d}" fill="${c.fillStyle}"${rule ? ` fill-rule="${rule}"` : ""}${c.globalAlpha < 1 ? ` opacity="${c.globalAlpha}"` : ""}/>`; }, stroke() { out += `<path d="${path.d}" fill="none" stroke="${c.strokeStyle}" stroke-width="${c.lineWidth}"/>`; },
    save() { open.push(0); }, restore() { out += "</g>".repeat(open.pop()); }, clip() { defs += `<clipPath id="c${++id}"><path d="${path.d}"/></clipPath>`; out += `<g clip-path="url(#c${id})">`; open[open.length - 1]++; } };
  const v = LIGHT.layout(W, H, e); LIGHT.draw(c, v, pose);
  v.words.forEach((l, i) => { const b = v.links[i], x = b.x + v.pad, y = b.y + (b.h - v.cap) / 2; c.fillStyle = "#230d36"; c.beginPath(); for (const g of l.letters) for (const p of g.parts) { for (let j = 0; j < p.length; j += 2) c[j ? "lineTo" : "moveTo"](x + (g.x + p[j]) * v.cap, y + p[j + 1] * v.cap); c.closePath(); } c.fill(); });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${out}</svg>`;
}
export function pose(x = 0, y = 0, z = .122, lx = 0, ly = 0, yaw = 0, speed = .67) { const a = Math.hypot(lx, ly), q = [Math.cos(a / 2), a ? Math.sin(a / 2) * -ly / a : 0, a ? Math.sin(a / 2) * lx / a : 0, 0], R = new Float64Array(9); const c = Math.cos(yaw / 2), s = Math.sin(yaw / 2); FLY.rotation([q[0] * c, q[1] * c + q[2] * s, q[2] * c - q[1] * s, q[0] * s], 0, R); return { x, y, z, R, speed: [speed, speed, speed, speed], spin: [.6, 2.2, .9, 2.6] }; }
export function save(file, text) { fs.writeFileSync(file + ".svg", text); execFileSync("sips", ["-s", "format", "png", file + ".svg", "--out", file], { stdio: "ignore" }); fs.unlinkSync(file + ".svg"); }
export function sheet(out, W, H, times, seed = 314, columns = 3, wide = W > H ? 640 : 300) {
  const s = new School(seed), p = new PILOT.Pilot(seed), v = LIGHT.layout(W, H, { t: 0, r: 0, b: 0, l: 0 }), files = []; p.route(v.lap); p.breath = v.breath;
  for (let i = 0; i <= 900; i++) { if ([0, 25, 90].includes(i)) p.brains.push(s.w.slice()); if (i < 900) s.step(900); } p.finish(s.w);
  let t = 0; for (const at of times) { while (t < at - 1e-6) { p.step(); t += FLY.DT; } const q = p.d.s, f = `${out}.${files.length}.png`; save(f, svg(W, H, { x: q[0], y: q[1], z: q[2], R: p.d.R.slice(), spin: p.spin, speed: q.slice(13, 17) })); files.push("-label", `${at}s ${p.mode}`, f); }
  execFileSync("magick", ["montage", ...files, "-geometry", `${wide}x+5+5`, "-tile", columns + "x", out]); files.filter(f => f.endsWith(".png")).forEach(f => fs.unlinkSync(f));
}
if (process.argv[2] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const [out, W, H, ...p] = process.argv.slice(2);
  if (p[0] === "fly") sheet(out, +W, +H, p[1].split(",").map(Number), +p[2] || 314, +p[3] || 3); else save(out, svg(+W, +H, pose(...p.map(Number)), +W < 500 ? 2 : 1));
}
