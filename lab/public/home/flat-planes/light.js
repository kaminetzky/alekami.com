// One day in a little under five minutes: a long evening with the sun on the left, a short dusk, a morning from the right. The sun goes from right to left behind the land, as it does when you look north in the south of the world. Seven inks at a time, nothing in between but time.
(() => {
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), deg = Math.PI / 180;
// land: from the side that turns away from the sun to the side that faces it. level: 1 is flat ground.
const LEVEL = [-1, 0, .4, .72, 1, 1.35, 2.2];
const ink = o => { const out = {}; for (const k in o) out[k] = Array.isArray(o[k]) ? o[k].map(rgb) : rgb(o[k]); return out; };
const DAY = {
  noon:   ink({ sky: ["#6FB0C6", "#BFDDD6", "#F6EBCB"], land: ["#B4563F", "#C4603F", "#DB7445", "#EC8B50", "#F5A561", "#FBBA78", "#FFD197"], top: "#FFE0A8", cliff: "#FF9A4E", back: "#A83E49", shade: "#5A3B7C", shadeTop: "#5A3B7C", mist: "#F3C7A3", plane: "#FFFFFF", under: "#C7B4D2" }),
  gold:   ink({ sky: ["#8DB3C4", "#F7C9A0", "#FFE3B5"], land: ["#8F2C4C", "#AF3F47", "#CF5440", "#E97844", "#F79A55", "#FFB469", "#FFCB8C"], top: "#FFD79A", cliff: "#FF8440", back: "#8F2C4C", shade: "#3B2A6E", shadeTop: "#4B3780", mist: "#F2B08E", plane: "#FFFBF0", under: "#CDB4D6" }),
  red:    ink({ sky: ["#6F8FB4", "#F0A08C", "#FFCB8E"], land: ["#742650", "#8E2F4E", "#B14449", "#D6604B", "#EA7D55", "#FF9760", "#FFB57A"], top: "#FFC489", cliff: "#FF6E3C", back: "#591C49", shade: "#3A2A70", shadeTop: "#8A5E93", mist: "#E3927F", plane: "#FFEBD8", under: "#B79AC8" }),
  dusk:   ink({ sky: ["#4F5F98", "#B7799C", "#F2A98F"], land: ["#5A2C5E", "#643363", "#743C69", "#83466F", "#8F4F74", "#985778", "#A2607D"], top: "#EDAE96", cliff: "#7A3A68", back: "#43204F", shade: "#8F4F74", shadeTop: "#EDAE96", mist: "#A3678A", plane: "#F6DCD8", under: "#8C74AC" }),
  dawn:   ink({ sky: ["#7DA0C4", "#F2B5B0", "#FFDDB0"], land: ["#7C2F5C", "#97395A", "#BC4F55", "#DB6B55", "#EE8A62", "#FFA473", "#FFC08E"], top: "#FFCFA0", cliff: "#FF7E4E", back: "#692651", shade: "#3F2F78", shadeTop: "#7E5E9A", mist: "#EBA395", plane: "#FFF0E4", under: "#A68CC2" }),
};
// time in seconds, height of the sun in degrees, where it stands (degrees from the left edge towards the back), inks
const HOURS = [[0, 7.5, 43, "gold"], [45, 4.6, 41, "gold"], [84, 1.5, 38, "red"], [104, .4, 36, "dusk"], [128, .4, 144, "dusk"], [146, 1.5, 143, "dawn"], [176, 5.5, 140, "gold"], [212, 15, 118, "noon"], [246, 15, 64, "noon"], [284, 7.5, 43, "gold"]];
const EVEN = { dusk: 1 };                                   // without a sun there is no shadow
const blend = (a, b, t) => { const out = {}; for (const k in a) out[k] = Array.isArray(a[k][0]) ? a[k].map((c, i) => mix(c, b[k][i], t)) : mix(a[k], b[k], t); return out; };
function light(time) {
  const t = time % HOURS.at(-1)[0]; let i = 1; while (HOURS[i][0] < t) i++;
  const [t0, h0, a0, p0] = HOURS[i - 1], [t1, h1, a1, p1] = HOURS[i], f = (t - t0) / (t1 - t0), high = (h0 + (h1 - h0) * f) * deg, turn = (a0 + (a1 - a0) * f) * deg;
  const inks = p0 === p1 ? { ...DAY[p0] } : blend(DAY[p0], DAY[p1], f);
  inks.even = (EVEN[p0] || 0) * (1 - f) + (EVEN[p1] || 0) * f;
  inks.sun = [-Math.cos(turn) * Math.cos(high), Math.sin(turn) * Math.cos(high), Math.sin(high)];
  inks.night = Math.max(0, Math.min(1, (3 - high / deg) / 1.2));   // position lights are on from sunset to sunrise
  return inks;
}
const TRIM = rgb("#E2382C");
// The two inks of a side: in the sun, and in the shadow. kind: name, link, mesa, hill, far, plain, plane, trim. top: 1 for a level top, 0 for a side. The words of the links lie on theirs, so no shadow falls there.
function paint(I, kind, n, top) {
  const s = n[0] * I.sun[0] + n[1] * I.sun[1] + n[2] * I.sun[2]; let lit, dark;
  if (kind === "plane" || kind === "trim") { const up = Math.max(0, n[2]); const r = [mix(I.under, I.plane, Math.max(0, Math.min(1, .3 + s * .5 + up * .8))), mix(I.under, I.plane, up * .8)]; return kind === "plane" ? r : r.map(c => c.map((v, i) => v * TRIM[i])); }
  if (kind === "hill" || kind === "plain") {
    const l = Math.max(-1, Math.min(2.2, s / Math.max(.05, I.sun[2]))); let i = 1; while (LEVEL[i] < l) i++;
    lit = mix(I.land[i - 1], I.land[i], (l - LEVEL[i - 1]) / (LEVEL[i] - LEVEL[i - 1])); dark = s <= 0 ? I.land[0] : mix(I.shade, lit, I.even);
  } else {
    // The learning tilts tops into sides and back, so the ink of a side changes with its slope and never jumps.
    lit = I.cliff; dark = s <= 0 ? mix(I.back, I.shade, Math.max(0, Math.abs(n[0]) - .3) * .35) : I.shade;
    if (top) { const high = kind === "mesa" || kind === "far" ? mix(I.top, I.land[5], .6) : I.top; if (s <= 0) lit = dark; lit = mix(lit, high, top); dark = mix(dark, kind === "link" ? high : I.shadeTop, top); }
  }
  return kind === "far" ? [mix(lit, I.mist, .55), mix(I.back, I.mist, .5)] : [lit, dark];
}
globalThis.LIGHT = { light, paint, mix, HOURS, DAY };
})();
