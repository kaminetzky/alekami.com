// node lab/tools/window-seat/test-astro.mjs
import * as A from "../../public/window-seat/astro.js";
import * as F from "../../public/window-seat/flight.js";
import { ROUTES, PLACES, CITIES, SEAS, LAND, LAKES, byCode } from "../../public/window-seat/places.js";
import { STARS } from "../../public/window-seat/stars.js";
let bad = 0;
const ok = (name, got, want, tol) => {
  const pass = Math.abs(got - want) <= tol;
  if (!pass) bad++;
  console.log((pass ? "ok   " : "FAIL ") + name + ": " + got.toFixed(4) + " expected " + want + " within " + tol);
};
const { D2R, R2D } = A;

// Meeus examples 25.a and 47.a
const sun = A.sunPosition(Date.UTC(1992, 9, 13, 0, 0, 0) - 70000);
ok("Sun RA 1992 Oct 13", sun.ra * R2D, 198.38083, 0.01);
ok("Sun dec 1992 Oct 13", sun.dec * R2D, -7.78507, 0.01);
const moon = A.moonPosition(Date.UTC(1992, 3, 12, 0, 0, 0) - 70000);
ok("Moon longitude 1992 Apr 12", moon.lon, 133.162655, 0.03);
ok("Moon latitude", moon.lat, -3.229126, 0.03);
ok("Moon distance", moon.distKm, 368409.7, 200);
// Meeus example 12.b
ok("Sidereal time 1987 Apr 10 19:21", A.gmst(Date.UTC(1987, 3, 10, 19, 21, 0)) * R2D, 128.7378734, 0.001);

// Eclipses are the hardest test: Sun and Moon in line at the right minute and place.
// 2024 Apr 8 total, greatest eclipse 18:17:20 UT at 25.29 N 104.14 W. 2019 Jul 2 La Serena, Chile, 20:39 UT.
for (const [n, t, la, lo] of [["2024 Apr 8 Nazas", Date.UTC(2024, 3, 8, 18, 17, 20), 25.29, -104.14], ["2019 Jul 2 La Serena", Date.UTC(2019, 6, 2, 20, 39, 0), -29.9, -71.25], ["2026 Aug 12 near Iceland", Date.UTC(2026, 7, 12, 17, 45, 53), 65.23, -25.23]]) {
  const th = A.gmst(t), s = A.sunPosition(t), m = A.moonPosition(t);
  const a = A.horizontal(s.ra, s.dec, la * D2R, lo * D2R, th), b = A.horizontal(m.ra, m.dec, la * D2R, lo * D2R, th);
  b.alt = A.moonParallax(b.alt, m.distKm);
  const sep = Math.acos(Math.sin(a.alt) * Math.sin(b.alt) + Math.cos(a.alt) * Math.cos(b.alt) * Math.cos(a.az - b.az)) * R2D;
  ok("Eclipse " + n + ", Sun to Moon in degrees", sep, 0, 0.05);
  const sky = A.skyAt(t, la * D2R, lo * D2R, 0);
  ok("  Moon lit fraction", sky.moon.lit, 0, 0.001);
}
// Full moon 2024 Oct 17 11:26 UT
ok("Full moon 2024 Oct 17 lit", A.skyAt(Date.UTC(2024, 9, 17, 11, 26), 0, 0, 0).moon.lit, 1, 0.002);
// Sun overhead at the subsolar point at the June solstice, tropic of Cancer
{
  const t = Date.UTC(2026, 5, 21, 8, 25), s = A.sunPosition(t);
  ok("June solstice 2026 declination", s.dec * R2D, 23.436, 0.006);
}
// Planets: Meeus example 33.a, Venus 1992 Dec 20 0h TD, and the great conjunction of 2020 Dec 21 18:20 UT (6.1 arcmin)
{
  const v = A.planets(Date.UTC(1992, 11, 20) - 70000).find((p) => p.name === "Venus");
  ok("Venus RA 1992 Dec 20", v.ra * R2D, 316.17291, 0.05); ok("Venus dec", v.dec * R2D, -18.88801, 0.05);
  const g = Object.fromEntries(A.planets(Date.UTC(2020, 11, 21, 18, 20)).map((p) => [p.name, p])), j = g.Jupiter, s = g.Saturn;
  ok("Jupiter to Saturn 2020 Dec 21", Math.hypot((j.ra - s.ra) * Math.cos(j.dec), j.dec - s.dec) * R2D, 0.10, 0.1);
}
// Geometry of the horizon
ok("Dip of the horizon at 36,000 ft (nautical rule 3.07)", A.apparentDipDeg(F.ALT_KM), 3.1, 0.05);
// Sunset at the airplane is later than on the ground: Quito equinox, latitude 0
{
  const p = { lat: 0, lon: -78.5 * D2R };
  let ground = 0, air = 0;
  for (let t = Date.UTC(2026, 2, 20, 22, 0); t < Date.UTC(2026, 2, 21, 1, 0); t += 1000) {
    const s = A.sunPosition(t), h = A.horizontal(s.ra, s.dec, p.lat, p.lon, A.gmst(t)).alt * R2D;
    if (!ground && h < -0.833) ground = t;
    if (!air && h + A.refraction(h) < -3.1 - 0.267) { air = t; break; }
  }
  ok("Sunset at 36,000 ft after sunset at sea level, minutes", (air - ground) / 60000, 14, 1.5);
}
// Great circles
const g = A.distanceKm(byCode.SCL, byCode.MAD);
ok("Santiago to Madrid km", g, 10700, 60);
ok("New York to London km", A.distanceKm(byCode.JFK, byCode.LHR), 5570, 25);
const nyl = A.alongGreatCircle(byCode.JFK, byCode.LHR, 0);
ok("New York to London, first track", nyl.track * R2D, 51.2, 0.6);
{
  const p = A.alongGreatCircle(byCode.LAX, byCode.HND, 0.5), q = A.distanceKm(p, byCode.LAX) - A.distanceKm(p, byCode.HND);
  ok("Halfway is halfway", q, 0, 0.01);
}
ok("450 knots in m/s", F.SPEED_KMS * 1000, 231.5, 0.1);
// Stars: known separations, and Polaris where it should be
const S = Object.fromEntries(STARS.map((s) => [s.name, s]));
const sep = (a, b) => Math.acos(Math.sin(S[a].dec) * Math.sin(S[b].dec) + Math.cos(S[a].dec) * Math.cos(S[b].dec) * Math.cos(S[a].ra - S[b].ra)) * R2D;
ok("Castor to Pollux", sep("Castor", "Pollux"), 4.5, 0.05);
ok("Dubhe to Merak", sep("Dubhe", "Merak"), 5.37, 0.06);
ok("Betelgeuse to Rigel", sep("Betelgeuse", "Rigel"), 18.6, 0.1);
ok("Alpha to Beta Centauri", sep("Rigil Kentaurus", "Hadar"), 4.4, 0.1);
ok("Acrux to Gacrux", sep("Acrux", "Gacrux"), 6.0, 0.1);
{
  const la = 40 * D2R, m = A.starMatrix(1.234, la, 0), s = S.Polaris;
  const v = [Math.cos(s.dec) * Math.cos(s.ra), Math.cos(s.dec) * Math.sin(s.ra), Math.sin(s.dec)];
  ok("Altitude of Polaris from 40 N", Math.asin(m[2].reduce((a, x, i) => a + x * v[i], 0)) * R2D, 40, 0.75);
  const h = A.horizontal(S.Sirius.ra, S.Sirius.dec, la, 0, 1.234), w = S.Sirius;
  const u = [Math.cos(w.dec) * Math.cos(w.ra), Math.cos(w.dec) * Math.sin(w.ra), Math.sin(w.dec)];
  ok("Star matrix agrees with horizontal()", Math.asin(m[2].reduce((a, x, i) => a + x * u[i], 0)), h.alt, 1e-9);
}
// Land mask: every city on land, or no more than 60 km from it, and the middle of the seas wet
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if (P[i + 1] > y !== P[j + 1] > y && x < ((P[j] - P[i]) * (y - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i]) c = !c; return c; };
const land = (la, lo) => LAND.some((P) => inside(P, lo, la)) && !LAKES.some((P) => inside(P, lo, la));
const dry = CITIES.filter((c) => { for (let r = 0; r <= 0.75; r += 0.25) for (let a = 0; a < 12; a++) if (land(c.lat * R2D + r * Math.sin(a / 2), c.lon * R2D + r * Math.cos(a / 2))) return false; return true; }).map((c) => c.name);
console.log("cities more than 80 km from the drawn land:", dry.join(", ") || "none");
console.log("seas drawn as land:", SEAS.filter((s) => land(s.lat * R2D, s.lon * R2D)).map((s) => s.name).join(", ") || "none");
let n = 0, l = 0;
for (let la = -89; la < 90; la += 2) for (let lo = -179; lo < 180; lo += 2) { const w = Math.cos(la * D2R); n += w; if (la < -65 || land(la, lo)) l += w; }
ok("Share of the Earth that is land (Antarctica as a cap)", l / n, 0.292, 0.02);
for (const r of ROUTES) for (const c of r) if (!byCode[c]) { bad++; console.log("FAIL unknown code", c); }
for (const c of CITIES) if (c.tz) F.timeIn(0, c.tz);
{
  const now = Date.UTC(2026, 11, 23, 5, 0), t = F.lastTimeIn(now, "America/Santiago", 22, 40);
  ok("Last 22:40 in Santiago", (now - t) / 60000, (5 * 60 + 24 * 60 - (22 * 60 + 40) - 180), 0.01);
}
// Is there always a flight with the Sun on the horizon and in the window
const miss = {}; let none = 0, tot = 0, few = 99, worst = 0, rises = 0;
for (let d = 0; d < 365; d += 73) for (let m = 0; m < 1440; m += 40) {
  const t = Date.UTC(2026, 0, 1) + d * 864e5 + m * 6e4, L = F.sunsetFlights(t);
  tot++; if (!L.length || L[0].score > 4) { const k = m / 60 | 0; miss[k] = (miss[k] || 0) + 1; } if (!L.length) none++; else { few = Math.min(few, L.length); worst = Math.max(worst, L[0].score); if (!L[0].setting) rises++; }
}
console.log(`times tried ${tot}, with no flight ${none}, fewest flights ${few}, worst best-score ${worst.toFixed(2)}, sunrise first ${rises}`);
console.log('poor hours UT', JSON.stringify(miss));
const L = F.sunsetFlights(Date.now()).slice(0, 8);
console.log("now:", L.map((c) => `${c.from.name}-${c.to.name} ${c.side} alt ${c.alt.toFixed(1)} off ${c.off.toFixed(1)} ${c.setting ? "set" : "rise"}`).join("; "));
console.log(bad ? bad + " FAILED" : "all passed");
process.exit(bad ? 1 : 0);
