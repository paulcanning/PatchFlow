import * as THREE from 'three'
import { GraphNode, registry } from './graph'
import { COMMON, VERT, black, freeTarget, globals, makeTarget, pass, silence } from './gl'

export type Range = [def: number, min: number, max: number, step?: number] // step: snap (1 = whole numbers)
export interface NodeDef {
  type: string // menu path, e.g. 'effects/Glow'
  textures?: string[] // texture inputs
  params?: Record<string, Range> // slider + number input each; value = slider + input
  combos?: Record<string, string[]> // dropdowns
  raw?: boolean // signal nodes (Map, Math): inputs add as plain numbers, no scaling or clamping
}
export interface ShaderDef extends NodeDef {
  frag: string | { frag: string; mips?: boolean }[] // multi-pass: earlier passes are uPass0, uPass1...
  feedback?: boolean // previous output frame available as uPrev
  uniforms?: string // extra GLSL uniform declarations set from update()
}

const noop = () => {}
const snap = (x: number, step: number, min: number, max: number) => Math.min(max, Math.max(min, min + Math.round((x - min) / step) * step))
/** Colour sliders (hue / sat / bright) switch to red / green / blue with this combo. */
export const COLOUR_MODE = { colour: ['hsb', 'rgb'] }
const RGB_NAMES = { hue: 'red', sat: 'green', bright: 'blue', hueA: 'redA', satA: 'greenA', brightA: 'blueA', hueB: 'redB', satB: 'greenB', brightB: 'blueB', 'bg hue': 'bg red', 'bg sat': 'bg green', 'bg bright': 'bg blue' }

/** Base for every AV node: builds inputs/widgets from a NodeDef and reads params. */
export class AVNode extends GraphNode {
  static def: NodeDef
  w: Record<string, any> = {}

  constructor() {
    super()
    const d = this.def
    this.title = d.type.split('/').pop()
    for (const t of d.textures ?? []) this.addInput(t, 'texture')
    for (const [k, r] of Object.entries(d.params ?? {})) this.addParam(k, r)
    for (const [k, values] of Object.entries(d.combos ?? {})) this.w[k] = this.addWidget('combo', k, values[0], noop, { values })
  }

  /** A slider + a number input of the same name (value = slider + wired signal, see param()). */
  addParam(k: string, [v, min, max, step]: Range) {
    this.addInput(k, 'number')
    const w = (this.w[k] = this.addWidget('slider', k, v, step ? (x: number) => (w.value = snap(x, step, min, max)) : noop, {
      min, max, step, default: v, marker_color: '#fc3', precision: step >= 1 ? 0 : undefined
    }))
    return w
  }

  restoreValues(info: any, skip: Set<string>) {
    for (const w of this.widgets as any[]) {
      if (!['slider', 'combo', 'toggle', 'text', 'number'].includes(w.type) || skip.has(w.name)) continue
      const v = info.wv?.[w.name]
      if (v !== undefined && v !== w.value) (w.value = v), w.callback?.(v)
      w.midi = info.midi?.[w.name] ?? null
    }
    for (const w of this.widgets as any[]) w.remote = !!info.remote?.includes(w.name) // undo brings phone-remote marks back too
  }

  /** Widget order a class used before values were saved by name; lets scenes from then load correctly. */
  static legacyOrder?: string[]

  // Save widget values by name, so widgets can be reordered without scrambling saved scenes.
  onSerialize(o: any) {
    const maps = Object.fromEntries(this.widgets.filter((w: any) => w.midi).map((w: any) => [w.name, w.midi]))
    if (Object.keys(maps).length) o.midi = maps // slider ↔ controller mappings (MIDI learn)
    const remote = this.widgets.filter((w: any) => w.remote).map((w) => w.name)
    if (remote.length) o.remote = remote // controls shown on the phone remote
    o.wv = Object.fromEntries(((this as any).widgets ?? []).filter((w) => ['slider', 'combo', 'toggle', 'text', 'number'].includes(w.type)).map((w) => [w.name, w.value]))
  }

  onConfigure(info: any) {
    const C = this.constructor as typeof AVNode
    let byName = info.wv
    if (!byName && C.legacyOrder && info.widgets_values) {
      // values saved by position (old scenes) in a since-changed widget order: start from defaults, map by the old order
      byName = Object.fromEntries(((new (C as any)() as any).widgets ?? []).map((w) => [w.name, w.value]))
      C.legacyOrder.forEach((n, i) => info.widgets_values[i] != null && (byName[n] = info.widgets_values[i]))
    }
    if (byName) for (const w of (this as any).widgets ?? []) if (['slider', 'combo', 'toggle', 'text', 'number'].includes(w.type) && byName[w.name] !== undefined) w.value = byName[w.name]
    for (const [name, m] of Object.entries(info.midi ?? {})) {
      const w: any = this.widgets.find((w) => w.name === name)
      if (w) w.midi = m
    }
    for (const w of this.widgets as any[]) if (info.remote?.includes(w.name)) w.remote = true
    // whole-number sliders: snap values saved before they snapped
    for (const [k, [, min, max, step]] of Object.entries(this.def.params ?? {})) if (step && this.w[k]) this.w[k].value = snap(this.w[k].value, step, min, max)
    // a dropdown option that no longer exists (e.g. 3D material 'textured') falls back to the first option
    for (const [k, values] of Object.entries(this.def.combos ?? {})) if (this.w[k] && !values.includes(this.w[k].value)) this.w[k].value = values[0]
  }

  get def(): NodeDef {
    return (this.constructor as typeof AVNode).def
  }

  input<T = any>(name: string): T | undefined {
    return this.getInputDataByName(name) ?? undefined
  }

  param(k: string) {
    const [, min, max, step] = this.def.params[k]
    const w = this.w[k], inp = this.input<number>(k)
    // a 0..1 signal sweeps the slider's whole range from where the slider sits, and never leaves the range
    let v = w.value + (inp ?? 0) * (this.def.raw ? 1 : max - min)
    const live = inp !== undefined
    if (!this.def.raw) v = Math.min(max, Math.max(min, v))
    if (step) v = snap(v, step, min, max) // wired values snap too
    // when a signal moves this param, show the value actually used: a marker on the slider + "slider → live" text
    w.marker = live ? v : null
    const name = (this.w.colour ?? this.w['bg colour'])?.value === 'rgb' ? RGB_NAMES[k] ?? k : k
    const dp = step >= 1 ? 0 : 2
    w.label = live ? `${name} ${w.value.toFixed(dp)} → ${v.toFixed(dp)}` : name !== k ? `${name}  ${Number(w.value).toFixed(dp || 3)}` : undefined
    const slot = this.inputs?.find((i) => i.name === k)
    if (slot) slot.label = name !== k ? name : undefined
    return v
  }

  combo(k: string) {
    return this.def.combos[k].indexOf(this.w[k].value)
  }

  tex(k: string): THREE.Texture {
    return this.input(k) ?? (k === 'spectrum' ? silence : black) // unwired = nothing, never a hidden source
  }
}

/** A node that renders one or more full-screen fragment passes into its own render target. */
export class ShaderNode extends AVNode {
  static def: ShaderDef
  u: Record<string, THREE.IUniform>
  passes: { mat: THREE.ShaderMaterial; target: THREE.WebGLRenderTarget | null }[]
  out: THREE.WebGLRenderTarget[]

  constructor() {
    super()
    this.addOutput('out', 'texture')
  }

  get sdef() {
    return this.def as ShaderDef
  }

  /** Hook for subclasses: set extra uniforms / outputs before rendering. */
  update(_u: Record<string, THREE.IUniform>) {}

  build() {
    const d = this.sdef
    const passes = typeof d.frag === 'string' ? [{ frag: d.frag }] : d.frag
    const tex = d.textures ?? [], params = Object.keys(d.params ?? {}), combos = Object.keys(d.combos ?? {})
    this.u = { ...globals, uPrev: { value: black } }
    for (const t of tex) this.u[t] = { value: black }
    for (const k of [...params, ...combos]) this.u[k] = { value: 0 }
    passes.forEach((_, i) => (this.u['uPass' + i] = { value: black }))
    const decl =
      tex.map((t) => `uniform sampler2D ${t};`).join('\n') +
      [...params, ...combos].map((k) => `uniform float ${k};`).join('\n') +
      passes.map((_, i) => `uniform sampler2D uPass${i};`).join('\n') +
      '\nuniform sampler2D uPrev;\n' +
      (d.uniforms ?? '')
    this.passes = passes.map((p, i) => ({
      mat: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: COMMON + decl + '\n' + p.frag, uniforms: this.u, depthTest: false, depthWrite: false }),
      target: i < passes.length - 1 ? makeTarget({ mips: p.mips, float: true }) : null
    }))
    this.out = d.feedback ? [makeTarget({ float: true }), makeTarget({ float: true })] : [makeTarget()]
  }

  onExecute() {
    if (!this.passes) this.build()
    const d = this.sdef
    for (const t of d.textures ?? []) this.u[t].value = this.tex(t)
    for (const k in d.params) this.u[k].value = this.param(k)
    for (const k in d.combos) this.u[k].value = this.combo(k)
    this.update(this.u)
    if (d.feedback) this.u.uPrev.value = this.out[1].texture
    this.passes.forEach((p, i) => {
      pass(p.mat, p.target ?? this.out[0])
      if (p.target) this.u['uPass' + i].value = p.target.texture
    })
    this.setOutputData(0, this.out[0].texture)
    if (d.feedback) this.out.reverse()
  }

  onRemoved() {
    this.out?.forEach(freeTarget)
    this.passes?.forEach((p) => (p.mat.dispose(), p.target && freeTarget(p.target)))
  }
}

export function register(cls: typeof AVNode) {
  ;(cls as any).type = cls.def.type
  registry.set(cls.def.type, cls)
}

/** Class for a shader node; extend it when the node needs extra behaviour, then register(). */
export function shaderNode(def: ShaderDef) {
  return class extends ShaderNode {
    static def = def
  }
}

export const defineShaderNode = (def: ShaderDef) => register(shaderNode(def))
