// Learns the name and sends every mark on the way, or paints the land strip by strip. Closed as soon as it is done.
import { train } from "./net.js";
import { paint, HOURS } from "./land.js";
onmessage = ({ data }) => {
  if (data.train) { const t = performance.now(); train(data.train, (i, w) => postMessage({ mark: i, w: w.slice() })); postMessage({ ms: performance.now() - t }); return; }
  const { w, h, ground, view, hour, id, part, of } = data, STRIP = 160;
  for (let x = part * STRIP; x < w; x += STRIP * of) {
    const wide = Math.min(STRIP, w - x), px = new Uint8ClampedArray(wide * h * 4); paint(px, wide, h, ground, { ...view, centre: view.centre - x }, HOURS[hour]);
    const foot = [0, 0, 0]; for (let i = (h - 1) * wide * 4; i < px.length; i += 4) for (let k = 0; k < 3; k++) foot[k] += px[i + k] / w; // the colour of the last row, for the bars of an iPhone
    postMessage({ strip: px, x, wide, h, hour, id, foot }, [px.buffer]);
  }
  postMessage({ id, hour, end: true });
};
