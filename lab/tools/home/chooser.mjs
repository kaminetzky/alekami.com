// Builds lab/public/home/index.html (the page with all homepage options) and lab/public/_redirects (short addresses by number)
// from the list below. The pictures come from a folder with <slug>/final-desktop.jpg and <slug>/final-phone.jpg.
//   node lab/tools/home/chooser.mjs <folder with the pictures>     without a folder: only the page, pictures stay as they are
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.resolve(HERE, "../../public"), HOME = path.join(PUBLIC, "home");
const OPTIONS = JSON.parse(fs.readFileSync(path.join(HERE, "options.json"), "utf8"));
const WORDS = ["", ..."One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty".split(" "), "Twenty-one", "Twenty-two", "Twenty-three", "Twenty-four"];

const from = process.argv[2];
if (from) for (const o of OPTIONS) {
  for (const [shot, w, h] of [["desktop", 1440, 900], ["phone", 780, 1688]]) {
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
const item = (o, i) => `  <li id="n${i + 1}"><a href="${o.slug}/">
    <p class="n">${i + 1}</p><h2>${esc(o.name)}</h2><p class="line">${esc(o.line)}</p>
    <div class="shots"><img class="d" src="shots/${o.slug}-desktop.webp" width="1440" height="900" alt="${esc(o.name)} on a laptop"${i > 1 ? ' loading="lazy"' : ""} style="background:${o.tone}"><img class="p" src="shots/${o.slug}-phone.webp" width="780" height="1688" alt="${esc(o.name)} on a phone"${i > 1 ? ' loading="lazy"' : ""} style="background:${o.tone}"></div>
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
  :root { color-scheme: dark; --pad: max(20px, env(safe-area-inset-left)); --gap: 12px; }
  * { box-sizing: border-box; margin: 0; }
  html { background: #1c1c1e; color: #f4f3f0; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
  body { font: 500 17px/1.4 Archivo, "Helvetica Neue", Arial, sans-serif; -webkit-tap-highlight-color: transparent; }
  h1, h2, .n { font-weight: 800; font-stretch: 112%; letter-spacing: -.015em; line-height: 1.05; }
  header { padding: calc(env(safe-area-inset-top) + 34px) var(--pad) 10px; }
  h1 { font-size: clamp(2.3rem, 6vw, 4.6rem); }
  header p { margin-top: .5rem; max-width: 48em; text-wrap: balance; color: #c9c7c2; }
  .keys { display: none; }
  ol { list-style: none; padding: 0; }
  li a { display: grid; grid-template-columns: auto 1fr; column-gap: 14px; color: inherit; text-decoration: none; padding: 34px 0 0; }
  .n { font-size: 3.6rem; line-height: .8; grid-row: span 2; padding-left: var(--pad); min-width: calc(var(--pad) + 1.15em); font-variant-numeric: tabular-nums; }
  h2 { font-size: 1.35rem; padding-right: var(--pad); }
  .line { color: #c9c7c2; padding: 3px var(--pad) 0 0; text-wrap: pretty; }
  .shots { grid-column: 1 / -1; margin-top: 16px; }
  img { display: block; width: 100%; height: auto; }
  .d { display: none; }
  .p { aspect-ratio: 780 / 1300; object-fit: cover; object-position: 50% 22%; }
  a:hover h2, a:focus-visible h2 { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: .18em; }
  a:focus-visible { outline: 3px solid #ff8a5c; outline-offset: -3px; }
  footer { height: calc(env(safe-area-inset-bottom) + 48px); }
  @media (min-width: 700px) {
    :root { --pad: clamp(28px, 4vw, 72px); }
    header { padding-top: 56px; }
    li a { padding: 64px var(--pad) 0; column-gap: 24px; }
    .n { padding-left: 0; min-width: 1.2em; font-size: 5rem; }
    h2 { font-size: 1.9rem; } .line { font-size: 1.1rem; }
    .shots { display: grid; grid-template-columns: 1600fr 462fr; gap: var(--gap); max-width: calc((100vh - 60px) * 2.08); }
    .d { display: block; } .p { aspect-ratio: auto; height: 100%; object-position: 50% 50%; }
    footer { height: 90px; }
  }
  @media (min-width: 700px) and (hover: hover) { .keys { display: inline; } }
</style>
</head>
<body>
<header><h1>${WORDS[OPTIONS.length]} homepages</h1><p>Tap a picture to open it<span class="keys">, or press its number</span>. Then tell me the number you like.</p></header>
<main><ol>
${OPTIONS.map(item).join("\n")}
</ol></main>
<footer></footer>
<script>
  // Number keys open that option: a second digit within half a second counts too (1 then 2 is twelve).
  let typed = "", timer = 0;
  addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !/^[0-9]$/.test(e.key)) return;
    typed += e.key; clearTimeout(timer);
    const go = () => { const a = document.querySelector("#n" + Number(typed) + " a"); typed = ""; if (a) a.click(); };
    document.querySelector("#n" + Number(typed + "0") + " a") ? timer = setTimeout(go, 500) : go();
  });
</script>
</body>
</html>
`);
fs.writeFileSync(path.join(PUBLIC, "_redirects"), "# short addresses for the homepage options, by number\n" + OPTIONS.map((o, i) => `/home/${i + 1} /home/${o.slug}/ 302`).join("\n") + "\n");
console.log(OPTIONS.length + " options written");
