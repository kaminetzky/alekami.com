// Prints a chart as text, two characters per stitch: node chart.mjs 1440 900 "FIRST PART" "SECOND PART"
import { gauge, compose } from "../../public/loose-thread/knit.js";
const [W, H, ...t] = process.argv.slice(2);
const g = gauge(+W, +H), c = compose(g, t.map((text, i) => ({ text, color: i === 0 && t.length > 1 ? 1 : 1 })));
console.log(g.cols, "x", g.rows, "=", g.cols * g.rows, "stitch", g.w.toFixed(2), "px");
for (let r = 0; r < g.rows; r++) console.log([...c.chart.subarray(r * g.cols, (r + 1) * g.cols)].map(v => ".#oax"[v]).join(""));
