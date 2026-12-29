// The colours of the evening, and the textures that are made once.

// ---------- colours, mixed in OKLab, because blue and orange give grey when they are mixed directly

const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const screen = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
const rgb = hex => [1, 3, 5].map(i => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
export const hex = c => "#" + c.map(v => Math.round(255 * screen(v)).toString(16).padStart(2, "0")).join("");
const lab = ([r, g, b]) => {
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
const unlab = ([L, a, b]) => {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  const c = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  return c.map(v => Math.max(0, v));
};

// 256 colours from the horizon to the zenith, close together near the horizon. The curve through the stops has no corners, because
// the eye sees a corner as a band.
const ramp = stops => {
  const x = stops.map(s => Math.sqrt(s[0])), y = stops.map(s => lab(rgb(s[1]))), last = x.length - 1;
  const rise = i => y[i].map((a, c) => (y[i + 1][c] - a) / (x[i + 1] - x[i]));
  const m = x.map((_, i) => i === 0 ? rise(0) : i === last ? rise(last - 1) : rise(i).map((b, c) => { const a = rise(i - 1)[c]; return a * b <= 0 ? 0 : 2 * a * b / (a + b); }));
  return Array.from({ length: 256 }, (_, k) => {
    const q = k / 255 * x[last]; let i = 0; while (i < last - 1 && q > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (q - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return unlab([0, 1, 2].map(c => (2 * t3 - 3 * t2 + 1) * y[i][c] + (t3 - 2 * t2 + t) * h * m[i][c] + (3 * t2 - 2 * t3) * y[i + 1][c] + (t3 - t2) * h * m[i + 1][c]));
  });
};
// Degrees above the horizon and the colour there: away from the Sun and toward it, as the page opens and some minutes later.
const RAMPS = [
  [[0, "#b4695f"], [2, "#cb7e6d"], [5, "#d99480"], [9, "#c69396"], [14, "#978799"], [20, "#6c7894"], [27, "#4c6a8a"], [36, "#365c80"], [48, "#21466c"], [62, "#16355a"], [78, "#102849"], [90, "#0d2142"]],
  [[0, "#ea7a4c"], [2, "#f8995f"], [5, "#ffbd86"], [9, "#f6c3a0"], [14, "#cfaeab"], [20, "#8f97a8"], [27, "#5c8299"], [36, "#3a6a87"], [48, "#254f74"], [62, "#1c3f66"], [78, "#142f54"], [90, "#10274a"]],
  [[0, "#935155"], [2, "#aa625f"], [5, "#ba7570"], [9, "#ad7f85"], [14, "#8c7c8c"], [20, "#646c86"], [27, "#435e7e"], [36, "#28496d"], [48, "#173557"], [62, "#0e2747"], [78, "#0a1d39"], [90, "#081731"]],
  [[0, "#d06a45"], [2, "#e88652"], [5, "#f3a877"], [9, "#e6ad8d"], [14, "#c39c96"], [20, "#8d8e9d"], [27, "#567991"], [36, "#2f5f80"], [48, "#1a4468"], [62, "#112f54"], [78, "#0c2242"], [90, "#0a1b38"]],
].map(ramp);
// The table for the shader, 256 wide and 2 high, for a dusk between 0 and 1.
export function skyTable(dusk, out) {
  for (let j = 0; j < 2; j++) for (let i = 0; i < 256; i++) for (let c = 0; c < 3; c++) out[(j * 256 + i) * 4 + c] = RAMPS[j][i][c] ** (1 - dusk) * RAMPS[j + 2][i][c] ** dusk;
  return out;
}

// ---------- textures

const dice = s => () => { s = Math.imul(s ^ s >>> 15, 1 | s); s ^= s + Math.imul(s ^ s >>> 7, 61 | s); return ((s ^ s >>> 14) >>> 0) / 4294967296; };

// Four different tiles of smooth noise in one picture: two soft ones that bend the trails, two rich ones for clouds.
export function noise(n) {
  const out = new Uint8Array(n * n * 4), v = new Float32Array(n * n), at = new Uint16Array(n), next = new Uint16Array(n), mix = new Float32Array(n);
  [[8, 2, .3], [8, 2, .3], [8, 4, .55], [16, 4, .55]].forEach(([cells, octaves, fall], c) => {
    const r = dice(91 + c * 7); v.fill(0);
    for (let o = 0, amp = 1; o < octaves; o++, cells *= 2, amp *= fall) {
      const g = Float32Array.from({ length: cells * cells }, r);
      for (let x = 0; x < n; x++) { const q = x / n * cells, t = q % 1; at[x] = q; next[x] = (at[x] + 1) % cells; mix[x] = t * t * t * (t * (t * 6 - 15) + 10); }
      for (let y = 0, i = 0; y < n; y++) for (let x = 0, a = at[y] * cells, b = next[y] * cells; x < n; x++, i++) {
        const top = g[a + at[x]] + (g[a + next[x]] - g[a + at[x]]) * mix[x], low = g[b + at[x]] + (g[b + next[x]] - g[b + at[x]]) * mix[x];
        v[i] += amp * (top + (low - top) * mix[y]);
      }
    }
    let lo = 9, hi = 0; for (const a of v) { if (a < lo) lo = a; if (a > hi) hi = a; }
    for (let i = 0; i < v.length; i++) out[i * 4 + c] = 255 * (v[i] - lo) / (hi - lo);
  });
  return out;
}

// Two rows of trees made of leaves: red is the near one, green the far one. px is the size of one unit, sock the place to keep free.
// Every tree has its own dice, so that the wood keeps its shape when the window or the quality changes.
export function trees(w, h, px, sock) {
  const out = new Uint8Array(w * h * 2), base = h - px; let r;
  const leaf = (x, y, s, c) => {
    const x1 = Math.min(w, x + s + 1), y1 = Math.min(h, y + s + 1);
    for (let j = Math.max(0, Math.floor(y - s - 1)); j < y1; j++) for (let i = Math.max(0, Math.floor(x - s - 1)); i < x1; i++) {
      const k = (j * w + i) * 2 + c, a = 255 * Math.min(1, Math.max(0, s + .5 - Math.sqrt((i + .5 - x) ** 2 + (j + .5 - y) ** 2)));
      if (a > out[k]) out[k] = a;
    }
  };
  const clump = (x, y, s, c) => {
    for (let n = 5 + (s / px) ** 2 * 2; n > 0; n--) {
      const a = r() * 6.283, d = Math.sqrt(r()) * s; leaf(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, s * (.16 + .2 * r()) + .2 * px, c);
    }
  };
  const tree = (x, t, c, seed) => {                                        // t is how high it is
    const foot = c ? base : h; r = dice(seed);
    for (let n = 3 + 4 * r(); n > 0; n--) {
      const q = r() - .5; clump(x + q * t * .8, foot - t * (.36 + .42 * r() * (1 - q * q * 2.4)), t * (.15 + .14 * r()), c);
    }
    clump(x, foot - t * .1, t * .18, c);
    if (!c) for (let i = Math.max(0, Math.floor(x - t * .6)); i < Math.min(w, x + t * .6); i++)       // no light under the near ones
      for (let j = Math.max(0, Math.floor(h - t * .42 * (1 - ((i - x) / (t * .6)) ** 2))); j < h; j++) out[(j * w + i) * 2] = 255;
  };
  // the far row: a low hedge and trees everywhere
  for (let x = 0; x < w; x++) for (let j = Math.floor(base - (2.4 + Math.sin(x / px / 61 + 1) + .6 * Math.sin(x / px / 23)) * px); j < h; j++) out[(j * w + x) * 2 + 1] = 255;
  let q = dice(4711); for (let x = 0, n = 1; x < w; x += (3 + 6 * q()) * px, n++) tree(x, (4 + 5 * q()) * px, 1, n * 7919);
  // the near ones stand in groups
  q = dice(1174); for (let x = -20 * px, n = 1; x < w + 20 * px; x += (3 + 6 * q()) * px, n++) {
    const wood = Math.sin(x / px / 97 + 2) + .6 * Math.sin(x / px / 41), t = 5 + (4 + 10 * q()) * Math.min(1, wood + .25);
    if (wood > .1 && Math.abs(x - sock) > 34 * px) tree(x, t * px, 0, n * 104729);
  }
  return out;
}
