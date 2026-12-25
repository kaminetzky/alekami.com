// The other shape: a small jet seen from above, nose up, in even rows of lamps like the letters. One unit is the distance between
// two lamps. n: units from the nose to the tail. Lamps: [x, y, colour], colour 1 red, 2 green, for the lights at the wing tips.
export function jet(n) {
  const k = n / 100, out = [], free = (x, y, d) => out.every(q => Math.hypot(q[0] - x, q[1] - y) >= d);
  const add = (x, y, c = 0, d = .86) => { if (!free(x, y, d) || x > .01 && x < d / 2) return; out.push([x, y, c]); if (x > .01) out.push([-x, y, c && 3 - c]); };
  // rows from a to b beside each other, the first one along the leading edge, as many as fit in front of the trailing edge c to d
  const panel = (a, b, c, d) => {
    const w = b[0] - a[0], m = Math.round(Math.hypot(w, b[1] - a[1])), step = Math.hypot(w, b[1] - a[1]) / w, back = x => c[1] + (d[1] - c[1]) * (x - c[0]) / (d[0] - c[0]);
    for (let i = m; i >= 0; i--) { const x = a[0] + w * i / m; add(x, back(x), 0, .8); }
    for (let r = 0; r < 40; r++) for (let i = m; i >= 0; i--) { const x = a[0] + w * i / m, y = a[1] + (b[1] - a[1]) * i / m - r * step; if (r === 0 || y > back(x) + .8) add(x, y, 0, r ? .92 : .6); }
  };
  const half = Math.max(1, Math.round(4.7 * k)), wide = y => half * (y > .8 * n ? Math.sqrt(Math.max(0, 1 - ((y - .8 * n) / (.2 * n)) ** 2)) : y < .2 * n ? .35 + .65 * y / (.2 * n) : 1);
  for (let x = 0; x <= half; x++) for (let y = 0; y <= n; y++) if (x <= wide(y) + .15) add(x, y);                                      // the body
  const at = (x, y) => [x * k, y * k], root = half + 1;
  panel([root, 61 * k], at(47, 33), [root, 37 * k], at(47, 28));                                                                 // wings
  panel([half * .6 + 1, 13 * k], at(18.5, 2.5), [half * .4 + 1, 3 * k], at(18.5, -2));                                           // tail
  for (let x = 0; x < 3; x++) for (let y = 0; y < 14 * k; y++) add(root + 1 + x, 19 * k + y + (x === 1 ? .5 : 0));                      // engines
  const low = Math.min(...out.map(p => p[1])), high = Math.max(...out.map(p => p[1])), tip = Math.max(...out.map(p => p[0]));
  for (const p of out) { if (Math.abs(p[0]) > tip - 1.3) p[2] = p[0] < 0 ? 1 : 2; p[1] -= (low + high) / 2; }
  return out;
}
