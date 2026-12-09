import * as THREE from 'three'
import { COMMON, VERT, black, clock, freeTarget, globals, makeTarget, pass, renderer, res } from '../engine/gl'
import { AVNode, COLOUR_MODE, type Range, defineShaderNode, register, shaderNode } from '../engine/node'
import { Edge } from '../engine/signal'
import { CAM, STEREO, Scene3D, openModel } from './three'
import { ATTRACTORS, CURVES, CURVE_HELP, type CurveShape, SOLIDS, SURFACES, type Surface, attractorPoints, surfaceSegments, EPI_MAX, EPI_SEG, epicycles, beamLight, curvePoints, fit, polylinesToPoints, solidEdges, traceContours } from '../engine/curves'
import { FONTS } from './sources'
import { fileLabel, mediaUrl } from '../engine/media'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'

const COLOR: Record<string, Range> = { hue: [0.55, 0, 1], sat: [0.7, 0, 1], bright: [1, 0, 2], alpha: [1, 0, 1] }
const TINT = '#define TINT(dh) (colour < 0.5 ? hsv(hue + (dh), sat, bright) : vec3(hue, sat, bright))\n'

// ---- Gradient: solid colour or a two-colour gradient (backgrounds, fills, masks)
defineShaderNode({
  type: 'sources/Gradient',
  params: {
    hueA: [0.6, 0, 1], satA: [0.8, 0, 1], brightA: [0.3, 0, 2], hueB: [0.9, 0, 1], satB: [0.8, 0, 1], brightB: [0.9, 0, 2],
    angle: [0.25, 0, 1], offset: [0, -1, 1], speed: [0, -2, 2], repeat: [1, 1, 8, 1], alpha: [1, 0, 1]
  },
  combos: { mode: ['linear', 'radial', 'angular', 'diamond', 'solid (A)'], ...COLOUR_MODE },
  frag: /* glsl */ `
vec3 pick(float a, float b, float c) { return colour < 0.5 ? hsv(a, b, c) : vec3(a, b, c); }
void main() {
  vec2 p = cuv(vUv), d = vec2(cos(angle * 2.0 * PI), sin(angle * 2.0 * PI));
  float t = mode < 0.5 ? dot(p, d) / (2.0 * length(vec2(aspect(), 1.0))) + 0.5
          : mode < 1.5 ? length(p) / length(vec2(aspect(), 1.0))
          : mode < 2.5 ? fract(atan(p.y, p.x) / (2.0 * PI) + 0.5 + angle)
          : mode < 3.5 ? (abs(p.x) + abs(p.y)) / (aspect() + 1.0) : 0.0;
  t = t * floor(repeat) + offset + uTime * speed;
  t = abs(fract(t * 0.5) * 2.0 - 1.0); // repeats ping-pong instead of hard seams
  vec3 c = mode > 3.5 ? pick(hueA, satA, brightA) : mix(pick(hueA, satA, brightA), pick(hueB, satB, brightB), t);
  gl_FragColor = vec4(c * alpha, alpha);
}`
})

// ---- Noise field: animated fbm / ridged / cells / plasma / turbulence
defineShaderNode({
  type: 'sources/Noise field',
  params: { scale: [3, 0.2, 20], speed: [0.2, 0, 3], detail: [4, 1, 8, 1], contrast: [1, 0.2, 4], spread: [0.3, 0, 1], ...COLOR },
  combos: { mode: ['fbm', 'ridged', 'cells', 'plasma', 'turbulence'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
float fbm(vec2 p, float ridged, float turb) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= detail) break;
    float v = noise(p);
    if (ridged > 0.5) v = 1.0 - abs(v * 2.0 - 1.0);
    if (turb > 0.5) v = abs(v * 2.0 - 1.0);
    s += v * a; n += a; p = rot(0.6) * p * 2.03 + 11.7; a *= 0.5;
  }
  return s / n;
}
float cells(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y), h = vec2(hash(i + o), hash(i + o + 17.3));
    h = 0.5 + 0.5 * sin(uTime * speed * 2.0 + 6.2831 * h);
    d = min(d, length(o + h - f));
  }
  return d;
}
void main() {
  vec2 p = cuv(vUv) * scale;
  float t = uTime * speed, v;
  if (mode < 0.5) v = fbm(p + t, 0.0, 0.0);
  else if (mode < 1.5) v = fbm(p + t, 1.0, 0.0);
  else if (mode < 2.5) v = cells(p);
  else if (mode < 3.5) v = 0.5 + 0.25 * (sin(p.x + t * 3.0) + sin(p.y * 1.3 - t * 2.0) + sin(length(p) * 1.7 - t * 2.3) + sin((p.x + p.y) * 0.7 + t)) * 0.5;
  else v = fbm(p + t, 0.0, 1.0);
  v = clamp((v - 0.5) * contrast + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(TINT(v * spread) * v * alpha, alpha);
}`
})

// ---- Oscilloscope XY: left vs right drawn as a line (Lissajous figures from stereo audio)
const SCOPE_POINTS = 1024
/** hsv → rgb (0..1), the same maths as the shaders' hsv() */
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const k = (n: number) => Math.min(1, Math.max(0, Math.abs((((h * 6 + n) % 6) + 6) % 6 - 3) - 1))
  return [v * (1 - s + s * k(0)), v * (1 - s + s * k(4)), v * (1 - s + s * k(2))]
}

// ---- Beam: a thick line (WebGL's own lines are 1 px, too thin for 1080p or for Glow) whose segments each have a
// brightness, for an oscilloscope beam's look. Max blending: where the line crosses itself or a faint jump passes over
// a bright stroke, the brighter one shows (normal blending let faint segments darken; additive turned joins white).
class Beam {
  material = new LineMaterial({ linewidth: 3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation })
  line: Line2
  constructor(public n: number) {
    const g = new LineGeometry()
    g.setPositions(new Float32Array(n * 3)) // allocates the segment buffers once; refilled in place every frame
    g.setColors(new Float32Array(n * 3))
    // premultiplied, and a segment's brightness fades its alpha too (MaxEquation skips the blend factors)
    this.material.onBeforeCompile = (sh) => (sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );', 'gl_FragColor = vec4( diffuseColor.rgb * alpha, alpha * vColor.r );'))
    this.line = new Line2(g, this.material)
    this.line.frustumCulled = false
  }
  /** Draw `count` points (x, y pairs in `xy`); `light[i]` is segment i's brightness (point i → i + 1). */
  update(xy: Float32Array, count: number, light: Float32Array, rgb: [number, number, number], alpha: number, thickness: number) {
    const g = this.line.geometry as any
    const pos = g.attributes.instanceStart.data, col = g.attributes.instanceColorStart.data
    for (let i = 0; i < count - 1; i++) {
      pos.array.set([xy[i * 2], xy[i * 2 + 1], 0, xy[i * 2 + 2], xy[i * 2 + 3], 0], i * 6)
      col.array.fill(light[i], i * 6, i * 6 + 6)
    }
    pos.needsUpdate = col.needsUpdate = true
    g.instanceCount = Math.max(0, count - 1)
    this.material.color.setRGB(...rgb)
    this.material.opacity = alpha
    this.material.linewidth = thickness * (res.h / 1080) // pixels at 1080p, scaled with the project resolution
    this.material.resolution.set(res.w, res.h)
  }
}
const nodeRgb = (n: AVNode): [number, number, number] => {
  const h = n.param('hue'), s = n.param('sat'), b = n.param('bright')
  return (n as any).w.colour.value === 'rgb' ? [h, s, b] : hsvToRgb(h, s, b)
}

class Scope extends Scene3D {
  static def = {
    type: 'sources/Oscilloscope XY',
    textures: ['spectrum'], // wire Audio In's spectrum (it carries the left / right waveforms)
    params: { size: [0.8, 0.1, 2], thickness: [3, 1, 20], beam: [0, 0, 1], ...COLOR },
    combos: { mode: ['xy', 'mid / side', 'polar'], ...COLOUR_MODE }
  } as any
  beam = new Beam(SCOPE_POINTS)
  xy = new Float32Array(SCOPE_POINTS * 2)
  light = new Float32Array(SCOPE_POINTS)
  scratch = new Float32Array(SCOPE_POINTS)

  constructor() {
    super()
    this.scene.add(this.beam.line)
  }

  onExecute() {
    const t = this.tex('spectrum') as THREE.DataTexture
    // full-precision waveforms from Audio In when it sends them, else the 8-bit copy inside the spectrum image
    const lr: [Float32Array, Float32Array] | undefined = t?.userData?.lr, d = t?.image?.data as Uint8Array
    const count = lr ? Math.min(SCOPE_POINTS, lr[0].length) : 512
    const at = (c: number, i: number) => (lr ? lr[c][i] : d && d.length >= 2048 ? d[1024 + c * 512 + i] / 128 - 1 : 0)
    const size = this.param('size'), mode = this.combo('mode'), p = this.xy
    for (let i = 0; i < count; i++) {
      const l = at(0, i), r = at(1, i)
      let x = l, y = r
      if (mode === 1) (x = (l - r) * Math.SQRT1_2), (y = (l + r) * Math.SQRT1_2)
      if (mode === 2) {
        const a = (i / count) * Math.PI * 2, rad = 0.5 + l * 0.5
        ;(x = Math.cos(a) * rad), (y = Math.sin(a) * rad)
      }
      p[i * 2] = x * size
      p[i * 2 + 1] = y * size
    }
    beamLight(p, count, this.param('beam'), this.light, this.scratch)
    this.beam.update(p, count, this.light, nodeRgb(this), this.param('alpha'), this.param('thickness'))
    this.render3D(true)
  }
}
register(Scope)

// ---- Plexus: dots drifting and bouncing around, with a line between any two that come close (the "constellation"
// look). Unlike Particles each dot needs its neighbours, so they're moved here and every pair is checked each frame:
// 500 dots is 125,000 checks, well under a millisecond.
const PLEXUS_MAX = 500, PLEXUS_LINKS = 20000
// the wired map colours dots and lines by where they are on screen
const MAP_GLSL = 'uniform sampler2D map; uniform float mapOn; uniform vec2 pxRes;\n'
class Plexus extends Scene3D {
  static def = {
    type: '3d/Plexus',
    textures: ['map'],
    params: { count: [150, 10, PLEXUS_MAX, 1], link: [0.35, 0.05, 1], speed: [0.3, 0, 3], dots: [4, 0, 20], lines: [1.5, 0.5, 8], spin: [0.1, -2, 2], ...COLOR, ...CAM },
    combos: { mode: ['2d', '3d'], ...COLOUR_MODE, ...STEREO }
  } as any
  xyz = new Float32Array(PLEXUS_MAX * 3)
  vel = new Float32Array(PLEXUS_MAX * 3)
  made = 0 // dots given a place and direction so far (lowering count keeps them, raising it adds new ones)
  mapU = { map: { value: black as THREE.Texture }, mapOn: { value: 0 }, pxRes: { value: new THREE.Vector2() } }
  rig = new THREE.Group() // dots + lines, turned by spin
  lineMat = new LineMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })
  lines: LineSegments2
  dots: THREE.Points
  dotU = { ...this.mapU, size: { value: 4 }, flat2d: { value: 1 }, tint: { value: new THREE.Color() }, alpha: { value: 1 } }

  constructor() {
    super()
    const g = new LineSegmentsGeometry()
    g.setPositions(new Float32Array(PLEXUS_LINKS * 6)) // segment buffers allocated once, refilled in place every frame
    g.setColors(new Float32Array(PLEXUS_LINKS * 6))
    // additive and premultiplied; a line's vertex colour is its strength (1 close up, 0 at the link distance)
    this.lineMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.mapU)
      sh.fragmentShader = MAP_GLSL + sh.fragmentShader.replace(
        'gl_FragColor = vec4( diffuseColor.rgb, alpha );',
        'gl_FragColor = vec4((mapOn > 0.5 ? texture2D(map, gl_FragCoord.xy / pxRes).rgb * vColor.r : diffuseColor.rgb) * alpha, alpha * vColor.r);'
      )
    }
    this.lines = new LineSegments2(g, this.lineMat)
    this.lines.frustumCulled = false
    const dg = new THREE.BufferGeometry()
    dg.setAttribute('position', new THREE.BufferAttribute(this.xyz, 3))
    this.dots = new THREE.Points(dg, new THREE.ShaderMaterial({
      uniforms: this.dotU,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: /* glsl */ `uniform float size, flat2d; uniform vec2 pxRes;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * pxRes.y / 1080.0 * (flat2d > 0.5 ? 1.0 : 3.0 / -mv.z);
}`,
      fragmentShader: MAP_GLSL + /* glsl */ `uniform vec3 tint; uniform float alpha;
void main() {
  float m = smoothstep(0.5, 0.3, length(gl_PointCoord - 0.5)) * alpha;
  gl_FragColor = vec4((mapOn > 0.5 ? texture2D(map, gl_FragCoord.xy / pxRes).rgb : tint) * m, m);
}`
    }))
    this.dots.frustumCulled = false
    this.rig.add(this.lines, this.dots)
    this.scene.add(this.rig)
  }

  onExecute() {
    const flat = this.w.mode.value === '2d', n = Math.round(this.param('count')), p = this.xyz, v = this.vel
    const box = [flat ? res.w / res.h : 1, 1, flat ? 0 : 1] // 2d: the frame; 3d: a cube in front of the camera
    for (; this.made < n; this.made++) {
      const i = this.made * 3, a = Math.random() * Math.PI * 2, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = 0.5 + Math.random() * 0.5
      for (let k = 0; k < 3; k++) p[i + k] = (Math.random() * 2 - 1) * box[k]
      ;(v[i] = Math.cos(a) * r * s), (v[i + 1] = Math.sin(a) * r * s), (v[i + 2] = z * s)
    }
    const step = this.param('speed') * 0.15 * clock.dt
    for (let i = 0; i < n * 3; i++) {
      const b = box[i % 3]
      p[i] += v[i] * step
      if (Math.abs(p[i]) > b + 0.05) p[i] = (Math.random() * 2 - 1) * b // outside the box (mode or shape changed): somewhere inside
      else if (p[i] > b || p[i] < -b) (p[i] = Math.max(-b, Math.min(b, p[i]))), (v[i] = -v[i]) // bounce off the walls
    }
    // a line for every pair closer than `link`, stronger the closer they are
    const L = this.param('link'), g = this.lines.geometry as any
    const seg = g.attributes.instanceStart.data.array as Float32Array, col = g.attributes.instanceColorStart.data.array as Float32Array
    let k = 0
    for (let i = 0; i < n && k < PLEXUS_LINKS; i++)
      for (let j = i + 1; j < n && k < PLEXUS_LINKS; j++) {
        const dx = p[i * 3] - p[j * 3], dy = p[i * 3 + 1] - p[j * 3 + 1], dz = p[i * 3 + 2] - p[j * 3 + 2]
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 >= L * L) continue
        seg.set(p.subarray(i * 3, i * 3 + 3), k * 6)
        seg.set(p.subarray(j * 3, j * 3 + 3), k * 6 + 3)
        col.fill(1 - Math.sqrt(d2) / L, k * 6, k * 6 + 6)
        k++
      }
    g.attributes.instanceStart.data.needsUpdate = g.attributes.instanceColorStart.data.needsUpdate = true
    g.instanceCount = k
    this.dots.geometry.attributes.position.needsUpdate = true
    this.dots.geometry.setDrawRange(0, n)
    const rgb = nodeRgb(this), alpha = this.param('alpha')
    this.lineMat.color.setRGB(...rgb)
    this.lineMat.opacity = alpha
    this.lineMat.linewidth = this.param('lines') * (res.h / 1080) // pixels at 1080p, scaled with the project resolution
    this.lineMat.resolution.set(res.w, res.h)
    this.dotU.tint.value.setRGB(...rgb)
    this.dotU.alpha.value = alpha
    this.dotU.size.value = this.param('dots')
    this.dotU.flat2d.value = flat ? 1 : 0
    this.mapU.pxRes.value.set(res.w, res.h)
    this.mapU.map.value = this.tex('map')
    this.mapU.mapOn.value = this.input('map') ? 1 : 0
    this.rig.rotation.y = flat ? 0 : this.param('spin') * globals.uTime.value
    this.render3D(flat)
  }
}
register(Plexus)

// ---- Phyllotaxis: seeds packed the way a sunflower does it, each one a fixed angle round from the last (137.5°, the
// golden angle) and further out. Nudging the angle off golden breaks the packing into spokes and spirals within spirals.
const PHYLLO_MAX = 4000
class Phyllotaxis extends Scene3D {
  static def = {
    type: 'sources/Phyllotaxis',
    params: {
      count: [800, 10, PHYLLO_MAX, 1], angle: [137.508, 120, 160], sweep: [0, -1, 1], size: [0.9, 0.1, 2], dots: [12, 1, 60],
      ripple: [0, 0, 1], spin: [0.05, -1, 1], spread: [0.4, 0, 1], ...COLOR
    },
    combos: COLOUR_MODE
  } as any
  xyz = new Float32Array(PHYLLO_MAX * 3)
  rgb = new Float32Array(PHYLLO_MAX * 3)
  big = new Float32Array(PHYLLO_MAX)
  swept = 0 // degrees the sweep has moved the angle so far
  turned = 0
  u = { px: { value: 1 }, alpha: { value: 1 } }
  dots: THREE.Points
  constructor() {
    super()
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new THREE.BufferAttribute(this.rgb, 3))
    g.setAttribute('big', new THREE.BufferAttribute(this.big, 1))
    this.dots = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `attribute vec3 color; attribute float big; uniform float px; varying vec3 vC;
void main() { vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = px * big; }`,
      fragmentShader: /* glsl */ `uniform float alpha; varying vec3 vC;
void main() { float m = smoothstep(0.5, 0.4, length(gl_PointCoord - 0.5)) * alpha; gl_FragColor = vec4(vC * m, m); }`
    }))
    this.dots.frustumCulled = false
    this.scene.add(this.dots)
  }
  onExecute() {
    const n = Math.round(this.param('count')), size = this.param('size'), ripple = this.param('ripple'), spread = this.param('spread')
    this.swept += this.param('sweep') * clock.dt
    this.turned += this.param('spin') * clock.dt * Math.PI * 2
    const step = ((this.param('angle') + this.swept) * Math.PI) / 180, t = globals.uTime.value
    const hsv = this.w.colour.value !== 'rgb', h = this.param('hue'), sa = this.param('sat'), b = this.param('bright'), flat = nodeRgb(this)
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, r = size * Math.sqrt(f), th = i * step + this.turned
      this.xyz[i * 3] = r * Math.cos(th)
      this.xyz[i * 3 + 1] = r * Math.sin(th)
      this.big[i] = 1 + ripple * Math.max(0, Math.sin(f * 12 - t * 6)) // a ring of swollen seeds rolling outwards
      this.rgb.set(hsv ? hsvToRgb(h + spread * f, sa, b) : flat, i * 3)
    }
    const g = this.dots.geometry
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.big.needsUpdate = true
    g.setDrawRange(0, n)
    this.u.px.value = (this.param('dots') * res.h) / 1080
    this.u.alpha.value = this.param('alpha')
    this.render3D(true)
  }
}
register(Phyllotaxis)

// ---- Curve: parametric line figures (Lissajous, rose, spirograph…) or an SVG's outlines, drawn as a scope beam
const CURVE_POINTS = 4096
class Curve extends Scene3D {
  static def = {
    type: 'sources/Curve',
    textures: ['spectrum'], // optional: Audio In's spectrum, whose live waveform shakes the line
    params: {
      audio: [0.3, 0, 1],
      a: [3, 0, 16], b: [2, 0, 16], c: [0.5, 0, 1], phase: [0, 0, 1], drift: [0.05, -1, 1],
      draw: [1, 0, 1], trace: [0, 0, 20], tail: [1, 0.02, 1], beam: [0.6, 0, 1], wobble: [0, 0, 1],
      size: [0.8, 0.1, 2], rotation: [0, 0, 1], spin: [0, -1, 1], thickness: [3, 1, 20], circles: [60, 1, EPI_MAX, 1], rings: [0.4, 0, 1], ...COLOR
    },
    combos: { shape: [...CURVES], mode: ['line', 'epicycles'], font: FONTS, ...COLOUR_MODE }
  } as any
  beam = new Beam(CURVE_POINTS)
  ring = new Beam(EPI_MAX * (EPI_SEG + 1) + 1) // epicycles: every circle and arm as one line
  ringXY = new Float32Array((EPI_MAX * (EPI_SEG + 1) + 1) * 2)
  ringLight = new Float32Array(EPI_MAX * (EPI_SEG + 1) + 1)
  xy = new Float32Array(CURVE_POINTS * 2)
  xyz = new Float32Array(CURVE_POINTS * 3) // attractors are 3D
  attractorKey = ''
  text: { key: string; pts: Float32Array | null } = { key: '', pts: null }
  light = new Float32Array(CURVE_POINTS)
  scratch = new Float32Array(CURVE_POINTS)
  svg: Float32Array | null = null // the loaded SVG, sampled to CURVE_POINTS points
  drifted = 0 // phase, spin and trace are integrated, so wiring audio into their speeds never makes them jump
  spun = 0
  head = 0

  constructor() {
    super()
    this.scene.add(this.ring.line, this.beam.line)
    this.properties.svg = ''
    this.w.load = this.addWidget('button', 'load svg', null, () =>
      window.av.pickFile('svg').then((p) => p && this.loadFile(p), (e) => (this.w.load.label = `⚠ couldn't open the file picker: ${e?.message ?? e}`))
    )
    this.w.help = this.addWidget('info', 'help', null)
    this.w.text = this.addWidget('text', 'text', 'PATCHFLOW')
    const ws = (this as any).widgets // the a / b / c help, text, font and SVG button sit under the shape dropdown
    for (const w of [this.w.load, this.w.font, this.w.text, this.w.help]) ws.splice(ws.indexOf(w), 1), ws.splice(ws.indexOf(this.w.shape) + 1, 0, w)
  }
  onConfigure(info) {
    super.onConfigure(info)
    if (this.properties.svg) this.loadSvg()
  }
  loadFile(path: string) {
    this.properties.svg = path
    this.w.shape.value = 'svg'
    this.loadSvg()
  }
  async loadSvg() {
    const path: string = this.properties.svg
    this.w.load.label = fileLabel('load svg', path, 'loading…')
    try {
      const pts = await sampleSvg(mediaUrl(path), CURVE_POINTS)
      if (path !== this.properties.svg) return
      this.svg = pts
      this.w.load.label = fileLabel('load svg', path)
    } catch (e) {
      console.warn('Curve:', path, e)
      this.w.load.label = `⚠ ${fileLabel('', path)}: ${e?.message ?? e}`
    }
  }

  /** The text's letter outlines as CURVE_POINTS points, left to right (redrawn only when the text or font changes). */
  textPoints() {
    const lines = String(this.w.text.value ?? '').split('\\n'), font = `bold 160px ${this.w.font.value}`, key = lines.join('\n') + font
    if (key === this.text.key) return this.text.pts
    this.text.key = key
    this.text.pts = null
    if (!lines.join('').trim()) return null
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!, LH = 190, pad = 20
    ctx.font = font
    ctx.canvas.width = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + pad * 2
    ctx.canvas.height = lines.length * LH + pad * 2
    ctx.font = font // (resizing the canvas resets it)
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'top'
    lines.forEach((l, i) => ctx.fillText(l, pad, pad + i * LH))
    const { data, width, height } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
    const alpha = new Uint8Array(width * height)
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]
    // letters in reading order: by line, then left to right (a letter's hole right after its outside)
    const outlines = traceContours(alpha, width, height)
      .map((l) => ({ l, x: Math.min(...l.map((p) => p[0])), row: Math.floor((Math.min(...l.map((p) => p[1])) - pad + 20) / LH) }))
      .sort((a, b) => a.row - b.row || a.x - b.x)
      .map((o) => o.l)
    const pts = new Float32Array(CURVE_POINTS * 2)
    if (!polylinesToPoints(outlines, CURVE_POINTS, pts)) return null
    for (let i = 1; i < pts.length; i += 2) pts[i] = -pts[i] // canvas y points down
    fit(pts, CURVE_POINTS, true)
    return (this.text.pts = pts)
  }

  onExecute() {
    const dt = clock.dt, shape = this.w.shape.value as CurveShape, n = CURVE_POINTS, p = this.xy
    this.w.help.label = CURVE_HELP[shape] ?? ''
    this.drifted += this.param('drift') * dt
    this.spun += this.param('spin') * dt
    this.head += this.param('trace') * dt
    const phase = (this.param('phase') + this.drifted) * Math.PI * 2
    const epi = this.w.mode.value === 'epicycles', drawn = shape === 'svg' || shape === 'text'
    if (drawn) {
      const src = shape === 'svg' ? this.svg : this.textPoints()
      if (!src) return this.beam.update(p, 0, this.light, [0, 0, 0], 0, 1), this.render3D(true) // nothing to draw yet: empty
      // phase moves where along the drawing the beam starts (matters for draw and trace). Epicycles add it to the
      // circles' time instead: shifting the points would resample them differently every frame, so the figure wobbles
      const k = epi ? 0 : Math.floor((((phase / (Math.PI * 2)) % 1) + 1) % 1 * n)
      p.set(src.subarray(k * 2), 0)
      p.set(src.subarray(0, k * 2), (n - k) * 2)
    } else if ((ATTRACTORS as readonly string[]).includes(shape)) {
      const a = this.param('a'), b = this.param('b'), c = this.param('c'), key = `${shape}:${a}:${b}:${c}`
      if (key !== this.attractorKey) attractorPoints(shape as any, a, b, c, n, this.xyz), (this.attractorKey = key) // turning it is free; reshaping re-runs the system
      // turn it round the vertical axis by the phase, look down at it slightly, in perspective
      const q = this.xyz, cs = Math.cos(phase), sn = Math.sin(phase), ct = Math.cos(0.35), st = Math.sin(0.35)
      for (let i = 0; i < n; i++) {
        const x = q[i * 3] * cs + q[i * 3 + 2] * sn, z = -q[i * 3] * sn + q[i * 3 + 2] * cs, y = q[i * 3 + 1]
        const y2 = y * ct - z * st, z2 = y * st + z * ct, k = 3 / (3 + z2)
        p[i * 2] = x * k
        p[i * 2 + 1] = y2 * k
      }
    } else curvePoints(shape, this.param('a'), this.param('b'), this.param('c'), phase, n, p)
    // the music shakes the line: the live waveform (last ~21 ms) laid along the figure, pushing each point out
    // from the line, so low notes bend it and high ones fuzz it, like oscilloscope music
    const t = this.tex('spectrum') as THREE.DataTexture, lr: Float32Array[] | undefined = t?.userData?.lr, amt = this.param('audio') * 0.25
    if (lr && amt > 0) {
      const wave = lr[0], m = wave.length
      for (let i = 0; i < n; i++) {
        const j = Math.min(n - 1, i + 1), h = Math.max(0, i - 1) // normal from the neighbours
        let nx = -(p[j * 2 + 1] - p[h * 2 + 1]), ny = p[j * 2] - p[h * 2]
        const len = Math.hypot(nx, ny) || 1
        const k = Math.floor((i / n) * m), v = ((wave[k] + lr[1][k]) / 2) * amt
        this.scratch[i] = v * (nx / len) // (scratch is free until beamLight)
        this.light[i] = v * (ny / len)
      }
      for (let i = 0; i < n; i++) (p[i * 2] += this.scratch[i]), (p[i * 2 + 1] += this.light[i])
    }
    if (epi) this.w.help.label = 'epicycles: circles = how many, rings = their brightness, trace = speed, tail = trail'
    let count: number, rings = 0
    if (epi) {
      // the beam head is the tip of a chain of turning circles; laps per second = trace (0 → a slow 0.1)
      if (this.param('trace') === 0) this.head += 0.1 * dt
      ;[count, rings] = epicycles(p, n, Math.round(this.param('circles')), this.head + (drawn ? phase / (Math.PI * 2) : 0), this.param('tail'), this.param('rings'), this.param('beam'), this.ringXY, this.ringLight, this.light)
    } else {
    beamLight(p, n, this.param('beam'), this.light, this.scratch)
    // draw: how much of the figure is shown; trace: a beam head running round it, the lit tail fading behind it
    count = Math.max(2, Math.round(this.param('draw') * n))
    const trace = this.param('trace'), tail = this.param('tail'), head = this.head - Math.floor(this.head)
    if (trace > 0) for (let i = 0; i < count - 1; i++) {
      const age = (((head - i / count) % 1) + 1) % 1 // 0 = just drawn
      this.light[i] *= Math.max(0, 1 - age / tail)
    }
    }
    // place it: wobble (scope noise), rotation + spin, size; the figure's 1 = the frame's half height
    const wob = this.param('wobble') * 0.03, rot = (this.param('rotation') + this.spun) * Math.PI * 2, size = this.param('size')
    const cs = Math.cos(rot) * size, sn = Math.sin(rot) * size
    for (let i = 0; i < count; i++) {
      const x = p[i * 2] + (Math.random() - 0.5) * wob, y = p[i * 2 + 1] + (Math.random() - 0.5) * wob
      p[i * 2] = x * cs - y * sn
      p[i * 2 + 1] = x * sn + y * cs
    }
    const q = this.ringXY
    for (let i = 0; i < rings; i++) {
      const x = q[i * 2], y = q[i * 2 + 1]
      q[i * 2] = x * cs - y * sn
      q[i * 2 + 1] = x * sn + y * cs
    }
    this.ring.update(q, rings, this.ringLight, nodeRgb(this), this.param('alpha'), Math.max(1, this.param('thickness') * 0.4))
    this.beam.update(p, count, this.light, nodeRgb(this), this.param('alpha'), this.param('thickness'))
    this.render3D(true)
  }
}
register(Curve)

/**
 * An SVG file's lines and shape outlines (paths, lines, polylines, polygons, rects, circles, ellipses) as `n` points
 * in drawing order, spaced evenly along their length, centred and fitted to ±1 with y up. Text and fills are ignored.
 */
async function sampleSvg(url: string, n: number) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('file not found')
  const doc = new DOMParser().parseFromString(await res.text(), 'image/svg+xml')
  if (doc.documentElement.nodeName.toLowerCase() !== 'svg') throw new Error('not an SVG file')
  // measured in the page (getCTM needs layout), off-screen and invisible
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none'
  host.append(document.importNode(doc.documentElement, true))
  document.body.append(host)
  try {
    const els = [...host.querySelectorAll<SVGGeometryElement>('path, line, polyline, polygon, rect, circle, ellipse')].filter((e) => e.getTotalLength?.() > 0)
    const lens = els.map((e) => e.getTotalLength()), total = lens.reduce((x, y) => x + y, 0)
    if (!total) throw new Error('no lines or outlines to draw (convert text to outlines)')
    const counts = lens.map((l) => Math.max(2, Math.floor((n * l) / total)))
    counts[lens.indexOf(Math.max(...lens))] += n - counts.reduce((x, y) => x + y, 0) // rounding left over: to the longest
    const out = new Float32Array(n * 2)
    let k = 0
    els.forEach((e, j) => {
      const m = e.getCTM() ?? new DOMMatrix()
      for (let i = 0; i < counts[j] && k < n; i++, k++) {
        const q = e.getPointAtLength((lens[j] * i) / (counts[j] - 1)).matrixTransform(m)
        out[k * 2] = q.x
        out[k * 2 + 1] = -q.y // SVG y points down
      }
    })
    for (; k < n; k++) out.set(out.subarray((k - 1) * 2, k * 2), k * 2) // (only if there were more shapes than points)
    fit(out, n, true)
    return out
  } finally {
    host.remove()
  }
}

// ---- Spectrogram: frequency over time, as a flat scrolling waterfall or a 3D terrain
const ROWS = 256
class Spectrogram extends Scene3D {
  static def = {
    type: 'sources/Spectrogram',
    textures: ['spectrum'],
    params: { height: [0.6, 0, 2], spread: [0.5, 0, 1], tilt: [0.35, 0, 0.5], ...COLOR, distance: [3, 1, 10], eyeSep: [0.08, 0, 0.4] },
    combos: { mode: ['2d waterfall', '3d terrain'], ...COLOUR_MODE, ...STEREO }
  } as any
  hist = new THREE.DataTexture(new Uint8Array(512 * ROWS), 512, ROWS, THREE.RedFormat)
  head = 0
  u: Record<string, THREE.IUniform> = { hist: { value: this.hist }, head: { value: 0 }, height: { value: 0 }, spread: { value: 0 }, hue: { value: 0 }, sat: { value: 0 }, bright: { value: 1 }, alpha: { value: 1 }, colour: { value: 0 }, flat2d: { value: 0 } }
  mesh: THREE.Mesh

  constructor() {
    super()
    this.hist.magFilter = this.hist.minFilter = THREE.LinearFilter
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2, 255, 127),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
uniform sampler2D hist; uniform float head, height, flat2d;
varying float vV; varying vec2 vUv;
float at(vec2 uv) { return texture2D(hist, vec2(uv.x * uv.x, fract((head + 0.5) / ${ROWS}.0 - (1.0 - uv.y)))).r; } // newest at the top / front
void main() {
  vUv = uv; vV = at(uv);
  vec3 p = position + vec3(0, 0, flat2d > 0.5 ? 0.0 : vV * height);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform float spread, hue, sat, bright, alpha, colour;
varying float vV; varying vec2 vUv;
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(mod(h * 6.0 + vec3(0, 4, 2), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1), k, s); }
void main() {
  vec3 c = colour < 0.5 ? hsv(hue + vV * spread, sat, bright * vV) : vec3(hue, sat, bright) * vV;
  gl_FragColor = vec4(c * alpha, alpha);
}`
      })
    )
    this.scene.add(this.mesh)
  }

  onExecute() {
    const d = (this.tex('spectrum') as THREE.DataTexture).image?.data as Uint8Array
    this.head = (this.head + 1) % ROWS
    if (d) (this.hist.image.data as Uint8Array).set(d.subarray(0, 512), this.head * 512)
    this.hist.needsUpdate = true
    const flat = this.w.mode.value === '2d waterfall'
    for (const k of ['height', 'spread', 'hue', 'sat', 'bright', 'alpha']) this.u[k].value = this.param(k)
    this.u.head.value = this.head
    this.u.colour.value = this.combo('colour')
    this.u.flat2d.value = flat ? 1 : 0
    const a = this.persp.aspect || 16 / 9
    this.mesh.scale.set(flat ? a : 2.4, flat ? 1 : 1.35, 1)
    this.mesh.rotation.x = flat ? 0 : -Math.PI * this.param('tilt')
    this.render3D(flat)
  }

  onRemoved() {
    super.onRemoved()
    this.hist.dispose()
  }
}
register(Spectrogram)

// ---- Custom shader: paste GLSL (Shadertoy mainImage or plain main). Every
//      "uniform float name; // min..max = default" line becomes a slider with a wireable input.
const DEFAULT_CODE = `// Shadertoy-style: write mainImage() (iTime, iResolution, iChannel0/1),
// or a plain main() using vUv and gl_FragColor.
// Each "uniform float name; // min..max = default" becomes a slider you can wire.
uniform float speed; // 0..3 = 1
uniform float zoom;  // 0.5..8 = 3
uniform float glow;  // 0..2 = 1

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.xy;
  vec2 p = (uv - 0.5) * vec2(iResolution.x / iResolution.y, 1.0) * zoom;
  float t = iTime * speed;
  float v = sin(p.x + t) + sin(p.y * 1.3 - t) + sin(length(p) * 2.0 - t * 1.7);
  vec3 col = 0.5 + 0.5 * cos(v + vec3(0.0, 2.0, 4.0));
  fragColor = vec4(col * glow, 1.0) + texture(iChannel0, uv);
}`
const UNIFORM = /uniform\s+float\s+(\w+)\s*;\s*(?:\/\/\s*(-?[\d.]+)\s*(?:\.\.|–|to)\s*(-?[\d.]+)(?:\s*=\s*(-?[\d.]+))?)?/g

class CustomShader extends AVNode {
  static def = { type: 'sources/Custom shader', textures: ['iChannel0', 'iChannel1'] } as any
  idef: any = null
  target = makeTarget()
  mat: THREE.ShaderMaterial | null = null
  u: Record<string, THREE.IUniform> = { uTime: globals.uTime, uRes: globals.uRes, iChannel0: { value: black }, iChannel1: { value: black } }
  status: any

  get def() {
    return this.idef ?? (this.constructor as any).def
  }

  constructor() {
    super()
    this.properties.code = DEFAULT_CODE
    this.addOutput('out', 'texture')
    this.addWidget('code', 'code', DEFAULT_CODE, (v: string) => ((this.properties.code = v), this.compile()))
    this.status = this.addWidget('info', 'status', null)
    this.compile()
  }

  onConfigure(info: any) {
    this.widgets.find((w) => w.type === 'code').value = this.properties.code
    this.compile() // creates the sliders the code declares, so saved values can land on them
    super.onConfigure(info)
  }

  /** Rebuild sliders from the code's uniforms (keeping values / wires of ones that stay), then the material. */
  compile() {
    const code: string = this.properties.code ?? ''
    const params: Record<string, Range> = {}
    // only real declarations: skip comment lines / blocks (a trailing "// min..max" comment is what we want)
    const live = code.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
    for (const m of live.matchAll(UNIFORM)) {
      const min = m[2] !== undefined ? Number(m[2]) : 0, max = m[3] !== undefined ? Number(m[3]) : 1
      params[m[1]] = [m[4] !== undefined ? Number(m[4]) : min, min, max]
    }
    const old = Object.keys(this.idef?.params ?? {})
    for (const k of old.filter((k) => !(k in params))) {
      // param removed from the code: drop its slider, input and any wire into it
      for (const l of [...(this.graph?.links.values() ?? [])]) if (l.to === this.id && l.in === k) this.graph.disconnect(l.id)
      this.inputs = this.inputs.filter((i) => i.name !== k)
      this.widgets = this.widgets.filter((w) => w !== this.w[k])
      delete this.w[k]
    }
    this.idef = { ...(this.constructor as any).def, params }
    for (const [k, r] of Object.entries(params)) if (!this.w[k]) this.addParam(k, r)
    // keep the code box and status after the sliders
    this.widgets.sort((a, b) => (a.type === 'code' ? 1 : a.type === 'info' ? 2 : 0) - (b.type === 'code' ? 1 : b.type === 'info' ? 2 : 0))
    for (const k in params) this.u[k] ??= { value: 0 }

    const shadertoy = /void\s+mainImage\s*\(/.test(code)
    this.mat?.dispose()
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      uniforms: this.u,
      depthTest: false,
      fragmentShader: `varying vec2 vUv;
uniform float uTime; uniform vec2 uRes;
uniform sampler2D iChannel0, iChannel1;
#define iTime uTime
#define iResolution vec3(uRes, 1.0)
#line 1
${code}
${shadertoy ? 'void main() { vec4 c = vec4(0); mainImage(c, vUv * uRes); gl_FragColor = c; }' : ''}`
    })
    this.status.label = 'compiling…'
    this.checked = false
    this.graph?.changed() // sliders may have changed
  }
  checked = false

  onExecute() {
    this.u.iChannel0.value = this.tex('iChannel0')
    this.u.iChannel1.value = this.tex('iChannel1')
    for (const k in this.idef?.params ?? {}) this.u[k].value = this.param(k)
    if (this.checked && this.boxcolor) return this.setOutputData(0, black) // failed to compile: don't draw it (GL errors) until fixed
    pass(this.mat, this.target)
    if (!this.checked) {
      // three reports compile errors on the program it built for this material
      this.checked = true
      const d = (renderer.properties.get(this.mat) as any).currentProgram?.diagnostics
      const log: string = d && !d.runnable ? d.fragmentShader.log || d.programLog : ''
      this.status.label = log ? `⚠ ${log.trim().split('\n').slice(0, 3).join('\n')}` : '✓ compiled'
      this.boxcolor = log ? '#f33' : null
    }
    this.setOutputData(0, this.boxcolor ? black : this.target.texture)
  }

  onRemoved() {
    freeTarget(this.target)
    this.mat?.dispose()
  }
}
register(CustomShader)


// ---- Fractal: Julia / Mandelbrot / burning ship, smooth-coloured; zoom is in doublings (each step = 2× closer)
defineShaderNode({
  type: 'sources/Fractal',
  params: { zoom: [0, 0, 14], x: [0, -2, 2], y: [0, -2, 2], cx: [-0.8, -1.5, 1.5], cy: [0.156, -1.5, 1.5], iterations: [120, 16, 500, 1], spread: [1, 0, 4], speed: [0.05, -1, 1], ...COLOR },
  combos: { mode: ['julia', 'mandelbrot', 'burning ship'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv) * 1.5 / exp2(zoom) + vec2(x + (mode > 0.5 ? -0.5 : 0.0), y);
  vec2 z = mode < 0.5 ? p : vec2(0), c = mode < 0.5 ? vec2(cx, cy) : p;
  float n = 0.0;
  bool escaped = false;
  for (int i = 0; i < 500; i++) {
    if (float(i) >= iterations) break;
    if (mode > 1.5) z = abs(z);
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    if (dot(z, z) > 256.0) { escaped = true; break; }
    n += 1.0;
  }
  if (!escaped) { gl_FragColor = vec4(0); return; } // inside the set: empty
  float sn = n - log2(log2(dot(z, z))) + 4.0; // smooth: no colour bands between iteration counts
  float v = 1.0 - exp(-sn * 0.08);
  gl_FragColor = vec4(TINT(sn * 0.02 * spread + uTime * speed) * v * alpha, v * alpha);
}`
})

// ---- Cellular: Game of Life or reaction-diffusion (Gray-Scott), simulated on the GPU on a grid of `cell`-px cells
const SIM = /* glsl */ `
uniform sampler2D state, seedTex; uniform vec2 grid; uniform float mode, chaos, feed, kill, frameSeed, burst;
// integer hash: evenly spread even at one-in-a-million odds (the sin() hash clumps on GPUs and fires far too often)
float rnd(vec2 g, float k) {
  uvec2 q = uvec2(g + 4096.0) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y ^ uint((frameSeed + k) * 16777216.0)) * 1597334673u;
  n ^= n >> 16; n *= 2246822519u; n ^= n >> 13;
  return float(n) / 4294967295.0;
}
vec4 S(vec2 o) { return texture2D(state, fract(vUv + o / grid)); } // the grid wraps round at the edges
void main() {
  vec4 c = S(vec2(0));
  vec2 g = floor(vUv * grid);
  bool painted = luma(texture2D(seedTex, vUv).rgb) > 0.5; // bright parts of the seed input stay alive / keep feeding
  if (mode < 0.5) {
    float n = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) if (i != 0 || j != 0) n += step(0.5, S(vec2(i, j)).r);
    float next = c.r > 0.5 ? float(n == 2.0 || n == 3.0) : float(n == 3.0);
    if (rnd(g, 0.0) < chaos * 0.003 || (burst > 0.5 && rnd(g, 0.5) < 0.25) || painted) next = 1.0;
    gl_FragColor = vec4(next, max(next, c.g * 0.88), 0.0, 1.0); // g: a fading trail where cells lived
  } else {
    vec2 lap = (S(vec2(1, 0)) + S(vec2(-1, 0)) + S(vec2(0, 1)) + S(vec2(0, -1))).rg * 0.2
             + (S(vec2(1, 1)) + S(vec2(-1, 1)) + S(vec2(1, -1)) + S(vec2(-1, -1))).rg * 0.05 - c.rg;
    float A = c.r, B = c.g, r = A * B * B;
    A += lap.x - r + feed * (1.0 - A);
    B += 0.5 * lap.y + r - (kill + feed) * B;
    // new drops are 4×4-cell blocks: a single cell is too small to grow
    if (rnd(floor(g / 4.0), 0.0) < chaos * 0.00005 || (burst > 0.5 && rnd(floor(g / 6.0), 0.5) < 0.02) || painted) B = 1.0;
    gl_FragColor = vec4(clamp(A, 0.0, 1.0), clamp(B, 0.0, 1.0), 0.0, 1.0);
  }
}`
class Cellular extends shaderNode({
  type: 'sources/Cellular',
  textures: ['seed'],
  params: { cell: [4, 1, 16, 1], speed: [1, 0, 4], chaos: [0.1, 0, 1], reseed: [0, 0, 1], feed: [0.037, 0.01, 0.1], kill: [0.06, 0.045, 0.07], spread: [0.3, 0, 1], ...COLOR },
  combos: { mode: ['life', 'reaction-diffusion'], ...COLOUR_MODE },
  uniforms: 'uniform sampler2D state; uniform vec2 grid;',
  frag:
    TINT +
    /* glsl */ `
void main() {
  vec4 s;
  float v;
  if (mode < 0.5) { s = texture2D(state, (floor(vUv * grid) + 0.5) / grid); v = max(s.r, s.g * 0.5); } // crisp cells + trails
  else { s = texture2D(state, vUv); v = smoothstep(0.1, 0.45, s.g); }
  float age = mode < 0.5 ? 1.0 - s.g : s.g;
  gl_FragColor = vec4(TINT(age * spread) * v * alpha, v * alpha);
}`
}) {
  sim = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false })) // 32-bit: half floats turn reaction-diffusion into noise
  mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: COMMON + SIM,
    uniforms: { ...globals, state: { value: black }, seedTex: { value: black }, grid: { value: new THREE.Vector2() }, mode: { value: 0 }, chaos: { value: 0 }, feed: { value: 0 }, kill: { value: 0 }, frameSeed: { value: 0 }, burst: { value: 0 } },
    depthTest: false
  })
  init = new THREE.ShaderMaterial({
    vertexShader: VERT,
    // life: a quarter of the cells alive; reaction-diffusion: all A, with scattered drops of B
    fragmentShader: COMMON + 'uniform vec2 grid; uniform float mode, frameSeed; void main() { vec2 g = floor(vUv * grid); gl_FragColor = mode < 0.5 ? vec4(step(hash(g + frameSeed), 0.25), 0.0, 0.0, 1.0) : vec4(1.0, step(hash(floor(g / 6.0) + frameSeed), 0.03), 0.0, 1.0); }',
    uniforms: { ...globals, grid: { value: new THREE.Vector2() }, mode: { value: 0 }, frameSeed: { value: 0 } },
    depthTest: false
  })
  key = ''
  acc = 0
  reseed = new Edge()

  update(u) {
    const cell = Math.max(1, Math.round(this.param('cell'))), gw = Math.ceil(res.w / cell), gh = Math.ceil(res.h / cell), mode = this.combo('mode')
    const m = this.mat.uniforms
    if (`${gw}x${gh}:${mode}` !== this.key) {
      // new grid size or rule: start again from a random seed
      this.key = `${gw}x${gh}:${mode}`
      this.sim.forEach((t) => t.setSize(gw, gh))
      this.init.uniforms.mode.value = mode
      this.init.uniforms.frameSeed.value = Math.random() * 1000
      this.init.uniforms.grid.value.set(gw, gh)
      pass(this.init, this.sim[0])
    }
    m.grid.value.set(gw, gh)
    m.mode.value = mode
    m.chaos.value = this.param('chaos')
    m.feed.value = this.param('feed')
    m.kill.value = this.param('kill')
    m.seedTex.value = this.tex('seed')
    // life: generations per second; reaction-diffusion: many small steps per frame
    this.acc += mode === 0 ? this.param('speed') * 15 * clock.dt : Math.round(this.param('speed') * 10)
    let burst = this.reseed.update(this.param('reseed')) ? 1 : 0
    for (let i = 0; i < Math.min(40, Math.floor(this.acc)); i++) {
      m.state.value = this.sim[0].texture
      m.frameSeed.value = Math.random()
      m.burst.value = burst
      burst = 0
      pass(this.mat, this.sim[1])
      this.sim.reverse()
    }
    this.acc -= Math.floor(this.acc)
    u.state ??= { value: null }
    u.grid ??= { value: new THREE.Vector2() }
    u.state.value = this.sim[0].texture
    u.grid.value.set(gw, gh)
  }
  onRemoved() {
    super.onRemoved()
    this.sim.forEach((t) => t.dispose())
    this.mat.dispose()
    this.init.dispose()
  }
}
register(Cellular)

// ---- Tunnel: the classic VJ tunnel. Each pixel's distance from the centre becomes depth (1 / r) and its angle the
// position round the wall; a pattern on those wall coordinates scrolls towards you. Round, square or hexagonal.
class Tunnel extends shaderNode({
  type: 'sources/Tunnel',
  textures: ['map'],
  params: { speed: [0.5, -3, 3], density: [3, 0.5, 12], segments: [12, 3, 48, 1], thickness: [0.25, 0.02, 0.9], twist: [0, -2, 2], bend: [0.3, 0, 1], fog: [0.5, 0, 1], spread: [0.1, 0, 0.5], ...COLOR },
  combos: { style: ['rings', 'lines', 'grid', 'dots', 'truchet'], shape: ['round', 'square', 'hexagon'], ...COLOUR_MODE },
  uniforms: 'uniform float phase, mapOn;',
  frag:
    TINT +
    /* glsl */ `
float band(float f, float th, float aa) { return 1.0 - smoothstep(th - aa, th + aa, abs(f - 0.5) * 2.0); }
void main() {
  // bend: the far end wanders, as if the tunnel curves
  vec2 p = cuv(vUv) - bend * 0.45 * vec2(sin(uTime * 0.37), cos(uTime * 0.29));
  vec2 h = abs(p);
  float r = shape < 0.5 ? length(p) : shape < 1.5 ? max(h.x, h.y) : max(h.x * 0.866 + h.y * 0.5, h.y);
  float z = 0.5 / max(r, 1e-3); // depth: the centre is far away
  float a = atan(p.y, p.x) / 6.2832 + 0.5 + z * twist * 0.05;
  vec2 w = vec2(a * segments, z * density + phase), f = fract(w), id = floor(w);
  // edge smoothing; the angle jumps 1 → 0 on one side, so take the calmer of it and a half-turned copy
  vec2 aa = vec2(min(fwidth(a), fwidth(fract(a + 0.5))) * segments, fwidth(w.y)) * 1.5;
  float th = thickness, m;
  if (style < 0.5) m = band(f.y, th, aa.y);
  else if (style < 1.5) m = band(f.x, th, aa.x);
  else if (style < 2.5) m = max(band(f.x, th, aa.x), band(f.y, th, aa.y));
  else if (style < 3.5) m = 1.0 - smoothstep(th - aa.x - aa.y, th + aa.x + aa.y, length(f - 0.5) * 2.0);
  else {
    // Truchet: each tile two quarter-circle arcs, flipped at random: endless winding paths
    vec2 q = hash(vec2(mod(id.x, segments), id.y)) > 0.5 ? vec2(1.0 - f.x, f.y) : f;
    float d = min(abs(length(q) - 0.5), abs(length(q - 1.0) - 0.5));
    m = 1.0 - smoothstep(th * 0.5 - aa.x, th * 0.5 + aa.x, d);
  }
  m *= exp(-z * fog * 0.35) * smoothstep(0.0, 0.05, r); // fades into the distance
  // the map goes round the wall mirrored (left → right → left), so its edges meet without a seam
  vec3 c = mapOn > 0.5 ? texture2D(map, vec2(1.0 - abs(fract(a) * 2.0 - 1.0), fract(w.y / density * 0.25))).rgb : TINT(id.y * spread);
  gl_FragColor = vec4(c, 1.0) * m * alpha;
}`
}) {
  phase = 0 // speed is integrated, so a wired (beat, bass) speed surges smoothly instead of jumping
  update(u) {
    this.phase += this.param('speed') * clock.dt
    ;(u.phase ??= { value: 0 }).value = this.phase
    ;(u.mapOn ??= { value: 0 }).value = this.input('map') ? 1 : 0
  }
}
register(Tunnel)

// ---- Dive: flying through endless 3D structures, ray-marched. Each world is a distance function (how far the
// nearest surface is), repeated through space; the camera flies down a corridor that is always clear.
const DIVE_WORLDS = ['menger', 'pipes', 'lattice', 'gyroid', 'apollonian']
class Dive extends shaderNode({
  type: 'sources/Dive',
  params: { speed: [0.5, -3, 3], turn: [0.05, -1, 1], shape: [0.5, 0, 1], fog: [0.4, 0, 1], glow: [0.3, 0, 1], spread: [0.3, 0, 1], ...COLOR },
  combos: { world: DIVE_WORLDS, ...COLOUR_MODE },
  uniforms: 'uniform float phase;',
  frag:
    TINT +
    /* glsl */ `
// Menger sponge: solid everywhere except the cross-shaped holes of every level (cells of 3, 1, 1/3, 1/9)
float menger(vec3 p) {
  float d = -1e9, L = 3.0;
  for (int i = 0; i < 4; i++) {
    vec3 q = abs(mod(p, L) - L * 0.5);
    float h = L / 6.0 * (0.8 + shape * 0.4); // shape: hole size
    d = max(d, h - min(min(max(q.x, q.y), max(q.y, q.z)), max(q.z, q.x)));
    L /= 3.0;
  }
  return d;
}
float apollonian(vec3 p) {
  float s = 1.0;
  for (int i = 0; i < 7; i++) {
    p = -1.0 + 2.0 * fract(0.5 * p + 0.5);
    float k = (1.0 + shape * 0.3) / max(dot(p, p), 1e-4);
    p *= k;
    s *= k;
  }
  return 0.25 * abs(p.y) / s;
}
float scene(vec3 p) {
  if (world < 0.5) return menger(p);
  if (world < 1.5) { vec3 q = mod(p, 2.0) - 1.0; return min(min(length(q.xy), length(q.yz)), length(q.xz)) - (0.1 + shape * 0.4); }
  if (world < 2.5) { vec3 q = abs(mod(p, 2.0) - 1.0); return min(min(max(q.x, q.y), max(q.y, q.z)), max(q.x, q.z)) - (0.05 + shape * 0.35); }
  if (world < 3.5) {
    // a thin gyroid sheet, perforated by a finer gyroid so you see through to the lattice beyond
    float s = 4.0 + shape * 4.0, s2 = s * 2.7;
    float sheet = (abs(dot(sin(p * s), cos(p.yzx * s))) - 0.15) / s * 0.6, holes = (abs(dot(sin(p * s2), cos(p.yzx * s2))) - 0.5) / s2 * 0.6;
    return max(sheet, -holes);
  }
  return apollonian(p);
}
vec3 normal(vec3 p, float e) {
  vec2 k = vec2(1, -1);
  return normalize(k.xyy * scene(p + k.xyy * e) + k.yyx * scene(p + k.yyx * e) + k.yxy * scene(p + k.yxy * e) + k.xxx * scene(p + k.xxx * e));
}
void main() {
  // each world's clear corridor: a hole of the sponge, between the pipes / beams, a gap in the spheres
  // (gyroid: along x = π/2, y = 0 its value stays 1 for every z, as far from the surface as it gets; apollonian: the
  // y = 1 plane between layers, 0.25 clear for every shape value, found by searching)
  vec2 lane = world < 0.5 ? vec2(1.5) : world < 2.5 ? vec2(0.0) : world < 3.5 ? vec2(1.5708 / (4.0 + shape * 4.0), 0.0) : vec2(0.85, 1.0);
  vec3 ro = vec3(lane + 0.06 * vec2(sin(phase * 0.7), cos(phase * 0.5)), phase);
  vec3 rd = normalize(vec3(rot(turn * uTime) * cuv(vUv), 1.4));
  float t = 0.0, g = 0.0, hit = 0.0;
  int n = 0;
  for (int i = 0; i < 96; i++) {
    float d = scene(ro + rd * t);
    g += exp(-max(d, 0.0) * 40.0) * 0.02; // near misses glow
    if (d < 0.0008 * t + 0.0005) { hit = 1.0; break; }
    t += d;
    n = i;
    if (t > 24.0) break;
  }
  vec3 c = vec3(0);
  if (hit > 0.5) {
    vec3 p = ro + rd * t, nn = normal(p, 0.0008 * t + 0.0005);
    float light = 0.25 + 0.75 * max(dot(nn, -rd), 0.0), ao = 1.0 - float(n) / 96.0;
    c = TINT(spread * (p.z * 0.05 + dot(nn, vec3(0.2, 0.1, 0))) ) * light * ao;
  }
  c *= exp(-t * fog * 0.3);
  c += TINT(0.1 + spread * 0.5) * g * glow;
  gl_FragColor = vec4(c, 1.0) * alpha;
}`
}) {
  phase = 0 // speed is integrated, so a wired (beat, bass) speed surges smoothly
  update(u) {
    this.phase += this.param('speed') * clock.dt
    ;(u.phase ??= { value: 0 }).value = this.phase
  }
}
register(Dive)

// ---- Metaballs: blobs that melt together when they meet.
// 2d: each blob adds size² / distance² to a field; the shape is where the field passes 1.
// 3d: lit spheres, ray-marched, joined with a smooth union so they bulge into each other like a lava lamp.
defineShaderNode({
  type: 'sources/Metaballs',
  params: { count: [6, 2, 12, 1], size: [0.28, 0.05, 1], speed: [0.4, 0, 3], soft: [0.15, 0, 1], spread: [0.3, 0, 1], shine: [0.6, 0, 1], ...COLOR },
  combos: { mode: ['2d', '3d'], style: ['solid', 'outline'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
vec3 ball(float k) { // blob k's centre: its own slow loop, close enough to the others to keep meeting
  float t = uTime * speed;
  return vec3(sin(t * (0.5 + 0.13 * k) + k * 1.7) * aspect() * 0.6, cos(t * (0.4 + 0.11 * k) + k * 2.3) * 0.6, sin(t * (0.3 + 0.07 * k) + k * 4.1) * 0.5);
}
vec4 flat2d() {
  vec2 p = cuv(vUv);
  float f = 0.0, tone = 0.0;
  for (int i = 0; i < 12; i++) {
    if (float(i) >= count) break;
    float k = float(i) + 1.0, w = size * size / max(dot(p - ball(k).xy, p - ball(k).xy), 1e-5);
    f += w;
    tone += w * k / count; // each blob has its own colour; where they melt, colours blend
  }
  tone /= f;
  float aa = fwidth(f), m;
  if (style < 0.5) m = smoothstep(1.0 - soft - aa, 1.0 + aa, f);
  else m = (1.0 - smoothstep(1.0, 2.0, abs(f - 1.0) / max(aa, 1e-5) / (1.5 + soft * 20.0))) * clamp(3.0 - f, 0.0, 1.0); // a line along the edge, a few px wide (not at the centres, where f shoots up)
  return vec4(TINT(tone * spread), 1.0) * m;
}
// 3d: distance to the blobs (smooth union: soft sets how far apart they start to bulge together), and their colour
float blobs(vec3 p, out float tone) {
  float d = 1e9, wsum = 0.0, k = 0.05 + soft * 0.6;
  tone = 0.0;
  for (int i = 0; i < 12; i++) {
    if (float(i) >= count) break;
    float j = float(i) + 1.0, di = length(p - ball(j)) - size * (0.75 + 0.5 * hash(vec2(j, 3.7)));
    float h = max(k - abs(d - di), 0.0) / k;
    d = min(d, di) - h * h * k * 0.25;
    float w = exp(-max(di, 0.0) * 12.0);
    tone += w * j / count;
    wsum += w;
  }
  tone /= max(wsum, 1e-5);
  return d;
}
vec4 solid3d() {
  vec3 ro = vec3(0, 0, 2.5), rd = normalize(vec3(cuv(vUv), -2.2));
  float t = 0.0, tone, close = 1e9, tc = 0.0, px = 2.0 / uRes.y / 2.2; // px: a pixel's width per unit of distance
  bool hit = false;
  for (int i = 0; i < 80; i++) {
    float d = blobs(ro + rd * t, tone);
    if (d / (t * px) < close) (close = d / (t * px), tc = t); // nearest miss, in pixels: smooth silhouettes
    if (d < 0.0005 * t) { hit = true; tc = t; break; }
    if (t > 6.0) break;
    t += d;
  }
  float cover = hit ? 1.0 : clamp(1.0 - close, 0.0, 1.0); // near misses: the silhouette's smooth edge
  if (cover <= 0.0) return vec4(0);
  vec3 p = ro + rd * tc;
  vec2 e = vec2(0.002, 0);
  float hh, d0 = blobs(p, tone);
  vec3 n = normalize(vec3(blobs(p + e.xyy, hh), blobs(p + e.yxy, hh), blobs(p + e.yyx, hh)) - d0);
  vec3 l = normalize(vec3(0.6, 0.8, 0.5)), base = TINT(tone * spread);
  float diff = max(dot(n, l), 0.0), spec = pow(max(dot(reflect(rd, n), l), 0.0), 8.0 + shine * 80.0) * shine;
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  return vec4(base * (0.15 + 0.85 * diff) + spec + base * rim * 0.6 * shine, 1.0) * cover;
}
void main() { gl_FragColor = (mode < 0.5 ? flat2d() : solid3d()) * alpha; }`
})

// ---- Caustics: the bright web of light on a pool floor. Cell edges of moving points (distance to the nearest minus
// second nearest), in two warped layers.
defineShaderNode({
  type: 'sources/Caustics',
  params: { scale: [4, 1, 20], speed: [0.5, 0, 3], sharpness: [0.6, 0, 1], warp: [0.5, 0, 1], ...COLOR },
  combos: { look: ['light only', 'water'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
float web(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), h = vec2(hash(i + g), hash(i + g + 17.3));
    vec2 o = g + 0.5 + 0.4 * sin(t + h * 6.2832) - f;
    float d = dot(o, o);
    if (d < d1) (d2 = d1, d1 = d); else if (d < d2) d2 = d;
  }
  return sqrt(d2) - sqrt(d1); // 0 on an edge
}
void main() {
  vec2 p = cuv(vUv) * scale;
  float t = uTime * speed;
  p += warp * vec2(noise(p * 0.5 + t * 0.3), noise(p * 0.5 - t * 0.3 + 9.0)) * 1.5;
  float w = mix(0.25, 0.04, sharpness);
  float v = exp(-web(p, t) / w) + 0.6 * exp(-web(p * 1.6 + 3.1, t * 1.3) / w);
  vec3 c = TINT(0.0) * v;
  if (look > 0.5) c += TINT(0.08) * vec3(0.05, 0.25, 0.45); // the water: a deep version of the colour underneath
  gl_FragColor = vec4(c, look > 0.5 ? 1.0 : min(v, 1.0)) * alpha;
}`
})

// ---- Aurora: northern-light curtains, bright along a wavy lower edge and fading upwards, streaked with rays
defineShaderNode({
  type: 'sources/Aurora',
  params: { curtains: [3, 1, 6, 1], height: [0.5, 0.1, 1], speed: [0.3, 0, 2], rays: [0.5, 0, 1], spread: [0.25, 0, 1], hue: [0.38, 0, 1], sat: [0.8, 0, 1], bright: [1, 0, 2], alpha: [1, 0, 1] },
  combos: COLOUR_MODE,
  frag:
    TINT +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  vec3 c = vec3(0);
  for (int i = 0; i < 6; i++) {
    if (float(i) >= curtains) break;
    float k = float(i), t = uTime * speed * (0.6 + 0.2 * k);
    float edge = -0.35 + k * 0.12 + 0.18 * sin(p.x * (1.3 + 0.4 * k) + t + k * 2.0) + 0.08 * (noise(vec2(p.x * 2.0 + t, k * 7.0)) - 0.5);
    float h = p.y - edge;
    if (h < 0.0) { c += TINT(0.0) * exp(h * 60.0) * 0.4; continue; } // soft glow just below the edge
    float glow = exp(-h / (height * 0.6)) * smoothstep(0.0, 0.02, h);
    float streak = mix(1.0, 0.4 + 0.9 * noise(vec2(p.x * 40.0 + k * 13.0 + t * 2.0, k)), rays);
    c += TINT(h * spread * 2.0 + k * 0.05) * glow * streak * 0.6; // colour shifts with height (green → purple)
  }
  gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0)) * alpha;
}`
})

// ---- Chladni: the sand figures on a vibrating plate. Sand gathers on the lines that stay still: where
// cos(nπx)cos(mπy) ∓ cos(mπx)cos(nπy) = 0. n and m are the plate's two vibration numbers (wire pitch in).
defineShaderNode({
  type: 'sources/Chladni',
  params: { n: [3, 1, 12], m: [5, 1, 12], width: [0.06, 0.01, 0.3], grain: [0.4, 0, 1], zoom: [1, 0.3, 3], ...COLOR },
  combos: { kind: ['minus', 'plus'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv) / zoom; // the plate is −1…1 tall; it repeats past its edges
  float a = cos(n * PI * p.x) * cos(m * PI * p.y), b = cos(m * PI * p.x) * cos(n * PI * p.y);
  float f = kind < 0.5 ? a - b : a + b;
  float l = 1.0 - smoothstep(0.0, width + fwidth(f), abs(f));
  l *= 1.0 - grain + grain * hash(floor(vUv * uRes)); // sand grains
  gl_FragColor = vec4(TINT(abs(f) * 0.3), 1.0) * l * alpha;
}`
})

// ---- Interference: ripples from several sources adding up where crests meet and cancelling where crest meets trough
defineShaderNode({
  type: 'sources/Interference',
  params: { sources: [3, 2, 8, 1], wavelength: [0.08, 0.01, 0.5], speed: [1, 0, 5], radius: [0.5, 0, 1.5], spin: [0.05, -1, 1], contrast: [1, 0.2, 4], spread: [0.3, 0, 1], ...COLOR },
  combos: { look: ['smooth', 'bands'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  float v = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= sources) break;
    float a = float(i) / sources * 6.2832 + uTime * spin;
    v += sin(length(p - radius * vec2(cos(a), sin(a))) / wavelength * 6.2832 - uTime * speed * 4.0);
  }
  v /= sources; // −1 … 1
  float b = look < 0.5 ? pow(abs(v), 1.0 / contrast) : step(0.0, sin(v * 6.0));
  gl_FragColor = vec4(TINT(v * spread), 1.0) * b * alpha;
}`
})

// ---- Moiré: two fine patterns laid over each other; where they drift in and out of step, big ghostly waves appear
defineShaderNode({
  type: 'sources/Moire',
  params: { fineness: [40, 10, 200], offset: [0.2, 0, 1], angle: [0.02, -0.5, 0.5], speed: [0.2, 0, 2], ...COLOR },
  combos: { pattern: ['rings', 'lines', 'dots'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
float sq(float x) { float w = fwidth(x); return smoothstep(0.5 - w, 0.5 + w, fract(x)); } // square wave, edges ~1 px soft
float pat(vec2 q) {
  if (pattern < 0.5) return sq(length(q) * fineness);
  if (pattern < 1.5) return sq(q.x * fineness);
  vec2 f = fract(q * fineness) - 0.5;
  float d = length(f), w = fwidth(q.x * fineness);
  return 1.0 - smoothstep(0.3 - w, 0.3 + w, d);
}
void main() {
  vec2 p = cuv(vUv), d = offset * 0.3 * vec2(cos(uTime * speed), sin(uTime * speed * 0.7));
  float a = pat(rot(angle + 0.05 * sin(uTime * speed)) * (p + d)), b = pat(p - d);
  float v = a * b; // light only where both let it through
  gl_FragColor = vec4(TINT(0.0), 1.0) * v * alpha;
}`
})

// ---- Lightning: jagged bolts with forks. Each bolt's path is layered noise pinned at both ends; it re-strikes
// (a new path) `rate` times a second, and on every trigger with a bright flash that fades.
class Lightning extends shaderNode({
  type: 'sources/Lightning',
  params: { bolts: [3, 1, 6, 1], jitter: [0.35, 0, 1], width: [2, 0.5, 10], glow: [0.5, 0, 1], rate: [8, 0, 30], trigger: [0, 0, 1], angle: [0.5, 0, 1], span: [2.2, 0.2, 3.5] /* not 'length': a GLSL function */, ...COLOR },
  combos: COLOUR_MODE,
  uniforms: 'uniform float seed, flash;',
  frag:
    TINT +
    /* glsl */ `
float path(float x, float s) { // jagged, finer and finer
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { v += a * (noise(vec2(x, s + float(i) * 7.3)) - 0.5); x *= 2.2; a *= 0.5; }
  return v;
}
float boltY(float x, float len, float s) { return path(x * 3.0 / len * 2.0, s) * jitter * len * 1.2 * sin(clamp(x / len, 0.0, 1.0) * PI); }
// distance from q to a bolt running along +x from 0 to len (ends pinned): the nearest of a few points on the path
// around q, so steep zigzags keep their width and the glow has no streaks
float bolt(vec2 q, float len, float s) {
  if (q.x < -0.05 || q.x > len + 0.05) return 1.0; // past the ends: nothing
  float d = 1e9, step = 0.006;
  for (int k = -4; k <= 4; k++) {
    float x = clamp(q.x + float(k) * step, 0.0, len);
    d = min(d, length(q - vec2(x, boltY(x, len, s))));
  }
  return d;
}
void main() {
  vec2 p = cuv(vUv);
  float w = width * 2.0 / 1080.0, a = angle * PI;
  vec2 q = rot(a) * p + vec2(span * 0.5, 0.0);
  float d = bolt(q, span, seed), light = 0.0;
  light += (1.0 - smoothstep(w * 0.5, w, d)) + exp(-d / (w * 8.0)) * glow;
  for (int i = 1; i < 6; i++) { // forks off the main bolt, thinner and fading towards their tips
    if (float(i) >= bolts) break;
    float k = float(i), h = hash(vec2(k, seed)), x0 = (0.15 + h * 0.6) * span;
    float y0 = boltY(x0, span, seed);
    float off = (hash(vec2(seed, k)) - 0.5) * 1.6, bl = span * (0.15 + 0.3 * hash(vec2(k * 3.1, seed)));
    vec2 qb = rot(off) * (q - vec2(x0, y0));
    float db = bolt(qb, bl, seed + k * 13.0), fade = 1.0 - clamp(qb.x / bl, 0.0, 1.0);
    light += ((1.0 - smoothstep(w * 0.3, w * 0.6, db)) + exp(-db / (w * 6.0)) * glow * 0.7) * fade;
  }
  vec3 c = mix(TINT(0.0), vec3(1.0), clamp(light - 1.0, 0.0, 1.0) * 0.6) * light * flash; // white-hot core
  gl_FragColor = vec4(c, clamp(light * flash, 0.0, 1.0)) * alpha;
}`
}) {
  edge = new Edge()
  seed = 1
  struck = -Infinity // last strike, for the flash
  next = 0
  update(u) {
    const rate = this.param('rate')
    let flash = 0.85 + 0.15 * Math.random() // flicker
    if (this.edge.update(this.param('trigger'))) (this.seed = Math.random() * 100), (this.struck = clock.t)
    else if (rate > 0 && clock.t >= this.next) (this.seed = Math.random() * 100), (this.next = clock.t + 1 / rate)
    if (rate === 0) flash = this.struck === -Infinity ? 0 : Math.exp(-(clock.t - this.struck) * 5) // triggers only: flash, fade
    else flash = Math.max(flash, Math.exp(-(clock.t - this.struck) * 5) * 1.5)
    ;(u.seed ??= { value: 0 }).value = this.seed
    ;(u.flash ??= { value: 0 }).value = flash
  }
}
register(Lightning)

// ---- Laser room: beams sweeping through haze from a row of emitters
defineShaderNode({
  type: 'sources/Laser room',
  params: { beams: [6, 2, 16, 1], sweep: [0.4, 0, 1], speed: [0.5, 0, 3], width: [2, 0.5, 10], haze: [0.4, 0, 1], spread: [0.15, 0, 1], ...COLOR },
  combos: { origin: ['bottom', 'top', 'centre', 'sides'], ...COLOUR_MODE },
  frag:
    TINT +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  float w = width * 2.0 / 1080.0, smoke = 0.6 + 0.4 * noise(p * 3.0 + uTime * 0.1);
  vec3 c = vec3(0);
  for (int i = 0; i < 16; i++) {
    if (float(i) >= beams) break;
    float k = float(i), f = beams > 1.0 ? k / (beams - 1.0) : 0.5, base;
    vec2 e;
    if (origin < 0.5) (e = vec2((f * 2.0 - 1.0) * aspect() * 0.8, -1.0), base = PI * 0.5);
    else if (origin < 1.5) (e = vec2((f * 2.0 - 1.0) * aspect() * 0.8, 1.0), base = -PI * 0.5);
    else if (origin < 2.5) (e = vec2(0.0), base = f * 6.2832);
    else (e = vec2(mod(k, 2.0) < 0.5 ? -aspect() : aspect(), (f * 2.0 - 1.0) * 0.8), base = mod(k, 2.0) < 0.5 ? 0.0 : PI);
    float a = base + sin(uTime * speed * (0.7 + 0.3 * hash(vec2(k, 1.0))) + k * 1.3) * sweep * 1.2;
    vec2 d = vec2(cos(a), sin(a)), q = p - e;
    float along = dot(q, d), dist = abs(q.x * d.y - q.y * d.x);
    if (along < 0.0) continue;
    float core = 1.0 - smoothstep(w * 0.5, w, dist), glowHaze = exp(-dist / (w * 10.0 + 0.02)) * haze * smoke;
    c += TINT(f * spread) * (core + glowHaze * 0.5) * exp(-along * 0.25);
  }
  gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0)) * alpha;
}`
})

// ---- Wireframe: the outline of a spinning solid; the tesseract (a 4D cube) also turns through the 4th dimension
// and is seen in perspective from 4D, so its inner cube swells and swaps with the outer one.
const SOLID_EDGES = Object.fromEntries(Object.entries(SOLIDS).map(([k, v]) => [k, solidEdges(v)]))
class Wireframe extends Scene3D {
  static def = {
    type: '3d/Wireframe',
    params: {
      size: [1, 0.2, 2.5], spinX: [0.15, -2, 2], spinY: [0.25, -2, 2], spin4d: [0.3, -2, 2], thickness: [3, 1, 12],
      detail: [16, 4, 48, 1], flow: [0.1, -2, 2], edges: [20, 1, 90], ...COLOR, ...CAM
    },
    combos: { shape: [...Object.keys(SOLIDS), ...SURFACES, 'model'], ...COLOUR_MODE, ...STEREO }
  } as any
  mat = new LineMaterial({ vertexColors: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })
  lines: LineSegments2
  cap = 0 // segments the line buffers hold; grown when a shape needs more
  obj = new Float32Array(0) // this frame's segments before spinning (6 numbers each)
  flowed = 0 // integrated, so a wired flow speeds up smoothly
  model: Float32Array | null = null // the loaded model's edges
  modelKey = ''
  constructor() {
    super()
    this.properties.model = ''
    this.mat.onBeforeCompile = (sh) => (sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );', 'gl_FragColor = vec4( diffuseColor.rgb * alpha, alpha );'))
    this.lines = new LineSegments2(new LineSegmentsGeometry(), this.mat)
    this.lines.frustumCulled = false
    this.scene.add(this.lines)
    this.w.load = this.addWidget('button', 'load model', null, () => void window.av.pickFile('model').then((p) => p && this.loadFile(p)))
    const ws = (this as any).widgets
    ws.splice(ws.indexOf(this.w.load), 1), ws.splice(ws.indexOf(this.w.shape) + 1, 0, this.w.load)
    this.w.load.label = fileLabel('load model', '')
  }
  onConfigure(info) {
    super.onConfigure(info)
    if (this.properties.model) this.loadModelFile()
  }
  loadFile(path: string) {
    this.properties.model = path
    this.w.shape.value = 'model'
    this.loadModelFile()
  }
  async loadModelFile() {
    const path: string = this.properties.model
    this.w.load.label = fileLabel('load model', path, 'loading…')
    this.boxcolor = null
    try {
      const { geo, tex } = await openModel(path)
      tex?.dispose()
      if (path !== this.properties.model) return geo.dispose()
      geo.computeBoundingSphere()
      const r = geo.boundingSphere?.radius || 1
      geo.scale(1 / r, 1 / r, 1 / r)
      this.modelGeo?.dispose()
      this.modelGeo = geo
      this.modelKey = ''
      this.w.load.label = fileLabel('', path)
    } catch (e) {
      console.error('Wireframe:', path, e)
      this.w.load.label = `⚠ can't read ${fileLabel('', path)}`
      this.boxcolor = '#f33'
    }
  }
  modelGeo: THREE.BufferGeometry | null = null
  // the model's edges: where the faces meet at more than `edges` degrees (so flat faces don't fill with lines)
  modelSegments() {
    if (!this.modelGeo) return 0
    const key = String(Math.round(this.param('edges')))
    if (key !== this.modelKey) {
      const eg = new THREE.EdgesGeometry(this.modelGeo, Number(key))
      this.model = (eg.attributes.position.array as Float32Array).slice()
      eg.dispose()
      this.modelKey = key
      const n = this.model.length / 6
      this.w.load.label = fileLabel('', this.properties.model, `(${n.toLocaleString()} edges)`)
    }
    this.need(this.model.length / 6)
    this.obj.set(this.model)
    return this.model.length / 6
  }
  need(n: number) {
    if (this.obj.length < n * 6) this.obj = new Float32Array(n * 6)
    if (this.cap >= n) return
    this.cap = Math.max(n, 64)
    const g = new LineSegmentsGeometry()
    g.setPositions(new Float32Array(this.cap * 6)) // refilled in place every frame
    this.lines.geometry.dispose()
    this.lines.geometry = g
  }
  onExecute() {
    const name = this.w.shape.value, t = globals.uTime.value
    const ax = this.param('spinX') * t * 2 * Math.PI * 0.2, ay = this.param('spinY') * t * 2 * Math.PI * 0.2, a4 = this.param('spin4d') * t * 2 * Math.PI * 0.2
    this.flowed += this.param('flow') * clock.dt
    let n = 0
    if (SOLIDS[name]) {
      const v = SOLIDS[name], e = SOLID_EDGES[name], R = Math.max(...v.map((p) => Math.hypot(...p)))
      const pts = v.map((p) => {
        let [x, y, z, w = 0] = p
        if (p.length === 4) {
          ;[x, w] = [x * Math.cos(a4) - w * Math.sin(a4), x * Math.sin(a4) + w * Math.cos(a4)] // turn through the 4th dimension
          ;[z, w] = [z * Math.cos(a4 * 0.7) - w * Math.sin(a4 * 0.7), z * Math.sin(a4 * 0.7) + w * Math.cos(a4 * 0.7)]
          const k = 2.2 / (3 - w) // seen from 4D: the far cube (w = −1) smaller, the near one bigger
          ;[x, y, z] = [x * k, y * k, z * k]
        }
        return [x / R, y / R, z / R]
      })
      this.need(e.length)
      e.forEach(([i, j], k) => (this.obj.set(pts[i], k * 6), this.obj.set(pts[j], k * 6 + 3)))
      n = e.length
    } else if ((SURFACES as readonly string[]).includes(name)) {
      const lines = Math.round(this.param('detail')), samples = 48
      this.need(lines * samples * 2)
      n = surfaceSegments(name as Surface, lines, samples, this.flowed, this.obj)
    } else n = this.modelSegments()
    // spin about x then y, scale, into the line buffer
    const g = this.lines.geometry as any, seg = g.attributes.instanceStart.data.array as Float32Array, s = this.param('size')
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), o = this.obj
    for (let i = 0; i < n * 2; i++) {
      const x = o[i * 3], y = o[i * 3 + 1], z = o[i * 3 + 2]
      const y1 = y * cx - z * sx, z1 = y * sx + z * cx
      seg[i * 3] = (x * cy + z1 * sy) * s
      seg[i * 3 + 1] = y1 * s
      seg[i * 3 + 2] = (-x * sy + z1 * cy) * s
    }
    g.attributes.instanceStart.data.needsUpdate = true
    g.instanceCount = n
    this.mat.color.setRGB(...nodeRgb(this))
    this.mat.opacity = this.param('alpha')
    this.mat.linewidth = this.param('thickness') * (res.h / 1080)
    this.mat.resolution.set(res.w, res.h)
    this.render3D(false)
  }
  onRemoved() {
    super.onRemoved()
    this.modelGeo?.dispose()
  }
}
register(Wireframe)

// ---- Synthwave: the 80s neon grid rolling towards you through a valley of wireframe mountains, with a striped sun on
// the horizon. The camera sits still and the land scrolls; heights come from value noise at each grid point's place
// in the world, so a row keeps its shape as it travels. Wire a beat or level into lift to make the mountains jump.
const SYN_FAR = 24, SYN_W = 20 // how far the grid runs, and its half-width (wide enough to fill the view at the far end)
const SYN_MAX = 2 * Math.ceil((SYN_FAR * 32) / 5) * (2 * Math.ceil((SYN_W * 32) / 5) + 1) // segments at the top density (cells 5/32 wide)
function synNoise(x: number, z: number) {
  const h = (i: number, j: number) => {
    const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return n - Math.floor(n)
  }
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz)
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
}
class Synthwave extends Scene3D {
  static def = {
    type: '3d/Synthwave',
    params: {
      speed: [1.5, 0, 8], height: [0.5, 0, 1.5], lift: [0, 0, 1], valley: [0.9, 0, 1], density: [20, 6, 32, 1],
      thickness: [2, 1, 8], sun: [0.5, 0, 1], camera: [0.35, 0.05, 1.5],
      hue: [0.85, 0, 1], sat: [0.8, 0, 1], bright: [1, 0, 2], alpha: [1, 0, 1], eyeSep: CAM.eyeSep
    },
    combos: { ...COLOUR_MODE, ...STEREO }
  } as any
  mat = new LineMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })
  lines: LineSegments2
  seg = new Float32Array(SYN_MAX * 6)
  col = new Float32Array(SYN_MAX * 6)
  travelled = 0
  sunU = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, alpha: { value: 1 }, floor: { value: 0 }, t: { value: 0 } }
  sunMesh: THREE.Mesh
  // the land as an invisible surface that only fills the depth buffer, so near hills hide the lines and sun behind them
  ground = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))
  groundKey = ''
  constructor() {
    super()
    this.ground.renderOrder = -1
    this.ground.frustumCulled = false
    const g = new LineSegmentsGeometry()
    g.setPositions(this.seg)
    g.setColors(this.col)
    const ga = g.attributes as any
    ;[this.seg, this.col] = [ga.instanceStart.data.array, ga.instanceColorStart.data.array] // refilled in place each frame
    // additive and premultiplied; the vertex colour is how far into the haze the line is
    this.mat.onBeforeCompile = (sh) => (sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );', 'gl_FragColor = vec4( diffuseColor.rgb * alpha, alpha * vColor.r );'))
    this.lines = new LineSegments2(g, this.mat)
    this.lines.frustumCulled = false
    this.lines.renderOrder = 1
    this.sunMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.sunU,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: /* glsl */ `
varying vec2 vUv; varying float wy;
void main() { vUv = uv * 2.0 - 1.0; wy = (modelMatrix * vec4(position, 1.0)).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
varying vec2 vUv; varying float wy;
uniform vec3 top, bottom; uniform float alpha, floor, t;
void main() {
  float d = length(vUv), aa = fwidth(d);
  float a = 1.0 - smoothstep(1.0 - aa, 1.0, d);
  // the lower part sliced into bars that thicken towards the bottom and drift down
  float y = vUv.y, gap = clamp((0.25 - y) / 1.25, 0.0, 1.0) * 0.75, band = fract((y + t) / 0.15);
  a *= step(gap, band) * step(floor, wy); // and nothing below the ground
  vec3 c = mix(bottom, top, smoothstep(-0.9, 0.9, y));
  gl_FragColor = vec4(c, 1.0) * a * alpha;
}`
      })
    )
    this.scene.add(this.ground, this.sunMesh, this.lines)
  }
  onExecute() {
    const sp = 5 / Math.round(this.param('density')), d = Math.ceil(SYN_W / sp), cols = 2 * d + 1, rows = Math.ceil(SYN_FAR / sp)
    let cam = this.param('camera')
    const amp = this.param('height') * 3, lift = this.param('lift') * 2, valley = this.param('valley')
    this.travelled += this.param('speed') * clock.dt
    const slide = sp - (this.travelled % sp) // the nearest row sits between sp and 0 in front of the camera, never on it
    // each grid point's height and haze
    const H = new Float32Array(rows * cols), F = new Float32Array(rows)
    for (let r = 0; r < rows; r++) {
      const z = -r * sp - slide, wz = (z - this.travelled) * 0.35
      F[r] = 1 - Math.min(1, Math.max(0, (-z - SYN_FAR * 0.5) / (SYN_FAR * 0.5)))
      for (let c = 0; c < cols; c++) {
        const x = (c - d) * sp, side = Math.min(1, Math.max(0, (Math.abs(x) - 1.5) / 5))
        const hill = side * side * (3 - 2 * side), shape = 1 - valley + valley * hill // valley 1: a flat road down the middle, mountains at the sides
        H[r * cols + c] = synNoise(x * 0.35 + 50, wz) ** 1.5 * amp * (shape + lift * hill) // lift raises the mountains, never the road
      }
    }
    // fly over whatever is under the camera rather than through it
    let under = 0
    for (let r = 0; r < Math.min(rows, 4); r++) under = Math.max(under, H[r * cols + d])
    cam += under
    let n = 0
    const add = (r0: number, c0: number, r1: number, c1: number) => {
      const o = n * 6
      this.seg[o] = (c0 - d) * sp, this.seg[o + 1] = H[r0 * cols + c0] - cam, this.seg[o + 2] = -r0 * sp - slide
      this.seg[o + 3] = (c1 - d) * sp, this.seg[o + 4] = H[r1 * cols + c1] - cam, this.seg[o + 5] = -r1 * sp - slide
      this.col.fill(F[r0], o, o + 3), this.col.fill(F[r1], o + 3, o + 6)
      n++
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) add(r, c, r, c + 1)
      if (r + 1 < rows) add(r, c, r + 1, c)
    }
    const g = this.lines.geometry as any
    g.attributes.instanceStart.data.needsUpdate = true
    g.attributes.instanceColorStart.data.needsUpdate = true
    g.instanceCount = n
    // the ground under the lines: same points, two triangles a cell (rebuilt when the density changes)
    const gg = this.ground.geometry
    if (this.groundKey !== `${rows}x${cols}`) {
      this.groundKey = `${rows}x${cols}`
      const idx: number[] = []
      for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
        const i = r * cols + c
        idx.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1)
      }
      gg.setIndex(idx)
      gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * cols * 3), 3))
    }
    const gp = gg.attributes.position.array as Float32Array
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3
      gp[i] = (c - d) * sp, gp[i + 1] = H[r * cols + c] - cam, gp[i + 2] = -r * sp - slide
    }
    gg.attributes.position.needsUpdate = true
    const rgb = nodeRgb(this), a = this.param('alpha')
    this.mat.color.setRGB(...rgb)
    this.mat.opacity = a
    this.mat.linewidth = this.param('thickness') * (res.h / 1080)
    this.mat.resolution.set(res.w, res.h)
    // the sun: the node's colour at the bottom, shading to warm yellow at the top
    const r = this.param('sun') * SYN_FAR * 0.4
    this.sunMesh.visible = r > 0
    this.sunMesh.position.set(0, -cam + r * 0.4, -SYN_FAR)
    this.sunMesh.scale.set(r || 1, r || 1, 1)
    this.sunU.bottom.value.setRGB(...rgb)
    const hsl = { h: 0, s: 0, l: 0 }
    this.sunU.top.value.setRGB(...rgb).getHSL(hsl)
    this.sunU.top.value.setHSL((hsl.h + 0.3) % 1, hsl.s, Math.min(0.75, hsl.l + 0.15))
    this.sunU.alpha.value = a
    this.sunU.floor.value = -cam
    this.sunU.t.value = -this.travelled * 0.02
    this.render3D(false)
  }
}
register(Synthwave)

// ---- Ferrofluid: a glossy liquid-metal blob that grows spikes with the music, like magnetic fluid near a speaker.
// Spikes sit on a grid over the six faces of a cube wrapped round the ball; each listens to its own frequency band
// (lows make the big ones). Ray-marched.
defineShaderNode({
  type: 'sources/Ferrofluid',
  textures: ['spectrum'],
  params: { size: [0.6, 0.2, 1.2], spikes: [0.25, 0, 1], density: [6, 2, 14, 1], sharpness: [0.5, 0, 1], react: [1, 0, 3], spin: [0.1, -1, 1], shine: [0.7, 0, 1], hue: [0.75, 0, 1], sat: [0.7, 0, 1], bright: [1, 0, 2], alpha: [1, 0, 1] },
  combos: COLOUR_MODE,
  frag:
    TINT +
    /* glsl */ `
float spikeH(float id) { // this spike's height: its frequency band (a bass-heavy pick), or a slow breath
  float band = pow(hash(vec2(id, 3.1)), 2.0) * 0.6;
  float audio = texture2D(spectrum, vec2(band, 0.125)).r;
  return spikes * (0.35 + 0.65 * noise(vec2(id * 0.37, uTime * 0.6))) + react * audio * 0.5;
}
float fluid(vec3 p) {
  // outside the tallest a spike can get: the exact distance to that sphere (big, safe steps through empty space)
  float tallest = spikes + react * 0.5, outer = length(p) - size * (1.0 + tallest) - 0.05;
  if (outer > 0.05) return outer;
  p.xz = rot(uTime * spin) * p.xz;
  vec3 n = normalize(p), a = abs(n);
  // which cube face the direction points at, and where on it (−1 … 1)
  float face; vec2 uv;
  if (a.x >= a.y && a.x >= a.z) (face = n.x > 0.0 ? 0.0 : 1.0, uv = n.yz / a.x);
  else if (a.y >= a.z) (face = n.y > 0.0 ? 2.0 : 3.0, uv = n.xz / a.y);
  else (face = n.z > 0.0 ? 4.0 : 5.0, uv = n.xy / a.z);
  vec2 g = (uv * 0.5 + 0.5) * density, cell = floor(g);
  float r = length(fract(g) - 0.5) * 2.0; // 0 at the spike's foot centre, 1 at the cell edge
  float h = spikeH(face * 400.0 + cell.x * 20.0 + cell.y) * pow(clamp(1.0 - r, 0.0, 1.0), 1.5 + sharpness * 3.0);
  return (length(p) - size - h * size) * 0.45 / (1.0 + tallest * 2.0); // spikes break the distance estimate: smaller steps, the taller they can get
}
void main() {
  vec3 ro = vec3(0, 0, 3), rd = normalize(vec3(cuv(vUv), -2.4));
  float t = 0.0, close = 1e9, px = 2.0 / uRes.y / 2.4;
  bool hit = false;
  for (int i = 0; i < 160; i++) {
    float d = fluid(ro + rd * t);
    close = min(close, d / (t * px));
    if (d < 0.0004 * t) { hit = true; break; }
    t += d;
    if (t > 6.0) break;
  }
  float cover = hit ? 1.0 : clamp(1.0 - close * 2.2, 0.0, 1.0); // near misses: a smooth silhouette (d is scaled by 0.45)
  if (cover <= 0.0) { gl_FragColor = vec4(0); return; }
  vec3 p = ro + rd * t;
  vec2 e = vec2(0.002, 0);
  float d0 = fluid(p);
  vec3 n = normalize(vec3(fluid(p + e.xyy), fluid(p + e.yxy), fluid(p + e.yyx)) - d0);
  // black liquid metal: dark body, coloured reflections of a soft studio light, a bright rim
  vec3 r = reflect(rd, n), l = normalize(vec3(0.5, 0.8, 0.6));
  float spec = pow(max(dot(r, l), 0.0), 10.0 + shine * 90.0), rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
  vec3 env = TINT(r.y * 0.15) * smoothstep(-0.2, 1.0, r.y); // the reflected "room": colour from above, dark below
  vec3 c = vec3(0.02) + env * (0.25 + 0.6 * shine) + spec * (0.5 + shine) + TINT(0.05) * rim * 0.5;
  gl_FragColor = vec4(c, 1.0) * cover * alpha;
}`
})
