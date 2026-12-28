#!/usr/bin/env node
// Opens a page of the lab in headless Chrome (real GPU, always muted), drives it, and saves what it looks and sounds like.
// It serves lab/public itself, so no server has to be running. No dependencies: it speaks the DevTools protocol directly.
//
// usage: node lab/tools/look.mjs <slug | /path/?query | https://url> [options]
//
//   --at 1,3,6         seconds after load to take shots (default 3). More than one also makes a contact sheet.
//   --size 1440x900    viewport. Shortcuts: --phone (390x844), --landscape (phone on its side, with notch), --tablet, --big (2560x1440)
//   --dpr 2            device pixel ratio (default 1, phones 2)
//   --script file.mjs  default export async (page) => {...}: see the page object below. Runs instead of --at unless both are given.
//   --eval "expr"      evaluate in the page after the shots and print the JSON result (may await)
//   --fps 3            measure frame times for that many seconds
//   --slow 4           throttle the CPU by that factor
//   --reduced          prefers-reduced-motion     --light / --dark   prefers-color-scheme
//   --no-webgpu        hide WebGPU                --no-webgl         hide WebGL too
//   --no-fonts         block Google Fonts         --full             full page screenshots
//   --out dir          where files go (default: a folder per slug in the system temp directory)
//   --name x           prefix for the files       --png              PNG instead of JPEG
//   --logs             print every console message, not only warnings and errors
//   --timeout 120      give up after that many seconds
//   --wait 9           wait up to that many minutes for a turn (give your shell call a longer timeout than that)
//
// page object for --script:
//   await page.wait(ms)                       await page.shot("name")            await page.sheet(["a","b"], "name")
//   await page.eval("expr" | fn, ...args)     await page.fps(seconds)            await page.waitFor("expr", ms)
//   await page.click(x, y)                    await page.move(x, y)              await page.down(x, y) / page.up(x, y)
//   await page.drag([[x,y],[x,y],...], ms)    await page.wheel(dy, {x, y, times, gap, ctrl})
//   await page.tap(x, y)                      await page.swipe([[x,y],...], ms)  await page.pinch(cx, cy, from, to, ms)
//   await page.key("ArrowUp", holdMs)         await page.type("text")            await page.resize(w, h)
//   await page.hide() / page.show()           fakes the tab being hidden and shown again
//   await page.listen(seconds, "name")        records the page's own audio output: prints level, clipping and saves a spectrogram and a WAV
//   await page.goto("/other/")                page.width, page.height, page.out
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(process.env.LOOK_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), "../public"));      // LOOK_ROOT serves another folder
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SLOTS = 4; // how many of these may run at once on this machine
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- arguments
const argv = process.argv.slice(2), opt = {}, rest = [];
const FLAGS = new Set(["phone", "landscape", "tablet", "big", "reduced", "light", "dark", "no-webgpu", "no-webgl", "no-fonts", "full", "png", "logs"]);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) { rest.push(argv[i]); continue; }
  const k = argv[i].slice(2);
  opt[k] = FLAGS.has(k) ? true : argv[++i];
}
if (!rest[0]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 40).map(l => l.replace(/^\/\/ ?/, "")).join("\n")); process.exit(1); }
const target = rest[0];
const isUrl = /^https?:/.test(target);
const pathPart = isUrl ? new URL(target).pathname + new URL(target).search : target.startsWith("/") ? target : `/${target}/`;
const slug = (pathPart.split(/[/?]/).filter(Boolean)[0] || "index").replace(/[^\w-]/g, "_");
let [W, H] = (opt.size || (opt.phone ? "390x844" : opt.landscape ? "844x390" : opt.tablet ? "820x1180" : opt.big ? "2560x1440" : "1440x900")).split("x").map(Number);
const mobile = !!(opt.phone || opt.landscape || opt.tablet);
const dpr = Number(opt.dpr || (mobile ? 2 : 1));
const OUT = path.resolve(opt.out || path.join(os.tmpdir(), "look", slug));
fs.mkdirSync(OUT, { recursive: true });
const prefix = opt.name ? opt.name + "-" : "";
const EXT = opt.png ? "png" : "jpg";

// ---------- a tiny static server for lab/public
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".wasm": "application/wasm", ".wgsl": "text/plain; charset=utf-8", ".glsl": "text/plain; charset=utf-8", ".bin": "application/octet-stream", ".txt": "text/plain; charset=utf-8", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
const server = http.createServer((req, res) => {
  let p = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split("?")[0])));
  if (!p.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    if (fs.statSync(p).isDirectory()) {
      if (!req.url.split("?")[0].endsWith("/")) { res.writeHead(301, { Location: req.url.split("?")[0] + "/" }).end(); return; }
      p = path.join(p, "index.html");
    }
    const body = fs.readFileSync(p);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream", "Cache-Control": "no-store" }).end(body);
  } catch { res.writeHead(404, { "Content-Type": "text/plain" }).end("not found"); }
});

// ---------- only a few browsers at a time, so measurements stay honest
const slotDir = path.join(os.tmpdir(), "look-slots");
fs.mkdirSync(slotDir, { recursive: true });
let slotFile = null, quiet = null;
async function takeSlot() {
  // An optional local rule for this computer (quiet hours), see quiet.local.mjs. Without that file, only the number of browsers is limited.
  const local = path.join(path.dirname(fileURLToPath(import.meta.url)), "quiet.local.mjs");
  if (fs.existsSync(local)) {
    const q = await import(pathToFileURL(local).href);
    if (q.night()) { if (!await q.turn(pathPart.split(/[/?]/).filter(Boolean).slice(0, 2).join("-").replace(/[^\w-]/g, "_") || slug, Number(opt.wait || 1.6))) process.exit(75); quiet = q; return; }
  }
  const t0 = Date.now(); let told = false;
  for (;;) {
    for (let i = 0; i < SLOTS; i++) {
      const f = path.join(slotDir, "slot-" + i);
      try { fs.writeFileSync(f, String(process.pid), { flag: "wx" }); slotFile = f; return; } catch {}
      try { process.kill(Number(fs.readFileSync(f, "utf8")), 0); } catch (e) { if (e.code === "ESRCH") try { fs.unlinkSync(f); } catch {} }
    }
    if (!told && Date.now() - t0 > 8000) { told = true; console.log("(waiting for a free browser slot)"); }
    await sleep(200 + Math.random() * 200);
  }
}

// ---------- DevTools protocol
class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.waiting = new Map(); this.handlers = [];
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id) { const w = this.waiting.get(m.id); this.waiting.delete(m.id); if (w) m.error ? w[1](new Error(`${w[2]}: ${m.error.message}`)) : w[0](m.result); }
      else for (const h of this.handlers) h(m.method, m.params, m.sessionId);
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((ok, no) => { this.waiting.set(id, [ok, no, method]); this.ws.send(JSON.stringify({ id, method, params, sessionId })); });
  }
}

const KEYS = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27, Tab: 9, Backspace: 8, Delete: 46, Home: 36, End: 35, PageUp: 33, PageDown: 34, Shift: 16, Control: 17, Alt: 18 };
function keyInfo(k) {
  if (k === " " || k === "Space") return { key: " ", code: "Space", windowsVirtualKeyCode: 32, text: " " };
  if (KEYS[k]) return { key: k, code: k, windowsVirtualKeyCode: KEYS[k], ...(k === "Enter" ? { text: "\r" } : {}) };
  const up = k.toUpperCase();
  return { key: k, code: /[a-z]/i.test(k) ? "Key" + up : /\d/.test(k) ? "Digit" + k : "", windowsVirtualKeyCode: up.charCodeAt(0), text: k };
}

// Injected before the page's own scripts: a tap on the audio output, so sound can be recorded and looked at.
const TAP = `(() => {
  if (!window.AudioNode) return;
  const connect = AudioNode.prototype.connect, taps = new WeakMap();
  window.__rec = { on: false, l: [], r: [], rate: 0 };
  AudioNode.prototype.connect = function (dest, ...a) {
    if (!(dest instanceof AudioDestinationNode) || dest.context instanceof OfflineAudioContext) return connect.call(this, dest, ...a);
    let tap = taps.get(dest.context);
    if (!tap) {
      const c = dest.context; tap = c.createGain(); taps.set(c, tap); connect.call(tap, dest);
      const sp = c.createScriptProcessor(4096, 2, 2); window.__keep = (window.__keep || []).concat(sp);
      sp.onaudioprocess = e => { if (!__rec.on) return; __rec.rate = c.sampleRate; __rec.l.push(e.inputBuffer.getChannelData(0).slice()); __rec.r.push(e.inputBuffer.getChannelData(1).slice()); };
      connect.call(tap, sp); connect.call(sp, dest);
    }
    connect.call(this, tap, ...a); return dest;
  };
})();`;
const NOGPU = `Object.defineProperty(Navigator.prototype, "gpu", { get: () => undefined, configurable: true });`;
const NOGL = `{ const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }`;

let chrome, tmp, finished = false;
function cleanup() {
  if (finished) return; finished = true;
  try { chrome?.kill("SIGKILL"); } catch {}
  try { server.close(); } catch {}
  if (slotFile) try { fs.unlinkSync(slotFile); } catch {}
  quiet?.release();
  if (tmp) for (let i = 0; i < 3; i++) try { fs.rmSync(tmp, { recursive: true, force: true }); break; } catch {}
}
process.on("exit", cleanup);
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => { cleanup(); process.exit(1); });

const problems = [], says = [], hosts = new Set(); let files = 0, bytes = 0;

async function main() {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://localhost:${server.address().port}`;
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "look-chrome-"));
  chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${tmp}`, "--mute-audio", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--disable-background-networking", "--disable-component-update", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--hide-scrollbars", "--force-color-profile=srgb", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu", "--disk-cache-size=1", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
  let port;
  for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { port = fs.readFileSync(path.join(tmp, "DevToolsActivePort"), "utf8").split("\n"); } catch {} }
  if (!port) throw new Error("Chrome did not start");
  const ws = new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error("no DevTools connection")); });
  const cdp = new CDP(ws);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId: S } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const send = (m, p) => cdp.send(m, p, S);
  let loaded = null;
  const arg = a => a.value !== undefined ? (typeof a.value === "object" ? JSON.stringify(a.value) : String(a.value)) : a.description || a.type;
  cdp.handlers.push((m, p, s) => {
    const from = s && s !== S ? "[worker] " : "";
    if (m === "Runtime.consoleAPICalled") {
      const text = from + `console.${p.type}: ` + p.args.map(arg).join(" ").slice(0, 1200);
      if (p.type === "error" || p.type === "warning" || p.type === "assert") problems.push(text); else says.push(text);
    } else if (m === "Runtime.exceptionThrown") {
      const d = p.exceptionDetails; problems.push(from + "exception: " + (d.exception?.description || d.text) + ` (${(d.url || "").replace(base, "")}:${d.lineNumber + 1})`);
    } else if (m === "Log.entryAdded" && (p.entry.level === "error" || p.entry.level === "warning") && !/ScriptProcessorNode/.test(p.entry.text)) problems.push(from + `${p.entry.source} ${p.entry.level}: ${p.entry.text} ${(p.entry.url || "").replace(base, "")}`);
    else if (m === "Network.requestWillBeSent" && s === S) { try { const u = new URL(p.request.url); if (/^http/.test(u.protocol) && u.origin !== base) hosts.add(u.host); } catch {} }
    else if (m === "Network.loadingFinished") { files++; bytes += p.encodedDataLength; }
    else if (m === "Page.loadEventFired") loaded?.();
    else if (m === "Target.attachedToTarget" && p.sessionId !== S) cdp.send("Runtime.enable", {}, p.sessionId).catch(() => {});
    else if (m === "Inspector.targetCrashed") problems.push("THE PAGE CRASHED");
  });
  await Promise.all([send("Page.enable"), send("Runtime.enable"), send("Network.enable"), send("Log.enable"), send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true })]);
  const metrics = () => send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: dpr, mobile, screenWidth: W, screenHeight: H });
  await metrics();
  if (mobile) {
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36" });
  }
  if (opt.landscape) await send("Emulation.setSafeAreaInsetsOverride", { insets: { left: 59, right: 59, top: 0, bottom: 21 } }).catch(() => {});
  const features = [];
  if (opt.reduced) features.push({ name: "prefers-reduced-motion", value: "reduce" });
  if (opt.light || opt.dark) features.push({ name: "prefers-color-scheme", value: opt.dark ? "dark" : "light" });
  if (features.length) await send("Emulation.setEmulatedMedia", { features });
  if (opt.slow) await send("Emulation.setCPUThrottlingRate", { rate: Number(opt.slow) });
  if (opt["no-fonts"]) await send("Network.setBlockedURLs", { urls: ["*fonts.googleapis.com*", "*fonts.gstatic.com*"] });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: TAP + (opt["no-webgpu"] || opt["no-webgl"] ? NOGPU : "") + (opt["no-webgl"] ? NOGL : "") });

  const saved = {};
  const page = {
    get width() { return W; }, get height() { return H; }, out: OUT, cdp: send, wait: sleep,
    async goto(p) {
      const done = new Promise(r => { loaded = r; });
      const t0 = Date.now();
      const r = await send("Page.navigate", { url: /^https?:/.test(p) ? p : base + p });
      if (r.errorText) throw new Error("navigation failed: " + r.errorText);
      await Promise.race([done, sleep(20000)]);
      page.loadMs = Date.now() - t0;
    },
    async eval(f, ...args) {
      // A function is called with the arguments. A single expression may be or contain a promise. Several statements need their own await.
      const expression = typeof f === "function" ? `(${f})(${args.map(a => JSON.stringify(a)).join(",")})` : /;/.test(f) ? f : `(async () => (${f}))()`;
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: false, replMode: typeof f !== "function" && /;/.test(f) });
      if (r.exceptionDetails) throw new Error("eval: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async waitFor(expr, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.eval(expr).catch(() => false)) return true; await sleep(100); } console.log(`(gave up waiting for ${expr})`); return false; },
    async shot(name) {
      const p = { format: opt.png ? "png" : "jpeg", ...(opt.png ? {} : { quality: 88 }), ...(opt.full ? { captureBeyondViewport: true } : {}) };
      if (opt.full) { const m = await send("Page.getLayoutMetrics"); p.clip = { x: 0, y: 0, width: m.cssContentSize.width, height: Math.min(m.cssContentSize.height, 12000), scale: 1 }; }
      const { data } = await Promise.race([send("Page.captureScreenshot", p), sleep(30000).then(() => { throw new Error("screenshot timed out: the page is blocking the main thread or the GPU"); })]);
      const f = path.join(OUT, `${prefix}${name}.${EXT}`); fs.writeFileSync(f, Buffer.from(data, "base64")); saved[name] = f; console.log("shot   ", f); return f;
    },
    async sheet(names, name = "sheet") {
      const list = names || Object.keys(saved), imgs = list.map(n => ({ n, src: `data:image/${opt.png ? "png" : "jpeg"};base64,` + fs.readFileSync(saved[n]).toString("base64") }));
      const cols = W > H ? (list.length <= 4 ? 2 : 3) : Math.min(5, list.length), tw = W > H ? Math.floor(1560 / cols) : Math.min(330, Math.floor(1560 / cols)), th = Math.round(tw * H / W);
      const rows = Math.ceil(list.length / cols), w = cols * (tw + 8) + 8, h = rows * (th + 26) + 8;
      const html = `<body style="margin:0;background:#888;font:13px sans-serif;display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:4px 8px;padding:8px;color:#000">` + imgs.map(i => `<div>${i.n}<br><img src="${i.src}" width="${tw}" height="${th}"></div>`).join("");
      const t = await cdp.send("Target.createTarget", { url: "about:blank" }), a = await cdp.send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }, a.sessionId);
      const { frameTree } = await cdp.send("Page.getFrameTree", {}, a.sessionId);
      await cdp.send("Page.setDocumentContent", { frameId: frameTree.frame.id, html }, a.sessionId); await sleep(300);
      const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 88 }, a.sessionId);
      await cdp.send("Target.closeTarget", { targetId: t.targetId });
      const f = path.join(OUT, `${prefix}${name}.jpg`); fs.writeFileSync(f, Buffer.from(data, "base64")); console.log("sheet  ", f); return f;
    },
    move: (x, y) => send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }),
    down: (x, y) => send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 }),
    up: (x, y) => send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 }),
    async click(x, y) { await page.move(x, y); await sleep(30); await page.down(x, y); await sleep(50); await page.up(x, y); },
    async drag(pts, ms = 500) {
      await page.move(...pts[0]); await page.down(...pts[0]);
      for (const [x, y] of along(pts, Math.max(4, Math.round(ms / 16)))) { await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "left", buttons: 1 }); await sleep(12); }
      await page.up(...pts[pts.length - 1]);
    },
    async wheel(dy, o = {}) { for (let i = 0; i < (o.times || 1); i++) { await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: o.x ?? W / 2, y: o.y ?? H / 2, deltaX: o.dx || 0, deltaY: dy, modifiers: o.ctrl ? 2 : 0 }); await sleep(o.gap ?? 30); } },
    async tap(x, y) { await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await sleep(60); await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); },
    async swipe(pts, ms = 400) {
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
      for (const [x, y] of along(pts, Math.max(4, Math.round(ms / 16)))) { await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] }); await sleep(12); }
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    },
    async pinch(cx, cy, from, to, ms = 500) {
      const at = d => [{ x: cx - d / 2, y: cy, id: 0 }, { x: cx + d / 2, y: cy, id: 1 }], n = Math.max(6, Math.round(ms / 16));
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
      for (let i = 1; i <= n; i++) { await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(from + (to - from) * i / n) }); await sleep(12); }
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    },
    async key(k, hold = 40) { const i = keyInfo(k); await send("Input.dispatchKeyEvent", { type: i.text ? "keyDown" : "rawKeyDown", ...i }); await sleep(hold); await send("Input.dispatchKeyEvent", { type: "keyUp", ...i, text: undefined }); },
    async type(t, gap = 40) { for (const c of t) { await page.key(c, 15); await sleep(gap); } },
    async resize(w, h) { W = w; H = h; await metrics(); await sleep(150); },
    hide: () => page.eval(`Object.defineProperty(document,"hidden",{value:true,configurable:true});Object.defineProperty(document,"visibilityState",{value:"hidden",configurable:true});document.dispatchEvent(new Event("visibilitychange",{bubbles:true}))`),
    show: () => page.eval(`Object.defineProperty(document,"hidden",{value:false,configurable:true});Object.defineProperty(document,"visibilityState",{value:"visible",configurable:true});document.dispatchEvent(new Event("visibilitychange",{bubbles:true}))`),
    async fps(s = 3) {
      const t = await page.eval(ms => new Promise(r => { const t = []; let s; requestAnimationFrame(function f(n) { s ??= n; t.push(n); n - s < ms ? requestAnimationFrame(f) : r(t); }); }), s * 1000);
      const d = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b), mean = d.reduce((a, b) => a + b, 0) / d.length;
      const r = { fps: +(1000 / mean).toFixed(1), p95ms: +d[Math.floor(d.length * .95)].toFixed(1), worstMs: +d[d.length - 1].toFixed(1), over34ms: d.filter(v => v > 34).length, frames: d.length };
      console.log("fps    ", JSON.stringify(r)); return r;
    },
    async listen(s = 5, name = "sound") {
      await page.eval(`__rec.l=[];__rec.r=[];__rec.on=true`); await sleep(s * 1000);
      const r = await page.eval(LISTEN);
      if (!r) { console.log("sound   nothing was connected to the audio output"); return null; }
      const png = path.join(OUT, `${prefix}${name}-spectrogram.png`); fs.writeFileSync(png, Buffer.from(r.image.split(",")[1], "base64"));
      const pcm = Buffer.from(r.pcm, "base64"), head = Buffer.alloc(44); head.write("RIFF", 0); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(r.rate, 24); head.writeUInt32LE(r.rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
      const wav = path.join(OUT, `${prefix}${name}.wav`); fs.writeFileSync(wav, Buffer.concat([head, pcm]));
      const info = { seconds: r.seconds, peakDb: r.peakDb, rmsDb: r.rmsDb, clippedSamples: r.clipped, loudestHz: r.top, spectrogram: png, wav }; console.log("sound  ", JSON.stringify(info)); return info;
    },
  };

  await page.goto(isUrl ? target : pathPart);
  if (opt.script) { const mod = await import(pathToFileURL(path.resolve(opt.script)).href); await mod.default(page); }
  if (opt.at || !opt.script) {
    const t0 = Date.now(), names = [];
    for (const s of String(opt.at || 3).split(",").map(Number)) { await sleep(Math.max(0, s * 1000 - (Date.now() - t0))); names.push(`${s}s${opt.phone ? "-phone" : opt.landscape ? "-landscape" : opt.tablet ? "-tablet" : opt.big ? "-big" : ""}`); await page.shot(names[names.length - 1]); }
    if (names.length > 1) await page.sheet(names, "sheet" + (opt.phone ? "-phone" : opt.landscape ? "-landscape" : ""));
  }
  if (opt.fps) await page.fps(Number(opt.fps));
  if (opt.eval) console.log("eval   ", JSON.stringify(await page.eval(opt.eval), null, 1));
  console.log(`page    ${isUrl ? target : pathPart} at ${W}x${H} @${dpr}, loaded in ${page.loadMs} ms, ${files} files, ${(bytes / 1024).toFixed(0)} KB${hosts.size ? ", outside hosts: " + [...hosts].join(", ") : ""}`);
  const l = os.loadavg()[0], n = os.cpus().length;      // a page that adapts to a slow computer looks worse here than for a visitor
  if (l > n * 1.3) console.log(`machine busy with other work (load ${l.toFixed(0)} on ${n} cores): frame times and automatic quality steps in this run are worse than for a visitor. Do not tune the page to them, look again later if it matters.`);
}

function along(pts, n) { // n points spread evenly along a polyline
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const out = [], total = L[L.length - 1] || 1; let k = 1;
  for (let i = 1; i <= n; i++) { const d = total * i / n; while (k < pts.length - 1 && L[k] < d) k++; const f = (d - L[k - 1]) / ((L[k] - L[k - 1]) || 1); out.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f]); }
  return out;
}

// Runs in the page: turns the recording into numbers, a log frequency spectrogram and 16 bit PCM.
const LISTEN = `(() => {
  const R = __rec; R.on = false; if (!R.l.length) return null;
  const n = R.l.length * 4096, L = new Float32Array(n), Q = new Float32Array(n);
  R.l.forEach((c, i) => L.set(c, i * 4096)); R.r.forEach((c, i) => Q.set(c, i * 4096));
  let peak = 0, sum = 0, clipped = 0; for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(Q[i])); if (a > peak) peak = a; if (a >= .999) clipped++; sum += (L[i] * L[i] + Q[i] * Q[i]) / 2; }
  const N = 4096, w = 1200, h = 420, re = new Float32Array(N), im = new Float32Array(N), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
  const fft = () => { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= N; s <<= 1) { const a = -2 * Math.PI / s, cr = Math.cos(a), ci = Math.sin(a); for (let i = 0; i < N; i += s) { let xr = 1, xi = 0; for (let k = 0; k < s / 2; k++) { const p = i + k, q = p + s / 2, tr = re[q] * xr - im[q] * xi, ti = re[q] * xi + im[q] * xr; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const t = xr * cr - xi * ci; xi = xr * ci + xi * cr; xr = t; } } } };
  const c = document.createElement("canvas"); c.width = w + 60; c.height = h + 100; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
  const im2 = g.createImageData(w, h), f0 = 40, f1 = Math.min(18000, R.rate / 2), avg = new Float64Array(N / 2);
  for (let x = 0; x < w; x++) { const o = Math.max(0, Math.min(n - N, Math.floor(x / w * n - N / 2))); for (let i = 0; i < N; i++) { re[i] = (L[o + i] + Q[o + i]) * .5 * win[i]; im[i] = 0; } fft();
    for (let i = 0; i < N / 2; i++) avg[i] += re[i] * re[i] + im[i] * im[i];
    for (let y = 0; y < h; y++) { const f = f0 * Math.pow(f1 / f0, 1 - y / h), b = Math.min(N / 2 - 1, Math.max(1, Math.round(f * N / R.rate))), m = Math.hypot(re[b], im[b]) / (N / 4), db = 20 * Math.log10(m + 1e-9), v = Math.max(0, Math.min(1, (db + 100) / 90)), p = (y * w + x) * 4; im2.data[p] = 255 * Math.min(1, v * 2); im2.data[p + 1] = 255 * Math.max(0, v * 2 - .8); im2.data[p + 2] = 255 * (v < .5 ? v * 1.2 : 1.2 - v); im2.data[p + 3] = 255; } }
  g.putImageData(im2, 60, 0); g.fillStyle = "#fff"; g.font = "11px sans-serif"; for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const y = h * (1 - Math.log(f / f0) / Math.log(f1 / f0)); g.fillText(f >= 1000 ? f / 1000 + " kHz" : f + " Hz", 6, y + 4); }
  g.fillStyle = "#7cf"; for (let x = 0; x < w; x++) { let a = 0; const s = Math.floor(n / w); for (let i = x * s; i < (x + 1) * s; i++) a = Math.max(a, Math.abs(L[i])); g.fillRect(60 + x, h + 50 - a * 45, 1, Math.max(1, a * 90)); }
  const top = [...avg.keys()].sort((a, b) => avg[b] - avg[a]).slice(0, 5).map(b => Math.round(b * R.rate / N));
  const pcm = new Int16Array(n * 2); for (let i = 0; i < n; i++) { pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, Q[i])) * 32767; }
  const u = new Uint8Array(pcm.buffer); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return { seconds: +(n / R.rate).toFixed(2), rate: R.rate, peakDb: +(20 * Math.log10(peak + 1e-9)).toFixed(1), rmsDb: +(10 * Math.log10(sum / n + 1e-12)).toFixed(1), clipped, top, image: c.toDataURL("image/png"), pcm: btoa(s) };
})()`;

let limit = Number(opt.timeout || 120) * 1000;
let code = 0;
// The clock starts when it is our turn. During quiet hours a run may last a minute and a half at most.
await takeSlot();
if (quiet) limit = Math.min(limit, 90e3);
try { await Promise.race([main(), sleep(limit).then(() => { throw new Error(`gave up after ${limit / 1000} s`); })]); }
catch (e) { console.log("FAILED ", e.message); code = 1; }
if (opt.logs) says.slice(0, 60).forEach(t => console.log("  " + t));
const seen = new Map(); problems.forEach(p => seen.set(p, (seen.get(p) || 0) + 1));
console.log(seen.size ? `console  ${problems.length} problems` : "console  clean");
[...seen].slice(0, 25).forEach(([p, n]) => console.log("  " + (n > 1 ? `(x${n}) ` : "") + p));
cleanup();
process.exit(code);
