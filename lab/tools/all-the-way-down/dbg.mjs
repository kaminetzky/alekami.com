import { buildCPU } from "../../public/all-the-way-down/cpu.js";
import { Sim, Log } from "../../public/all-the-way-down/sim.js";
import { PROGRAM } from "../../public/all-the-way-down/program.js";
import { find } from "../../public/all-the-way-down/story.js";
const N = buildCPU(), S = new Sim(N); while (S.read(N.pc) !== PROGRAM.labels.loop) S.clock();
const pcs=[PROGRAM.labels.right-2,PROGRAM.labels.setx-1];
for(const k of [0,1]){ S.keys=1<<k; while(S.read(N.pc)!==pcs[k]-1) S.clock(); const v=S.v.slice(); S.log=new Log(); const t0=S.t; S.clock(); console.log(S.read(N.pc),PROGRAM.listing[S.read(N.pc)],'acc',S.read(N.acc),'flips',S.log.len);
 N.alu.forEach((o,b)=>{const w=[];for(const q of ["a","y","h","ci","co","s"]){const T=[];for(let j=0;j<S.log.len;j++)if(S.log.n[j]===o[q])T.push(S.log.t[j]-t0);w.push(q+b+"="+v[o[q]]+":"+T.join(","))}console.log(w.join("  "))});
 S.keys=0; S.log=null; while (S.read(N.pc) !== PROGRAM.labels.loop) S.clock(); }
