// Everything with lettering or a pattern, drawn once into one sheet of 2048 x 2048.
const HAND = '"Reenie Beanie", "Bradley Hand", "Segoe Print", "Marker Felt", cursive';
const FUT = 'Jost, Futura, "Century Gothic", "Avenir Next", sans-serif';
const TEAL = "#26807e", MUST = "#e2a63a", CORAL = "#e25c44", CREAM = "#f0e4ca", INK = "#22303a", SKY = "#9cc7bd";

export function drawArt(size) {
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const g = cv.getContext("2d"); g.scale(size / 2048, size / 2048);
  const at = (x, y, w, h, fn) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.fill(); };

  at(0, 0, 768, 768, (w, h) => { // the note
    g.fillStyle = "#fbf3dc"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(90,70,40,.05)"; g.fillRect(0, h * .5, w, 3);
    g.fillStyle = "#26323c"; g.textBaseline = "alphabetic";
    const line = (t, x, y, s, r) => { g.save(); g.translate(x, y); g.rotate(r); g.font = `${s}px ${HAND}`; g.lineWidth = 6; g.strokeStyle = g.fillStyle; g.lineJoin = "round"; const k = Math.min(1, 610 / g.measureText(t).width); g.scale(k, 1); g.fillText(t, 0, 0); g.strokeText(t, 0, 0); g.restore(); };
    line("Gone out.", 62, 232, 238, -.03);
    line("Back in", 74, 428, 238, -.02);
    line("a minute.", 66, 622, 238, -.035);
    g.strokeStyle = CORAL; g.lineWidth = 11; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(420, 700); g.bezierCurveTo(500, 672, 590, 706, 690, 672); g.stroke();
    g.beginPath(); g.moveTo(655, 648); g.lineTo(692, 672); g.lineTo(664, 708); g.stroke();
  });

  at(768, 0, 640, 896, (w, h) => { // the poster: a travel advertisement
    g.fillStyle = MUST; g.fillRect(0, 0, w, h);
    disc(430, 330, 190, CORAL);
    poly(TEAL, [0, 640], [0, 380], [250, 520], [640, 300], [640, 640]);
    poly("#1b5a60", [0, 640], [0, 560], [330, 430], [640, 600], [640, 640]);
    poly(CREAM, [96, 640], [96, 470], [186, 390], [276, 470], [276, 640]);
    poly(INK, [80, 478], [186, 374], [292, 478], [292, 500], [80, 500]);
    g.fillStyle = CORAL; g.fillRect(150, 540, 72, 100);
    poly(CREAM, [340, 150], [560, 96], [430, 212], [414, 172]);
    poly("#d9c9a4", [414, 172], [560, 96], [430, 212]);
    g.fillStyle = CREAM; g.fillRect(0, 640, w, 256);
    g.fillStyle = INK; g.textAlign = "left"; g.font = `700 188px ${FUT}`;
    const m = g.measureText("HERE").width; g.save(); g.translate(44, 806); g.scale(552 / m, 1); g.fillText("HERE", 0, 0); g.restore();
    g.font = `500 41px ${FUT}`; g.fillText("Four departures every hour", 48, 862, 548);
  });

  at(1408, 0, 640, 640, () => { // the clock face, hands are drawn by the ray
    g.fillStyle = "#f6edd8"; g.fillRect(0, 0, 640, 640); g.translate(320, 320);
    for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); g.fillStyle = INK; const b = i % 5 === 0; g.fillRect(b ? -5 : -2, -292, b ? 10 : 4, b ? 34 : 18); g.restore(); }
    g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `600 78px ${FUT}`;
    for (let n = 1; n <= 12; n++) { const a = n * Math.PI / 6; g.fillText(String(n), Math.sin(a) * 212, -Math.cos(a) * 212 + 5); }
  });

  at(4, 900, 1272, 632, (w, h) => { // the rug
    g.fillStyle = "#24606a"; g.fillRect(0, 0, w, h);
    const n = 8, s = 142, x0 = (w - n * s) / 2, y0 = (h - 4 * s) / 2; const cs = [CORAL, MUST, CREAM, SKY];
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * s, y = y0 + j * s, k = (i * 3 + j * 5 + (i * j) % 3) % 4, k2 = (k + 1 + (i + j) % 3) % 4, r = (i + 2 * j) % 4;
      g.save(); g.translate(x + s / 2, y + s / 2); g.rotate(r * Math.PI / 2); g.translate(-s / 2, -s / 2);
      g.beginPath(); g.rect(3, 3, s - 6, s - 6); g.clip();
      g.fillStyle = (i + j) % 2 ? "#26807e" : "#1f525c"; g.fillRect(0, 0, s, s);
      g.fillStyle = cs[k]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s - 6, 0, Math.PI / 2); g.fill();
      g.fillStyle = cs[k2]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s * .58, 0, Math.PI / 2); g.fill();
      g.fillStyle = "#1f525c"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s * .26, 0, Math.PI / 2); g.fill();
      g.restore();
    }
    g.strokeStyle = CREAM; g.lineWidth = 9; g.strokeRect(20, 18, w - 40, h - 36);
    g.globalCompositeOperation = "multiply"; g.fillStyle = "rgba(60,40,30,.07)"; for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);
  });

  at(1408, 660, 632, 108, () => { // spine of the book that lies down
    g.fillStyle = TEAL; g.fillRect(0, 0, 632, 108); g.fillStyle = CREAM; g.fillRect(24, 0, 8, 108); g.fillRect(600, 0, 8, 108);
    g.textBaseline = "middle"; g.font = `600 62px ${FUT}`; g.fillText("ROUND TRIPS", 60, 58, 400); g.fillStyle = MUST; g.fillText("VOL 1", 480, 58, 104);
  });

  at(1284, 900, 752, 588, (w, h) => { // small picture: a bird, facing one way
    g.fillStyle = SKY; g.fillRect(0, 0, w, h); poly(CREAM, [0, 588], [0, 470], [752, 400], [752, 588]);
    g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(330, 390); g.lineTo(316, 500); g.moveTo(400, 390); g.lineTo(404, 492); g.stroke();
    g.fillStyle = CORAL; g.beginPath(); g.moveTo(120, 220); g.bezierCurveTo(260, 200, 330, 130, 450, 150); g.bezierCurveTo(600, 170, 560, 400, 380, 400); g.bezierCurveTo(260, 400, 220, 300, 120, 220); g.fill();
    g.fillStyle = "#1b5a60"; g.beginPath(); g.moveTo(230, 262); g.bezierCurveTo(330, 210, 420, 240, 470, 300); g.bezierCurveTo(400, 370, 300, 350, 230, 262); g.fill();
    disc(500, 160, 72, CORAL); disc(522, 146, 13, CREAM); disc(524, 146, 7, INK); poly(MUST, [566, 134], [650, 160], [562, 186]);
  });
  return cv;
}

export async function fonts() {
  if (!document.fonts || !document.fonts.load) return;
  const all = Promise.all([document.fonts.load(`200px "Reenie Beanie"`, "Gone out. Back in a minute."), document.fonts.load(`700 180px Jost`, "HERE"), document.fonts.load(`600 80px Jost`, "123"), document.fonts.load(`500 40px Jost`, "abc")]);
  await all.catch(() => {});
}
