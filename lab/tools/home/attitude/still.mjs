// Attitudes, posed one by one with reduced motion on: run with --reduced.   node lab/tools/look.mjs /home/attitude/ --reduced --script lab/tools/home/attitude/still.mjs --wait 9 --png
const POSES = { first: [20, 0], level: [0, 0], turn: [15.35, 0], up60: [10, 58], down45: [-8, -44], up88: [30, 88], inverted: [168, -6], knife: [90, 0] };
export default async page => {
  const pose = async (name, b, p) => { await page.eval(`ATTITUDE.set(${b}, ${p})`); await page.wait(40); await page.shot(name); };
  for (const [n, a] of Object.entries(POSES)) await pose(n, ...a);
  await page.sheet(Object.keys(POSES), "poses");
  const small = [];
  for (const [w, h] of [[390, 844], [390, 664], [844, 390], [667, 331], [360, 640], [768, 1024], [1000, 1060], [2560, 1440], [3440, 1440], [1024, 768]]) { await page.resize(w, h); await page.wait(200); for (const n of ["turn", "level"]) { const m = `${w}x${h}-${n}`; await pose(m, ...POSES[n]); small.push(m); } }
  await page.sheet(small, "sizes");
};
