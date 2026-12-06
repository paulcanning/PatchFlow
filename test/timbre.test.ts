import { describe, expect, it } from 'vitest'
import { brightness, chroma, spectralFlux } from '../src/renderer/engine/signal'

const SR = 48000, N = 4096, HZ = SR / 2 / N
const toneDb = (f: number, n = N) => Float32Array.from({ length: n }, (_, i) => (Math.abs(i * (SR / 2 / n) - f) < SR / 2 / n / 2 ? -10 : -120))

describe('brightness', () => {
  it('maps the centroid to 100 Hz…10 kHz on a log scale', () => {
    const at = (f: number) => brightness(Float32Array.from({ length: N }, (_, i) => (i === Math.round(f / HZ) ? 1 : 0)), HZ)
    expect(at(100)).toBeCloseTo(0, 1)
    expect(at(1000)).toBeCloseTo(0.5, 1)
    expect(at(10000)).toBeCloseTo(1, 1)
    expect(at(1000)).toBeLessThan(at(4000))
  })
  it('is 0 for silence', () => expect(brightness(new Float32Array(N), HZ)).toBe(0))
})

describe('spectralFlux', () => {
  it('counts only growth', () => {
    expect(spectralFlux([0, 255], [0, 0])).toBeCloseTo(0.5)
    expect(spectralFlux([0, 0], [255, 255])).toBe(0) // fading sound is not an onset
  })
})

describe('chroma', () => {
  const top = (c: Float32Array) => c.indexOf(Math.max(...c))
  it('finds the pitch class of a tone in any octave', () => {
    expect(top(chroma(toneDb(440), SR))).toBe(9) // A
    expect(top(chroma(toneDb(220), SR))).toBe(9) // A, an octave down
    expect(top(chroma(toneDb(261.63), SR))).toBe(0) // C
    expect(top(chroma(toneDb(392), SR))).toBe(7) // G
  })
  it('ignores energy outside 55 Hz – 5 kHz', () => {
    expect(Math.max(...chroma(toneDb(30), SR))).toBeLessThan(1e-9)
  })
})
