// The lamps as dots, to judge the letters without a browser, and how far the uprights lean and the letters are apart in pixels.
//   node lab/tools/home/seven-clicks/preview.mjs /some/folder/prefix-     writes prefix-desk.png, -phone.png, -side.png
import fs from "node:fs"; import { execFileSync } from "node:child_process";
const D = new URL("../../../public/home/seven-clicks/", import.meta.url).href;
const {compose}=await import(D+"scene.js"), V=await import(D+"view.js"), A=await import(D+"airport.js");
const css=c=>c===A.C.lamp?"#fff3df":`rgb(${c.map(v=>Math.round(255*Math.min(1,v)**.45))})`;
for (const [name,W,H,side,z] of [["desk",1440,900,0,1],["phone",390,844,0,2],["side",844,390,59,1.6]]) {
  const s=compose(W,H,side),c=s.cam,p={},q={}; let worst=0,b=[1e9,1e9,-1e9,-1e9];
  for (const d of [-.02,0,.02]) { V.aim(c,s.rest+d,s.tilt); for (const r of s.plan.strokes) { V.project(c,r.x0,r.y0,0,p); V.project(c,r.x1,r.y1,0,q); if ("LEKMINT".includes(r.letter.c)&&r===r.letter.strokes[0]&&r.letter.c!=="T"||r.letter.c==="T"&&r.ty>.5) worst=Math.max(worst,Math.abs(Math.atan((q.x-p.x)/(q.y-p.y)))*57.3); } }
  V.aim(c,s.rest,s.tilt); let o="";
  for (const l of s.lamps) { if (l.k>=6) continue; V.project(c,l.x,l.y,l.z,p); if(p.hidden) continue; const n=(l.ax*-l.x+l.ay*(c.y-l.y)), i=l.i*(l.o+(1-l.o)*Math.abs(n)/Math.hypot(l.x,c.y-l.y)); if(i<.03)continue; o+=`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(.55+.5*Math.sqrt(i)).toFixed(2)}" fill="${css(n>0?l.f:l.b)}" opacity="${Math.min(1,.25+i).toFixed(2)}"/>`; if(l.k===1||l.k===2){b=[Math.min(b[0],p.x),Math.min(b[1],p.y),Math.max(b[2],p.x),Math.max(b[3],p.y)];} }
  let gaps=[]; for (let i=1;i<s.plan.letters.length;i++){const a=s.plan.letters[i-1],e=s.plan.letters[i]; if(a.row!==e.row||a.c===" "||e.c===" ")continue; let m=1e9; for(const u of a.strokes)for(const v of e.strokes)for(let k=0;k<=20;k++){V.project(c,u.x0+(u.x1-u.x0)*k/20,u.y0+(u.y1-u.y0)*k/20,0,p);for(let j=0;j<=20;j++){V.project(c,v.x0+(v.x1-v.x0)*j/20,v.y0+(v.y1-v.y0)*j/20,0,q);m=Math.min(m,Math.hypot(p.x-q.x,p.y-q.y));}} gaps.push(a.c+e.c+" "+m.toFixed(0));}
  console.log(name,"lean",worst.toFixed(1),"box",b.map(v=>v.toFixed(0)).join(),"m/px",(c.d/c.f).toFixed(2),"runway px",(61*c.f/c.d).toFixed(1),"gaps",gaps.join(", "),"km up",(c.z/1000).toFixed(1));
  fs.writeFileSync(process.argv[2]+name+".svg",`<svg xmlns="http://www.w3.org/2000/svg" width="${W*z}" height="${H*z}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#0a0e14"/>${o}</svg>`);
  execFileSync("magick",[process.argv[2]+name+".svg",process.argv[2]+name+".png"]);
}
