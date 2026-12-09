import * as THREE from 'three'
import { VERT, black, clock, freeTarget, globals, makeTarget, pass, renderer, res } from '../engine/gl'
import { fileLabel, mediaUrl } from '../engine/media'
import { loadModel } from '../engine/model'
import { AVNode, COLOUR_MODE, NodeDef, Range, register } from '../engine/node'
import { Edge } from '../engine/signal'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'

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
/** A model file (glTF / GLB / OBJ / STL) as one centred geometry, plus its colour texture if it has one. */
export async function openModel(path: string) {
  const dir = path.slice(0, Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
  const siblings = (await window.av.listImages(dir).catch(() => null)) ?? []
  return loadModel(mediaUrl(path), path.split('.').pop().toLowerCase(), mediaUrl(dir), siblings, path.slice(dir.length))
}

export class Scene3D extends AVNode {
  scene = new THREE.Scene()
  persp = new THREE.PerspectiveCamera(50, 16 / 9, 0.05, 100)
  ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10)
  stereo = new THREE.StereoCamera()
  swing = new THREE.PerspectiveCamera() // wiggle / sway: the camera, swung round the subject
  swingPhase = 0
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
      this.persp.position.set(0, 0, this.def.params.distance ? this.param('distance') : 0) // nodes without one place the scene round the camera
      this.persp.updateProjectionMatrix()
      this.persp.updateMatrixWorld()
    }
    const mode = this.w.stereo?.value
    if ((mode === 'wiggle' || mode === 'sway') && !flat) {
      // the subject: the origin, or (nodes with no distance, whose scene sits round the camera) 3 units ahead
      this.swingPhase += (this.def.params.wiggle ? this.param('wiggle') : 3) * clock.dt
      const s = mode === 'wiggle' ? (this.swingPhase % 1 < 0.5 ? -1 : 1) : Math.sin(this.swingPhase * 2 * Math.PI)
      const ahead = this.persp.position.z || 3, pivot = this.persp.localToWorld(new THREE.Vector3(0, 0, -ahead))
      const c = this.swing.copy(this.persp)
      c.position.sub(pivot).applyAxisAngle(this.persp.up, s * Math.atan2(this.param('eyeSep') / 2, ahead)).add(pivot)
      c.lookAt(pivot)
      c.updateMatrixWorld()
      cam = c
    }
    if (mode === 'anaglyph' && !flat) {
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

// wiggle / sway: no glasses. The camera swings between the two eye positions round the subject (it stays put; what's
// nearer and farther moves against it), flicking (wiggle, like a wigglegram) or gliding (sway) `wiggle` times a second
export const STEREO = { stereo: ['off', 'anaglyph', 'wiggle', 'sway'] }
export const CAM: Record<string, Range> = { distance: [3, 1, 10], eyeSep: [0.08, 0, 0.4], wiggle: [3, 0.5, 6] }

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

// the `surface` output: SURF_SIDE² points on the object (rgb = position), for Particles' `3D Object` shape
const SURF_SIDE = 256
// the parametric reshape + displacement, shared by the mesh and the `surface` output's sampling pass
const SURF = /* glsl */ `
uniform float uTime, displace, detail, kind, points, sharpness, len, copies, bands, copySize, points2, skew;
uniform sampler2D spectrum;
float copy; // this copy's index (set in main)
${GLSL}
// evenly spread directions on a sphere (golden-angle spiral)
vec3 fib(float i, float n) { float y = 1.0 - 2.0 * (i + 0.5) / n, r = sqrt(1.0 - y * y), a = i * 2.39996323; return vec3(cos(a) * r, y, sin(a) * r); }
float nearest(vec3 d) { float m = -1.0, n = floor(points); for (int i = 0; i < 64; i++) { if (float(i) >= n) break; m = max(m, dot(d, fib(float(i), n))); } return m; }
float sf(float a, float m, float n1, float n2, float n3) { return pow(pow(abs(cos(m * a / 4.0)), n2) + pow(abs(sin(m * a / 4.0)), n3), -1.0 / n1); }
// surface point for a base vertex: parametric reshape (kind 1-3), then noise displacement
vec3 surf(vec3 pos, vec3 nrm) {
  vec3 d = normalize(pos), p = pos;
  if (kind > 0.5 && kind < 1.5) { // starburst: straight-sided cones, tip at 0.5 + length, base circle of angular radius w
    float w = sqrt(12.566 / floor(points)) * mix(0.9, 0.15, sharpness), a = acos(clamp(nearest(d), -1.0, 1.0));
    float R = 0.5 + len, r0 = 0.5; // ray at angle a hits the straight edge from the tip (R, 0) to the base (r0, w)
    p = d * (a >= w ? r0 : R * r0 * sin(w) / (r0 * sin(w - a) + R * sin(a)));
  } else if (kind > 1.5 && kind < 2.5) { // urchin: curved spikes
    p = d * (0.5 + len * pow(max(nearest(d), 0.0), mix(4.0, 400.0, sharpness * sharpness)));
  } else if (kind > 2.5) { // supershape (Gielis superformula): points = symmetry round it, points2 = top to bottom (0: the same),
    // sharpness = pointiness, length = bulge, skew = lopsided lobes (the two halves of each lobe bulge differently)
    float th = atan(d.z, d.x), ph = asin(clamp(d.y, -1.0, 1.0)), n1 = mix(4.0, 0.25, sharpness) * mix(1.0, 0.3, pow(sharpness, 4.0)), n2 = mix(0.6, 5.0, len * 0.5), n3 = n2 * exp(skew * 1.6);
    // divided by its peak (at the lobe's middle or edge), so sharp stars keep their points instead of hitting the size limit
    float peak = max(1.0, pow(pow(0.7071, n2) + pow(0.7071, n3), -1.0 / n1));
    float r1 = sf(th, floor(points), n1, n2, n3) / peak, r2 = sf(ph, points2 > 0.5 ? floor(points2) : floor(points), n1, n2, n3) / peak;
    p = vec3(r1 * cos(th) * r2 * cos(ph), r2 * sin(ph), r1 * sin(th) * r2 * cos(ph)) * 1.2;
    float L = length(p); p *= 1.6 * tanh(L / 1.6) / L; // soft size limit (the superformula can shoot off)
  }
  return p + (kind > 0.5 ? d : nrm) * n3(pos * detail + uTime * 0.5 + copy * 7.31) * displace; // each copy wobbles differently
}
`

class Object3D extends Scene3D {
  static def: NodeDef = {
    type: '3d/3D Object',
    textures: ['map', 'spectrum'], // spectrum: wire Audio In's spectrum for `bands`
    params: { copies: [1, 1, MAX_COPIES, 1], spacing: [1.5, 0.1, 5], bands: [0, 0, 3], size: [1, 0.1, 3], spinX: [0.1, -2, 2], spinY: [0.2, -2, 2], spinZ: [0, -2, 2], displace: [0.2, 0, 2], detail: [2, 0.5, 8], points: [12, 2, 64, 1], sharpness: [0.6, 0, 1], length: [0.8, 0, 2], points2: [0, 0, 32, 1], skew: [0, -1, 1], ...COLOR, ...CAM },
    combos: { shape: [...Object.keys(GEOMETRY), 'model'], layout: Object.keys(LAYOUTS), material: ['shaded', 'normals', 'wireframe', 'depth'], ...COLOUR_MODE, ...STEREO } // a wired map is always used
  }
  u: Record<string, THREE.IUniform> = { uTime: globals.uTime, map: { value: black }, spectrum: { value: black }, copies: { value: 1 }, bands: { value: 0 }, copySize: { value: 1 }, mapOn: { value: 0 }, displace: { value: 0 }, detail: { value: 2 }, kind: { value: 0 }, colour: { value: 0 }, alpha: { value: 1 }, points: { value: 12 }, sharpness: { value: 0.6 }, len: { value: 0.8 }, points2: { value: 0 }, skew: { value: 0 }, mode: { value: 0 }, hue: { value: 0 }, sat: { value: 0 }, bright: { value: 1 }, camDist: { value: 3 } }
  mesh = new THREE.InstancedMesh(
    GEOMETRY.sphere(),
    new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
${SURF}
varying vec3 vN; varying vec2 vUv; varying float vDist;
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
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */ `
uniform float mode, hue, sat, bright, mapOn, colour, alpha, camDist; uniform sampler2D map;
varying vec3 vN; varying vec2 vUv; varying float vDist;
${GLSL}
void main() {
  vec3 n = normalize(vN);
  float l = 0.25 + 0.75 * max(dot(n, normalize(vec3(0.5, 0.8, 0.6))), 0.0);
  vec4 tx = texture2D(map, vUv);
  vec3 base = mapOn > 0.5 ? tx.rgb + TINT(0.0) * (1.0 - tx.a) : TINT(0.0); // textures are premultiplied: transparent parts show the colour
  vec3 c = mode > 0.5 && mode < 1.5 ? n * 0.5 + 0.5 : mode > 1.5 && mode < 2.5 ? base : base * l;
  if (mode > 2.5) { gl_FragColor = vec4(vec3(clamp((camDist + 1.5 - vDist) / 3.0, 0.0, 1.0)), 1.0); return; } // depth: white 1.5 in front of the centre → black 1.5 behind
  gl_FragColor = vec4(c * alpha, alpha);
}`
    }),
    MAX_COPIES
  )
  geom = 'sphere' // the shape the current geometry was built for
  model: THREE.BufferGeometry | null = null // a loaded model file (shape 'model')
  modelTex: THREE.Texture | null = null // its colour texture, used while nothing is wired into map

  layoutKey = ''
  // surface output: points scattered over the base shape once per shape (CPU), then reshaped and turned each frame
  // on the GPU like the mesh, so spikes, supershapes, displace and spin all come through. Only while it's wired.
  surfOut = new THREE.WebGLRenderTarget(SURF_SIDE, SURF_SIDE, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
  basePos = this.floatTex()
  baseNrm = this.floatTex()
  sampled: THREE.BufferGeometry | null = null
  surfU = { basePos: { value: this.basePos }, baseNrm: { value: this.baseNrm }, turn: { value: new THREE.Matrix4() } }
  surfMat = new THREE.ShaderMaterial({
    uniforms: { ...this.u, ...this.surfU },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
${SURF}
varying vec2 vUv;
uniform sampler2D basePos, baseNrm; uniform mat4 turn;
void main() {
  copy = 0.0;
  vec3 p = surf(texture2D(basePos, vUv).xyz, texture2D(baseNrm, vUv).xyz) * copySize;
  gl_FragColor = vec4((turn * vec4(p, 1.0)).xyz, 1.0);
}`
  })
  floatTex() {
    const t = new THREE.DataTexture(new Float32Array(SURF_SIDE * SURF_SIDE * 4), SURF_SIDE, SURF_SIDE, THREE.RGBAFormat, THREE.FloatType)
    t.minFilter = t.magFilter = THREE.NearestFilter
    return t
  }

  constructor() {
    super()
    this.addOutput('surface', 'texture')
    this.setOutputData(1, this.surfOut.texture) // filled only while wired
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
      const { geo, tex } = await openModel(path)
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
    this.surfOut.dispose()
    this.basePos.dispose()
    this.baseNrm.dispose()
    this.surfMat.dispose()
  }
  /** Fill the `surface` output (see surfOut). Copies and bands aren't included: it's the one object. */
  sampleSurface() {
    if (this.sampled !== this.mesh.geometry) {
      this.sampled = this.mesh.geometry
      const sampler = new MeshSurfaceSampler(new THREE.Mesh(this.sampled)).build(), p = new THREE.Vector3(), n = new THREE.Vector3()
      const P = this.basePos.image.data as Float32Array, N = this.baseNrm.image.data as Float32Array
      for (let i = 0; i < SURF_SIDE * SURF_SIDE; i++) sampler.sample(p, n), p.toArray(P, i * 4), n.toArray(N, i * 4)
      this.basePos.needsUpdate = this.baseNrm.needsUpdate = true
    }
    this.mesh.updateMatrixWorld()
    this.surfU.turn.value.copy(this.mesh.matrixWorld)
    pass(this.surfMat, this.surfOut)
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
    this.u.camDist.value = this.param('distance')
    const own = shape === 'model' && this.model ? this.modelTex : null // a wired map wins over the model's texture
    this.u.map.value = this.input('map') ?? own ?? black
    this.u.mapOn.value = this.input('map') || own ? 1 : 0
    for (const k of ['displace', 'detail', 'points', 'sharpness', 'points2', 'skew', 'hue', 'sat', 'bright', 'alpha']) this.u[k].value = this.param(k)
    this.u.colour.value = this.combo('colour')
    this.u.len.value = this.param('length') // 'length' is a GLSL built-in, so the uniform is 'len'
    this.u.kind.value = PARAMETRIC.indexOf(shape) + 1
    this.mesh.rotation.x += this.param('spinX') * clock.dt
    this.mesh.rotation.y += this.param('spinY') * clock.dt
    this.mesh.rotation.z += this.param('spinZ') * clock.dt
    this.u.copySize.value = this.param('size') // scales each copy, not the layout
    this.render3D(false)
    if ([...(this.graph?.links.values() ?? [])].some((l) => l.from === this.id && l.out === 'surface')) this.sampleSurface()
  }
}
register(Object3D)

const MAX_PARTICLES = 50000
const SHAPES = ['sphere', 'fountain', 'vortex', 'rain', 'warp', 'galaxy', 'helix', 'fireworks', 'swarm', 'bubbles', 'confetti', 'sparks', 'spectrum', 'flow', 'boids', 'model', '3D Object', 'map (alpha)', 'map (bright)']
const TRIGGERED = ['fireworks', 'confetti', 'sparks'] // shapes a wired trigger fires in bursts
// spectrum: the last HIST_ROWS / HIST_HZ seconds of BANDS bands, so each particle keeps the level of the moment it left
const BANDS = 64, HIST_ROWS = 512, HIST_HZ = 30
// flow: every particle's position (rgb) and age (a) lives in a float texture, moved through a curl-noise field each frame
const SIM = 256 // SIM × SIM ≥ MAX_PARTICLES
const BOID_LOOK = 2048 // boids: the most others each one checks a frame (a fresh slice of the flock each frame)
const SPARK_ECHO = 6 // sparks: each spark is this many particles, the later ones a moment behind (its trail)
// curl of a noise vector field: flows that swirl but never bunch up (divergence-free)
const CURL = /* glsl */ `
vec3 pot(vec3 p) { return vec3(n3(p), n3(p + 31.4), n3(p - 47.2)); }
vec3 curl(vec3 p) {
  const float e = 0.05;
  vec3 dx = (pot(p + vec3(e, 0, 0)) - pot(p - vec3(e, 0, 0))) / (2.0 * e);
  vec3 dy = (pot(p + vec3(0, e, 0)) - pot(p - vec3(0, e, 0))) / (2.0 * e);
  vec3 dz = (pot(p + vec3(0, 0, e)) - pot(p - vec3(0, 0, e))) / (2.0 * e);
  return vec3(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x);
}`
const is = (name: string) => `abs(shape - ${SHAPES.indexOf(name)}.0) < 0.5` // GLSL test for a shape, by name
class Particles extends Scene3D {
  static def: NodeDef = {
    type: '3d/Particles',
    textures: ['map', 'spectrum', 'surface'], // spectrum: Audio In's, for the spectrum shape (unwired: the last Audio In); surface: a 3D Object's, for the 3D Object shape
    params: { count: [5000, 100, MAX_PARTICLES, 100], speed: [0.3, 0, 3], spread: [1, 0, 4], burst: [0, 0, 3], size: [10, 0.5, 40], spin: [0.1, -2, 2], reform: [1.5, 0.1, 6], trails: [0, 0, 0.98], flock: [0.5, 0, 1], predator: [0, -1, 1], 'pred x': [0, -1, 1], 'pred y': [0, -1, 1], ...COLOR, ...CAM },
    combos: { mode: ['3d', '2d'], shape: SHAPES, ...COLOUR_MODE, ...STEREO } // map: spawn on the wired image
  }
  u: Record<string, THREE.IUniform> = {
    uTime: globals.uTime, uRes: globals.uRes, map: { value: black }, mapOn: { value: 0 }, flat2d: { value: 0 },
    speed: { value: 0 }, spread: { value: 0 }, burst: { value: 0 }, size: { value: 0 }, spin: { value: 0 }, shape: { value: 0 }, colour: { value: 0 }, alpha: { value: 1 }, hue: { value: 0 }, sat: { value: 0 }, bright: { value: 0 },
    // trigger wired: when each firework shell went off, in uTime
    trigOn: { value: 0 }, fire: { value: new Array(6).fill(-1e4) },
    // model: how far it's blown apart this frame (from the last trigger, easing back over `reform` seconds)
    modelOn: { value: 0 }, blast: { value: 0 },
    hist: { value: null as THREE.Texture | null }, histRow: { value: 0 }, state: { value: black as THREE.Texture }, surface: { value: black as THREE.Texture }, surfOn: { value: 0 }
  }
  hist = new THREE.DataTexture(new Uint8Array(BANDS * HIST_ROWS), BANDS, HIST_ROWS, THREE.RedFormat)
  histAt = -1 // last history row written (in HIST_HZ ticks)
  sim = [0, 1].map(() => new THREE.WebGLRenderTarget(SIM, SIM, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }))
  simU = { state: { value: black as THREE.Texture }, dt: { value: 0 }, uTime: globals.uTime, speed: { value: 0 }, init: { value: 1 } }
  simMat = new THREE.ShaderMaterial({
    uniforms: this.simU,
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
varying vec2 vUv;
uniform sampler2D state; uniform float dt, uTime, speed, init;
${GLSL}
${CURL}
vec3 spawn(float k) { vec3 r = vec3(h3(vec3(vUv, k)), h3(vec3(vUv, k + 1.7)), h3(vec3(vUv, k + 3.1))) * 2.0 - 1.0; return r * 0.9; }
void main() {
  vec4 s = texture2D(state, vUv);
  float life = 0.5 + h3(vec3(vUv, 9.3)); // seconds × 4, different for each particle
  if (init > 0.5) { gl_FragColor = vec4(spawn(1.0), h3(vec3(vUv, 5.5))); return; } // first frame: everywhere, at mixed ages
  s.a += dt * speed / (life * 4.0);
  if (s.a >= 1.0 || dot(s.xyz, s.xyz) > 16.0) { gl_FragColor = vec4(spawn(floor(uTime * 7.0) + s.a), 0.0); return; } // old or far: born again
  s.xyz += (curl(s.xyz * 1.2 + uTime * 0.05) * 0.5 - s.xyz * 0.05) * dt * speed * 2.0; // the pull back in keeps the cloud from drifting off
  gl_FragColor = s;
}`
  })
  // boids: positions in `sim` (a: flow's age, kept), velocities here. Each frame a velocity pass (steer by the neighbours
  // in reach: keep apart, match their heading, move to their middle) then a position pass. Checking every pair costs
  // count² reads, so above BOID_LOOK each boid sees a different random slice of the flock each frame
  vel = [0, 1].map(() => new THREE.WebGLRenderTarget(SIM, SIM, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }))
  flocking = false
  kicked = 0 // `fired` at the last flock step
  boidU = { pos: { value: black as THREE.Texture }, vel: { value: black as THREE.Texture }, dt: { value: 0 }, uTime: globals.uTime, init: { value: 1 }, step: { value: 0 }, n: { value: 0 }, look: { value: 0 }, start: { value: 0 }, flat2: { value: 0 }, tight: { value: 0.5 }, kick: { value: 0 }, pred: { value: new THREE.Vector3() }, predK: { value: 0 } }
  boidMat = new THREE.ShaderMaterial({
    uniforms: this.boidU,
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
uniform sampler2D pos, vel; uniform float dt, uTime, init, step, n, look, start, flat2, tight, kick, predK; uniform vec3 pred;
${GLSL}
${CURL}
void main() {
  ivec2 me = ivec2(gl_FragCoord.xy);
  int id = me.y * ${SIM} + me.x, N = int(n);
  vec2 uv = (vec2(me) + 0.5) / ${SIM}.0;
  vec4 s = texelFetch(pos, me, 0);
  vec3 p = s.xyz, v = texelFetch(vel, me, 0).xyz, keepZ = vec3(1, 1, 1.0 - flat2);
  if (init > 0.5) { // scattered, each heading its own way
    vec3 r = vec3(h3(vec3(uv, 1.0)), h3(vec3(uv, 2.7)), h3(vec3(uv, 4.1))) * 2.0 - 1.0;
    gl_FragColor = step > 0.5 ? vec4(r * 0.9 * keepZ, h3(vec3(uv, 5.5))) : vec4(normalize((r.yzx + 1e-3) * keepZ) * 0.6, 1);
    return;
  }
  if (id >= N) { gl_FragColor = step > 0.5 ? s : vec4(v, 1); return; } // not drawn: parked until count goes up
  if (step > 0.5) { gl_FragColor = vec4((p + v * dt) * keepZ, s.a); return; } // vel holds this frame's new velocities
  // flock: 0 loose (each mostly wanders), 1 tight (close-packed, schooling); 0.5 is the balance below
  float REACH = mix(0.12, 0.28, tight), NEAR = mix(0.1, 0.055, tight);
  vec3 apart = vec3(0), heading = vec3(0), middle = vec3(0);
  float seen = 0.0;
  int L = int(look);
  for (int k = 0; k < ${BOID_LOOK}; k++) {
    if (k >= L) break;
    int j = (int(start) + k) % N;
    if (j == id) continue;
    ivec2 t = ivec2(j % ${SIM}, j / ${SIM});
    vec3 d = texelFetch(pos, t, 0).xyz - p;
    float r2 = dot(d, d);
    if (r2 > REACH * REACH) continue;
    heading += texelFetch(vel, t, 0).xyz;
    middle += d;
    seen += 1.0;
    if (r2 < NEAR * NEAR) apart -= d / max(r2, 1e-5);
  }
  if (seen > 0.0) v += (heading / seen - v) * 3.0 * tight * dt + middle / seen * 2.0 * tight * dt;
  v += apart * (n - 1.0) / max(look, 1.0) * 0.004 * dt; // seen a slice: count the others it missed
  v += curl(p * 1.5 + uTime * 0.07) * mix(1.0, 0.3, tight) * dt; // a wandering lead, so the flock doesn't settle into a ring
  // trigger: each bunch bursts apart from its own middle (alone: away from the centre), then flocks back together
  if (kick > 0.5) v += normalize(seen > 0.0 ? -middle / seen + p * 0.02 : p + 1e-3) * 2.5;
  // predator: above 0 they flee it (the flock tears open round it), below 0 it pulls them in
  vec3 e = p - pred;
  float re = length(e);
  if (predK > 0.0) v += e / max(re, 1e-3) * max(0.0, 1.0 - re / 0.45) * predK * 8.0 * dt;
  else v += e * predK * 3.0 * dt;
  float r = length(p);
  v -= p / max(r, 1e-4) * max(r - 0.6, 0.0) * 2.5 * dt; // turning back, harder the further out
  v *= keepZ;
  float sp = length(v);
  float want = sp > 1.0 ? max(1.0, sp - (sp - 1.0) * 2.0 * dt) : max(sp, 0.35); // never stall; after a burst, slow back down
  gl_FragColor = vec4(v * want / max(sp, 1e-4), 1);
}`
  })
  fade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    // trails: darkens what's already in the target (dst × alpha) before the new frame is added, instead of clearing it
    uniforms: { keep: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float keep; void main() { gl_FragColor = vec4(0, 0, 0, keep); }',
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor
  }))
  points: THREE.Points
  edge = new Edge()
  fired = 0
  hasModel = false

  constructor() {
    super()
    this.addInput('trigger', 'number')
    this.properties.model = ''
    this.w.load = this.addWidget('button', 'load model', null, () => void window.av.pickFile('model').then((p) => p && this.loadFile(p)))
    const ws = (this as any).widgets
    ws.splice(ws.indexOf(this.w.load), 1), ws.splice(ws.indexOf(this.w.shape) + 1, 0, this.w.load)
    this.w.load.label = fileLabel('load model', '')
    const g = new THREE.BufferGeometry()
    this.hist.minFilter = this.hist.magFilter = THREE.LinearFilter
    this.u.hist.value = this.hist
    this.fade.frustumCulled = false
    this.fade.renderOrder = -1
    this.scene.add(this.fade)
    const seed = new Float32Array(MAX_PARTICLES * 4).map(() => Math.random())
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    g.setAttribute('mpos', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3)) // model: a point on its surface
    g.setAttribute('mnorm', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3)) // and the way the surface faces there
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
attribute vec4 aSeed;
attribute vec3 mpos, mnorm;
uniform float uTime, speed, spread, burst, size, spin, shape, hue, sat, bright, mapOn, flat2d, colour, alpha, trigOn, modelOn, blast, histRow, surfOn;
uniform sampler2D hist, state, surface;
uniform float fire[6];
uniform vec2 uRes;
uniform sampler2D map;
varying vec3 vCol;
varying float vKind, vTurn, vFlip; // 0 dot, 1 bubble, 2 confetti (turned and flipped), 3 spark
${GLSL}
void main() {
  vec4 seed = aSeed;
  float echo = 0.0;
  if (${is('sparks')}) { // a spark and its trail share one seed
    float id = floor(float(gl_VertexID) / ${SPARK_ECHO}.0);
    echo = float(gl_VertexID) - id * ${SPARK_ECHO}.0;
    seed = vec4(h3(vec3(id, 1, 0)), h3(vec3(id, 2, 0)), h3(vec3(id, 3, 0)), h3(vec3(id, 4, 0)));
  }
  // stateless: each particle loops through its life from its seed, so nothing is simulated on the CPU (flow aside)
  float life = fract(seed.w + uTime * speed * 0.2);
  bool fired = trigOn > 0.5 && (${TRIGGERED.map(is).join(' || ')}); // trigger wired: a burst per pulse
  vKind = ${is('bubbles')} ? 1.0 : 0.0;
  vTurn = 0.0; vFlip = 1.0;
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
  } else if (${is('confetti')}) {
    // paper rectangles tumbling down: they sway, spin and flip (narrowing to an edge) as they fall
    float g = floor(seed.w * 6.0), t;
    vec3 c;
    if (fired) { t = (uTime - fire[int(g)]) * speed * 1.5; life = t / 4.0; c = vec3(0); } // shot out of the centre, then falling
    else { life = fract(seed.w + uTime * speed * 0.15); t = life * 6.0; }
    float sway = sin(t * (1.5 + seed.y) + seed.z * 6.2832) * 0.15;
    if (fired) p = dir * (1.0 - exp(-t * 4.0)) * (0.6 + 0.6 * seed.y) * spread * boom + vec3(sway, -t * 0.25, 0);
    else p = vec3((seed.x * 2.0 - 1.0) * 1.8 * spread * boom + sway, 1.3 - life * 2.6, (seed.z * 2.0 - 1.0) * spread);
    vTurn = t * (seed.z * 4.0 - 2.0) + seed.x * 6.2832;
    vFlip = cos(t * (3.0 + seed.y * 5.0) + seed.w * 6.2832);
    vKind = 2.0;
    fade = fired ? smoothstep(1.0, 0.8, life) : 1.0;
    shrink = 1.6;
    if (mapOn < 0.5) col = colour < 0.5 ? hsv(hue + fract(seed.y * 7.31), sat, bright) * (0.75 + 0.25 * abs(vFlip)) : TINT(0.0);
  } else if (${is('sparks')}) {
    // hot sparks thrown up and out, falling and bouncing off the floor (y = -1), each with a short trail
    float g = floor(seed.w * 6.0), T;
    vec3 o = vec3(0, -0.2, 0);
    if (fired) { T = (uTime - fire[int(g)]) * speed * 3.3; o = vec3(h3(vec3(g, fire[int(g)], 1.0)) * 2.4 - 1.2, h3(vec3(g, fire[int(g)], 2.0)) * 0.6, 0); }
    else T = fract(seed.w + uTime * speed * 2.0) * 2.0;
    T -= echo * 0.025;
    life = T / 2.0;
    vec3 v = vec3((seed.x * 2.0 - 1.0) * 1.2, 1.0 + seed.y * 1.6, (seed.z * 2.0 - 1.0) * 0.6) * boom;
    float y = o.y, vy = v.y, t = max(T, 0.0), x = 0.0;
    const float G = 4.0;
    for (int b = 0; b < 4; b++) { // fly to the floor, bounce at half speed, again
      float hit = (vy + sqrt(vy * vy + 2.0 * G * (y + 1.0))) / G;
      if (t < hit) { y += vy * t - 0.5 * G * t * t; x += t; t = 0.0; break; }
      y = -1.0; vy = (vy - G * hit) * -0.45; x += hit; t -= hit;
    }
    if (t > 0.0) y = -1.0;
    p = o * spread + vec3(v.x * x, 0, v.z * x) * 0.5 * spread + vec3(0, y, 0);
    fade = (1.0 - smoothstep(0.4, 1.0, life)) * (1.0 - echo / ${SPARK_ECHO}.0);
    shrink = 1.6 * (1.0 - life * 0.6) * (1.0 - echo * 0.1);
    vKind = 3.0;
    if (mapOn < 0.5) col = mix(TINT(0.0), vec3(1.0, 0.95, 0.8), max(0.0, 1.0 - life * 3.0)) * 1.5; // white hot, cooling to the colour
    if (T < 0.0) fade = 0.0;
  } else if (${is('spectrum')}) {
    // a ring of emitters, bass at the bottom and treble at the top (mirrored), each spraying out by its band's level
    // at the moment the particle left, so a kick rolls outwards as a ring
    life = fract(seed.w + uTime * speed * 0.6);
    float side = seed.x * 2.0 - 1.0, band = abs(side), a = -1.5708 + side * 3.14159;
    float born = uTime - life / max(speed * 0.6, 1e-3);
    float L = texture2D(hist, vec2(floor(band * ${BANDS}.0 - 1e-4) / ${BANDS}.0 + 0.5 / ${BANDS}.0, (mod(floor(born * ${HIST_HZ}.0), ${HIST_ROWS}.0) + 0.5) / ${HIST_ROWS}.0)).r;
    vec3 out_ = vec3(cos(a), sin(a), 0);
    p = (out_ * (0.35 + life * (0.3 + 1.4 * L)) + dir * life * 0.12) * spread * boom;
    fade = (1.0 - life) * step(seed.y * 0.85 + 0.08, L); // quiet bands send nothing
    if (mapOn < 0.5) col = TINT(band * 0.6);
  } else if (${is('flow')}) {
    // read from the simulation texture (see simMat)
    vec4 s = texture2D(state, (vec2(mod(float(gl_VertexID), ${SIM}.0), floor(float(gl_VertexID) / ${SIM}.0)) + 0.5) / ${SIM}.0);
    p = s.xyz * spread * boom;
    life = s.a;
    fade = sin(life * 3.14159);
    shrink = 1.0;
    if (mapOn < 0.5) col = TINT(length(s.xyz) * 0.3);
  } else if (${is('boids')}) {
    p = texture2D(state, (vec2(mod(float(gl_VertexID), ${SIM}.0), floor(float(gl_VertexID) / ${SIM}.0)) + 0.5) / ${SIM}.0).xyz * spread * boom;
    shrink = 1.0;
    fade = 1.0;
    if (mapOn < 0.5) col = TINT(seed.x * 0.12);
  } else if (${is('model')} || ${is('3D Object')}) {
    // the model as dust: blown out along its surface normals (plus a little scatter), then pulled back together.
    // 3D Object: the points come from the wired object's surface texture, blown straight out from the centre
    bool wired = ${is('3D Object')};
    if ((wired ? surfOn : modelOn) < 0.5) { gl_Position = vec4(2, 2, 2, 1); gl_PointSize = 0.0; return; }
    vec3 mp = wired ? texture2D(surface, (vec2(mod(float(gl_VertexID), ${SURF_SIDE}.0), floor(float(gl_VertexID) / ${SURF_SIDE}.0)) + 0.5) / ${SURF_SIDE}.0).xyz : mpos;
    vec3 mn = wired ? normalize(mp + 1e-4) : mnorm;
    float e = (blast + burst * 0.5) * 0.5;
    p = (mp + (mn * 0.8 + dir * 0.6) * (0.4 + seed.y) * e) * spread;
    p += dir * 0.006 * sin(uTime * 3.0 + seed.z * 40.0); // a faint shimmer so it reads as particles at rest
    fade = 0.7 + 0.3 * seed.y;
    shrink = 1.0;
    if (mapOn < 0.5) col = TINT(seed.x * 0.15 + e * 0.1);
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
  } else if (${is('warp')} || (${is('boids')} && flat2d > 0.5)) p.xy = rot(spin * uTime) * p.xy; // spin turns the tunnel about its own axis (and a flat flock in place: turned edge-on it'd squash)
  else p.xz = rot(spin * uTime) * p.xz;
  if (${is('galaxy')}) p.yz = rot(-1.0) * p.yz; // tilted towards the camera, not edge-on
  if (flat2d > 0.5) p.z = 0.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * (flat2d > 0.5 ? 1.0 : 3.0 / -mv.z) * uRes.y / 1080.0 * shrink;
  vCol = col * fade * alpha;
}`,
        fragmentShader: /* glsl */ `
varying vec3 vCol;
varying float vKind, vTurn, vFlip;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0, m;
  // bubble: a thin bright rim, a faint body and a highlight up and to the left; otherwise a soft glowing dot
  if (vKind > 0.5 && vKind < 1.5) m = (smoothstep(0.72, 0.92, d) * smoothstep(1.0, 0.94, d) + 0.06 * step(d, 1.0) + 0.8 * smoothstep(0.2, 0.0, length(gl_PointCoord - vec2(0.34, 0.32))));
  else if (vKind > 1.5 && vKind < 2.5) { // confetti: a turning rectangle, squashed by its flip
    vec2 q = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * (gl_PointCoord - 0.5);
    vec2 e = vec2(0.42 * abs(vFlip) + 0.03, 0.2) - abs(q);
    m = clamp(min(e.x, e.y) * 40.0, 0.0, 1.0);
  } else if (vKind > 2.5) m = max(0.0, 1.0 - d); // spark: a hot pinpoint
  else m = smoothstep(1.0, 0.4, d);
  gl_FragColor = vec4(vCol * m, m);
}`
      })
    )
    this.points.frustumCulled = false
    this.scene.add(this.points)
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
  /** Scatter every particle over the model's surface (area-weighted), scaled to fit a unit sphere. */
  async loadModelFile() {
    const path: string = this.properties.model
    this.w.load.label = fileLabel('load model', path, 'loading…')
    this.boxcolor = null
    try {
      const { geo, tex } = await openModel(path)
      tex?.dispose()
      if (path !== this.properties.model) return geo.dispose()
      geo.computeBoundingSphere()
      const r = geo.boundingSphere?.radius || 1, g = this.points.geometry
      const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build()
      const pos = g.attributes.mpos as THREE.BufferAttribute, nor = g.attributes.mnorm as THREE.BufferAttribute
      const p = new THREE.Vector3(), n = new THREE.Vector3()
      for (let i = 0; i < MAX_PARTICLES; i++) {
        sampler.sample(p, n)
        pos.setXYZ(i, p.x / r, p.y / r, p.z / r)
        nor.setXYZ(i, n.x, n.y, n.z)
      }
      pos.needsUpdate = nor.needsUpdate = true
      geo.dispose()
      this.hasModel = true
      this.w.load.label = fileLabel('', path)
    } catch (e) {
      console.error('Particles:', path, e)
      this.w.load.label = `⚠ can't read ${fileLabel('', path)}`
      this.boxcolor = '#f33'
    }
  }

  onExecute() {
    const flat = this.w.mode.value === '2d'
    this.u.flat2d.value = flat ? 1 : 0
    this.u.shape.value = this.combo('shape')
    this.u.mapOn.value = this.input('map') ? 1 : 0
    const trig = this.input<number>('trigger')
    this.u.trigOn.value = trig === undefined ? 0 : 1
    const shape = this.w.shape.value as string
    if (shape === 'spectrum') this.recordSpectrum()
    if (shape === 'flow') this.simulate()
    if (shape === 'boids') this.flock(flat)
    this.flocking = shape === 'boids'
    // confetti is paper, not light: drawn over, not added
    const m = this.points.material as THREE.ShaderMaterial, paper = shape === 'confetti'
    m.blending = paper ? THREE.CustomBlending : THREE.AdditiveBlending
    m.blendSrc = THREE.OneFactor
    m.blendDst = THREE.OneMinusSrcAlphaFactor
    const trails = this.param('trails')
    ;(this.fade.material as THREE.ShaderMaterial).uniforms.keep.value = trails
    this.fade.visible = trails > 0
    if (trig !== undefined && this.edge.update(trig)) this.u.fire.value[this.fired++ % 6] = globals.uTime.value
    // model blast: out fast over the first fifth of `reform`, then eased back together
    const k = (globals.uTime.value - this.u.fire.value[(this.fired + 5) % 6]) / this.param('reform')
    this.u.blast.value = k < 0 || k >= 1 ? 0 : (1 - (1 - Math.min(1, k * 5)) ** 3) * (1 - THREE.MathUtils.smoothstep(k, 0.2, 1))
    this.u.modelOn.value = this.hasModel ? 1 : 0
    this.u.surface.value = this.input('surface') ?? black
    this.u.surfOn.value = this.input('surface') ? 1 : 0
    this.u.map.value = this.tex('map')
    for (const k of ['speed', 'spread', 'burst', 'size', 'spin', 'hue', 'sat', 'bright', 'alpha']) this.u[k].value = this.param(k)
    this.u.colour.value = this.combo('colour')
    this.points.geometry.setDrawRange(0, Math.max(0, Math.min(MAX_PARTICLES, Math.round(this.param('count')))))
    // half float: an 8-bit target's fade gets stuck a few levels above black and leaves a grey haze
    this.out ??= makeTarget({ float: true })
    if (this.w.stereo.value === 'anaglyph' && !this.eyes.length) this.eyes = [makeTarget({ float: true }), makeTarget({ float: true })]
    renderer.autoClear = !this.fade.visible // trails: keep last frame (faded by the quad drawn first)
    this.render3D(flat)
    renderer.autoClear = true
  }
  // a wired 3D Object only runs (and samples its surface) while this shape uses it
  idleInputs() {
    return this.w.shape.value === '3D Object' ? [] : ['surface']
  }
  /** Spectrum shape: add the current band levels to the history, one row per 1/HIST_HZ s (repeated over skipped rows). */
  recordSpectrum() {
    const src = ((this.input<THREE.Texture>('spectrum') ?? globals.uSpectrum.value) as any).image?.data as Uint8Array | undefined
    const now = Math.floor(globals.uTime.value * HIST_HZ), d = this.hist.image.data as Uint8Array
    if (!src || src.length < 512) return
    if (now < this.histAt || now - this.histAt > HIST_ROWS) this.histAt = now - 1 // clock reset, or first frame
    for (let t = this.histAt + 1; t <= now; t++) {
      const row = (((t % HIST_ROWS) + HIST_ROWS) % HIST_ROWS) * BANDS
      for (let b = 0; b < BANDS; b++) { // bass gets the fine end (bins on x², as 3D Object's bands)
        const i0 = Math.floor((b / BANDS) ** 2 * 512), i1 = Math.max(i0 + 1, Math.floor(((b + 1) / BANDS) ** 2 * 512))
        let v = 0
        for (let i = i0; i < i1; i++) v = Math.max(v, src[i])
        d[row + b] = v
      }
    }
    this.histAt = now
    this.hist.needsUpdate = true
  }
  /** Flow shape: one step of the GPU simulation (state ping-pongs between the two float targets). */
  simulate() {
    const [a, b] = this.sim
    this.simU.state.value = a.texture
    this.simU.dt.value = Math.min(clock.dt, 0.1)
    this.simU.speed.value = this.param('speed')
    pass(this.simMat, b)
    this.simU.init.value = 0
    this.sim = [b, a]
    this.u.state.value = b.texture
  }
  /** Boids shape: one step of the flock (velocities, then positions; both ping-pong). Starts afresh when picked. */
  flock(flat: boolean) {
    const n = Math.max(2, Math.min(MAX_PARTICLES, Math.round(this.param('count')))), u = this.boidU
    u.init.value = this.flocking ? 0 : 1
    if (!this.flocking) this.kicked = this.fired // pulses from before it was picked don't count
    u.dt.value = Math.min(clock.dt, 0.1) * this.param('speed') * 3
    u.n.value = n
    u.look.value = Math.min(n, BOID_LOOK, Math.max(64, Math.floor(2e7 / n))) // ≤ ~20M pair checks a frame: ~2 ms on an M1
    u.start.value = Math.floor(Math.random() * n)
    u.flat2.value = flat ? 1 : 0
    u.tight.value = this.param('flock')
    u.kick.value = this.fired !== this.kicked ? 1 : 0 // a trigger pulse since the last step
    this.kicked = this.fired
    u.predK.value = this.param('predator')
    // the predator wanders the flock unless it's been placed (pred x / y moved or wired)
    const placed = this.input('pred x') !== undefined || this.input('pred y') !== undefined || this.w['pred x'].value || this.w['pred y'].value
    const t = globals.uTime.value * this.param('speed')
    u.pred.value.set(...((placed ? [this.param('pred x'), this.param('pred y'), 0] : [Math.sin(t * 1.1) * 0.7, Math.sin(t * 0.87 + 1) * 0.6, flat ? 0 : Math.sin(t * 0.69 + 2) * 0.6]) as [number, number, number]))
    u.pos.value = this.sim[0].texture
    u.vel.value = this.vel[0].texture
    u.step.value = 0
    pass(this.boidMat, this.vel[1])
    u.vel.value = this.vel[1].texture
    u.step.value = 1
    pass(this.boidMat, this.sim[1])
    this.sim.reverse()
    this.vel.reverse()
    this.u.state.value = this.sim[0].texture
  }
  onRemoved() {
    super.onRemoved()
    this.sim.forEach((t) => t.dispose())
    this.vel.forEach((t) => t.dispose())
    this.boidMat.dispose()
    this.simMat.dispose()
    this.hist.dispose()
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
