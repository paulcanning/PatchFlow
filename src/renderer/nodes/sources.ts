import * as THREE from 'three'
import { clock, globals } from '../engine/gl'
import { devices, fileLabel, mediaUrl, refreshScreens, screensListed } from '../engine/media'

const SCREEN_ASK = 'screen / window…'
import { COLOUR_MODE, Range, defineShaderNode, register, shaderNode } from '../engine/node'
import { Edge } from '../engine/signal'
import { addTransport } from '../engine/transport'
import { type Cue, cueAt, parseTimed, playhead, toLrc } from '../engine/lyrics'

const COLOR: Record<string, Range> = { hue: [0.55, 0, 1], sat: [0.7, 0, 1], bright: [1, 0, 2], alpha: [1, 0, 1] }
// colour from the hue/sat/bright sliders, or straight red/green/blue in rgb mode
const TINT = '#define TINT(dh) (colour < 0.5 ? hsv(hue + (dh), sat, bright) : vec3(hue, sat, bright))\n'
const FIT = { fit: ['cover', 'contain', 'stretch'] }
// mipmaps + the hard edge of a fitted / placed box = a sampled-tiny-mip seam, so sample level 0 only
const noMips = (t: THREE.Texture) => ((t.generateMipmaps = false), (t.minFilter = THREE.LinearFilter))

defineShaderNode({
  type: 'sources/Shape',
  params: { size: [0.4, 0, 2], sides: [5, 3, 12, 1], rotation: [0, 0, 1], spin: [0.05, -2, 2], stroke: [0, 0, 0.3], repeat: [1, 1, 10, 1], soft: [0.005, 0, 0.5], ...COLOR },
  combos: { shape: ['circle', 'polygon', 'star', 'ring', 'cross', 'grid'], ...COLOUR_MODE },
  frag: TINT + /* glsl */ `
float sdPoly(vec2 p, float r, float n) { float b = 2.0 * PI / n, a = atan(p.x, p.y) + PI; return cos(floor(0.5 + a / b) * b - a) * length(p) - r; }
float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  vec2 p = cuv(vUv);
  if (repeat >= 2.0) p = mod(p * floor(repeat) + 1.0, 2.0) - 1.0;
  p = rot((rotation + spin * uTime) * 2.0 * PI) * p;
  float n = floor(sides), d;
  if (shape < 0.5) d = length(p) - size;
  else if (shape < 1.5) d = sdPoly(p, size, n);
  else if (shape < 2.5) d = length(p) - size * mix(0.45, 1.0, pow(0.5 + 0.5 * cos(atan(p.y, p.x) * n), 3.0));
  else if (shape < 3.5) d = abs(length(p) - size) - 0.08 * size;
  else if (shape < 4.5) d = min(sdBox(p, vec2(size, size * 0.2)), sdBox(p, vec2(size * 0.2, size)));
  else { vec2 g = abs(fract(p / max(size, 0.01) + 0.5) - 0.5); d = (min(g.x, g.y) - 0.03) * max(size, 0.01); }
  if (stroke > 0.0) d = abs(d) - stroke;
  float aa = soft + 2.0 / uRes.y, m = 1.0 - smoothstep(-aa, aa, d);
  m *= alpha;
  gl_FragColor = vec4(TINT(0.0) * m, m);
}`
})

defineShaderNode({
  type: 'sources/Waves',
  textures: ['spectrum'],
  params: { height: [0.6, 0, 2], thickness: [0.01, 0.001, 0.1], ...COLOR },
  combos: { mode: ['waveform', 'bars', 'radial', 'meters'], ...COLOUR_MODE },
  frag: TINT + /* glsl */ `
float sp(float x) { return texture2D(spectrum, vec2(x * x, 0.125)).r; } // squared x: more room for lows
float wv(float x) { return texture2D(spectrum, vec2(x, 0.375)).r * 2.0 - 1.0; }
// meters read the wired spectrum (same band edges as Audio In's outputs at 44.1-48 kHz)
float band(float a, float b) { float s = 0.0; for (int i = 0; i < 8; i++) s += texture2D(spectrum, vec2(mix(a, b, (float(i) + 0.5) / 8.0), 0.125)).r; return s / 8.0; }
float rmsWave() { float s = 0.0; for (int i = 0; i < 16; i++) { float w = wv((float(i) + 0.5) / 16.0); s += w * w; } return min(1.0, sqrt(s / 16.0) * 2.0); }
void main() {
  vec2 uv = vUv; float m = 0.0, px = 2.0 / uRes.y;
  float fill = sqrt(clamp(thickness / 0.1, 0.0, 1.0)); // bars / meters: thickness = bar width (max = touching)
  if (mode < 0.5) m = 1.0 - smoothstep(thickness, thickness + px, abs(uv.y - 0.5 - wv(uv.x) * 0.5 * height));
  else if (mode < 1.5) {
    float n = 64.0, i = floor(uv.x * n);
    m = step(abs(fract(uv.x * n) - 0.5), fill * 0.5) * step(uv.y, sp((i + 0.5) / n) * height);
  } else if (mode < 2.5) {
    vec2 p = cuv(uv);
    float a = abs(atan(p.y, p.x) / PI);
    m = 1.0 - smoothstep(thickness, thickness + px, abs(length(p) - 0.3 - sp(a) * height * 0.5));
  } else {
    float i = floor(uv.x * 4.0), f = fract(uv.x * 4.0);
    float v = i < 0.5 ? rmsWave() : i < 1.5 ? band(0.001, 0.011) : i < 2.5 ? band(0.011, 0.09) : band(0.09, 0.54);
    m = step(uv.y, v * height) * step(abs(f - 0.5), fill * 0.5);
  }
  m *= alpha;
  gl_FragColor = vec4(TINT(uv.x * 0.2) * m, m);
}`
})

// ---- Text: drawn once to a 2D canvas, then placed / scaled / coloured on the GPU so it can react cheaply
export const FONTS = ['sans-serif', 'serif', 'monospace', 'Impact', 'Helvetica Neue', 'Georgia', 'Courier New']
class Text extends shaderNode({
  type: 'sources/Text',
  params: { next: [0, 0, 1], size: [1, 0, 4], x: [0, -1, 1], y: [0, -1, 1], rotation: [0, -0.5, 0.5], ...COLOR },
  combos: { show: ['all lines', 'one line at a time'], order: ['in order', 'random'], font: FONTS, ...COLOUR_MODE },
  uniforms: 'uniform sampler2D txt; uniform vec2 txtSize;',
  frag: TINT + /* glsl */ `
void main() {
  vec2 q = rot(rotation * 2.0 * PI) * (cuv(vUv) - vec2(x * aspect(), y)) / max(size, 0.001);
  vec2 h = vec2(0.25 * txtSize.x / txtSize.y, 0.25); // text box half-size, 1/4 screen height at size 1
  vec2 t = q / h * 0.5 + 0.5;
  float m = (t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) ? 0.0 : texture2D(txt, t).a * alpha;
  gl_FragColor = vec4(TINT(0.0) * m, m);
}`
}) {
  canvas = document.createElement('canvas')
  texture = new THREE.CanvasTexture(this.canvas)
  onRemoved() {
    super.onRemoved()
    this.texture.dispose() // free its GPU copy when the node (or the scene) goes
  }
  key = ''
  line = 0 // which line 'one line at a time' shows
  timed: Cue[] | null = null // the text box's lines, if they're timed (LRC)
  timedFrom = ''
  edge = new Edge()
  // saves from before values were stored by name had the (since removed) react widgets before 'text'
  static legacyOrder = ['size', 'x', 'y', 'rotation', 'hue', 'sat', 'bright', 'font', 'react', 'react to', 'text']
  constructor() {
    super()
    noMips(this.texture)
    this.w.text = this.addWidget('text', 'text', 'AV', () => {})
    // a text file's lines go into the text box (saved with the scene, editable), shown one at a time; a timed one (lyrics:
    // .lrc, or subtitles: .srt / .vtt) goes in as LRC lines, each shown at its time in the song
    this.w.load = this.addWidget('button', 'load text file', null, () => void (async () => {
      const p = await window.av.pickFile('text')
      if (p) this.loadFile(p)
    })())
    this.w.sat.value = 0
    const order = ['text', 'load text file', 'show', 'next', 'order', 'font', 'size', 'x', 'y', 'rotation', 'colour', 'hue', 'sat', 'bright', 'alpha']
    ;(this as any).widgets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
  }
  async loadFile(path: string) {
    try {
      const res = await fetch(mediaUrl(path))
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const body = await res.text(), cues = parseTimed(body)
      const lines = cues ? toLrc(cues) : body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      if (!lines.length) throw new Error('the file is empty')
      this.w.text.value = lines.map((l) => l.replaceAll('\\n', ' ')).join('\\n')
      if (lines.length > 1 && !cues) this.w.show.value = 'one line at a time'
      this.line = 0
      this.w.load.label = fileLabel('', path, cues ? `(${cues.filter((c) => c.text).length} timed lines)` : `(${lines.length} lines)`)
      this.boxcolor = null
    } catch (e) {
      console.error('Text:', path, e)
      this.w.load.label = `⚠ can't read ${fileLabel('', path)}`
      this.boxcolor = '#f33'
    }
  }
  update(u) {
    const all = String(this.w.text.value).split('\\n') // type \n for a new line
    let lines = all
    if (this.w.text.value !== this.timedFrom) (this.timedFrom = this.w.text.value), (this.timed = parseTimed(all.join('\n')))
    if (this.timed) lines = [cueAt(this.timed, playhead.el ? playhead.el.currentTime : clock.t)] // lyrics: the line at this point in the song
    else if (this.w.show.value !== 'all lines') {
      const list = all.filter((l) => l.trim())
      if (this.edge.update(this.param('next')))
        this.line = this.w.order.value === 'random' && list.length > 1 ? (this.line + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length : this.line + 1
      lines = [list.length ? list[this.line % list.length] : '']
    }
    const key = lines.join('\n') + this.w.font.value
    if (key !== this.key) {
      this.key = key
      const ctx = this.canvas.getContext('2d'), font = `bold 160px ${this.w.font.value}`
      ctx.font = font
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width), 1)
      this.canvas.width = Math.ceil(w) + 40
      this.canvas.height = lines.length * 180 + 40
      ctx.font = font
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      lines.forEach((l, i) => ctx.fillText(l, this.canvas.width / 2, 20 + 90 + i * 180))
      this.texture.dispose() // canvas size changed
      this.texture.needsUpdate = true
    }
    u.txt ??= { value: null }
    u.txtSize ??= { value: new THREE.Vector2() }
    u.txt.value = this.texture
    u.txtSize.value.set(this.canvas.width, this.canvas.height)
  }
}
register(Text)

// ---- Code rain: columns of glyphs falling, each with a bright head and a fading trail, glyphs flickering as they
// change. The glyphs are drawn once into a 16 × 16 atlas; the GPU places, times and colours them
const RAIN_GLYPHS: Record<string, string> = {
  katakana: [...Array(56)].map((_, i) => String.fromCharCode(0xff66 + i)).join('') + '0123456789:.=*+-<>¦|',
  letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  digits: '0123456789',
  binary: '01',
  hex: '0123456789ABCDEF'
}
class CodeRain extends shaderNode({
  type: 'sources/Code rain',
  params: { size: [0.04, 0.01, 0.2], speed: [1, 0, 4], trail: [0.4, 0.05, 1], density: [0.7, 0, 1], flicker: [2, 0, 20], ...COLOR, hue: [0.33, 0, 1] },
  combos: { glyphs: Object.keys(RAIN_GLYPHS), font: FONTS, ...COLOUR_MODE },
  uniforms: 'uniform sampler2D atlas; uniform float phase, glyphCount, mirror;',
  frag: TINT + /* glsl */ `
void main() {
  float rows = 1.0 / size;
  vec2 p = vec2(vUv.x * aspect(), 1.0 - vUv.y) * rows; // in glyph cells, y down
  vec2 cell = floor(p), f = fract(p);
  float col = cell.x, v = 0.0, head = 0.0;
  for (int k = 0; k < 2; k++) { // two drops a column, each its own speed, length and start
    float K = float(k) * 7.1;
    if (hash(vec2(col, K)) > density) continue;
    float len = max(1.0, trail * rows * (0.5 + hash(vec2(col, K + 9.0)))), span = rows + len;
    float y = fract(phase * (0.6 + 0.8 * hash(vec2(col, K + 3.3))) * 6.0 / span + hash(vec2(col, K + 5.0))) * span; // the head's row
    float d = y - cell.y; // how far behind the head
    if (d >= 0.0 && d < len) { v = max(v, pow(1.0 - d / len, 1.5)); if (d < 1.0) head = 1.0; }
  }
  if (v <= 0.0) { gl_FragColor = vec4(0); return; }
  // each cell shows a glyph that changes now and then (at its own rate)
  float g = floor(hash(cell + floor(uTime * flicker * (0.3 + hash(cell + 0.5))) * 0.137) * glyphCount);
  if (mirror > 0.5) f.x = 1.0 - f.x;
  vec2 a = (vec2(mod(g, 16.0), floor(g / 16.0)) + vec2(f.x, f.y) * 0.9 + 0.05) / 16.0;
  float m = texture2D(atlas, vec2(a.x, 1.0 - a.y)).a * v * alpha;
  gl_FragColor = vec4(mix(TINT(0.0), vec3(1.0), head * 0.8) * m, m); // the head is near white
}`
}) {
  canvas = document.createElement('canvas')
  texture = new THREE.CanvasTexture(this.canvas)
  key = ''
  phase = 0 // advances by speed × time, so a moving speed (wired) speeds the rain up without making it jump
  constructor() {
    super()
    this.w.sat.value = 0.8
    this.w.font.value = 'monospace'
  }
  update(u) {
    const chars = [...RAIN_GLYPHS[this.w.glyphs.value]], key = this.w.glyphs.value + this.w.font.value
    if (key !== this.key) {
      this.key = key
      const c = this.canvas, ctx = c.getContext('2d')
      c.width = c.height = 1024
      ctx.clearRect(0, 0, 1024, 1024)
      ctx.font = `bold 52px ${this.w.font.value}`
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      chars.forEach((ch, i) => ctx.fillText(ch, (i % 16) * 64 + 32, Math.floor(i / 16) * 64 + 34))
      this.texture.needsUpdate = true
    }
    this.phase += this.param('speed') * clock.dt
    ;(u.atlas ??= { value: null }).value = this.texture
    ;(u.phase ??= { value: 0 }).value = this.phase
    ;(u.glyphCount ??= { value: 0 }).value = chars.length
    ;(u.mirror ??= { value: 0 }).value = this.w.glyphs.value === 'katakana' ? 1 : 0 // the classic look: kana mirrored
  }
  onRemoved() {
    super.onRemoved()
    this.texture.dispose()
  }
}
register(CodeRain)

// ---- Image: static or animated (GIF / WebP / APNG) via WebCodecs ImageDecoder, no library
const MIME = { gif: 'image/gif', png: 'image/png', apng: 'image/apng', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp' }

/** Vector → bitmap with the long side at 2048 px, so stencils stay sharp at any project resolution. */
async function rasterSvg(url: string) {
  const text = await (await fetch(url)).text()
  const vb = /viewBox\s*=\s*["'][\d.\-e]+[\s,]+[\d.\-e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(text) // SVGs often only have a viewBox
  const img = new Image()
  img.src = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  await img.decode()
  URL.revokeObjectURL(img.src)
  const [w0, h0] = vb ? [Number(vb[1]), Number(vb[2])] : [img.naturalWidth || 1024, img.naturalHeight || 1024]
  const k = 2048 / Math.max(w0, h0)
  const c = new OffscreenCanvas(Math.round(w0 * k), Math.round(h0 * k))
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return createImageBitmap(c, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }) // the shader premultiplies
}

/** Decode an image file into flipped bitmaps (all frames of a GIF / animated WebP, or just the first `max`). */
async function decodeImage(path: string, max = Infinity) {
  const res = await fetch(mediaUrl(path))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const dec = new ImageDecoder({ data: res.body, type: MIME[path.split('.').pop().toLowerCase()] ?? 'image/png' })
  try {
    await dec.completed
    const frames: { bmp: ImageBitmap; dur: number }[] = []
    for (let i = 0; i < Math.min(max, dec.tracks.selectedTrack.frameCount); i++) {
      const { image } = await dec.decode({ frameIndex: i })
      frames.push({ bmp: await createImageBitmap(image, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }), // the shader premultiplies
        dur: (image.duration ?? 0) / 1e6 || 0.1 })
      image.close()
    }
    return frames
  } finally {
    dec.close()
  }
}

// image sequences stream from disk: only frames just ahead of the playhead are decoded (a 1000-frame 1080p folder
// fully decoded would be ~8 GB)
const AHEAD = 24
const DECODING = 6
/** One still frame, decoded off the main thread (straight alpha, as the shader premultiplies). */
async function decodeFrame(path: string) {
  const res = await fetch(mediaUrl(path))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return createImageBitmap(await res.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none' })
}

class ImageNode extends shaderNode({
  type: 'sources/Image',
  params: { position: [0, 0, 1], speed: [1, 0, 4], fps: [30, 1, 60, 1] },
  combos: { playback: ['play', 'position'], ...FIT },
  uniforms: 'uniform sampler2D img; uniform vec2 imgSize;',
  frag: 'void main() { vec4 c = fitTex(img, imgSize, vUv, fit); gl_FragColor = vec4(c.rgb * c.a, c.a); } // premultiplied'
}) {
  frames: { bmp: ImageBitmap; dur: number }[] = []
  total = 0
  t = 0
  shown = -1
  texture = new THREE.Texture()
  // image sequence (a folder): frame paths, and decoded frames by index (null = decoding, false = unreadable)
  seq: string[] = []
  cache = new Map<number, ImageBitmap | null | false>()
  gen = 0
  static legacyOrder = ['speed', 'fit', 'load image']
  constructor() {
    super()
    this.properties.path = ''
    this.texture.flipY = false // bitmaps are decoded already flipped
    noMips(this.texture)
    this.w.load = this.addWidget('button', 'load image', null, () => void (async () => {
      const p = await window.av.pickFile('image')
      if (p) this.loadFile(p)
    })())
    const order = ['load image', 'playback', 'position', 'speed', 'fps', 'fit']
    ;(this as any).widgets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
  }
  loadFile(path: string) {
    this.properties.path = path
    this.load()
  }
  onConfigure(info) {
    super.onConfigure(info)
    this.load()
  }
  clearSeq() {
    this.gen++ // decodes still in flight for the old sequence throw their result away
    for (const b of this.cache.values()) if (b) b.close()
    this.cache.clear()
    this.seq = []
  }
  onRemoved() {
    super.onRemoved()
    this.clearSeq()
  }
  async load() {
    this.frames.forEach((f) => f.bmp.close())
    this.frames = []
    this.clearSeq()
    this.shown = -1
    this.t = 0
    this.texture.dispose() // three reuses GPU storage sized for the old image: a new size would draw over its remains
    const path: string = this.properties.path, gen = this.gen
    this.w.load.label = fileLabel('load image or folder', path, path ? 'loading…' : '')
    this.boxcolor = null
    if (!path) return
    try {
      const list = await window.av.listImages(path)
      if (gen !== this.gen) return
      if (list) {
        if (!list.length) throw new Error('no PNG / JPEG / WebP / AVIF / BMP images in the folder')
        this.seq = list
        this.w.load.label = fileLabel('', path, `(${list.length} frames)`)
        return
      }
      this.frames = path.toLowerCase().endsWith('.svg') ? [{ bmp: await rasterSvg(mediaUrl(path)), dur: 1 }] : await decodeImage(path)
      this.total = this.frames.reduce((s, f) => s + f.dur, 0)
      this.w.load.label = fileLabel('', path, this.frames.length > 1 ? `(${this.frames.length} frames)` : '')
    } catch (e) {
      console.error('Image:', path, e)
      this.w.load.label = `⚠ can't read ${fileLabel('', path)}`
      this.boxcolor = '#f33'
    }
  }
  /** Keep the frames around i decoded (a few at a time) and drop the rest: ahead when playing, both ways when scrubbing. */
  prefetch(i: number, scrub = false) {
    const n = this.seq.length, keep = new Set<number>()
    for (let k = 0; keep.size < Math.min(AHEAD, n); k++) keep.add((((scrub ? (k % 2 ? (k + 1) / 2 : -k / 2) : k) + i) % n + n) % n) // nearest first
    keep.add(this.shown) // on screen until its successor is ready
    for (const [j, b] of this.cache) if (b !== null && !keep.has(j)) (b && b.close(), this.cache.delete(j)) // decodes in flight finish first
    let busy = [...this.cache.values()].filter((b) => b === null).length
    for (const j of keep) {
      if (busy >= DECODING) break
      if (this.cache.has(j) || j < 0) continue
      busy++
      this.cache.set(j, null)
      const gen = this.gen
      decodeFrame(this.seq[j]).then(
        (bmp) => (gen === this.gen ? this.cache.set(j, bmp) : bmp.close()),
        (e) => (console.error('Image sequence:', this.seq[j], e), gen === this.gen && this.cache.set(j, false))
      )
    }
  }
  show(bmp: ImageBitmap, i: number, u) {
    if (i !== this.shown) {
      this.shown = i
      this.texture.image = bmp
      this.texture.needsUpdate = true
    }
    u.img.value = this.texture
    u.imgSize.value.set(bmp.width, bmp.height)
  }
  update(u) {
    u.img ??= { value: null }
    u.imgSize ??= { value: new THREE.Vector2() }
    const n = this.seq.length, scrub = this.w.playback.value === 'position', pos = this.param('position')
    if (n) {
      const fps = this.param('fps')
      this.t = scrub ? (pos * n) / fps : (this.t + clock.dt * this.param('speed')) % (n / fps)
      const i = Math.min(n - 1, Math.floor(this.t * fps))
      this.prefetch(i, scrub)
      if (scrub) { // the exact frame, or hold the last one until it's decoded
        const b = this.cache.get(i) || this.cache.get(this.shown)
        return b ? this.show(b, b === this.cache.get(i) ? i : this.shown, u) : ((u.img.value = null), u.imgSize.value.set(0, 0))
      }
      // the playhead's frame, or if decoding is behind, the next one that's ready (frames skip rather than stall)
      for (let k = 0; k < Math.min(AHEAD, n); k++) {
        const j = (i + k) % n, b = this.cache.get(j)
        if (b) return this.show(b, j, u)
      }
      const cur = this.cache.get(this.shown) // not decoded yet (or unreadable): hold the last frame
      return cur ? this.show(cur, this.shown, u) : ((u.img.value = null), u.imgSize.value.set(0, 0))
    }
    if (!this.frames.length) return (u.img.value = null), u.imgSize.value.set(0, 0)
    this.t = scrub ? pos * this.total * 0.9999 : (this.t + clock.dt * this.param('speed')) % this.total
    let i = 0
    for (let acc = this.frames[0].dur; acc < this.t && i < this.frames.length - 1; acc += this.frames[++i].dur);
    this.show(this.frames[i].bmp, i, u)
  }
}
register(ImageNode)

// ---- Video In: file or camera; also measures brightness and motion so video can drive other params
class VideoIn extends shaderNode({
  type: 'sources/Video In',
  params: { position: [0, 0, 1], speed: [1, 0, 4] },
  combos: { playback: ['play', 'position'], ...FIT },
  uniforms: 'uniform sampler2D vid; uniform vec2 vidSize;',
  frag: 'void main() { gl_FragColor = fitTex(vid, vidSize, vUv, fit); }'
}) {
  video = document.createElement('video')
  texture = new THREE.VideoTexture(this.video)
  stream: MediaStream | null = null
  probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  prev = new Float32Array(32 * 18)
  setTransportFile: (path: string) => void
  wasScrub = false
  connected = 'none' // the source that connectSource last set up
  hasFrame = false // a frame of the current source has been shown (it stays up while the video seeks)
  static legacyOrder = ['speed', 'fit', 'source', 'load file']
  constructor() {
    super()
    this.properties.path = ''
    Object.assign(this.video, { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous' })
    // it plays after all (a play() that lost a race, then started on a later call): drop the warning
    this.video.addEventListener('playing', () => this.boxcolor === '#f33' && this.connected === 'file' && ((this.boxcolor = null), (this.w.load.label = fileLabel('load file', this.properties.path))))
    this.probe.canvas.width = 32
    this.probe.canvas.height = 18
    // screens / windows are listed only after 'screen / window…' is chosen (that's when macOS asks for Screen Recording);
    // after that the list is refreshed whenever the dropdown is opened
    const values = () => ['none', 'file', ...devices.video.map((d) => d.label), ...(screensListed ? devices.screens.map((s) => `screen: ${s.name}`) : [SCREEN_ASK])]
    this.w.source = this.addWidget('combo', 'source', 'none', (v: string) => {
      if (v !== SCREEN_ASK) return this.connectSource()
      this.w.source.value = this.connected // the menu shows what's actually running
      this.w.load.label = 'listing screens and windows…'
      void refreshScreens().then(() => (this.w.load.label = devices.screens.length ? 'now pick a screen or window in source ↑' : '⚠ allow Screen Recording: System Settings › Privacy & Security'))
    }, { values, onOpen: () => screensListed && refreshScreens() })
    this.w.load = this.addWidget('button', 'load file', null, () => void (async () => {
      const p = await window.av.pickFile('video')
      if (p) this.loadFile(p)
    })())
    this.setTransportFile = addTransport(this, () => (this.w.source.value === 'file' && this.video.src ? this.video : null))
    this.w.loop = this.addWidget('toggle', 'loop', true, (v: boolean) => (this.video.loop = v))
    const order = ['source', 'load file', 'scrub', 'transport', 'loop', 'playback', 'position', 'speed', 'fit']
    ;(this as any).widgets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
    this.addOutput('brightness', 'number')
    this.addOutput('motion', 'number')
    this.size = this.computeSize()
  }
  onConfigure(info) {
    super.onConfigure(info)
    this.connectSource()
  }
  loadFile(path: string) {
    this.properties.path = path
    this.w.source.value = 'file'
    this.connectSource()
  }
  async connectSource() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.video.srcObject = null
    this.video.removeAttribute('src')
    // a new file / camera may be a different size, so it needs fresh GPU storage. A new texture, not dispose():
    // VideoTexture.dispose() also cancels its frame-update loop, which left every later source black.
    this.texture.dispose()
    this.texture = new THREE.VideoTexture(this.video)
    this.hasFrame = false
    this.video.loop = this.w.loop.value
    const src = this.w.source.value
    this.connected = src
    const file = src === 'file' ? this.properties.path : ''
    this.setTransportFile(file)
    this.w.load.label = fileLabel('load file', this.properties.path)
    this.boxcolor = null
    try {
      if (file) this.video.src = mediaUrl(file)
      else if (src.startsWith('screen: ')) {
        await refreshScreens() // window ids change; match by name now
        const s = devices.screens.find((s) => `screen: ${s.name}` === src)
        if (!s) throw new Error(`screen / window not found: ${src.slice(8)}`)
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: s.id, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 60 } } as any
        })
        this.video.srcObject = this.stream
        if ((await window.av.capturePermission()) !== 'granted') {
          // without it macOS hands over black frames
          this.w.load.label = '⚠ allow Screen Recording: System Settings › Privacy & Security'
          this.boxcolor = '#f33'
        }
      } else if (src !== 'none' && src !== 'file') {
        const dev = devices.video.find((d) => d.label === src)
        if (!dev) return console.warn(`Camera not found: ${src}`)
        if (!(await window.av.mediaAccess('camera'))) {
          this.w.load.label = '⚠ allow the camera: System Settings › Privacy & Security › Camera'
          throw new Error('camera access denied')
        }
        this.stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: dev.deviceId }, width: 1920, height: 1080 } })
        this.video.srcObject = this.stream
      } else return
      await this.video.play()
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return // interrupted by a newer load or a pause: not a failure
      console.error('Video In:', e)
      this.boxcolor = '#f33' // red dot: file / camera failed
      if (src === 'file') this.w.load.label = `⚠ can't play ${fileLabel('', this.properties.path)}`
    }
  }
  onRemoved() {
    super.onRemoved()
    this.stream?.getTracks().forEach((t) => t.stop())
    this.video.pause()
  }
  update(u) {
    u.vid ??= { value: null }
    u.vidSize ??= { value: new THREE.Vector2() }
    const v = this.video, ready = v.readyState >= 2
    if (!this.stream) v.playbackRate = Math.max(0.0625, this.param('speed'))
    // position mode: the playhead follows the position slider (or whatever is wired into it)
    const scrub = !this.stream && v.src && this.w.playback.value === 'position'
    if (scrub && isFinite(v.duration) && v.duration > 0) {
      if (!v.paused) v.pause()
      const target = Math.min(this.param('position'), 0.9999) * v.duration
      // one seek at a time; skip moves under half a frame. A seek decodes forward from the previous keyframe, so files
      // with keyframes seconds apart scrub at a few frames a second; all-intra H.264 (ffmpeg -g 1) scrubs at full rate.
      // (Chromium can't decode ProRes or MJPEG at all.)
      if (!v.seeking && Math.abs(v.currentTime - target) > 1 / 60) v.currentTime = target
    } else if (this.wasScrub && !this.stream && v.src) v.play().catch(() => {}) // back to play mode
    this.wasScrub = !!scrub
    // while seeking (position mode, the scrubber, a loop) the video briefly has no current frame: keep the last one up
    // instead of going black. The texture only changes when a new frame arrives, so it still holds that frame.
    if (ready) this.hasFrame = true
    const show = this.hasFrame && v.videoWidth > 0
    u.vid.value = show ? this.texture : null
    u.vidSize.value.set(show ? v.videoWidth : 0, show ? v.videoHeight : 0)
    if (!ready) return // brightness / motion wait for the new frame
    this.probe.drawImage(v, 0, 0, 32, 18)
    const px = this.probe.getImageData(0, 0, 32, 18).data
    let sum = 0, diff = 0
    for (let i = 0; i < this.prev.length; i++) {
      const l = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255
      sum += l
      diff += Math.abs(l - this.prev[i])
      this.prev[i] = l
    }
    const motion = Math.min(1, (diff / this.prev.length) * 10)
    globals.uMotion.value = motion
    this.setOutputData(1, sum / this.prev.length)
    this.setOutputData(2, motion)
  }
}
register(VideoIn)
