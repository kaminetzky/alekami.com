// Checks every number the piece shows or says. Run: node lab/tools/fall/verify.mjs
import * as P from "../../public/fall/physics.js";

let bad = 0;
const deg = (x) => (x * 180) / Math.PI;
const check = (name, got, want, tol) => {
  const ok = Math.abs(got - want) <= tol * Math.max(1e-12, Math.abs(want));
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${got.toPrecision(7)} against ${want.toPrecision(7)}`);
};

// 1. Time. Integrate dr/dtau = -sqrt(2/r) numerically from R0.
{
  let r = P.R0, t = 0, far = 0;
  const h = 1e-5;
  while (r > 0.0005) {
    const k = Math.sqrt(2 / r), rm = r - 0.5 * h * k, km = Math.sqrt(2 / rm);
    r -= h * km; t += h; far += h / (1 + km);
  }
  console.log(`GM/c^3 = ${P.TG.toFixed(3)} s, start at r = ${P.R0.toFixed(4)}`);
  check("fall time by integration, s", t * P.TG, 90, 2e-4);
  check("time inside the horizon, s", 90 - P.HORIZON_S, (4 / 3) * P.TG, 1e-9);
  check("far clock as seen, s", far * P.TG, P.farClockS(0), 1e-3);
  console.log(`     horizon at ${P.HORIZON_S.toFixed(2)} s, far clock then ${P.farClockS(2).toFixed(2)} s, at the end ${P.farClockS(0).toFixed(2)} s`);
  console.log(`     longest possible time inside: ${(Math.PI * P.TG).toFixed(2)} s, that is ${(Math.PI * P.TG - (4 / 3) * P.TG).toFixed(2)} s more than this fall`);
}

// longest time inside, by integration of the E = 0 fall and of its neighbours
{
  const inside = (E) => {
    let sum = 0; const n = 400000;
    for (let i = 0; i < n; i++) { // r = 1 - cos(a) maps out both root singularities
      const a = ((i + 0.5) / n) * Math.PI, r = 1 - Math.cos(a);
      sum += (Math.sin(a) * Math.PI) / n / Math.sqrt(E * E - 1 + 2 / r);
    }
    return sum;
  };
  check("E=0 fall lasts pi", inside(0), Math.PI, 1e-4);
  check("E=1 fall lasts 4/3", inside(1), 4 / 3, 1e-4);
  if (!(inside(0.2) < inside(0))) bad++;
}

// 2. Shadow. Bisect with traced rays, compare with closed forms for both observers.
const tab = P.makeTable();
const escapes = (r, th) => { P.traceRay(tab, r, th, 0, 0); // look at the last value of u
  const e = tab.ends[0]; if (e >= P.PHI_MAX) return tab.rays[((P.NY - 1) * P.NX * 2) * 4] > 0.45 ? false : null; // hugging the horizon, or the light ring
  return tab.rays[((P.NY - 1) * P.NX * 2) * 4 + 1] < 0 && 1 + Math.sqrt(2 / r) * Math.cos(th) > 0; };
for (const r of [30, 10, 6, P.R0, 3.2, 2.5, 2, 1.5, 1, 0.5, 0.1]) {
  let lo = 0.01, hi = Math.PI - 0.01;
  for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2, x = escapes(r, m); if (x === null) { lo = hi = m; break; } if (x) lo = m; else hi = m; }
  let note = "";
  if (r > 2) { // static observer, Synge 1966, then special relativistic aberration
    const sin = (P.SQ27 * Math.sqrt(1 - 2 / r)) / r, a = r >= 3 ? Math.asin(sin) : Math.PI - Math.asin(sin);
    const b = Math.sqrt(2 / r), f = 2 * Math.atan(Math.sqrt((1 - b) / (1 + b)) * Math.tan(a / 2));
    check(`shadow radius r=${r.toFixed(2)} static+aberration, deg`, deg(Math.PI - P.edgeAngle(r)), deg(f), 1e-9);
    note = ` (static observer ${deg(a).toFixed(1)})`;
  }
  check(`shadow radius r=${r.toFixed(2)} by tracing, deg`, 180 - deg((lo + hi) / 2), deg(Math.PI - P.edgeAngle(r)), 2e-4);
  if (note) console.log("    " + note);
}

// 3. Deflection for a far observer: 4/b + 15 pi/4 / b^2, and the log near the critical ray.
{
  // full path from closest approach r_p outward, twice
  const defl = (b) => {
    let lo = 3, hi = b; const f = (r) => r / Math.sqrt(1 - 2 / r) - b;
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
    // a ray that starts at closest approach, moving sideways for a static observer: u' = 0 needs cos(theta) = -beta
    const r = (lo + hi) / 2; P.traceRay(tab, r, Math.acos(-Math.sqrt(2 / r)), 0, 0);
    return 2 * tab.ends[0] - Math.PI;
  };
  for (const b of [1000, 200, 50]) check(`deflection b=${b}`, defl(b), 4 / b + (15 * Math.PI) / 4 / b ** 2 + 128 / 3 / b ** 3, 60 / b ** 3 + 1e-4);
  const e = 1e-3; // Darwin 1959: alpha = -pi + ln(648 (7 sqrt 3 - 12)... ) for b -> b_c
  const want = -Math.log(e) + Math.log(216 * (7 - 4 * Math.sqrt(3))) - Math.PI;
  check("deflection just outside b = 3 sqrt 3", defl(P.SQ27 * (1 + e)), want, 3e-3);
}

// 4. Shifts. Sky straight up 1/(1+beta), and gas against a direct coordinate calculation.
{
  const r0 = P.R0, b0 = Math.sqrt(2 / r0);
  check("sky straight up, light received over sent", 1 / (1 + b0), P.farClockS(r0 - 1e-6) / P.TG / (P.timeLeft(r0) - P.timeLeft(r0 - 1e-6)), 1e-4);
  // same dot product in Painleve coordinates with the metric written out
  const direct = (r0, th, u, v, k) => {
    const s = Math.sin(th), c = Math.cos(th), E = 1 + Math.sqrt(2 / r0) * c, L = r0 * s, r = 1 / u, f = 1 - 2 / r, b = Math.sqrt(2 / r);
    const rd = v * L, td = (E + b * rd) / f;                 // photon t', r'
    let Eg, Lg, rg; if (r >= 6) { const q = Math.sqrt(1 - 3 / r); Eg = f / q; Lg = Math.sqrt(r) / q; rg = 0; } else { Eg = Math.sqrt(8) / 3; Lg = Math.sqrt(12); rg = -Math.sqrt(Eg * Eg - f * (1 + Lg * Lg / r / r)); }
    const tg = (Eg + b * rg) / f;
    return 1 / (f * td * tg - b * (td * rg + rd * tg) - rd * rg - (L * k * Lg) / (r * r));
  };
  let worst = 0, n = 0, norm = 0;
  for (const r of [4.33, 3, 2.3, 1.7, 1, 0.4]) for (let th = 0.2; th < 3; th += 0.23) {
    P.traceRay(tab, r, th, 0, 0);
    for (let j = 6; j < P.NY; j += 7) {
      if (P.PHI_MAX * (j / (P.NY - 1)) ** 2 >= tab.ends[0]) break;
      const q = j * P.NX * 2 * 4, u = tab.rays[q], v = tab.rays[q + 1];
      if (u < 0.02 || Math.abs(1 / u - 2) < 0.02) continue;
      const s = Math.sin(th), E = 1 + Math.sqrt(2 / r) * Math.cos(th);
      norm = Math.max(norm, Math.abs((v * v + u * u - 2 * u ** 3) * (r * s) ** 2 - E * E));
      for (const k of [-0.9, 0, 0.9]) { const a = P.gasShift(r, th, u, v, k), d = direct(r, th, u, v, k); worst = Math.max(worst, Math.abs(a / d - 1)); n++; if (a <= 0) bad++; }
    }
  }
  check(`gas shift, worst of ${n} rays, 1+error`, 1 + worst, 1, 2e-3);
  check("energy along the rays, 1+error", 1 + norm, 1, 2e-3);
  // a face on, distant circular orbit: g = sqrt(1-3/r) for an axial static observer. Checked through the invariants.
  const r = 10, [g, ur, L] = P.gas(r); check("gas four velocity normalised", g * g - ur * ur - (L / r) ** 2, 1, 1e-9);
  const [g2, u2, L2] = P.gas(1.3); check("same inside the horizon", g2 * g2 - u2 * u2 - (L2 / 1.3) ** 2, 1, 1e-9);
}

// Rays that graze the horizon from inside must end there, or they paint a ring that does not exist.
{
  let longest = 0;
  for (const r of [1.9, 1.5, 1, 0.5]) for (let d = -0.02; d <= 0.02; d += 0.0007) longest = Math.max(longest, P.traceRay(tab, r, Math.acos(-Math.sqrt(r / 2)) + d, 1, 0));
  console.log(`${longest < 4 ? "ok  " : "FAIL"} grazing rays end at the horizon, longest sweep ${longest.toFixed(2)} rad`); if (longest >= 4) bad++;
}

// 5. What the captions say
{
  const G9 = 9.80665, c = 299792458, tg = P.TG;
  const k = (r) => 2 / r ** 3 / tg ** 2;              // tidal gradient, 1/s^2
  const H = 1.75, m = 70;
  console.log(`tide at the horizon over ${H} m: ${(k(2) * H * 1000).toFixed(3)} mm/s^2 = 1/${Math.round(G9 / (k(2) * H))} g`);
  console.log(`tension through the middle of a ${m} kg body there: weight of ${((m * k(2) * H) / 8 / G9 * 1000).toFixed(2)} g`);
  for (const g of [1, 10, 100]) console.log(`stretch over the body reaches ${g} g ${Math.sqrt((4 / 9) * H / (g * G9)).toFixed(3)} s before the end`);
  // the paperclip line stands from 65.6 to 70 s: one gram is a standard paperclip, and hanging from the feet it pulls through the middle with its whole weight
  const clip = (t) => ((m * k(P.radiusAt((90 - t) / tg)) * H) / 8 / G9) * 1000;
  console.log(`tension while the paperclip line is on: ${clip(65.6).toFixed(2)} g to ${clip(70).toFixed(2)} g`);
  if (clip(65.6) < 0.5 || clip(70) > 2) bad++;
  const last = (t) => (k(P.radiusAt(t / tg)) * H) / G9;
  console.log(`stretch over the body one second before the end: ${last(1).toFixed(3)} g, two seconds before: ${last(2).toFixed(3)} g`);
  if (last(1) > 0.1) bad++;
  const rs = (2 * tg * c) / 1000;
  console.log(`horizon diameter ${(2 * rs / 1e6).toFixed(1)} million km (Mercury never comes closer to the Sun than 46.0 million km)`);
  console.log(`speed past a hovering observer at start ${Math.sqrt(2 / P.R0).toFixed(3)} c, distance to the middle ${(P.R0 * tg * c / 1e9).toFixed(1)} million km`);
}
{ // table cost
  const t = performance.now(); for (let i = 0; i < 60; i++) P.traceTable(tab, 0.05 + i * 0.07);
  console.log(`table: ${((performance.now() - t) / 60).toFixed(2)} ms each`);
}
console.log(bad ? `${bad} FAILED` : "all good");
process.exit(bad ? 1 : 0);
