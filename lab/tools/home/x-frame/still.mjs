// Stills without a browser: runs light.js with a canvas that writes SVG, and lets sips make a PNG of it.
//   node still.mjs out.png W H [x y z leanx leany yaw]
import fs from "node:fs"; import vm from "node:vm"; import { execFileSync } from "node:child_process";
const D = new URL("../../../public/home/x-frame/", import.meta.url); for (const f of ["fly.js", "letters.js", "light.js"]) vm.runInThisContext(fs.readFileSync(new URL(f, D), "utf8"));
export function svg(W, H, pose, scale = 1, links) {
  let out = "", defs = "", d = "", id = 0; const open = [0], n = v => v.toFixed(2); let pts = 0;
  const c = { fillStyle: "", strokeStyle: "", globalAlpha: 1, lineWidth: 1, beginPath() { d = ""; pts = 0; }, moveTo(x, y) { d += `M${n(x)} ${n(y)}`; pts++; }, lineTo(x, y) { d += (pts++ ? "L" : "M") + `${n(x)} ${n(y)}`; }, closePath() { d += "Z"; },
    arc(x, y, r) { d += `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`; }, fill() { out += `<path d="${d}" fill="${c.fillStyle}" opacity="${c.globalAlpha}"/>`; }, stroke() { out += `<path d="${d}" fill="none" stroke="${c.strokeStyle}" stroke-width="${c.lineWidth}"/>`; },
    fillRect(x, y, w, h) { out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c.fillStyle}"/>`; }, save() { open.push(0); }, restore() { out += "</g>".repeat(open.pop()); }, clip() { defs += `<clipPath id="c${++id}"><path d="${d}"/></clipPath>`; out += `<g clip-path="url(#c${id})">`; open[open.length - 1]++; } };
  const v = LIGHT.layout(W, H, { t: 0, r: 0, b: 0, l: 0 }); if (links) links(c, v, 1); LIGHT.draw(c, v, pose); if (links) links(c, v);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${out}</svg>`;
}
export function pose(x = 0, y = 0, z = .12, lx = 0, ly = 0, yaw = 0, speed = .67) { const a = Math.hypot(lx, ly), q = [Math.cos(a / 2), a ? Math.sin(a / 2) * -ly / a : 0, a ? Math.sin(a / 2) * lx / a : 0, 0], R = new Float64Array(9); const c = Math.cos(yaw / 2), s = Math.sin(yaw / 2); FLY.rotation([q[0] * c, q[1] * c + q[2] * s, q[2] * c - q[1] * s, q[0] * s], 0, R); return { x, y, z, R, speed: [speed, speed, speed, speed], spin: [.6, 2.2, .9, 2.6] }; }
export function save(file, text) { fs.writeFileSync(file + ".svg", text); execFileSync("sips", ["-s", "format", "png", file + ".svg", "--out", file], { stdio: "ignore" }); fs.unlinkSync(file + ".svg"); }
if (process.argv[2] && import.meta.url.endsWith(process.argv[1].split("/").pop())) { const [out, W, H, ...p] = process.argv.slice(2); save(out, svg(+W, +H, pose(...p.map(Number)), +W < 500 ? 2 : 1)); }
