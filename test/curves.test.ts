import { describe, expect, it } from 'vitest'
import { EPI_MAX, EPI_SEG, SOLIDS, fft, beamLight, curvePoints, epicycles, fit, solidEdges } from '../src/renderer/engine/curves'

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
      // and fills the frame both ways (not a dot or a thin line on screen)
      for (const axis of [0, 1]) {
        let lo = Infinity, hi = -Infinity
        for (let i = 0; i < 2048; i++) (lo = Math.min(lo, out[i * 3 + axis])), (hi = Math.max(hi, out[i * 3 + axis]))
        expect(hi - lo, `${k} axis ${axis}`).toBeGreaterThan(0.6)
      }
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

describe('parametric surfaces', () => {
  it('every surface is finite and fits the unit sphere', async () => {
    const { SURFACES, surfacePoint, surfaceSegments } = await import('../src/renderer/engine/curves')
    for (const s of SURFACES) {
      let max = 0
      const o = [0, 0, 0]
      for (let i = 0; i <= 30; i++) for (let j = 0; j <= 30; j++) {
        surfacePoint(s, i / 30, j / 30, o)
        expect(o.every(Number.isFinite), s).toBe(true)
        max = Math.max(max, Math.hypot(...o))
      }
      expect(max, s).toBeGreaterThan(0.8)
      expect(max, s).toBeLessThan(1.05)
      const out = new Float32Array(16 * 32 * 2 * 6)
      expect(surfaceSegments(s, 16, 32, 0.3, out), s).toBe(16 * 32 * 2)
      expect(out.every(Number.isFinite), s).toBe(true)
    }
  })

  it('epicycles redraw the figure: the trail is the figure ending at the head, and the circles chain arm to arm', () => {
    const n = 4096, fig = new Float32Array(n * 2)
    curvePoints('lissajous', 3, 2, 0.5, 0, n, fig)
    const p = fig.slice(), ring = new Float32Array((EPI_MAX * (EPI_SEG + 1) + 1) * 2), rl = new Float32Array(EPI_MAX * (EPI_SEG + 1) + 1), light = new Float32Array(n)
    const [count, pts] = epicycles(p, n, EPI_MAX, 0.25, 0.5, 1, 0.6, ring, rl, light)
    expect(count).toBe(n / 2)
    expect(pts).toBeLessThanOrEqual(EPI_MAX * (EPI_SEG + 1) + 1)
    // every trail point lies on the figure
    let err = 0
    for (let i = 0; i < count; i += 7) {
      let d = Infinity
      for (let j = 0; j < n; j++) d = Math.min(d, Math.hypot(p[i * 2] - fig[j * 2], p[i * 2 + 1] - fig[j * 2 + 1]))
      err = Math.max(err, d)
    }
    expect(err).toBeLessThan(5e-3)
    const tip = [p[(count - 1) * 2], p[(count - 1) * 2 + 1]]
    const end = pts - 1 // the last arm (and its circle, back round to it) ends at the trail's tip
    expect(Math.hypot(ring[end * 2] - tip[0], ring[end * 2 + 1] - tip[1])).toBeLessThan(1e-4)
    expect(light[count - 1]).toBeCloseTo(1)
    expect(epicycles(fig.slice(), n, 1, 0, 1, 0, 0, ring, rl, light)[1]).toBe(0) // rings off: nothing drawn
  })
  it('epicycles fade the jump between separate shapes', () => {
    const n = 1024, p = new Float32Array(n * 2), ring = new Float32Array((64 * (EPI_SEG + 1) + 1) * 2), rl = new Float32Array(64 * (EPI_SEG + 1) + 1), light = new Float32Array(n)
    for (let i = 0; i < n; i++) { const a = (i % 512) / 512 * Math.PI * 2; p[i * 2] = Math.cos(a) * 0.3 + (i < 512 ? -0.6 : 0.6); p[i * 2 + 1] = Math.sin(a) * 0.3 }
    const [count] = epicycles(p, n, 64, 0.5, 1, 1, 1, ring, rl, light)
    expect(count).toBe(n)
    // the two jumps (1.2 each) take their share of a lap (2 × 1.2 of 2 × 1.2 + 2 × 0.6π): dark, and on the line between
    const dark = Array.from(light.subarray(0, n - 1)).map((l, i) => [l / (i / (n - 1)), i] as const).filter(([l, i]) => i > 20 && l < 0.1)
    expect(dark.length / n).toBeGreaterThan(0.33)
    expect(dark.length / n).toBeLessThan(0.45)
    for (const [, i] of dark) expect(Math.abs(p[i * 2 + 1]), `step ${i}`).toBeLessThan(0.05)
  })
  it('fft then inverse fft gives the input back', () => {
    const re = Float64Array.from({ length: 64 }, (_, i) => Math.sin(i * 1.7)), im = Float64Array.from({ length: 64 }, (_, i) => i % 5), a = re.slice(), b = im.slice()
    fft(re, im, -1), fft(re, im, 1)
    for (let i = 0; i < 64; i++) expect(re[i] / 64).toBeCloseTo(a[i], 9), expect(im[i] / 64).toBeCloseTo(b[i], 9)
  })
})
