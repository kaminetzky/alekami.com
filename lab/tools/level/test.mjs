// node lab/tools/level/test.mjs
// Checks the physics and the balance model that the page runs, then lets simple hands fly it.
import { Flight, Hand, lostControl, edge, DT, G, TRIM, trimState, canalStep, noticed, VEST, START, BASE, FLOOR } from "../../public/level/sim.js";

const deg = 180 / Math.PI;
let bad = 0;
const check = (name, got, want, tol) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${got.toFixed(4)} against ${want.toFixed(4)}`);
};

console.log(`trim: alpha ${(TRIM.alpha * deg).toFixed(2)} deg, ${(TRIM.n * 60).toFixed(0)} rpm, thrust ${TRIM.T.toFixed(0)} N`);

// Hands off in still air: must stay put.
{
  const f = new Flight({ turbulence: 0, eye: 0 });
  for (let i = 0; i < 60 / DT; i++) f.step();
  check("still air, 60 s, height", f.height, START, 3);
  check("still air, 60 s, bank", f.bank * deg, 0, 0.01);
}

// Coordinated turns held by a hand on the true attitude: turn rate and load factor.
for (const b of [15, 30, 45, 50]) {
  const f = new Flight({ turbulence: 0, eye: 0, bank: b / deg });
  let turn = 0, n = 0, load = 0, V = 0, bank = 0, slip = 0, last = f.heading, vz = 0, z0;
  let iq = 0;
  for (let i = 0; i < 40 / DT; i++) {
    // Hold bank with aileron and height with elevator.
    f.stickX = Math.max(-1, Math.min(1, (b / deg - f.bank) * 3 - f.p * 0.5));
    const climb = (z0 === undefined ? 0 : (f.height - z0) / DT); z0 = f.height;
    iq += -climb * 0.02 * DT;
    f.stickY = Math.max(-1.5, Math.min(1.5, -climb * 0.04 + iq));
    f.step();
    let d = f.heading - last; last = f.heading;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    if (i > 25 / DT) { turn += d / DT; load += Math.hypot(f.fx, f.fy, f.fz) / G; V += f.V; bank += f.bank; slip += f.beta; vz += climb; n++; }
  }
  turn /= n; load /= n; V /= n; bank /= n; slip /= n; vz /= n;
  check(`turn at ${(bank * deg).toFixed(1)} deg, rate deg/s`, turn * deg, (G * Math.tan(bank)) / V * deg, 0.02 * Math.abs(turn * deg));
  check(`  load factor`, load, 1 / Math.cos(bank), 0.02 / Math.cos(bank));
  console.log(`     V ${V.toFixed(1)} m/s, slip ${(slip * deg).toFixed(2)} deg, climb ${vz.toFixed(2)} m/s`);
}

// Spiral mode: a small bank, hands off.
{
  const f = new Flight({ turbulence: 0, eye: 0 });
  f.setEuler(3 / deg, TRIM.theta, 0);
  const at = {};
  for (let i = 0; i < 90 / DT; i++) { f.step(); const s = (i + 1) * DT; if (Math.abs(s % 10) < DT / 2 || Math.abs(s % 10 - 10) < DT / 2) at[Math.round(s)] = f.bank * deg; }
  console.log("spiral, hands off from 3 deg:", Object.entries(at).map(([k, v]) => `${k}s ${v.toFixed(1)}`).join("  "));
  const T2 = (10 * Math.log(2)) / Math.log(at[30] / at[20]);
  console.log(`     time to double ${T2.toFixed(1)} s`);
  if (!(T2 > 8 && T2 < 40)) bad++;
}

// Canal step response against the analytic one.
{
  const f = new Flight({ turbulence: 0, eye: 0 });
  const w = 10 / deg; let worst = 0;
  f.cp = 0;
  for (let i = 0; i < 30 / DT; i++) { f.p = w; f.q = 0; f.r = 0; f.balance(DT); worst = Math.max(worst, Math.abs((f.p - f.cp) - canalStep(w, (i + 1) * DT))); }
  check("canal step, worst error deg/s", worst * deg, 0, 0.02);
  check("roll at 1 deg/s is felt as, deg/s", noticed(1 / deg) * deg, 0, 0.1);
  check("roll at 6 deg/s is felt as, deg/s", noticed(6 / deg) * deg, 6, 0.01);
}

// A turn that has been held for a while feels level, and rolling out of it feels like a bank the other way.
{
  const f = new Flight({ turbulence: 0, eye: 0, bank: 30 / deg });
  for (let i = 0; i < 5 / DT; i++) { f.stickX = (30 / deg - f.bank) * 3 - f.p * 0.5; f.step(); }
  check("held 30 deg turn, felt bank", f.feltBank * deg, 0, 1);
  for (let i = 0; i < 3 / DT; i++) { f.stickX = Math.max(-0.7, Math.min(0.7, -f.bank * 3)); f.step(); }
  console.log(`     3 s after rolling out: true ${(f.bank * deg).toFixed(1)}, felt ${(f.feltBank * deg).toFixed(1)} deg`);
}

function fly(source, seed, max = 480, extra = {}) {
  const f = new Flight({ seed, ...extra });
  const hand = new Hand(source, seed);
  let enter = 0, lost = null, why = null, out = null, end = null, bankOut = 0, sinkOut = 0, pitchOut = 0, feltOut = 0, worst = 0;
  const h0 = f.height;
  for (let i = 0; i < (max + 10) / DT; i++) {
    f.eye = f.t < 8 ? 1 : 0; f.turbulence = edge(f.t + 1);
    if (f.t < 8) { enter = f.t; }
    hand.steer(f);
    if (source === "none") { f.stickX = 0; f.stickY = 0; }
    f.step();
    if (f.t > 8) worst = Math.max(worst, Math.abs(f.bank));
    if (!lost && f.t > 8) { why = lostControl(f, h0); if (why) lost = f.t - enter; }
    if (!out && f.height < BASE) { out = f.t - enter; bankOut = f.bank; pitchOut = f.pitch; feltOut = f.feltBank; const z = f.z; f.step(); sinkOut = (f.z - z) / DT; }
    if (f.height < FLOOR) { end = f.t - enter; break; }
  }
  return { lost, why, out, end, bankOut, sinkOut, pitchOut, feltOut, worst, V: f.V };
}

const stats = (name, runs) => {
  const L = runs.map((r) => r.lost ?? 480).sort((a, b) => a - b);
  const q = (p) => L[Math.min(L.length - 1, Math.floor(p * L.length))].toFixed(0);
  const reasons = {}; runs.forEach((r) => (reasons[r.why] = (reasons[r.why] || 0) + 1));
  console.log(`${name}: ${runs.length} flights, lost after min ${q(0)}, 10% ${q(0.1)}, median ${q(0.5)}, mean ${(L.reduce((a, b) => a + b) / L.length).toFixed(0)}, 90% ${q(0.9)}, max ${q(0.9999)} s`, JSON.stringify(reasons));
  const e = runs.filter((r) => r.out && r.end);
  if (e.length) {
    const m = (k) => e.map(k).sort((a, b) => a - b);
    const s = (a) => `${a[Math.floor(a.length * 0.1)].toFixed(1)} / ${a[Math.floor(a.length / 2)].toFixed(1)} / ${a[Math.floor(a.length * 0.9)].toFixed(1)}`;
    console.log(`   10/50/90%: loss to base ${s(m((r) => r.out - r.lost))} s, base to end ${s(m((r) => r.end - r.out))} s, bank at base ${s(m((r) => Math.abs(r.bankOut) * deg))}, pitch ${s(m((r) => r.pitchOut * deg))}, sink ${s(m((r) => r.sinkOut))} m/s, felt bank ${s(m((r) => Math.abs(r.feltOut) * deg))}, speed ${s(m((r) => r.V))}`);
  }
};
const N = +(process.argv[2] || 200);
const run = (s) => Array.from({ length: N }, (_, i) => fly(s, i + 1));
const felt = run("felt");
stats("keeps the felt line level", felt);
stats("hands off", run("none"));
const inst = run("true");
stats("obeys the instrument", inst);
const w = Math.max(...inst.map((r) => r.worst)) * deg;
console.log(`   worst bank with the instrument ${w.toFixed(1)} deg`);
if (felt.some((r) => r.lost === null)) console.log("   note: some felt flights lasted 480 s");
if (inst.some((r) => r.lost !== null)) bad++;
console.log(bad ? `${bad} FAILED` : "all good");
process.exitCode = bad ? 1 : 0;
