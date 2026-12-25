// Trains the brain the page falls back to, and writes brain.js.
const D = require("../../../public/home/registration/drone.js"), fs = require("fs"), path = require("path");
let best = null, top = 9;
for (let s = 1; s <= 6; s++) { const S = D.school(s * 104729); for (let i = 0; i < 2500; i++) S.step(); const e = D.exam(S.g, D.dice(5), 300); if (e < top) { top = e; best = S.g; } }
fs.writeFileSync(path.join(__dirname, "../../../public/home/registration/brain.js"), "// A brain trained before by tools/home/registration/brain.cjs, for devices that are too slow to learn. Error " + top.toFixed(3) + " m.\nconst BRAIN = Float32Array.from([" + [...best].map(v => +v.toFixed(3)).join(",") + "]);\n");
console.log("error", top, "trim", [...D.trim(best)].map(v => v.toFixed(3)).join(" "));
