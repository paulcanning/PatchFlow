import { describe, expect, it } from 'vitest'
import { AutoLevel, BeatDetector, bandPower, bands, beatThreshold, rms, smooth } from '../src/renderer/engine/signal'

describe('smooth', () => {
  it('jumps with zero attack, eases with release', () => {
    expect(smooth(0, 1, 0, 1, 0.016)).toBe(1)
    const y = smooth(1, 0, 0, 1, 0.016)
    expect(y).toBeGreaterThan(0.9)
    expect(y).toBeLessThan(1)
  })
})

describe('bands', () => {
  it('puts low bins in bass', () => {
    const f = new Uint8Array(512)
    f.fill(255, 1, 5) // ~43–215 Hz at 44.1k
    const b = bands(f, 44100)
    expect(b.bass).toBeGreaterThan(0.3)
    expect(b.mid).toBe(0)
    expect(b.high).toBe(0)
  })
  it('rms of silence is 0', () => expect(rms(new Uint8Array(64).fill(128))).toBe(0))
})

describe('BeatDetector', () => {
  // power-like signal: a kick 3x the floor every 0.5 s, with ±20% noise (what real music looks like in linear power)
  const run = (sens: number, kickGain = 3) => {
    const d = new BeatDetector()
    let beats = 0, seed = 7
    const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.4
    for (let i = 0; i < 600; i++) {
      const t = i / 60, kick = i % 30 < 3 ? kickGain : 1
      if (d.update(1e-4 * kick * (1 + noise()), t, beatThreshold(sens)) > 0.99 && t >= 1) beats++
    }
    return beats
  }
  it('finds the kicks (18 after a 1 s warm-up) at default sensitivity', () => expect(run(0.5)).toBe(18))
  it('ignores ±20% noise at default sensitivity', () => expect(run(0.5, 1)).toBe(0))
  it('low sensitivity skips soft kicks', () => expect(run(0, 2)).toBe(0))
  it('bandPower turns dB bytes into linear power', () => {
    const f = new Uint8Array(512)
    f[2] = 255 // -30 dB at ~94 Hz (48 kHz)
    expect(bandPower(f, 48000, 45, 150)).toBeCloseTo(1e-3 + 2 * 1e-10, 6)
  })
})

describe('AutoLevel', () => {
  it('stretches a quiet pulsing signal to ~0..1', () => {
    const a = new AutoLevel()
    let lo = 1, hi = 0
    for (let i = 0; i < 600; i++) {
      const y = a.update(i % 30 < 5 ? 0.35 : 0.3, 1 / 60) // small pulses on a quiet floor
      if (i > 300) (lo = Math.min(lo, y)), (hi = Math.max(hi, y))
    }
    expect(lo).toBeLessThan(0.05)
    expect(hi).toBeGreaterThan(0.95)
  })
  it('outputs 0 for a steady signal instead of amplifying noise', () => {
    const a = new AutoLevel()
    let y = 1
    for (let i = 0; i < 600; i++) y = a.update(0.5 + (i % 2) * 0.001, 1 / 60)
    expect(y).toBe(0)
  })
})

import { Edge, LFO_SHAPES, TapTempo, lfo } from '../src/renderer/engine/signal'
describe('timing', () => {
  it('LFO shapes stay in 0..1 and start where expected', () => {
    for (const s of LFO_SHAPES) for (let p = 0; p < 5; p += 0.037) expect(lfo(s, p)).toBeGreaterThanOrEqual(0), expect(lfo(s, p)).toBeLessThanOrEqual(1)
    expect(lfo('sine', 0)).toBeCloseTo(0)
    expect(lfo('sine', 0.5)).toBeCloseTo(1)
    expect(lfo('saw', 0.25)).toBeCloseTo(0.25)
    expect(lfo('random', 3.1)).toBe(lfo('random', 3.9)) // held for the whole cycle
    expect(lfo('random', 3.1)).not.toBe(lfo('random', 4.1))
  })
  it('tap tempo reads the median gap and resets after a pause', () => {
    const t = new TapTempo()
    let bpm = null
    for (const x of [0, 0.5, 1.0, 1.52, 2.0]) bpm = t.tap(x) // ~120 with one sloppy tap
    expect(bpm).toBeCloseTo(120, 0)
    expect(t.tap(10)).toBeNull() // long pause: new count
  })
  it('edge fires once per rise', () => {
    const e = new Edge()
    expect([0, 1, 0.9, 0.6, 0.2, 1].map((v) => e.update(v))).toEqual([false, true, false, false, false, true])
  })
})
