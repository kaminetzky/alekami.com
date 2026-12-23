# House rules for the lab

A collection of small websites at lab.alekami.com. Each one is a single idea taken as far as it will go. A visitor arrives from a link, on a phone or a laptop, and gives it five seconds. The bar is that they send it to a friend.

What the collection stands for: real physics and real computation happening live, facts that are exactly right (aviation above all), minimal interfaces, flat design, and pages that do not hog the machine. No clutter, no extra panels, little text on screen, nothing that looks like a template.

## Hard rules

1. **One folder.** A piece lives in `lab/public/<slug>/` with an `index.html` and whatever `.js`, `.css`, `.wgsl` or `.glsl` files it needs. Write only there, in `lab/notes/<slug>.md`, in `lab/tools/<slug>/` (generators and tests), and in your scratch folder. Never touch another piece, the main site, or git.
2. **Everything is computed.** No images, audio, video, fonts files, 3D models, libraries, frameworks, build steps, analytics, cookies or outside requests. The one exception is Google Fonts through a `<link>`, at most two families, with a fallback stack that still looks right. If you need data, compute it or write it by hand. Precomputed data (trained weights, search results) must come from a script you keep in `lab/tools/<slug>/` and stay under 2 MB.
3. **Original.** Never a recreation of an existing game, brand, artwork, film or website.
4. **It runs everywhere.** Current Chrome, Safari (Mac and iPhone) and Firefox. WebGL2 is the baseline. WebGPU is welcome as the better path, but without it the piece must still work in some good form. If neither exists, show something handsome and honest, never a blank page.
5. **Phone and laptop are equals.** 390x844 portrait, 844x390 landscape with a notch, 1440x900, and 2560x1440 all look designed. Touch, mouse and keyboard all work. Use `100dvh`, `viewport-fit=cover`, safe area insets, and `touch-action` where you take over gestures.
6. **It is light on its feet.** 60 frames a second on a recent laptop, 30 or more on an ordinary phone. Cap the pixel ratio, measure real frame times and lower the resolution or the work when they are slow. Stop every loop, worker and sound when the tab is hidden. Do no work when nothing changes. First paint under a second. If something takes longer, show progress as part of the piece.
7. **Sound** never starts before a gesture, always has a visible off switch, fades in and out, runs through a limiter, and never clips.
8. **Accessible.** `lang`, a real `<title>`, a meta description, one `h1` (it may be visually hidden), keyboard access and visible focus for every control, `aria-label` on canvases, text contrast of at least 4.5 to 1, and a calmer but complete version for `prefers-reduced-motion`.
9. **True.** Physics, mathematics, aviation, history and numbers must be right. Verify them with small Node scripts, not by memory. If something is simplified, it is simplified on purpose, and the notes say so. If a page says it simulates something, it really does.
10. **A way home.** One small, quiet link back to the collection (`href="../"`, with an `aria-label`), styled to belong to the piece and out of the way of it.
11. **Head tags.** `theme-color`, `og:title`, `og:description`, and an inline SVG data URI favicon made for this piece.

## Words

Every visible word is part of the design. Short, concrete, specific, correct, sometimes dry and funny. Say what a thing does.

- Never use em dashes, anywhere, including code comments.
- No exclamation marks, no "welcome", "immersive", "journey", "unleash", "delve", "seamless", "experience the".
- No "not X but Y", no "it is not just X", no triads of adjectives, no rhetorical questions as headings.
- No instructions longer than one line. A hint appears when it is needed and leaves when it has been used.
- The piece never talks about how it was made or about AI. A short "how this works" may exist behind a quiet link if the piece is better for it.

## Design

- Take the look from the subject's own world: its instruments, documents, materials, light and typography. If you could swap the subject and keep the design, start again.
- Avoid the looks that every generated page has: cream paper with a high contrast serif and a terracotta accent; near black with one neon accent; purple to blue gradients; glass cards; rounded cards with soft shadows; hairline broadsheet layouts; numbered section labels; small uppercase tracked eyebrow text above everything; monospace used as decoration; Inter, Space Grotesk, Playfair or Orbitron by default; generic particle fields; a centred hero with two buttons.
- One signature moment. Spend the boldness there and keep everything else quiet.
- The first frame must already be beautiful and must already explain itself. When nobody touches it, the piece performs on its own.
- Few controls. No walls of sliders. Prefer direct manipulation of the thing itself.
- Work in linear light, tone map, grade, and dither gradients so they never band. Sweat edges, antialiasing, and type.
- Motion has mass. Nothing pops in. Design the loading, idle, active, finished, resized and failed states.

## Things that go wrong

- Float render targets: iPhones may only render to half float and may not filter 32 bit float textures. Use RGBA16F, check `EXT_color_buffer_float` or `EXT_color_buffer_half_float`, check framebuffer completeness.
- Phones run out of memory: keep textures and buffers small there.
- Huge shaders freeze the page while compiling. Keep loops bounded by constants, compile early, use `KHR_parallel_shader_compile`, and show something while waiting.
- Simulations tied to the frame rate run twice as fast on a 120 Hz screen. Use a fixed time step with an accumulator and clamp the time after a pause.
- iPhone audio needs `resume()` inside a `click`, `touchend` or `keydown` handler.
- Resizing and rotating the phone must not lose state or stretch the picture.
- Garbage: reuse typed arrays inside loops.

## Looking at it

`lab/tools/look.mjs` opens a piece in headless Chrome with the real GPU, always muted, drives it, and saves screenshots, frame times, console problems and sound. Run it without arguments for the full list of options.

```
node lab/tools/look.mjs <slug> --at 0.3,1.5,4,8
node lab/tools/look.mjs <slug> --phone --at 1,5 --fps 3
node lab/tools/look.mjs <slug> --script /path/to/scenario.mjs --out /path/to/folder
node lab/tools/look.mjs <slug> --no-webgpu --reduced --at 3
```

It serves `lab/public` by itself, so no server is needed. Several people share the machine, so runs may wait a few seconds for a free slot, and frame rates can be lower than they would be alone. `page.listen(seconds, name)` in a scenario records what the page plays and draws a spectrogram, which is how to check sound without hearing it.

## Process

1. Decide what the piece is in one sentence, what the first frame looks like, what the signature moment is, and where the look comes from. Write that at the top of `lab/notes/<slug>.md`.
2. Get the core visual on screen early. Then look at it, name what is weak, fix it, and look again. Do this at least eight times. Look at stills of the motion, at the phone, at the edges, at the text.
3. Compare it with the best work of this kind you know of, not with the last version.
4. Test: laptop, big screen, phone upright and on its side, reduced motion, no WebGPU, slow CPU (`--slow 4`), resize while running, hide and show the tab, keyboard only, every control, five minutes of running.
5. Test the science with scripts and say in the notes what was checked and how.
6. Leave `lab/notes/<slug>.md` with the intent, how the code is organised, the tricks, what was verified, known limits and ideas not done, so that somebody else can pick it up.
