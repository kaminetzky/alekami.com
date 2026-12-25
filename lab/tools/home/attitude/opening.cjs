// The first seconds, computed: the student flies while it gets its lessons. Draws bank (black) and pitch (red) against time. Used by plan.cjs and school.cjs.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { F, D, lcg, exam, OUT } = require("./learn.cjs"), { swings } = require("./student.cjs");
const START = JSON.parse(fs.readFileSync(path.join(__dirname, "student.json"), "utf8"));
function opening({ seed = 1, due, rate, batch = 16, time = 9, bank = 20, s7 = .1, start = START, total = 600 }) {
  const w = Float64Array.from(start), T = F.trainer(w, lcg(seed), batch), s = F.attitude(bank * D, 0), x = new Float64Array(F.NI), h = new Float64Array(F.NH), u = new Float64Array(2), track = [];
  s[7] = s7; let n = 0; const loss = [];
  for (let i = 0; i < time * 60; i++) {
    const t = i / 60, d = Math.min(total, due(t)); while (n < d) loss.push(T.lesson(rate(n++)));
    F.think(w, s, 0, x, h, u); F.step(s, u[0], u[1], 1 / 60); track.push([F.bank(s) / D, F.pitch(s) / D, n, s[3] / D]);
  }
  return { track, w, n, loss };
}
function chart(name, runs) {
  const W = 1100, H = 190, P = [], sx = t => 40 + t / 9 * (W - 60);
  runs.forEach(({ label, r }, k) => {
    const y0 = k * H + H / 2, sy = v => y0 - v * 2.4; let g = "";
    for (const v of [-30, -15, 0, 15, 30]) g += `<path d="M40 ${sy(v)}H${W - 20}" stroke="${v ? "#ddd" : "#888"}"/>`;
    for (let t = 0; t <= 9; t++) g += `<path d="M${sx(t)} ${y0 - 80}V${y0 + 80}" stroke="#ddd"/>`;
    const line = (i, c, f = 1) => `<path fill="none" stroke="${c}" stroke-width="2" d="M${r.track.map((q, j) => sx(j / 60).toFixed(1) + " " + sy(q[i] * f).toFixed(1)).join("L")}"/>`;
    P.push(g + line(0, "#000") + line(1, "#e33"));
    const last = r.track.findLastIndex(q => Math.hypot(q[0], q[1]) > .4) / 60;
    console.log(label, "| lessons at 1 2 3 s:", r.track[59][2], r.track[119][2], r.track[179][2], "| level (0.4 deg) after", last.toFixed(2), "s | bank", swings(r.track, 0).split(" ").slice(0, 7).join(" "), "| pitch", swings(r.track, 1).split(" ").slice(0, 7).join(" "), "| exam", JSON.stringify(exam(r.w, 5, 80)));
  });
  const f = path.join(OUT, name); fs.writeFileSync(f + ".svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H * runs.length}"><rect width="100%" height="100%" fill="#fff"/>${P.join("")}</svg>`);
  execFileSync("sips", ["-s", "format", "png", f + ".svg", "--out", f + ".png"], { stdio: "ignore" });
}
module.exports = { opening, chart, START };
