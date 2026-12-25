// Two minutes of quiet flight in light turbulence with standard rate turns, and the aileron roll. Prints how much the picture moves and draws it.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { F, D, lcg, OUT } = require("./learn.cjs");
const X = new Float64Array(F.NI), H = new Float64Array(F.NH), U = new Float64Array(2);
function calm(w, { force = 1, time = 90, turns = true, seed = 3 } = {}) {
  const air = F.wind(lcg(seed)), s = F.level(), track = [], ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < time * 60; i++) {
    const t = i / 60, want = turns ? 15.35 * D * (ease(20, 25, t) * (1 - ease(38, 43, t)) - ease(62, 67, t) * (1 - ease(80, 85, t))) : 0, g = air(1 / 60, force);
    F.think(w, s, want, X, H, U); F.step(s, U[0], U[1], 1 / 60, g[0], g[1]); track.push([F.bank(s) / D, F.pitch(s) / D, want / D, s[3] / D]);
  }
  return track;
}
const rms = a => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length);
function roll(w, { bank = 0, rate = 0, margin = 50, up = 8, until = 200 } = {}) {
  const s = F.attitude(bank * D, 0), track = []; s[3] = rate; let left = 2 * Math.PI - bank * D - margin * D, gone = 0;
  for (let i = 0; i < 480; i++) {
    const r = left > 0; F.think(w, s, 0, X, H, U, r && gone < until * D ? Math.sin(up * D) : 0);
    F.step(s, r ? 1 : U[0], U[1], 1 / 60, 0, 0, r ? .06 : undefined); left -= s[3] / 60; gone += s[3] / 60; track.push([F.bank(s) / D, F.pitch(s) / D, gone / D, s[3] / D]);
  }
  return track;
}
module.exports = { calm, roll, rms };
if (require.main === module) {
  const w = +process.argv[2] ? Float64Array.from(F.SPARE) : require("./school.cjs").run(13).w;
  for (const force of [1]) { const a = calm(w, { turns: false, force }); console.log(`turbulence ${force}: bank ${rms(a.map(q => q[0])).toFixed(2)} rms, ${Math.max(...a.map(q => Math.abs(q[0]))).toFixed(1)} max; pitch ${rms(a.map(q => q[1])).toFixed(2)} rms, ${Math.max(...a.map(q => Math.abs(q[1]))).toFixed(1)} max; roll rate ${rms(a.map(q => q[3])).toFixed(1)} rms`); }
  const a = calm(w, { turns: false }), b = calm(w), still = calm(w, { force: 0 });
  console.log(`turn without gusts: bank ${still[33 * 60][0].toFixed(2)} for 15.35, nose ${still[33 * 60][1].toFixed(2)}, nose between ${Math.min(...still.map(q => q[1])).toFixed(2)} and ${Math.max(...still.map(q => q[1])).toFixed(2)}`);
  const W = 1300, sx = t => t / 90 * W, line = (tr, i, y0, k, c) => `<path fill="none" stroke="${c}" stroke-width="1.6" d="M${tr.filter((_, j) => j % 6 === 0).map((q, j) => (sx(j / 10)).toFixed(1) + " " + (y0 - q[i] * k).toFixed(1)).join("L")}"/>`;
  let svg = `<path d="M0 90H${W}M0 270H${W}" stroke="#ccc"/>` + line(a, 0, 90, 20, "#000") + line(a, 1, 90, 20, "#e33") + line(b, 2, 270, 5, "#8bd") + line(b, 0, 270, 5, "#000") + line(b, 1, 270, 5, "#e33");
  for (const [i, o] of [{ margin: 25 }, { margin: 35 }, { margin: 45 }, { margin: 30, up: 14 }, { margin: 35, bank: 30, rate: 1.5 }].entries()) {
    const r = roll(w, { up: 16, until: 110, ...o }), p = r.map(q => q[1]); let done = 0; r.forEach((q, j) => { if (Math.hypot(q[0], q[1]) > 1) done = j / 60; });
    const past = Math.max(...r.map(q => q[2] + (o.bank || 0) - 360));
    console.log("roll", JSON.stringify(o), `nose ${Math.min(...p).toFixed(1)} to ${Math.max(...p).toFixed(1)}, once around in ${(r.findIndex(q => q[2] + (o.bank || 0) >= 350) / 60).toFixed(2)} s, past level ${past.toFixed(1)}, level after ${done.toFixed(2)} s`);
    svg += `<g transform="translate(${(i % 5) * 255} 400)"><path d="M0 60H240" stroke="#ccc"/><path fill="none" stroke="#e33" stroke-width="2" d="M${r.slice(0, 330).map((q, j) => (j * .72).toFixed(1) + " " + (60 - q[1] * 3).toFixed(1)).join("L")}"/><path fill="none" stroke="#000" stroke-width="2" d="M${r.slice(0, 330).map((q, j) => (j * .72).toFixed(1) + " " + (110 - q[2] * .28).toFixed(1)).join("L")}"/><path fill="none" stroke="#28c" stroke-width="1.5" d="M${r.slice(0, 330).map((q, j) => (j * .72).toFixed(1) + " " + (110 - q[3] * .5).toFixed(1)).join("L")}"/></g>`;
  }
  fs.writeFileSync(OUT + "/calm.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="540"><rect width="100%" height="100%" fill="#fff"/>${svg}</svg>`);
  execFileSync("sips", ["-s", "format", "png", OUT + "/calm.svg", "--out", OUT + "/calm.png"], { stdio: "ignore" });
}
