// The far shore: a low ridge with fir trees, as a mask. Drawn by hand into an array, so that it is the same everywhere.
import { dice } from "./drone.js";

// Returns { w, h, top, data }: two bytes for each pixel, how much of it is the ridge and how much the hills behind it.
export function shore(p, scale) {
  const u = p.tall ? Math.max(.62, p.W / 620) : p.size * .6 + p.W / 2600, up = Math.ceil(150 * u), w = Math.ceil(p.W * scale), h = Math.ceil((up + 3) * scale), data = new Uint8Array(w * h * 2), top = p.horizon - up, r = dice(12);
  const wave = (x, k, s) => Math.sin(x * k + s) + .55 * Math.sin(x * k * 2.3 + s * 2.1) + .3 * Math.sin(x * k * 5.1 + s * 3.7);
  const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const X = x => x / p.W, 
    // Behind the end of the jetty the shore runs out to a thin line, so that the drone stands there against the light.
    low = x => ease(p.tall ? .04 : .12, p.tall ? .09 : .15, X(x)) * ease(.40, p.tall ? .24 : .27, X(x)),
    land = x => { const l = low(x), y = u * (5 + 40 * ease(.3, 1.02, X(x)) + 7 * ease(.16, .02, X(x)) + (1.2 + 5 * ease(.3, .8, X(x))) * wave(X(x), 9, 1.7)); return y + (Math.max(1, .9 * u) - y) * l; };
  const far = x => u * (15 + 32 * Math.exp(-(((X(x) - .43) / .16) ** 2)) + 17 * Math.exp(-(((X(x) - .2) / .1) ** 2)) + 20 * ease(.6, 1, X(x)) + 2.6 * wave(X(x), 23, .4) + .8 * wave(X(x), 97, 2));
  const put = (px, py, cover, ch) => { if (px >= 0 && px < w && py >= 0 && py < h) { const i = 2 * (py * w + px) + ch; data[i] += (255 - data[i]) * cover; } };
  for (const [f, ch] of [[land, 0], [far, 1]]) for (let i = 0; i < w; i++) { const y = (up - f((i + .5) / scale)) * scale, j = Math.floor(y); put(i, j, 1 - (y - j), ch); for (let k = Math.max(0, j + 1); k < h; k++) data[2 * (k * w + i) + ch] = 255; }
  // A triangle, four by four samples to the pixel.
  let bare = false;
  const tri = (ax, ay, bx, by, cx, cy) => {
    if (bare) return;
    const x0 = Math.floor(Math.min(ax, bx, cx)), x1 = Math.ceil(Math.max(ax, bx, cx)), y0 = Math.floor(Math.min(ay, by, cy)), y1 = Math.ceil(Math.max(ay, by, cy)), side = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0 ? 1 : -1;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { let n = 0; for (let k = 0; k < 16; k++) { const u = x + (k & 3) / 4 + .125, v = y + (k >> 2) / 4 + .125; if (side * ((bx - ax) * (v - ay) - (by - ay) * (u - ax)) >= 0 && side * ((cx - bx) * (v - by) - (cy - by) * (u - bx)) >= 0 && side * ((ax - cx) * (v - cy) - (ay - cy) * (u - cx)) >= 0) n++; } if (n) put(x, y, n / 16, 0); }
  };
  // A fir: a trunk, and tiers of branches that hang a little and are never the same on both sides.
  const fir = (x, foot, tall) => {
    const wide = tall * (.13 + .1 * r()), n = Math.round(5 + tall / u * .2), lean = (r() - .5) * .05 * tall, at = (dx, y) => [(x + dx + lean * y / tall) * scale, (up - foot - y) * scale];
    const t = (a, b, c) => tri(...a, ...b, ...c);
    t(at(-.012 * tall - .22 * u, -2), at(.012 * tall + .22 * u, -2), at(0, tall));
    for (let i = 0; i < n; i++) { const q = (i + .7) / n, y = tall * (1 - q * .97), d = tall / n; for (const s of [-1, 1]) { const b = wide * Math.pow(q, .75) * (.6 + .65 * r()); t(at(-s * .4 * u, y + d * 1.1), at(s * b, y - d * (.1 + .4 * r())), at(-s * .4 * u, y - d * .25)); } }
  };
  // Woods, not a fence: trees stand in groups with older ones among them, and there are gaps where the light comes through.
  const some = (x, k, s) => .5 + .5 * Math.sin(x * k + s + 1.7 * Math.sin(x * k * .43 + s * 2));
  for (const [gap, big, keep] of [[1.9, .6, 1], [5, 1.08, .8]]) for (let x = -6 * u; x < p.W + 6 * u; x += u * gap * (.35 + 1.3 * r())) {
    const q = X(x), wood = ease(.25, .8, some(q, 21, .6) * .6 + some(q, 57, 2) * .4) * (.35 + .65 * ease(.3, .62, q)) + .2 * ease(.5, .9, q), size = (8 + 17 * ease(.3, .8, q) + 7 * ease(.16, .0, q)) * big;
    if (r() > keep * (.015 + 1.2 * wood)) continue;
    bare = low(x) > .2; fir(x, land(x) - (1 + 3 * r()) * u, u * size * (.34 + .5 * wood * (.4 + .6 * r()) + .75 * r() ** 3) * (r() < .07 ? 1.55 : 1));
  }
  return { w, h, top, data };
}
