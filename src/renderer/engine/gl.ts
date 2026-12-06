import * as THREE from 'three'

// Everything stays in display space: no sRGB conversions anywhere in the chain.
THREE.ColorManagement.enabled = false

export const res = { w: 1920, h: 1080 }
export const glCanvas = document.createElement('canvas')
export const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, alpha: true })
renderer.outputColorSpace = THREE.LinearSRGBColorSpace
renderer.autoClear = true
renderer.setSize(res.w, res.h, false)

const data = (w: number, h: number, bytes: Uint8Array, format: THREE.PixelFormat = THREE.RGBAFormat) => {
  const t = new THREE.DataTexture(bytes, w, h, format)
  t.needsUpdate = true
  return t
}
export const black = data(1, 1, new Uint8Array([0, 0, 0, 0]))
/** What an unwired `spectrum` input reads: no frequencies, flat waveforms (128 = the zero line). */
export const silence = data(512, 4, new Uint8Array(2048).fill(128).fill(0, 0, 512), THREE.RedFormat)

/** Shared uniforms every shader sees. Audio In / Video In nodes write into them. */
export const globals = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(res.w, res.h) },
  uLevel: { value: 0 },
  uBass: { value: 0 },
  uMid: { value: 0 },
  uHigh: { value: 0 },
  uBeat: { value: 0 },
  uMotion: { value: 0 },
  // 512 wide, rows: 0 spectrum, 1 waveform (mono), 2 left, 3 right (texture v = 0.125 / 0.375 / 0.625 / 0.875)
  uSpectrum: { value: data(512, 4, new Uint8Array(2048).fill(128).fill(0, 0, 512), THREE.RedFormat) }
}
globals.uSpectrum.value.magFilter = globals.uSpectrum.value.minFilter = THREE.LinearFilter

const targets = new Set<THREE.WebGLRenderTarget>()

export function makeTarget(opts: { float?: boolean; mips?: boolean } = {}) {
  const t = new THREE.WebGLRenderTarget(res.w, res.h, {
    type: opts.float ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps: !!opts.mips,
    minFilter: opts.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    depthBuffer: true
  })
  targets.add(t)
  return t
}

export function freeTarget(t: THREE.WebGLRenderTarget) {
  targets.delete(t)
  t.dispose()
}

export function setResolution(w: number, h: number) {
  res.w = w
  res.h = h
  globals.uRes.value.set(w, h)
  renderer.setSize(w, h, false)
  for (const t of targets) t.setSize(w, h)
}

// Full-screen quad
const quadScene = new THREE.Scene()
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
quad.frustumCulled = false
quadScene.add(quad)

export function pass(material: THREE.Material, target: THREE.WebGLRenderTarget | null) {
  quad.material = material
  renderer.setRenderTarget(target)
  renderer.render(quadScene, quadCam)
}

/** Render a full-screen pass into one layer of an array render target (frame history). */
export function passLayer(material: THREE.Material, target: THREE.WebGLArrayRenderTarget, layer: number) {
  quad.material = material
  renderer.setRenderTarget(target, layer)
  renderer.render(quadScene, quadCam)
}

export const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

export const COMMON = /* glsl */ `
#define PI 3.14159265
varying vec2 vUv;
uniform float uTime, uLevel, uBass, uMid, uHigh, uBeat, uMotion;
uniform vec2 uRes;
uniform sampler2D uSpectrum;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(mod(h * 6.0 + vec3(0, 4, 2), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1), k, s); }
vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0., -1. / 3., 2. / 3., -1.);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float aspect() { return uRes.x / uRes.y; }
// centred, aspect-corrected coords: y in [-1,1]
vec2 cuv(vec2 uv) { return (uv * 2.0 - 1.0) * vec2(aspect(), 1.0); }
// sample a texture of size src with cover (0) / contain (1) / stretch (2) fit
vec4 fitTex(sampler2D t, vec2 src, vec2 uv, float mode) {
  if (mode > 1.5 || src.x == 0.0) return texture2D(t, uv);
  float r = (src.x / src.y) / aspect();
  vec2 s = mode < 0.5 ? (r > 1.0 ? vec2(1.0 / r, 1.0) : vec2(1.0, r)) : (r > 1.0 ? vec2(1.0, r) : vec2(1.0 / r, 1.0));
  vec2 p = (uv - 0.5) * s + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec4(0);
  return texture2D(t, p);
}
float spec(float x) { return texture2D(uSpectrum, vec2(x, 0.125)).r; }
float wave(float x) { return texture2D(uSpectrum, vec2(x, 0.375)).r * 2.0 - 1.0; }
`

export const clock = { t: 0, dt: 1 / 60, fps: 0 }

const copyMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  // textures are premultiplied, so the background shows through wherever alpha < 1
  fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform vec4 bg; uniform float cell; // bg.w: 0 = hsb, 1 = rgb, 2 = checkerboard
uniform mat3 warp; uniform float warpOn; // corner-pin: output uv → source uv
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(mod(h * 6.0 + vec3(0, 4, 2), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1), k, s); }
void main() {
  vec2 uv = vUv;
  if (warpOn > 0.5) { vec3 q = warp * vec3(vUv, 1.0); uv = q.xy / q.z; if (q.z <= 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0, 0, 0, 1); return; } }
  vec4 c = texture2D(map, uv);
  vec3 b = bg.w > 1.5 ? vec3(0.4 + 0.2 * mod(floor(gl_FragCoord.x / cell) + floor(gl_FragCoord.y / cell), 2.0)) : bg.w < 0.5 ? hsv(bg.x, bg.y, bg.z) : bg.xyz;
  gl_FragColor = vec4(c.rgb + b * (1.0 - clamp(c.a, 0.0, 1.0)), 1.0);
}`,
  uniforms: { map: { value: black }, bg: { value: new THREE.Vector4() }, cell: { value: 1 }, warp: { value: new THREE.Matrix3() }, warpOn: { value: 0 } },
  depthTest: false
})

/** Draw a texture into a 2D canvas (preview or output window), letterboxed to keep the project aspect. */
// shortcut: one full-res GPU copy per surface per frame; move to per-window renderers if 4K multi-output drops frames
/** The output image (texture over its background, no warp) into a render target, e.g. to read back for Syphon. */
export function renderOutput(tex: THREE.Texture, target: THREE.WebGLRenderTarget, bg: number[]) {
  copyMat.uniforms.map.value = tex
  copyMat.uniforms.bg.value.set(bg[0], bg[1], bg[2], bg[3] ?? 0)
  copyMat.uniforms.warpOn.value = 0
  pass(copyMat, target)
}

// With `warp` (a column-major mat3 from engine/warp.ts) the image is corner-pinned and fills the whole surface.
export function blit(tex: THREE.Texture, ctx: CanvasRenderingContext2D, bg: [a: number, b: number, c: number, rgb?: number] = [0, 0, 0, 0], warp?: number[]) {
  copyMat.uniforms.map.value = tex
  copyMat.uniforms.bg.value.set(bg[0], bg[1], bg[2], bg[3] ?? 0)
  copyMat.uniforms.warpOn.value = warp ? 1 : 0
  copyMat.uniforms.cell.value = res.h / 34 // checker squares ~8 px in the 480-wide preview
  if (warp) copyMat.uniforms.warp.value.fromArray(warp)
  pass(copyMat, null)
  const c = ctx.canvas
  if (warp) return ctx.drawImage(glCanvas, 0, 0, c.width, c.height)
  const s = Math.min(c.width / res.w, c.height / res.h)
  const w = res.w * s, h = res.h * s
  if (w < c.width || h < c.height) ctx.clearRect(0, 0, c.width, c.height)
  ctx.drawImage(glCanvas, (c.width - w) / 2, (c.height - h) / 2, w, h)
}
