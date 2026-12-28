// Draws the land once, as shapes, for browsers without WebGL2 or without scripts: node lab/tools/home/registration/sheet.cjs
// The same place and the same crops as in the first picture of the page. The browser stretches it over the land.
const fs = require("fs"), path = require("path"), S = require("./still.cjs");
const p = S.page({ W: 1440, H: 900, reduced: true }), v = p.shot.view, L = p.state.L, [x0, , x1, y1] = L.frame, [mx, my] = L.mid, W = Math.round(x1 - x0), H = Math.round(y1 - my), FIELD = 2640;
const F = L.focus, high = v.high, put = (g, h) => [mx - x0 + (h - v.pos[1]) / (g - v.pos[0]) * F, high / (g - v.pos[0]) * F], r = n => +n.toFixed(1);      // ground to paper
const inks = [[], [], []], FAR = 9;
const poly = pts => "M" + pts.map(q => q.map(r).join(" ")).join("L") + "Z";
for (let a = 0; a < FAR; a++) for (let b = -16; b < 16; b++) {
  const near = 200, g0 = Math.max(near, a * FIELD + 40), g1 = (a + 1) * FIELD - 14, h0 = b * FIELD + (b & 1 ? 14 : 46), h1 = (b + 1) * FIELD - (b & 1 ? 46 : 14), box = [[g0, h0], [g0, h1], [g1, h1], [g1, h0]];
  if (!box.some(q => { const [x, y] = put(...q); return x > 0 && x < W && y < H * 1.9; }) || put(g1, 0)[1] > H) continue;
  S.crop(a + v.cell[0], b + v.cell[1]).forEach((crop, i) => {
    if (crop === 1) inks[i].push(poly(box.map(q => put(...q))));
    if (crop === 5) for (let z = 0; z < 4; z++) inks[i].push(poly([[g0, h0 + z * 646], [g0, h0 + z * 646 + 323], [g1, h0 + z * 646 + 323], [g1, h0 + z * 646]].map(q => put(...q))));
    if (crop === 2) { const N = 40, c = (a * FIELD + 40 + g1) / 2, m = (h0 + h1) / 2; inks[i].push(poly(Array.from({ length: N }, (_, k) => put(Math.max(near, c + 1262 * Math.cos(k / N * 6.2832)), m + 1262 * Math.sin(k / N * 6.2832))))); }
  });
}
const edge = r(put(FAR * FIELD, 0)[1]), hex = ["#ffcc40", "#ff627a", "#2456b4"];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path fill="#f7f8f5" d="M0 0h${W}v${H}H0z"/><path fill="#f7c63e" d="M0 0h${W}v${edge}H0z"/>${inks.map((s, i) => `<path fill="${hex[i]}" style="mix-blend-mode:multiply" d="${s.join("")}"/>`).join("")}<path fill="#f7f8f5" d="M${W / 2} 0L${r(W / 2 + 7)} ${H}H${r(W / 2 - 7)}Z"/></svg>\n`;
fs.writeFileSync(path.join(__dirname, "../../../public/home/registration/sheet.svg"), svg); console.log(svg.length, "bytes");
