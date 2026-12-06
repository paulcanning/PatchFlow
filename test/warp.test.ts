import { describe, expect, it } from 'vitest'
import { DEFAULT_CORNERS, apply, convex, homography, warpMatrix } from '../src/renderer/engine/warp'

describe('corner-pin warp', () => {
  it('homography maps the four corners exactly', () => {
    const from: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]], to: [number, number][] = [[0.1, 0.2], [0.9, 0.05], [0.8, 0.95], [0.15, 0.7]]
    const h = homography(from, to)
    from.forEach((p, i) => apply(h, p).forEach((v, k) => expect(v).toBeCloseTo(to[i][k], 9)))
  })
  it('untouched corners = identity', () => {
    expect(warpMatrix(DEFAULT_CORNERS).map((v) => +v.toFixed(9))).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1])
  })
  it('a dragged corner: that output point shows the source corner, the centre stays inside', () => {
    const m = warpMatrix([[0.2, 0.1], [1, 0], [1, 1], [0, 1]]) // TL dragged in
    const at = (x: number, y: number) => {
      const w = m[2] * x + m[5] * y + m[8]
      return [(m[0] * x + m[3] * y + m[6]) / w, (m[1] * x + m[4] * y + m[7]) / w]
    }
    const tl = at(0.2, 0.9) // window (0.2, 0.1) in uv (y up)
    expect(tl[0]).toBeCloseTo(0, 9)
    expect(tl[1]).toBeCloseTo(1, 9)
    const c = at(0.5, 0.5)
    expect(c[0]).toBeGreaterThan(0), expect(c[0]).toBeLessThan(1)
  })

  // window-coords quad → the shader's w (q.z) and source uv at an output point (uv, y up)
  const shade = (m: number[], x: number, y: number) => {
    const w = m[2] * x + m[5] * y + m[8]
    return { w, u: (m[0] * x + m[3] * y + m[6]) / w, v: (m[1] * x + m[4] * y + m[7]) / w }
  }
  it('a corner dragged far in still shows the image (w stays positive inside the quad)', () => {
    // the 3 Dec screenshot: BL dragged to the middle, so the window's bottom-left is past the quad's horizon line
    const corners: [number, number][] = [[0, 0], [1, 0], [1, 1], [0.39, 0.72]]
    const m = warpMatrix(corners)
    const cx = corners.reduce((s, c) => s + c[0], 0) / 4, cy = 1 - corners.reduce((s, c) => s + c[1], 0) / 4
    const c = shade(m, cx, cy)
    expect(c.w).toBeGreaterThan(0)
    expect(c.u).toBeGreaterThan(0), expect(c.u).toBeLessThan(1), expect(c.v).toBeGreaterThan(0), expect(c.v).toBeLessThan(1)
  })
  it('keeps w positive inside the quad for many extreme convex quads', () => {
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let n = 0; n < 500; n++) {
      const q: [number, number][] = [[rnd() * 0.45, rnd() * 0.45], [0.55 + rnd() * 0.45, rnd() * 0.45], [0.55 + rnd() * 0.45, 0.55 + rnd() * 0.45], [rnd() * 0.45, 0.55 + rnd() * 0.45]]
      const m = warpMatrix(q)
      const cx = q.reduce((s, c) => s + c[0], 0) / 4, cy = 1 - q.reduce((s, c) => s + c[1], 0) / 4
      expect(shade(m, cx, cy).w).toBeGreaterThan(0)
    }
  })

  it('convex: accepts proper quads, rejects folds, bow-ties and squeezed corners', () => {
    expect(convex(DEFAULT_CORNERS)).toBe(true)
    expect(convex([[0, 0], [1, 0], [1, 1], [0.39, 0.72]])).toBe(true) // the screenshot's quad
    expect(convex([[0, 0], [1, 0], [1, 1], [0.8, 0.3]])).toBe(false) // BL dragged past the diagonal: folded
    expect(convex([[0, 0], [1, 0], [0, 1], [1, 1]])).toBe(false) // BR and BL swapped: bow-tie
    expect(convex([[0, 0], [1, 0], [1, 1], [0.5, 0.5]])).toBe(false) // BL on the TL–BR diagonal: a triangle
    expect(convex([[1, 0], [0, 0], [0, 1], [1, 1]])).toBe(false) // mirrored (corners in the wrong order)
  })
})
