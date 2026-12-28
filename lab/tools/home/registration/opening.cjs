// The opening and the calm flight with 48 brains, run by the page's own code: when they had learned, when the inks met, when the
// first turn came, and how wide the yellow and the blue hairline stay in level flight (Y-C, C-B, in pixels of the paper).
//   node opening.cjs [width] [height]      (a minute: through quiet.local.mjs)
const { page } = require("./still.cjs");
const W=+process.argv[2]||1440,H=+process.argv[3]||900, rows=[];
for (let seed=1; seed<=48; seed++) { const p=page({W,H,seed}); let bankAt=0, lo=[9,9], hi=[-9,-9], atMet=null, spread=0, mbank=0, stepMax=0;
 p.run(30,o=>{ const s=o.state; if(s.met>0&&atMet===null){o.draw(1);atMet=[Math.max(...o.slip.map(v=>Math.hypot(v[0],v[1])))];
   let w=0; for(let i=0;i<3;i++)for(let k=0;k<s.K;k++){const q=(i*s.K+k)*6; w=Math.max(w,Math.abs(s.state[q]-s.rest[2*i]),Math.abs(s.state[q+1]-s.rest[2*i+1]));} atMet.push(w*s.L.metre);}
  if(!bankAt&&Math.abs(s.plane.phi)>.035)bankAt=s.clock; mbank=Math.max(mbank,Math.abs(s.plane.phi*57.3));
  if(s.met>0&&s.clock>s.met+5&&Math.abs(s.plane.phi)<.02&&Math.round(s.clock*60)%6===0){o.draw(1); const Y=o.slip[1][0]-o.slip[0][0],B=o.slip[2][0]-o.slip[1][0]; [Y,B].forEach((v,j)=>{lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v);});
   // spread of single pieces inside an ink
   for(let i=0;i<3;i++){let a=1e9,b=-1e9;for(let k=0;k<s.K;k++){const v=s.state[(i*s.K+k)*6]*s.L.metre;a=Math.min(a,v);b=Math.max(b,v);}spread=Math.max(spread,b-a);} } });
 const s=p.state; rows.push([s.settled,s.met,atMet[0],atMet[1],bankAt,mbank,lo[0],hi[0],lo[1],hi[1],spread]); }
const n=["settled","met","slip@met px","worst piece@met","first bank","max bank","Y-C lo","Y-C hi","C-B lo","C-B hi","spread px"];
n.forEach((t,i)=>{const v=rows.map(r=>r[i]).sort((a,b)=>a-b);console.log(t.padEnd(16),"min",v[0].toFixed(2),"half",v[24].toFixed(2),"90%",v[43].toFixed(2),"max",v[47].toFixed(2));});
