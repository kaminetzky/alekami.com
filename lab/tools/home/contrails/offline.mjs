// A WebGL2 context for node that only writes down what it is told. replay.m then draws it without a browser, one still at a time.
//   const o = offline(); const gl = o.gl; ... draw ...; o.snap("name"); ... o.run() returns { name: { w, h, rgba } }
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORK = process.env.CONTRAILS_WORK || path.join(os.tmpdir(), "contrails-offline");
fs.mkdirSync(WORK, { recursive: true });

// The numbers behind gl.NAMES come from the header of the system.
let CONST;
function constants() {
  if (CONST) return CONST; CONST = {};
  const sdk = execFileSync("xcrun", ["--show-sdk-path"], { encoding: "utf8" }).trim();
  const h = fs.readFileSync(sdk + "/System/Library/Frameworks/OpenGL.framework/Headers/gl3.h", "utf8");
  for (const m of h.matchAll(/#define GL_(\w+)\s+(0x[0-9A-Fa-f]+|\d+)\b/g)) CONST[m[1]] = Number(m[2]);
  return CONST;
}
function binary() {
  const src = path.join(HERE, "replay.m"), bin = path.join(WORK, "replay");
  if (!fs.existsSync(bin) || fs.statSync(bin).mtimeMs < fs.statSync(src).mtimeMs) execFileSync("clang", ["-O2", "-Wno-deprecated-declarations", "-framework", "Foundation", "-framework", "OpenGL", src, "-o", bin]);
  return bin;
}

export function offline() {
  const C = constants(), cmds = [], blobs = [], snaps = []; let ids = 0, bytes = 0, W = 0, H = 0;
  const pack = a => {
    if (Array.isArray(a)) a = new Float32Array(a);
    if (ArrayBuffer.isView(a)) { const b = Buffer.from(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); const at = bytes; blobs.push(b); bytes += b.length; const pad = (8 - bytes % 8) % 8; if (pad) { blobs.push(Buffer.alloc(pad)); bytes += pad; } return { at, n: b.length }; }
    return a && typeof a === "object" ? { o: a.o } : a === undefined ? null : a;
  };
  const say = (f, a, id) => cmds.push([f, ...a.map(pack), ...(id !== undefined ? [{ o: id }] : [])]);
  const gl = new Proxy({}, { get(_, k) {
    if (k in C) return C[k];
    if (k === "canvas") return { width: W, height: H };
    if (k === "drawingBufferWidth") return W; if (k === "drawingBufferHeight") return H;
    if (/^create/.test(k)) return (...a) => { const o = { o: ++ids }; say(k, a, o.o); return o; };
    if (k === "getUniformLocation") return (p, n) => { const o = { o: ++ids }; say(k, [p, n], o.o); return o; };
    if (k === "shaderSource") return (s, t) => say(k, [s, t.replace("#version 300 es", "#version 410 core")]);
    if (/^get(Shader|Program)Parameter$/.test(k)) return () => true;
    if (k === "getExtension") return n => /parallel/.test(n) ? null : {};
    if (k === "checkFramebufferStatus") return () => C.FRAMEBUFFER_COMPLETE;
    if (k === "isContextLost") return () => false;
    if (/^get|^is/.test(k)) return () => null;
    if (typeof k !== "string") return undefined;
    return (...a) => say(k, a);
  } });
  return {
    gl,
    size(w, h) { W = w; H = h; say("size", [w, h]); },
    snap(name) { const f = path.join(WORK, `snap-${process.pid}-${snaps.length}.rgba`); snaps.push({ name, f, w: W, h: H }); say("snap", [f]); },
    run() {
      const j = path.join(WORK, `cmds-${process.pid}.json`), b = path.join(WORK, `blob-${process.pid}.bin`);
      fs.writeFileSync(j, JSON.stringify(cmds)); fs.writeFileSync(b, Buffer.concat(blobs));
      execFileSync(binary(), [j, b], { stdio: ["ignore", "inherit", "inherit"] });
      const out = {}; for (const s of snaps) { const raw = fs.readFileSync(s.f), rgba = Buffer.alloc(raw.length), row = s.w * 4; for (let y = 0; y < s.h; y++) raw.copy(rgba, (s.h - 1 - y) * row, y * row, y * row + row); out[s.name] = { w: s.w, h: s.h, rgba }; fs.unlinkSync(s.f); }
      fs.unlinkSync(j); fs.unlinkSync(b); return out;
    },
  };
}

export function crop(p, x, y, w, h, zoom = 1) {
  const o = Buffer.alloc(w * zoom * h * zoom * 4);
  for (let j = 0; j < h * zoom; j++) for (let i = 0; i < w * zoom; i++) { const sx = Math.min(p.w - 1, Math.max(0, x + Math.floor(i / zoom))), sy = Math.min(p.h - 1, Math.max(0, y + Math.floor(j / zoom))); p.rgba.copy(o, (j * w * zoom + i) * 4, (sy * p.w + sx) * 4, (sy * p.w + sx) * 4 + 4); }
  return { w: w * zoom, h: h * zoom, rgba: o };
}
export function savePNG(p, file) {
  const T = savePNG.t ||= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n >>> 0; });
  const crc = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
  const raw = Buffer.alloc(p.h * (p.w * 3 + 1));
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4, o = y * (p.w * 3 + 1) + 1 + x * 3; raw[o] = p.rgba[i]; raw[o + 1] = p.rgba[i + 1]; raw[o + 2] = p.rgba[i + 2]; }
  const head = Buffer.alloc(13); head.writeUInt32BE(p.w, 0); head.writeUInt32BE(p.h, 4); head[8] = 8; head[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 4 })), chunk("IEND", Buffer.alloc(0))]));
}
