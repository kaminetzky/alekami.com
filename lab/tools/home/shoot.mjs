// The standard pictures of one homepage option, always the same, so that critics can compare: laptop, phone upright, phone on its side,
// and the gesture (a slow drag and a flick across the middle, by mouse and by thumb).
// usage: node lab/tools/home/shoot.mjs <slug> <out folder> [laptop|phone|side|touch ...]     (Bash timeout 600000, repeats until it is its turn)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), look = path.join(here, "../look.mjs"), [slug, out, ...only] = process.argv.slice(2);
if (!out) { console.log("usage: node lab/tools/home/shoot.mjs <slug> <out folder> [laptop|phone|side|touch ...]"); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const jobs = {
  laptop: ["--at", "0.2,1.5,3,5,7,10,16,24"],
  phone: ["--phone", "--at", "0.2,3,6,10,20"],
  side: ["--landscape", "--at", "0.2,12"],
  touch: ["--script", path.join(here, "touch.mjs")],
};
for (const k of only.length ? only : Object.keys(jobs)) {
  for (let i = 0; ; i++) {
    const r = spawnSync("node", [look, `/home/${slug}/`, ...jobs[k], "--name", k + "-", "--out", path.join(out, k), "--wait", "9"], { encoding: "utf8" });
    if (r.status === 75 && i < 12) continue;
    const t = (r.stdout + r.stderr).split("\n").filter(l => l && !/^shot /.test(l));
    console.log(`${k}: ${fs.existsSync(path.join(out, k)) ? fs.readdirSync(path.join(out, k)).join(" ") : "nothing"}\n  ${t.slice(-6).join("\n  ")}`);
    break;
  }
}
