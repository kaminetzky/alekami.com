// The roll that the pilot flies by itself after the exam: how high, how fast, how level.   node show.cjs
const { F, D } = require("./learn.cjs");
function show(w, { wait = 1.6, up = .24, stick = .8, gusts = 0, seed = 1 } = {}) {
  const s = F.level(), x = new Float64Array(F.NI), h = new Float64Array(F.NH), u = new Float64Array(2), air = F.wind(F.dice(seed)), track = []; let roll = F.roll(s, 1, stick, up, wait), over = 0;
  for (let i = 1; i <= 60 * 12; i++) {
    const g = air(1 / 60, gusts); let lag; F.think(w, s, 0, x, h, u, F.nose(roll));
    if (roll) { lag = F.around(roll, s, u, 1 / 60) || undefined; if (!lag) { roll = null; over = i / 60; } }
    F.step(s, u[0], u[1], 1 / 60, g[0], g[1], lag); track.push([F.bank(s) / D, F.pitch(s) / D, s[3] / D, s[4] / D]);
  }
  const pitch = track.map(q => q[1]), at = d => (track.findLastIndex(q => Math.hypot(q[0], q[1]) > d) + 1) / 60;
  return { track, before: pitch[Math.max(0, Math.round(wait * 60) - 1)], up: Math.max(...pitch), down: Math.min(...pitch), fast: Math.max(...track.map(q => q[2])), pull: Math.max(...track.map(q => q[3])), over, level1: at(1), levelHalf: at(.5), under: Math.min(...track.slice(Math.round(over * 60)).map(q => q[0])), beyond: Math.max(...track.slice(Math.round(over * 60) + 30).map(q => q[0])) };
}
module.exports = { show };
if (require.main === module) for (const [who, w] of [["the page's pilot", require("./school.cjs").run(17).w], ["the spare pilot", F.SPARE]]) for (const o of [{}, { gusts: 1 }, { wait: 0, up: .276, stick: 1 }]) {
  const { track, ...r } = show(w, o); console.log(who, JSON.stringify(o), Object.entries(r).map(([k, v]) => k + " " + v.toFixed(2)).join("  "));
}
