// The sheet: where the columns stand, and how one set of probabilities is printed. Everything here is in device pixels.
const INK = { night: "#0b0720", blue: "#6f9dff", pink: "#ff4c9a", cream: "#ffeed6", mint: "#4affc3" };

// How much room a character wants, in units. A column is as wide as its likely letters want, so the name spaces itself out as it is learned.
const ROOM = (() => { const wide = { A: 1.08, C: 1, E: .92, F: .88, I: .64, J: .9, K: 1.08, L: .86, M: 1.36, N: 1.08, T: .96, W: 1.4, X: 1.08, Y: 1.06, Z: .96, " ": .72 }; return Float32Array.from(CHARS, c => wide[c] || 1); })();
const NAME = Int8Array.from(TEXT, c => CHARS.indexOf(c));

// W, H: the window. safe: what the phone keeps for itself at each side. One storey, or two on an upright screen, and the hem with the links.
function layout(W, H, px, safe) {
  const tall = W < H * .82, left = Math.round(safe.left * px), right = Math.round(safe.right * px), foot = Math.round(safe.bottom * px);
  const inner = W - left - right, line = (from, to, y, h) => {
    let sum = 0; for (let n = from; n < to; n++) sum += ROOM[NAME[n]];
    const unit = inner / sum, s = Math.round(unit * .38), g = Math.max(1, Math.round(unit * .05)), edge = [left];
    for (let n = from; n < to; n++) edge.push(edge[n - from] + ROOM[NAME[n]] * unit);
    return { from, to, x: left, w: inner, y, h, s, t: Math.round(s * .92), g, edge: edge.map(Math.round) };
  };
  const least = 56 * px, hem = Math.round(Math.max(least, Math.min(H * (tall ? .092 : .107), W * .2))), base = H - foot - hem;
  const upper = Math.round(base * .44), lines = tall ? [line(0, 4, 0, upper), line(5, 15, upper, base - upper)] : [line(0, 15, 0, base)];
  // The links stand under whole columns: under ALEX, or under KAMI, and under ZKY. So both words get letters of the same width.
  const last = lines[lines.length - 1], e = last.edge, n = e.length - 1, links = [[e[0], e[4]], [e[n - 3], e[n]]].map(([x0, x1], i) => ({ x: x0, y: base, w: x1 - x0, h: hem, g: last.g + Math.round(2 * px) }));
  links[0].bleed = left; links[1].bleed = right;
  return { W, H, px, left, right, lines, links, base };
}

// prob: 15 rows of 27 probabilities. Bands are laid down from top to bottom, each one a little too long, so that no seam can open.
function paint(ctx, plan, prob) {
  for (const L of plan.lines) {
    let sum = 0, at = L.x; const count = L.to - L.from, wide = paint.wide;
    for (let n = L.from; n < L.to; n++) { let a = 0, b = 0; for (let v = 0, o = n * V; v < V; v++) { const q = prob[o + v] * prob[o + v]; a += q * ROOM[v]; b += q; } sum += wide[n] = a / b; }
    for (let k = 0; k < count; k++) {
      const n = L.from + k, x0 = Math.round(at), x1 = k === count - 1 ? L.x + L.w : Math.round(at += wide[n] / sum * L.w);
      const f0 = k ? x0 : 0, f1 = k === count - 1 ? plan.W : x1; let y = L.y;
      for (let v = 0; v < V; v++) {
        const h = prob[n * V + v] * L.h, right = v === NAME[n], dark = (v + n) & 1;
        if (h < .02) { y += h; continue; }
        ctx.fillStyle = right ? INK.pink : dark ? INK.night : INK.blue;
        ctx.fillRect(f0, y, f1 - f0, Math.min(h + 1, L.y + L.h - y));
        const plain = Math.min(1, (h / plan.px - 2.5) / 4); // in the thinnest slivers the letter goes over into the plain stripe
        if (v < V - 1 && plain > 0) {
          const g = Math.min(L.g, h * .09);
          ctx.globalAlpha = plain;
          ctx.fillStyle = right ? INK.cream : dark ? INK.blue : INK.night;
          ctx.beginPath(); glyph(ctx, CHARS[v], x0 + L.g, y + g, x1 - x0 - 2 * L.g, h - 2 * g, L.s, L.t); ctx.fill(); ctx.globalAlpha = 1;
        }
        y += h;
      }
    }
  }
}
paint.wide = new Float32Array(N);

// Sets a word so that it fills its field exactly, in the same letters. Returns the path for an svg, in the units of the field.
const SPAN = { I: 0, N: 1.06, K: 1.08, D: 1, G: 1, H: 1.02, U: 1, T: .96, B: 1, L: .84, E: .88 };
function measure(text, w, g) { let units = 0, stems = 0; for (const c of text) { units += SPAN[c]; stems += c === "I"; } const gap = Math.max(g * 1.3, w * .012); return { units, stems, gap, free: w - 2 * g - gap * (text.length - 1) }; }
function word(text, w, h, g, s) {
  let d = ""; const f = v => +v.toFixed(2), pen = { moveTo: (x, y) => d += `M${f(x)} ${f(y)}`, lineTo: (x, y) => d += `L${f(x)} ${f(y)}`, bezierCurveTo: (...a) => d += "C" + a.map(f).join(" "), closePath: () => d += "Z" };
  const m = measure(text, w, g), u = (m.free - m.stems * s) / m.units;
  let x = g; for (const c of text) { const k = c === "I" ? s : SPAN[c] * u; glyph(pen, c, x, g, k, h - 2 * g, s, s * .92); x += k + m.gap; }
  return d;
}
// The heaviest stroke with which the word still fits. The links share the lighter of their two.
word.stem = (text, w, h, g) => { const m = measure(text, w, g); return Math.min(m.free / (m.units / .37 + m.stems), h * .27); };
if (typeof module !== "undefined") module.exports = { INK, layout, paint, word };
