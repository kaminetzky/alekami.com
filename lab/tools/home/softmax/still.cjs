// Prints the poster without a browser, from the page's own code: node still.cjs out.png 1440x900 [share of the learning] [seed] [heat]
const fs = require("fs"), vm = require("vm"), path = require("path"), { execFileSync } = require("child_process");
const D = path.join(__dirname, "../../../public/home/softmax/");
const load = names => { const box = vm.createContext({ Math, Float32Array, Int8Array, Array, Number }); vm.runInContext(names.map(f => fs.readFileSync(D + f, "utf8")).join("\n") + "\nthis.all = { createModel, V, N, CHARS, TEXT, INK, layout, paint, word, glyph }", box); return box.all; };
const P = load(["model.js", "letters.js", "poster.js"]);
class Svg {
  constructor(w, h) { this.w = w; this.h = h; this.o = []; this.d = ""; }
  beginPath() { this.d = ""; } moveTo(x, y) { this.d += `M${x.toFixed(2)} ${y.toFixed(2)}`; } lineTo(x, y) { this.d += `L${x.toFixed(2)} ${y.toFixed(2)}`; } closePath() { this.d += "Z"; }
  bezierCurveTo(...a) { this.d += "C" + a.map(v => v.toFixed(2)).join(" "); }
  fill() { this.o.push(`<path fill-opacity="${this.globalAlpha ?? 1}" fill="${this.fillStyle}" d="${this.d}"/>`); }
  fillRect(x, y, w, h) { this.o.push(`<path fill="${this.fillStyle}" d="M${x.toFixed(2)} ${y.toFixed(2)}h${w.toFixed(2)}v${h.toFixed(2)}h${(-w).toFixed(2)}z"/>`); }
  save(png) { const f = png.replace(/\.\w+$/, ".svg"); fs.writeFileSync(f, `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}">${this.o.join("")}</svg>`); execFileSync("sips", ["-s", "format", "png", f, "--out", png], { stdio: "ignore" }); fs.unlinkSync(f); }
}
function probs(m, heat = () => 0) {
  const p = new Float32Array(P.N * P.V);
  for (let n = 0; n < P.N; n++) { let top = -1e9, s = 0; const T = 1 + heat(n), o = n * P.V; for (let v = 0; v < P.V; v++) top = Math.max(top, m.logits[o + v]); for (let v = 0; v < P.V; v++) s += p[o + v] = Math.exp((m.logits[o + v] - top) / T); for (let v = 0; v < P.V; v++) p[o + v] /= s; }
  return p;
}
function still(file, W, H, px, share, seed = 7, heat, safe = { left: 0, right: 0, bottom: 0 }) {
  let end = 0; { const q = P.createModel(seed); while (q.sure < .9) q.step(); end = q.steps; }
  const m = P.createModel(seed); while (m.steps < share * end) m.step();
  const c = new Svg(W * px, H * px), L = P.layout(W * px, H * px, px, safe);
  c.fillStyle = P.INK.night; c.fillRect(0, 0, W * px, H * px); P.paint(c, L, probs(m, heat));
  const stem = Math.min(...L.links.map((l, i) => P.word.stem(i ? "GITHUB" : "LINKEDIN", l.w, l.h, l.g)));
  L.links.forEach((l, i) => { c.fillStyle = P.INK.mint; c.fillRect(i ? l.x : 0, l.y, l.w + l.bleed, l.h); c.o.push(`<path transform="translate(${l.x} ${l.y})" fill="${P.INK.night}" d="${P.word(i ? "GITHUB" : "LINKEDIN", l.w, l.h, l.g, stem)}"/>`); });
  c.save(file);
}
module.exports = { P, still, probs };
if (require.main === module) { const [f, size, share = 1, seed = 7, heat = 0] = process.argv.slice(2), [w, h, px = 1] = size.split("x").map(Number); still(f, w, h, px, +share, +seed, n => heat * Math.exp(-((n - 7) ** 2) / 3)); }
