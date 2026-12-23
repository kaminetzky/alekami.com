// Charts: two alphabets drawn stitch by stitch, Nordic bands, and the layout that puts words on the needles.
// A chart is a Uint8Array of yarn numbers, one per stitch, row 0 at the top of the window.

export const GROUND = 0, DARK = 1, OAT = 2, MADDER = 3, MOSS = 4;

const SMALL = parse(`
A .##.|#..#|#..#|####|#..#|#..#|#..#
B ###.|#..#|#..#|###.|#..#|#..#|###.
C .##.|#..#|#...|#...|#...|#..#|.##.
D ###.|#..#|#..#|#..#|#..#|#..#|###.
E ####|#...|#...|###.|#...|#...|####
F ####|#...|#...|###.|#...|#...|#...
G .##.|#..#|#...|#.##|#..#|#..#|.##.
H #..#|#..#|#..#|####|#..#|#..#|#..#
I #|#|#|#|#|#|#
J ...#|...#|...#|...#|#..#|#..#|.##.
K #..#|#..#|#.#.|##..|#.#.|#..#|#..#
L #...|#...|#...|#...|#...|#...|####
M #...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#
N #..#|##.#|##.#|#.##|#.##|#..#|#..#
O .##.|#..#|#..#|#..#|#..#|#..#|.##.
P ###.|#..#|#..#|###.|#...|#...|#...
Q .##.|#..#|#..#|#..#|#..#|#.#.|.#.#
R ###.|#..#|#..#|###.|#.#.|#..#|#..#
S .###|#...|#...|.##.|...#|...#|###.
T #####|..#..|..#..|..#..|..#..|..#..|..#..
U #..#|#..#|#..#|#..#|#..#|#..#|.##.
V #...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..
W #...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#
X #...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#
Y #...#|#...#|.#.#.|..#..|..#..|..#..|..#..
Z ####|...#|..#.|..#.|.#..|#...|####
0 .##.|#..#|#..#|#..#|#..#|#..#|.##.
1 .#|##|.#|.#|.#|.#|.#
2 .##.|#..#|...#|..#.|.#..|#...|####
3 ###.|...#|...#|.##.|...#|...#|###.
4 #..#|#..#|#..#|####|...#|...#|...#
5 ####|#...|###.|...#|...#|#..#|.##.
6 .##.|#...|#...|###.|#..#|#..#|.##.
7 ####|...#|..#.|..#.|.#..|.#..|.#..
8 .##.|#..#|#..#|.##.|#..#|#..#|.##.
9 .##.|#..#|#..#|.###|...#|...#|.##.
. .|.|.|.|.|.|#
, ..|..|..|..|..|..|.#|#.
! #|#|#|#|#|.|#
? .##.|#..#|...#|..#.|.#..|....|.#..
' #|#|.|.|.|.|.
: .|.|#|.|.|#|.
- ...|...|...|###|...|...|...
+ ...|...|.#.|###|.#.|...|...
/ ...#|...#|..#.|..#.|.#..|.#..|#...
& .#..|#.#.|#.#.|.#..|#.##|#.#.|.#.#
( .#|#.|#.|#.|#.|#.|.#
) #.|.#|.#|.#|.#|.#|#.
@ .......|.##.##.|#######|#######|.#####.|..###..|...#...
`);

// A skeleton; the big face is this one drawn with a pen two stitches wide and two rows tall.
const TALL = parse(`
A ..#..|.#.#.|#...#|#...#|#...#|#####|#...#|#...#|#...#
B ####.|#...#|#...#|#...#|####.|#...#|#...#|#...#|####.
C .###.|#...#|#....|#....|#....|#....|#....|#...#|.###.
D ####.|#...#|#...#|#...#|#...#|#...#|#...#|#...#|####.
E #####|#....|#....|#....|####.|#....|#....|#....|#####
F #####|#....|#....|#....|####.|#....|#....|#....|#....
G .###.|#...#|#....|#....|#..##|#...#|#...#|#...#|.###.
H #...#|#...#|#...#|#...#|#####|#...#|#...#|#...#|#...#
I #|#|#|#|#|#|#|#|#
J ....#|....#|....#|....#|....#|....#|#...#|#...#|.###.
K #...#|#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#|#...#
L #....|#....|#....|#....|#....|#....|#....|#....|#####
M #.....#|##...##|#.#.#.#|#..#..#|#.....#|#.....#|#.....#|#.....#|#.....#
N #....#|##...#|##...#|#.#..#|#.#..#|#..#.#|#..#.#|#...##|#....#
O .###.|#...#|#...#|#...#|#...#|#...#|#...#|#...#|.###.
P ####.|#...#|#...#|#...#|####.|#....|#....|#....|#....
Q .###.|#...#|#...#|#...#|#...#|#...#|#.#.#|#..#.|.##.#
R ####.|#...#|#...#|#...#|####.|#.#..|#..#.|#...#|#...#
S .####|#....|#....|#....|.###.|....#|....#|....#|####.
T #####|..#..|..#..|..#..|..#..|..#..|..#..|..#..|..#..
U #...#|#...#|#...#|#...#|#...#|#...#|#...#|#...#|.###.
V #...#|#...#|#...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..
W #.....#|#.....#|#.....#|#.....#|#..#..#|#..#..#|#.#.#.#|##...##|#.....#
X #...#|#...#|.#.#.|.#.#.|..#..|.#.#.|.#.#.|#...#|#...#
Y #...#|#...#|#...#|.#.#.|..#..|..#..|..#..|..#..|..#..
Z #####|....#|...#.|...#.|..#..|.#...|.#...|#....|#####
0 .###.|#...#|#...#|#...#|#...#|#...#|#...#|#...#|.###.
1 .#|##|.#|.#|.#|.#|.#|.#|.#
2 .###.|#...#|....#|....#|...#.|..#..|.#...|#....|#####
3 ####.|....#|....#|....#|.###.|....#|....#|....#|####.
4 #...#|#...#|#...#|#...#|#####|....#|....#|....#|....#
5 #####|#....|#....|####.|....#|....#|....#|#...#|.###.
6 .###.|#....|#....|#....|####.|#...#|#...#|#...#|.###.
7 #####|....#|....#|...#.|...#.|..#..|..#..|..#..|..#..
8 .###.|#...#|#...#|#...#|.###.|#...#|#...#|#...#|.###.
9 .###.|#...#|#...#|#...#|.####|....#|....#|....#|.###.
. .|.|.|.|.|.|.|.|#
, ..|..|..|..|..|..|..|..|.#|.#|#.
! #|#|#|#|#|#|.|.|#
? .###.|#...#|....#|....#|...#.|..#..|..#..|.....|..#..
' #|#|.|.|.|.|.|.|.
: .|.|#|.|.|.|.|#|.
- ...|...|...|...|###|...|...|...|...
+ .....|.....|..#..|..#..|#####|..#..|..#..|.....|.....
/ ....#|....#|...#.|...#.|..#..|.#...|.#...|#....|#....
& .##..|#..#.|#..#.|#.#..|.#...|#.#.#|#..#.|#..#.|.##.#
( .#|#.|#.|#.|#.|#.|#.|#.|.#
) #.|.#|.#|.#|.#|.#|.#|.#|#.
@ .......|.......|.##.##.|#######|#######|#######|.#####.|..###..|...#...
`);

function parse(src) {
  const f = {};
  for (const line of src.trim().split("\n")) f[line[0]] = line.slice(2).split("|").map(r => [...r].map(c => c === "#" ? 1 : 0));
  return f;
}

function thicken(f) {
  const out = {};
  for (const k in f) {
    const g = f[k], w = g[0].length, h = g.length;
    const o = Array.from({ length: h + 1 }, () => new Array(w + 1).fill(0));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x]) o[y][x] = o[y][x + 1] = o[y + 1][x] = o[y + 1][x + 1] = 1;
    out[k] = o;
  }
  return out;
}

const twice = f => Object.fromEntries(Object.entries(f).map(([k, g]) => [k, g.flatMap(r => { const d = r.flatMap(v => [v, v]); return [d, d]; })]));
export const FACES = {
  huge: { g: twice(thicken(TALL)), h: 20, gap: 3, space: 8, lead: 24 },
  big: { g: thicken(TALL), h: 10, gap: 2, space: 4, lead: 13 },
  tall: { g: TALL, h: 9, gap: 1, space: 3, lead: 12 },
  small: { g: SMALL, h: 7, gap: 1, space: 3, lead: 10 },
};

export const MAX_TEXT = 60;

// Text from a link or a keyboard ends up here first: a short list of characters, a short length, single spaces.
export function clean(s, keepEnd) {
  s = String(s).slice(0, 400).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase()
    .replace(/[\u2018\u2019`]/g, "'").replace(/[\u2013\u2014_]/g, "-").replace(/[\u2764\u2665]\ufe0f?|<3/g, "@")
    .replace(/\s+/g, " ").replace(keepEnd ? /[^A-Z0-9 .,!?':\-+\/&()@<]|<(?!$)/g : /[^A-Z0-9 .,!?':\-+\/&()@]/g, "").replace(/ +/g, " ").replace(/^ /, "").slice(0, MAX_TEXT);
  return keepEnd ? s : s.trim();
}

export function measure(face, s) {
  let w = 0;
  for (const c of s) w += (c === " " ? face.space - face.gap : (face.g[c] || face.g["."])[0].length) + face.gap;
  return Math.max(0, w - face.gap);
}

function wrap(face, text, max) {
  if (text.includes("\n")) return text.split("\n").flatMap(t => wrap(face, t, max));
  const lines = [];
  let cur = "";
  for (let word of text.split(" ")) {
    if (cur && measure(face, cur + " " + word) <= max) { cur += " " + word; continue; }
    if (cur) lines.push(cur);
    while (measure(face, word) > max) {              // a word wider than the cloth is broken where it has to be
      let n = word.length - 1;
      while (n > 1 && measure(face, word.slice(0, n)) > max) n--;
      lines.push(word.slice(0, n)); word = word.slice(n);
    }
    cur = word;
  }
  lines.push(cur);
  return lines;
}

// Bands. Each is a tile that repeats around the middle of the cloth. a and b are the two dyed yarns of the piece.
const mirror = rows => rows.map(r => r + [...r].slice(0, -1).reverse().join(""));
// the eight petalled rose, 15 stitches wide, drawn as one quarter and folded twice
const ROSE_Q = [
  "....a...",
  "...aaa..",
  "...aaaa.",
  ".aa.aaa.",
  "aaaa.aa.",
  ".aaaa.a.",
  "..aaaa..",
  ".......b",
];
const ROSE = (() => { const half = mirror(ROSE_Q); return [...half, ...half.slice(0, -1).reverse()]; })();
const roseTile = ROSE.map((r, y) => {
  // small crosses stand between the roses
  const cross = ["...", "...", "...", "...", "...", ".b.", "b.b", ".b.", "b.b", ".b.", "...", "...", "...", "...", "..."][y];
  return r + "." + cross + ".";
});
const BANDS = {
  rose: ["b", ".", ...roseTile, ".", "b"],
  mid: ["b.", ".", "...a...", "..aaa..", ".aa.aa.", "aa.b.aa", ".aa.aa.", "..aaa..", "...a...", ".", "b."],
  low: ["b.", ".", "a...", "aa.a", ".aa.", "."],
  dots: ["b...", ".", "..b."],
};
const flipped = b => [...b].reverse();

const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
export function gauge(W, H) {
  const phone = W < 600, flat = H < 520;
  const side = phone ? 4 : flat ? Math.max(8, W * 0.012) : W * 0.02;
  const cols = phone ? Math.round(clampN(W / 8.5, 46, 56)) : flat ? Math.round(clampN(W / 7.4, 108, 128)) : Math.round(clampN(Math.max(Math.min(108, W / 13.4), W * 0.96 / ((H - clampN(H * 0.15, 92, 190)) / 60)), 76, 150));
  const w = (W - side * 2) / cols, rh = w * 0.76;
  const drop = Math.max(flat ? 56 : 92, Math.min(H * 0.15, 190));     // the dark space under the hem where the thread hangs
  const top = -2.2 * rh;
  const rows = Math.max(24, Math.floor((H - drop - top) / rh));
  return { cols, rows, w, rh, x0: side, top, W, H };
}

// parts: [{ text, face?, color? }]. Tries the big face first and steps down until everything fits.
export function compose(g, parts, opt = {}) {
  const { cols, rows } = g, chart = new Uint8Array(cols * rows);
  const map = { ".": GROUND, a: opt.a ?? MADDER, b: opt.b ?? DARK };
  const headRoom = Math.ceil((opt.head ?? 30) / g.rh) + 3, hem = opt.hem ?? 3, room = rows - headRoom - hem;
  const max = cols - (cols < 60 ? 3 : 7);
  const LADDER = ["big", "tall", "small"], tries = [0, 1, 2, 3, 4, 5];      // each part steps down its own ladder
  const bands = opt.bands || ["rose", "mid", "low", "dots"];
  let best = null;
  search: for (const need of [1, 0]) for (const t of tries) {
    const set = [];
    let h = 0;
    parts.forEach((p, i) => {
      const steps = p.faces || LADDER, name = steps[Math.min(t, steps.length - 1)], face = FACES[name];
      const lines = wrap(face, p.text, max);
      const squeeze = Math.max(0, t - 2), lead = face.lead - Math.min(2, squeeze);      // then the lines move closer
      if (i) h += Math.max(2, (p.gap ?? 5) - squeeze);
      for (const s of lines) { set.push({ s, y: h, face, name, color: p.color ?? DARK }); h += lead; }
      h -= lead - face.h;
    });
    const all = " " + parts.map(p => p.text.replace(/\n/g, " ")).join(" ") + " ";      // no word is broken while a smaller face would hold it
    if (t < 2 && set.some(l => !all.includes(" " + l.s + " "))) continue;
    for (const b of bands) {
      const bh = BANDS[b].length;
      if (h + bh + 4 <= room) { best = { set, h, b }; break search; }
    }
    if (!need && h <= room) { best = { set, h, b: null }; break search; }
    best = best && best.h < h ? best : { set, h, b: null };
  }
  const { set, h, b } = best;
  const band = b ? BANDS[b] : [], bandTop = rows - hem - band.length;
  paint(chart, g, band, bandTop, map);
  for (let r = rows - hem; r < rows; r++) for (let c = 0; c < cols; c++) chart[r * cols + c] = map.a;
  let free = (b ? bandTop : rows - hem) - headRoom, y0 = headRoom;
  if (b && !opt.noTop) {                              // a second band at the neck when there is plenty of cloth left
    for (const k of [b, "mid", "low", "dots"]) {
      const top = flipped(BANDS[k]);
      if (h + top.length + (k === "dots" ? 7 : 12) <= free) { paint(chart, g, top, headRoom - 1, map); y0 += top.length; free -= top.length; break; }
    }
  }
  y0 += Math.max(0, Math.floor((free - h) / 2));
  const cells = [];
  for (const l of set) {
    let x = Math.round((cols - measure(l.face, l.s)) / 2);
    for (const c of l.s) {
      if (c === " ") { x += l.face.space; continue; }
      const gl = l.face.g[c] || l.face.g["."];
      for (let r = 0; r < gl.length; r++) for (let q = 0; q < gl[0].length; q++) {
        const R = y0 + l.y + r, C = x + q;
        if (gl[r][q] && R >= 0 && R < rows && C >= 0 && C < cols) { chart[R * cols + C] = c === "@" ? map.a : l.color; cells.push(R * cols + C); }
      }
      x += gl[0].length + l.face.gap;
    }
    l.x1 = x; l.row = y0 + l.y;
  }
  const last = set[set.length - 1];
  return { chart, end: { x: last.x1, row: last.row, h: last.face.h }, textTop: y0, textBottom: y0 + h, cells, lines: set.map(l => ({ text: l.s, face: l.name, broken: !(" " + parts.map(p => p.text.replace(/\n/g, " ")).join(" ") + " ").includes(" " + l.s + " ") })) };
}

function paint(chart, g, band, at, map) {
  const { cols, rows } = g;
  band.forEach((tile, i) => {
    const r = at + i, n = tile.length;
    if (r < 0 || r >= rows) return;
    const mid = n % 2 || n < 4 ? (n - 1) >> 1 : (n >> 1) - 1, cm = (cols - 1) >> 1;
    for (let c = 0; c < cols; c++) chart[r * cols + c] = map[tile[((c - cm + mid) % n + n) % n]] ?? 0;
  });
}

export { SMALL };
