import { LETTER, BREAK, tokenize, compose, SIZE } from "./net.js";
import { writeWord, PIECE } from "./hand.js";
import { Ink, Flat, wordPath, shade } from "./ink.js";
import { Pencil } from "./pencil.js";

const $ = (id) => document.getElementById(id);
const canvas = $("page"), dotsEl = $("dots"), foot = $("foot"), say = $("say"), readEl = $("read"), after = $("after");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Networks that learn the whole letter in the time they get, and in which few dots carry too much:
// see tools/read-it-to-me-again/first.mjs.
const SEEDS = [1, 2, 3, 10, 11, 13];
const LAST = 5; // with this many dots or fewer, the next reading is the last one

const truth = tokenize(LETTER);
const T = truth.length, H = SIZE.hidden;
const WORDS = truth.filter((w) => w !== BREAK).length;
const trueText = compose(truth);

// ------------------------------------------------------------------ handwriting cache

const written = new Map();
function hand(text, t) {
  const key = text + "|" + (t % 24); // enough different hands that no two neighbours match
  let g = written.get(key);
  if (!g) {
    if (written.size > 2500) written.clear();
    let s = 17 + (t % 24) * 131;
    for (let i = 0; i < text.length; i++) s = (Math.imul(s, 31) + text.charCodeAt(i)) >>> 0;
    written.set(key, (g = writeWord(text, s)));
  }
  return g;
}

// ------------------------------------------------------------------ layout

const SPACE = 98, INDENT = 190;
const L = { k: 0.13, lines: [], dots: [] };
const slots = Array.from({ length: T }, (_, t) => ({ t, text: "", p: 0, g: null, x: 0, y: 0, tx: 0, squeeze: 1, sq: 1, seen: 0, dens: 0, hit: 0, want: "", wantP: 0, age: 9, speed: 1, wait: 0, lean: 0 }));
let ghosts = [];

function breakLines(k, width) {
  const lines = [];
  let line = null, para = 0;
  const open = (a, indent) => lines.push((line = { a, b: a, indent, x: indent }));
  open(0, 0);
  for (let t = 0; t < T; t++) {
    if (truth[t] === BREAK) {
      line.b = t + 1;
      para++;
      open(t + 1, para === 4 ? -1 : INDENT);
      continue;
    }
    const w = hand(trueText[t], t).width;
    if (line.b > line.a && (line.x + w) * k > width) open(t, 0);
    line.x += w + SPACE;
    line.b = t + 1;
  }
  return lines;
}

// Lying down, the letter is on the left and the dots are a block beside it. Upright, they are
// rows of stitches under it. With room to spare, the sheet lies on a table.
function layout() {
  const w = innerWidth, h = canvas.clientHeight || innerHeight, safe = insets();
  const side = w > h * 1.08 && w > 560, table = w >= 700 && h >= 600;
  const u = table ? clamp(Math.min(w / 1440, h / 900), 0.72, 1.9) : 1;
  const mx = table ? clamp(w * 0.024, 16, 64) : 0, my = table ? clamp(h * 0.032, 16, 48) : 0;
  const S = [mx, my, w - 2 * mx, h - 2 * my];
  let left, col, top, room, perRow, gap;
  if (side) {
    const padL = table ? 66 * u : Math.max(26, safe.left + 8), padR = table ? 60 * u : Math.max(26, safe.right + 8);
    perRow = 12;
    gap = table ? 23 * u : 15.5;
    L.dx = S[0] + S[2] - padR - (perRow - 1) * gap;
    left = S[0] + padL;
    col = L.dx - (table ? 66 * u : 40) - left;
    top = S[1] + (table ? 62 * u : 36);
    room = S[1] + S[3] - top - (table ? 40 * u : 8);
  } else {
    const pad = table ? 70 * u : 24;
    left = S[0] + pad;
    col = S[2] - pad * 2;
    perRow = table ? 24 : h < 760 ? 24 : 18;
    gap = (col - 10) / (perRow - 1);
    if (gap > 30) gap = 30;
    top = S[1] + (table ? 78 * u : clamp(h * 0.07, 50, 64));
    room = S[1] + S[3] - top - Math.ceil(H / perRow) * gap - (table ? Math.max(205, 225 * u) : 150);
  }

  // the largest hand that fits
  let k = 0.3 * u, lines, lead;
  for (; k > 0.05; k *= 0.985) {
    lines = breakLines(k, col);
    lead = k * (side ? 298 : 304);
    if ((lines.length + 0.25) * lead <= room) break;
  }
  top += Math.max(0, room - (lines.length + 0.25) * lead) * (side ? 0.45 : 0.3);
  Object.assign(L, { w, h, k, lead, lines, left, col, top, gap, perRow, side, table, S, base: top + lead * 0.85 });
  if (side) L.dy = table ? Math.max(S[1] + 84 * u, L.base - lead * 0.36) : 54;
  else {
    L.dx = left + (col - (perRow - 1) * gap) / 2;
    L.dy = L.base + (lines.length - 0.3) * lead + gap * 0.9;
  }
  const rows = Math.ceil(H / perRow);
  L.dots = Array.from({ length: H }, (_, j) => {
    const c = j % perRow, r = (j / perRow) | 0, a = Math.sin(j * 127.1) * 43758.5453, b = Math.sin(j * 311.7) * 24634.6345;
    return { x: L.dx + c * L.gap + (a - Math.floor(a) - 0.5) * gap * 0.2, y: L.dy + r * gap + (b - Math.floor(b) - 0.5) * gap * 0.22 };
  });
  const pad = gap * 0.8;
  Object.assign(dotsEl.style, { left: L.dx - pad + "px", top: L.dy - pad + "px", width: (perRow - 1) * gap + pad * 2 + "px", height: (rows - 1) * gap + pad * 2 + "px" });
  const wide = (perRow - 1) * gap;
  Object.assign(foot.style, side
    ? { left: L.dx - 4 + "px", top: L.dy + rows * gap + (table ? 14 * u : 0) + "px", width: wide + (table ? 26 * u : 24) + "px" }
    : { left: left + "px", top: L.dy + rows * gap + (table ? 14 * u : 2) + "px", width: col + "px" });
  const root = document.documentElement;
  for (const [name, v] of [["--u", u], ["--mx", mx + "px"], ["--my", my + "px"], ["--dx", L.dx - 4 + "px"]]) root.style.setProperty(name, v);
  root.dataset.lie = side ? (table ? "side" : "low") : table ? "tall" : "phone";
  // two cups stood here
  const r = table ? 58 * u : 44;
  L.cups = side ? (table ? [L.dx + r * 0.75, S[1] + S[3] - r * 2.75, r] : [-999, -999, r]) : [w - mx - r * 1.9, S[1] + S[3] - r * (table ? 1.7 : 1.15), r];

  lines.forEach((l, i) => {
    l.y = L.base + i * lead;
    if (l.indent < 0) l.indent = Math.min(520, (col / k) * 0.5);
  });
  dropThreads();
  place(true);
  if (phase === "ended" && living && latest) holdOn(true);
  drawButton(side ? wide + 16 * u : Math.min(col, 330 * u), side && table);
  resolution();
}

function insets() {
  const d = document.createElement("div");
  d.style.cssText = "position:absolute;visibility:hidden;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)";
  document.body.append(d);
  const c = getComputedStyle(d), r = { left: parseFloat(c.paddingLeft) || 0, right: parseFloat(c.paddingRight) || 0 };
  d.remove();
  return r;
}

// Every line keeps its own words, so one wrong word only moves the end of its line.
// A line that grows too long is squeezed, as people do at the edge of the paper.
function place(jump) {
  for (const l of L.lines) {
    let x = l.indent;
    for (let t = l.a; t < l.b; t++) {
      const s = slots[t];
      if (s.g) x += s.g.width + SPACE;
      else if (s.want === BREAK && t < l.b - 1) x += SPACE;
    }
    const squeeze = Math.min(1, L.col / L.k / Math.max(1, x - SPACE));
    x = l.indent;
    for (let t = l.a; t < l.b; t++) {
      const s = slots[t];
      const tx = L.left + x * L.k * squeeze;
      s.ty = l.y + s.lean * L.k;
      s.sq = squeeze;
      if (jump || !s.g || s.seen === 0) {
        s.x = tx;
        s.y = s.ty;
        s.squeeze = squeeze;
      }
      s.tx = tx;
      if (s.g) x += s.g.width + SPACE;
      else if (s.want === BREAK && t < l.b - 1) x += SPACE;
    }
  }
}

// ------------------------------------------------------------------ state

let phase = "blank"; // learn, known, hurt, read, ending, ended, kept
let living = H, right = 0, before = 0, last_ = 0, touched = false;
const alive = new Uint8Array(H).fill(1);
const goneFor = new Float32Array(H).fill(99); // seconds since a dot was taken
const glow = new Float32Array(H), dotWant = new Float32Array(H);
let seed = SEEDS[(Math.random() * SEEDS.length) | 0];
let pages = []; // versions of the letter on their way down the sheet
let latest = null;
let worker, vocab, hover = -1, focus = -1, wake = 0;
let kept = null; // slots that stay, at the end

// ------------------------------------------------------------------ what a dot holds

// From a dot to every word that leaned on it when the letter was last written: a line of ink as
// fine as a hair, and a line under the word. Taken from the network and not from a list.
let threads = [];
const dropThreads = () => (threads = []);

function thread(j, t, { dens = 0.5, back = false, time = 0.35, stay = false, tau = 0.4, all = false } = {}) {
  const s = slots[t], d = L.dots[j];
  if (!s.g || !d) return;
  let x0 = s.tx, x1 = s.tx + s.g.width * L.k * s.sq;
  const y = s.ty + L.k * 26, flip = !L.side && d.x < (x0 + x1) / 2 ? -1 : 1;
  if (flip < 0) [x0, x1] = [x1, x0]; // it comes to the nearer end of the word
  const p = [[d.x, d.y]], dx = d.x - x1, dy = d.y - y;
  const a = L.side ? [d.x - dx * 0.45, d.y] : [d.x, d.y - dy * 0.55];
  const b = L.side ? [x1 + dx * 0.4, y + dy * 0.06] : [x1 + flip * clamp(Math.abs(dx) * 0.6, 10, 70), y + dy * 0.08];
  const n = Math.max(12, Math.ceil(Math.hypot(dx, dy) / 9));
  for (let i = 1; i <= n; i++) {
    const v = i / n, w = 1 - v, q = [w * w * w, 3 * w * w * v, 3 * w * v * v, v * v * v];
    p.push([0, 1].map((e) => q[0] * d[e ? "y" : "x"] + q[1] * a[e] + q[2] * b[e] + q[3] * [x1, y][e]));
  }
  for (let i = 1, m = Math.max(3, Math.ceil(Math.abs(x1 - x0) / 9)); i <= m; i++) p.push([x1 + ((x0 - x1) * i) / m, y + Math.sin(i * 0.9 + t) * 0.5]);
  if (back) p.reverse();
  const seg = new Float32Array((p.length - 1) * PIECE);
  let run = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], under = back ? i <= p.length - 1 - n : i > n;
    run += Math.hypot(bx - ax, by - ay);
    const r = (under ? 0.95 : 0.5) * (L.table ? Math.max(1, L.k / 0.19) : 0.85);
    seg.set([ax, -ay, bx, -by, 0, 0, 0, 0, r, r, run, 1.15], (i - 1) * PIECE);
  }
  threads.push({ j, t, g: { n: p.length - 1, seg, length: run }, dens, tau, stay, seen: all || calm.matches ? 1e9 : 0, speed: run / time, go: false });
}

const holds = (j, least = 0.12) => {
  if (!latest) return [];
  const out = [];
  for (let t = 0; t < T; t++) if (truth[t] !== BREAK && latest.acts[t * H + j] > least) out.push(t);
  return out;
};
function show(j, opt) {
  release();
  const has = holds(j);
  for (const t of has) thread(j, t, { stay: true, dens: 0.62, tau: 0.22, ...opt });
  if (!has.length && latest) {
    // about half of the dots hold no word on their own; show faintly where one helps the most
    let best = 0;
    for (let t = 0; t < T; t++) if (truth[t] !== BREAK && latest.acts[t * H + j] > latest.acts[best * H + j]) best = t;
    if (latest.acts[best * H + j] > 0.002) thread(j, best, { stay: true, dens: 0.26, tau: 0.22 });
  }
  shown = j;
  start();
}
function release() {
  for (const q of threads) if (q.stay && phase !== "ending" && phase !== "ended") q.stay = false;
  shown = -1;
}
let shown = -1;

const tell = (text) => {
  if (say.dataset.text === text) return;
  say.dataset.text = text;
  if (!say.textContent) return void (say.textContent = text);
  say.classList.add("gone");
  clearTimeout(tell.timer);
  tell.timer = setTimeout(() => {
    say.textContent = text;
    say.classList.remove("gone");
  }, calm.matches ? 10 : 380);
};

const count = (n) => `${n} dot${n === 1 ? "" : "s"}`;
const tally = () => {
  const bad = WORDS - right;
  return `${count(living)} left. ${!bad ? "Every word is still right." : right <= 40 ? `Only ${right} of ${WORDS} words are right.` : bad === 1 ? "One word has gone wrong." : `${bad} words have gone wrong.`}`;
};

function begin() {
  worker?.terminate();
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }) => hear(data);
  worker.onerror = () => tell("Something went wrong. The letter cannot be learned in this browser.");
  alive.fill(1);
  goneFor.fill(99);
  living = H;
  touched = false;
  turn = 0;
  last_ = 0;
  rings = 1;
  kept = null;
  pages = [];
  dropThreads();
  clearTimeout(alone.timer);
  phase = "learn";
  for (const s of slots) {
    s.want = "";
    s.wantP = 0;
  }
  readEl.hidden = after.hidden = true;
  readEl.classList.remove("on", "busy");
  after.classList.remove("on");
  tell(`${H} dots are learning a letter by heart.`);
  worker.postMessage({ seed });
  start();
}

function hear(m) {
  if (m.phase === "ready") {
    vocab = m.vocab;
    return;
  }
  if (phase === "ending" || phase === "ended" || phase === "kept") return;
  const list = Array.from(m.ids, (i) => vocab[i]);
  m.words = compose(list);
  m.ok = list.map((w, t) => w === truth[t]);
  m.right = m.ok.reduce((n, o, t) => n + (o && truth[t] !== BREAK), 0);
  m.at = 0;
  // a page on its way down is overtaken by the next one, never by three
  if (pages.length > 2) pages.splice(1, 1);
  pages.push(m);
  latest = m;
  right = m.right;
  if (m.phase === "learned") {
    phase = "known";
    tell("It knows the letter by heart. Touch a dot to take it away.");
    later(6500);
  } else if (m.phase === "hurt") {
    phase = "hurt";
    if (living === 0) return finish();
    tell(tally());
    if (right < WORDS) offer();
  } else if (m.phase === "readed") {
    phase = "hurt";
    if (living <= LAST) return finish();
    readEl.classList.remove("busy");
    tell(right === WORDS ? "It has the whole letter again." : `It has ${right} of ${WORDS} words. ${last_ ? `Last time, ${last_}.` : right > before ? `Before, ${before}.` : "Nothing came back."}`);
    last_ = right;
    later(4200);
    if (right === WORDS) setTimeout(() => phase === "hurt" && right === WORDS && readEl.classList.remove("on"), 300);
  }
  if (/ed$|hurt/.test(m.phase)) $("letter").textContent = m.words.join(" ").replace(/ ?\n ?/g, "\n");
  start();
}

function offer() {
  readEl.hidden = false;
  requestAnimationFrame(() => readEl.classList.add("on"));
}

function take(j) {
  if (!alive[j]) return;
  if (phase === "learn") {
    // show what it is learning
    glow[j] = 1.4;
    release();
    for (const t of holds(j)) thread(j, t, { dens: 0.6, time: 0.3, tau: 0.6 });
    tell("Still learning. A few seconds more.");
    clearTimeout(take.timer);
    take.timer = setTimeout(() => phase === "learn" && tell(`${H} dots are learning a letter by heart.`), 2400);
    return start();
  }
  if (phase !== "known" && phase !== "hurt" && phase !== "read") return;
  alive[j] = 0;
  goneFor[j] = 0;
  living--;
  // its words lose their ink before the letter is written again
  const had = threads.some((q) => q.stay && q.j === j);
  if (!had) release();
  for (const t of holds(j)) {
    slots[t].hit = 1;
    if (!had && threads.length < 60) thread(j, t, { dens: 0.75, time: 0.12, tau: 0.45 });
  }
  release();
  pencil.tick();
  worker.postMessage({ remove: j });
  start();
}

function readAgain() {
  if (phase !== "hurt" || !living) return;
  phase = "read";
  before = right;
  readEl.classList.add("busy");
  tell("Listening.");
  worker.postMessage({ read: true });
  start();
}
readEl.onclick = readAgain;

// When nobody touches it, the page does it all by itself, slowly, until somebody does.
let turn = 0, goal = 0;
function later(ms) {
  clearTimeout(alone.timer);
  if (!touched && !document.hidden) alone.timer = setTimeout(alone, ms);
}
function alone() {
  if (touched || document.hidden) return;
  if (phase === "ended") {
    if (!calm.matches) $("anew").click();
    return;
  }
  if (phase !== "known" && phase !== "hurt") return later(1500);
  if (calm.matches && turn > 4) return release(), start();
  const left = [...alive.keys()].filter((j) => alive[j]);
  const some = left.filter((q) => holds(q).length); // one that is holding something
  const j = (some.length ? some : left)[(Math.random() * (some.length || left.length)) | 0];
  if (phase === "known" && turn < 5) {
    if (turn++ === 0) goal = living - 9;
    show(j);
    return later(2300);
  }
  if (living > goal && living > LAST) {
    take(j);
    return later(phase === "known" ? 1500 : living > goal ? 640 : 3200);
  }
  goal = Math.max(LAST, living - Math.round(living * 0.3));
  readAgain();
  later(9000);
}
addEventListener("pointerdown", () => ((touched = true), clearTimeout(alone.timer)), true);
addEventListener("keydown", () => ((touched = true), clearTimeout(alone.timer)), true);
addEventListener("pointermove", (e) => e.pointerType === "mouse" && !touched && (phase === "known" || phase === "hurt") && later(8000));

// The end. Words that are wrong are let go, what is right stays where it is, and the last dots
// show which words they are holding.
let rings = 1;
function finish() {
  phase = "ending";
  readEl.classList.remove("on");
  document.body.classList.add("quiet");
  release();
  say.classList.add("gone");
  const m = latest;
  kept = m.ok.map((o, t) => o && living > 0 && truth[t] !== BREAK);
  $("letter").textContent = kept.map((o, t) => (o ? m.words[t] : "")).filter(Boolean).join(" ");
  const step = (ms, f) => setTimeout(() => phase === "ending" && (f(), start()), ms);
  step(living ? 1400 : 500, () => {
    pages = [];
    slots.forEach((s, t) => (s.fade = kept[t] ? 0 : 0.2 + Math.random() * 4.6));
  });
  if (living) step(7200, holdOn);
  step(living ? 9400 : 5200, () => {
    readEl.hidden = true;
    tell(living ? "Nobody chose what it kept." : "There is nothing left to read it to.");
  });
  step(living ? 13000 : 8000, () => {
    phase = "ended";
    after.hidden = false;
    $("keep").hidden = $("link").hidden = !living;
    requestAnimationFrame(() => after.classList.add("on"));
    later(24000);
  });
}
function holdOn(all) {
  for (let t = 0; t < T; t++) {
    if (!kept[t]) continue;
    let best = -1;
    for (let j = 0; j < H; j++) if (alive[j] && (best < 0 || latest.acts[t * H + j] > latest.acts[t * H + best])) best = j;
    if (best >= 0) thread(best, t, { stay: true, dens: 0.34, time: 1.6 + (t % 5) * 0.2, all: all === true });
  }
}

// ------------------------------------------------------------------ keeping the last page

function pack() {
  const bits = [...kept.map(Number), ...alive];
  const bytes = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((b, i) => (bytes[i >> 3] |= b << (i & 7)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unpack(s) {
  try {
    const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    if (raw.length !== Math.ceil((T + H) / 8)) return false;
    const bit = (i) => (raw.charCodeAt(i >> 3) >> (i & 7)) & 1;
    kept = truth.map((w, t) => !!bit(t) && w !== BREAK);
    living = 0;
    for (let j = 0; j < H; j++) living += alive[j] = bit(T + j);
    return kept.some(Boolean);
  } catch {
    return false;
  }
}

function showKept() {
  phase = "kept";
  slots.forEach((s, t) => {
    s.want = kept[t] ? trueText[t] : "";
    s.wantP = 1;
    s.wait = 0.4 + (t / T) * 3.5;
    s.fade = 0;
  });
  for (let j = 0; j < H; j++) goneFor[j] = alive[j] ? 99 : 60;
  $("letter").textContent = trueText.filter((_, t) => kept[t]).join(" ");
  tell(`A letter learned by heart, with ${count(living)} left. Nobody chose what it kept.`);
  after.hidden = false;
  $("keep").hidden = $("link").hidden = true;
  hour = 1;
  rings = 0.25;
  document.body.classList.add("quiet");
  $("anew").textContent = "read the whole letter";
  after.classList.add("on");
  start();
}

$("anew").onclick = () => {
  history.replaceState(null, "", location.pathname + location.search);
  $("anew").textContent = "begin again";
  document.body.classList.remove("quiet");
  seed = SEEDS[(Math.random() * SEEDS.length) | 0];
  begin();
};

$("link").onclick = async (e) => {
  const url = location.origin + location.pathname + "#" + pack();
  history.replaceState(null, "", url);
  try {
    await navigator.clipboard.writeText(url);
    e.target.textContent = "copied";
  } catch {
    e.target.textContent = "the link is in the address bar";
  }
  setTimeout(() => (e.target.textContent = "copy a link to it"), 2600);
};

$("keep").onclick = async () => {
  render();
  const c = document.createElement("canvas");
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext("2d");
  g.drawImage(canvas, 0, 0);
  const s = getComputedStyle(say), d = canvas.width / L.w, box = say.getBoundingClientRect();
  g.scale(d, d);
  g.font = `${s.fontSize} ${s.fontFamily}`;
  g.fillStyle = s.color;
  g.textBaseline = "middle";
  let line = "", y = box.top + parseFloat(s.lineHeight) / 2;
  for (const w of "Nobody chose what it kept.".split(" ")) {
    if (line && g.measureText(line + w).width > box.width) {
      g.fillText(line, box.left, y);
      line = "";
      y += parseFloat(s.lineHeight);
    }
    line += w + " ";
  }
  g.fillText(line, box.left, y);
  const blob = await new Promise((done) => c.toBlob(done, "image/png"));
  const file = new File([blob], "what-it-kept.png", { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch {}
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

// ------------------------------------------------------------------ touching the dots

const nearest = (x, y, reach) => {
  let best = -1, far = reach * reach;
  L.dots.forEach((d, j) => {
    const q = (d.x - x) ** 2 + (d.y - y) ** 2;
    if (alive[j] && q < far) {
      far = q;
      best = j;
    }
  });
  return best;
};
let held = false, lastX = 0, lastY = 0;
dotsEl.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  held = true;
  focus = -1;
  lastX = e.clientX;
  lastY = e.clientY;
  dotsEl.setPointerCapture(e.pointerId);
  const j = nearest(e.clientX, e.clientY, Math.max(L.gap * 1.5, e.pointerType === "touch" ? 26 : 18));
  if (j >= 0) take(j);
});
dotsEl.addEventListener("pointermove", (e) => {
  if (held) {
    // a stroke across the dots takes every dot it crosses
    const n = Math.ceil(Math.hypot(e.clientX - lastX, e.clientY - lastY) / 5);
    for (let i = 1; i <= n; i++) {
      const j = nearest(lastX + ((e.clientX - lastX) * i) / n, lastY + ((e.clientY - lastY) * i) / n, L.gap * 0.5);
      if (j >= 0) take(j);
    }
    lastX = e.clientX;
    lastY = e.clientY;
  }
  const h = e.pointerType === "mouse" ? nearest(e.clientX, e.clientY, L.gap * 1.2) : -1;
  if (h !== hover) {
    hover = h;
    dotsEl.classList.toggle("near", h >= 0 && phase !== "learn");
    if (h >= 0 && !held && (phase === "known" || phase === "hurt")) show(h);
    else release();
    start();
  }
});
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) dotsEl.addEventListener(n, () => (held = false));
dotsEl.addEventListener("pointerleave", () => {
  hover = -1;
  release();
  start();
});
dotsEl.addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: L.perRow, ArrowUp: -L.perRow }[e.key];
  if (step) {
    e.preventDefault();
    if (focus < 0) focus = alive.indexOf(1);
    else for (let i = 0, j = focus; i < H; i++) {
      j += step;
      if (j < 0 || j >= H) break;
      if (alive[j]) {
        focus = j;
        break;
      }
    }
  } else if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    if (e.repeat) return;
    if (focus < 0) focus = alive.indexOf(1);
    else {
      take(focus);
      if (phase !== "learn") {
        const d = L.dots[focus];
        focus = d ? nearest(d.x, d.y, 1e4) : -1;
      }
    }
  } else return;
  if (focus >= 0 && (phase === "known" || phase === "hurt")) show(focus);
  start();
});
dotsEl.addEventListener("focus", () => {
  if (dotsEl.matches(":focus-visible")) focus = Math.max(focus, alive.indexOf(1));
  start();
});
dotsEl.addEventListener("blur", () => {
  focus = -1;
  release();
  start();
});

// ------------------------------------------------------------------ the pen

let ink, scale = 1;
try {
  ink = new Ink(canvas);
} catch {
  ink = new Flat(canvas);
}
canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
canvas.addEventListener("webglcontextrestored", () => {
  ink.build();
  resolution();
});

function resolution() {
  const area = L.w * L.h;
  const most = L.w <= 900 ? 2.6e6 : 7e6;
  const dpr = clamp(Math.min(devicePixelRatio || 1, 2.5), 1, Math.max(1, Math.sqrt(most / area))) * scale;
  ink.size(L.w, L.h, dpr, [L.base, L.lead, L.lines.length], [L.left, L.left + L.col], L.S, L.cups);
  start();
}

const list = [];
const dotData = new Float32Array(H * 8 + 8);
let hour = 0, told = -1;
let last = 0, running = false, slow = 0, frames = 0;

function start() {
  wake = 0.6;
  if (running || document.hidden) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function frame(now) {
  if (document.hidden) return void (running = false);
  const real = (now - last) / 1000;
  const dt = clamp(real, 0.001, 0.05);
  last = now;
  // when the machine cannot keep up, fewer pixels
  if (real > 0.001 && real < 0.3) {
    slow = slow * 0.95 + real * 0.05;
    if (++frames > 60 && slow > 0.026 && scale > 0.6) {
      scale *= 0.82;
      frames = 0;
      resolution();
    }
  }
  const busy = advance(dt);
  render();
  wake = busy ? 0.6 : wake - dt;
  if (wake > 0) requestAnimationFrame(frame);
  else {
    running = false;
    pencil.press(0);
  }
}

const SWEEP = { learn: 0.95, learned: 0.95, hurt: 0.75, read: 0.85, readed: 0.9 };

function advance(dt) {
  let busy = pages.length > 0, moved = false, writing = 0;
  const still = calm.matches;

  // the hour follows the dots; the last light goes at the end
  const late = phase === "ending" || phase === "ended" || phase === "kept" ? 1 : 0.7 * Math.pow(1 - living / H, 1.15);
  if (Math.abs(late - hour) > 0.0015) {
    hour += (late - hour) * (1 - Math.exp(-dt / (late < hour ? 0.9 : phase === "ending" ? 3.2 : 1.4)));
    busy = true;
  }
  if (Math.abs(hour - told) > 0.03 || (!busy && hour !== told)) {
    told = hour;
    const c = shade(hour);
    document.documentElement.style.background = c;
    document.querySelector("meta[name=theme-color]").content = c;
  }
  const bare = phase === "ending" || phase === "ended" ? 0 : phase === "kept" ? 0.25 : 1;
  if (Math.abs(bare - rings) > 0.01) {
    rings += (bare - rings) * (1 - Math.exp(-dt / 2.2));
    busy = true;
  }
  for (const q of threads) {
    if (q.seen < q.g.length) {
      q.seen += q.speed * dt;
      busy = true;
      if (q.seen >= q.g.length) q.seen = 1e9;
    } else if (!q.stay) {
      q.dens *= Math.exp(-dt / q.tau);
      busy = true;
    }
  }
  if (threads.length) threads = threads.filter((q) => q.dens > 0.012);

  // each version of the letter runs down the page like a reader's eye
  dotWant.fill(0);
  for (const m of pages) {
    const from = Math.floor(m.at);
    m.at += still ? T : (dt * T) / SWEEP[m.phase];
    const to = Math.min(T, Math.floor(m.at));
    for (let t = from; t < to; t++) {
      const s = slots[t];
      s.want = m.words[t];
      s.wantP = m.ps[t];
      // while it learns, now and then you see which dot a word goes to
      if (!still && (m.phase === "learn" || m.phase === "read") && threads.length < 7 && s.g && (t * 7 + (m.pass | 0) * 13) % 11 === 0) {
        let best = -1;
        for (let j = 0; j < H; j++) if (alive[j] && (best < 0 || m.acts[t * H + j] > m.acts[t * H + best])) best = j;
        if (best >= 0) thread(best, t, { back: true, dens: 0.34, time: 0.45, tau: 0.22 });
      }
      for (let j = 0; j < H; j++) if (m.acts[t * H + j] > 0.06) dotWant[j] = Math.max(dotWant[j], m.acts[t * H + j]);
    }
  }
  pages = pages.filter((m) => m.at < T);

  for (const s of slots) {
    s.age += dt;
    if (s.fade > 0) {
      s.fade -= dt;
      if (s.fade <= 0) {
        s.want = "";
        s.letGo = true;
      }
      busy = true;
    }
    const idle = s.seen >= (s.g ? s.g.length : 0) || s.age > 0.5;
    if (s.want !== s.text && idle) {
      if (s.wait > 0) {
        s.wait -= dt;
        busy = true;
      } else {
        if (s.g && s.dens > 0.01) ghosts.push({ ...s, tau: s.letGo ? 1.3 : phase === "learn" ? 0.14 : 0.3 });
        s.letGo = false;
        s.text = s.want;
        s.g = s.text && s.text !== BREAK ? hand(s.text, s.t) : null;
        s.seen = still ? 1e9 : 0;
        s.age = 0;
        s.dens = 0;
        s.lean = Math.sin(s.t * 12.9 + s.text.length) * 5;
        s.shake = 1 - smooth(0.25, 0.9, s.wantP);
        moved = true;
        // a sure hand is quick; an unsure one stops halfway
        const sure = smooth(0.1, 0.8, s.wantP);
        const time = phase === "kept" ? 0.9 : phase === "learn" ? 0.16 + 0.2 * sure : 0.75 - 0.35 * sure;
        s.speed = s.g ? s.g.length / time : 1;
        s.stop = sure < 0.7 ? 0.3 + 0.4 * ((s.t * 0.618) % 1) : 2;
      }
    }
    if (!s.g) {
      s.p = s.wantP;
      continue;
    }
    if (s.seen < s.g.length) {
      const u = s.seen / s.g.length;
      const drag = Math.abs(u - s.stop) < 0.07 ? 0.16 : 1;
      s.seen += s.speed * drag * dt * (1.25 - 0.5 * u);
      writing += s.dens * drag;
      busy = true;
      if (s.seen >= s.g.length) s.seen = 1e9;
    }
    const keep = kept && kept[s.t] ? 1 : 0;
    const p = keep ? 1 : s.wantP;
    if (s.hit > 0.01) {
      s.hit *= Math.exp(-dt / 0.55);
      busy = true;
    }
    const dens = (0.27 + 0.73 * Math.pow(smooth(0.04, 0.74, p), 0.9)) * (1 - 0.72 * s.hit);
    const shake = keep ? s.shake : 0.95 * (1 - smooth(0.25, 0.9, p));
    const quick = 1 - Math.exp(-dt * (keep ? 0.9 : 7)), slowly = 1 - Math.exp(-dt * 3);
    if (Math.abs(dens - s.dens) > 0.004 || Math.abs(shake - s.shake) > 0.01) busy = true;
    s.dens += (dens - s.dens) * quick;
    s.shake += (shake - s.shake) * slowly;
  }
  if (moved) place(false);
  const slide = still ? 1 : 1 - Math.exp(-dt * 9);
  for (const s of slots) {
    if (Math.abs(s.tx - s.x) > 0.05 || Math.abs(s.sq - s.squeeze) > 0.001) busy = true;
    s.x += (s.tx - s.x) * slide;
    s.squeeze += (s.sq - s.squeeze) * slide;
    s.y = s.ty;
  }
  for (const g of ghosts) g.dens *= Math.exp(-dt / g.tau);
  ghosts = ghosts.filter((g) => g.dens > 0.006);
  if (ghosts.length) busy = true;

  for (let j = 0; j < H; j++) {
    const want = Math.min(1, dotWant[j] * 1.4) + (j === hover || j === shown ? 0.8 : 0);
    const rate = want > glow[j] ? 26 : 5;
    glow[j] += (want - glow[j]) * (1 - Math.exp(-dt * rate));
    if (glow[j] > 0.01) busy = true;
    if (goneFor[j] < 2.5) {
      goneFor[j] += dt;
      busy = true;
    }
  }
  pencil.press(writing);
  return busy;
}

function render() {
  list.length = 0;
  for (const q of threads) list.push({ g: q.g, x: 0, y: 0, k: 1, squeeze: 1, shake: 0, dens: q.dens, seen: q.seen, bold: 1 });
  for (const g of ghosts) list.push({ g: g.g, x: g.x, y: g.y, k: L.k, squeeze: g.squeeze, shake: g.shake, dens: g.dens, seen: g.seen, bold: 1 });
  for (const s of slots) if (s.g) list.push({ g: s.g, x: s.x, y: s.y, k: L.k, squeeze: s.squeeze, shake: s.shake, dens: s.dens, seen: s.seen, bold: 0.88 + 0.16 * s.dens });
  const r0 = L.gap * (L.side && L.table ? 0.2 : 0.21);
  let n = 0;
  for (let j = 0; j < H; j++) {
    const d = L.dots[j], o = n++ * 8, a = alive[j], t = goneFor[j];
    const lift = a ? 0 : smooth(0, 0.9, t);
    dotData[o] = d.x;
    dotData[o + 1] = d.y;
    dotData[o + 2] = r0 * (a ? 1 + 0.55 * Math.min(1.2, glow[j]) : 1.05 + 0.4 * lift);
    dotData[o + 3] = a ? 0.8 + 0.3 * Math.min(1, glow[j]) : 0.8 * (1 - lift) + 0.02 * lift * rings;
    dotData[o + 4] = (j * 0.618) % 1;
    dotData[o + 5] = a ? 0 : 0.13 * smooth(0.1, 0.8, t) * rings;
    dotData[o + 6] = Math.min(1, glow[j]);
    dotData[o + 7] = 0;
  }
  if (focus >= 0 && alive[focus]) {
    const o = n++ * 8, d = L.dots[focus];
    dotData.set([d.x, d.y, r0 * 2.6, 0, 0.3, 0.9, 0, 0], o);
  }
  ink.draw(list, dotData, n, hour);
}

// ------------------------------------------------------------------ the one button, in the same hand

function drawButton(room, two) {
  const c = readEl.querySelector("canvas"), d = Math.min(3, devicePixelRatio || 1);
  const rows = (two ? ["read it", "to me again"] : ["read it to me again"]).map((r) => r.split(" ").map((w, i) => writeWord(w, 900 + i * 7 + w.length)));
  const long = (r) => r.reduce((x, g) => x + g.width + SPACE, -SPACE);
  const full = Math.max(...rows.map(long)), k = Math.min(L.k * 1.12, room / full);
  const lead = k * 270, width = full * k, height = k * 325 + lead * (rows.length - 1);
  c.width = Math.ceil((width + 12) * d);
  c.height = Math.ceil(height * d);
  c.style.width = c.width / d + "px";
  c.style.height = c.height / d + "px";
  const g = c.getContext("2d");
  g.scale(d, d);
  g.fillStyle = "#0f2145";
  rows.forEach((r, i) => {
    let x = 4 + i * k * 40;
    if (i) x = Math.min(x, room - long(r) * k);
    for (const w of r) {
      g.fill(wordPath(w, x, k * 212 + i * lead, k));
      x += (w.width + SPACE) * k;
    }
  });
}

// ------------------------------------------------------------------ sound, hidden tabs, sizes

const pencil = new Pencil();
$("sound").onclick = (e) => {
  const on = pencil.toggle();
  e.target.setAttribute("aria-pressed", on);
  e.target.textContent = on ? "quiet the pencil" : "hear the pencil";
};

document.addEventListener("visibilitychange", () => {
  worker?.postMessage({ paused: document.hidden });
  clearTimeout(alone.timer);
  if (!document.hidden) later(5000);
  pencil.sleep(document.hidden);
  if (!document.hidden) start();
});

let sizing = 0;
addEventListener("resize", () => {
  cancelAnimationFrame(sizing);
  sizing = requestAnimationFrame(layout);
});

layout();
if (location.hash.length > 20 && unpack(location.hash.slice(1))) showKept();
else {
  alive.fill(1);
  begin();
}

// a door for the tests
window.piece = { get state() { return { phase, living, right, words: WORDS, scale, hour, threads: threads.length, pass: latest?.pass, running, text: $("letter").textContent, dots: L.dots, alive: [...alive] }; }, rush: (n = 600) => worker.postMessage({ rush: n }), take };
