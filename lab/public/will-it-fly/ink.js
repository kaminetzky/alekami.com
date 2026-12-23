// Everything with a sharp edge that stands in the winter field: the shape, the clip, the stake and band,
// flags, paths, snow in the air. Drawn on a plain 2D canvas over the shader, with the same camera.

import { WORLD } from "./flight.js";
import { HALF } from "./shape.js";
import { SUN } from "./winter.js";

export const ORANGE = "#ff4f00", SLATE = "#22303d";
const SPAN = 0.5;                                   // how deep the shapes are, metres, for the eye only
export const SHADE = [SUN[0] / SUN[1], SUN[2] / SUN[1]];   // metres of shadow for every metre of height

export class Ink {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext("2d"); this.flakes = []; }
  size(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
  }
  begin() { this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.g.clearRect(0, 0, this.w, this.h); this.g.lineCap = this.g.lineJoin = "round"; this.g.globalAlpha = 1; }

  // world to screen, css pixels
  at(v, x, y, z = 0) {
    const k = v.f / (z + v.d);
    return [this.w / 2 + k * (x - v.x), this.h / 2 - v.rise - k * (y - v.y)];
  }

  path(v, p, color, width, upto = p.length) {
    const g = this.g;
    g.beginPath();
    let lx = 1e9, ly = 1e9;
    for (let i = 0; i < upto; i++) {
      const [x, y] = this.at(v, p[i][0], p[i][1]);
      if (i && Math.abs(x - lx) + Math.abs(y - ly) < 1.5 && i < upto - 1) continue;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
      lx = x; ly = y;
    }
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  }

  flags(v, far) {
    const g = this.g;
    for (let k = far; k >= 1; k--) {
      const X = k * 10, z = 3.4, h = 1.7;
      const a = this.at(v, X, 0, z), b = this.at(v, X, h, z);
      if (a[0] < -200 || a[0] > this.w + 200) continue;
      const s = v.f / (z + v.d);
      if (h * s < 3) continue;
      const e = this.at(v, X - SHADE[0] * h, 0, Math.max(-v.d * 0.7, z - SHADE[1] * h));
      g.globalAlpha = 0.8; g.strokeStyle = "#7d97bd"; g.lineWidth = Math.max(0.8, 0.06 * s);
      g.beginPath(); g.moveTo(...a); g.lineTo(...e); g.stroke();
      g.globalAlpha = 1; g.strokeStyle = SLATE; g.lineWidth = Math.max(0.8, 0.035 * s);
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      // no wind, so the pennant hangs
      g.fillStyle = SLATE;
      g.beginPath(); g.moveTo(b[0], b[1]);
      g.quadraticCurveTo(b[0] + 0.34 * s, b[1] + 0.12 * s, b[0] + 0.2 * s, b[1] + 0.86 * s);
      g.quadraticCurveTo(b[0] + 0.1 * s, b[1] + 0.6 * s, b[0], b[1] + 0.5 * s);
      g.fill();
    }
  }

  // outline of the paper in units of its size; an open stroke becomes a strip with two sides
  outline(s) {
    if (s.edge) return s.edge;
    const n = s.X.length, out = [];
    if (s.closed) {
      let area = 0;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += s.X[i] * s.Y[j] - s.X[j] * s.Y[i]; }
      const sg = area > 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = (i + n - 1) % n, b = (i + 1) % n, tx = s.X[b] - s.X[a], ty = s.Y[b] - s.Y[a], l = Math.hypot(tx, ty) || 1;
        out.push([s.X[i] + sg * ty / l * HALF, s.Y[i] - sg * tx / l * HALF]);
      }
      if (sg < 0) out.reverse();
    } else {
      const L = [], R = [];
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = s.X[b] - s.X[a], ty = s.Y[b] - s.Y[a], l = Math.hypot(tx, ty) || 1;
        L.push([s.X[i] + ty / l * HALF, s.Y[i] - tx / l * HALF]); R.push([s.X[i] - ty / l * HALF, s.Y[i] + tx / l * HALF]);
      }
      out.push(...L, ...R.reverse());
    }
    return (s.edge = out);
  }

  // The shape in the air: a slab of painted foam, near face flat orange, the rest lit by the sun.
  // o: { x, y (centre of mass), th, gx, gy, big }
  thing(v, s, o, clip, detail) {
    const g = this.g, L = WORLD.size * (o.big || 1), cs = Math.cos(o.th), sn = Math.sin(o.th);
    const W = (px, py) => [o.x + (cs * (px - o.gx) - sn * (py - o.gy)) * L, o.y + (sn * (px - o.gx) + cs * (py - o.gy)) * L];
    const e = this.outline(s), n = e.length, deep = SPAN * (o.big || 1), z0 = -deep / 2, z1 = deep / 2;
    const A = [], B = [], P = [];
    for (let i = 0; i < n; i++) { const p = W(e[i][0], e[i][1]); P.push(p); A.push(this.at(v, p[0], p[1], z0)); B.push(this.at(v, p[0], p[1], z1)); }
    if (L * v.f / v.d > 9) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const nx = P[j][1] - P[i][1], ny = P[i][0] - P[j][0], l = Math.hypot(nx, ny) || 1;
        // does this side look at us?
        const mx = (P[i][0] + P[j][0]) / 2 - v.x, my = (P[i][1] + P[j][1]) / 2 - v.y;
        if (mx * nx + my * ny > 0) continue;
        const lit = Math.max(0, (nx * SUN[0] + ny * SUN[1]) / l), up = 0.5 + 0.5 * ny / l;
        const k = 0.40 + 0.18 * up + 0.62 * lit;
        const col = `rgb(${Math.min(255, 255 * Math.pow(k, 0.62)) | 0},${Math.min(255, 72 * k + 70 * lit * lit) | 0},${(22 * up + 26 * lit) | 0})`;
        g.fillStyle = g.strokeStyle = col; g.lineWidth = 0.7;
        g.beginPath(); g.moveTo(...A[i]); g.lineTo(...A[j]); g.lineTo(...B[j]); g.lineTo(...B[i]); g.closePath(); g.fill(); g.stroke();
      }
    }
    g.fillStyle = ORANGE;
    g.beginPath();
    for (let i = 0; i < n; i++) if (i) g.lineTo(...A[i]); else g.moveTo(...A[i]);
    g.closePath(); g.fill("nonzero");
    if (!s.closed) { /* the strip overlaps itself where it crosses, the fill rule covers it */ }
    if (clip) {
      const p = W(clip[0], clip[1]), q = this.at(v, p[0], p[1], z0 - 0.01), k = v.f / (v.d + z0) * L;
      this.clip(q[0], q[1], Math.max(k * 0.24, detail ? 34 : 0), o.th, detail);
    }
  }

  // the same again, thinner: where it was a moment ago
  echo(v, s, o, a) {
    const g = this.g, L = WORLD.size * o.big, cs = Math.cos(o.th), sn = Math.sin(o.th), e = this.outline(s), z = v.f / (v.d - 0.25);
    const cx = this.w / 2 + z * (o.x - v.x), cy = this.h / 2 - v.rise - z * (o.y - v.y);
    if (cx < -200 || cx > this.w + 200) return;
    g.beginPath();
    for (let i = 0; i < e.length; i++) {
      const x = e[i][0] - o.gx, y = e[i][1] - o.gy, X = cx + (cs * x - sn * y) * L * z, Y = cy - (sn * x + cs * y) * L * z;
      if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
    }
    g.closePath();
    g.fillStyle = ORANGE; g.globalAlpha = a; g.fill(); g.globalAlpha = 1;
  }

  arrow(x, y, dx, dy) {
    const g = this.g, l = Math.hypot(dx, dy);
    if (l < 9) return;
    const ux = dx / l, uy = dy / l, h = 10, bx = x + dx - ux * h, by = y + dy - uy * h;
    g.lineCap = "butt";
    for (const [col, w] of [["rgba(255,248,236,.85)", 5], ["#14202b", 2.4]]) {
      const o = (w - 2.4) * 0.5;
      g.strokeStyle = g.fillStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke();
      g.beginPath(); g.moveTo(x + dx + ux * o * 2, y + dy + uy * o * 2); g.lineTo(bx - uy * (4.6 + o) - ux * o, by + ux * (4.6 + o) - uy * o); g.lineTo(bx + uy * (4.6 + o) - ux * o, by - ux * (4.6 + o) - uy * o); g.closePath(); g.fill();
    }
    g.lineCap = "round";
  }

  // a flag for somebody else's flight
  record(v, X, who, how) {
    const g = this.g, z = 3.4, s = v.f / (z + v.d), h = Math.max(3, 78 / s), a = this.at(v, X, 0, z), b = this.at(v, X, h, z);
    if (a[0] < -160 || a[0] > this.w + 30 || a[1] > this.h + 60) return;
    const e = this.at(v, X - SHADE[0] * h, 0, Math.max(-v.d * 0.7, z - SHADE[1] * h));
    g.globalAlpha = 0.7; g.strokeStyle = "#7d97bd"; g.lineWidth = Math.max(1, 0.06 * s);
    g.beginPath(); g.moveTo(...a); g.lineTo(...e); g.stroke(); g.globalAlpha = 1;
    g.strokeStyle = SLATE; g.lineWidth = Math.max(1.4, 0.04 * s); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    const u = Math.max(9, 0.42 * s);
    g.fillStyle = "#fffaf0"; g.fillRect(b[0], b[1], u * 1.5, u); g.fillStyle = SLATE; g.fillRect(b[0], b[1] + u * 0.36, u * 1.5, u * 0.28); g.strokeStyle = SLATE; g.lineWidth = 1; g.strokeRect(b[0], b[1], u * 1.5, u);
    const f = Math.max(14, Math.min(20, this.h * 0.02)); g.font = `600 ${f}px "Saira Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif`; g.textBaseline = "alphabetic";
    const left = b[0] > this.w - 170; g.textAlign = left ? "right" : "left";
    const tx = left ? Math.min(b[0], this.w - 4) - 7 : b[0] + u * 1.5 + 7;
    g.fillText(who, tx, b[1] + f * 0.75); g.fillText(how, tx, b[1] + f * 1.8);
  }

  // the pencil that shows what to do. lift: how far off the glass it is
  pencil(x, y, size, lift) {
    const g = this.g, w = size * 0.115;
    g.save(); g.translate(x + lift * size * 0.5, y - lift * size * 0.5); g.rotate(0.62);
    g.globalAlpha = Math.max(0, 1 - lift);
    const band = (x0, x1, col) => { g.fillStyle = col; g.fillRect(x0, -size, x1 - x0, size * 0.74); };
    band(-w, -w * 0.36, "#b9b4a6"); band(-w * 0.38, w * 0.4, "#f1ede2"); band(w * 0.38, w, "#8d897e");
    g.fillStyle = "#d8b98c"; g.beginPath(); g.moveTo(-w, -size * 0.262);
    g.quadraticCurveTo(-w * 0.68, -size * 0.30, -w * 0.36, -size * 0.262); g.quadraticCurveTo(0, -size * 0.31, w * 0.38, -size * 0.262); g.quadraticCurveTo(w * 0.7, -size * 0.30, w, -size * 0.262);
    g.lineTo(0, 0); g.closePath(); g.fill();
    g.fillStyle = ORANGE; g.beginPath(); g.moveTo(-w * 0.36, -size * 0.092); g.lineTo(w * 0.36, -size * 0.092); g.lineTo(0, 0); g.closePath(); g.fill();
    g.fillStyle = ORANGE; g.fillRect(-w, -size * 1.06, w * 2, size * 0.075);
    g.restore(); g.globalAlpha = 1;
  }

  shadow(v, s, o) {
    const g = this.g, L = WORLD.size * (o.big || 1), cs = Math.cos(o.th), sn = Math.sin(o.th), e = this.outline(s);
    const floor = o.floor || 0;
    g.beginPath();
    let first = true;
    for (let i = 0; i < e.length; i += 1) {
      const x = o.x + (cs * (e[i][0] - o.gx) - sn * (e[i][1] - o.gy)) * L, y = o.y + (sn * (e[i][0] - o.gx) + cs * (e[i][1] - o.gy)) * L;
      const h = Math.max(0, y - floor), z = -SHADE[1] * h;
      if (z < -v.d * 0.8) return;
      const p = this.at(v, x - SHADE[0] * h, floor, z);
      if (first) g.moveTo(...p); else g.lineTo(...p);
      first = false;
    }
    g.closePath();
    const h = Math.max(0, o.y - floor);
    g.globalAlpha = 0.55 / (1 + h * 0.05); g.fillStyle = g.strokeStyle = "#6f8bb0"; g.lineWidth = 1.2;
    g.fill(); g.stroke(); g.globalAlpha = 1;
  }

  clip(x, y, size, th, hot) {
    const g = this.g, h = size, w = size * 0.36;
    g.save(); g.translate(x, y); g.rotate(-th - 0.28);
    const loop = () => {
      g.beginPath();
      g.moveTo(-w * 0.18, h * 0.22); g.lineTo(-w * 0.18, -h * 0.24);
      g.arc(w * 0.1, -h * 0.24, w * 0.28, Math.PI, 0);
      g.lineTo(w * 0.38, h * 0.3);
      g.arc(-w * 0.06, h * 0.3, w * 0.44, 0, Math.PI);
      g.lineTo(-w * 0.5, -h * 0.34);
      g.arc(w * 0.09, -h * 0.34, w * 0.59, Math.PI, 0);
      g.lineTo(w * 0.68, h * 0.16);
    };
    const t = Math.max(0.8, size * 0.062);
    loop(); g.strokeStyle = "rgba(60,18,0,.45)"; g.lineWidth = t * 1.5; g.translate(t * 0.5, t * 0.7); g.stroke(); g.translate(-t * 0.5, -t * 0.7);
    loop(); g.strokeStyle = "#1b2731"; g.lineWidth = t * 1.5; g.stroke();
    if (size > 14) { loop(); g.strokeStyle = "#dfe8ef"; g.lineWidth = t * 0.75; g.stroke(); }
    g.restore();
    if (hot > 1) { g.strokeStyle = SLATE; g.lineWidth = 1.5; g.globalAlpha = 0.8; g.beginPath(); g.arc(x, y, h * 0.82, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }

  // the draughtsman's mark for a centre of mass
  balance(x, y, r) {
    const g = this.g;
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = "#10181f";
    for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + Math.PI / 2); g.closePath(); g.fill(); }
    g.strokeStyle = "#10181f"; g.lineWidth = Math.max(1, r * 0.2); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  }

  // a forked stake at the edge and a rubber band
  stake(v, px, py, taut) {
    const g = this.g, H = WORLD.cliff, y = H + WORLD.hand, x = 0;
    const s = v.f / v.d;
    if (s < 8) return;
    const foot = this.at(v, x - 0.12, H - 0.1, 0), t0 = this.at(v, x, y + 0.03, -0.30), t1 = this.at(v, x, y + 0.03, 0.30), mid = this.at(v, x - 0.03, y - 0.36, 0);
    g.strokeStyle = SLATE;
    const band = (t) => {
      g.lineWidth = Math.max(0.8, s * (0.013 - 0.006 * taut)); g.strokeStyle = "#7a2a0c";
      g.beginPath(); g.moveTo(...t); g.lineTo(...this.at(v, px, py, 0)); g.stroke();
    };
    // shadow of the stake over the edge of the snow
    const e = this.at(v, x - 0.12 - SHADE[0] * 0.25, H, -SHADE[1] * 0.25);
    g.globalAlpha = 0.6; g.strokeStyle = "#6f8db8"; g.lineWidth = Math.max(1, s * 0.045);
    g.beginPath(); g.moveTo(...foot); g.lineTo(...e); g.stroke(); g.globalAlpha = 1;
    band(t1);
    // a tapered stick with two arms
    const stick = (a, b, wa, wb, col) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      g.fillStyle = col; g.beginPath();
      g.moveTo(a[0] + nx * wa, a[1] + ny * wa); g.lineTo(b[0] + nx * wb, b[1] + ny * wb); g.arc(b[0], b[1], wb, 0, 7);
      g.lineTo(b[0] - nx * wb, b[1] - ny * wb); g.lineTo(a[0] - nx * wa, a[1] - ny * wa); g.fill();
    };
    const u = Math.max(0.5, s * 0.014);
    stick(mid, t1, u * 0.95, u * 0.6, "#2d3e4d");
    stick(foot, mid, u * 1.35, u, SLATE);
    // the snow it stands in
    g.fillStyle = "#e9e6e2"; g.beginPath(); g.ellipse(foot[0], foot[1] + s * 0.01, s * 0.075, s * 0.028, 0, Math.PI, 0); g.fill();
    this._front = () => { stick(mid, t0, u * 0.98, u * 0.62, SLATE); band(t0); };
  }
  stakeFront() { this._front?.(); this._front = null; }

  puff(x, y, vx, vy, n) {
    for (let i = 0; i < n && this.flakes.length < 300; i++) {
      const a = Math.random() * Math.PI, k = Math.random() ** 1.4, soft = i % 3 === 0, v = Math.hypot(vx, vy);
      this.flakes.push({
        soft, x: x + (Math.random() - 0.5) * 0.25, y: y + 0.02, z: (Math.random() - 0.5) * 0.5,
        vx: vx * 0.55 * k + Math.cos(a) * (0.9 + 0.1 * v) * k, vy: Math.sin(a) * (0.7 + 0.42 * v) * k,
        r: soft ? 0.07 + 0.10 * Math.random() : 0.010 + 0.030 * Math.random() ** 2, t: 0, life: soft ? 1.0 + 1.3 * Math.random() : 0.7 + 1.0 * Math.random(),
      });
    }
  }
  snow(v, dt, floor) {
    const g = this.g, s = v.f / v.d;
    if (!this.powder) {
      this.powder = ["255,246,234", "176,199,230"].map((c) => {
        const q = document.createElement("canvas"); q.width = q.height = 64;
        const h = q.getContext("2d"), a = h.createRadialGradient(32, 32, 0, 32, 32, 32);
        a.addColorStop(0, `rgba(${c},.85)`); a.addColorStop(0.45, `rgba(${c},.42)`); a.addColorStop(1, `rgba(${c},0)`);
        h.fillStyle = a; h.fillRect(0, 0, 64, 64); return q;
      });
    }
    for (const p of this.flakes) {
      p.t += dt;
      const drag = Math.exp(-dt * (p.soft ? 3.2 : 1.2));
      p.vx *= drag; p.vy = p.vy * drag - (p.soft ? 0.7 : 7) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y < floor) { p.y = floor; p.vx *= 0.5; p.vy = 0; p.t += dt * 3; }
      const a = 1 - p.t / p.life;
      if (a <= 0) continue;
      const [x, y] = this.at(v, p.x, p.y, p.z);
      if (p.soft) { const r = p.r * s * (1 + 2.6 * p.t); g.globalAlpha = a * 0.8; g.drawImage(this.powder[p.z > 0.05 ? 1 : 0], x - r, y - r, 2 * r, 2 * r); }
      else { g.globalAlpha = a; g.fillStyle = p.z < 0.1 ? "#fffaf2" : "#8fabd2"; g.beginPath(); g.arc(x, y, Math.max(0.8, p.r * s), 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
    this.flakes = this.flakes.filter((p) => p.t < p.life);
  }
}
