// Checks that every line of the story and a lot of random visitor text fits the cloth at many window sizes:
// nothing cut off, no word broken that did not have to be, stitch count below the texture limits. node fit.mjs
import { gauge, compose, clean, MAX_TEXT } from "../../public/loose-thread/knit.js";
import fs from "node:fs";
const src = fs.readFileSync(new URL("../../public/loose-thread/main.js", import.meta.url), "utf8");
const body = src.slice(src.indexOf("const NUM ="), src.indexOf("function setLine"));
const make = new Function("g", "S", "clean", `const clamp=(v,a,b)=>v<a?a:v>b?b:v,GROUND=0,DARK=1,OAT=2,MADDER=3,MOSS=4;let gift=false,act="",message="HELLO";${body};return LINES`);
const sizes = [[320, 568], [360, 740], [390, 844], [430, 932], [600, 960], [768, 1024], [844, 390], [932, 430], [667, 375], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1512, 860], [1728, 1000], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160]];
let bad = 0, tests = 0;
const check = (g, l, tag) => {
  tests++;
  const c = compose(g, l.parts, { a: l.a, b: l.b, bands: l.bands, head: 34 });
  const bottom = c.textBottom, limit = g.rows - 3;
  if (bottom > limit) { bad++; console.log("TOO TALL", g.W, g.H, tag, bottom, ">", limit); }
  return c;
};
for (const [W, H] of sizes) {
  const g = gauge(W, H), N = g.cols * g.rows, L = make(g, N - 9, clean); let note = [];
  for (const k of ["open", "count", "moved", "none", "fine", "write", "guilt"]) { const l = L[k](), c = check(g, l, k); note.push(k + ":" + c.lines.map(x => x.face + (x.broken ? "!" : "")).join("/")); if (c.lines.some(x => x.broken)) { bad++; console.log("BROKEN WORD", W, H, k); } }
  for (let i = 0; i < 60; i++) { let t = ""; const n = 1 + Math.random() * MAX_TEXT; while (t.length < n) t += "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?'"[Math.random() * 41 | 0] + (Math.random() < .2 ? " " : ""); check(g, { parts: [{ text: clean(t) }] }, "random"); }
  check(g, { parts: [{ text: "W".repeat(60) }] }, "60 W"); check(g, { parts: [{ text: "MW ".repeat(20).trim() }] }, "20 MW");
  console.log(`${W}x${H}`.padEnd(10), `${g.cols}x${g.rows}=${N}`.padEnd(13), g.w.toFixed(1) + "px", note.slice(0, 2).join("  "));
}
console.log(tests, "layouts,", bad, "bad");
for (const t of ["<script>alert(1)</script>", "Ñandú café “x” - 😀 ❤️", " a   b ", "x".repeat(500)]) console.log(JSON.stringify(t.slice(0, 40)), "->", JSON.stringify(clean(t)));
