// Stills of the page's own drawing code without a browser.
//   node lab/tools/home/contrails/shot.mjs --size 1440x900 --dpr 2 --t 0.2,6.5,20 --out folder [--name x] [--crop x,y,w,h] [--zoom 3]
//        [--safe top,right,bottom,left] [--fly "7:200,600,900,400 8:1200,200,300,100"]   (lines drawn by a visitor: when, from, to)
// The crop is in CSS pixels. Words and links are HTML and are not in these pictures.
import fs from "node:fs";
import path from "node:path";
import { offline, crop, savePNG } from "./offline.mjs";
import { painter } from "../../../public/home/contrails/draw.js";
import { CLOSE, view } from "../../../public/home/contrails/plan.js";
import { scene } from "../../../public/home/contrails/scene.js";

let dice = 0; Math.random = () => (dice += .381) % 1;                  // the same picture every time
const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].slice(2)] = process.argv[i + 1];
const [W, H] = (a.size || "1440x900").split("x").map(Number), dpr = Number(a.dpr || 1), times = String(a.t || "6.5").split(",").map(Number);
const safe = a.safe ? Object.fromEntries(a.safe.split(",").map((v, i) => ["trbl"[i], Number(v)])) : undefined;
const o = offline(), p = painter(o.gl), w = Math.round(W * dpr), h = Math.round(H * dpr), v = view(W, H, safe), s = scene(v);
o.size(w, h); p.size(v, w, h);
const lines = (a.fly || "").split(" ").filter(Boolean).map(l => { const [t, q] = l.split(":"); return [Number(t), q.split(",").map(Number)]; });
let past = CLOSE; const page = t => { for (; past < t; past += .1) s.at(past); };      // the page plans the next name while the last one flies away
for (const t of times) { page(t); while (lines.length && lines[0][0] <= t) { const [at, q] = lines.shift(); s.fly(q, at); } p.paint(s.at(t), t); o.snap(t); }
const r = o.run(), out = a.out || "."; fs.mkdirSync(out, { recursive: true });
for (const t of times) {
  let q = r[t]; if (a.crop) q = crop(q, ...a.crop.split(",").map(x => Math.round(x * dpr)), Number(a.zoom || 1));
  const f = path.join(out, `${a.name ? a.name + "-" : ""}${t}s.png`); savePNG(q, f); console.log(f, q.w + "x" + q.h);
}
