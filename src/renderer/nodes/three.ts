import * as THREE from 'three'
import { VERT, black, clock, freeTarget, globals, makeTarget, pass, renderer, res } from '../engine/gl'
import { fileLabel, mediaUrl } from '../engine/media'
import { loadModel } from '../engine/model'
import { AVNode, COLOUR_MODE, NodeDef, Range, register } from '../engine/node'
import { Edge } from '../engine/signal'

const COLOR: Record<string, Range> = { hue: [0.6, 0, 1], sat: [0.6, 0, 1], bright: [1, 0, 2], alpha: [1, 0, 1] }
const GLSL = /* glsl */ `
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(mod(h * 6.0 + vec3(0, 4, 2), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1), k, s); }
// colour from the hue/sat/bright sliders, or straight red/green/blue in rgb mode
#define TINT(dh) (colour < 0.5 ? hsv(hue + (dh), sat, bright) : vec3(hue, sat, bright))
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`

// Dubois red/cyan anaglyph (same matrices as three's AnaglyphEffect), done in linear light
const anaglyphMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  uniforms: { left: { value: black }, right: { value: black } },
  depthTest: false,
  fragmentShader: /* glsl */ `
varying vec2 vUv;
uniform sampler2D left, right;
const mat3 L = mat3(0.456100, -0.0400822, -0.0152161, 0.500484, -0.0378246, -0.0205971, 0.176381, -0.0157589, -0.00546856);
const mat3 R = mat3(-0.0434706, 0.378476, -0.0721527, -0.0879388, 0.73364, -0.112961, -0.00155529, -0.0184503, 1.2264);
void main() {
  vec4 l = texture2D(left, vUv), r = texture2D(right, vUv);
  vec3 c = clamp(L * pow(l.rgb, vec3(2.2)) + R * pow(r.rgb, vec3(2.2)), 0.0, 1.0);
  gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), max(l.a, r.a));
}`
})

/** Base for nodes that render a three.js scene; handles the camera, targets and optional anaglyph stereo. */
export class Scene3D extends AVNode {
  scene = new THREE.Scene()
  persp = new THREE.PerspectiveCamera(50, 16 / 9, 0.05, 100)
  ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10)
  stereo = new THREE.StereoCamera()
  out: THREE.WebGLRenderTarget
  eyes: THREE.WebGLRenderTarget[] = []

  constructor() {
    super()
    this.addOutput('out', 'texture')
  }

  render3D(flat: boolean) {
    this.out ??= makeTarget()
    const a = res.w / res.h
    let cam: THREE.Camera = this.persp
    if (flat) {
      Object.assign(this.ortho, { left: -a, right: a })
      this.ortho.updateProjectionMatrix()
      cam = this.ortho
    } else {
      this.persp.aspect = a
      this.persp.position.set(0, 0, this.param('distance'))
      this.persp.updateProjectionMatrix()
      this.persp.updateMatrixWorld()
    }
    if (this.w.stereo?.value === 'anaglyph' && !flat) {
      if (!this.eyes.length) this.eyes = [makeTarget(), makeTarget()]
      this.stereo.eyeSep = this.param('eyeSep')
      this.stereo.update(this.persp)
      for (const [i, c] of [this.stereo.cameraL, this.stereo.cameraR].entries()) {
        renderer.setRenderTarget(this.eyes[i])
        renderer.render(this.scene, c)
      }
      anaglyphMat.uniforms.left.value = this.eyes[0].texture
      anaglyphMat.uniforms.right.value = this.eyes[1].texture
      pass(anaglyphMat, this.out)
    } else {
      renderer.setRenderTarget(this.out)
      renderer.render(this.scene, cam)
    }
    this.setOutputData(0, this.out.texture)
  }

  onRemoved() {
    ;[this.out, ...this.eyes].forEach((t) => t && freeTarget(t))
    this.scene.traverse((o: any) => (o.geometry?.dispose(), o.material?.dispose()))
  }
}

export const STEREO = { stereo: ['off', 'anaglyph'] }
export const CAM: Record<string, Range> = { distance: [3, 1, 10], eyeSep: [0.08, 0, 0.4] }

class Helix extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super() // public: three's typings mark Curve's constructor protected
  }
  getPoint(t: number, v = new THREE.Vector3()) {
    const a = t * Math.PI * 10
    return v.set(Math.cos(a) * 0.7, t * 2 - 1, Math.sin(a) * 0.7)
  }
}

const GEOMETRY = {
  sphere: () => new THREE.SphereGeometry(1, 128, 64),
  box: () => new THREE.BoxGeometry(1.4, 1.4, 1.4, 48, 48, 48),
  torus: () => new THREE.TorusGeometry(0.8, 0.32, 64, 256),
  knot: () => new THREE.TorusKnotGeometry(0.7, 0.22, 400, 48),
  icosahedron: () => new THREE.IcosahedronGeometry(1, 0),
  plane: () => new THREE.PlaneGeometry(3.2, 1.8, 192, 108),
  geosphere: () => new THREE.IcosahedronGeometry(1, 40), // smooth & evenly spread: best for displace
  tetrahedron: () => new THREE.TetrahedronGeometry(1.1, 0),
  octahedron: () => new THREE.OctahedronGeometry(1, 0),
  dodecahedron: () => new THREE.DodecahedronGeometry(1, 0),
  cone: () => new THREE.ConeGeometry(0.8, 1.6, 128, 32),
  cylinder: () => new THREE.CylinderGeometry(0.7, 0.7, 1.6, 128, 32),
  capsule: () => new THREE.CapsuleGeometry(0.55, 0.9, 32, 64),
  spring: () => new THREE.TubeGeometry(new Helix(), 600, 0.1, 24),
  star: () => {
    const s = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.45 : 1, a = (i / 10) * Math.PI * 2 + Math.PI / 2
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 }).center()
  },
  // parametric: a dense sphere reshaped in the vertex shader, so points / sharpness / length can be wired to audio
  starburst: () => new THREE.IcosahedronGeometry(1, 64),
  urchin: () => new THREE.IcosahedronGeometry(1, 64),
  supershape: () => new THREE.IcosahedronGeometry(1, 64)
}
const PARAMETRIC = ['starburst', 'urchin', 'supershape']
const OPEN_SHAPES = ['plane', 'model'] // may not be a closed surface (models often aren't): draw both sides

// Repeat layouts: n copy positions, roughly `spacing` apart, centred on the origin
const MAX_COPIES = 400
const LAYOUTS: Record<string, (n: number, s: number) => THREE.Vector3[]> = {
  grid: (n, s) => {
    const c = Math.ceil(Math.sqrt(n)), r = Math.ceil(n / c)
    return Array.from({ length: n }, (_, i) => new THREE.Vector3(((i % c) - (c - 1) / 2) * s, ((r - 1) / 2 - Math.floor(i / c)) * s, 0))
  },
  ring: (n, s) => {
    const R = n > 1 ? Math.max(s, (s * n) / (2 * Math.PI)) : 0
    return Array.from({ length: n }, (_, i) => new THREE.Vector3(Math.cos((i / n) * 2 * Math.PI) * R, Math.sin((i / n) * 2 * Math.PI) * R, 0))
  },
  line: (n, s) => Array.from({ length: n }, (_, i) => new THREE.Vector3((i - (n - 1) / 2) * s, 0, 0)),
  cube: (n, s) => {
    const c = Math.ceil(Math.cbrt(n)), o = (c - 1) / 2
    return Array.from({ length: n }, (_, i) => new THREE.Vector3((i % c) - o, (Math.floor(i / c) % c) - o, Math.floor(i / (c * c)) - o).multiplyScalar(s))
  },
  sphere: (n, s) => {
    const R = n > 1 ? (s * Math.sqrt(n)) / 3.5 : 0 // golden-angle spiral: even spread
    return Array.from({ length: n }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996323
      return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(R)
    })
  },
  random: (n, s) => {
    let seed = 1 // deterministic, so the layout doesn't jump when anything else changes
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * s * Math.cbrt(n) * 1.2
    return Array.from({ length: n }, () => new THREE.Vector3(rnd(), rnd(), rnd()))
  }
}

class Object3D extends Scene3D {
  static def: NodeDef = {
    type: '3d/3D Object',
    textures: ['map', 'spectrum'], // spectrum: wire Audio In's spectrum for `bands`
    params: { copies: [1, 1, MAX_COPIES, 1], spacing: [1.5, 0.1, 5], bands: [0, 0, 3], size: [1, 0.1, 3], spinX: [0.1, -2, 2], spinY: [0.2, -2, 2], spinZ: [0, -2, 2], displace: [0.2, 0, 2], detail: [2, 0.5, 8], points: [12, 2, 64, 1], sharpness: [0.6, 0, 1], length: [0.8, 0, 2], ...COLOR, ...CAM },
    combos: { shape: [...Object.keys(GEOMETRY), 'model'], layout: Object.keys(LAYOUTS), material: ['shaded', 'normals', 'wireframe'], ...COLOUR_MODE, ...STEREO } // a wired map is always used
  }
  u: Record<string, THREE.IUniform> = { uTime: globals.uTime, map: { value: black }, spectrum: { value: black }, copies: { value: 1 }, bands: { value: 0 }, copySize: { value: 1 }, mapOn: { value: 0 }, displace: { value: 0 }, detail: { value: 2 }, kind: { value: 0 }, colour: { value: 0 }, alpha: { value: 1 }, points: { value: 12 }, sharpness: { value: 0.6 }, len: { value: 0.8 }, mode: { value: 0 }, hue: { value: 0 }, sat: { value: 0 }, bright: { value: 1 } }
  mesh = new THREE.InstancedMesh(
    GEOMETRY.sphere(),
    new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
uniform float uTime, displace, detail, kind, points, sharpness, len, copies, bands, copySize;
uniform sampler2D spectrum;
float copy; // this copy's index (set in main)
varying vec3 vN; varying vec2 vUv;
${GLSL}
// evenly spread directions on a sphere (golden-angle spiral)
vec3 fib(float i, float n) { float y = 1.0 - 2.0 * (i + 0.5) / n, r = sqrt(1.0 - y * y), a = i * 2.39996323; return vec3(cos(a) * r, y, sin(a) * r); }
float nearest(vec3 d) { float m = -1.0, n = floor(points); for (int i = 0; i < 64; i++) { if (float(i) >= n) break; m = max(m, dot(d, fib(float(i), n))); } return m; }
float sf(float a, float m, float n1, float n2) { return pow(pow(abs(cos(m * a / 4.0)), n2) + pow(abs(sin(m * a / 4.0)), n2), -1.0 / n1); }
// surface point for a base vertex: parametric reshape (kind 1-3), then noise displacement
vec3 surf(vec3 pos, vec3 nrm) {
  vec3 d = normalize(pos), p = pos;
  if (kind > 0.5 && kind < 1.5) { // starburst: straight-sided cones, tip at 0.5 + length, base circle of angular radius w
    float w = sqrt(12.566 / floor(points)) * mix(0.9, 0.15, sharpness), a = acos(clamp(nearest(d), -1.0, 1.0));
    float R = 0.5 + len, r0 = 0.5; // ray at angle a hits the straight edge from the tip (R, 0) to the base (r0, w)
    p = d * (a >= w ? r0 : R * r0 * sin(w) / (r0 * sin(w - a) + R * sin(a)));
  } else if (kind > 1.5 && kind < 2.5) { // urchin: curved spikes
    p = d * (0.5 + len * pow(max(nearest(d), 0.0), mix(4.0, 400.0, sharpness * sharpness)));
  } else if (kind > 2.5) { // supershape (Gielis superformula): points = symmetry, sharpness = pointiness, length = bulge
    float th = atan(d.z, d.x), ph = asin(clamp(d.y, -1.0, 1.0)), n1 = mix(4.0, 0.25, sharpness), n2 = mix(0.6, 5.0, len * 0.5);
    float r1 = sf(th, floor(points), n1, n2), r2 = sf(ph, floor(points), n1, n2);
    p = vec3(r1 * cos(th) * r2 * cos(ph), r2 * sin(ph), r1 * sin(th) * r2 * cos(ph));
    float L = length(p); p *= 1.6 * tanh(L / 1.6) / L; // soft size limit (the superformula can shoot off)
  }
  return p + (kind > 0.5 ? d : nrm) * n3(pos * detail + uTime * 0.5 + copy * 7.31) * displace; // each copy wobbles differently
}
void main() {
  // normal from the reshaped surface (finite differences), so spikes and displacement are lit correctly
  vec3 t1 = normalize(cross(normal, abs(normal.y) < 0.99 ? vec3(0, 1, 0) : vec3(1, 0, 0))), t2 = cross(normal, t1);
  float e = 0.004;
  copy = float(gl_InstanceID);
  vec3 p = surf(position, normal);
  vec3 n = normalize(cross(surf(position + t1 * e, normal) - p, surf(position + t2 * e, normal) - p));
  // bands: copy i grows with its own slice of the spectrum, bass → treble across the copies
  float x = (copy + 0.5) / copies;
  p *= copySize * (1.0 + bands * texture2D(spectrum, vec2(x * x, 0.125)).r); // row 0 = spectrum
  vN = normalize(normalMatrix * mat3(instanceMatrix) * n); vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}`,
      fragmentShader: /* glsl */ `
uniform float mode, hue, sat, bright, mapOn, colour, alpha; uniform sampler2D map;
varying vec3 vN; varying vec2 vUv;
${GLSL}
void main() {
  vec3 n = normalize(vN);
  float l = 0.25 + 0.75 * max(dot(n, normalize(vec3(0.5, 0.8, 0.6))), 0.0);
  vec4 tx = texture2D(map, vUv);
  vec3 base = mapOn > 0.5 ? tx.rgb + TINT(0.0) * (1.0 - tx.a) : TINT(0.0); // textures are premultiplied: transparent parts show the colour
  vec3 c = mode > 0.5 && mode < 1.5 ? n * 0.5 + 0.5 : mode > 1.5 && mode < 2.5 ? base : base * l;
  gl_FragColor = vec4(c * alpha, alpha);
}`
    }),
    MAX_COPIES
  )
  geom = 'sphere' // the shape the current geometry was built for
  model: THREE.BufferGeometry | null = null // a loaded model file (shape 'model')
  modelTex: THREE.Texture | null = null // its colour texture, used while nothing is wired into map

  layoutKey = ''

  constructor() {
    super()
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
    this.properties.model = ''
    this.w.load = this.addWidget('button', 'load model', null, () => void (async () => {
      const p = await window.av.pickFile('model')
      if (p) this.loadFile(p)
    })())
    this.w.load.label = 'load model… (glTF, GLB, OBJ, STL)'
    const ws = (this as any).widgets // the button sits under the shape dropdown
    ws.splice(ws.indexOf(this.w.load), 1)
    ws.splice(ws.indexOf(this.w.shape) + 1, 0, this.w.load)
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
      const dir = path.slice(0, Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
      const siblings = (await window.av.listImages(dir).catch(() => null)) ?? []
      const { geo, tex } = await loadModel(mediaUrl(path), path.split('.').pop().toLowerCase(), mediaUrl(dir), siblings, path.slice(dir.length))
      if (path !== this.properties.model) return geo.dispose(), tex?.dispose() // another file was chosen meanwhile
      if (this.mesh.geometry === this.model) this.mesh.geometry = GEOMETRY.sphere() // never leave the mesh on a disposed model
      this.model?.dispose()
      this.modelTex?.dispose()
      this.model = geo
      this.modelTex = tex
      this.geom = '' // pick it up on the next frame
      this.w.load.label = fileLabel('', path, `(${Math.round(geo.attributes.position.count / 3).toLocaleString()} triangles${tex ? ', textured' : ''})`)
    } catch (e) {
      console.error('3D Object:', path, e)
      this.w.load.label = `⚠ can't read ${fileLabel('', path)}`
      this.boxcolor = '#f33'
    }
  }
  onRemoved() {
    super.onRemoved()
    this.model?.dispose()
    this.modelTex?.dispose()
  }

  onExecute() {
    const shape = this.w.shape.value
    const n = Math.max(1, Math.min(MAX_COPIES, Math.round(this.param('copies')))), spacing = this.param('spacing'), layout = this.w.layout.value
    const key = `${n}|${spacing}|${layout}`
    if (key !== this.layoutKey) {
      this.layoutKey = key
      const m4 = new THREE.Matrix4()
      LAYOUTS[layout](n, spacing).forEach((p, i) => this.mesh.setMatrixAt(i, m4.makeTranslation(p)))
      this.mesh.count = n
      this.mesh.instanceMatrix.needsUpdate = true
    }
    this.u.copies.value = n
    this.u.bands.value = this.param('bands')
    this.u.spectrum.value = this.input('spectrum') ?? black // unwired = no band movement (no hidden audio source)
    // 'model' before a file has loaded keeps showing the previous shape
    if (shape !== this.geom && (shape !== 'model' || this.model)) {
      if (this.mesh.geometry !== this.model) this.mesh.geometry.dispose() // the model is kept for switching back
      this.mesh.geometry = shape === 'model' ? this.model : GEOMETRY[shape]()
      this.geom = shape
    }
    const m = this.mesh.material as THREE.ShaderMaterial
    m.wireframe = this.w.material.value === 'wireframe'
    m.side = OPEN_SHAPES.includes(shape) ? THREE.DoubleSide : THREE.FrontSide
    m.transparent = this.param('alpha') < 1
    m.premultipliedAlpha = true
    this.u.mode.value = this.combo('material')
    const own = shape === 'model' && this.model ? this.modelTex : null // a wired map wins over the model's texture
    this.u.map.value = this.input('map') ?? own ?? black
    this.u.mapOn.value = this.input('map') || own ? 1 : 0
    for (const k of ['displace', 'detail', 'points', 'sharpness', 'hue', 'sat', 'bright', 'alpha']) this.u[k].value = this.param(k)
    this.u.colour.value = this.combo('colour')
    this.u.len.value = this.param('length') // 'length' is a GLSL built-in, so the uniform is 'len'
    this.u.kind.value = PARAMETRIC.indexOf(shape) + 1
    this.mesh.rotation.x += this.param('spinX') * clock.dt
    this.mesh.rotation.y += this.param('spinY') * clock.dt
    this.mesh.rotation.z += this.param('spinZ') * clock.dt
    this.u.copySize.value = this.param('size') // scales each copy, not the layout
    this.render3D(false)
  }
}
register(Object3D)

const MAX_PARTICLES = 50000
const SHAPES = ['sphere', 'fountain', 'vortex', 'rain', 'warp', 'galaxy', 'helix', 'fireworks', 'swarm', 'bubbles', 'map (alpha)', 'map (bright)']
const is = (name: string) => `abs(shape - ${SHAPES.indexOf(name)}.0) < 0.5` // GLSL test for a shape, by name
class Particles extends Scene3D {
  static def: NodeDef = {
    type: '3d/Particles',
    textures: ['map'],
    params: { count: [5000, 100, MAX_PARTICLES, 100], speed: [0.3, 0, 3], spread: [1, 0, 4], burst: [0, 0, 3], size: [10, 0.5, 40], spin: [0.1, -2, 2], ...COLOR, ...CAM },
    combos: { mode: ['3d', '2d'], shape: SHAPES, ...COLOUR_MODE, ...STEREO } // map: spawn on the wired image
  }
  u: Record<string, THREE.IUniform> = {
    uTime: globals.uTime, uRes: globals.uRes, map: { value: black }, mapOn: { value: 0 }, flat2d: { value: 0 },
    speed: { value: 0 }, spread: { value: 0 }, burst: { value: 0 }, size: { value: 0 }, spin: { value: 0 }, shape: { value: 0 }, colour: { value: 0 }, alpha: { value: 1 }, hue: { value: 0 }, sat: { value: 0 }, bright: { value: 0 },
    // trigger wired: when each firework shell went off, in uTime
    trigOn: { value: 0 }, fire: { value: new Array(6).fill(-1e4) }
  }
  points: THREE.Points
  edge = new Edge()
  fired = 0

  constructor() {
    super()
    this.addInput('trigger', 'number')
    const g = new THREE.BufferGeometry()
    const seed = new Float32Array(MAX_PARTICLES * 4).map(() => Math.random())
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
attribute vec4 seed;
uniform float uTime, speed, spread, burst, size, spin, shape, hue, sat, bright, mapOn, flat2d, colour, alpha, trigOn;
uniform float fire[6];
uniform vec2 uRes;
uniform sampler2D map;
varying vec3 vCol;
varying float vBubble;
${GLSL}
void main() {
  // stateless: each particle loops through its life from its seed, so nothing is simulated on the CPU
  float life = fract(seed.w + uTime * speed * 0.2);
  bool fired = trigOn > 0.5 && ${is('fireworks')}; // trigger wired: a shell per pulse
  vec3 dir = normalize(seed.xyz * 2.0 - 1.0 + 1e-4);
  float boom = 1.0 + burst; // wire Audio In beat into burst for kicks
  vec3 p;
  float fade = 1.0 - life * 0.8, shrink = 1.0 - life * 0.5;
  vec3 col = mapOn > 0.5 ? texture2D(map, seed.xy).rgb : TINT(life * 0.2);
  if (${is('sphere')}) p = dir * life * spread * boom;
  else if (${is('fountain')}) p = vec3(dir.x * life * 0.5, -1.0 + life * 3.0 - life * life * 2.0, dir.z * life * 0.5) * spread * boom;
  else if (${is('vortex')}) { float a = seed.x * 6.2832 + life * 6.0; p = vec3(cos(a) * life, (seed.y - 0.5) * 0.3, sin(a) * life) * spread * boom; }
  else if (${is('rain')}) p = vec3((seed.x * 2.0 - 1.0) * 2.0 * spread * boom, 1.5 - life * 3.0, (seed.z * 2.0 - 1.0) * 2.0 * spread * boom);
  else if (${is('warp')}) {
    // a tunnel of stars rushing at the camera: they brighten and grow as they come close
    float a = seed.x * 6.2832, r = (0.25 + seed.y) * spread * boom;
    p = vec3(cos(a) * r, sin(a) * r, -8.0 + life * 10.0);
    fade = smoothstep(0.0, 0.3, life);
    shrink = 1.0;
  } else if (${is('galaxy')}) {
    // three spiral arms, denser at the core, slowly falling inwards
    float r = sqrt(seed.x) * (1.0 - life * 0.2) + dir.z * 0.06, a = floor(seed.y * 3.0) * 2.0944 + r * 5.0 + dir.x * 1.2 / (r + 0.6);
    p = vec3(cos(a) * r, dir.y * 0.08 * (1.0 - r), sin(a) * r) * spread * boom;
    if (mapOn < 0.5) col = TINT(r * 0.25);
  } else if (${is('helix')}) {
    // two strands, particles creeping up them
    float t = fract(seed.x + life * 0.1) * 2.0 - 1.0, a = t * 9.0 + step(0.5, seed.y) * 3.14159;
    p = vec3(cos(a) * 0.35 * boom, t * 1.3, sin(a) * 0.35 * boom) * spread + dir * 0.04 * spread;
  } else if (${is('fireworks')}) {
    // six shells, each bursting at its own random spot and colour, then drooping
    float g = floor(seed.w * 6.0), gt = g * 0.371 + uTime * speed * 0.2, cyc = floor(gt);
    life = fract(gt);
    if (fired) { cyc = fire[int(g)]; life = (uTime - cyc) * speed * 2.0; } // each pulse launches the next shell
    vec3 c = vec3(h3(vec3(g, cyc, 1.0)) * 2.4 - 1.2, h3(vec3(g, cyc, 2.0)) * 0.8, h3(vec3(g, cyc, 3.0)) * 1.2 - 0.6);
    p = c * spread + dir * (1.0 - pow(1.0 - life, 3.0)) * (0.3 + 0.25 * seed.y) * spread * boom - vec3(0, life * life * 0.4, 0);
    fade = 1.0 - life;
    shrink = 1.0 - life * 0.5;
    if (mapOn < 0.5) col = TINT(h3(vec3(g, cyc, 4.0)));
  } else if (${is('bubbles')}) {
    // rising from below with a wobble, each its own size; they fade in, then pop near the top
    float wob = sin(uTime * 2.0 + seed.y * 40.0) * 0.06;
    p = vec3((seed.x * 2.0 - 1.0) * 1.8 * spread * boom + wob, -1.3 + life * 2.6, (seed.z * 2.0 - 1.0) * spread * boom);
    fade = smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.92, life);
    shrink = 3.0 * (0.4 + seed.y * 1.2) * (0.8 + life * 0.3);
  } else if (${is('swarm')}) {
    // each particle loops its own slow figure, so the cloud churns like insects (three waves: a round cloud, not a box)
    vec3 t = uTime * speed * (0.4 + seed.xyz), ph = seed.yzx * 6.2832;
    p = (sin(t + ph) + sin(t.yzx * 1.7 + ph.zxy) + sin(t.zxy * 0.6 + dir * 3.0)) * 0.4 * spread * boom;
  }
  if (fired && (life >= 1.0 || life < 0.0)) { gl_Position = vec4(2, 2, 2, 1); gl_PointSize = 0.0; return; } // burnt out, nothing fired yet, or launched before the clock wrapped
  if (shape > ${SHAPES.indexOf('map (alpha)')}.0 - 0.5) {
    // spawn on the map's solid (alpha) / bright pixels: each life cycle tries a few random spots and keeps the first hit
    float cyc = floor(seed.w + uTime * speed * 0.2), found = 0.0;
    vec2 uv = vec2(0);
    for (int k = 0; k < 24; k++) {
      vec2 c = vec2(h3(vec3(seed.xy * 91.7, cyc + float(k))), h3(vec3(seed.zx * 53.1, cyc - float(k))));
      vec4 t = texture2D(map, c);
      if ((${is('map (alpha)')} ? t.a : dot(t.rgb, vec3(0.299, 0.587, 0.114))) > 0.5) { uv = c; found = 1.0; col = ${is('map (bright)')} ? t.rgb : TINT(life * 0.2); break; } // alpha stencils are often black: use hue
    }
    if (found < 0.5) { gl_Position = vec4(2, 2, 2, 1); gl_PointSize = 0.0; return; } // no hit (or no map): hide
    // map covers the frame: same coords as the 2d camera, drifting off the shape as the particle ages
    p = vec3((uv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0), 0) + dir * life * spread * 0.3 * boom;
  } else if (${is('warp')}) p.xy = rot(spin * uTime) * p.xy; // spin turns the tunnel about its own axis
  else p.xz = rot(spin * uTime) * p.xz;
  if (${is('galaxy')}) p.yz = rot(-1.0) * p.yz; // tilted towards the camera, not edge-on
  if (flat2d > 0.5) p.z = 0.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * (flat2d > 0.5 ? 1.0 : 3.0 / -mv.z) * uRes.y / 1080.0 * shrink;
  vCol = col * fade * alpha;
  vBubble = ${is('bubbles')} ? 1.0 : 0.0;
}`,
        fragmentShader: /* glsl */ `
varying vec3 vCol;
varying float vBubble;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0, m;
  // bubble: a thin bright rim, a faint body and a highlight up and to the left; otherwise a soft glowing dot
  if (vBubble > 0.5) m = (smoothstep(0.72, 0.92, d) * smoothstep(1.0, 0.94, d) + 0.06 * step(d, 1.0) + 0.8 * smoothstep(0.2, 0.0, length(gl_PointCoord - vec2(0.34, 0.32))));
  else m = smoothstep(1.0, 0.4, d);
  gl_FragColor = vec4(vCol * m, m);
}`
      })
    )
    this.points.frustumCulled = false
    this.scene.add(this.points)
  }

  onExecute() {
    const flat = this.w.mode.value === '2d'
    this.u.flat2d.value = flat ? 1 : 0
    this.u.shape.value = this.combo('shape')
    this.u.mapOn.value = this.input('map') ? 1 : 0
    const trig = this.input<number>('trigger')
    this.u.trigOn.value = trig === undefined ? 0 : 1
    if (trig !== undefined && this.edge.update(trig)) this.u.fire.value[this.fired++ % 6] = globals.uTime.value
    this.u.map.value = this.tex('map')
    for (const k of ['speed', 'spread', 'burst', 'size', 'spin', 'hue', 'sat', 'bright', 'alpha']) this.u[k].value = this.param(k)
    this.u.colour.value = this.combo('colour')
    this.points.geometry.setDrawRange(0, Math.max(0, Math.min(MAX_PARTICLES, Math.round(this.param('count')))))
    this.render3D(flat)
  }
}
register(Particles)

// ---- Rutt-Etra: a picture as horizontal scanlines in 3D, each line lifted towards you where the picture is bright
// (the 1970s video synthesiser look). The lines are thin ribbons, widened on screen so they stay `thickness` px.
const RE_COLS = 256
class RuttEtra extends Scene3D {
  static def: NodeDef = {
    type: '3d/Rutt-Etra',
    textures: ['src'],
    params: { rows: [80, 8, 300, 1], height: [0.5, 0, 2], thickness: [2, 0.5, 8], dark: [0.7, 0, 1], tilt: [0.15, -0.5, 0.5], turn: [0, -0.5, 0.5], spin: [0, -1, 1], ...COLOR, ...CAM },
    combos: { lines: ['picture colours', 'one colour'], ...COLOUR_MODE, ...STEREO }
  }
  u: Record<string, THREE.IUniform> = { map: { value: black }, uRes: globals.uRes, height: { value: 0.5 }, thick: { value: 2 }, dark: { value: 0.7 }, oneColour: { value: 0 }, hue: { value: 0 }, sat: { value: 0 }, bright: { value: 1 }, rgbMode: { value: 0 }, alpha: { value: 1 } }
  mesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      side: THREE.DoubleSide,
      depthTest: false,
      blending: THREE.CustomBlending, // max: crossing lines never darken each other (premultiplied output)
      blendEquation: THREE.MaxEquation,
      vertexShader: /* glsl */ `
uniform sampler2D map; uniform vec2 uRes; uniform float height, thick, dark, oneColour, alpha, hue, sat, bright, rgbMode;
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(mod(h * 6.0 + vec3(0, 4, 2), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1), k, s); }
attribute float side;
varying vec3 vCol;
void main() {
  vec4 c = texture2D(map, uv);
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position + vec3(0.0, 0.0, l * height), 1.0);
  p.y += side * thick / uRes.y * p.w; // widen on screen: thickness in pixels whatever the distance
  float k = mix(1.0, l / max(c.a, 1e-4), dark) * c.a * alpha; // dark parts of the picture fade out
  vec3 tint = rgbMode > 0.5 ? vec3(hue, sat, bright) : hsv(hue, sat, bright);
  vCol = (oneColour > 0.5 ? tint : c.rgb / max(c.a, 1e-4)) * k;
  gl_Position = p;
}`,
      fragmentShader: 'varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, max(vCol.r, max(vCol.g, vCol.b))); }'
    })
  )
  built = ''
  spun = 0

  constructor() {
    super()
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
  }

  /** One ribbon per row: RE_COLS segments, two vertices (side −1 / +1) at each step. */
  build(rows: number, a: number) {
    const n = (RE_COLS + 1) * 2 * rows, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), side = new Float32Array(n), idx: number[] = []
    let v = 0
    for (let r = 0; r < rows; r++) {
      const t = (r + 0.5) / rows
      for (let c = 0; c <= RE_COLS; c++)
        for (const s of [-1, 1]) {
          pos.set([-a + (2 * a * c) / RE_COLS, -1 + 2 * t, 0], v * 3)
          uv.set([c / RE_COLS, t], v * 2)
          side[v++] = s
          if (c && s > 0) idx.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2)
        }
    }
    const g = this.mesh.geometry
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('side', new THREE.BufferAttribute(side, 1))
    g.setIndex(idx)
  }

  onExecute() {
    const rows = Math.round(this.param('rows')), a = res.w / res.h, key = `${rows}:${a}`
    if (key !== this.built) this.build(rows, a), (this.built = key)
    this.u.map.value = this.tex('src')
    this.u.height.value = this.param('height')
    this.u.thick.value = this.param('thickness') * (res.h / 1080)
    this.u.dark.value = this.param('dark')
    this.u.oneColour.value = this.combo('lines')
    this.u.alpha.value = this.param('alpha')
    for (const k of ['hue', 'sat', 'bright']) this.u[k].value = this.param(k)
    this.u.rgbMode.value = this.combo('colour')
    this.spun += this.param('spin') * clock.dt
    this.mesh.rotation.set(-this.param('tilt') * Math.PI, (this.param('turn') + this.spun) * Math.PI, 0)
    this.render3D(false)
  }
}
register(RuttEtra)
