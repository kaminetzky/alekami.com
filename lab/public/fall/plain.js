// The version for browsers without WebGL2: no gas, but the same geometry. Every star is
// placed by the same table of rays, twice: once directly and once around the far side of the hole.
import * as P from "./physics.js";

export class Plain {
  constructor(canvas) {
    this.canvas = canvas; this.x = canvas.getContext("2d"); this.tab = P.makeTable(); this.quality = 1; this.plain = true;
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    this.stars = Array.from({ length: 2600 }, () => {
      const z = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, q = Math.sqrt(1 - z * z);
      return [q * Math.cos(a), q * Math.sin(a), z, Math.min(9, 0.35 / Math.pow(rnd() + 0.004, 0.55)), rnd()];
    });
  }
  resize(w, h, dpr) { const k = Math.min(2, dpr); this.canvas.width = w * k; this.canvas.height = h * k; }
  makeTargets() {}
  black() { this.x.fillStyle = "#000"; this.x.globalAlpha = 1; this.x.fillRect(0, 0, this.canvas.width, this.canvas.height); }

  draw(v) {
    P.traceTable(this.tab, v.r); this.black();
    const { x, canvas: { width: W, height: H }, tab } = this, e = tab.ends, edge = tab.theta, c = v.cam, up = v.up;
    const k = (0.5 * Math.min(W, H)) / (2 * Math.tan(v.half / 2)), px = Math.min(W, H) / 900, beta = Math.sqrt(2 / v.r);
    const put = (d) => { // stereographic, like the full version
      const f = d[0] * c[6] + d[1] * c[7] + d[2] * c[8]; if (f < -0.93) return null;
      const m = (2 * k) / (1 + f); return [W / 2 + m * (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]), H / 2 - m * (d[0] * c[3] + d[1] * c[4] + d[2] * c[5])];
    };
    const find = (Phi) => { let a = 0, b = P.NX - 1; while (b - a > 1) { const m = (a + b) >> 1; if (e[m * 4] > Phi) a = m; else b = m; }
      const q = (Phi - e[a * 4]) / (e[b * 4] - e[a * 4] || 1); return [P.thetaOf(a + q, 0, edge), Math.abs((e[b * 4] - e[a * 4]) / (P.thetaOf(b, 0, edge) - P.thetaOf(a, 0, edge)))]; };
    for (const [sx, sy, sz, mag, tint] of this.stars) {
      const cs = sx * up[0] + sy * up[1] + sz * up[2], a = Math.acos(cs), q = Math.sqrt(1 - cs * cs) || 1e-6;
      const t = [(sx - up[0] * cs) / q, (sy - up[1] * cs) / q, (sz - up[2] * cs) / q];
      for (let n = 0; n < 2; n++) {
        const Phi = n ? 2 * Math.PI - a : a, [th, d] = find(Phi), s = Math.sin(th) * (n ? -1 : 1), co = Math.cos(th);
        const p = put([up[0] * co + t[0] * s, up[1] * co + t[1] * s, up[2] * co + t[2] * s]);
        if (!p || p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) continue;
        const g = 1 / (1 + beta * co), l = mag * Math.min(12, Math.abs(s) / (q * d)) * g ** 3 * 1.6 * v.exposure;
        if (l < 0.03) continue;
        const r = px * Math.min(3.4, 0.55 + 0.5 * Math.sqrt(l)), warm = g * (0.7 + tint);
        x.globalAlpha = Math.min(1, l) * v.fade; x.fillStyle = warm > 1.25 ? "#dbe6ff" : warm > 0.8 ? "#fbf6ea" : "#e9d9b8";
        x.beginPath(); x.arc(p[0], p[1], r, 0, 7); x.fill();
      }
    }
    // the edge of the shadow
    const n1 = [c[3], c[4], c[5]], w = Math.min(6, (2.2 / v.r) ** 0.8) * px;
    let a = [up[1] * n1[2] - up[2] * n1[1], up[2] * n1[0] - up[0] * n1[2], up[0] * n1[1] - up[1] * n1[0]]; let l = Math.hypot(...a);
    if (l < 0.05) { a = [c[0], c[1], c[2]]; l = 1; } a = a.map((z) => z / l);
    const b = [up[1] * a[2] - up[2] * a[1], up[2] * a[0] - up[0] * a[2], up[0] * a[1] - up[1] * a[0]];
    x.strokeStyle = "#fffaf0"; x.lineJoin = "round";
    for (const [lw, al] of [[14, 0.05], [6, 0.12], [1.6, 0.95]]) {
      x.lineWidth = w * lw; x.globalAlpha = al * v.fade; x.beginPath(); let on = false;
      for (let i = 0; i <= 240; i++) { const f = (i / 240) * 2 * Math.PI, co = Math.cos(edge), s = Math.sin(edge);
        const p = put([0, 1, 2].map((j) => up[j] * co + s * (a[j] * Math.cos(f) + b[j] * Math.sin(f))));
        if (!p) { on = false; continue; } if (on) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); on = true; }
      x.stroke();
    }
    // a shade behind the words
    x.globalAlpha = 1;
    const q = H / innerHeight, y = (v.boxes[0][1] - v.boxes[0][3]) * q, g = x.createLinearGradient(0, y - 90 * q, 0, y + 10 * q);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.78)"); x.fillStyle = g; x.fillRect(0, y - 90 * q, W, H);
  }
}
