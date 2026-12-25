// Opens a homepage option at every size that counts, takes a picture of each, and checks the name and the links there.
//   node lab/tools/look.mjs /home/<slug>/ --script lab/tools/home/sizes.mjs --wait 9 --out <folder>
const SIZES = [[1440, 900], [2560, 1440], [1280, 640], [768, 1024], [844, 390], [360, 640], [390, 844], [430, 932]];
const look = () => {
  const box = e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
  const W = innerWidth, H = innerHeight, d = document.documentElement, says = [];
  if (d.scrollWidth > W + 1 || d.scrollHeight > H + 1) says.push(`page is larger than the window: ${d.scrollWidth}x${d.scrollHeight}`);
  const links = [...document.querySelectorAll("a")].map(a => {
    const b = box(a), t = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2), size = parseFloat(getComputedStyle(a).fontSize);
    if (b.h < 44) says.push(`${a.textContent.trim()} is only ${b.h} px high`);
    if (b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H) says.push(`${a.textContent.trim()} leaves the window`);
    if (!(t && (t === a || a.contains(t)))) says.push(`${a.textContent.trim()} is covered by ${t ? t.tagName + "#" + t.id : "nothing"}`);
    if (W < 500 && size < 16) says.push(`${a.textContent.trim()} is set in ${size} px on a phone`);
    return `${a.textContent.trim()} ${b.w}x${b.h} at ${b.x},${b.y} in ${size} px`;
  });
  if (links.length !== 2) says.push(links.length + " links");
  return { links, says };
};
export default async page => {
  const names = [];
  for (const [w, h] of SIZES) {
    await page.resize(w, h); await page.wait(w === 1440 ? 9000 : 1500);
    const n = `${w}x${h}`, r = await page.eval(look); names.push(n);
    console.log(`${n.padEnd(10)} ${r.links.join("   ")}${r.says.map(s => "\n   PROBLEM  " + s).join("")}`);
    await page.shot(n);
  }
  await page.sheet(names, "sizes");
};
