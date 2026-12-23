// Contrast of every piece of text against the picture behind it, through the whole fall.
// node lab/tools/look.mjs fall --script lab/tools/fall/contrast.mjs   (add --phone or --landscape)
export default async (page) => {
  await page.waitFor("window.fall && fall.S.state==='falling'", 15000);
  await page.wait(500);
  const out = await page.eval(async () => {
    const { LINES } = await import(location.origin + '/fall/story.js'); const R=fall.R, gl=R.gl, C=document.getElementById('view');
    const lin=(v)=>{v/=255; return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}, ink=.2126*lin(244)+.7152*lin(239)+.0722*lin(226);
    const line=document.getElementById('line'), worst={};
    for (let t=0.5;t<89.9;t+=1.5) {
      fall.S.t=t; fall.S.shown=1; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const L=LINES.find(l=>t>=l[0]&&t<l[1]); const box=[['mine',document.getElementById('clocks').children[0]],['far',document.getElementById('clocks').children[1]],['sound',document.getElementById('sound')],['home',document.getElementById('home')]];
      if (L) { fall.say(L[2]); fall.boxes(); const r=document.createRange(); r.selectNodeContents(line); box.push(['line: '+L[2].slice(0,24),r]); }
      R.draw(fall.view);
      for (const [n,e] of box) { const b=e.getBoundingClientRect(), k=C.width/innerWidth, w=Math.floor(b.width*k), h=Math.floor(b.height*k), px=new Uint8Array(w*h*4);
        gl.readPixels(Math.floor(b.left*k),Math.floor(C.height-b.bottom*k),w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
        const v=[]; for(let i=0;i<px.length;i+=16) v.push(.2126*lin(px[i])+.7152*lin(px[i+1])+.0722*lin(px[i+2])); v.sort((a,b)=>a-b);
        const c=(ink+.05)/(v[Math.floor(v.length*.95)]+.05); if(!worst[n]||c<worst[n][0]) worst[n]=[+c.toFixed(1),+t.toFixed(1)]; }
    } return worst; });
  for (const [k, v] of Object.entries(out)) console.log(v[0] < 4.5 ? "LOW " : "ok  ", k, v[0], "at", v[1], "s");
};
