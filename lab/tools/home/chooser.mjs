// Builds lab/public/home/index.html (the page with all homepage options) and lab/public/_redirects (short addresses by number)
// from options.json. "n" is the number of an option and never changes ("12", or "12b" for a second look at the same idea),
// "tag" is a word like "new". The pictures come from a folder with <slug>/final-desktop.jpg and <slug>/final-phone.jpg.
//   node lab/tools/home/chooser.mjs <folder with the pictures>     without a folder: only the page, pictures stay as they are
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.resolve(HERE, "../../public"), HOME = path.join(PUBLIC, "home");
const OPTIONS = JSON.parse(fs.readFileSync(path.join(HERE, "options.json"), "utf8"));
if (new Set(OPTIONS.map(o => o.n)).size !== OPTIONS.length || OPTIONS.some(o => !/^\d+[a-c]?$/.test(o.n))) throw Error("every option needs its own number");
OPTIONS.sort((a, b) => parseInt(a.n) - parseInt(b.n) || (a.n < b.n ? -1 : 1));
const WORDS = ["", ..."One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty".split(" "), ..."one two three four five six seven eight nine".split(" ").map(w => "Twenty-" + w), "Thirty", ..."one two three four five six seven eight nine".split(" ").map(w => "Thirty-" + w)];

const from = process.argv[2];
if (from) for (const o of OPTIONS) {
  for (const [shot, w, h] of [["desktop", 1120, 700], ["phone", 480, 1039]]) {
    const src = path.join(from, o.slug, `final-${shot}.jpg`), out = path.join(HOME, "shots", `${o.slug}-${shot}.webp`);
    if (!fs.existsSync(src)) { console.log("missing", src); continue; }
    execFileSync("python3", ["-I", "-c", `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB"); w, h = int(sys.argv[3]), int(sys.argv[4])
if abs(im.width / im.height - w / h) > .01: sys.exit("wrong shape: " + str(im.size) + " " + sys.argv[1])
im.resize((w, h), Image.LANCZOS).save(sys.argv[2], quality=84, method=6)`, src, out, w, h], { stdio: "inherit" });
  }
}

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
// One picture for each kind of screen: the browser loads only the one it shows.
const item = (o, i) => `  <li id="n${o.n}"><a href="${o.slug}/">
    <picture style="background:${o.tone}"><source media="(min-width: 700px)" srcset="shots/${o.slug}-desktop.webp" width="1120" height="700"><img src="shots/${o.slug}-phone.webp" width="480" height="1039" alt=""${i > 5 ? ' loading="lazy"' : ""}></picture>
    <p class="n">${o.n}</p><h2>${esc(o.name)}${o.tag ? ` <i>${esc(o.tag)}</i>` : ""}</h2><p class="line">${esc(o.line)}</p>
  </a></li>`;

fs.writeFileSync(path.join(HOME, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${WORDS[OPTIONS.length]} homepages</title>
<meta name="robots" content="noindex">
<meta name="description" content="Homepage options for Alex Kaminetzky.">
<meta name="theme-color" content="#1c1c1e">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%231c1c1e' d='M0 0h32v32H0z'/%3E%3Cpath fill='%23fff' d='M4 4h11v11H4zM17 4h11v11H17zM4 17h11v11H4z'/%3E%3Cpath fill='%23ff8a5c' d='M17 17h11v11H17z'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100,500;112,800&display=swap">
<style>
  :root { color-scheme: dark; --left: max(16px, env(safe-area-inset-left)); --right: max(16px, env(safe-area-inset-right)); }
  * { box-sizing: border-box; margin: 0; }
  html { background: #1c1c1e; color: #f4f3f0; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
  body { font: 500 17px/1.4 Archivo, "Helvetica Neue", Arial, sans-serif; -webkit-tap-highlight-color: transparent; }
  h1, h2, .n { font-weight: 800; font-stretch: 112%; letter-spacing: -.015em; line-height: 1.05; }
  header { padding: calc(env(safe-area-inset-top) + 30px) var(--right) 24px var(--left); }
  h1 { font-size: clamp(2.1rem, 5vw, 4rem); }
  header p { margin-top: .5rem; max-width: 44em; text-wrap: balance; color: #c9c7c2; }
  .keys, .line { display: none; }
  ol { list-style: none; padding: 0 var(--right) calc(env(safe-area-inset-bottom) + 40px) var(--left); display: grid; grid-template-columns: 1fr 1fr; gap: 30px 12px; }
  li a { display: grid; grid-template-columns: auto 1fr; column-gap: 9px; align-items: baseline; color: inherit; text-decoration: none; }
  picture { grid-column: 1 / -1; margin-bottom: 11px; display: block; aspect-ratio: 480 / 1039; overflow: hidden; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .n { font-size: 2rem; line-height: .9; font-variant-numeric: tabular-nums; }
  h2 { font-size: 1rem; }
  h2 i { display: inline-block; font-style: normal; font-size: .74rem; line-height: 1; letter-spacing: .01em; background: #ff8a5c; color: #1c1c1e; padding: .22em .42em .26em; margin-left: .15em; vertical-align: .12em; }
  a:hover h2, a:focus-visible h2 { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: .18em; }
  a:focus-visible { outline: 3px solid #ff8a5c; outline-offset: 5px; }
  @media (min-width: 700px) {
    :root { --left: max(clamp(28px, 3.6vw, 72px), env(safe-area-inset-left)); --right: max(clamp(28px, 3.6vw, 72px), env(safe-area-inset-right)); }
    header { padding-top: 48px; padding-bottom: 34px; }
    ol { grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); gap: 46px 26px; padding-bottom: 80px; }
    li a { column-gap: 14px; }
    picture { aspect-ratio: 16 / 10; margin-bottom: 14px; }
    .n { font-size: 3rem; grid-row: span 2; align-self: start; min-width: 1.18em; }
    h2 { font-size: 1.35rem; } h2 i { font-size: .8rem; margin-left: .3em; }
    .line { display: block; color: #c9c7c2; padding-top: 3px; text-wrap: pretty; line-height: 1.35; }
  }
  @media (min-width: 700px) and (hover: hover) { .keys { display: inline; } }
</style>
</head>
<body>
<header><h1>${WORDS[OPTIONS.length]} homepages</h1><p>Tap a picture to open it<span class="keys">, or press its number</span>. Then tell me the number you like.</p></header>
<main><ol>
${OPTIONS.map(item).join("\n")}
</ol></main>
<script>
  // The number keys open an option. When a longer number could follow (1, then 2 for twelve), the page waits a moment.
  const all = [...document.querySelectorAll("li")].map(l => l.id.slice(1)); let typed = "", timer = 0;
  addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !/^[0-9a-c]$/.test(e.key)) return;
    clearTimeout(timer); typed += e.key; if (!all.some(n => n.startsWith(typed))) typed = e.key;
    const go = () => { const a = document.querySelector("#n" + typed + " a"); typed = ""; if (a) a.click(); };
    if (all.some(n => n !== typed && n.startsWith(typed))) timer = setTimeout(go, 700); else go();
  });
</script>
</body>
</html>
`);
fs.writeFileSync(path.join(PUBLIC, "_redirects"), "# short addresses for the homepage options, by number\n" + OPTIONS.map(o => `/home/${o.n} /home/${o.slug}/ 302`).join("\n") + "\n");
console.log(OPTIONS.length + " options written");
