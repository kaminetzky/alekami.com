// Writes the two sets of weights into flight.js: the student (made by student.cjs) and the spare pilot, trained here for longer than a page may take.
//   node weights.cjs
const fs = require("fs"), path = require("path"), { F, D, lcg, fly, exam, show } = require("./learn.cjs");
const FILE = path.join(__dirname, "../../../public/home/attitude/flight.js"), student = require("./student.json");
const w = Float64Array.from(student), T = F.trainer(w, lcg(5), 24), L = 2400;
for (let i = 1; i <= L; i++) T.lesson(i < 200 ? .001 : .012 * (1 - i / L) + .0004);
const spare = [...w].map(v => +v.toFixed(3)), short = a => a.map(v => String(v).replace(/^(-?)0\./, "$1.")).join(",");
console.log("spare pilot", JSON.stringify(exam(Float64Array.from(spare), 5, 400)));
for (const [b, p] of [[20, 0], [60, 0], [179, 0], [0, 12], [0, -40]]) console.log(`   from bank ${b} pitch ${p}:`, show(fly(Float64Array.from(spare), F.attitude(b * D, p * D))));
let s = fs.readFileSync(FILE, "utf8");
s = s.replace(/const STUDENT = \[.*?\];/, `const STUDENT = [${short(student)}];`).replace(/const SPARE = \[.*?\];/, `const SPARE = [${short(spare)}];`);
fs.writeFileSync(FILE, s);
