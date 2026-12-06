// Corner-pin warp maths (pure; tested in test/warp.test.ts).

type P = [number, number]

/** 3x3 homography H (row-major, h22 = 1) taking each `from[i]` to `to[i]` (four point pairs, no three in a line). */
export function homography(from: P[], to: P[]): number[] {
  // 8 equations a·h = b for h00..h21, solved by Gaussian elimination with partial pivoting
  const A: number[][] = []
  from.forEach(([x, y], i) => {
    const [u, v] = to[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  })
  for (let c = 0; c < 8; c++) {
    let p = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const f = A[r][c] / A[c][c]
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]
    }
  }
  return [...A.map((row, i) => row[8] / row[i]), 1]
}

export function apply(h: number[], [x, y]: P): P {
  const w = h[6] * x + h[7] * y + h[8]
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]
}

/**
 * True when the corners (TL, TR, BR, BL, window coords) make a convex quad turning the same way as the window: no fold,
 * no crossed edges, no corner squeezed onto a line. Only such quads can be corner-pinned.
 */
export function convex(c: P[]) {
  return c.every((p, i) => {
    const q = c[(i + 1) % 4], r = c[(i + 2) % 4]
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) > 1e-4
  })
}

export const DEFAULT_CORNERS: P[] = [[0, 0], [1, 0], [1, 1], [0, 1]] // TL, TR, BR, BL in window coords (y down)

/**
 * For the output shader: maps an output texel's uv (y up) to the source image uv, so the image fills the quad whose
 * corners (window coords, y down) are `corners`. Column-major, ready for a GLSL mat3.
 */
export function warpMatrix(corners: P[]): number[] {
  const quadUv = corners.map(([x, y]) => [x, 1 - y] as P)
  let h = homography(quadUv, [[0, 1], [1, 1], [1, 0], [0, 0]]) // TL→(0,1) TR→(1,1) BR→(1,0) BL→(0,0)
  // h is only defined up to scale, and homography() fixes it with h22 = 1 (w = 1 at the window's bottom-left). When
  // that point lies past the quad's horizon line (a corner dragged far in), w is negative over the whole quad and the
  // shader, which hides w <= 0, drew nothing. Flip the sign so w > 0 inside the quad: same mapping, right side visible.
  const [cx, cy] = quadUv.reduce(([a, b], [x, y]) => [a + x / 4, b + y / 4], [0, 0])
  if (h[6] * cx + h[7] * cy + h[8] < 0) h = h.map((v) => -v)
  return [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]
}
