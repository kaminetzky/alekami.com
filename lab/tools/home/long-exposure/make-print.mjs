// Writes three things into index.html: the plain print of the picture (SVG, there before JavaScript runs and instead of it
// where there is no WebGL), with the same stars, the same lettering and the same far shore as the real one, and the icon, which is
// the A.
//   node lab/tools/home/long-exposure/make-print.mjs
import fs from "node:fs";
import { write, strings } from "../../../public/home/long-exposure/name.js";
import { DECK, place } from "../../../public/home/long-exposure/place.js";
import { shore } from "../../../public/home/long-exposure/shore.js";
import { camera, hush, stars } from "../../../public/home/long-exposure/sky.js";
import { HOME, signature } from "../../../public/home/long-exposure/flights.js";
import { LOOK as K, N, dusk, film } from "../../../public/home/long-exposure/look.js";
const r = (x, d = 0) => String(Math.round(x * 10 ** d) / 10 ** d).replace(/^(-?)0\./, "$1.");
const pair = (a, d) => a.map(v => r(v, d)).join(" ").replace(/ -/g, "-");

// Knots to a path. bend() moves a point into place; where the lamp is turned down there is no line.
const path = (words, bend, d = 0) => {
  let out = "", last = null;
  for (const seg of strings(write(words).knots)) {
    if (Math.max(seg[0][2], seg[3][2]) > .5) { last = null; continue; }   // the lamp is out, or nearly
    const q = seg.map(([x, y]) => pair(bend(x, y), d)); if (last !== q[0]) out += `M${q[0]}`;
    out += `C${q.slice(1).join(" ")}`.replace(/ -/g, "-"); last = q[3];
  }
  return out;
};
// The upper edge of one channel of the shore's mask, with only the points that matter (Douglas and Peucker).
const outline = (m, ch, up, far) => {
  const pts = []; for (let x = 0; x < m.w; x++) { let y = 0; while (y < m.h - 1 && m.data[2 * (y * m.w + x) + ch] < 128) y++; pts.push([x, Math.min(y, up)]); }
  const keep = (a, b) => { let worst = 0, k = 0; const [x0, y0] = pts[a], [x1, y1] = pts[b]; for (let i = a + 1; i < b; i++) { const d = Math.abs(pts[i][1] - y0 - (y1 - y0) * (pts[i][0] - x0) / (x1 - x0)); if (d > worst) { worst = d; k = i; } } return worst > far ? [...keep(a, k), ...keep(k, b)] : [pts[b]]; };
  return `M0 ${up}V${pts[0][1]}L${keep(0, pts.length - 1).map(q => q.join(" ")).join(" ")}H${m.w}V${up}Z`;
};
const land = (W, H, name) => { const p = place(W, H), m = shore(p, 1), up = p.horizon - m.top; return `<svg class="shore ${name}" viewBox="0 0 ${m.w} ${up}" preserveAspectRatio="none" aria-hidden="true"><path class="hills" d="${outline(m, 1, up, .8)}"/><path d="${outline(m, 0, up, 1.6)}"/></svg>`; };

// The brightest star arcs of the first picture (34 degrees), as curves through three points in the units of the lettering: with the
// window they grow like it does. How much of the line's colour covers the sky follows from the same light and the same film.
const ARC = 34, RAD = Math.PI / 180, table = dusk(), COVER = [.05, .08, .12, .18, .27, .4, .6];
const show = l => { const t = film(l); return t <= .0031308 ? 12.92 * t : 1.055 * t ** (1 / 2.4) - .055; };
const arcs = (p, name, most) => {
  const see = camera(p), clear = hush(p, signature(p)), high = 900 * Math.max(.6, p.size) * (p.tall ? .9 : 1), width = K.starWidth * (p.tall ? .7 : Math.max(.75, Math.sqrt(p.size))), A = [0, 0], runs = [];
  const unit = ([x, y]) => [(x - p.left) / p.unit, (y - p.base) / p.unit];
  for (const s of stars(p, K.count)) {
    let run = null; const at = [];
    for (let t = 0; t <= ARC; t++) at.push(see(s, t * RAD, A) ? [...A] : null);
    for (let t = 0; t < ARC; t++) {
      const a = at[t], b = at[t + 1]; let cover = 0;
      if (a && b && a[0] > -60 && a[0] < p.W + 60 && a[1] > -p.H * .3 && s.d < 1.57) {
        const e = Math.min(1, (p.horizon - a[1]) / high), q = (a[0] / p.W - K.sun) / K.spread, i = Math.round(Math.sqrt(Math.max(0, e)) * (N - 1)), near = Math.exp(-q * q), g = Math.min(1, Math.max(0, e / .22));
        const sky = table[4 * i + 1] * (1 - near) + table[4 * (N + i) + 1] * near, light = s.e * K.star * (p.tall ? .5 : 1) * RAD * 60 * p.size * clear(...a, s) * g * g * (3 - 2 * g) / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])) / (2.5066 * width);
        cover = (show(sky + light) - show(sky)) / (1 - show(sky));
      }
      if (cover > .035) { run ||= { from: t, sum: 0, warm: s.bv > .8, at }; run.to = t + 1; run.sum += cover; } else if (run) { runs.push(run); run = null; }
    }
    if (run) runs.push(run);
  }
  const best = runs.filter(q => q.to - q.from > 3).sort((a, b) => b.sum - a.sum).slice(0, most), group = {};
  for (const q of best) {
    const c = q.sum / (q.to - q.from), k = COVER.reduce((a, v, i) => Math.abs(v - c) < Math.abs(COVER[a] - c) ? i : a, 0), m = (q.from + q.to) / 2, a = unit(q.at[q.from]).map(Math.round), z = unit(q.at[q.to]), h = q.at[Math.floor(m)], j = q.at[Math.ceil(m)], mid = unit([(h[0] + j[0]) / 2, (h[1] + j[1]) / 2]);
    (group[(q.warm ? "w" : "") + k] ||= []).push(`M${pair(a)}q${pair([2 * mid[0] - (a[0] + z[0]) / 2 - a[0], 2 * mid[1] - (a[1] + z[1]) / 2 - a[1]])} ${pair([z[0] - a[0], z[1] - a[1]])}`.replace(/ -/g, "-"));
  }
  return Object.entries(group).map(([k, list]) => `<path${k[0] === "w" ? ' class="warm"' : ""} opacity="${r(COVER[k.at(-1)], 2)}" d="${list.join("")}"/>`).join("");
};
const wide = place(1440, 900), tall = place(390, 844), up = ([x, y]) => [x, -y], over = 34 + 332 * Math.tan(17 * Math.PI / 180);
const letters = (name, box, d) => `<svg class="print ${name}" viewBox="${box}" aria-hidden="true"><path id="${name}" d="${d}"/><use class="water" href="#${name}" transform="translate(0 469) scale(1 -1)"/></svg>`;
const turned = (name, box, d) => `<svg class="print stars ${name}" viewBox="${box}" aria-hidden="true">${d}</svg>`;
// The jetty and the drone on it, as film.js draws them, in metres from the end of the jetty.
const dock = (p, name, box) => {
  const n = v => r(v, 3), bar = (a, b, c, d, w) => `<path d="M${n(a)} ${n(b)}L${n(c)} ${n(d)}" stroke-width="${n(2 * w)}"/>`, S = Math.max(1.45, 62 / p.S), two = f => f(1) + f(-1);
  const posts = [0, 1, 2, 3, 4].map(k => { const top = DECK + (k % 2 ? .2 - .05 * Math.sin(k * 2.7) : -.02); return `M${n(-.27 - 1.5 * k)} 0h.14v${n(top)}h-.14z`; }).join("");
  const body = bar(-.05, .083, .05, .083, .03) + two(s => bar(s * .05, .088, s * .172, .102, .0095) + bar(s * .172, .1, s * .172, .128, .015) + bar(s * .04, .07, s * .078, -.068, .0075) + bar(s * .042, -.068, s * .108, -.068, .0075) + bar(s * .06, .139, s * .284, .139, .005)) + bar(0, .07, 0, .02, .008) + bar(0, 0, 0, .001, .02);
  return `<svg class="print dock ${name}" viewBox="${box}" aria-hidden="true"><g transform="translate(${r((p.jetty - p.left) / p.unit, 1)} ${r((p.axis - p.base) / p.unit, 1)}) scale(${r(p.S / p.unit, 2)} ${r(-p.S / p.unit, 2)})"><path d="M-9 .21H0v.09H-9z${posts}"/><g stroke="#050609" transform="translate(${HOME}) scale(${r(S, 2)})">${body}</g></g></svg>`;
};
const print = [
  turned("wide", "-28 -330 1669 1130", arcs(wide, "wide", 170)), turned("tall", "-58 -624 1214 1720", arcs(tall, "tall", 150)),
  land(1440, 900, "wide"), land(844, 390, "low"), land(390, 844, "tall"), dock(wide, "wide", "-28 -330 1669 1130"), dock(tall, "tall", "-58 -624 1214 1720"),
  letters("wide", "-28 -330 1669 1130", path("Alex Kaminetzky", (x, y) => up(wide.bend(x, y)))),
  letters("tall", "-58 -624 1214 1720", path("Alex", (x, y) => { const [a, b] = tall.bend(x, y); return [a + over, -b - 332]; }) + path("Kaminetzky", (x, y) => up(tall.bend(x, y)))),
].join("\n");

const A = path("A", (x, y) => [32 + (x + y * .24 - 78) * .172, 53 - y * .162], 1);
const icon = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><path fill='#0c2d52' d='M0 0h64v64H0z'/><path fill='#c97a48' d='M0 58h64v6H0z'/><path d='${A}' fill='none' stroke='#ffe9c6' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/></svg>`).replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/%2C/g, ",")}">`;

const file = new URL("../../../public/home/long-exposure/index.html", import.meta.url), put = (html, mark, text) => html.replace(new RegExp(`<!-- ${mark} -->[\\s\\S]*<!-- /${mark} -->`), () => `<!-- ${mark} -->\n${text}\n<!-- /${mark} -->`);
fs.writeFileSync(file, put(put(fs.readFileSync(file, "utf8"), "print", print), "icon", icon));
console.log("print", print.length, "characters, icon", icon.length);
