// What the drone wants: the order of events, the lap around the name, the finger. It only ever moves a target;
// the network does the flying. Runs in fixed steps, in the page and in node.
(function (root) {
  "use strict";
  const DT = FLY.DT, HOVER = .12, SKID = .114, CRUISE = .175;       // heights of the lamp above the page, in metres
  const HOPS = [{ z: .15, t: .8 }, { z: .155, t: 1 }, { z: .15, t: 1.15 }];
  const ease = x => (x = Math.max(0, Math.min(1, x))) * x * x * (10 - 15 * x + 6 * x * x);
  class Pilot {
    constructor(seed) {
      this.d = new FLY.Drone(SKID); this.d.s[2] = SKID - .0027; this.rng = FLY.random(seed); this.brains = []; this.path = null;
      this.to = { x: 0, y: 0, z: HOVER, vx: 0, vy: 0, vz: 0, turn: 0 }; this.goal = [0, 0, HOVER]; this.gust = [0, 0, 0];
      this.mode = "rest"; this.hop = 0; this.t = 0; this.clock = 0; this.laps = 0; this.spin = [.6, 2.2, .9, 2.6]; this.lost = 0; this.finger = null;
    }
    get ready() { return !!this.best; }
    get calm() { return this.mode === "hover" && this.t > 2; }
    go(mode) { this.mode = mode; this.t = 0; }
    finish(w) { this.best = w; }
    // One lap, clockwise on the screen, through points in metres that start and end over the gap.
    route(points) {
      const n = points.length, P = i => points[(i + n) % n], xy = [], len = [0]; let L = 0;
      for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) {
        const t = k / 40, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
        xy.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
      }
      for (let i = 1; i <= xy.length; i++) { const a = xy[i - 1], b = xy[i % xy.length]; len.push(L += Math.hypot(a[0] - b[0], a[1] - b[1])); }
      this.path = { xy, len, L };
    }
    along(s) {
      const { xy, len } = this.path; let a = 0, b = xy.length; while (b - a > 1) { const m = a + b >> 1; if (len[m] <= s) a = m; else b = m; }
      const p = xy[a], q = xy[(a + 1) % xy.length], k = (s - len[a]) / (len[a + 1] - len[a] || 1); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    }
    // Move the target towards the goal like something with weight: it speeds up, and brakes in time.
    lead(top, push) {
      const o = this.to, dx = this.goal[0] - o.x, dy = this.goal[1] - o.y, dz = this.goal[2] - o.z, d = Math.hypot(dx, dy), v = Math.min(top, Math.sqrt(1.2 * push * d), 3 * d), k = d > 1e-6 ? v / d : 0;
      let ax = dx * k - o.vx, ay = dy * k - o.vy, az = Math.max(-.12, Math.min(.35, dz * 2.2)) - o.vz; const m = Math.min(1, push * DT / Math.hypot(ax, ay, 1e-9));
      o.vx += ax * m; o.vy += ay * m; o.vz += Math.max(-1.2 * DT, Math.min(1.2 * DT, az)); o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT;
    }
    // hand: { x, y } in metres while a finger is down, else null.
    touch(x, y) { if (this.finger) { this.finger.x = x; this.finger.y = y; } else this.finger = { x, y, fresh: true }; }
    release() { this.finger = null; }
    step() {
      const d = this.d, s = d.s, to = this.to, f = this.finger; let w = this.best, idle = 0; this.t += DT; this.clock += DT;
      this.blow();
      if (f && this.best && this.mode !== "held" && this.mode !== "over") {
        const near = Math.hypot(f.x - s[0], f.y - s[1]) < .17;
        if (this.mode !== "finger") { this.follow(); this.go("finger"); }
        if (f.fresh && near) { const R = d.R, x = f.x - s[0], y = f.y - s[1]; d.hand = { a: R[0] * x + R[3] * y, b: R[1] * x + R[4] * y, x: f.x, y: f.y, vx: 0, vy: 0 }; this.go("held"); }
        f.fresh = false;
      }
      if (d.hand) {
        if (f) { const h = d.hand, x = f.x - h.x, y = f.y - h.y, k = Math.min(.5, 2.4 * DT / Math.hypot(x, y, 1e-9)); h.vx += (x * k / DT - h.vx) * .4; h.vy += (y * k / DT - h.vy) * .4; h.x += x * k; h.y += y * k; }    // the grip follows the finger, 2.4 m/s at most
        else d.hand = null;
      }
      if (!f && (this.mode === "finger" || this.mode === "held")) { this.follow(); this.go("home"); }
      const m = this.mode, first = this.best && !this.brains[this.hop] ? null : HOPS[this.hop];
      if (m === "rest") {                       // on its feet: motors off, then idling, then the next try
        idle = this.clock > .35 ? .3 : 0;
        const next = first ? this.brains[this.hop] : this.best;
        if (this.t > (this.hop ? .28 : .7) && next && Math.hypot(s[3], s[4], s[5]) < .03) { if (first) { this.go("hop"); this.from = Math.hypot(s[0], s[1]); Object.assign(to, { x: 0, y: 0, z: first.z, vx: 0, vy: 0, vz: 0, turn: 0 }); } else { this.follow(); this.goal = [0, 0, CRUISE]; this.go("up"); } }
        w = null;
      } else if (m === "hop") {
        w = this.brains[this.hop];
        if (this.t > first.t || (this.t > .2 && (d.R[8] < .96 || Math.hypot(s[0], s[1]) > this.from + .1))) { this.hop++; this.go("rest"); w = null; idle = .3; }
      } else if (m === "up") { this.lead(.6, 2); if (this.t > .75 && Math.hypot(s[0], s[1]) < .03) this.fly(6.8); }
      else if (m === "lap") {
        const T = this.time, u = this.t / T, at = q => this.along(this.path.L * Math.min(.99999, ease(q) * .55 + .45 * Math.max(0, Math.min(1, (q - .08) / .84)) ** 1)), a = at(u), b = at(u + DT / T);
        to.x = a[0]; to.y = a[1]; to.vx = (b[0] - a[0]) / DT; to.vy = (b[1] - a[1]) / DT; to.vz = 0; to.z += (CRUISE - to.z) * .03; to.turn = -Math.PI / 2 * ease(u);
        if (u >= 1) { this.square(); this.laps++; to.vx = to.vy = 0; this.go("home"); }
      } else if (m === "home") {
        this.goal = [0, 0, CRUISE]; this.lead(1, 2.2);
        if (Math.hypot(s[0], s[1]) < .02 && Math.hypot(s[3], s[4]) < .12 && Math.hypot(to.x, to.y) < .005) this.go("sink");
      } else if (m === "sink") { this.goal = [0, 0, SKID + .003]; this.lead(1, 2); if (this.t > 1.1) this.go("hover"); }
      else if (m === "hover") { this.goal = [0, 0, HOVER]; to.z += (HOVER - .0045 - to.z) * .012; to.x *= .97; to.y *= .97; to.vx = to.vy = to.vz = 0; if (this.t > 55) this.fly(9); }
      else if (m === "finger") { this.goal = [f.x, f.y, .19]; this.lead(1.5, 5); }
      else if (m === "held") { Object.assign(to, { x: f.x, y: f.y, z: .19, vx: 0, vy: 0, vz: 0 }); }
      if (m === "over") this.righten(); else d.step(w, to, idle);
      for (let i = 0; i < 4; i++) this.spin[i] += (i % 2 ? -1 : 1) * s[13 + i] * 900 * DT;
      // On its back on the floor: it spins two motors, rolls over them onto its feet, as real ones do, and goes on.
      this.lost = this.best && m !== "over" && s[2] < SKID + .02 && d.R[8] < .35 ? this.lost + DT : 0;
      if (this.lost > .25) { this.lost = 0; this.was = s.slice(); d.hand = null; this.go("over"); }
      if (!(s[0] * 0 === 0)) { s.fill(0); s[6] = 1; s[2] = SKID; this.follow(); this.go("home"); }
    }
    righten() {
      const s = this.d.s, a = this.was, u = Math.min(1, this.t / .7), k = ease(u), yaw = Math.hypot(a[6], a[9]) > .05 ? Math.atan2(a[9], a[6]) : 0, q = [Math.cos(yaw), 0, 0, Math.sin(yaw)];
      const dot = Math.max(-1, Math.min(1, a[6] * q[0] + a[9] * q[3])), g = dot < 0 ? -1 : 1, h = Math.acos(dot * g), A = h > 1e-3 ? Math.sin((1 - k) * h) / Math.sin(h) : 1 - k, B = (h > 1e-3 ? Math.sin(k * h) / Math.sin(h) : k) * g;
      for (let i = 0; i < 4; i++) { s[6 + i] = A * a[6 + i] + B * q[i]; s[13 + i] = a[13 + i] + (FLY.HOVER - a[13 + i]) * k; }
      s[2] = a[2] + (SKID - a[2]) * k + .06 * Math.sin(Math.PI * k); s[3] = s[4] = s[5] = s[10] = s[11] = s[12] = 0; FLY.rotation(s, 6, this.d.R);
      if (u >= 1) { this.follow(); this.go("home"); }
    }
    fly(time) { this.time = time; this.go("lap"); }
    square() { // an X looks the same after a quarter turn: count the heading from there
      const s = this.d.s, c = Math.SQRT1_2, w = s[6], x = s[7], y = s[8], z = s[9]; s[6] = c * w - c * z; s[7] = c * x - c * y; s[8] = c * y + c * x; s[9] = c * z + c * w; this.to.turn = 0;
    }
    follow() { const s = this.d.s, o = this.to, k = Math.min(1, 1.2 / Math.hypot(s[3], s[4], 1e-6)); o.x = s[0]; o.y = s[1]; o.z = Math.min(.3, s[2]); o.vx = s[3] * k; o.vy = s[4] * k; o.vz = 0; }
    blow() { const g = this.gust, n = () => this.rng() + this.rng() + this.rng() - 1.5; for (let j = 0; j < 3; j++) { g[j] += (-g[j] * .5 + n() * (j < 2 ? 1.7 : .4)) * DT; this.d.wind[j] = g[j] * (this.best && this.mode !== "rest" ? 1 : 0); } }
  }
  root.PILOT = { Pilot, HOVER, SKID, CRUISE };
})(typeof self !== "undefined" ? self : globalThis);
