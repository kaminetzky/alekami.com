// The sea of clouds of the first picture, out of focus: a few thousand coloured cells that are written into the page, so that the
// first painted frame has the colours, the horizon and the clouds of the real one, which then only comes into focus.
//   node soft.mjs wide.png tall.png [preview.png]      wide 2.4 to 1, tall 7 to 9, both without lamps, Sun and mountains
import fs from "node:fs"; import { execFileSync } from "node:child_process";
const [wide, tall] = process.argv.slice(2), PAGE = new URL("../../../public/home/undercast/index.html", import.meta.url), TOP = .44;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const read = (f, w, h) => { const n = Math.round(h / (1 - TOP)); return new Uint8Array(execFileSync("magick", [f, "-filter", "Mitchell", "-resize", `${w}x${n}!`, "-crop", `${w}x${h}+0+${n - h}`, "+repage", "-depth", "8", "rgb:-"], { maxBuffer: 1e9 })); };
const SIZE = [[176, 42], [72, 52]], pix = [read(wide, ...SIZE[0]), read(tall, ...SIZE[1])];
// 64 colours for both: k-means, started along the light
const all = []; for (const p of pix) for (let i = 0; i < p.length; i += 3) all.push([p[i], p[i + 1], p[i + 2]]);
const lum = c => c[0] * .3 + c[1] * .6 + c[2] * .1; let C = [...all].sort((a, b) => lum(a) - lum(b)).filter((_, i) => i % Math.ceil(all.length / 64) === 0).map(c => [...c]); while (C.length < 64) C.push([255, 220, 170]);
const near = c => { let m = 1e9, k = 0; C.forEach((q, i) => { const d = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (d < m) { m = d; k = i; } }); return [k, m]; };
for (let n = 0; n < 40; n++) { const s = C.map(() => [0, 0, 0, 0]); for (const c of all) { const q = s[near(c)[0]]; q[0] += c[0]; q[1] += c[1]; q[2] += c[2]; q[3]++; } C = C.map((c, i) => s[i][3] ? s[i].slice(0, 3).map(v => v / s[i][3]) : all[(i * 7919 + n * 31) % all.length]); }
C = C.map(c => c.map(Math.round)).sort((a, b) => lum(a) - lum(b));
let err = 0; const text = pix.map(p => { let s = ""; for (let i = 0; i < p.length; i += 3) { const [k, d] = near([p[i], p[i + 1], p[i + 2]]); err += d; s += LETTERS[k]; } return s; });
const pal = C.map(c => c.map(v => v.toString(16).padStart(2, "0")).join("")).join("");
const js = `(function(c,P,W,T){var t=innerWidth/innerHeight<.8,w=t?${SIZE[1][0]}:${SIZE[0][0]},h=t?${SIZE[1][1]}:${SIZE[0][1]},K=4,A="${LETTERS}",g=c.getContext("2d"),m=c.width=w*K,n=c.height=h*K,I=g.createImageData(m,n),D=I.data,s=t?T:W,x,y,i,j,k,a,b=new Float32Array(m*h*3),z=[];
function q(f){return[(1-f)*(1-f)*(1-f)/6,(4-6*f*f+3*f*f*f)/6,(1+3*f+3*f*f-3*f*f*f)/6,f*f*f/6]}for(i=0;i<K;i++)z.push(q((i+.5)/K));
for(y=0;y<h;y++)for(x=0;x<m;x++)for(i=0;i<4;i++){j=Math.max(0,Math.min(w-1,(x/K|0)+i-(x%K<K/2?2:1)));a=A.indexOf(s[y*w+j])*6;for(k=0;k<3;k++)b[(y*m+x)*3+k]+=z[(x+K/2)%K][i]*parseInt(P.substr(a+k*2,2),16)}
for(y=0;y<n;y++)for(x=0;x<m;x++){for(i=0;i<4;i++){j=Math.max(0,Math.min(h-1,(y/K|0)+i-(y%K<K/2?2:1)));for(k=0;k<3;k++)D[(y*m+x)*4+k]+=0;a=(j*m+x)*3;q[i]=[b[a],b[a+1],b[a+2]]}for(k=0;k<3;k++){for(a=0,i=0;i<4;i++)a+=z[(y+K/2)%K][i]*q[i][k];D[(y*m+x)*4+k]=a+Math.random()}D[(y*m+x)*4+3]=255*Math.min(1,y/n*14)}
g.putImageData(I,0,0);c.className=t?"tall":"wide"})(document.getElementById("soft"),"${pal}","${text[0]}","${text[1]}")`.replace("for(k=0;k<3;k++)D[(y*m+x)*4+k]+=0;", "").replace(/\n/g, "");
let html = fs.readFileSync(PAGE, "utf8").replace(/<canvas id="soft">[\s\S]*?<\/script>\n/, "");
html = html.replace("<canvas></canvas><canvas></canvas>", () => `<canvas id="soft"></canvas><script>${js}</script>\n<canvas></canvas><canvas></canvas>`); fs.writeFileSync(PAGE, html);
console.log("cells", text.map(t => t.length).join(" + "), "colour error", Math.sqrt(err / all.length / 3).toFixed(1), "of 255, script", (js.length / 1024).toFixed(1), "KB, page", (html.length / 1024).toFixed(1), "KB");
