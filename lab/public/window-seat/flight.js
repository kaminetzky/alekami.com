// Which airplane, which seat, and what is outside it.
import { D2R, R2D, EARTH_KM, alongGreatCircle, bearing, distanceKm, sunPosition, gmst, horizontal, refraction } from "./astro.js";
import { ROUTES, PLACES, SEAS, ZONES, byCode, isLand } from "./places.js";

export const KNOTS = 450;
export const SPEED_KMS = (KNOTS * 1.852) / 3600;
export const ALT_KM = 10.973; // 36,000 ft
// The seat is behind the wing, so you look a little forward of straight out. You turn your head this far to find the Sun.
export const LOOK_FWD = 13 * D2R, LOOK_MIN = 3 * D2R, LOOK_MAX = 25 * D2R;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeFlight(from, to, departMs, side = "L", look = LOOK_FWD) {
  const km = distanceKm(from, to);
  return { from, to, departMs, side, look, km, ms: (km / SPEED_KMS) * 1000 };
}
export function positionAt(fl, ms) {
  const f = Math.max(0, Math.min(1, (ms - fl.departMs) / fl.ms));
  return { f, ...alongGreatCircle(fl.from, fl.to, f) };
}
export const viewBearing = (track, side, look = LOOK_FWD) => track + (side === "L" ? -1 : 1) * (Math.PI / 2 - look);

function sunFrom(ms, p) {
  const s = sunPosition(ms), h = horizontal(s.ra, s.dec, p.lat, p.lon, gmst(ms));
  const alt = h.alt * R2D;
  return { az: h.az, alt: alt + refraction(alt) };
}

// Every flight that has the Sun on the horizon and in the window at this moment, best first.
export function sunsetFlights(ms) {
  const found = [];
  const s = sunPosition(ms), th = gmst(ms);
  for (const [a, b] of ROUTES) {
    for (const [from, to] of [[byCode[a], byCode[b]], [byCode[b], byCode[a]]]) {
      const km = distanceKm(from, to), dur = (km / SPEED_KMS) * 1000;
      const edge = Math.min(0.3, 220 / km); // climb and descent
      let best = null;
      for (let f = edge; f <= 1 - edge; f += Math.min(0.02, 60 / km)) {
        const p = alongGreatCircle(from, to, f);
        const h = horizontal(s.ra, s.dec, p.lat, p.lon, th);
        const trueAlt = h.alt * R2D;
        if (trueAlt > 7 || trueAlt < -9) continue;
        const alt = trueAlt + refraction(trueAlt);
        for (const side of ["L", "R"]) {
          // how far the Sun is from the middle of the view, positive toward the wing root
          let off = wrap(h.az - viewBearing(p.track, side)) * R2D * (side === "L" ? 1 : -1);
          const turn = Math.max(LOOK_MIN * R2D - 13, Math.min(LOOK_MAX * R2D - 13, off - 4));
          off -= turn;
          if (Math.abs(off) > 9) continue;
          const dep = ms - f * dur, later = ms + 240000;
          const p2 = alongGreatCircle(from, to, Math.min(1, f + 240000 / dur));
          const setting = sunFrom(later, p2).alt < alt;
          const want = setting ? -0.9 : -2.2; // degrees; the horizon is at -3.1
          const score = Math.abs(alt - want) * 1.4 + Math.abs(off - 4) * 0.22 + Math.abs(turn) * 0.03 + (setting ? 0 : 0.7) + (1 - f) * 0.1 + (km < 1500 ? 0.5 : 0);
          if (!best || score < best.score) best = { from, to, side, f, score, alt, off, setting, departMs: dep, look: (13 + turn) * D2R };
        }
      }
      if (best) found.push(best);
    }
  }
  return found.sort((x, y) => x.score - y.score);
}

export function chooseFlight(ms, random = Math.random, not = null, slack = 0.8) {
  let list = sunsetFlights(ms);
  if (not) list = list.filter((c) => c.from !== not.from || c.to !== not.to);
  if (!list.length) return null;
  const good = list.filter((c) => c.score < list[0].score + slack).slice(0, 14);
  const c = good[Math.floor(random() * good.length)];
  return Object.assign(makeFlight(c.from, c.to, c.departMs, c.side, c.look), { setting: c.setting });
}

// ---- what is out there

export function relativeTo(p, q, track) {
  const km = distanceKm(p, q);
  return { km, rel: wrap(bearing(p, q) - track) }; // rel positive to the right
}
// Local position on the ground in km, x along the track and y to the left
export function groundXY(p, q, track) {
  const { km, rel } = relativeTo(p, q, track);
  const c = km / EARTH_KM, r = Math.sin(c) * EARTH_KM;
  return [r * Math.cos(rel), -r * Math.sin(rel), km];
}

export function visiblePlace(p, track, side, look, used = null) {
  let best = null;
  for (const q of PLACES) {
    if (Math.abs(q.lat - p.lat) > 0.07) continue;
    const { km, rel } = relativeTo(p, q, track);
    const off = wrap(rel - (viewBearing(track, side, look) - track)) * R2D;
    if (km < 25 || km > 240 || Math.abs(off) > 15) continue;
    const s = km + Math.abs(off) * 3 - q.size * 25 + (q.city ? 0 : -45) + (used && used.has(q.name) ? 400 : 0);
    if (!best || s < best.s) best = { place: q, km, off, s };
  }
  return best;
}
export function nearestPlace(p) {
  let best = null;
  for (const q of PLACES) {
    const km = distanceKm(p, q);
    if (!best || km < best.km) best = { place: q, km };
  }
  return best;
}
export function seaBelow(p) {
  let best = null;
  for (const q of SEAS) {
    const km = distanceKm(p, q), s = km / q.r;
    if (!best || s < best.s) best = { name: q.name, km, s };
  }
  return best;
}

// The clock where the airplane is: the nearest city's zone over land and near the coast, nautical zones out at sea.
export function clockAt(ms, p) {
  let best = null;
  for (const q of ZONES) {
    const km = distanceKm(p, q);
    if (!best || km < best.km) best = { tz: q.tz, km };
  }
  if (best && best.km < (isLand(p.lat * R2D, p.lon * R2D) ? 1500 : 370)) return { text: timeIn(ms, best.tz), zone: best.tz };
  const off = Math.round((p.lon * R2D) / 15), d = new Date(ms + off * 3600000);
  return { text: hhmm(d.getUTCHours(), d.getUTCMinutes()), zone: "UTC" + (off >= 0 ? "+" : "") + off };
}
const hhmm = (h, m) => String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
const fmts = new Map();
function parts(ms, tz) {
  let f = fmts.get(tz);
  if (!f) fmts.set(tz, (f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })));
  return Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, +x.value]));
}
export function timeIn(ms, tz) {
  const p = parts(ms, tz);
  return hhmm(p.hour, p.minute);
}
// The last moment, not after now, when the clock in that zone said hh:mm
export function lastTimeIn(now, tz, h, m) {
  const p = parts(now, tz);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offset = asUTC - Math.floor(now / 1000) * 1000;
  let t = Date.UTC(p.year, p.month - 1, p.day, h, m, 0) - offset;
  if (t > now) t -= 86400000;
  return t;
}
