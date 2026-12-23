// The things that get lost: a king, an egg, a face, a person, a jumbo jet.
// Plain path strings, so the page (SVG) and the saved poster (canvas) draw the same shapes.
(function () {
  "use strict";
  const RED = "#e91812", K = "#000", W = "#fff";
  const disc = (x, y, r, s = r) => `M${x - r} ${y}a${r} ${s} 0 1 0 ${2 * r} 0a${r} ${s} 0 1 0 ${-2 * r} 0z`;

  // One unit is one degree of sight. The origin is the centre of the hole.
  // Head and crown stay inside 1.35 sideways and 2.1 up and down, so all of it goes at once.
  const ermine = [];
  for (const [x, y] of [[-1.75, 3.05], [-.62, 3.3], [.62, 3.3], [1.75, 3.05]]) ermine.push(`M${x} ${y - .2}l.13 .34l-.13 .16l-.13-.16z`);
  for (let y = 4.45; y < 20; y += 1.05) ermine.push(`M0 ${y - .2}l.13 .34l-.13 .16l-.13-.16z`);
  const king = [
    // sceptre, outside the hole on purpose: it stays
    [K, "M4.05 -.7h.26V20h-.26z"], [RED, disc(4.18, -1.25, .62)], [K, "M3.72 -.62h.92v.24h-.92z"],
    // robe
    [RED, "M-2.3 2.75C-3.7 3.05-4.1 4.2-4.35 6L-6.2 20H6.2L4.35 6C4.1 4.2 3.7 3.05 2.3 2.75z"],
    [K, "M-2.62 5.1l.16 .02L-3.5 20h-.2zM2.62 5.1l-.16 .02L3.5 20h.2z"],
    [W, "M-.72 3.4H.72V20H-.72z"],
    // sleeve, cuff and glove on the sceptre
    [RED, "M2.7 3C4 3.4 5.15 4.7 5.25 6.4L5.3 6.7L3.6 6.9C3.4 5.8 3.2 5 2.9 4.5z"], [K, disc(4.2, 4.95, .52)], [W, "M3.44 5.6L5.02 5.26L5.2 6.02L3.6 6.38z"],
    // collar
    [W, "M-1.05 2.2C-2.4 2.3-3 2.85-2.85 3.35C-2.6 4.1-1.2 4.2 0 4.2S2.6 4.1 2.85 3.35C3 2.85 2.4 2.3 1.05 2.2z"],
    [K, ermine.join("")],
    // head
    [RED, disc(0, .87, 1.17), "head"],
    // crown
    [K, "M-1.02 .02L-1.32-1.55L-.62-.88L0-1.78L.62-.88L1.32-1.55L1.02 .02C.6-.12-.6-.12-1.02 .02z"],
    [K, disc(0, -1.88, .17) + disc(-1.3, -1.62, .14) + disc(1.3, -1.62, .14)],
    [W, disc(0, -.5, .15) + disc(-.56, -.42, .1) + disc(.56, -.42, .1)],
    // face
    [K, disc(-.4, .62, .1) + disc(.4, .62, .1)],
    [K, "M-.66 .36L-.2 .42V.5L-.66 .44zM.66 .36L.2 .42V.5L.66 .44z"],
    [W, "M0 1.02C-.2 .86-.45 .95-.58 1.14C-.7 1.3-.86 1.26-.94 1.12C-.92 1.52-.55 1.64-.28 1.5C-.12 1.42-.04 1.32 0 1.26C.04 1.32 .12 1.42 .28 1.5C.55 1.64 .92 1.52 .94 1.12C.86 1.26 .7 1.3 .58 1.14C.45 .95 .2 .86 0 1.02z"],
    [K, "M-.2 1.6h.4v.08h-.4z"],
  ];

  // Boeing 747-400 from its left side, gear up. Written as "metres from the nose, metres above the ground when parked",
  // from the published dimensions: 70.66 long, tail 19.41 high, body 6.5 (7.9 at the hump), engines 11.8 and 21.2 out
  // from the middle, the mean chord's quarter point 31.7 behind the nose. Then centred, y down.
  const air = (d) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a, b) => `${(a - 35.33).toFixed(2)} ${(9 - b).toFixed(2)}`);
  const panes = [];
  const pane = (a, b, w, h) => panes.push(`M${a},${b}L${(a + w).toFixed(2)},${b}L${(a + w).toFixed(2)},${(b - h).toFixed(2)}L${a},${(b - h).toFixed(2)}Z`);
  for (let a = 7.6; a < 58; a += 1.02) if (![9.2, 18.4, 29.6, 41.2, 54.6].some((q) => Math.abs(a + 0.2 - q) < 0.75)) pane(a, 6.55, 0.42, 0.5);
  for (let a = 9.4; a < 23.6; a += 1.02) if (Math.abs(a + 0.2 - 17.6) > 0.75) pane(a, 9.0, 0.42, 0.46);
  const nacelle = (a, b) => air([[0, 1.4], ["C", 1.4, 1.66, 4, 1.56, 5.7, 1.06], ["L", 5.9, .72], ["L", 8.1, .24], ["L", 8.1, -.16], ["L", 5.9, -.7], ["L", 5.7, -1.02], ["C", 4, -1.5, 1.4, -1.6, 0, -1.36], ["C", -.24, -.5, -.24, .5, 0, 1.4]]
    .map((q, i) => (i ? q[0] : "M") + (i ? q.slice(1) : q).reduce((t, v, j) => t + (j % 2 ? "," + (v + b).toFixed(2) : " " + (v + a).toFixed(2)), "")).join("") + "Z");
  const KEY = 0.42; // white line around whatever lies in front of the body
  const jumbo = [
    [RED, air("M53.2,8.4C55.2,8.7 56.4,9.4 57.4,10.4L65.9,18.9C66.3,19.25 66.6,19.41 67.1,19.41L70.2,19.41C70.6,19.41 70.7,19.2 70.6,18.9L66.7,8.0Z")],
    [K, air("M0.05,4.95C0.15,5.7 1.5,6.75 3.7,7.75C4.9,8.35 5.6,9.0 6.9,9.4C8.4,9.85 10.2,9.98 12.6,9.98L22.4,9.98C26,9.98 27.6,8.75 31.5,8.62L57.5,8.6C62,8.55 66,8.45 68.1,8.1C68.75,7.95 68.75,7.35 68.1,7.15C62,5.75 56.4,3.3 47.6,2.45C44.5,2.15 41,1.95 37.5,1.75L20.5,1.75C17,2.0 14.5,2.05 11.8,2.1C6.4,2.2 2.2,3.0 0.7,4.0C0.2,4.35 0,4.6 0.05,4.95Z")],
    [W, air("M4.75,8.0L5.75,8.72L7.35,8.98L7.35,8.42L5.6,8.05Z")], [K, air("M5.65,7.9L5.85,7.9L5.95,9.0L5.75,9.0ZM6.5,8.1L6.7,8.1L6.75,9.1L6.55,9.1Z")],
    [W, air(panes.join(""))],
    [K, air("M58.4,7.55L66.9,9.5L69.9,9.7L69.9,9.5L66.5,7.9C63.6,7.3 61,7.2 58.4,7.55Z"), 0, KEY],
    [K, air("M46.2,7.6L49.9,9.55L50.7,9.55L49.2,7.3Z"), 0, KEY],
    [K, air("M19.6,3.1C22,3.75 24.5,4.1 27.5,4.55L45.6,7.45C47,7.65 48.4,7.7 49.4,7.6L49.4,7.35L39.4,4.35C38.2,3.4 35.5,2.7 31.5,2.5C26.5,2.3 22,2.5 19.6,3.1Z"), 0, KEY],
    [K, air("M25.6,3.8L31.2,4.9L32.4,3.9L29.4,3.0ZM34.6,5.1L40.2,6.3L41.4,5.4L38.4,4.4Z")],
    [K, nacelle(23.6, 2.5), 0, KEY], [K, nacelle(32.5, 3.75), 0, KEY],
  ];
  const reach = [[0, 5], [6.9, 9.4], [12.6, 9.98], [24, 1], [66.8, 19.41], [70.6, 19.41], [68.6, 7.6]].map(([a, b]) => [a - 35.33, 9 - b]);

  // Metres, centred. w and h are what the silhouette covers.
  const things = [
    { name: "An egg", where: "at arm\u2019s length", d: .65, w: .045, h: .058,
      parts: [[K, "M0-.029C.0125-.029 .0225-.0075 .0225 .0065C.0225 .0195 .0125 .029 0 .029S-.0225 .0195-.0225 .0065C-.0225-.0075-.0125-.029 0-.029z"],
        [W, "M0-.0268C.0112-.0268 .0204-.0068 .0204 .0065C.0204 .0183 .0112 .0268 0 .0268S-.0204 .0183-.0204 .0065C-.0204-.0068-.0112-.0268 0-.0268z"], [RED, disc(0, .0068, .0122)]] },
    { name: "A face", where: "across the room", d: 3, w: .17, h: .24,
      parts: [
        [RED, "M0-.11C.052-.11 .076-.085 .075-.035L.074-.012C.086-.016 .088 .012 .081 .028C.078 .036 .073 .035 .07 .031C.065 .072 .045 .12 0 .12S-.065 .072-.07 .031C-.073 .035-.078 .036-.081 .028C-.088 .012-.086-.016-.074-.012L-.075-.035C-.076-.085-.052-.11 0-.11z"],
        [K, "M-.0765-.012C-.082-.07-.066-.1-.034-.112C.002-.127 .046-.118 .066-.09C.08-.07 .08-.04 .0765-.012L.07-.012C.068-.034 .062-.05 .052-.06C.018-.05-.018-.054-.036-.068C-.054-.058-.068-.04-.07-.012z"],
        [K, disc(-.031, .002, .0075) + disc(.031, .002, .0075) + "M-.046-.02L-.017-.023V-.017L-.046-.014zM.046-.02L.017-.023V-.017L.046-.014z"],
        [K, "M-.003 .004H.003V.038H.013V.044H-.003zM-.028 .07H.028V.077H-.028z"],
      ] },
    { name: "A person", where: "across a wide street", d: 20, w: .62, h: 1.75,
      parts: [[K, disc(.02, -.755, .12) + "M-.1-.6C.02-.63 .14-.62 .19-.53L.33-.14C.36-.05 .25-.01 .21-.09L.13-.3L.12-.02L.3 .78C.33 .88 .18 .91 .15 .82L-.01 .22L-.12 .5L-.3 .83C-.35 .91-.48 .84-.43 .75L-.27 .43L-.14-.02L-.12-.35L-.22-.2L-.3 .02C-.34 .1-.45 .06-.42-.03L-.33-.27C-.3-.35-.2-.52-.1-.6z"], [RED, disc(.33, .13, .17)], [K, "M.25-.07h.12v.05h-.12z"]] },
  ];

  // The average hole, in degrees about its centre, for people who have not drawn theirs.
  function average(E) {
    const s = [];
    for (let i = 0; i < 96; i++) { const a = i / 48 * Math.PI; s.push([E.WIDE / 2 * Math.cos(a), E.HIGH / 2 * Math.sin(a)]); }
    return s;
  }
  // The jet, at the shortest distance where all of it goes into this hole.
  function jumboFor(shape, us) {
    const inside = (x, y) => { let c = false; for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) { const [a, b] = shape[i], [p, q] = shape[j]; if (b > y !== q > y && x < ((p - a) * (y - b)) / (q - b) + a) c = !c; } return c; };
    const steps = us ? [[804.7, "half a mile away"], [1207, "three quarters of a mile away"], [1609.3, "a mile away"]] : [[800, "800 metres away"], [1200, "1200 metres away"], [1600, "1600 metres away"]];
    const [d, where] = steps.find(([q]) => reach.every(([x, y]) => inside(x / q * 180 / Math.PI * 1.03, y / q * 180 / Math.PI * 1.03))) || steps[2];
    return { name: "A jumbo jet", where, d, parts: jumbo };
  }
  // Smooth closed path through many points.
  function closed(p) {
    const n = p.length, f = (v) => +v.toFixed(3), mid = (i) => [(p[i][0] + p[(i + 1) % n][0]) / 2, (p[i][1] + p[(i + 1) % n][1]) / 2];
    const s = mid(n - 1);
    let d = `M${f(s[0])} ${f(s[1])}`;
    for (let i = 0; i < n; i++) { const m = mid(i); d += `Q${f(p[i][0])} ${f(p[i][1])} ${f(m[0])} ${f(m[1])}`; }
    return d + "z";
  }
  const svg = (parts) => parts.map(([c, d, , key]) => `<path fill="${c}"${key ? ` stroke="#fff" stroke-width="${key * 2}" paint-order="stroke"` : ""} d="${d}"/>`).join("");

  // The poster to keep, 1200 by 1600: your own hole, as large as the paper allows, with the jet in it.
  function poster(E, { shape, own, holes, jet }) {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 1600;
    const g = c.getContext("2d"), face = `Archivo, "Helvetica Neue", Helvetica, Arial, sans-serif`, L = 72, Rr = 1128;
    const type = (size, weight, tight) => { g.font = `${weight} ${size}px ${face}`; if ("letterSpacing" in g) g.letterSpacing = (-tight * size).toFixed(1) + "px"; if ("wordSpacing" in g) g.wordSpacing = (weight > 700 ? 0.07 * size : 0).toFixed(1) + "px"; };
    const outline = (s, x, y, u) => { g.save(); g.translate(x, y); g.scale(u, u); g.fillStyle = W; g.fill(new Path2D(closed(s))); g.restore(); };
    g.textBaseline = "alphabetic"; g.fillStyle = RED; g.fillRect(0, 0, 1200, 1600);
    // where the holes are: a cross, and what lies left and right of it, at true angles
    const pair = own ? [-1, 1].filter((k) => holes[k]).map((k) => ({ k, h: holes[k] })) : [{ k: 1, h: { shape, below: E.BELOW, wide: E.WIDE, high: E.HIGH } }];
    const q = 13.5, mid = pair.length > 1 ? L + 20 * q : pair[0].k > 0 ? L + 13 : L + 20 * q, eye = 142;
    g.fillStyle = K; g.fillRect(mid - 13, eye - 3.5, 26, 7); g.fillRect(mid - 3.5, eye - 13, 7, 26);
    for (const { k, h } of pair) outline(h.shape, mid + k * E.SIDE * q, eye + h.below * q, q);
    // the words beside them
    const said = pair.map(({ k, h }) => [own ? `My ${k > 0 ? "right" : "left"} eye\u2019s hole` : "The hole in an average eye", `${h.wide.toFixed(1)}\u00b0 wide, ${h.high.toFixed(1)}\u00b0 high`]);
    type(32, 700, 0.018); g.textAlign = "right"; let y = eye - 24 - (said.length > 1 ? 40 : 0);
    for (const [a, b] of said) { g.fillStyle = K; g.fillText(a, Rr, y); g.fillStyle = W; g.fillText(b, Rr, y + 38); y += 92; }
    // the headline
    type(200, 800, 0.052); const line = ["Room for a", "jumbo jet."], wide = Math.max(...line.map((t) => g.measureText(t).width)), size = 200 * (Rr - L) / wide;
    type(size, 800, 0.052); g.textAlign = "left"; g.fillStyle = W; const base = 1470;
    g.fillText(line[1], L - size * 0.03, base); g.fillText(line[0], L - size * 0.05, base - size * 0.84);
    // the hole
    const x0 = Math.min(...shape.map((p) => p[0])), x1 = Math.max(...shape.map((p) => p[0])), y0 = Math.min(...shape.map((p) => p[1])), y1 = Math.max(...shape.map((p) => p[1]));
    const top = 268, foot = base - size * 1.62 - 56, u = Math.min((foot - top) / (y1 - y0), (Rr - L) / (x1 - x0)), px = Rr - x1 * u, py = top + ((foot - top) - (y1 - y0) * u) / 2 - y0 * u;
    outline(shape, px, py, u);
    g.save(); g.translate(px, py); const k = u * 180 / Math.PI / jet.d; g.scale(k, k);
    for (const [col, d, , key] of jet.parts) { const p = new Path2D(d); if (key) { g.strokeStyle = W; g.lineWidth = key * 2; g.stroke(p); } g.fillStyle = col; g.fill(p); }
    g.restore();
    type(32, 700, 0.018); g.fillStyle = K; g.fillText(jet.name, L, foot - 40); g.fillStyle = W; const words = jet.where.split(" "), one = g.measureText(jet.where).width < px + x0 * u - L - 20, half = Math.ceil(words.length / 2);
    if (one) g.fillText(jet.where, L, foot - 2); else { g.fillText(words.slice(0, half).join(" "), L, foot - 2); g.fillText(words.slice(half).join(" "), L, foot + 36); }
    g.fillStyle = K; g.fillText("lab.alekami.com/the-hole", L, 1552); g.textAlign = "right"; g.fillStyle = W; g.fillText("Find yours.", Rr, 1552);
    return c;
  }
  window.Draw = { jumbo: jumboFor, king, things, average, closed, svg, poster, RED };
})();
