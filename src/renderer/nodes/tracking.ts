// ---- Body Tracking: MediaPipe pose on any image (a camera or file from Video In, a screen, an effect chain).
// Hands and head become signals; the body becomes a mask and a cut-out. The model and runtime ship with the app (offline),
// and run in a worker (tracking.worker.ts) so they never cost render frames.
import * as THREE from 'three'
import { clock, renderOutput, renderer, res } from '../engine/gl'
import { register, shaderNode } from '../engine/node'
import { smooth } from '../engine/signal'

const W = 384 // what the model sees: small is plenty (it works at 256), and keeps the read-back cheap
const OUT = ['left hand x', 'left hand y', 'right hand x', 'right hand y', 'head x', 'head y', 'present']

class BodyTracking extends shaderNode({
  type: 'sources/Body Tracking',
  textures: ['src'],
  params: { smoothing: [0.1, 0, 1] },
  uniforms: 'uniform sampler2D mask; uniform vec2 pts[3]; uniform float showPts;',
  // points: a ring per tracked point (left hand cyan, right hand magenta, head yellow), faded out while nobody's there
  frag: `void main() {
  vec4 c = texture2D(src, vUv) * texture2D(mask, vUv).a;
  vec3 cols[3] = vec3[3](vec3(0, 1, 1), vec3(1, 0, 1), vec3(1, 1, 0));
  for (int i = 0; i < 3; i++) {
    float d = length((vUv - pts[i]) * vec2(aspect(), 1.0));
    float a = showPts * smoothstep(0.006, 0.0, abs(d - 0.03)) + showPts * smoothstep(0.008, 0.004, d);
    c = mix(c, vec4(cols[i], 1), clamp(a, 0.0, 1.0));
  }
  gl_FragColor = c;
}`
}) {
  worker: Worker | null = null
  busy = false // a frame is being read back or tracked: skip frames rather than queue them
  small = new THREE.WebGLRenderTarget(W, 216) // its own size, not the project's
  maskTex = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  vals: number[] = OUT.map((n) => (n.endsWith('y') || n === 'present' ? 0 : 0.5))
  target = this.vals.slice()

  constructor() {
    super()
    this.addOutput('mask', 'texture')
    for (const o of OUT) this.addOutput(o, 'number')
    this.w.points = this.addWidget('toggle', 'show points', false, () => {})
    this.addWidget('info', 'help', null).label = 'x: 0 left → 1 right · y: 0 bottom → 1 top · left / right: the person’s own hands'
    this.size = this.computeSize()
  }

  update(u) {
    u.mask ??= { value: this.maskTex }
    if (!this.worker) {
      this.worker = new Worker(new URL('./tracking.worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = (e) => this.result(e.data)
      // the worker's own script failed to load or crashed: say so instead of silently tracking nothing
      this.worker.onerror = (e) => this.result({ error: e.message || 'the tracking worker failed to start' } as any)
    }
    if (!this.busy && this.input('src')) this.send()
    const k = this.param('smoothing') * 0.3 // seconds
    this.vals = this.vals.map((v, i) => smooth(v, this.target[i], k, k, clock.dt))
    this.vals.forEach((v, i) => this.setOutputData(2 + i, v))
    // the smoothed values, so the rings sit exactly where the signals say
    u.pts ??= { value: [0, 1, 2].map(() => new THREE.Vector2()) }
    u.pts.value.forEach((p, i) => p.set(this.vals[i * 2], this.vals[i * 2 + 1]))
    u.showPts ??= { value: 0 }
    u.showPts.value = this.w.points.value ? this.vals[6] : 0
  }

  // copy the input down to W wide and read it back without stalling the GPU
  send() {
    const w = W, h = Math.round((W * res.h) / res.w)
    if (this.small.height !== h) this.small.setSize(w, h)
    renderOutput(this.tex('src'), this.small, [0, 0, 0, 0])
    this.busy = true
    const px = new Uint8Array(w * h * 4)
    renderer
      .readRenderTargetPixelsAsync(this.small, 0, 0, w, h, px)
      .then(() => this.worker?.postMessage({ px, w, h }, [px.buffer]))
      .catch((e) => (console.error('Body Tracking:', e), (this.busy = false)))
  }

  result(d: { error?: string; points: number[][] | null; mask: Uint8Array; w: number; h: number }) {
    this.busy = false
    if (d.error) {
      this.busy = true // don't keep feeding a model that failed to load
      this.boxcolor = '#f33'
      return console.error('Body Tracking:', d.error)
    }
    this.target[6] = d.points ? 1 : 0
    d.points?.forEach(([x, y], i) => ((this.target[i * 2] = x), (this.target[i * 2 + 1] = y))) // lost: hold the last place
    if (this.maskTex.image.width !== d.w || this.maskTex.image.height !== d.h) {
      this.maskTex.dispose()
      this.maskTex = new THREE.DataTexture(d.mask, d.w, d.h)
      this.maskTex.magFilter = this.maskTex.minFilter = THREE.LinearFilter
      this.u.mask.value = this.maskTex
    } else this.maskTex.image.data = d.mask
    this.maskTex.needsUpdate = true
  }

  onExecute() {
    super.onExecute()
    this.setOutputData(1, this.maskTex)
  }

  onRemoved() {
    super.onRemoved()
    this.worker?.terminate()
    this.worker = null
    this.small.dispose()
    this.maskTex.dispose()
  }
}
register(BodyTracking)
