// Without WebGL2: the name in lamps on a plain canvas, over the painted evening of the page.
export function paint(canvas, L) {
  const g = canvas.getContext("2d"), P = Math.min(devicePixelRatio || 1, 2), r = L.dot;
  canvas.width = L.W * P; canvas.height = L.H * P; g.setTransform(P, 0, 0, P, L.W / 2 * P, L.H * L.y * P);
  for (const [style, size] of [["rgba(255,232,206,.24)", .46], ["#fff8ee", .3]]) {
    g.fillStyle = style; for (const [x, y] of L.word.pts) { g.beginPath(); g.arc(x * r, -y * r, r * size, 0, 7); g.fill(); }
  }
}
