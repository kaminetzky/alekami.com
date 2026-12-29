// What the drone wants: the order of events, the lap around the name, the finger. It only ever moves a target;
// the network does the flying. Runs in fixed steps, in the page and in node.
(function (root) {
  "use strict";
  const DT = FLY.DT, HOVER = .122, SKID = .114, CRUISE = .16;       // heights of the lamp above the page, in metres
  const FAST = .62, PULL = 1.6, SPEEDUP = .9, BRAKE = .5, LEAD = .045;  // the lap: speed, pull in the bends and along the way (m/s, m/s2), and how far the target runs ahead of a pull (s2)
  const QUARTER = Math.PI / 2;
  const HOPS = [{ z: .15, t: .8 }, { z: .155, t: 1 }, { z: .15, t: 1.15 }];
  const ease = x => (x = Math.max(0, Math.min(1, x))) * x * x * (10 - 15 * x + 6 * x * x);
  class Pilot {
    constructor(seed) {
      this.d = new FLY.Drone(SKID); this.d.s[2] = SKID - .0027; this.rng = FLY.random(seed); this.brains = []; this.lap = null; this.breath = .005;
      this.to = { x: 0, y: 0, z: HOVER, vx: 0, vy: 0, vz: 0, turn: 0 }; this.goal = [0, 0, HOVER]; this.gust = [0, 0, 0];
      this.mode = "rest"; this.hop = 0; this.t = 0; this.clock = 0; this.laps = 0; this.spin = [.6, 2.2, .9, 2.6]; this.lost = 0; this.finger = null;
    }
    get ready() { return !!this.best; }
    get calm() { return this.mode === "hover" && this.t > 2; }
    go(mode) { this.mode = mode; this.t = 0; }
    finish(w) { this.best = w; }
    // One lap along a closed line { x, y } in metres that starts and ends over the gap: as fast as its bends allow,
    // away gently, and braking in time. The result is a table with one place for every step of the clock.
    route(line) {
      const n = line.x.length, at = (a, i) => a[Math.max(0, Math.min(n - 1, i))], v = new Float64Array(n), ds = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const j = Math.max(6, Math.min(n - 7, i)), ax = at(line.x, j) - at(line.x, j - 6), ay = at(line.y, j) - at(line.y, j - 6), bx = at(line.x, j + 6) - at(line.x, j), by = at(line.y, j + 6) - at(line.y, j);
        const bend = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) / (.5 * (Math.hypot(ax, ay) + Math.hypot(bx, by)) + 1e-9);
        v[i] = Math.min(FAST, Math.sqrt(PULL / (bend + 1e-6))); if (i) ds[i] = Math.hypot(line.x[i] - line.x[i - 1], line.y[i] - line.y[i - 1]);
      }
      v[0] = .06; v[n - 1] = .02;
      for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * SPEEDUP * ds[i]));
      for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRAKE * ds[i + 1]));
      // Index on the line for every step of time, then averaged over a third of a second twice, so that no pull begins with a jerk.
      let way = [0], i = 0, k = 0; while (i < n - 1) { let left = DT * v[i]; while (i < n - 1 && left > 0) { const r = ds[i + 1] * (1 - k); if (left < r) { k += left / ds[i + 1]; left = 0; } else { left -= r; k = 0; i++; } } way.push(i + k); }
      const w = 8; for (let r = 0; r < 2; r++) { const old = way, get = j => old[Math.max(0, Math.min(old.length - 1, j))]; way = []; for (let t = 0, sum = 0; t < old.length + 2 * w; t++) { sum = 0; for (let j = -w; j <= w; j++) sum += get(t - w + j); way.push(sum / (2 * w + 1)); } }
      const pick = a => Float64Array.from(way, q => { const i = Math.min(n - 2, q | 0); return a[i] + (a[i + 1] - a[i]) * (q - i); });
      this.lap = { x: pick(line.x), y: pick(line.y), T: (way.length - 1) * DT };
      if (this.mode === "lap") { this.follow(); this.go("home"); }                  // another window: the old line leads nowhere now
    }
    // Move the target towards the goal like something with weight: it speeds up, and brakes in time.
    lead(top, push, down = .12) {
      const o = this.to, dx = this.goal[0] - o.x, dy = this.goal[1] - o.y, dz = this.goal[2] - o.z, d = Math.hypot(dx, dy), v = Math.min(top, Math.sqrt(1.2 * push * d), 3 * d), k = d > 1e-6 ? v / d : 0;
      let ax = dx * k - o.vx, ay = dy * k - o.vy, az = Math.max(-down, Math.min(.35, dz * 2.2)) - o.vz; const m = Math.min(1, push * DT / Math.hypot(ax, ay, 1e-9));
      o.vx += ax * m; o.vy += ay * m; o.vz += Math.max(-1.2 * DT, Math.min(1.2 * DT, az)); o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT;
    }
    // A finger is down at x, y (metres from home). A short tap is a request too: then the flight there is finished before it goes home.
    touch(x, y) { const f = this.finger; if (f && !f.tap) { f.x = x; f.y = y; f.moved = f.moved || Math.hypot(x - f.x0, y - f.y0) > .03; } else this.finger = { x, y, x0: x, y0: y, fresh: true, since: this.clock, moved: false, tap: false, age: 0, stay: 0 }; }
    release() { const f = this.finger; if (!f) return; if (this.clock - f.since < .6 && !(this.mode === "held" && f.moved)) { f.tap = true; if (this.mode === "held") { this.d.hand = null; this.follow(); this.go("finger"); } } else this.finger = null; }
    // The frame looks the same after a quarter turn, so it squares itself with the line on the shortest way.
    get yaw() { return Math.atan2(this.d.R[3], this.d.R[0]); }
    square() { const o = this.to, off = Math.round(o.turn / QUARTER) * QUARTER - o.turn; o.turn += Math.max(-1.5 * DT, Math.min(1.5 * DT, off * 4 * DT)); }
    step() {
      const d = this.d, s = d.s, to = this.to; let f = this.finger, w = this.best, idle = 0; this.t += DT; this.clock += DT;
      this.blow();
      if (f && this.best && this.mode !== "held" && this.mode !== "over") {
        const near = Math.hypot(f.x - s[0], f.y - s[1]) < .17;
        if (this.mode !== "finger") { this.follow(); if (this.mode !== "lap") to.turn = this.yaw; this.go("finger"); }
        if (f.fresh && near && !f.tap) { const R = d.R, x = f.x - s[0], y = f.y - s[1]; d.hand = { a: R[0] * x + R[3] * y, b: R[1] * x + R[4] * y, x: f.x, y: f.y, vx: 0, vy: 0 }; this.go("held"); }
        f.fresh = false;
        if (f.tap && ((f.age += DT) > 1.7 || (Math.hypot(f.x - s[0], f.y - s[1]) < .06 && (f.stay += DT) > .35))) f = this.finger = null;
      }
      if (d.hand) {
        if (f) { const h = d.hand, x = f.x - h.x, y = f.y - h.y, k = Math.min(.5, 2.4 * DT / Math.hypot(x, y, 1e-9)); h.vx += (x * k / DT - h.vx) * .4; h.vy += (y * k / DT - h.vy) * .4; h.x += x * k; h.y += y * k; }    // the grip follows the finger, 2.4 m/s at most
        else d.hand = null;
      }
      if (!f && (this.mode === "finger" || this.mode === "held")) { if (this.mode === "held") to.turn = this.yaw; this.follow(); this.go("home"); }
      const m = this.mode, first = this.best && !this.brains[this.hop] ? null : HOPS[this.hop];
      if (m === "rest") {                       // on its feet: motors off, then idling, then the next try
        idle = this.clock > .35 ? .3 : 0;
        const next = first ? this.brains[this.hop] : this.best;
        if (this.t > (this.hop ? .28 : .7) && next && Math.hypot(s[3], s[4], s[5]) < .03) { if (first) { this.go("hop"); this.from = Math.hypot(s[0], s[1]); Object.assign(to, { x: 0, y: 0, z: first.z, vx: 0, vy: 0, vz: 0, turn: 0 }); } else { this.follow(); this.goal = [0, 0, CRUISE]; this.go("up"); } }
        w = null;
      } else if (m === "hop") {
        w = this.brains[this.hop];
        if (this.t > first.t || (this.t > .2 && (d.R[8] < .96 || Math.hypot(s[0], s[1]) > this.from + .1))) { this.hop++; this.go("rest"); w = null; idle = .3; }
      } else if (m === "up") { this.lead(.6, 2); if (this.t > .75 && Math.hypot(s[0], s[1]) < .03) this.fly(1); }
      else if (m === "lap") {
        const l = this.lap, T = l.T / this.pace, at = (a, t) => { const q = Math.max(0, Math.min(l.T, t * this.pace)) / DT, i = Math.min(a.length - 2, q | 0); return a[i] + (a[i + 1] - a[i]) * (q - i); };
        for (const [a, p, r] of [[l.x, "x", "vx"], [l.y, "y", "vy"]]) { const q0 = at(a, this.t - DT), q1 = at(a, this.t), q2 = at(a, this.t + DT); to[p] = q1 + LEAD * (q2 - 2 * q1 + q0) / (DT * DT); to[r] = (q2 - q0) / (2 * DT); }
        // It turns on the second half only: upright it passes closest above the links.
        to.vz = 0; to.z += (CRUISE - to.z) * .03; to.turn = this.head - QUARTER * ease(2 * this.t / T - .8);
        if (this.t >= T) { this.laps++; to.x = to.y = to.vx = to.vy = 0; this.go("home"); }
      } else if (m === "home") {
        this.goal = [0, 0, Math.hypot(s[0], s[1]) > .12 ? CRUISE + .015 : CRUISE]; this.lead(1, 2.2);
        if (Math.hypot(s[0], s[1]) < .02 && Math.hypot(s[3], s[4]) < .12 && Math.hypot(to.x, to.y) < .005 && (Math.abs(Math.sin(2 * this.yaw)) < .1 || this.t > 6)) this.go("sink");      // in its place, slow, and square with the line
      } else if (m === "sink") { this.goal = [0, 0, SKID + .003]; this.lead(1, 2, .06); if (this.t > 1.8) this.go("hover"); }
      else if (m === "hover") { this.goal = [0, 0, HOVER]; if (this.t < 1.5 * DT) this.rest = to.z; this.rest += (HOVER - .0045 - this.rest) * .012; to.z = this.rest + this.swell(); to.x *= .97; to.y *= .97; to.vx = to.vy = to.vz = 0; if (this.t > 55) this.fly(.75); }
      else if (m === "finger") { this.goal = [f.x, f.y, this.over(f)]; this.lead(1.3, 4.5); }
      else if (m === "held") { Object.assign(to, { x: f.x, y: f.y, z: this.over(f), vx: 0, vy: 0, vz: 0 }); d.hand.z = to.z + .01; }
      if (m !== "lap" && m !== "hop" && m !== "rest") this.square();
      if (m === "over") this.righten(); else d.step(w, to, idle);
      for (let i = 0; i < 4; i++) this.spin[i] += (i % 2 ? -1 : 1) * s[13 + i] * 900 * DT;
      // On its back on the floor: it spins two motors, rolls over them onto its feet, as real ones do, and goes on.
      this.lost = this.best && m !== "over" && s[2] < SKID + .02 && d.R[8] < .35 ? this.lost + DT : 0;
      if (this.lost > .25) { this.lost = 0; this.was = s.slice(); d.hand = null; this.go("over"); }
      if (!(s[0] * 0 === 0)) { s.fill(0); s[6] = 1; s[2] = SKID; to.turn = 0; this.follow(); this.go("home"); }
    }
    righten() {
      const s = this.d.s, a = this.was, u = Math.min(1, this.t / .7), k = ease(u), yaw = Math.hypot(a[6], a[9]) > .05 ? Math.atan2(a[9], a[6]) : 0, q = [Math.cos(yaw), 0, 0, Math.sin(yaw)];
      const dot = Math.max(-1, Math.min(1, a[6] * q[0] + a[9] * q[3])), g = dot < 0 ? -1 : 1, h = Math.acos(dot * g), A = h > 1e-3 ? Math.sin((1 - k) * h) / Math.sin(h) : 1 - k, B = (h > 1e-3 ? Math.sin(k * h) / Math.sin(h) : k) * g;
      for (let i = 0; i < 4; i++) { s[6 + i] = A * a[6 + i] + B * q[i]; s[13 + i] = a[13 + i] + (FLY.HOVER - a[13 + i]) * k; }
      s[2] = a[2] + (SKID - a[2]) * k + .06 * Math.sin(Math.PI * k); s[3] = s[4] = s[5] = s[10] = s[11] = s[12] = 0; FLY.rotation(s, 6, this.d.R);
      if (u >= 1) { this.to.turn = yaw; this.follow(); this.go("home"); }
    }
    fly(pace) { this.pace = pace; this.head = Math.round(this.to.turn / QUARTER) * QUARTER; this.go("lap"); }
    // Calm air is never quite still: it rises and sinks by some millimetres, and every shadow on the page grows and shrinks with it.
    swell() { const t = this.t, k = ease((t - 1) / 4); return k * this.breath * (.55 * Math.sin(t * .885) + .45 * Math.sin(t * .56 + 1)); }
    // Over the finger: high while it is on the way, because it leans; low once it is there, and the shadows grow.
    over(f) { const s = this.d.s; return .148 + .042 * Math.min(1, Math.max(Math.hypot(f.x - s[0], f.y - s[1]) / .25, Math.hypot(s[3], s[4]) / .5)); }
    follow() { const s = this.d.s, o = this.to, k = Math.min(1, 1.2 / Math.hypot(s[3], s[4], 1e-6)); o.x = s[0]; o.y = s[1]; o.z = Math.min(.3, s[2]); o.vx = s[3] * k; o.vy = s[4] * k; o.vz = 0; }
    blow() { const g = this.gust, n = () => this.rng() + this.rng() + this.rng() - 1.5; for (let j = 0; j < 3; j++) { g[j] += (-g[j] * .5 + n() * (j < 2 ? 1.7 : .4)) * DT; this.d.wind[j] = g[j] * (this.best && this.mode !== "rest" ? 1 : 0); } }
  }
  root.PILOT = { Pilot, HOVER, SKID, CRUISE };
})(typeof self !== "undefined" ? self : globalThis);
