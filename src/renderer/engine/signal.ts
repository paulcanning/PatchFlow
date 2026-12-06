// Pure signal maths (no DOM), unit-tested in test/signal.test.ts

/** One-pole smoothing with separate attack (rising) and release (falling) times in seconds. */
export function smooth(prev: number, target: number, attack: number, release: number, dt: number) {
  const k = target > prev ? attack : release
  return k <= 0 ? target : prev + (target - prev) * (1 - Math.exp(-dt / k))
}

/** Average byte-spectrum energy (0..1) in bass / mid / high bands. */
export function bands(freq: Uint8Array, sampleRate: number) {
  const hz = sampleRate / 2 / freq.length
  const avg = (lo: number, hi: number) => {
    const a = Math.max(1, Math.floor(lo / hz)), b = Math.min(freq.length, Math.ceil(hi / hz))
    let s = 0
    for (let i = a; i < b; i++) s += freq[i]
    return b > a ? s / (b - a) / 255 : 0
  }
  return { bass: avg(20, 250), mid: avg(250, 2000), high: avg(2000, 12000) }
}

/** RMS of a byte time-domain buffer (128 = silence), 0..1 */
export function rms(wave: Uint8Array) {
  let s = 0
  for (let i = 0; i < wave.length; i++) s += ((wave[i] - 128) / 128) ** 2
  return Math.sqrt(s / wave.length)
}

/** Linear power in a frequency range from byte spectrum data (bytes are dB-mapped between minDb and maxDb). */
export function bandPower(freq: Uint8Array, sampleRate: number, lo: number, hi: number, minDb = -100, maxDb = -30) {
  const hz = sampleRate / 2 / freq.length
  let p = 0
  for (let i = Math.max(1, Math.round(lo / hz)); i <= Math.min(freq.length - 1, Math.round(hi / hz)); i++) p += 10 ** ((minDb + (freq[i] / 255) * (maxDb - minDb)) / 10)
  return p
}

/** beat sens 0..1 → how far above its running average the kick's power must jump (0: ×3.6 big hits only … 1: ×1.2) */
export const beatThreshold = (sens: number) => 1.2 * 3 ** (1 - Math.min(1, Math.max(0, sens)))

/**
 * Onset detector on linear power (dB values barely move on a real kick): fires when power jumps `threshold`×
 * above its ~1 s running average; returns a 1→0 envelope.
 */
export class BeatDetector {
  avg = 0
  last = -Infinity
  prevT: number | null = null
  update(power: number, t: number, threshold = 2) {
    const dt = this.prevT === null ? 1 / 60 : Math.max(0, t - this.prevT)
    this.prevT = t
    if (power > this.avg * threshold && power > 1e-7 && t - this.last > 0.2) this.last = t // 1e-7 ≈ -70 dB: not silence
    this.avg += (power - this.avg) * (1 - Math.exp(-dt / 1))
    return Math.exp(-(t - this.last) * 8)
  }
}

/** Auto level: stretches a signal to its recent min..max (≈`window` seconds), so it swings 0..1 at any input volume. */
export class AutoLevel {
  lo = Infinity
  hi = -Infinity
  update(x: number, dt: number, window = 3) {
    const k = 1 - Math.exp(-dt / window)
    this.hi = x > this.hi ? x : this.hi + (x - this.hi) * k // jumps up, sinks slowly
    this.lo = x < this.lo ? x : this.lo + (x - this.lo) * k // jumps down, rises slowly
    const range = this.hi - this.lo
    return range < 0.02 ? 0 : (x - this.lo) / range // flat / silent input: 0, not amplified noise
  }
}

// ---- timing (LFO, BPM clock, tap tempo)
const hash1 = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}
export const LFO_SHAPES = ['sine', 'triangle', 'saw', 'ramp down', 'square', 'random', 'smooth random']
/** An LFO's value (0..1) at `phase` cycles (unbounded: 2.25 = a quarter into the third cycle). */
export function lfo(shape: string, phase: number) {
  const f = phase - Math.floor(phase), i = Math.floor(phase)
  switch (shape) {
    case 'sine': return 0.5 - 0.5 * Math.cos(f * 2 * Math.PI)
    case 'triangle': return 1 - Math.abs(2 * f - 1)
    case 'saw': return f
    case 'ramp down': return 1 - f
    case 'square': return f < 0.5 ? 1 : 0
    case 'random': return hash1(i) // a new value each cycle (sample & hold)
    case 'smooth random': {
      const s = f * f * (3 - 2 * f)
      return hash1(i) * (1 - s) + hash1(i + 1) * s
    }
    default: return 0
  }
}

/** Tap tempo: BPM from the median gap between recent taps; a pause over 2 s starts a fresh count. */
export class TapTempo {
  taps: number[] = []
  tap(t: number): number | null {
    if (this.taps.length && t - this.taps[this.taps.length - 1] > 2) this.taps = []
    this.taps = [...this.taps, t].slice(-8)
    if (this.taps.length < 2) return null
    const gaps = this.taps.slice(1).map((x, i) => x - this.taps[i]).sort((a, b) => a - b)
    return 60 / gaps[Math.floor(gaps.length / 2)]
  }
}

/** Rising edge of a signal through 0.5 (a beat envelope crossing up = one hit). */
export class Edge {
  prev = 0
  update(v: number) {
    const hit = v > 0.5 && this.prev <= 0.5
    this.prev = v
    return hit
  }
}

// ---- timbre / onset / pitch (Audio In brightness, onset, pitch)
/** dB → linear power. */
export const dbToPower = (db: number) => 10 ** (db / 10)

/**
 * Spectral centroid ("brightness"): the power-weighted average frequency, on a log scale from 100 Hz (0) to 10 kHz (1).
 * `power` is linear power per bin, bin i centred at i × hzPerBin. Silence returns 0.
 */
export function brightness(power: ArrayLike<number>, hzPerBin: number) {
  let s = 0, w = 0
  for (let i = 1; i < power.length; i++) (s += power[i] * i * hzPerBin), (w += power[i])
  if (w <= 0) return 0
  return Math.min(1, Math.max(0, Math.log2(s / w / 100) / Math.log2(100)))
}

/** Spectral flux: how much the spectrum grew since the last frame (new sound at any pitch), 0..1 for byte spectra. */
export function spectralFlux(cur: ArrayLike<number>, prev: ArrayLike<number>) {
  let s = 0
  for (let i = 0; i < cur.length; i++) s += Math.max(0, cur[i] - prev[i])
  return s / cur.length / 255
}

/**
 * Chroma: energy per pitch class (C = 0 … B = 11) from a dB spectrum (AnalyserNode.getFloatFrequencyData),
 * counting 55 Hz – 5 kHz. Each bin goes to its nearest semitone.
 */
export function chroma(db: ArrayLike<number>, sampleRate: number, out = new Float32Array(12)) {
  out.fill(0)
  const hz = sampleRate / 2 / db.length
  for (let i = Math.max(1, Math.floor(55 / hz)); i < Math.min(db.length, Math.ceil(5000 / hz)); i++) {
    const midi = 69 + 12 * Math.log2((i * hz) / 440)
    out[((Math.round(midi) % 12) + 12) % 12] += dbToPower(db[i])
  }
  return out
}
