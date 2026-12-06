import { describe, expect, it } from 'vitest'
import { SOLIDS, beamLight, curvePoints, fit, solidEdges } from '../src/renderer/engine/curves'

const N = 2048
const pts = (shape: any, a = 3, b = 2, c = 0.5, phase = 0) => {
  const out = new Float32Array(N * 2)
  curvePoints(shape, a, b, c, phase, N, out)
  return out
}
const maxR = (p: Float32Array) => Math.max(...Array.from({ length: N }, (_, i) => Math.max(Math.abs(p[i * 2]), Math.abs(p[i * 2 + 1]))))

describe('curves', () => {
  it('every shape fills the frame (furthest point at 1) with no NaNs', () => {
    for (const s of ['lissajous', 'rose', 'spirograph', 'harmonograph', 'superformula', 'spiral']) {
      const p = pts(s)
      expect(p.every(Number.isFinite), s).toBe(true)
      expect(maxR(p), s).toBeCloseTo(1, 5)
    }
  })
  it('whole-number Lissajous, rose and spirograph figures close', () => {
    for (const s of ['lissajous', 'rose', 'spirograph']) {
      const p = pts(s, 5, 3)
      expect(Math.hypot(p[0] - p[N * 2 - 2], p[1] - p[N * 2 - 1]), s).toBeLessThan(1e-3)
    }
  })
  it('a 3:2 Lissajous is the textbook figure', () => {
    const p = pts('lissajous', 3, 2) // x = sin 3θ, y = sin 2θ: at θ = π/4, x = sin(3π/4), y = 1
    const i = (N - 1) / 8
    expect(p[Math.round(i) * 2 + 1]).toBeCloseTo(1, 3)
  })
  it('fit centres and scales an off-centre outline', () => {
    const p = new Float32Array([10, 10, 30, 10, 30, 20])
    fit(p, 3, true)
    expect(Array.from(p)).toEqual([-1, -0.5, 1, -0.5, 1, 0.5])
  })
  it('beam: a jump between shapes fades, ordinary steps stay full and repeated points are ignored', () => {
    // 10 small steps, one big jump, 10 small steps, then two repeated points
    const xy = new Float32Array(25 * 2)
    for (let i = 0; i < 11; i++) xy.set([i * 0.01, 0], i * 2)
    for (let i = 0; i < 11; i++) xy.set([1 + i * 0.01, 0], (11 + i) * 2)
    xy.set([1.1, 0, 1.1, 0, 1.1, 0], 22 * 2)
    const out = new Float32Array(24), scratch = new Float32Array(24)
    beamLight(xy, 25, 1, out, scratch)
    expect(out[0]).toBeCloseTo(1)
    expect(out[10]).toBeLessThan(0.02) // the jump
    beamLight(xy, 25, 0, out, scratch)
    expect(out[10]).toBe(1) // beam off: an even line
  })
})

import { ATTRACTORS, attractorPoints, polylinesToPoints, traceContours } from '../src/renderer/engine/curves'
describe('attractors and outlines', () => {
  it('every attractor traces a finite path inside the unit sphere that fills it', () => {
    for (const k of ATTRACTORS) {
      const out = new Float32Array(2048 * 3)
      attractorPoints(k, 3, 2, 0.5, 2048, out)
      let m = 0
      for (let i = 0; i < 2048; i++) m = Math.max(m, Math.hypot(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]))
      expect(out.every(Number.isFinite), k).toBe(true)
      expect(m, k).toBeCloseTo(1, 5)
      // it moves (not stuck at a fixed point): the path visits far-apart places
      expect(Math.hypot(out[0] - out[3000], out[1] - out[3001], out[2] - out[3002]), k).toBeGreaterThan(0.05)
    }
  })
  it('extreme settings hold the last point instead of flying off to infinity', () => {
    const out = new Float32Array(512 * 3)
    attractorPoints('lorenz', 16, 16, 1, 512, out)
    expect(out.every(Number.isFinite)).toBe(true)
  })
  it('traces a filled square as one closed loop around its edge', () => {
    const w = 10, h = 10, a = new Uint8Array(w * h)
    for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) a[y * w + x] = 255
    const lines = traceContours(a, w, h)
    expect(lines.length).toBe(1)
    const l = lines[0]
    expect(l[0]).toEqual(l[l.length - 1]) // closed
    const xs = l.map((p) => p[0]), ys = l.map((p) => p[1])
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => Math.round(v * 10) / 10)).toEqual([1.5, 7.5, 1.5, 7.5])
  })
  it('a ring gives two loops (outside and hole)', () => {
    const w = 12, h = 12, a = new Uint8Array(w * h)
    for (let y = 1; y < 11; y++) for (let x = 1; x < 11; x++) a[y * w + x] = x > 3 && x < 8 && y > 3 && y < 8 ? 0 : 255
    expect(traceContours(a, w, h).length).toBe(2)
  })
  it('spreads points evenly along lines', () => {
    const out = new Float32Array(11 * 2)
    polylinesToPoints([[[0, 0], [10, 0]]], 11, out)
    expect(Array.from(out.filter((_, i) => i % 2 === 0)).map((v) => Math.round(v * 1000) / 1000)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
})

describe('wireframe solids', () => {
  it('finds every edge and no diagonals', () => {
    const want = { cube: 12, octahedron: 12, icosahedron: 30, dodecahedron: 30, tesseract: 32 }
    for (const [name, n] of Object.entries(want)) expect(solidEdges(SOLIDS[name]).length, name).toBe(n)
  })
  it('gives every vertex the right number of neighbours', () => {
    const degree = { cube: 3, octahedron: 4, icosahedron: 5, dodecahedron: 3, tesseract: 4 }
    for (const [name, d] of Object.entries(degree)) {
      const count = SOLIDS[name].map((_, i) => solidEdges(SOLIDS[name]).filter((e) => e.includes(i)).length)
      expect(new Set(count), name).toEqual(new Set([d]))
    }
  })
})
