// The pipeline of the picture. G is the thin layer over WebGL2 in gpu.js (or its stand in for looking at shaders offline).
import * as S from "./shaders.js";
import { skyTable, lightOf } from "./sky.js";

const RAD = Math.PI / 180, SIZE = 512, LEVELS = 5, NEAR = 768, RATIO = 2.6, NOISE = 80;
const half = l => NEAR * RATIO ** l, texel = l => 2 * half(l) / SIZE;
const JIT = [[-.25, -.25], [.25, .25], [.25, -.25], [-.25, .25], [0, -.375], [.375, 0], [-.375, 0], [0, .375]];

// Everything that can be tuned by eye, in one place.
export const LOOK = {
  sunAz: 270, sunEl: 3, keyEl: 3.4,              // where the Sun stands, and where its light on the clouds comes from (a little higher)
  sun: [[1, .29, .05], [.56, .145, .052], [.14, .04, .05]], // sunlight on the cloud: straight, scattered a few times, scattered often
  shade: ["#1a2258", "#3a4586", "#5a518f"],        // what is left in the shadow: valleys, tops, slopes that see the glow
  milk: "#a98ba6",                                // what one sees inside of it
  rock: ["#2a2858", "#a8604f", "#45467f", "#f3a583"], // mountains: rock in the shade and in the light, snow in the shade and in the light
  // where they stand: degrees from north and km from the first place, height over the cloud and half the width in metres, haze, shape
  peaks: [[227, 44, 3100, 6600, .14, 7], [233.2, 62, 2800, 6200, .24, 2], [251.5, 70, 3000, 7600, .30, 8], [256.6, 58, 1950, 5200, .24, 5], [276.5, 66, 2850, 7400, .26, 11], [212, 60, 3300, 8000, .28, 3]],
  open: [-46, 18], glow: [1, .52, .2],
  wind: 205, form: [1.15, 1.35, .95, 1.7],                  // the cloud: waves lie across the wind; size of hills, of puffs, of fine puffs, of tall ones
  puff: [42, 36, 8],                             // how far puffs stand out, fine puffs, depth of the soft edge
  body: [.45, .13, 1.2],                    // even part of the phase function, extinction per metre, sky light, detail with distance
  dusk: [650, 1900, .32],                         // near us the sunlight is gone already: from here, to there, what is left
  keen: .04, farK: [.55, .75, .9],                           // how much of the three kinds of sunlight the far surface sends back
  air: [30000, 9000, 60],                         // clear air, mist just over the cloud and its height
  lamp: [.34, .22, .08], reach: 60,                // the lamps' light in the cloud: its colour, how far it carries (metres)
  pool: [.34, .10, .12],                        // and the glow of the whole name on the cloud below it, where the Sun does not shine
  top: 210, expose: 1, grain: 1.6, disc: .0058,
  foot: [1.0, .80, 2.9],                          // the colour of the dusk behind the words at the foot of the picture, for a brightness of one
};

export function createView(G, look = LOOK) {
  const T = {}, lev = Array.from({ length: LEVELS }, () => ({ org: null }));
  const V = { w: 0, h: 0, frame: 0, reset: true };
  const dir = (az, el) => [Math.sin(az * RAD) * Math.cos(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD)];
  let sun, key, kh, tanK, wind, shade, milk;
  const relight = () => {
    sun = dir(look.sunAz, look.sunEl); key = dir(look.sunAz, look.keyEl); const k = Math.hypot(key[0], key[1]); kh = [key[0] / k, key[1] / k]; tanK = key[2] / k;
    wind = [Math.sin(look.wind * RAD), Math.cos(look.wind * RAD)];
    shade = look.shade.map(lightOf); milk = lightOf(look.milk);
  };
  for (const [n, f] of [["noise", S.NOISE], ["deck", S.DECK], ["shade0", S.SHADE0], ["shade", S.SHADE], ["cloud", S.CLOUD], ["resolve", S.RESOLVE], ["picture", S.PICTURE], ["film", S.FILM], ["copy", S.COPY], ["peak", S.PEAK], ["ridge", S.RIDGE]]) G.program(n, f, S.FULL);
  G.program("lamp", S.LAMP, S.LAMP_V); G.program("glow", S.GLOW, S.GLOW_V);

  function setup() {
    relight();
    const t = skyTable(); T.sky = G.tex({ w: t.w, h: t.h, format: "rgba16f", data: t.data });
    T.noise = G.tex({ w: NOISE, h: NOISE, d: NOISE, format: "rgba8", wrap: "repeat", levels: 6 });
    for (let z = 0; z < NOISE; z++) G.pass("noise", { to: T.noise, layer: z, u: { uZ: (z + .5) / NOISE, uN: NOISE } });
    G.mips(T.noise);
    T.peaks = G.tex({ w: 512, h: 192, layers: 6, format: "rgba16f", levels: 5 }); const hill = G.tex({ w: 256, h: 256, format: "rgba16f" });
    look.peaks.forEach(([az, , high, wide, , shape], i) => {
      const a = (look.sunAz - az) * RAD, c = look.rock.map(lightOf);
      G.pass("peak", { to: hill, u: { uSeed: shape } });
      G.pass("ridge", { to: T.peaks, layer: i, u: { uH: hill, uTo: [Math.sin(a), Math.cos(a), Math.tan(look.sunEl * 1.6 * RAD)], uRes: [512, 192], uWide: wide / high * .5, uRock0: c[0], uRock1: c[1], uSnow0: c[2], uSnow1: c[3] } });
    });
    G.mips(T.peaks);
    T.glow = G.tex({ w: 256, h: 64, format: "rgba16f" });
    T.a = G.tex({ w: SIZE, h: SIZE, format: "rgba16f" }); T.b = G.tex({ w: SIZE, h: SIZE, format: "rgba16f" });
    T.map = G.tex({ w: SIZE, h: SIZE, layers: LEVELS, format: "rgba16f" });
  }

  // One level of the map, always on the same grid of the world, so that nothing changes where the old and the new one overlap.
  // It is made in four parts, so that no frame has to wait for all of it.
  function* bake(l, cx, cy) {
    const tx = texel(l), org = [cx, cy].map(c => Math.round((c - half(l)) / (tx * 8)) * tx * 8), wide = lev[l + 1];
    G.pass("deck", { to: T.a, u: { uOrg: org, uTexel: tx, uWind: wind, uForm: look.form } });
    let a = T.a, b = T.b; yield;
    if (wide) {
      const tw = texel(l + 1), k = tx / tw, far = 3 * tw;
      G.pass("shade0", { to: b, u: { uMap: a, uWider: T.map, uTo: [k, ((org[0] - wide.org[0]) / tw - .5 * k + .5) / SIZE, ((org[1] - wide.org[1]) / tw - .5 * k + .5) / SIZE, l + 1], uFar: kh.map(v => v * far / (tw * SIZE)), uFall: far * tanK, uSize: SIZE } });
      [a, b] = [b, a];
    }
    for (let k = 0; k < 8; k++) {
      G.pass("shade", { to: k === 7 ? T.map : b, layer: k === 7 ? l : 0, u: { uMap: a, uStep: kh.map(v => v * 2 ** k / SIZE), uFall: tx * 2 ** k * tanK, uSize: SIZE } });
      [a, b] = [b, a]; if (k === 1 || k === 4) yield;
    }
    lev[l].org = org;
  }
  // Keeps the map round the aircraft, and more of it ahead. At most one level at a time.
  let job = null; const whole = g => { while (!g.next().done); };
  function follow(s, all) {
    if (job && !all) { if (job.next().done) job = null; return; }
    job = null;
    for (let l = LEVELS - 1; l >= 0; l--) {
      const cx = s.x + s.fw[0] * half(l) * .5, cy = s.y + s.fw[1] * half(l) * .5, o = lev[l].org;
      if (!o || all || Math.hypot(o[0] + half(l) - cx, o[1] + half(l) - cy) > half(l) * .12) { const g = bake(l, cx, cy); if (all || !o) whole(g); else { job = g; job.next(); return; } }
    }
  }

  // w, h: canvas pixels. scale: pixels of the cloud buffer for one of the canvas.
  function resize(w, h, scale) {
    // the picture so far is taken along, a little stretched when the window has changed its shape: it heals in a few frames
    const old = T.hist; for (const k of ["low", "lowD", "h0", "h1", "light"]) if (T[k] && T[k] !== old) G.drop(T[k]);
    scale = Math.min(1, scale); Object.assign(V, { w, h, cw: Math.round(w * scale), ch: Math.round(h * scale), reset: !old });
    V.lw = Math.ceil(V.cw / 2); V.lh = Math.ceil(V.ch / 2);
    const mk = (a, b, filter) => G.tex({ w: a, h: b, format: "rgba16f", filter });
    T.low = mk(V.lw, V.lh, "nearest"); T.lowD = mk(V.lw, V.lh, "nearest");
    T.h0 = mk(V.cw, V.ch); T.h1 = mk(V.cw, V.ch);
    T.light = mk(w, h, "nearest"); T.hist = null;
    if (old) { G.pass("copy", { to: V.frame & 1 ? T.h0 : T.h1, u: { uIn: old, uRes: [V.cw, V.ch] } }); G.drop(old); }
  }

  const cam = new Float32Array(9), camP = new Float32Array(9), proj = new Float32Array(4), projP = new Float32Array(4), last = [0, 0, 0];
  const mod = (v, m) => v - m * Math.floor(v / m);
  // s: { x, y, z, right, up, fw, focal, ax, ay (where straight ahead is, in canvas pixels from the lower left), steps, keep, cut }
  function clouds(s) {
    follow(s);
    camP.set(cam); projP.set(proj);
    cam.set([...s.right, ...s.up, ...s.fw]);
    proj.set([V.w / s.focal, V.h / s.focal, -s.ax / s.focal, -s.ay / s.focal]);
    const jit = JIT[V.frame % 8], i = V.frame & 1, move = [s.x - last[0], s.y - last[1], s.z - last[2]]; V.frame++;
    if (V.reset) { camP.set(cam); projP.set(proj); move.fill(0); }
    last[0] = s.x; last[1] = s.y; last[2] = s.z;
    const levels = []; for (let l = 0; l < LEVELS; l++) { const t = texel(l), o = lev[l].org; levels.push(((s.x - o[0]) / t + .5) / SIZE, ((s.y - o[1]) / t + .5) / SIZE, 1 / (t * SIZE), 0); }
    const pitch = V.w / V.cw / s.focal; // angle of one pixel of the cloud buffer
    V.levels = levels; V.no = [mod(s.x, 84560) / 560, mod(s.y, 84560) / 560, 0, 0]; V.tune = [look.body[0], look.body[1], look.body[2], pitch / (560 / NOISE) * .7];
    const l = s.lamps[0], span = l.span * 1.12, plane = [1 / span, 4 / span, .5, .5 - l.low * 4 / span], reach = look.reach; // the map is centred on the tops of the cloud
    if (l.count) G.pass("glow", { to: T.glow, clear: true, blend: "add", vertices: l.data, attrs: [4, 4], stride: 8, count: l.count, u: { uPlane: plane, uRes: [256, 64], uReach: reach } });
    G.pass("cloud", { to: [T.low, T.lowD], u: { uGlow: T.glow, uPlane: plane, uBoard: l.axes, uFrom: l.from, uLamp: look.lamp.map(v => v * l.ember), uReach: reach, uPool: [...look.pool.map(v => v * (l.high || 0)), l.span * .5], uCam: cam, uProj: proj, uSky: T.sky, uSun: sun, uMap: T.map, uN: T.noise, uLev: levels, uNo: V.no, uZc: s.z, uTop: look.top, uPuff: look.puff, uRes: [V.lw, V.lh], uJit: jit, uFrame: V.frame % 64, uSteps: s.steps, uKey: key, uSun1: look.sun[0], uSun2: look.sun[1], uSun3: look.sun[2], uAmb0: shade[0], uAmb1: shade[1], uAmb2: shade[2], uMilk: milk, uOpen: look.open, uDusk: look.dusk, uFarK: look.farK, uFine: V.w / V.cw * 2 / s.focal, uKeen: look.keen, uTune: V.tune, uAir: [...look.air, 0] } });
    G.pass("resolve", { to: i ? T.h1 : T.h0, u: { uCam: cam, uProj: proj, uCur: T.low, uCurD: T.lowD, uHist: i ? T.h0 : T.h1, uLow: [V.lw, V.lh], uFull: [V.cw, V.ch], uJit: jit, uMove: move, uCamP: camP, uProjP: projP, uReset: V.reset ? 1 : 0, uKeep: s.keep || 1 } });
    V.reset = false; T.hist = i ? T.h1 : T.h0;
  }
  // The mountains stand still in the world, but so far away that the way we have flown only counts for a while: in the first minutes
  // they move a little, then they keep their place in the picture for good. (We would fly through the middle one after 17 minutes.)
  const pk = look.peaks.map(([az, km, high, wide, haze], i) => ({ x: Math.sin(az * RAD) * km * 1e3, y: Math.cos(az * RAD) * km * 1e3, high, wide, haze, i }));
  function mountains(s) {
    const out = [];
    const from = s.home || [0, 0], X = s.x - from[0], Y = s.y - from[1], k = 5000 / (5000 + Math.hypot(X, Y));
    for (const m of pk) { m.dx = m.x - X * k; m.dy = m.y - Y * k; m.d = Math.hypot(m.dx, m.dy); }
    for (const m of [...pk].sort((a, b) => b.d - a.d)) out.push(m.dx / m.d, m.dy / m.d, m.d / m.wide, m.d / m.high, (s.z + m.d * m.d / 14646000) / m.high, m.i, m.haze, 0);
    return out;
  }
  function picture(s, to) {
    G.pass("picture", { to: T.light, u: { uCam: cam, uProj: proj, uSky: T.sky, uSun: sun, uCloud: T.hist, uPeaks: T.peaks, uPk: mountains(s), uRes: [V.w, V.h], uPix: 1 / s.focal, uSunC: look.glow, uDisc: look.disc } });
    for (const l of s.lamps || []) if (l.count) G.pass("lamp", { to: T.light, blend: "add", vertices: l.data, attrs: [4, 4], stride: 8, count: l.count, u: { uCam: cam, uProj: proj, uBoard: l.axes, uFrom: l.from, uRes: [V.w, V.h], uSize: l.size, uLow: l.low || 0, uMap: T.map, uN: T.noise, uLev: V.levels, uNo: V.no, uZc: s.z, uTop: look.top, uPuff: look.puff, uTune: V.tune } });
    G.pass("film", { to, u: { uIn: T.light, uRes: [V.w, V.h], uFrame: V.frame % 61, uGrade: [look.expose, look.grain], uFoot: look.foot, uFootY: s.foot || [-1, -2] } });
  }
  return { T, V, LEVELS, setup, bake, follow, resize, clouds, picture, relight, get sun() { return sun; } };
}
