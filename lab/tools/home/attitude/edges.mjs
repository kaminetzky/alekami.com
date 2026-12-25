// The strips that tell an iPhone the colours behind its bars, which only exist there: this starts the page a second time with the strips switched on,
// poses it, and compares the picture with and without them. No strip may ever show a wrong ink.   node lab/tools/look.mjs /home/attitude/ --reduced --script lab/tools/home/attitude/edges.mjs --wait 9 --png
export default async page => {
  await page.eval(`(() => {
    const css = document.createElement("style"); css.textContent = ".edge{display:block;position:fixed;left:0;right:0;top:0;height:6px;z-index:9;pointer-events:none;background:var(--sky)} .edge.foot{top:auto;bottom:0;background:var(--earth)} .off .edge{visibility:hidden}"; document.head.append(css);
    window.ready = fetch("main.js").then(r => r.text()).then(t => { const old = CSS.supports; CSS.supports = () => true; const s = document.createElement("script"); s.textContent = t.replace("const ATTITUDE =", "window.TWIN ="); document.body.append(s); TWIN.start(); CSS.supports = old; window.twin = true; }); return 1 })()`);
  await page.waitFor("window.twin", 5000);
  for (const [w, h, poses] of [[844, 390, [[0, 0], [20, 0], [35, 2], [-50, -4], [88, 0], [90, 3], [120, 0], [180, 0], [-150, 6]]], [390, 844, [[0, 0], [20, 0], [70, 0], [-75, 3], [92, 0], [178, 0], [0, 40], [0, -40]]]]) {
    await page.resize(w, h); await page.wait(150);
    for (const [b, p] of poses) {
      await page.eval(`TWIN.set(${b}, ${p})`); await page.wait(60);
      const n = `${w}-${b}_${p}`; await page.shot(n); await page.eval("document.body.classList.add('off')"); await page.wait(40); await page.shot(n + "-off"); await page.eval("document.body.classList.remove('off')");
      console.log(n, JSON.stringify(await page.eval("[...document.querySelectorAll('.edge')].map(e => { const c = getComputedStyle(e); return c.backgroundColor + ' ' + c.clipPath })")), await page.eval("document.querySelector('[name=theme-color]').content"));
    }
  }
};
