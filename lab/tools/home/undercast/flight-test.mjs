// node flight-test.mjs   flies the aircraft without a picture: autopilot, rough hands, the bottom and the top of the allowed sky.
import { createFlight } from "../../../public/home/undercast/flight.js";
const D = 180 / Math.PI, dt = 1 / 60; let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", what); };
function fly(F, seconds, hand) { const m = { bank: 0, pitch: 0, lo: 1e9, hi: -1e9, n0: 9, n1: -9, jerk: 0, p: 0 }; let q = F.p; for (let t = 0; t < seconds; t += dt) { hand && hand(t); F.step(dt); m.bank = Math.max(m.bank, Math.abs(F.phi) * D); m.pitch = Math.max(m.pitch, Math.abs(F.theta) * D); m.lo = Math.min(m.lo, F.z); m.hi = Math.max(m.hi, F.z); m.n0 = Math.min(m.n0, F.n); m.n1 = Math.max(m.n1, F.n); m.p = Math.max(m.p, Math.abs(F.p) * D); m.jerk = Math.max(m.jerk, Math.abs(F.p - q) / dt * D); q = F.p; } return m; }
const off = F => Math.abs(((F.psi * D - 250) % 360 + 540) % 360 - 180);
let F = createFlight(250, 250), m = fly(F, 600);
say(m.bank < 3 && m.hi - m.lo < 3 && off(F) < 6, `autopilot, 10 minutes: bank up to ${m.bank.toFixed(1)} deg, height ${m.lo.toFixed(1)} to ${m.hi.toFixed(1)} m, ${off(F).toFixed(1)} deg off course, load ${m.n0.toFixed(3)} to ${m.n1.toFixed(3)} g`);
F = createFlight(250, 250); F.grab(); m = fly(F, 5, () => F.move(1, 0));
say(m.bank > 45 && m.bank < 56, `full right for 5 s: bank ${m.bank.toFixed(1)}, turned ${off(F).toFixed(0)} deg, ${(F.rate * D).toFixed(1)} deg/s (coordinated: ${(9.81 * Math.tan(F.phi) / F.v * D).toFixed(1)}), load ${m.n1.toFixed(2)} g, roll rate up to ${m.p.toFixed(0)} deg/s, roll acceleration ${m.jerk.toFixed(0)} deg/s2`);
F.release(); m = fly(F, 4); say(Math.abs(F.phi) * D < 4, `let go: ${(F.phi * D).toFixed(1)} deg of bank after 4 s`);
m = fly(F, 70); say(m.bank < 24 && off(F) < 7 && Math.abs(F.z - 250) < 6, `after 70 s more: back on course (${off(F).toFixed(1)} deg off), bank never over ${m.bank.toFixed(0)}, height ${F.z.toFixed(0)} m`);
F = createFlight(250, 250); F.grab(); m = fly(F, 25, () => F.move(0, -1)); say(m.lo > -125 && m.pitch < 22, `full forward for 25 s: lowest ${m.lo.toFixed(0)} m, pitch up to ${m.pitch.toFixed(0)}, load ${m.n0.toFixed(2)} to ${m.n1.toFixed(2)} g, speed ${F.v.toFixed(0)} m/s`);
F.release(); m = fly(F, 90); say(Math.abs(F.z - 250) < 8 && m.pitch < 14, `let go: back at ${F.z.toFixed(0)} m, pitch up to ${m.pitch.toFixed(0)}`);
F = createFlight(250, 250); F.grab(); m = fly(F, 90, () => F.move(0, 1)); say(m.hi < 1380 && m.pitch < 22, `full back for 90 s: highest ${m.hi.toFixed(0)} m, pitch up to ${m.pitch.toFixed(0)}, slowest ${F.v.toFixed(0)} m/s`);
F = createFlight(250, 250); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; let x = 0, y = 0; F.grab(); m = fly(F, 300, t => { if (rnd() < .03) { x = rnd() * 3 - 1.5; y = rnd() * 3 - 1.5; } if (rnd() < .004) F.release(); if (rnd() < .01) F.grab(); F.move(x, y); });
say([F.x, F.y, F.z, F.phi, F.theta].every(Number.isFinite) && m.bank < 60 && m.pitch < 24 && m.lo > -130, `five minutes of wild hands: bank ${m.bank.toFixed(0)}, pitch ${m.pitch.toFixed(0)}, height ${m.lo.toFixed(0)} to ${m.hi.toFixed(0)}, load ${m.n0.toFixed(2)} to ${m.n1.toFixed(2)} g`);
F = createFlight(250, 250); m = fly(F, 3, () => F.keys(1, 0)); const kb = F.phi * D; F.keys(0, 0); fly(F, 5); say(kb > 38 && Math.abs(F.phi) * D < 4, `right arrow for 3 s: ${kb.toFixed(0)} deg, level again 5 s after`);
console.log(bad ? bad + " problems" : "all good"); process.exit(bad ? 1 : 0);
