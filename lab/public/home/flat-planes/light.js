// The last minute of the sun, seen from above. The plain already lies in the shade, and only what stands above the evening still burns.
(() => {
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
// Ground in the shade, from where the sky still glows (0) to the night (1). Tops in the sun, from the first letter to the last.
const LAND = [[0, "#FFAA70"], [.11, "#F27B62"], [.27, "#B94D6D"], [.44, "#7D3672"], [.63, "#4C286A"], [.83, "#2C1F5B"], [1, "#1A1546"]].map(([v, c]) => [v, rgb(c)]);
const TOP = [[0, "#FFE2A8"], [.5, "#FFC085"], [1, "#FF976A"]].map(([v, c]) => [v, rgb(c)]);
const WALL = [rgb("#F0505C"), rgb("#FF8248")], ROSE = rgb("#F58C86"), PALE = .8, AIR = .15, DUSK = .2;
// Where the glow is and where the night, in shares of the window; and the two ends of the row of tops.
const GLOW = { wide: [-.05, -.12, 1.02, 1.02], tall: [-.22, -.05, 1.18, 1.0] }, ALONG = { wide: [0, .15, 1, .8], tall: [0, .1, 1.2, .95] };
const ramp = (t, v) => { let i = 1; while (i < t.length - 1 && t[i][0] < v) i++; return mix(t[i - 1][1], t[i][1], clamp((v - t[i - 1][0]) / (t[i][0] - t[i - 1][0]))); };
const line = (u, v, [a, b, c, d]) => clamp(((u - a) * (c - a) + (v - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2));

// What a side is made of: kind (0 land, 1 cliff, 2 top of a letter, 3 top of a mesa), tone (its place between glow and night: its own for the land, for a mesa that of the ground it stands on, for a cliff a little darker), and how squarely it faces the sun.
// A cliff towards us is only a little darker than the land, else every letter gets an outline.
function side(kind, tone, n, steep, sun) {
  const face = n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2], l = Math.hypot(n[0], n[1]) || 1, x = n[0] / l;
  return [kind, tone + smooth(steep / 3) * (x > 0 ? .12 + .16 * x : .12 + .05 * x), face];
}
// The ink of a point: q as above with the lamp of its letter, p its place in the land, evening the height of the shade there, dusk how late it is (0 to 1): the land sinks a little deeper into the night while the evening rises. The shader in draw.js says the same.
function ink([kind, tone, face, lamp], u, v, p, L, evening, sunny, soft = 1, dusk = 1) {
  const g = line(u, v, GLOW[L.tall ? "tall" : "wide"]), t = Math.min(1, tone + (g - tone) * AIR), c = ramp(LAND, t + DUSK * dusk * t * (1 - t));
  if (kind === 0) return c;
  if (kind === 1) return sunny && face > 0 && p[2] > evening ? mix(c, mix(WALL[0], WALL[1], clamp(face * 1.15)), lamp) : c;
  return mix(mix(c, ROSE, PALE), ramp(TOP, kind === 2 ? smooth(line(u, v, ALONG[L.tall ? "tall" : "wide"])) : .5 + .5 * g), kind === 2 ? lamp : clamp((p[2] - evening) / soft + .5));
}
globalThis.LIGHT = { LAND, TOP, WALL, ROSE, PALE, AIR, DUSK, GLOW, ALONG, ramp, line, side, ink, mix, clamp, smooth, rgb };
})();
