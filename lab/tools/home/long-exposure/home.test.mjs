// The way home from everywhere in the picture, also from behind the jetty and from right above it: never in the water, never through
// the wood, never far from the place where it stands, and how much it leans.
//   node lab/tools/home/long-exposure/home.test.mjs
const P = "../../../public/home/long-exposure/"; const { place } = await import(P + "place.js"), F = await import(P + "flights.js"), { take } = await import(P + "shelf.js");
const g = take("last").g, med = a => { a = [...a].sort((x, y) => x - y); return `${a[a.length >> 1].toFixed(2)}/${a[Math.floor(a.length * .95)].toFixed(2)}/${a.at(-1).toFixed(2)}`; };
for (const [W, H] of [[1440, 900], [390, 844], [844, 390], [2560, 1080]]) {
  const p = place(W, H), all = []; 
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 24; j++) {
    const x = (i / 40 * W - p.jetty) / p.S, y = Math.max(x < .2 ? .45 : .32, (p.axis - j / 24 * p.horizon) / p.S), c = F.home(p, x, y), h = F.flight(g, c, 1 + i * 41 + j, { start: [x, y, 0, 0, 0, 0] });
    let low = 9, wood = 9, a = 0, b = 0; for (let k = 0; k < h.n; k++) { const X = h.log[5 * k], Y = h.log[5 * k + 1], l = Math.abs(h.log[5 * k + 2]) * 57.3; low = Math.min(low, Y); if (X < .1 && k < h.n - 70) wood = Math.min(wood, Y); if (k < 90) a = Math.max(a, l); else b = Math.max(b, l); }
    all.push({ x, y, t: c.n / 60, low, wood, a, b, wet: h.wet, off: Math.hypot(h.end[0] - F.HOME[0], h.end[1] - F.HOME[1]) });
  }
  const worst = [...all].sort((q, r) => r.t - q.t)[0], lw = [...all].sort((q, r) => q.low - r.low)[0], ww = [...all].sort((q, r) => q.wood - r.wood)[0], bw = [...all].sort((q, r) => r.b - q.b)[0];
  console.log(`${W}x${H} wet ${all.filter(q => q.wet).length} of ${all.length} | seconds ${med(all.map(q => q.t))} worst from ${worst.x.toFixed(1)},${worst.y.toFixed(1)} | lowest ${lw.low.toFixed(2)} from ${lw.x.toFixed(1)},${lw.y.toFixed(1)} | over the wood ${ww.wood.toFixed(2)} from ${ww.x.toFixed(1)},${ww.y.toFixed(1)} | lean first ${med(all.map(q => q.a))} rest ${med(all.map(q => q.b))} from ${bw.x.toFixed(1)},${bw.y.toFixed(1)} | off ${med(all.map(q => q.off))}`);
}
