// What lies over the picture: the glowing press, names on the die, digits over the adder, logic symbols, voltages.
import { LAMBDA } from "./layout.js";
import { MM } from "./machine.js";
import { OPS } from "./program.js";
import { VDD, channelElectrons } from "./story.js";

const IV = "#fff0cd", INK = "#0d141c";
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const FACE = 'Archivo, "Helvetica Neue", Helvetica, Arial, sans-serif', TYPE = '"Courier Prime", "Courier New", Courier, monospace';

export class Notes {
  constructor(canvas, N, L) {
    this.c = canvas; this.g = canvas.getContext("2d"); this.N = N; this.L = L;
    const box = (f) => { const o = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; N.gates.forEach((g) => { if (!f(g)) return; const p = L.gatePos[g.id]; o.x0 = Math.min(o.x0, p.x); o.y0 = Math.min(o.y0, p.y); o.x1 = Math.max(o.x1, p.x + p.w); o.y1 = Math.max(o.y1, p.y + p.h); }); return o; };
    this.adder = box((g) => g.block === "alu");
    this.slices = Array.from({ length: 8 }, (_, b) => { let s = 0, n = 0; N.gates.forEach((g) => { if (g.block === "alu" && g.bit === b) { s += L.gatePos[g.id].x + L.gatePos[g.id].w / 2; n++; } }); return s / n; });
    const mean = (...bl) => { let x = 0, y = 0, n = 0; N.gates.forEach((g) => { if (bl.includes(g.block)) { const p = L.gatePos[g.id]; x += p.x + p.w / 2; y += p.y + 32; n++; } }); return [x / n, y / n]; };
    const B = L.B, mid = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    this.labels = [["Program", ...mid(B.rom)], ["Variables", ...mid(B.xram)], ["Picture", (B.vram.x0 + B.vram.x1) / 2, B.vram.y1 - 90], ["Instruction", ...mean("ir")], ["Counter", ...mean("pc")], ["Decoder", ...mean("decode")], ["Accumulator", ...mean("acc")], ["Adder", ...mean("alu")]];
    const kind = { alu: "Adder", acc: "Accumulator", res: "Accumulator", ir: "Instruction", pc: "Counter", decode: "Decoder", romdec: "Program", rommux: "Program", xio: "Variables" }; this.area = new Array(N.names.length).fill("");
    N.gates.forEach((g) => (this.area[g.out] = kind[g.block] || "")); N.rom.bl.concat(N.rom.wl).forEach((x) => (this.area[x] = "Program")); N.xram.q.concat(N.xram.bl).forEach((x) => (this.area[x] = "Variables")); N.vram.q.concat(N.vram.wl, N.vram.bl).forEach((x) => (this.area[x] = "Picture"));
  }
  resize(w, h, r) { this.W = w; this.H = h; this.r = r; this.c.width = Math.round(w * r); this.c.height = Math.round(h * r); }
  setStory(S, A) { this.S = S; this.A = A; }
  solidView() { const g = this.L.gatePos[this.S.gate]; return (this.solid = { x0: g.x - 60, x1: g.x + g.w + 60, y0: g.y - 40, y1: g.y + g.h + 60 }); }
  X(x) { return (x - this.cam.x) * this.cam.k + this.W / 2; }
  Y(y) { return this.H / 2 - (y - this.cam.y) * this.cam.k; }
  text(s, x, y, px, o = {}) {
    const g = this.g; g.font = `${o.w || 600} ${px}px ${o.type ? TYPE : FACE}`; if ("fontStretch" in g && !o.type) g.fontStretch = o.wide ? "semi-condensed" : "extra-condensed";
    g.textAlign = o.al || "center"; g.textBaseline = o.base || "middle";
    if (o.soft) { g.shadowColor = "rgba(8,13,19,.95)"; g.shadowBlur = px * 0.55 * this.r; g.fillStyle = o.fill || IV; for (let i = 0; i < 4; i++) g.fillText(s, x, y); g.shadowColor = "transparent"; g.shadowBlur = 0; return; }
    if (o.halo !== 0) { g.lineJoin = "round"; g.lineWidth = o.halo || Math.max(3, px * 0.22); g.strokeStyle = o.back || INK; g.strokeText(s, x, y); }
    g.fillStyle = o.fill || IV; g.fillText(s, x, y);
  }
  draw(o) {
    const g = this.g, d = o.d; this.cam = o.cam; g.setTransform(this.r, 0, 0, this.r, 0, 0);
    if (this.used) g.clearRect(0, 0, this.W, this.H); this.used = false;
    const layer = (a, f) => { if (a > 0.01) { this.used = true; g.save(); g.globalAlpha = a; f.call(this, o); g.restore(); } };
    layer(1 - smooth(0.25, 0.6, d), this.machine);
    if (o.route) layer(smooth(0.5, 0.9, d) * (1 - smooth(4.12, 4.4, d)), this.press);
    layer(smooth(0.72, 1, d) * (1 - smooth(1.15, 1.5, d)), this.chip);
    layer(smooth(1.6, 1.95, d) * (1 - smooth(2.2, 2.5, d)), this.sum);
    layer(smooth(2.55, 2.9, d) * (1 - smooth(3.2, 3.6, d)), this.gates);
    layer(smooth(3.65, 3.95, d) * (1 - smooth(4.05, 4.25, d)), this.fets);
    layer(smooth(4.75, 5, d), this.charge);
  }
  // a point on the route, by the length walked
  at(r, s) { let a = 0, b = r.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; r.s[m] <= s ? (a = m) : (b = m); } const u = clamp((s - r.s[a]) / Math.max(1e-6, r.s[b] - r.s[a])); return [r.x[a] + (r.x[b] - r.x[a]) * u, r.y[a] + (r.y[b] - r.y[a]) * u, a]; }
  // a soft halo around the path that is set, out of many thin steps so that none of them shows
  halo(w, reach, a) { const g = this.g; const n = clamp(Math.round(reach / 5), 6, 26); for (let i = 0; i < n; i++) { const u = (i + 1) / n; g.strokeStyle = `rgba(255,${168 - 40 * u | 0},${70 - 34 * u | 0},${(a * Math.pow(1 - u * 0.96, 1.4) * 1.25) / n})`; g.lineWidth = w + reach * Math.pow(u, 1.25); g.stroke(); } }
  // the press as one line of light through the real wires
  press(o) {
    const g = this.g, r = o.route, k = this.cam.k, h = o.head, px = this.W / k, tail = Math.max(px * 0.34, 220), w = clamp(k * 1.5, this.W < 700 ? 1.7 : 1.9, 11);
    const line = (a, b) => { a = Math.max(0, a); if (b <= a) return false; const p = this.at(r, a), q = this.at(r, b); g.beginPath(); g.moveTo(this.X(p[0]), this.Y(p[1])); for (let i = p[2] + 1; i <= q[2]; i++) g.lineTo(this.X(r.x[i]), this.Y(r.y[i])); g.lineTo(this.X(q[0]), this.Y(q[1])); return true; };
    g.lineJoin = "round"; g.lineCap = "round"; g.globalCompositeOperation = "lighter";
    // the way already walked: all of it on the chip, only the last part of it from close by
    const old = 1 - 0.72 * smooth(1.45, 1.9, o.d); if (line(0, h)) { g.strokeStyle = `rgba(255,150,40,${0.10 * old})`; g.lineWidth = w * 3; g.stroke(); g.strokeStyle = `rgba(255,178,72,${0.78 * old})`; g.lineWidth = w; g.stroke(); }
    if (old < 0.9 && line(h - 1100, h)) { g.strokeStyle = `rgba(255,178,72,${0.8 * (1 - old)})`; g.lineWidth = w; g.stroke(); }
    for (let i = 0; i < 5; i++) if (line(h - tail * Math.pow(0.52, i), h)) { if (i === 1 || i === 3) this.halo(w, w * 13 + 6, i === 1 ? 0.8 : 1.2); g.strokeStyle = "rgba(255,236,190,.34)"; g.lineWidth = w * (1 + 0.12 * i); g.stroke(); }
    const [x, y] = this.at(r, h), X = this.X(x), Y = this.Y(y), R = w * 9 + 14, f = g.createRadialGradient(X, Y, 0, X, Y, R); f.addColorStop(0, "rgba(255,246,220,1)"); f.addColorStop(0.10, "rgba(255,232,180,.9)"); f.addColorStop(0.24, "rgba(255,180,80,.34)"); f.addColorStop(0.55, "rgba(255,140,40,.10)"); f.addColorStop(1, "rgba(255,120,20,0)"); g.fillStyle = f; g.fillRect(X - R, Y - R, 2 * R, 2 * R);
  }
  machine() {
    const D = this.L.die, x = (D.x0 + D.x1) / 2, y = (D.y0 + D.y1) / 2, k = this.cam.k * MM;
    this.text("GUPPY 8", this.X(x - 25.3 * MM), this.Y(y + 7.1 * MM), 3.05 * k, { al: "left", halo: 0, fill: "#3b454b", w: 700, wide: 1 });
  }
  chip(o) {
    const u = clamp(this.W / 900, 0.86, 1.25) * (this.W > 1900 ? 1.35 : 1), r = o.route, seen = {}; if (r) for (const m of r.marks) { if (m.s > o.head) break; const a = this.area[m.net]; if (a) seen[a] = m.s; }
    const base = this.g.globalAlpha;
    for (const [s, x, y] of this.labels) {
      const lit = seen[s] === undefined ? 0 : Math.exp(-Math.max(0, o.head - seen[s] - 500) / 2600), f = 19 * u, X = this.X(x), Y = this.Y(y); this.g.globalAlpha = base * (0.66 + 0.34 * lit) * clamp((Math.min(X, this.W - X) - 26) / 26) * (X < 120 ? clamp((Y - 62) / 20) : 1);
      this.text(s, X, Y, f, { w: 650, soft: 1, fill: lit > 0.5 ? "#ffffff" : IV });
      // what the instruction register holds right now
      if (s === "Instruction") { const w = this.N.word; let v = 0; for (let i = 0; i < 12; i++) v |= o.val[w[i]] << i; const n = v & 255, op = v >> 8; this.text(OPS[op] + (op === 3 || op === 4 || op > 8 && op < 13 ? "" : " " + n), X, Y + f * 1.08, f * 0.96, { soft: 1, type: 1, w: 700, fill: "#ffd98c" }); }
    }
    this.g.globalAlpha = base;
  }
  sum(o) {
    const { S, volt, val, act } = o, N = this.N, g = this.g, a = this.adder, X = this.slices.map((x) => this.X(x)), step = (X[0] - X[7]) / 7;
    const room = this.Y(a.y1) - (this.tall ? 74 : 52), fs = Math.min(step * 1.12, room * 1.05, 230), yM = this.Y(a.y1) - fs * 0.47, small = clamp(fs * 0.13, 14, 24), yB = this.Y(a.y0) + small * 1.3, base0 = g.globalAlpha; let base = base0;
    { const h = fs * 1.05, G = g.createLinearGradient(0, yM - h, 0, yM + h); G.addColorStop(0, "rgba(13,17,25,0)"); G.addColorStop(0.32, "rgba(13,17,25,.74)"); G.addColorStop(0.68, "rgba(13,17,25,.74)"); G.addColorStop(1, "rgba(13,17,25,0)"); g.fillStyle = G; g.fillRect(0, yM - h, this.W, 2 * h); }
    N.alu.forEach((q, b) => {
      base = base0 * (this.H < 480 && !this.tall ? clamp((X[b] - 350) / 40) : 1); if (base < 0.02) return; g.globalAlpha = base;
      const v = clamp(volt[q.s]), x = X[b];
      g.globalAlpha = base * (1 - v); this.text("0", x, yM, fs, { halo: 0, w: 750, fill: "rgba(168,188,208,.42)" });
      if (v > 0.02) { const R = fs * 0.95, G = g.createRadialGradient(x, yM, 0, x, yM, R), e = 0.16 + 0.34 * clamp(act[q.s]); G.addColorStop(0, `rgba(255,150,50,${e})`); G.addColorStop(0.5, `rgba(255,120,40,${e * 0.36})`); G.addColorStop(1, "rgba(255,110,30,0)"); g.globalAlpha = base * v; g.fillStyle = G; g.fillRect(x - R, yM - R, 2 * R, 2 * R); this.text("1", x, yM, fs, { halo: 0, w: 750 }); } g.globalAlpha = base;
      this.text("bit " + b, x, yB, small, { soft: 1, w: 600, wide: 1, fill: "#dfe6ec" });
      // carry or borrow on its way to the next bit
      const c = val[q.co], live = S.sub ? !c : c; if (live) { const xm = b < 7 ? (X[b] + X[b + 1]) / 2 : X[7] - step * 0.46, r = fs * 0.095; g.fillStyle = "#ffb648"; g.beginPath(); g.moveTo(xm - r * 1.15, yM); g.lineTo(xm + r * 0.75, yM - r); g.lineTo(xm + r * 0.75, yM + r); g.fill(); }
    });
  }
  // the outline of a gate, drawn on its cell: inputs on the left, output on the right
  symbol(p, G) {
    const g = this.g, k = this.cam.k, n = G.ins.length, x0 = this.X(p.x + 8), x1 = this.X(p.x + p.w - 6), yc = this.Y(p.y + 32), w = x1 - x0, h = Math.min(w * 0.82, 46 * k), r = Math.max(2, w * 0.05), b = x1 - 2 * r, t = yc - h / 2, u = yc + h / 2;
    g.beginPath();
    if (G.type === "INV") { g.moveTo(x0, t + h * 0.08); g.lineTo(b, yc); g.lineTo(x0, u - h * 0.08); g.closePath(); }
    else if (G.type === "NAND") { const m = b - h / 2; g.moveTo(Math.min(m, x0 + 2), t); g.lineTo(m, t); g.arc(m, yc, h / 2, -Math.PI / 2, Math.PI / 2); g.lineTo(x0, u); g.lineTo(x0, t); g.closePath(); }
    else { g.moveTo(x0, t); g.quadraticCurveTo(x0 + w * 0.6, t, b, yc); g.quadraticCurveTo(x0 + w * 0.6, u, x0, u); g.quadraticCurveTo(x0 + w * 0.2, yc, x0, t); g.closePath(); }
    g.fill(); g.stroke(); g.beginPath(); g.arc(b + r, yc, r, 0, 7); g.fill(); g.stroke();
    return { x0, x1, yc, h, w, n };
  }
  gates(o) {
    const { S, val, volt } = o, g = this.g, k = this.cam.k, N = this.N;
    const list = []; N.gates.forEach((G) => { const p = this.L.gatePos[G.id]; if (this.X(p.x + p.w) > 0 && this.X(p.x) < this.W && this.Y(p.y) > 0 && this.Y(p.y + p.h) < this.H) list.push([G, p]); });
    g.lineJoin = "round";
    list.sort((a, b) => (a[0].id === S.gate) - (b[0].id === S.gate));
    const base = g.globalAlpha;
    for (const [G, p] of list) {
      const hot = G.id === S.gate, out = val[G.out]; g.lineWidth = hot ? 3.5 : 1.5; g.globalAlpha = base * (hot ? 1 : 0.62);
      g.fillStyle = hot ? "rgba(11,17,24,.94)" : "rgba(13,20,28,.96)"; g.strokeStyle = hot ? IV : out ? "#cfd6d8" : "#7d8d9b";
      if (hot) { g.shadowColor = "rgba(255,160,60,.55)"; g.shadowBlur = 26 * this.r; }
      const s = this.symbol(p, G), f = Math.min(s.w * 0.2, 11 * k); g.shadowBlur = 0; g.shadowColor = "transparent";
      G.ins.forEach((n, i) => { const y = s.yc - s.h / 2 + (s.h * (i + 0.5)) / s.n, on = val[n]; this.text(on ? "1" : "0", s.x0 + f * (G.type === "NOR" ? 1.15 : 0.75), y + f * 0.06, f, { halo: 0, w: 700, fill: on ? IV : "#7f93a6" }); });
      if (G.type !== "INV") this.text(out ? "1" : "0", s.x1 - s.w * 0.36, s.yc + f * 0.08, f * (hot ? 1.9 : 1.35), { halo: 0, w: 750, fill: out ? IV : "#7f93a6" });
      if (hot) this.text("gate " + G.id, s.x0, s.yc + s.h / 2 + f * 0.75, Math.max(13, f * 0.42), { soft: 1, al: "left", w: 650 });
    }
    g.globalAlpha = base;
  }
  fets(o) {
    const { S, now4 } = o; if (!now4) return; const g = this.g, p = this.L.gatePos[S.gate], k = this.cam.k, f = clamp(k * 2, 13, 27), V = (v) => v.toFixed(1) + " V";
    const G = this.N.gates[S.gate], tag = (s, x, y, al = "center", big) => { g.font = `600 ${big || f}px ${FACE}`; if ("fontStretch" in g) g.fontStretch = "extra-condensed"; const w = g.measureText(s).width, h = (big || f) * 1.28, X = al === "left" ? x : al === "right" ? x - w : x - w / 2; g.fillStyle = "rgba(13,20,28,.88)"; g.fillRect(X - f * 0.4, y - h / 2, w + f * 0.8, h); this.text(s, X, y + f * 0.05, big || f, { halo: 0, al: "left" }); };
    const sw = [now4.a, now4.b]; for (const [i, x] of [[0, 10], [1, 20]]) { const on = sw[i] > 2.5; this.text(on ? "open" : "closed", this.X(p.x + x), this.Y(p.y + 53.5), f, { soft: 1, w: 650, fill: on ? "#b9c4cd" : IV }); this.text(on ? "closed" : "open", this.X(p.x + x), this.Y(p.y + 11), f, { soft: 1, fill: on ? IV : "#b9c4cd" }); }
    tag("5 V", this.X(p.x + 4), this.Y(p.y + 61)); tag("0 V", this.X(p.x + 14.5), this.Y(p.y + 3));
    tag(V(now4.a), this.X(p.x + 10), this.Y(p.y + 25.5)); tag(V(now4.b), this.X(p.x + 20), this.Y(p.y + 36.8));
    tag("out " + V(now4.out), this.X(p.x + 30.5), this.Y(p.y + 25.5), "center", f * 1.25);
  }
  // a point of the tilted solid on the screen
  P(x, y, z, o) { const ct = Math.cos(o.tilt), st = Math.sin(o.tilt), cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), a = x - this.cam.x, b = y - this.cam.y; return [this.W / 2 + (a * cy - b * sy) * this.cam.k, this.H / 2 - ((a * sy + b * cy) * ct + z * st) * this.cam.k]; }
  charge(o) {
    const { S, now4 } = o; if (!now4) return; const g = this.g, p = this.L.gatePos[S.gate], k = this.cam.k, cut = p.y + 18, x = p.x + 10 * (S.late + 1), v = S.late ? now4.b : now4.a, base = g.globalAlpha;
    // the press runs down the gate line and arrives
    const u = clamp((o.focusT + 2.0) / 1.0), glow = u * (1 - smooth(0.2, 1.6, o.focusT)); if (glow > 0.01) { const A = this.P(x, cut + 10.5, 1.72, o), B = this.P(x, cut + 10.5 * (1 - u), 1.72, o); g.globalCompositeOperation = "lighter"; g.lineCap = "round"; g.globalAlpha = base * glow; g.beginPath(); g.moveTo(...A); g.lineTo(...B); this.halo(k * 0.16, k * 1.9, 1.5); g.strokeStyle = "rgba(255,240,205,.95)"; g.lineWidth = k * 0.16; g.stroke(); g.globalAlpha = base; g.globalCompositeOperation = "source-over"; }
    const [gx, gy] = this.P(x, cut, 1.02, o); this.text(v.toFixed(1) + " V", gx, gy, k * 0.62, { halo: 0, w: 700 });
    const n = channelElectrons(S.late ? now4.b - now4.mid : now4.a), f = clamp(k * 0.98, 34, 84), [X, Y] = this.P(x, cut, -5.3, o);
    this.text((Math.round(n / 1e4) * 1e4).toLocaleString("en-US"), X, Y, f, { halo: 0, w: 750 }); this.text("electrons under this gate", X, Y + f * 0.82, clamp(f * 0.33, 15, 26), { soft: 1, w: 550, wide: 1, fill: "#dbe3ea" });
  }
}
