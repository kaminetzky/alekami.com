// Checks the files of the homepage options against the rules that a machine can check. No browser needed.
//   node lab/tools/home/check.mjs [slug ...]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/home");
const LINKS = [["LinkedIn", "https://www.linkedin.com/in/kaminetzky/"], ["GitHub", "https://github.com/kaminetzky"]];
const slugs = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(ROOT).filter(f => fs.existsSync(path.join(ROOT, f, "index.html")));
let bad = 0;
for (const slug of slugs) {
  const dir = path.join(ROOT, slug), says = [], no = (ok, text) => { if (!ok) says.push(text); };
  const files = fs.readdirSync(dir, { recursive: true }).map(String).filter(f => fs.statSync(path.join(dir, f)).isFile());
  const text = Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(dir, f), "utf8")])), html = text["index.html"] || "", all = Object.values(text).join("\n");
  const kb = files.reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0) / 1024;
  no(/<title>Alex Kaminetzky<\/title>/.test(html), "title");
  no(/<html lang="en"/.test(html), "lang");
  no(/name="robots" content="noindex"/.test(html), "noindex");
  no(/name="theme-color"/.test(html), "theme-color");
  no(/name="description" content="Alex Kaminetzky on LinkedIn and GitHub\."/.test(html), "description");
  no(/rel="icon"[^>]*data:image\/svg|href="data:image\/svg[^>]*rel="icon"/.test(html), "inline svg icon");
  no(/viewport-fit=cover/.test(html), "viewport-fit");
  const h1 = html.match(/<h1[\s\S]*?<\/h1>/g) || [];
  no(h1.length === 1 && h1[0].replace(/<br[^>]*>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().toLowerCase() === "alex kaminetzky", "exactly one h1 with the name, found " + JSON.stringify(h1.map(x => x.slice(0, 120))));
  const a = [...html.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)].map(m => [m[2].replace(/<[^>]+>/g, "").trim(), (m[1].match(/href="([^"]*)"/) || [])[1], /rel="me noopener"/.test(m[1])]);
  no(a.length === 2 && a.every((x, i) => x[0].toLowerCase() === LINKS[i][0].toLowerCase() && x[1] === LINKS[i][1] && x[2]), "two plain links, LinkedIn first, found " + JSON.stringify(a));
  no(!/\u2014/.test(all), "em dash in " + files.filter(f => /\u2014/.test(text[f])).join(" "));
  no(!/<(img|video|audio|iframe|picture|source)\b/i.test(html), "media element");
  no(!/\b(claude|anthropic|chatgpt)\b/i.test(all), "mentions how it was made");
  const hosts = new Set([...all.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map(m => m[1].toLowerCase()).filter(h => !/^(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.linkedin\.com|github\.com|www\.w3\.org)$/.test(h)));
  no(!hosts.size, "other hosts: " + [...hosts].join(" "));
  no(((html.match(/family=/g) || []).length) <= 2, "more than two font families");
  no(kb < 200, "too heavy");
  no(/prefers-reduced-motion/.test(all), "prefers-reduced-motion");
  no(/visibilitychange|document\.hidden/.test(all), "nothing stops when the tab is hidden");
  no(/safe-area-inset/.test(all), "safe area");
  no(/webkit-touch-callout/.test(all), "strips for the edges of an iPhone");
  bad += says.length;
  console.log(`${says.length ? "NOT YET" : "ok     "} ${slug.padEnd(16)} ${String(Math.round(kb)).padStart(4)} KB in ${files.length} files${says.map(s => "\n          - " + s).join("")}`);
}
process.exit(bad ? 1 : 0);
