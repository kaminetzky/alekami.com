// Runs the page's own code without a browser: the model, the letters and the poster, out of the script in index.html.
const fs = require("fs"), vm = require("vm"), path = require("path"), { execFileSync } = require("child_process");
const html = fs.readFileSync(process.env.PAGE || path.join(__dirname, "../../../public/home/softmax/index.html"), "utf8");
function load(edit = s => s) {
  const code = edit(html.match(/<script id="code">([\s\S]*?)<\/script>/)[1]), box = vm.createContext({ Math, Float32Array, Int8Array, Int32Array, Uint8Array, Array, Number });
  vm.runInContext(code + "\nthis.all = { createModel, pace, softmax, heatFor, SURE, COOL, V, N, CHARS, TEXT, NAME, ROOM, INK, layout, ground, edges, column, word, glyph }", box); return box.all;
}
// A canvas that writes an svg.
class Svg {
  constructor(w, h) { this.w = w; this.h = h; this.o = []; this.d = ""; }
  beginPath() { this.d = ""; } moveTo(x, y) { this.d += `M${x.toFixed(2)} ${y.toFixed(2)}`; } lineTo(x, y) { this.d += `L${x.toFixed(2)} ${y.toFixed(2)}`; } closePath() { this.d += "Z"; }
  bezierCurveTo(...a) { this.d += "C" + a.map(v => v.toFixed(2)).join(" "); }
  rect() {} clip() {} restore() {}
  fill() { this.o.push(`<path fill="${this.fillStyle}" d="${this.d}"/>`); }
  fillRect(x, y, w, h) { this.o.push(`<path fill="${this.fillStyle}" d="M${x.toFixed(2)} ${y.toFixed(2)}h${w.toFixed(2)}v${h.toFixed(2)}h${(-w).toFixed(2)}z"/>`); }
  save(png) { if (!png) return; const f = png.replace(/\.\w+$/, ".svg"); fs.writeFileSync(f, `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}">${this.o.join("")}</svg>`); execFileSync("sips", ["-s", "format", "png", f, "--out", png], { stdio: "ignore" }); fs.unlinkSync(f); }
}
// Prints one state. z: logits. calm: their temperature, 1 while it learns. keep: { column: share } for letters in doubt. heat: how much warmer each column is, as by a hand.
function print(P, file, W, H, px, z, { keep = {}, heat = () => 0, still = true, calm = still ? P.COOL : 1, safe = { left: 0, right: 0, top: 0, bottom: 0 } } = {}) {
  const c = new Svg(W * px, H * px), plan = P.layout(W * px, H * px, px, safe), rest = new Float32Array(P.N * P.V), prob = new Float32Array(P.N * P.V), e = new Int32Array(P.N + 1);
  for (let n = 0; n < P.N; n++) P.softmax(z, n, calm + heat(n), rest); prob.set(rest);
  for (const n in keep) P.softmax(z, +n, P.COOL + P.heatFor(z, +n, keep[n], new Float32Array(prob.length)), prob);
  P.ground(c, plan);
  for (const L of plan.lines) { P.edges(L, rest, e); const m = L.to - L.from; for (let k = 0; k < m; k++) P.column(c, plan, L, L.from + k, e[k], e[k + 1], k ? e[k] : 0, k === m - 1 ? plan.W : e[k + 1], prob, still); }
  const words = ["LINKEDIN", "GITHUB"], stem = Math.min(...plan.links.map((l, i) => P.word.stem(words[i], l.w, l.h, l.g)));
  plan.links.forEach((l, i) => { c.o.push(`<path transform="translate(${l.x} ${l.y})" fill="${P.INK.night}" d="${P.word(words[i], l.w, l.h, l.g, stem)}"/>`); });
  c.save(file); return plan;
}
// The opening as the page plays it, 60 frames a second. Calls see(t, z, model) after every frame, returns the seconds until it knows the name.
function play(P, seed, see = () => {}, HOLD = .14) {
  const m = P.createModel(seed), z = new Float32Array(m.logits); let owed = 0, t = 0;
  for (; t < 20; ) { t += 1 / 60; if (t > HOLD && m.sure < P.SURE) { owed = Math.min(owed + P.pace(m) / 60, 6); while (owed >= 1 && m.sure < P.SURE) { m.step(); owed--; } } for (let i = 0; i < z.length; i++) z[i] += (m.logits[i] - z[i]) * (1 - Math.exp(-1 / 60 / .07)); see(t, z, m); if (m.sure >= P.SURE) break; }
  return { t, model: m };
}
module.exports = { load, print, play, Svg };
