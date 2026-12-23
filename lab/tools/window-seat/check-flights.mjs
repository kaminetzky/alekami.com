// A second opinion on what the page says. Everything here is worked out again with other formulas (NOAA's Sun, a slerp between unit vectors, haversine) and compared with the page's own modules.
import * as F from "../../public/window-seat/flight.js";
import { sunPosition, horizontal, gmst, skyAt, R2D, D2R } from "../../public/window-seat/astro.js";
import { byCode } from "../../public/window-seat/places.js";
const r = Math.PI / 180;
function noaa(ms, lat, lon) { // NOAA solar calculator, after Meeus chapter 25, with the equation of time
  const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360, M = 357.52911 + T * (35999.05029 - 0.0001537 * T), e = 0.016708634 - T * 0.000042037;
  const C = Math.sin(M * r) * (1.914602 - T * 0.004817) + Math.sin(2 * M * r) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * r) * 0.000289, om = 125.04 - 1934.136 * T, lam = L0 + C - 0.00569 - 0.00478 * Math.sin(om * r);
  const ep = 23.439291 - T * 0.0130042 + 0.00256 * Math.cos(om * r), dec = Math.asin(Math.sin(ep * r) * Math.sin(lam * r)), y = Math.tan((ep / 2) * r) ** 2;
  const eot = (4 / r) * (y * Math.sin(2 * L0 * r) - 2 * e * Math.sin(M * r) + 4 * e * y * Math.sin(M * r) * Math.cos(2 * L0 * r) - 0.5 * y * y * Math.sin(4 * L0 * r) - 1.25 * e * e * Math.sin(2 * M * r));
  const day = (ms % 86400000) / 60000, ha = ((day + eot + 4 * lon) / 4 - 180) * r, la = lat * r;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { alt: alt / r, az: ((az / r) + 360) % 360 };
}
const vec = (la, lo) => [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
const hav = (a, b, c, d) => 2 * 6371 * Math.asin(Math.sqrt(Math.sin((c - a) / 2) ** 2 + Math.cos(a) * Math.cos(c) * Math.sin((d - b) / 2) ** 2));
let bad = 0;
const cases = [["HKG", "LHR", 0.44, "2026-12-23T10:20Z"], ["JFK", "LHR", 0.45, "2026-12-23T03:00Z"], ["LHR", "IST", 0.35, "2026-12-23T22:00Z"], ["GRU", "LIS", 0.45, "2026-12-10T01:30Z"], ["HND", "SYD", 0.4, "2026-12-23T07:46Z"], ["SCL", "MAD", 0.6, "2026-06-21T21:00Z"], ["JFK", "MEX", 0.5, "2026-12-23T02:00Z"], ["CAI", "JNB", 0.5, "2026-12-23T04:00Z"], ["LAX", "SYD", 0.5, "2026-03-20T04:00Z"]];
for (const [a, b, f, t] of cases) {
  const A = byCode[a], B = byCode[b]; if (!A || !B) { console.log("no such code", a, b); continue; }
  const ms = Date.parse(t), fl = F.makeFlight(A, B, 0); fl.departMs = ms - f * fl.ms;
  const p = F.positionAt(fl, ms), u = vec(A.lat, A.lon), v = vec(B.lat, B.lon), w = Math.acos(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]);
  const q = u.map((x, i) => (x * Math.sin((1 - f) * w) + v[i] * Math.sin(f * w)) / Math.sin(w)), lat = Math.asin(q[2]) / r, lon = Math.atan2(q[1], q[0]) / r;
  const s = sunPosition(ms), h = horizontal(s.ra, s.dec, p.lat, p.lon, gmst(ms)), n = noaa(ms, lat, lon);
  const dPos = hav(p.lat, p.lon, lat * r, lon * r), dAlt = h.alt * R2D - n.alt, dAz = (((h.az * R2D - n.az + 540) % 360) - 180) * Math.cos(n.alt * r);
  const near = F.nearestPlace(p), kmN = hav(lat * r, lon * r, near.place.lat, near.place.lon), sea = F.seaBelow(p), c = F.clockAt(ms, p);
  const ok = dPos < 1 && Math.abs(dAlt) < 0.02 && Math.abs(dAz) < 0.02 && Math.abs(kmN - near.km) < 1 && Math.abs(w * 6371 - fl.km) < 1; if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${a}-${b} ${lat.toFixed(1)},${lon.toFixed(1)} off ${dPos.toFixed(2)} km; Sun ${n.alt.toFixed(2)} az ${n.az.toFixed(1)}, differs ${dAlt.toFixed(3)} ${dAz.toFixed(3)}; clock ${c.text} ${c.zone}, solar ${(((ms / 3600000 + lon / 15) % 24 + 24) % 24).toFixed(1)} h; near ${near.place.name} ${near.km.toFixed(0)} km; sea ${sea.name} ${sea.s.toFixed(2)}`);
}
console.log(bad ? bad + " FAILED" : "all agree"); process.exit(bad ? 1 : 0);
