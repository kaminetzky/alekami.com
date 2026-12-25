// Learns the name, sends every mark on the way, then the sheet and the land. Runs once and is closed.
import { train, sheet } from "./net.js";
import { survey, heights, paint, HOURS } from "./land.js";
onmessage = ({ data }) => {
  if (data.paint) { // one strip of the land for one hour
    const { w, h, turn, rings, view, hour, id } = data.paint, H = heights(rings, turn), STRIP = 160;
    for (let x = 0; x < w; x += STRIP) {
      const wide = Math.min(STRIP, w - x), px = new Uint8ClampedArray(wide * h * 4);
      paint(px, wide, h, H, { ...view, centre: view.centre - x }, HOURS[hour]);
      postMessage({ strip: px, x, wide, h, hour, id, last: x + wide >= w }, [px.buffer]);
    }
    return;
  }
  const marks = [], kind = data.train, t = performance.now();
  train(kind, (i, w) => { marks[i] = w.slice(); postMessage({ mark: i, w: marks[i] }); });
  const s = sheet(marks); postMessage({ sheet: s, rings: survey(kind, s), ms: performance.now() - t });
};
