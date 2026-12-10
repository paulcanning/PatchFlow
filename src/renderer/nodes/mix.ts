import * as THREE from 'three'
import { blit, clock, renderOutput, renderer } from '../engine/gl'
import { shaderNode } from '../engine/node'
import { DEFAULT_CORNERS, convex, warpMatrix } from '../engine/warp'
import { recordingAudio } from './audio'
import { startPlayers } from '../engine/transport'
import { shareStream, showQR, viewers } from '../lan'
import { AVNode, register, type ShaderNode } from '../engine/node'
import { adaptTransition } from '../engine/glt'
import { GL_TRANSITIONS } from './gl-transitions'

class Blend extends shaderNode({
  type: 'mix/Blend',
  textures: ['a', 'b'],
  params: { opacity: [1, 0, 1] },
  // mask: a shown only where b is solid (alpha) / bright; b is the stencil
  combos: { mode: ['mix', 'add', 'screen', 'multiply', 'difference', 'over', 'mask', 'mask by brightness'] },
  frag: /* glsl */ `
void main() {
  vec4 A = texture2D(a, vUv), B = texture2D(b, vUv);
  vec3 c = mode < 0.5 ? B.rgb : mode < 1.5 ? A.rgb + B.rgb : mode < 2.5 ? 1.0 - (1.0 - A.rgb) * (1.0 - B.rgb)
         : mode < 3.5 ? A.rgb * B.rgb : mode < 4.5 ? abs(A.rgb - B.rgb) : B.rgb;
  float k = clamp(opacity, 0.0, 1.0);
  if (mode > 5.5) { gl_FragColor = A * mix(1.0, mode < 6.5 ? B.a : luma(B.rgb), k); return; }
  // over: b layered on a. Images are premultiplied, so b's colour already carries its alpha: add it, and let a show
  // through by what b leaves uncovered (multiplying b by its alpha again darkened soft / semi-transparent parts)
  if (mode > 4.5) { vec4 top = B * k; gl_FragColor = top + A * (1.0 - top.a); return; }
  gl_FragColor = vec4(mix(A.rgb, c, k), max(A.a, B.a * k));
}`
}) {
  idleInputs() {
    return this.param('opacity') <= 0 ? ['b'] : []
  }
}
register(Blend)

// Transitions from picture A to picture B, shared by Crossfade (driven by its `fade`) and Switcher (played over
// `time` when `select` changes). Each node defines A(uv) and B(uv); f is the progress 0 → 1.
const BUILT_IN_STYLES = ['mix', 'additive', 'wipe right', 'wipe up', 'wipe diagonal', 'luma wipe', 'dissolve', 'iris', 'diamond', 'clock', 'blinds', 'blocks', 'slide', 'push up', 'slices', 'slices vertical', 'zoom', 'pixelate', 'ripple', 'swirl', 'burn']
// from gl-transitions (see gl-transitions.ts): [its name, the name in the menu, settings that differ from its defaults]
const LIBRARY: [string, string, Record<string, any>?][] = [
  ['FadeColor', 'dip to black'], ['FadeColor', 'dip to white', { color: [1, 1, 1, 1] }], ['FlashFade', 'flash'], ['CrossZoom', 'cross zoom'],
  ['WhipPan', 'whip pan'], ['WhipSpin', 'whip spin'], ['DirectionalWarp', 'warp wipe'], ['WarpSpeed', 'warp speed'], ['SpeedLines', 'speed lines'],
  ['Cube', 'cube'], ['InsideCube', 'inside cube'], ['BookFlip', 'book flip'], ['InvertedPageCurl', 'page curl'], ['Doorway', 'doorway'],
  ['Swap', 'swap'], ['Globe', 'globe'], ['Fold', 'fold'], ['PaperTear', 'paper tear'], ['StrobeToss', 'photo toss'],
  ['GlitchMemories', 'glitch'], ['GlitchDisplace', 'glitch displace'], ['StripDatamoshGlitch', 'datamosh'], ['BadBytes', 'bad bytes'],
  ['VhsTracking', 'vhs tracking'], ['TvRoll', 'tv roll'], ['TvTurnOff', 'tv off'], ['StaticFade', 'static'], ['SplitFlap', 'split flap'],
  ['Morph', 'morph'], ['InkBleed', 'ink bleed'], ['WaterDrop', 'water drop'], ['DoomMelt', 'melt'], ['FilmBurn', 'film burn'],
  ['LightningFlash', 'lightning'], ['Shatter', 'shatter'], ['Wormhole', 'wormhole'], ['GravityLens', 'black hole'], ['Tunnel', 'tunnel'],
  ['PowerKaleido', 'kaleidoscope'], ['CodeRain', 'code rain'], ['Hexagonalize', 'hexagons'], ['LedWall', 'led wall'], ['Halftone', 'halftone'],
  ['HeartWipe', 'heart'], ['StarWipe', 'star'], ['Pinwheel', 'pinwheel'], ['PolkaDotsCurtain', 'polka dots']
]
export const TRANSITIONS = [...BUILT_IN_STYLES, ...LIBRARY.map((l) => l[1])]
// each library style is compiled only when picked: its code sits behind #if GLT == n, and GLT is set on the material
const LIBRARY_GLSL = LIBRARY.map(([name, , over], i) => {
  const t = GL_TRANSITIONS.find((x) => x.name === name)
  const params = Object.fromEntries(Object.entries(t.params).map(([k, p]) => [k, { ...p, default: over?.[k] ?? p.default }]))
  return `#if GLT == ${i + 1}\n${adaptTransition(t.glsl, params, 'g_')}\n#endif`
}).join('\n')
/** Point the node's shader at its style: 0 for the built-in ones, n for the nth library one (compiled once, then cached). */
function pickStyle(n: ShaderNode) {
  const m = n.passes[0].mat, k = Math.max(0, TRANSITIONS.indexOf(n.w.style.value) - BUILT_IN_STYLES.length + 1)
  if (m.defines?.GLT !== k) (m.defines = { ...m.defines, GLT: k }), (m.needsUpdate = true)
}
// the wipes' settings: edge softness, slat / slice / block count, wipe angle (turns), centre, and direction
const TRANSITION_PARAMS: Record<string, [number, number, number, number?]> = { soft: [0.05, 0, 0.5], count: [8, 2, 32, 1], angle: [0, 0, 1], x: [0, -1, 1], y: [0, -1, 1] }
const TRANSITION_COMBOS = { style: TRANSITIONS, direction: ['forward', 'reverse'] }
const TRANSITION_GLSL = /* glsl */ `
// library styles read the pictures and progress through these (reverse: played backwards, B back to A)
float gltP, gltR;
vec4 gltFrom(vec2 uv) { return direction > 0.5 ? B(uv) : A(uv); }
vec4 gltTo(vec2 uv) { return direction > 0.5 ? A(uv) : B(uv); }
${LIBRARY_GLSL}
// how far along a straight wipe this pixel is, 0 → 1 across the frame, in the direction a (radians; 0 = rightwards)
float along(vec2 uv, float a) {
  vec2 d = vec2(cos(a), sin(a)), A2 = vec2(aspect(), 1.0);
  return dot((uv - 0.5) * A2, d) / (abs(d.x) * A2.x + abs(d.y)) + 0.5;
}
vec4 transition(vec2 uv, float f) {
#if GLT > 0
  gltP = direction > 0.5 ? 1.0 - f : f;
  gltR = aspect();
  return g_transition(uv);
#endif
  float s = soft + 1e-4, e = smoothstep(0.0, 1.0, f), turn = angle * 6.2832, rev = direction > 0.5 ? 1.0 : 0.0;
  vec2 A2 = vec2(aspect(), 1.0), p = cuv(uv) - vec2(x * aspect(), y); // centred on (x, y)
  vec2 cuvC = vec2(x, y) * 0.5 + 0.5; // the centre in uv
  // B shows where the map value is below the progress, with a soft edge (reverse: from the other side)
  #define EDGE(m) (1.0 - smoothstep(f * (1.0 + 2.0 * s) - 2.0 * s, f * (1.0 + 2.0 * s), mix((m), 1.0 - (m), rev)))
  float k;
  if (style < 0.5) return mix(A(uv), B(uv), f);
  if (style < 1.5) return A(uv) * min(1.0, 2.0 - 2.0 * f) + B(uv) * min(1.0, 2.0 * f); // both full-on mid-way
  if (style < 2.5) k = EDGE(along(uv, turn));
  else if (style < 3.5) k = EDGE(along(uv, turn + PI * 0.5));
  else if (style < 4.5) k = EDGE(along(uv, turn + PI * 0.25));
  else if (style < 5.5) k = EDGE(1.0 - luma(A(uv).rgb)); // bright parts of A go first
  else if (style < 6.5) k = step(hash(floor(uv * uRes / 3.0)), f);
  else if (style < 7.5) k = EDGE(length(p) / (length(A2) + length(vec2(x * aspect(), y)))); // iris: a circle opening
  else if (style < 8.5) k = EDGE((abs(p.x) + abs(p.y)) / (A2.x + 1.0 + abs(x) * aspect() + abs(y)));
  else if (style < 9.5) k = EDGE(fract(atan(p.x, p.y) / 6.2832 - angle)); // clock: a hand sweeping clockwise from 12
  else if (style < 10.5) k = EDGE(fract(along(uv, turn + PI * 0.5) * count)); // blinds: slats each wiping
  else if (style < 11.5) k = EDGE(hash(floor(uv * vec2(count * aspect(), count)))); // blocks: tiles flip in random order
  else if (style < 13.5) { // slide / push up: B pushes A off (reverse: the other way)
    float sg = rev > 0.5 ? -1.0 : 1.0;
    vec2 dir = style < 12.5 ? vec2(sg, 0.0) : vec2(0.0, sg), q = uv + dir * e; // where A's pixel comes from
    vec2 inB = uv - dir * (1.0 - e);
    return (q.x >= 0.0 && q.x <= 1.0 && q.y >= 0.0 && q.y <= 1.0) ? A(q) : B(inB);
  } else if (style < 15.5) { // slices: strips slide in from alternating sides, staggered (rows, or columns)
    bool cols = style > 14.5;
    float u = cols ? uv.y : uv.x, v = cols ? uv.x : uv.y, row = floor(v * count);
    float t = smoothstep(0.0, 1.0, clamp((f - hash(vec2(row, 3.0)) * 0.5) / 0.5, 0.0, 1.0));
    bool fromEnd = (mod(row, 2.0) < 0.5) != (rev > 0.5);
    float sh = fromEnd ? -(1.0 - t) : (1.0 - t); // B's offset along the strip
    vec2 off = cols ? vec2(0.0, sh) : vec2(sh, 0.0);
    bool showB = fromEnd ? u >= 1.0 - t : u <= t;
    return showB ? B(uv + off) : A(uv);
  } else if (style < 16.5) { // zoom: fly into A as B settles in from slightly too close
    vec2 c = uv - cuvC;
    return mix(A(c / (1.0 + e * 3.0) + cuvC), B(c * (0.6 + 0.4 * e) + cuvC), e);
  } else if (style < 17.5) { // pixelate: blocks grow, swap at the peak, shrink back to sharp
    float px = mix(1.0, 80.0, 1.0 - abs(f * 2.0 - 1.0));
    vec2 q = (floor(uv * uRes / px) + 0.5) * px / uRes;
    return f < 0.5 ? A(q) : B(q);
  } else if (style < 18.5) { // ripple: rings spreading from the centre bend both pictures as one becomes the other
    vec2 d = normalize(p + 1e-5) * sin(length(p) * 25.0 - f * 18.0) * 0.03 * sin(f * PI) / A2;
    return mix(A(uv + d), B(uv + d), smoothstep(0.3, 0.7, f));
  } else if (style < 19.5) { // swirl: a whirlpool that peaks mid-way (reverse: the other way round)
    float r = length(p), ang = max(0.0, 1.2 - r) * sin(f * PI) * 6.0 * (rev > 0.5 ? -1.0 : 1.0);
    vec2 q = (rot(ang) * p + vec2(x * aspect(), y)) / A2 * 0.5 + 0.5;
    return mix(A(q), B(q), smoothstep(0.35, 0.65, f));
  } else { // burn: A burns away along a ragged glowing edge
    float n = noise(cuv(uv) * 3.0) * 0.65 + noise(cuv(uv) * 11.0) * 0.35, b = f * 1.2 - 0.1;
    k = smoothstep(b + 0.01, b - 0.01, n);
    vec4 c = mix(A(uv), B(uv), k);
    float glow = smoothstep(0.07, 0.0, abs(n - b)) * step(0.001, f) * step(f, 0.999);
    return c + vec4(1.0, 0.45, 0.1, 1.0) * glow;
  }
  return mix(A(uv), B(uv), k);
}`

// Crossfade: A → B by `fade` (wire an LFO / MIDI fader / Trigger), in one of many transition styles
class Crossfade extends shaderNode({
  type: 'mix/Crossfade',
  textures: ['a', 'b'],
  params: { fade: [0, 0, 1], ...TRANSITION_PARAMS },
  combos: TRANSITION_COMBOS,
  frag: 'vec4 A(vec2 uv) { return texture2D(a, uv); }\nvec4 B(vec2 uv) { return texture2D(b, uv); }\n' + TRANSITION_GLSL + '\nvoid main() { gl_FragColor = transition(vUv, clamp(fade, 0.0, 1.0)); }'
}) {
  update() {
    pickStyle(this)
  }
  idleInputs() {
    const f = this.param('fade')
    return f <= 0 ? ['b'] : f >= 1 ? ['a'] : []
  }
}
register(Crossfade)

// Switcher (decks): four inputs; changing `select` plays a transition to that input over `time` seconds
class Switcher extends shaderNode({
  type: 'mix/Switcher',
  textures: ['a', 'b', 'c', 'd'],
  params: { select: [0, 0, 3, 1], time: [0.5, 0, 5], ...TRANSITION_PARAMS },
  combos: TRANSITION_COMBOS,
  uniforms: 'uniform float from, to, t;',
  frag:
    /* glsl */ `
vec4 pick(float i, vec2 uv) { return i < 0.5 ? texture2D(a, uv) : i < 1.5 ? texture2D(b, uv) : i < 2.5 ? texture2D(c, uv) : texture2D(d, uv); }
vec4 A(vec2 uv) { return pick(from, uv); }
vec4 B(vec2 uv) { return pick(to, uv); }
` +
    TRANSITION_GLSL +
    '\nvoid main() { gl_FragColor = transition(vUv, t); }'
}) {
  from = 0
  to = 0
  start = -Infinity
  // the deck shown, and the one it's leaving while a transition plays (select is already this frame's: numbers run first)
  idleInputs() {
    const sel = Math.round(this.param('select')), from = sel !== this.to ? this.to : this.from
    const time = this.param('time'), fading = time > 0 && (sel !== this.to || clock.t - this.start < time)
    return ['a', 'b', 'c', 'd'].filter((_, i) => i !== sel && !(fading && i === from))
  }
  update(u) {
    pickStyle(this)
    const sel = Math.round(this.param('select'))
    if (sel !== this.to) (this.from = this.to), (this.to = sel), (this.start = clock.t)
    const time = this.param('time')
    u.from ??= { value: 0 }
    u.to ??= { value: 0 }
    u.t ??= { value: 1 }
    u.from.value = this.from
    u.to.value = this.to
    u.t.value = time > 0 ? Math.min(1, (clock.t - this.start) / time) : 1
  }
}
register(Switcher)

export let displays: { id: number; label: string }[] = []
export async function loadDisplays() {
  displays = await window.av.displays()
}
window.addEventListener('focus', loadDisplays) // pick up monitors plugged in while running

// F pressed in an output window (handled in the main process, see did-create-window)
const openOutputs = new Map<string, Output>()
window.av.onOutputKey((name, key) => {
  const o = openOutputs.get(name)
  if (o && key === 'f') o.w.fps.value = !o.w.fps.value
})

class Output extends AVNode {
  static def = {
    type: 'output/Output',
    textures: ['in'],
    params: { 'bg hue': [0, 0, 1], 'bg sat': [0, 0, 1], 'bg bright': [0, 0, 1] }, // background behind anything transparent
    combos: { mode: ['window', 'fullscreen'], 'bg colour': ['hsb', 'rgb'] }
  } as any
  win: Window | null = null
  ctx: CanvasRenderingContext2D | null = null

  constructor() {
    super()
    this.w.display = this.addWidget('combo', 'display', displays[displays.length - 1]?.label ?? '', () => {}, {
      values: () => displays.map((d) => d.label)
    })
    this.addWidget('button', 'open / close', null, () => this.toggle())
    this.w.fps = this.addWidget('toggle', 'show fps', false, () => {})
    this.w.record = this.addWidget('toggle', 'record', false, (on: boolean) => (on ? this.startRecording() : this.stopRecording()))
    this.w.recInfo = this.addWidget('info', 'recording', null)
    this.properties.warp = DEFAULT_CORNERS.map((p) => [...p])
    this.w.warp = this.addWidget('toggle', 'warp', false, () => {})
    this.w.editWarp = this.addWidget('toggle', 'edit warp', false, () => {})
    this.addWidget('button', 'reset warp', null, () => (this.properties.warp = DEFAULT_CORNERS.map((p) => [...p])))
    this.w.syphon = this.addWidget('toggle', 'syphon', false, (on: boolean) => (on ? this.startSyphon() : this.stopSyphon()))
    this.w.syphonSize = this.addWidget('combo', 'syphon size', '1280x720', () => {}, { values: ['960x540', '1280x720', '1920x1080'] })
    this.w.syphonInfo = this.addWidget('info', 'syphon status', null)
    this.w.stream = this.addWidget('toggle', 'stream', false, (on: boolean) => on && this.showStreamQR())
    this.w.streamSize = this.addWidget('combo', 'stream size', '1280x720', () => {}, { values: ['960x540', '1280x720', '1920x1080'] })
    this.addWidget('button', 'stream QR code', null, () => this.showStreamQR())
    this.w.streamInfo = this.addWidget('info', 'stream status', null)
    const order = ['mode', 'display', 'open / close', 'show fps', 'record', 'recording', 'warp', 'edit warp', 'reset warp', 'syphon', 'syphon size', 'syphon status', 'stream', 'stream size', 'stream QR code', 'stream status', 'bg colour', 'bg hue', 'bg sat', 'bg bright']
    ;(this as any).widgets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
    this.size = this.computeSize()
  }

  get isOpen() {
    return !!this.win && !this.win.closed
  }

  toggle() {
    if (this.isOpen) return this.close()
    const d = displays.find((d) => d.label === this.w.display.value) ?? displays[0]
    const fs = this.w.mode.value === 'fullscreen'
    const name = `av-output-${this.id}` // lets the main process route this window's keys back to this node
    const win = window.open('', name, `display=${d?.id ?? 0},fs=${fs ? 1 : 0}`)
    if (!win) return
    win.document.title = 'AV Output'
    win.document.body.style.cssText = `margin:0;background:#000;overflow:hidden;${fs ? 'cursor:none' : ''}`
    const c = win.document.createElement('canvas')
    c.style.cssText = 'display:block;width:100vw;height:100vh'
    win.document.body.append(c)
    // edit warp: drag the corner nearest the pointer
    let drag = -1
    const at = (e: PointerEvent) => [e.offsetX / c.clientWidth, e.offsetY / c.clientHeight]
    c.addEventListener('pointerdown', (e) => {
      if (!this.w.editWarp.value) return
      const [x, y] = at(e)
      const d = this.properties.warp.map(([cx, cy]) => Math.hypot((cx - x) * c.clientWidth, (cy - y) * c.clientHeight))
      drag = d.indexOf(Math.min(...d))
      c.setPointerCapture(e.pointerId)
    })
    c.addEventListener('pointermove', (e) => {
      if (drag < 0) return
      const next = this.properties.warp.map((p, i) => (i === drag ? at(e) : p))
      if (convex(next)) this.properties.warp = next // a fold or crossed edges can't be pinned: the corner stops at the limit
    })
    c.addEventListener('pointerup', () => (drag = -1))
    this.win = win
    openOutputs.set(name, this)
    this.ctx = c.getContext('2d')
  }

  rec: { recorder: MediaRecorder; path: Promise<string>; start: number } | null = null
  startRecording() {
    if (!this.isOpen) this.toggle() // it records what the output window shows
    if (!this.isOpen) {
      this.w.record.value = false
      this.w.recInfo.label = "⚠ couldn't open the output window"
      return
    }
    startPlayers(this.graph?.nodes ?? []) // nothing playing: the music starts from the top with the recording
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m))
    const stream = this.ctx.canvas.captureStream(60)
    recordingAudio().stream.getAudioTracks().forEach((t) => stream.addTrack(t))
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16e6 })
    const path = window.av.recStart('webm')
    recorder.ondataavailable = async (e) => e.data.size && window.av.recChunk(await path, await e.data.arrayBuffer())
    recorder.onstop = async () => {
      await new Promise((r) => setTimeout(r, 100)) // the last chunk arrives just after stop
      await window.av.recStop(await path)
      this.w.recInfo.label = `saved: ${(await path).split(/[\\/]/).pop()} (Movies › AV Recordings)`
    }
    recorder.start(1000)
    this.rec = { recorder, path, start: performance.now() }
  }
  stopRecording() {
    this.rec?.recorder.state === 'recording' && this.rec.recorder.stop()
    this.rec = null
    this.w.record.value = false
  }

  // ---- Syphon: render the output (unwarped) into a small target, read it back without stalling, publish from main
  syphon: { name: string; target: THREE.WebGLRenderTarget; busy: boolean } | null = null
  async startSyphon() {
    const name = `AV – Output ${this.id}`
    const err = await window.av.syphonStart(name)
    if (err) return (this.w.syphon.value = false), (this.w.syphonInfo.label = `⚠ ${err}`)
    this.syphon = { name, target: new THREE.WebGLRenderTarget(1, 1), busy: false }
    this.w.syphonInfo.label = `publishing as "${name}"`
  }
  stopSyphon() {
    if (!this.syphon) return
    window.av.syphonStop(this.syphon.name)
    this.syphon.target.dispose()
    this.syphon = null
    this.w.syphon.value = false
    this.w.syphonInfo.label = ''
  }
  publishSyphon() {
    const s = this.syphon
    if (!s || s.busy) return // previous frame still reading back: skip rather than stall
    const [w, h] = String(this.w.syphonSize.value).split('x').map(Number)
    if (s.target.width !== w || s.target.height !== h) s.target.setSize(w, h)
    renderOutput(this.tex('in'), s.target, this.bg())
    s.busy = true
    const px = new Uint8Array(w * h * 4)
    renderer
      .readRenderTargetPixelsAsync(s.target, 0, 0, w, h, px)
      .then(() => this.syphon === s && window.av.syphonFrame(s.name, px.buffer, w, h))
      .finally(() => (s.busy = false))
  }

  // ---- stream to browsers on the network (WebRTC, see ../lan.ts): its own canvas, so no output window is needed
  streamCtx: CanvasRenderingContext2D | null = null
  syncStream() {
    if (this.w.stream.value === !!this.streamCtx) return // also catches a scene loaded with stream on
    if (this.w.stream.value) {
      this.streamCtx = document.createElement('canvas').getContext('2d')
      const stream = this.streamCtx.canvas.captureStream(60)
      stream.getVideoTracks()[0].contentHint = 'motion'
      shareStream(String(this.id), stream)
    } else {
      shareStream(String(this.id), null)
      this.streamCtx = null
      this.w.streamInfo.label = ''
    }
  }
  showStreamQR() {
    showQR(`Watch “${this.title}” on another device`, `/view?o=${this.id}`,
      'Scan with a phone or tablet camera, or open the link in any browser on the same network. Tap the picture for fullscreen. The picture is the unwarped output, about a tenth of a second behind.')
  }
  publishStream() {
    this.syncStream()
    if (!this.streamCtx) return
    const n = viewers(String(this.id))
    this.w.streamInfo.label = `${this.w.streamSize.value} · ${n === 1 ? '1 viewer' : `${n} viewers`}`
    if (!n) return // nobody watching: skip the copy
    const c = this.streamCtx.canvas, [w, h] = String(this.w.streamSize.value).split('x').map(Number)
    if (c.width !== w || c.height !== h) (c.width = w), (c.height = h)
    blit(this.tex('in'), this.streamCtx, this.bg())
  }

  close() {
    this.stopRecording()
    openOutputs.delete(`av-output-${this.id}`)
    this.win?.close()
    this.win = this.ctx = null
  }

  onExecute() {
    this.publishSyphon() // Syphon and streams run with or without an output window
    this.publishStream()
    if (!this.isOpen) return this.rec && this.stopRecording() // window closed (e.g. Esc) mid-recording: finish the file
    const c = this.ctx.canvas, dpr = this.win.devicePixelRatio
    const w = Math.round(this.win.innerWidth * dpr), h = Math.round(this.win.innerHeight * dpr)
    if (c.width !== w || c.height !== h) (c.width = w), (c.height = h)
    const warp = this.w.warp.value || this.w.editWarp.value
    blit(this.tex('in'), this.ctx, this.bg(), warp ? warpMatrix(this.properties.warp) : undefined)
    if (this.w.editWarp.value) {
      // the quad and its four handles, drawn over the output while editing
      const ctx = this.ctx, pts = this.properties.warp.map(([x, y]) => [x * w, y * h])
      ctx.strokeStyle = '#6af'
      ctx.lineWidth = 2 * dpr
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.closePath()
      ctx.stroke()
      ctx.fillStyle = '#fff'
      for (const [x, y] of pts) ctx.beginPath(), ctx.arc(x, y, 10 * dpr, 0, Math.PI * 2), ctx.fill()
      c.style.cursor = 'crosshair'
    } else c.style.cursor = ''
    if (this.rec) {
      const s = Math.floor((performance.now() - this.rec.start) / 1000)
      this.w.recInfo.label = `● REC ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
    }
    if (this.w.fps.value) {
      const ctx = this.ctx, s = dpr
      ctx.font = `${Math.round(14 * s)}px ui-monospace, monospace`
      const text = `${clock.fps} fps`, tw = ctx.measureText(text).width
      ctx.fillStyle = 'rgba(0,0,0,0.6)'
      ctx.fillRect(8 * s, 8 * s, tw + 12 * s, 22 * s)
      ctx.fillStyle = '#fff'
      ctx.fillText(text, 14 * s, 24 * s)
    }
  }

  bg(): [number, number, number, number] {
    return [this.param('bg hue'), this.param('bg sat'), this.param('bg bright'), this.combo('bg colour')]
  }

  onRemoved() {
    this.stopSyphon()
    this.w.stream.value = false
    this.syncStream()
    this.close()
  }
}
register(Output as any)
