// node lab/tools/look.mjs one-room-universe --script lab/tools/one-room-universe/test-page.mjs
// Runs the real page code: throws, long random walks, and a pixel comparison of the mirror.
export default async (page) => {
  await page.waitFor("!!window.__room", 9000); await page.wait(1500);
  await page.eval("__room.quiet(); __room.run(false)");
  const throws = await page.eval(`(() => { const R = __room, y = R.you, out = {};
    const go = (name, x, z, s, yaw, pitch, secs) => { y.p[0] = x; y.p[2] = z; y.s = s; y.yaw = y.body = yaw; y.pitch = pitch; y.v[0] = y.v[1] = 0; for (let i = 0; i < 700; i++) R.step(1/120);
      const h = R.did.hit; R.throwPlane(); let t = 0, p = null; while (t < secs && R.did.hit === h) { R.step(1/120); t += 1/120; p = R.planes.find(q => q.mode === "fly") || p; }
      out[name] = { hit: R.did.hit > h, after: +t.toFixed(2), planeMirroredToYou: p ? p.s !== y.s : null, finite: R.planes.every(q => q.p.every(Number.isFinite)) }; };
    go("front door", 0, .62, 1, .13, 0, 12); go("front door, backwards", .2, -.4, 1, Math.PI, 0, 12); go("coral door", -.8, .1, 1, 1.57, 0, 12); go("coral door the other way, mirrored", .6, -.2, -1, -1.57, 0, 12); go("a wall", -1.4, 0, 1, 0, 0, 12); go("at the ceiling", 0, 0, 1, 0, 1.4, 12);
    return out; })()`);
  console.log(JSON.stringify(throws, null, 1));
  const walk = await page.eval(`(() => { const R = __room, y = R.you; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let out = 0, stuck = 0, nan = 0, sides = y.side, s0 = y.s, fronts = y.front; const n = 400;
    for (let k = 0; k < n; k++) { const yaw = rnd() * 6.283, x0 = y.p[0], z0 = y.p[2]; let went = 0; R.goal = { yaw, dist: 3 + rnd() * 3, stuck: 0 }; for (let i = 0; i < 240; i++) { R.step(1/60); went += Math.hypot(...y.v) / 60; if (Math.abs(y.p[0]) > 2.2001 || Math.abs(y.p[2]) > 2.3001) out++; if (!y.p.every(Number.isFinite) || !Number.isFinite(y.hat[0])) nan++; }
      // can he always leave where he stopped
      let free = 0; for (let a = 0; a < 8; a++) { const px = y.p[0], pz = y.p[2], ps = y.s, sd = y.side, fr = y.front; let m = 0; for (let i = 0; i < 30; i++) m += y.move(1/60, Math.sin(a * .785) * 1.5, -Math.cos(a * .785) * 1.5) / 60; if (m > .3) free++; y.p[0] = px; y.p[2] = pz; y.s = ps; y.side = sd; y.front = fr; y.v[0] = y.v[1] = 0; } if (free < 3) stuck++; }
    return { walks: n, minutes: +(n * 4 / 60).toFixed(0), outside: out, stuck, nan, sideDoor: y.side - sides, frontDoor: y.front - fronts, parityHolds: (y.s === s0) === ((y.side - sides) % 2 === 0) }; })()`);
  console.log(JSON.stringify(walk));
  const mirror = await page.eval(`(() => { const R = __room, y = R.you, g = R.gpu, gl = g.gl, W = 640, H = 400; g.size(W, H); R.planes.forEach(p => p.on = false);
    const shot = (x, z, s, yaw) => { y.p[0] = x; y.p[2] = z; y.s = s; y.yaw = y.body = yaw; y.pitch = 0; y.kick = 0; y.roll = 0; y.bob = 0; const f = R.frame; f(); const U = g.U; U[18*4+3] = 0; U[5*4+1] = -50; U[19*4+3] = 0; U[0] = W; U[1] = H; const a = new Uint8Array(W*H*4); g.draw(g.progs.view, g.first.fb, W, H); gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a); return a; };
    const cmp = (a, b, flip) => { let bad = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = (j*W+i)*4, q = (j*W+(flip ? W-1-i : i))*4; if (Math.abs(a[p]-b[q]) > 6 || Math.abs(a[p+1]-b[q+1]) > 6 || Math.abs(a[p+2]-b[q+2]) > 6) bad++; } return +(100*bad/(W*H)).toFixed(2); };
    // empty room: the mirrored walker's picture must be the left-right flip of the unmirrored one looking the same way in the room
    const a = shot(-.5, .6, 1, .4), b = shot(-.5, .6, -1, Math.PI - .4); g.w = g.h = 0;
    return { differentPixelsPercentIfFlipped: cmp(a, b, true), differentPixelsPercentIfNot: cmp(a, b, false) }; })()`);
  console.log(JSON.stringify(mirror));
};
