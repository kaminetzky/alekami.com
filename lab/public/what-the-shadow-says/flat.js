// The same tiles and the same light, drawn with a 2D canvas, for browsers without WebGL2.
export function createFlat(canvas) {
  const c = canvas.getContext('2d'), R = 0.52, SQUARE = [[-R, -R], [R, -R], [R, R], [-R, R]];
  let data = null, count = 0;
  return {
    setTiles(d, n) { data = d; count = n; },
    draw(f) {
      const W = canvas.width, H = canvas.height, m = f.cam.vp;
      const sky = c.createLinearGradient(0, H, W, 0);
      sky.addColorStop(0, '#e2e0ee'); sky.addColorStop(.5, '#f7f3ee'); sky.addColorStop(1, '#fbf7f0');
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      const put = (x, y, z, first) => {
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        const X = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * W, Y = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * H;
        first ? c.moveTo(X, Y) : c.lineTo(X, Y);
      };
      const all = (vx, vy, up) => {
        c.beginPath();
        for (let i = 0; i < count * 7; i += 7) for (let k = 0; k < 4; k++) put(data[i] + data[i + 2] * vx + SQUARE[k][0], data[i + 1] + data[i + 2] * vy + SQUARE[k][1], data[i + 2] * up, !k);
        c.fill();
      };
      c.fillStyle = '#5450a6'; all(f.v[0], f.v[1], 0);
      const g = l => Math.round(255 * Math.pow(Math.min(1, l), 1 / 2.2));
      if (count) c.fillStyle = `rgb(${g(data[4])},${g(data[5])},${g(data[6])})`;
      all(0, 0, 1);
    },
  };
}
