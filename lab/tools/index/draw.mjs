// Draws all the line drawings of the index page on one sheet, to look at them without opening a browser.
//   node lab/tools/index/draw.mjs <out.svg> [name ...]
import fs from "node:fs";
import { DRAWINGS, trace, write } from "../../public/line.js";
const [out, ...only] = process.argv.slice(2), names = only.length ? only : Object.keys(DRAWINGS), cols = names[0] in DRAWINGS ? Math.min(3, names.length) : 1, W = names[0] in DRAWINGS ? 260 : 760, H = 215;
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.max(cols * W, Math.ceil(names.length / cols) * H)}" height="${Math.max(cols * W, Math.ceil(names.length / cols) * H)}"><rect width="100%" height="100%" fill="#f4efe4"/>`;
names.forEach((n, i) => {
  const x = i % cols * W + 30, y = Math.floor(i / cols) * H + 190;
  for (const p of trace(DRAWINGS[n] || write(n).text)) {
    s += `<polyline points="${p.map(q => (x + q[0]).toFixed(1) + "," + (y - q[1]).toFixed(1)).join(" ")}" style="fill:none;stroke:#1b1f4a;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round"/>`;
  }
  s += `<text x="${x}" y="${y + 26}" font-family="Helvetica" font-size="13" fill="#777">${n}</text>`;
});
fs.writeFileSync(out, s + "</svg>");
