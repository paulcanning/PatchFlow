import type * as THREE from 'three'
import { clock } from '../engine/gl'
import { describe, midi } from '../engine/midi'
import { AVNode, register } from '../engine/node'
import { AutoLevel, BeatDetector, Edge, LFO_SHAPES, TapTempo, bandPower, beatThreshold, lfo, smooth } from '../engine/signal'
import { sampleRate } from './audio'

const num = (n: AVNode, name: string) => n.addOutput(name, 'number')

// ---- LFO: free-running (rate in Hz), or locked to a BPM Clock's `beats` (rate = cycles per beat)
class LFO extends AVNode {
  static def = { type: 'control/LFO', raw: true, params: { rate: [0.5, 0, 8], phase: [0, 0, 1] }, combos: { shape: LFO_SHAPES } } as any
  t = 0
  constructor() {
    super()
    this.addInput('beats', 'number')
    this.addWidget('info', 'help', null).label = 'free: rate = cycles/s · beats wired: rate = cycles per beat (0.25 = one per bar)'
    num(this, 'out')
  }
  onExecute() {
    const beats = this.input<number>('beats'), rate = this.param('rate')
    this.t += clock.dt * rate
    this.setOutputData(0, lfo(this.w.shape.value, (beats !== undefined ? beats * rate : this.t) + this.param('phase')))
  }
}
register(LFO)

// ---- BPM Clock: tap tempo or follow a beat input; beat / bar timing for LFOs, Triggers, anything
class BpmClock extends AVNode {
  static def = { type: 'control/BPM Clock', raw: true, params: { bpm: [120, 40, 240] }, combos: { follow: ['tap / manual', 'follow sync input'] } } as any
  beats = 0
  edge = new Edge()
  taps = new TapTempo()
  syncs: number[] = []
  constructor() {
    super()
    this.addInput('sync', 'number') // e.g. Audio In beat
    this.w.tap = this.addWidget('button', 'tap', null, () => this.tap())
    for (const o of ['beat', 'beats', 'phase', 'bar', 'step']) num(this, o)
  }
  tap() {
    const bpm = this.taps.tap(performance.now() / 1000)
    if (bpm) this.w.bpm.value = Math.min(240, Math.max(40, Math.round(bpm * 10) / 10))
    this.beats = Math.round(this.beats) // a beat lands on the tap
  }
  onExecute() {
    this.beats += (clock.dt * this.param('bpm')) / 60
    if (this.w.follow.value !== 'tap / manual' && this.edge.update(this.input<number>('sync') ?? 0)) {
      // tempo from the median gap between recent sync hits, then snap the phase to the nearest beat
      this.syncs = [...this.syncs, clock.t].filter((t) => clock.t - t < 8).slice(-9)
      const gaps = this.syncs.slice(1).map((t, i) => t - this.syncs[i]).filter((g) => g > 0.25 && g < 1.5).sort((a, b) => a - b)
      if (gaps.length >= 3) this.w.bpm.value = Math.round((60 / gaps[Math.floor(gaps.length / 2)]) * 10) / 10
      this.beats = Math.round(this.beats)
    }
    const phase = this.beats - Math.floor(this.beats)
    this.w.tap.label = `tap  (${this.param('bpm').toFixed(1)} BPM · ${Math.floor(this.beats % 4) + 1}/4)`
    ;[Math.exp(-phase * 6), this.beats, phase, (this.beats % 4) / 4, Math.floor(this.beats % 4) / 3].forEach((v, i) => this.setOutputData(i, v))
  }
}
register(BpmClock)

// ---- Trigger: on every Nth rising edge (e.g. a beat): a new random value, the next step, ping-pong, or a toggle
class Trigger extends AVNode {
  static def = { type: 'control/Trigger', raw: true, params: { trigger: [0, 0, 1], every: [1, 1, 16, 1], steps: [4, 2, 16, 1] }, combos: { mode: ['random', 'step', 'ping-pong', 'toggle'] } } as any
  edge = new Edge()
  count = 0
  k = 0
  value = 0
  fired = -Infinity
  constructor() {
    super()
    num(this, 'out')
    num(this, 'pulse')
  }
  onExecute() {
    if (this.edge.update(this.param('trigger')) && ++this.count % Math.max(1, this.param('every')) === 0) {
      this.k++
      const steps = Math.max(2, this.param('steps')), mode = this.w.mode.value
      if (mode === 'random') this.value = Math.random()
      else if (mode === 'step') this.value = (this.k % steps) / (steps - 1)
      else if (mode === 'ping-pong') {
        const i = this.k % (2 * (steps - 1))
        this.value = (i < steps ? i : 2 * (steps - 1) - i) / (steps - 1)
      } else this.value = this.k % 2
      this.fired = clock.t
    }
    this.setOutputData(0, this.value)
    this.setOutputData(1, Math.exp(-(clock.t - this.fired) * 8))
  }
}
register(Trigger)

// ---- Sequencer: a row of step values (painted in a bar editor), played in time with a BPM Clock, freely, or one
//      step per trigger
const MAX_STEPS = 16
class Sequencer extends AVNode {
  static def = {
    type: 'control/Sequencer',
    raw: true,
    params: { steps: [8, 1, MAX_STEPS, 1], rate: [1, 0, 8], trigger: [0, 0, 1] },
    combos: { advance: ['clock', 'trigger'], direction: ['forward', 'backward', 'ping-pong', 'random'] }
  } as any
  t = 0
  k = -1 // steps taken so far
  edge = new Edge()
  cur = 0
  fired = -Infinity
  paint: { i: number; v: number } | null = null // last painted point during a drag
  constructor() {
    super()
    this.properties.values = [1, 0, 0.5, 0, 0.75, 0, 0.25, 0, 1, 0.25, 0.5, 0.25, 0.75, 0.5, 0.25, 0]
    this.addInput('beats', 'number')
    const H = 72, M = 2
    this.addCustomWidget({
      name: 'pattern',
      type: 'pattern',
      value: null,
      computeSize: (w: number) => [w, H],
      draw: (ctx: CanvasRenderingContext2D, _n: any, width: number, y: number) => {
        const n = this.n(), w = (width - M * 2) / n, v: number[] = this.properties.values
        ctx.fillStyle = '#1b1b1b'
        ctx.fillRect(M, y, width - M * 2, H)
        for (let i = 0; i < n; i++) {
          const bh = Math.max(2, v[i] * (H - 4))
          ctx.fillStyle = i === this.cur ? '#fc3' : i % 4 === 0 ? '#6a9ad8' : '#4a6a98' // the playing step, then beats of 4
          ctx.fillRect(M + i * w + 1, y + H - 2 - bh, Math.max(1, w - 2), bh)
        }
        ctx.strokeStyle = '#555'
        ctx.strokeRect(M, y, width - M * 2, H)
      },
      // drag across the bars to paint values; the bottom edge snaps to 0. Bars between two pointer events get
      // in-between values, so a fast drag paints a continuous line.
      mouse: (e: { type: string }, [x, y]: number[], _n: any, width: number) => {
        const down = e.type.endsWith('down')
        if (!(down || e.type.endsWith('move'))) return (this.paint = null), true
        const n = this.n(), i = Math.min(n - 1, Math.max(0, Math.floor(((x - M) / (width - M * 2)) * n)))
        const v = Math.min(1, Math.max(0, 1 - (y - 2) / (H - 4)))
        const from = down || !this.paint ? { i, v } : this.paint, lo = Math.min(from.i, i), hi = Math.max(from.i, i)
        const at = (j: number) => (hi === lo ? v : from.v + ((v - from.v) * (j - from.i)) / (i - from.i))
        const q = (x: number) => (x < 0.05 ? 0 : Math.round(x * 100) / 100)
        this.properties.values = this.properties.values.map((o: number, j: number) => (j >= lo && j <= hi ? q(at(j)) : o))
        this.paint = { i, v }
        return true
      }
    })
    this.addWidget('info', 'help', null).label = 'clock: rate = steps per beat (beats wired) or per second · trigger: next step on each hit'
    const order = ['pattern', 'steps', 'advance', 'rate', 'trigger', 'direction', 'help']
    ;(this as any).widgets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
    num(this, 'out')
    num(this, 'pulse')
    num(this, 'step')
  }
  n = () => Math.max(1, Math.min(MAX_STEPS, Math.round(this.param('steps'))))
  onExecute() {
    const n = this.n()
    let k = this.k
    if (this.w.advance.value === 'trigger') {
      if (this.edge.update(this.param('trigger'))) k++
    } else {
      const beats = this.input<number>('beats'), rate = this.param('rate')
      this.t += clock.dt * rate
      k = Math.floor(beats !== undefined ? beats * rate : this.t)
    }
    if (k !== this.k) {
      this.k = k
      const dir = this.w.direction.value, m = ((k % n) + n) % n
      if (dir === 'forward') this.cur = m
      else if (dir === 'backward') this.cur = n - 1 - m
      else if (dir === 'ping-pong') {
        const p = n > 1 ? ((k % (2 * n - 2)) + 2 * n - 2) % (2 * n - 2) : 0
        this.cur = p < n ? p : 2 * n - 2 - p
      } else this.cur = Math.floor(Math.random() * n)
      this.fired = clock.t
    }
    this.cur = Math.min(this.cur, n - 1) // steps lowered while playing
    this.setOutputData(0, this.properties.values[this.cur] ?? 0)
    this.setOutputData(1, Math.exp(-(clock.t - this.fired) * 8))
    this.setOutputData(2, n > 1 ? this.cur / (n - 1) : 0)
  }
}
register(Sequencer)

// ---- Band: level + hits for any frequency range (snare 2–5 kHz, hats 8–14 kHz, sub 30–60 Hz…)
class Band extends AVNode {
  static def = { type: 'audio/Band', textures: ['spectrum'], raw: true, params: { low: [2000, 20, 16000, 10], high: [5000, 20, 16000, 10], gain: [1, 0, 4], 'hit sens': [0.5, 0, 1], smooth: [0.05, 0, 1] } } as any
  auto = new AutoLevel()
  beat = new BeatDetector()
  y = 0
  constructor() {
    super()
    this.w.auto = this.addWidget('toggle', 'auto', true)
    num(this, 'level')
    num(this, 'hit')
  }
  onExecute() {
    const d = (this.tex('spectrum') as THREE.DataTexture).image?.data as Uint8Array
    if (!d || d.length < 2048) return this.setOutputData(0, 0), this.setOutputData(1, 0) // not wired to an Audio In
    const freq = d.subarray(0, 512), sr = sampleRate(), hz = sr / 2 / 512
    const lo = Math.min(this.param('low'), this.param('high')), hi = Math.max(this.param('low'), this.param('high'))
    const a = Math.max(1, Math.floor(lo / hz)), b = Math.max(a + 1, Math.min(512, Math.ceil(hi / hz)))
    let s = 0
    for (let i = a; i < b; i++) s += freq[i]
    const raw = s / (b - a) / 255
    const x = Math.min(1, (this.w.auto.value ? this.auto.update(raw, clock.dt) : raw) * this.param('gain'))
    this.y = smooth(this.y, x, 0, this.param('smooth'), clock.dt)
    this.setOutputData(0, this.y)
    this.setOutputData(1, this.beat.update(bandPower(freq, sr, lo, hi), clock.t, beatThreshold(this.param('hit sens'))))
  }
}
register(Band)

// ---- MIDI In: learn any knob / fader / pad, output its value (0..1), gate and pitch
class MidiIn extends AVNode {
  static def = { type: 'control/MIDI In', raw: true } as any
  constructor() {
    super()
    this.properties.map = null
    this.w.learn = this.addWidget('button', 'learn', null, () => {
      this.w.learn.label = 'move a MIDI control…'
      midi.learning = (m) => (this.properties.map = { kind: m.kind, ch: m.ch, num: m.num })
    })
    this.addWidget('info', 'devices', null)
    for (const o of ['value', 'gate', 'pitch']) num(this, o)
  }
  onExecute() {
    const m = this.properties.map
    if (midi.learning === null || !this.w.learn.label?.startsWith('move')) this.w.learn.label = m ? `${describe(m)}  (learn again)` : 'learn (move a control)'
    this.widgets.find((w) => w.type === 'info').label = midi.inputs.length ? midi.inputs.join(', ') : 'no MIDI devices found'
    const v = m ? midi.last.get(`${m.kind}:${m.ch}:${m.num}`) ?? 0 : 0
    this.setOutputData(0, v)
    this.setOutputData(1, v > (m?.kind === 'cc' ? 0.5 : 0) ? 1 : 0)
    this.setOutputData(2, m ? m.num / 127 : 0)
  }
}
register(MidiIn)
