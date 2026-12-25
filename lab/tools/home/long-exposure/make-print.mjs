// Writes three things into index.html: the plain print of the picture (SVG, there before JavaScript runs and instead of it
// where there is no WebGL), with the same lettering and the same far shore as the real one, and the icon, which is the A.
//   node lab/tools/home/long-exposure/make-print.mjs
import fs from "node:fs";
import { write, strings } from "../../../public/home/long-exposure/name.js";
import { place } from "../../../public/home/long-exposure/place.js";
import { shore } from "../../../public/home/long-exposure/shore.js";
const r = (x, d = 0) => String(Math.round(x * 10 ** d) / 10 ** d).replace(/^(-?)0\./, "$1.");
const pair = (a, d) => a.map(v => r(v, d)).join(" ").replace(/ -/g, "-");

// Knots to a path. bend() moves a point into place; where the lamp is turned down there is no line.
const path = (words, bend, d = 0) => {
  let out = "", last = null;
  for (const seg of strings(write(words).knots)) {
    if (seg.dim > 0) { last = null; continue; }
    const q = seg.map(([x, y]) => pair(bend(x, y), d)); if (last !== q[0]) out += `M${q[0]}`;
    out += `C${q.slice(1).join(" ")}`.replace(/ -/g, "-"); last = q[3];
  }
  return out;
};
// The upper edge of one channel of the shore's mask, with only the points that matter (Douglas and Peucker).
const outline = (m, ch, up, far) => {
  const pts = []; for (let x = 0; x < m.w; x++) { let y = 0; while (y < m.h - 1 && m.data[2 * (y * m.w + x) + ch] < 128) y++; pts.push([x, Math.min(y, up)]); }
  const keep = (a, b) => { let worst = 0, k = 0; const [x0, y0] = pts[a], [x1, y1] = pts[b]; for (let i = a + 1; i < b; i++) { const d = Math.abs(pts[i][1] - y0 - (y1 - y0) * (pts[i][0] - x0) / (x1 - x0)); if (d > worst) { worst = d; k = i; } } return worst > far ? [...keep(a, k), ...keep(k, b)] : [pts[b]]; };
  return `M0 ${up}V${pts[0][1]}L${keep(0, pts.length - 1).map(q => q.join(" ")).join(" ")}V${up}Z`;
};
const land = (W, H, name) => { const p = place(W, H), m = shore(p, 1), up = p.horizon - m.top; return `<svg class="shore ${name}" viewBox="0 0 ${m.w} ${up}" preserveAspectRatio="none" aria-hidden="true"><path class="hills" d="${outline(m, 1, up, .8)}"/><path d="${outline(m, 0, up, 1.6)}"/></svg>`; };

const wide = place(1440, 900), tall = place(390, 844), up = ([x, y]) => [x, -y], over = 34 + 332 * Math.tan(17 * Math.PI / 180);
const letters = (name, box, d) => `<svg class="print ${name}" viewBox="${box}" aria-hidden="true"><path id="${name}" d="${d}"/><use class="water" href="#${name}" transform="translate(0 469) scale(1 -1)"/></svg>`;
const print = [
  land(1440, 900, "wide"), land(390, 844, "tall"),
  letters("wide", "-28 -330 1669 1130", path("Alex Kaminetzky", (x, y) => up(wide.bend(x, y)))),
  letters("tall", "-58 -624 1214 1720", path("Alex", (x, y) => { const [a, b] = tall.bend(x, y); return [a + over, -b - 332]; }) + path("Kaminetzky", (x, y) => up(tall.bend(x, y)))),
].join("\n");

const A = path("A", (x, y) => [32 + (x + y * .24 - 78) * .172, 53 - y * .162], 1);
const icon = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><path fill='#0c2d52' d='M0 0h64v64H0z'/><path fill='#c97a48' d='M0 58h64v6H0z'/><path d='${A}' fill='none' stroke='#ffe9c6' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/></svg>`).replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/%2C/g, ",")}">`;

const file = new URL("../../../public/home/long-exposure/index.html", import.meta.url), put = (html, mark, text) => html.replace(new RegExp(`<!-- ${mark} -->[\\s\\S]*<!-- /${mark} -->`), () => `<!-- ${mark} -->\n${text}\n<!-- /${mark} -->`);
fs.writeFileSync(file, put(put(fs.readFileSync(file, "utf8"), "print", print), "icon", icon));
console.log("print", print.length, "characters, icon", icon.length);
