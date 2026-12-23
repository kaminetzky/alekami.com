// One line runs through the whole page. Every drawing on it is a list of points, written by hand, that the line passes
// through on its way from left to right.
//
//   "x,y"             a point the line passes smoothly
//   "/x,y"            a corner (a slash also works in front of the two curves below)
//   "@cx,cy,rx,ry,a,b"  part of an ellipse, from angle a to b in degrees
//   "$cx,cy,r0,r1,a,b"  a spiral, from radius r0 to r1
//   "~cx,cy,deg"      the points that follow are around (cx,cy) and turned by deg, until a single "~"
//   "|"               the line ends here and starts again at the next point (only one drawing is allowed to do that)
//
// A drawing is about 200 wide. y points up and the ground is 0. The line comes in at the left on the ground and leaves
// at the right on the ground.
export const DRAWINGS = {
  "falling-cat": `0,0 8,1 16,12 17,60 18,118 28,148 44,154 54,140 56,118 60,98 68,82 84,71 104,66 122,68 136,74 /144,79 /146,56 /158,69 168,70 /176,67 /189,53 /190,78 193,92 187,106 174,112 160,110
    /153,106 156,124 161,140 157,149 148,147 144,136 142,120 /141,106 /135,106 135,122 137,140 133,150 124,148 121,136 122,120 /123,108 113,106 /101,108 102,124 105,140 101,150 92,149 88,136 88,120 /87,107
    /81,106 78,122 79,138 74,147 66,144 64,130 65,114 60,98 68,82 84,71 104,66 122,68 136,74 /144,79 /146,56 150,30 160,8 178,1 200,0`,
  "will-it-fly": `0,0 24,2 48,14 66,36 70,60 58,76 42,72 38,54 52,38 80,44 106,66 /128,97 /90,114 /190,150 /128,97 /132,64 /190,150 /162,82 /132,64 138,38 152,14 176,2 200,0`,
  "all-the-way-down": `/0,0 /40,0 /40,24 /26,24 /26,36 /40,36 /40,62 /26,62 /26,74 /40,74 /40,100 /26,100 /26,112 /40,112 /40,136
    /64,136 /64,150 /76,150 /76,136 /94,136 /94,150 /106,150 /106,136 /124,136 /124,150 /136,150 /136,136 /160,136
    /160,112 /174,112 /174,100 /160,100 /160,74 /174,74 /174,62 /160,62 /160,36 /174,36 /174,24 /160,24 /160,12
    /56,12 /56,120 /144,120 /144,28 /72,28 /72,104 /128,104 /128,44 /88,44 /88,88 /112,88 /112,60 /100,60 /100,0 /200,0`,
  "window-seat": `0,0 60,0 100,0 122,1 142,10 152,32 155,70 153,112 143,138 122,149 100,151 78,149 57,138 47,112 /45,84 88,90 /136,97 /148,120 /143,92 90,76 /46,62
    48,32 58,10 78,1 100,0 140,0 200,0`,
  level: `0,0 14,0 30,3 44,10 ~98,86,18 -38,-58 @-25,-46,10,10,-100,450 /-10,-22 /10,-22 /-10,-22 -19,-10 -20,2 /-17,12 -50,14 /-86,17 /-86,22 -40,24 /-7,24 /-4,50 /4,50 /7,24 40,24 /86,22 /86,17 50,14 /17,12
    20,2 19,-10 /10,-22 @25,-46,10,10,90,-385 ~ 156,20 168,5 184,0 200,0`,
  "loose-thread": `0,0 40,0 56,5 /62,18 /60,82 /42,34 /24,42 52,112 60,128 /82,140 90,130 100,127 110,130 /118,140 140,128 148,112 /176,42 /158,34 /140,82 /138,31 /62,31 /62,18 100,18
    128,18 142,22 146,34 138,40 132,32 138,16 150,8 160,14 162,25 155,29 150,20 156,8 168,3 176,9 177,18 170,20 167,11 174,2 186,0 200,0`,
  "what-the-shadow-says": `0,0 20,0 /30,0 /@58,70,48,38,-116,-456 /30,0 70,0 /104,0 /116,26 /92,22 /104,42 /84,54 /106,64 /96,88 /118,82 /126,108 /142,86 /164,100 /162,74 /188,68 /168,52 /184,32 /156,34 /150,14 /132,28 /104,0 /200,0`,
  fall: `0,0 40,0 $100,80,80,1,-90,1480 | 152,0 200,0`,
  "read-it-to-me-again": `0,0 14,1 30,14 44,56 50,102 42,120 34,106 34,50 40,12 52,3 62,12 70,34 84,46 93,34 91,14 80,4 70,13 68,30 77,43 90,41 104,39
    112,18 118,4 126,22 130,42 136,41 142,28 152,20 162,31 158,45 148,43 144,25 150,7 162,3 176,8 188,2 200,0`,
  "one-room-universe": `/0,0 /34,0 /34,146 /166,146 /166,0 /142,20 /142,122 /58,122 /58,20 /76,38 /76,104 /124,104 /124,38 /112,49 /112,90 /88,90 /88,49 /96,44 /100,56 @100,64,8,8,-90,270
    /100,56 /106,0 /200,0`,
  unsmash: `0,0 40,0 60,1 82,5 94,12 /97,20 /97,56 78,66 62,88 58,118 /62,148 /76,128 /88,142 /101,116 /113,140 /124,126 /138,148 142,118 138,88 122,66 /103,56 /103,20
    106,12 118,5 138,1 /148,0 /154,14 /164,0 /172,0 /177,8 /184,0 /200,0`,
  "clear-glass": `/0,0 /6,0 /6,104 /72,121 /72,13 /6,0 /72,13 /72,0 /108,0 95,5 89,19 91,35 100,49 107,63 111,78 /117,86 /121,99 /117,86 128,97 141,98 149,91 137,84 /117,86 124,78 128,63 135,49 144,35 146,19 140,5 127,0
    /163,0 153,4 149,14 151,26 157,36 161,46 /166,56 /168,67 /166,56 172,46 176,36 182,26 184,14 180,4 170,0 /200,0`,
  "square-wheels": `/0,0 /32,0 /83,11 /72,62 /21,51 /32,0 /52,31 /98,30 /84,84 /82,94 /70,96 /96,96 /82,94 /84,84 /52,31 /84,84 /138,84 /134,100 142,107 152,106 156,98 152,106 142,107 /134,100 /138,84
    /98,30 /138,84 /152,31 /132,0 /183,11 /172,62 /121,51 /132,0 /200,0`,
  "the-hole": `0,0 8,3 16,22 /24,62 46,88 74,104 100,108 126,104 154,88 /178,62 154,38 126,24 100,20 /@100,64,32,32,-90,270 /@100,64,32,32,-90,-90.1 /100,20 74,24 46,38 /24,62 46,38 74,24 100,20 126,24 154,38 /178,62 184,24 192,3 200,0`,
  "one-cut": `/0,0 /56,0 /100,136 /144,0 /29,84 /171,84 /56,0 /200,0`,
  fugue: `0,0 26,0 40,2 48,8 @60,15,16,11,160,-190 /76,18 /76,122 /150,138 /150,34 @134,31,16,11,10,-300 148,14 164,3 182,0 200,0`,
  "first-steps": `/0,0 /30,0 34,26 40,50 32,66 36,92 58,106 84,102 108,112 134,108 146,122 160,126 172,116 170,102 156,96 150,82 152,60 /162,0 /150,0 142,36 /138,48 132,24 /136,0 /124,0 120,28 /116,44 104,42 98,20 /92,0 /80,0
    86,24 /84,44 72,42 66,20 /68,0 /56,0 54,26 /54,46 46,30 /42,0 /200,0`,
  needles: `0,0 60,0 100,0 @100,72,72,72,-80,-8 /172,62 /28,62 /172,62 @100,72,72,72,-4,82 /110,143 /110,1 /110,143 @100,72,72,72,86,266 100,0 140,0 200,0`,
  "the-stone-sings": `/0,0 /36,0 /36,104 /49,146 /62,104 /62,82 /100,122 /138,82 /138,104 /151,146 /164,104 /164,0 /116,0 116,22 /100,44 @100,68,14,14,-90,270 /100,44 84,22 /84,0 /200,0`,
  "listening-pond": `0,0 6,3 14,16 26,42 40,50 50,38 48,14 36,2 24,12 22,34 34,48 50,46 64,44 76,49 88,38 88,14 76,2 64,12 62,34 74,48 90,46 104,30 112,6 120,-8 128,2 136,14 144,3 152,-6 160,1 167,7 174,1 181,-3 188,0 200,0`,
};

// Joined up handwriting. "low" letters are entered from the line, "high" ones follow an o, which is left at the top.
const LETTERS = {
  g: [58, "0,2 8,14 14,34 26,44 37,35 38,14 27,3 15,10 11,28 20,42 34,41 40,22 39,-14 32,-38 20,-42 14,-30 24,-12 42,0 58,4"],
  o: [50, "0,3 9,12 16,33 29,45 39,34 37,14 26,4 16,13 14,30 23,43 36,41 50,39"],
  O: [48, "0,39 11,43 24,44 35,34 35,13 23,3 11,12 9,30 19,43 33,42 48,39"],
  D: [60, "0,39 11,43 23,43 34,33 33,12 21,3 9,12 7,30 18,43 32,46 40,62 47,92 44,108 38,94 38,42 40,13 48,3 60,5"],
  n: [62, "0,3 9,12 16,33 21,42 24,33 /24,3 28,26 38,42 46,37 47,14 53,3 62,5"],
  m: [84, "0,3 9,12 16,33 21,42 24,33 /24,3 28,26 38,42 46,36 /46,3 50,26 60,42 68,37 69,14 75,3 84,5"],
  i: [32, "0,3 9,12 15,34 /18,44 17,16 23,3 32,5"],
  h: [58, "0,3 13,18 24,58 30,96 24,110 18,96 18,40 /18,3 22,26 32,42 41,37 42,15 49,3 58,5"],
  t: [44, "0,3 10,12 17,34 /20,56 /38,58 /4,54 /20,56 /22,88 21,40 23,12 32,3 44,1"],
  R: [52, "0,39 9,36 15,46 21,41 31,40 35,28 35,12 42,3 52,5"],
  " ": [30, "0,4 14,1 30,3"],
};
// Writes one or more words, starting at 0. Returns the text of a drawing, its width and where the dot of the i belongs.
export function write(words) {
  let x = 0, out = ["-34,0", "-18,0"], dots = [], high = false;
  for (const c of words) {
    const [w, t] = LETTERS[high ? c.toUpperCase() : c];
    if (c === "i") dots.push([x + 18, 62]);
    out.push(...t.split(" ").map(q => { const sharp = q[0] === "/", [a, b] = q.replace("/", "").split(","); return (sharp ? "/" : "") + (Number(a) + x) + "," + b; }));
    x += w; high = c === "o";
  }
  out.push(x + 18 + ",0", x + 34 + ",0");
  return { text: out.filter((q, i) => i === 0 || q !== out[i - 1]).join(" "), width: x, dots };
}

// Turns the text of a drawing into strings of evenly spaced points.
export function trace(text, step = 4) {
  const strings = []; let run = [], runs = [], turn = null;
  const place = ([x, y]) => turn ? [turn[0] + x * turn[2] - y * turn[3], turn[1] + x * turn[3] + y * turn[2]] : [x, y];
  const closeRun = () => { if (run.length > 1) runs.push(run); run = []; };
  const closeString = () => { closeRun(); if (runs.length) strings.push(runs); runs = []; };
  for (let token of text.trim().split(/\s+/)) {
    if (token === "|") { closeString(); continue; }
    if (token[0] === "~") { const [x, y, d] = token.slice(1).split(",").map(Number); turn = token.length > 1 ? [x, y, Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)] : null; continue; }
    if (/^\/?[@$]/.test(token)) {
      const sharp = token[0] === "/"; if (sharp) token = token.slice(1);
      const [cx, cy, r, r2, a, b] = token.slice(1).split(",").map(Number), n = Math.max(2, Math.round(Math.abs(b - a) / 24)), spiral = token[0] === "$";
      const arc = Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180, q = spiral ? r2 + (r - r2) * (1 - i / n) ** 1.35 : 0; return place([cx + (q || r) * Math.cos(t), cy + (q || r2) * Math.sin(t)]); });
      if (sharp) { run.push(arc[0]); closeRun(); run = []; }
      run.push(...arc);
      if (sharp) { closeRun(); run = [arc[n]]; }
      continue;
    }
    const corner = token[0] === "/", p = place((corner ? token.slice(1) : token).split(",").map(Number));
    run.push(p);
    if (corner) { closeRun(); run = [p]; }
  }
  closeString();
  return strings.map(rs => { const out = []; for (const r of rs) { const q = calm(even(curve(r), step)); if (out.length) q.shift(); out.push(...q); } return out; });
}

// A smooth curve through all points (centripetal Catmull and Rom, which never loops back on itself).
function curve(p) {
  if (p.length === 2) return p;
  const out = [p[0]], at = i => i < 0 ? mirror(p[0], p[1]) : i >= p.length ? mirror(p[p.length - 1], p[p.length - 2]) : p[i];
  const mirror = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), gap = (u, v) => Math.max(1e-3, Math.sqrt(Math.hypot(u[0] - v[0], u[1] - v[1])));
    const t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d), n = Math.max(2, Math.ceil(Math.hypot(b[0] - c[0], b[1] - c[1]) / 1.5));
    for (let k = 1; k <= n; k++) {
      const t = t1 + (t2 - t1) * k / n, q = [0, 0];
      for (let j = 0; j < 2; j++) {
        const A = (t1 - t) / t1 * a[j] + t / t1 * b[j], B = (t2 - t) / (t2 - t1) * b[j] + (t - t1) / (t2 - t1) * c[j], C = (t3 - t) / (t3 - t2) * c[j] + (t - t2) / (t3 - t2) * d[j];
        const D = (t2 - t) / t2 * A + t / t2 * B, E = (t3 - t) / (t3 - t1) * B + (t - t1) / (t3 - t1) * C;
        q[j] = (t2 - t) / (t2 - t1) * D + (t - t1) / (t2 - t1) * E;
      }
      out.push(q);
    }
  }
  return out;
}

// Takes the shake out of a hand placed curve. Ends and corners stay where they are.
function calm(p) {
  for (let pass = 0; pass < 6 && p.length > 6; pass++) { const o = p.map(q => q.slice()); for (let i = 1; i < p.length - 1; i++) for (const j of [0, 1]) p[i][j] = (o[i - 1][j] + 2 * o[i][j] + o[i + 1][j]) / 4; }
  return p;
}

function even(p, step) {
  let total = 0; for (let i = 1; i < p.length; i++) total += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const n = Math.max(1, Math.round(total / step)), out = [p[0]]; let i = 1, done = 0;
  for (let k = 1; k < n; k++) {
    const want = total * k / n;
    for (;;) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (done + l >= want || i === p.length - 1) { const f = l ? (want - done) / l : 0; out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]); break; } done += l; i++; }
  }
  out.push(p[p.length - 1]); return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// The colours of one night, from dusk (0) to morning (1).

const NIGHT = [[0, "#f3ab84", "#87415a"], [.3, "#7b3f62", "#52274a"], [.52, "#1f2d63", "#141d45"], [.78, "#1f5a6c", "#133f4e"], [1, "#f9dc94", "#2c6e62"]];
const PALE = "#fdf0d5", DARK = "#33173a", GREEN = "#143a3a";
const linear = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, screen = c => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)));
const parts = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const lightness = hex => { const [r, g, b] = parts(hex).map(linear); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lightness(a), lightness(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function toLch(hex) {
  const [r, g, b] = parts(hex).map(linear);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}
function toHex([L, C, h]) {
  const A = C * Math.cos(h), B = C * Math.sin(h), l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
  return "#" + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(c => screen(c).toString(16).padStart(2, "0")).join("");
}
function mix(a, b, f) { const p = toLch(a), q = toLch(b); let d = q[2] - p[2]; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return toHex([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + d * f]); }
export function hour(t) {
  let i = 1; while (i < NIGHT.length - 1 && NIGHT[i][0] < t) i++;
  const [a, b] = [NIGHT[i - 1], NIGHT[i]], f = (t - a[0]) / (b[0] - a[0]), sky = mix(a[1], b[1], f), ground = mix(a[2], b[2], f), dark = t < .5 ? DARK : GREEN;
  return { sky, ground, line: contrast(PALE, sky) > contrast(dark, sky) ? PALE : dark, text: PALE, dark };
}

// ---------------------------------------------------------------------------------------------------------------------
// The line is a real string: every point is pulled by its two neighbours and by the place where it was drawn. It can be
// plucked, it lags behind when the page is scrolled, and it only costs something while it moves.

const STEP = 1 / 240, PULL = .42 / STEP ** 2, STILL = globalThis.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: true };
const SVG = "http://www.w3.org/2000/svg", rows = new Set(); let running = 0, last = 0, rest = 0;

export class Row {
  // items: [{ text, x, scale }], in pixels, from left to right. "sky" is the height of the ground line.
  constructor(host, { width, sky, items, dots = [], ink, below = ink, disc }) {
    this.host = host; this.sky = sky; this.strings = []; this.items = [];
    const S = 3.2; let line = [[-14, 0]];
    const ground = to => { const [x0] = line[line.length - 1], n = Math.max(1, Math.round((to - x0) / 4.5)); for (let i = 1; i <= n; i++) line.push([x0 + (to - x0) * i / n, 0]); };
    const cut = () => { this.add(line); line = []; };
    for (const it of items) {
      trace(it.text, S).forEach((part, i) => {
        const p = part.map(([x, y]) => [it.x + x * it.scale, y * it.scale]);
        if (i) { cut(); line = [p.shift()]; } else ground(p[0][0]);
        if (!i) this.items.push([this.strings.length, line.length, p.length]);
        line.push(...p);
      });
    }
    ground(width + 14); cut();
    const svg = this.svg = document.createElementNS(SVG, "svg"); svg.setAttribute("aria-hidden", "true"); svg.style.cssText = `position:absolute;left:0;top:0;width:100%;height:${sky + 80}px;overflow:hidden;pointer-events:none`;
    // Under the ground the line has another colour, or a dark line would get lost there.
    const id = "ink" + (Row.count = (Row.count || 0) + 1), at = ((sky + 1.6) / (sky + 80)).toFixed(5), paint = ink === below ? ink : `url(#${id})`;
    if (ink !== below) svg.innerHTML = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${sky + 80}"><stop offset="${at}" stop-color="${ink}"/><stop offset="${at}" stop-color="${below}"/></linearGradient>`;
    this.discs = dots.map(([x, y, r]) => { const c = document.createElementNS(SVG, "circle"); c.setAttribute("r", r); c.setAttribute("fill", disc); svg.append(c); return { c, x, y: sky - y, near: this.nearest(x, y * .72) }; });
    for (const s of this.strings) { const p = s.path = document.createElementNS(SVG, "path"); for (const [k, v] of Object.entries({ fill: "none", stroke: paint, "stroke-width": width < 700 ? 2.5 : 2.8, "stroke-linejoin": "round", "stroke-linecap": "round" })) p.setAttribute(k, v); svg.append(p); }
    host.querySelector(":scope > svg")?.remove(); host.prepend(svg); this.awake = false; this.render();
  }
  add(p) {
    const n = p.length, s = { n, x: new Float32Array(n), y: new Float32Array(n), u: new Float32Array(2 * n), v: new Float32Array(2 * n), k: new Float32Array(n), length: 0 };
    for (let i = 0; i < n; i++) {
      s.x[i] = p[i][0]; s.y[i] = this.sky - p[i][1]; if (i) s.length += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const high = Math.min(1, Math.max(0, p[i][1] / 170)); s.k[i] = (40 - 27 * high ** .6) ** 2; // the ground is stiff, the top of a drawing is soft
    }
    s.left = p[0][0] < 0; s.right = p[n - 1][0] > innerWidth; this.strings.push(s);
  }
  nearest(x, y) { let best = [0, 0], d = 1e9; this.strings.forEach((s, j) => { for (let i = 0; i < s.n; i++) { const q = Math.hypot(s.x[i] - x, this.sky - s.y[i] - y); if (q < d) { d = q; best = [j, i]; } } }); return best; }
  render() {
    for (const s of this.strings) { let d = "M"; for (let i = 0; i < s.n; i++) d += (i ? "L" : "") + (s.x[i] + s.u[2 * i]).toFixed(1) + " " + (s.y[i] + s.u[2 * i + 1]).toFixed(1); s.path.setAttribute("d", d); }
    for (const o of this.discs) { const u = this.strings[o.near[0]].u, i = o.near[1]; o.c.setAttribute("cx", (o.x + 1.3 * u[2 * i]).toFixed(1)); o.c.setAttribute("cy", (o.y + 1.3 * u[2 * i + 1]).toFixed(1)); }
  }
  step() {
    let most = 0;
    for (const { n, u, v, k, left, right } of this.strings) {
      for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) {
        const q = 2 * i + j; if ((i === 0 && left) || (i === n - 1 && right)) { v[q] = 0; continue; }
        const a = i ? u[q - 2] : u[q], b = i < n - 1 ? u[q + 2] : u[q];
        v[q] += (PULL * (a + b - 2 * u[q]) - k[i] * u[q] - 5 * v[q]) * STEP;
      }
      for (let q = 0; q < 2 * n; q++) { u[q] += v[q] * STEP; const m = Math.abs(u[q]) + Math.abs(v[q]) * .02; if (m > most) most = m; }
    }
    if (most < .12) { this.awake = false; for (const s of this.strings) { s.u.fill(0); s.v.fill(0); } }
  }
  // A finger or the pointer goes through at (x, y), in the row's own pixels, with a speed in pixels a second.
  pluck(x, y, vx, vy, reach = 40) {
    const fast = Math.hypot(vx, vy), most = 900; if (fast > most) { vx *= most / fast; vy *= most / fast; }
    let hit = false;
    for (const { n, x: X, y: Y, v } of this.strings) for (let i = 0; i < n; i++) {
      const d = ((X[i] - x) ** 2 + (Y[i] - y) ** 2) / reach ** 2; if (d >= 1) continue;
      const w = (1 - d) ** 2 * .5; v[2 * i] += (vx * .6 - v[2 * i]) * w; v[2 * i + 1] += (vy * .6 - v[2 * i + 1]) * w; hit = true;
    }
    if (hit) this.wake();
  }
  push(vx, vy, item) {
    const go = (s, i, w = 1) => { const high = Math.min(1, Math.max(0, (this.sky - s.y[i]) / 150)); s.v[2 * i] += vx * high * w; s.v[2 * i + 1] += vy * (.15 + .85 * high) * w; };
    if (item === undefined) for (const s of this.strings) for (let i = 0; i < s.n; i++) go(s, i);
    else { const [j, from, count] = this.items[item]; for (let i = 0; i < count; i++) go(this.strings[j], from + i, Math.sin(Math.PI * i / count) ** .5); }
    this.wake();
  }
  wake() { if (STILL.matches) return; this.awake = true; rows.add(this); if (!running) { last = performance.now(); running = requestAnimationFrame(tick); } }
  // Draws the line from left to right. Returns how long that takes, in seconds.
  draw(delay, speed) {
    let t = delay; if (STILL.matches || !this.svg.animate) return 0;
    this.strings.forEach((s, j) => {
      const L = s.length + 40, time = L / speed; s.path.style.strokeDasharray = `${L} ${L * 2}`;
      const a = s.path.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { delay: t * 1000, duration: time * 1000, fill: "backwards" }); a.onfinish = () => { s.path.style.strokeDasharray = ""; };
      for (const o of this.discs) if (o.near[0] === j) { o.c.style.transformBox = "fill-box"; o.c.style.transformOrigin = "center"; o.c.animate([{ transform: "scale(0)" }, { transform: "scale(1.25)", offset: .6 }, { transform: "scale(1)" }], { delay: (t + time * (o.near[1] / s.n)) * 1000 + 120, duration: 420, easing: "ease-out", fill: "backwards" }); }
      t += time;
    });
    return t - delay;
  }
}

function tick(now) {
  rest = Math.min(rest + (now - last) / 1000, .05); last = now; let busy = false;
  const n = Math.floor(rest / STEP); rest -= n * STEP;
  for (const r of rows) { if (!r.svg.isConnected) { rows.delete(r); continue; } if (!r.awake) { rows.delete(r); continue; } for (let i = 0; i < n && r.awake; i++) r.step(); r.render(); busy ||= r.awake; }
  running = busy ? requestAnimationFrame(tick) : 0;
}

// Lets the pointer, fingers and the scrolling of the page move the given rows.
export function listen(all) {
  let px = 0, py = 0, pt = 0, sy = scrollY, st = 0, sv = 0;
  const move = (x, y, t) => {
    const dt = (t - pt) / 1000; if (dt > 0 && dt < .12) {
      const vx = (x - px) / dt, vy = (y - py) / dt, n = Math.min(12, 1 + Math.floor(Math.hypot(x - px, y - py) / 14));
      for (const r of all()) { const b = r.svg.getBoundingClientRect(); if (y > b.top - 60 && y < b.bottom + 60) for (let i = 1; i <= n; i++) r.pluck(px + (x - px) * i / n - b.left, py + (y - py) * i / n - b.top, vx, vy); }
    }
    px = x; py = y; pt = t;
  };
  addEventListener("pointermove", e => { if (e.pointerType !== "touch") move(e.clientX, e.clientY, e.timeStamp); }, { passive: true });
  addEventListener("touchstart", e => { pt = 0; px = e.touches[0].clientX; py = e.touches[0].clientY; pt = e.timeStamp; }, { passive: true });
  addEventListener("touchmove", e => move(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp), { passive: true });
  addEventListener("scroll", () => {
    const t = performance.now(), dt = (t - st) / 1000, v = dt < .15 ? (scrollY - sy) / Math.max(dt, .008) : 0, kick = Math.max(-1600, Math.min(1600, v - sv)); sy = scrollY; st = t; sv = v; clearTimeout(listen.stop); listen.stop = setTimeout(() => { sv = 0; }, 150);
    if (Math.abs(kick) > 40) for (const r of all()) { const b = r.svg.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) r.push(0, kick * .1); }
  }, { passive: true });
}
