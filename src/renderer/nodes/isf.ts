import * as THREE from 'three'
import { black, clock, freeTarget, globals, makeTarget, pass, renderer, res } from '../engine/gl'
import { type Isf, type IsfInput, isfFragment, isfVertex, parseIsf, passSize } from '../engine/isf'
import { mediaUrl } from '../engine/media'
import { AVNode, type Range, register } from '../engine/node'
import { Edge } from '../engine/signal'

// ---- ISF shader: loads an ISF file (.fs), the shader format VDMX, Resolume, MadMapper and others share, so their
// free effects and generators run here. Its inputs become sliders, dropdowns and picture inputs (see engine/isf.ts).
const sizeOf = (t: THREE.Texture | null): [number, number] => {
  const im: any = t?.image
  return [im?.videoWidth || im?.width || res.w, im?.videoHeight || im?.height || res.h]
}

class IsfShader extends AVNode {
  static def = { type: 'sources/ISF shader' } as any
  idef: any = null
  isf: Isf | null = null
  mat: THREE.ShaderMaterial | null = null
  u: Record<string, THREE.IUniform> = {}
  out = makeTarget()
  bufs = new Map<string, THREE.WebGLRenderTarget[]>() // pass targets: [what it last drew, the one to draw next]
  imported = new Map<string, THREE.Texture>()
  audio = new Map<string, THREE.DataTexture>() // audio / audioFFT inputs: one row of Audio In's spectrum or wave
  edges = new Map<string, Edge>()
  dynamic: string[] = [] // the widget / input names the loaded file made
  frame = 0
  checked = false
  status: any

  get def() {
    return this.idef ?? (this.constructor as any).def
  }

  constructor() {
    super()
    this.title = 'ISF shader'
    this.properties.code = ''
    this.properties.path = ''
    this.properties.vs = ''
    this.addOutput('out', 'texture')
    this.w.load = this.addWidget('button', 'load ISF file', null, () => void window.av.pickFile('isf').then((p) => p && this.loadFile(p)))
    this.status = this.addWidget('info', 'status', null)
    this.status.label = 'load an ISF file (.fs): an effect or a generator'
  }

  onConfigure(info: any) {
    this.build() // makes the sliders the file declares, so saved values land on them
    super.onConfigure(info)
  }

  async loadFile(path: string) {
    try {
      const r = await fetch(mediaUrl(path))
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const code = await r.text()
      parseIsf(code) // not an ISF file: say so, keep what's loaded
      // some come with a vertex shader of the same name (.vs) that sets up values the .fs reads
      const vs = await fetch(mediaUrl(path.replace(/\.\w+$/, '.vs'))).then((r) => (r.ok ? r.text() : ''), () => '')
      this.properties.code = code
      this.properties.vs = vs
      this.properties.path = path
      this.title = path.split(/[\\/]/).pop().replace(/\.\w+$/, '')
      this.build()
    } catch (e) {
      console.error('ISF shader:', path, e)
      this.status.label = `⚠ ${(e as Error).message}`
      this.boxcolor = '#f33'
      this.graph?.changed()
    }
  }

  /** Read the code: sliders / dropdowns / picture inputs for its inputs (keeping ones that stay, and their wires), then the shader. */
  build() {
    this.mat?.dispose()
    this.mat = null
    this.checked = false
    this.boxcolor = null
    if (!this.properties.code) return
    let isf: Isf
    try {
      isf = parseIsf(this.properties.code)
    } catch (e) {
      this.status.label = `⚠ ${(e as Error).message}`
      this.boxcolor = '#f33'
      return
    }
    this.isf = isf
    const params: Record<string, Range> = {}, combos: Record<string, string[]> = {}, textures: string[] = []
    for (const i of isf.inputs) {
      if (i.type === 'float') params[i.name] = [i.def, i.min, i.max]
      else if (i.type === 'long') i.labels.length ? (combos[i.name] = i.labels) : (params[i.name] = [i.def, i.min, i.max, 1])
      else if (i.type === 'bool') params[i.name] = [i.def ? 1 : 0, 0, 1, 1]
      else if (i.type === 'event') params[i.name] = [0, 0, 1] // wire a trigger: each rise fires it for a frame
      else if (i.type === 'color') ['r', 'g', 'b', 'a'].forEach((c, k) => (params[`${i.name} ${c}`] = [Number(i.def[k] ?? 1), 0, 1]))
      else if (i.type === 'point2D')
        ['x', 'y'].forEach((c, k) => {
          const d = Number(i.def[k] ?? 0), lo = Array.isArray(i.min) ? Number(i.min[k]) : Math.min(0, d), hi = Array.isArray(i.max) ? Number(i.max[k]) : Math.max(1, d * 2)
          params[`${i.name} ${c}`] = [d, lo, hi]
        })
      else if (i.type === 'image') textures.push(i.name)
    }
    // drop what the last file had and this one hasn't (wires too); keep the rest, with this file's range
    const want = new Set([...Object.keys(params), ...Object.keys(combos), ...textures])
    for (const k of this.dynamic.filter((k) => !want.has(k))) {
      for (const l of [...(this.graph?.links.values() ?? [])]) if (l.to === this.id && l.in === k) this.graph.disconnect(l.id)
      this.inputs = this.inputs.filter((i) => i.name !== k)
      this.widgets = this.widgets.filter((w) => w !== this.w[k])
      delete this.w[k]
    }
    for (const [k, r] of Object.entries(params)) {
      const w = this.w[k]
      if (!w || w.type !== 'slider') this.addParam(k, r)
      else Object.assign(w.options, { min: r[1], max: r[2], step: r[3], default: r[0] }), (w.value = Math.min(r[2], Math.max(r[1], w.value)))
    }
    for (const [k, values] of Object.entries(combos)) {
      if (this.w[k]?.type === 'combo') (this.w[k].options.values = values), values.includes(this.w[k].value) || (this.w[k].value = values[0])
      else this.w[k] = this.addWidget('combo', k, values[Math.max(0, isf.inputs.find((i) => i.name === k).values.indexOf(isf.inputs.find((i) => i.name === k).def))] ?? values[0], () => {}, { values })
    }
    for (const t of textures) if (!this.inputs.some((i) => i.name === t)) this.addInput(t, 'texture')
    this.dynamic = [...want]
    const order = ['load ISF file', ...isf.inputs.flatMap((i) => [i.name, ...['r', 'g', 'b', 'a', 'x', 'y'].map((c) => `${i.name} ${c}`)]), 'status']
    this.widgets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
    this.idef = { type: IsfShader.def.type, textures, params, combos }

    // the shader
    this.u = { TIME: { value: 0 }, TIMEDELTA: { value: 0 }, FRAMEINDEX: { value: 0 }, PASSINDEX: { value: 0 }, DATE: { value: new THREE.Vector4() }, RENDERSIZE: { value: new THREE.Vector2() } }
    for (const i of isf.inputs) this.u[i.name] = { value: i.type === 'color' ? new THREE.Vector4() : i.type === 'point2D' ? new THREE.Vector2() : i.type === 'image' ? black : 0 }
    for (const n of [...isf.inputs.filter((i) => ['image', 'audio', 'audioFFT'].includes(i.type)).map((i) => i.name), ...isf.passes.map((p) => p.target).filter(Boolean), ...Object.keys(isf.imported)]) {
      this.u[n] ??= { value: black }
      this.u[`_${n}_imgSize`] = { value: new THREE.Vector2(res.w, res.h) }
      this.u[`_${n}_imgRect`] = { value: new THREE.Vector4(0, 0, 1, 1) } // ISF v1: where the image sits in its texture
    }
    this.mat = new THREE.ShaderMaterial({ vertexShader: isfVertex(isf, this.properties.vs || undefined), fragmentShader: isfFragment(isf), uniforms: this.u, depthTest: false })
    // pass targets (two each: one to read while the other is drawn), images the file brings, audio rows
    this.bufs.forEach((b) => b.forEach((t) => t.dispose()))
    this.bufs.clear()
    for (const p of isf.passes)
      if (p.target && !this.bufs.has(p.target)) {
        const type = p.float ? THREE.HalfFloatType : THREE.UnsignedByteType
        this.bufs.set(p.target, [0, 1].map(() => new THREE.WebGLRenderTarget(res.w, res.h, { type, depthBuffer: false })))
      }
    this.imported.forEach((t) => t.dispose())
    this.imported.clear()
    const dir = String(this.properties.path).replace(/[\\/][^\\/]*$/, '')
    for (const [k, p] of Object.entries(isf.imported)) this.imported.set(k, new THREE.TextureLoader().load(mediaUrl(`${dir}/${p}`), undefined, undefined, () => (this.status.label = `⚠ can't load ${p} (it should be next to the .fs file)`)))
    for (const i of isf.inputs) if ((i.type === 'audio' || i.type === 'audioFFT') && !this.audio.has(i.name)) this.audio.set(i.name, new THREE.DataTexture(new Uint8Array(512 * 4), 512, 1))
    this.status.label = [isf.description, isf.credit && `by ${isf.credit}`].filter(Boolean).join(' — ') || 'compiling…'
    this.graph?.changed()
  }

  /** The uniform value an input gets this frame. */
  value(i: IsfInput) {
    const p = (k: string) => this.param(k)
    if (i.type === 'float') return p(i.name)
    if (i.type === 'long') return this.def.combos[i.name] ? i.values[this.def.combos[i.name].indexOf(this.w[i.name].value)] ?? i.values[0] : Math.round(p(i.name))
    if (i.type === 'bool') return p(i.name) >= 0.5
    if (i.type === 'event') {
      if (!this.edges.has(i.name)) this.edges.set(i.name, new Edge())
      return this.edges.get(i.name).update(p(i.name))
    }
    if (i.type === 'color') return (this.u[i.name].value as THREE.Vector4).set(p(`${i.name} r`), p(`${i.name} g`), p(`${i.name} b`), p(`${i.name} a`))
    if (i.type === 'point2D') return (this.u[i.name].value as THREE.Vector2).set(p(`${i.name} x`), p(`${i.name} y`))
    return undefined
  }

  onExecute() {
    const isf = this.isf, u = this.u
    if (!this.mat || !isf || (this.checked && this.boxcolor)) return this.setOutputData(0, black) // nothing loaded, or it failed to compile
    const W = res.w, H = res.h, vars: Record<string, number> = { WIDTH: W, HEIGHT: H }
    u.TIME.value = globals.uTime.value
    u.TIMEDELTA.value = clock.dt
    u.FRAMEINDEX.value = this.frame++
    const d = new Date()
    u.DATE.value.set(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000)
    const spec = (globals.uSpectrum.value as THREE.DataTexture).image?.data as Uint8Array | undefined
    for (const i of isf.inputs) {
      if (i.type === 'image') {
        const t = this.tex(i.name)
        u[i.name].value = t
        u[`_${i.name}_imgSize`].value.set(...sizeOf(t))
      } else if (i.type === 'audio' || i.type === 'audioFFT') {
        // Audio In's spectrum (row 0) or waveform (row 1), as the one-row image ISF expects
        const t = this.audio.get(i.name), row = i.type === 'audioFFT' ? 0 : 1, px = t.image.data as Uint8Array
        if (spec?.length >= 1024) for (let x = 0; x < 512; x++) px[x * 4] = px[x * 4 + 1] = px[x * 4 + 2] = spec[row * 512 + x], (px[x * 4 + 3] = 255)
        t.needsUpdate = true
        u[i.name].value = t
        u[`_${i.name}_imgSize`].value.set(512, 1)
      } else {
        const v = this.value(i)
        if (v !== undefined) u[i.name].value = v
        if (typeof v === 'number') vars[i.name] = v
      }
    }
    for (const [k, t] of this.imported) (u[k].value = t), u[`_${k}_imgSize`].value.set(...sizeOf(t))
    let last: THREE.Texture = this.out.texture
    isf.passes.forEach((p, k) => {
      let target = this.out
      if (p.target) {
        const b = this.bufs.get(p.target), w = passSize(p.width, vars, W), h = passSize(p.height, vars, H)
        if (b[0].width !== w || b[0].height !== h) b.forEach((t) => t.setSize(w, h))
        target = b[1]
      }
      for (const [n, b] of this.bufs) (u[n].value = b[0].texture), u[`_${n}_imgSize`].value.set(b[0].width, b[0].height)
      u.PASSINDEX.value = k
      u.RENDERSIZE.value.set(target.width, target.height)
      pass(this.mat, target)
      if (p.target) this.bufs.get(p.target).reverse() // what it just drew is what later passes (and next frame) read
      last = p.target ? this.bufs.get(p.target)[0].texture : this.out.texture
    })
    if (!this.checked) {
      // three reports compile errors on the program it built for this material
      this.checked = true
      const diag = (renderer.properties.get(this.mat) as any).currentProgram?.diagnostics
      const log: string = diag && !diag.runnable ? diag.fragmentShader.log || diag.programLog : ''
      if (log) (this.status.label = `⚠ ${log.trim().split('\n').slice(0, 3).join('\n')}`), (this.boxcolor = '#f33')
      else if (this.status.label === 'compiling…') this.status.label = '✓ compiled'
    }
    this.setOutputData(0, this.boxcolor ? black : last)
  }

  onRemoved() {
    freeTarget(this.out)
    this.mat?.dispose()
    this.bufs.forEach((b) => b.forEach((t) => t.dispose()))
    this.imported.forEach((t) => t.dispose())
    this.audio.forEach((t) => t.dispose())
  }
}
register(IsfShader)
