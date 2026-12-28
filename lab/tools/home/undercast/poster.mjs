// After this run soft.mjs, which adds the clouds out of focus that are shown where scripts run; the rows of round tops are for those
// without. The painted evening that stands on the page before the first real frame, and instead of it where there is no WebGL2.
//   node poster.mjs wide.png wide-black.png tall.png tall-black.png
// wide and tall: the picture without lamps, Sun and mountains; black: the same with black mountains and clear air. The sky is two
// upright gradients taken from the picture and mixed from left to right, the cloud rows of flat round tops in three tones each,
// with the colours that the picture has at that height. Writes the SVG into index.html.
import fs from "node:fs"; import { execFileSync } from "node:child_process";
const [wide, wideB, tall, tallB, PREVIEW] = process.argv.slice(2), PAGE = new URL("../../../public/home/undercast/index.html", import.meta.url);
const read = (f, w, h) => Float32Array.from(execFileSync("magick", [f, "-filter", "Box", "-resize", `${w}x${h}!`, "-depth", "8", "rgb:-"], { maxBuffer: 1e9 }));
const size = f => execFileSync("magick", ["identify", "-format", "%w %h", f], { encoding: "utf8" }).split(" ").map(Number);
const hex = c => "#" + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""), n1 = v => String(+v.toFixed(1)).replace(/^(-?)0\./, "$1."), pair = (a, b) => { const y = n1(b); return n1(a) + (y[0] === "-" ? "" : " ") + y; };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

function paint(file, black, id, hor, sun, seed) {
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const [W0, H0] = size(file), h = 200, w = Math.round(h * W0 / H0), T = read(file, w, h), X = W0 / H0 * 50, col = x => Math.max(0, Math.min(w - 1, Math.round((x + X) / (2 * X) * w)));
  const near = (x, y) => { const c = [0, 0, 0], r = Math.min(h - 1, Math.round(y * 2)); let n = 0; for (let i = Math.max(0, col(x) - 6); i <= Math.min(w - 1, col(x) + 6); i++) { for (let k = 0; k < 3; k++) c[k] += T[(r * w + i) * 3 + k]; n++; } return c.map(v => v / n); };
  // sky: the column under the Sun, the column at the left edge, and how much of each in between
  const stops = [0, 8, 16, 23, 29, 34, 39, hor], ax = Math.min(sun[0], X - 3), bx = -X + 3, A = stops.map(y => near(ax, y)), B = stops.map(y => near(bx, y));
  const share = x => { let p = 0, q = 0; stops.forEach((y, i) => { const c = near(x, y); for (let k = 0; k < 3; k++) { p += (c[k] - B[i][k]) * (A[i][k] - B[i][k]); q += (A[i][k] - B[i][k]) ** 2; } }); return Math.max(0, Math.min(1, p / q)); };
  const across = [0, .15, .3, .45, .6, .75, .9, 1].map(k => [k, share(-X + 2 * X * k)]), ramp = (name, C) => `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x2="0" y2="${hor}">${stops.map((y, i) => `<stop offset="${n1(y / hor * 100)}%" stop-color="${hex(C[i])}"/>`).join("")}</linearGradient>`;
  // cloud: the light and the dark tones of the picture at each height, then rows of round tops, larger towards us
  const tone = (y, q) => { const r = Math.min(h - 6, Math.round(y * 2)), p = []; for (let j = r; j < r + 6; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 3; p.push([T[o] * .3 + T[o + 1] * .6 + T[o + 2] * .1, T[o], T[o + 1], T[o + 2]]); } p.sort((a, b) => a[0] - b[0]); const m = Math.floor(q * p.length), s = p.slice(Math.max(0, m - 60), m + 60), c = [0, 0, 0]; for (const v of s) for (let k = 0; k < 3; k++) c[k] += v[k + 1] / s.length; return c; };
  const rows = []; let y = hor + 1.8, k = 0;
  while (y < 112) {
    const s = y - hor, sx = Math.max(1, .55 + s * .055), sy = .12 + s * .062, light = tone(Math.min(97, y - s * .05), .86), dark = tone(Math.min(97, y + s * .08), .22), at = Math.round((rnd() - .5) * 60);
    const use = (dx, dy, c) => `<use href="#c${k % 2}" transform="matrix(${n1(sx)} 0 0 ${+sy.toFixed(2)} ${n1(at - dx * s)} ${n1(y + dy * s)})" fill="${hex(c)}"/>`;
    rows.push(use(0, 0, light) + use(.03, .045, mix(light, dark, .5)) + use(.07, .12, dark)); k++;
    y += Math.max(1.6, s * .34);
  }
  // the outline of the mountains: in each column the first pixel darker than the sky; both ends run out in a slope, 2 to 1
  const [bw, bh] = size(black), K = read(black, bw, bh), v = 100 / bh, runs = []; let run = null;
  for (let x = 0; x < bw; x += 2) { let j = Math.round(bh * .3); const end = Math.round((hor - .35) / v), dark = j => { const o = (j * bw + x) * 3, c = near((x + .5) * v - bw * v / 2, j * v); return K[o] + K[o + 1] < (c[0] + c[1]) * .955; }; while (j < end && !dark(j)) j++; if (j < end) { if (!run) runs.push(run = []); run.push([(x + .5) * v - bw * v / 2, j * v]); } else run = null; }
  const thin = p => { if (p.length < 3) return p; const a = p[0], b = p.at(-1); let m = 0, at = 0; p.forEach((q, i) => { const d = Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > m) { m = d; at = i; } }); return m < .08 ? [a, b] : [...thin(p.slice(0, at + 1)), ...thin(p.slice(at)).slice(1)]; };
  let path = "", pts = 0; for (const r of runs) { if (r.length < 9) continue; const t = thin(r); let px = +t[0][0].toFixed(1), py = +t[0][1].toFixed(1); const foot = hor + .4; path += `M${pair(px - 2 * (foot - py), foot)}l${pair(2 * (foot - py), py - foot)}`; for (const [x, yy] of t.slice(1)) { const a = +x.toFixed(1), b = +yy.toFixed(1); path += "l" + pair(a - px, b - py); px = a; py = b; pts++; } path += `l${pair(2 * (foot - py), foot - py)}z`; }
  console.log(id, "rows", k, "mountain points", pts, "sky mix", across.map(a => a[1].toFixed(2)).join(" "));
  return `<svg class="${id}" viewBox="${n1(-X)} 0 ${n1(2 * X)} 100" preserveAspectRatio="xMidYMid slice" overflow="visible"><defs>${ramp("a", A)}${ramp("b", B)}<linearGradient id="${id}m">${across.map(([o, s]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${n1(s)}"/>`).join("")}</linearGradient><mask id="${id}k"><path d="M${n1(-X)}-9h${n1(2 * X)}v109h${n1(-2 * X)}z" fill="url(#${id}m)"/></mask></defs>
<path d="M-200-9h400v63h-400z" fill="url(#${id}b)"/><g mask="url(#${id}k)"><path d="M-200-9h400v63h-400z" fill="url(#${id}a)"/></g><path d="M-200 ${hor}h400v9h-400z" fill="${hex(mix(near(ax, hor + 1), near(X * .4, hor + .5), .6))}"/>
<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="url(#sun)"/><path d="${path}" fill="url(#hill)"/>
${rows.join("")}<ellipse cx="${sun[0]}" cy="${hor + 4}" rx="58" ry="13" fill="url(#path)"/><path d="M-200 60h400v52h-400z" fill="url(#dusk)"/></svg>`;
}
// two rows of round tops, used again and again in all sizes
let q = 11; const dice = () => { q = Math.imul(q ^ q >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
const cloud = n => { let d = "M-170 99V0", x = -170; while (x < 170) { const w = 3.5 + 9 * dice() ** 1.6, up = (dice() - .5) * 1.1; d += `a${pair(w * .55, w * (.2 + .12 * dice()))} 0 0 1 ${pair(w, up)}`; x += w; } return `<path id="c${n}" d="${d}V99z"/>`; };
const svg = `<div id="sky" aria-hidden="true"><svg width="0" height="0"><linearGradient id="hill" gradientUnits="userSpaceOnUse" x1="0" y1="38" x2="0" y2="45.4"><stop stop-color="#9b6279"/><stop offset=".32" stop-color="#a06376"/><stop offset=".55" stop-color="#c07275" stop-opacity=".92"/><stop offset=".8" stop-color="#d9826f" stop-opacity=".5"/><stop offset="1" stop-color="#f0966f" stop-opacity="0"/></linearGradient><radialGradient id="sun"><stop offset=".075" stop-color="#fff6d8"/><stop offset=".1" stop-color="#ffe7b4" stop-opacity=".8"/><stop offset=".3" stop-color="#ffcf94" stop-opacity=".25"/><stop offset="1" stop-color="#ffb878" stop-opacity="0"/></radialGradient><radialGradient id="path"><stop stop-color="#ffe7a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffc98a" stop-opacity="0"/></radialGradient><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#33275e" stop-opacity="0"/><stop offset=".8" stop-color="#33275e" stop-opacity=".35"/></linearGradient><defs>${cloud(0)}${cloud(1)}</defs></svg>
${paint(wide, wideB, "wide", 45, [47.4, 37.8, 10], 4)}
${paint(tall, tallB, "tall", 45.5, [13, 40.8, 6.7], 9)}</div>`;
fs.writeFileSync(PAGE, fs.readFileSync(PAGE, "utf8").replace(/<div id="sky"[\s\S]*?<\/svg>\s*<\/div>/, svg)); console.log("poster", (svg.length / 1024).toFixed(1), "KB");
