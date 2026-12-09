// Parametric line figures and oscilloscope-beam brightness (pure; tested in test/curves.test.ts).

export const ATTRACTORS = ['lorenz', 'aizawa', 'thomas', 'halvorsen', 'rössler', 'chen', 'dadras', 'sprott'] as const
export const CURVES = ['lissajous', 'rose', 'spirograph', 'harmonograph', 'superformula', 'spiral', ...ATTRACTORS, 'text', 'svg'] as const
export type CurveShape = (typeof CURVES)[number]

/** What a / b / c mean for each shape (shown on the node). */
export const CURVE_HELP: Record<CurveShape, string> = {
  lissajous: 'a, b: x and y frequency (whole numbers close the figure)',
  rose: 'a / b: petal ratio (3/1 = 3 petals, 2/1 = 4) · c: unused',
  spirograph: 'a: ring size, b: wheel size, c: pen distance',
  harmonograph: 'a, b: pendulum frequencies · c: how fast it decays',
  superformula: 'a: symmetry (points) · b: pinch · c: roundness',
  spiral: 'a: turns · b: wobble frequency · c: wobble amount',
  lorenz: 'a, b, c: the attractor’s σ, ρ, β (3 / 2 / 0.5 = the classic butterfly) · phase turns it in 3D',
  aizawa: 'a, b, c: its a, b and e (3 / 2 / 0.5 = classic) · phase turns it in 3D',
  thomas: 'b: damping (2 = classic; lower = wilder) · phase turns it in 3D',
  halvorsen: 'a: its a (3 = classic) · phase turns it in 3D',
  rössler: 'a, b, c: its a, b, c (3 / 2 / 0.5 = classic; raise c for more folds) · phase turns it in 3D',
  chen: 'a, b, c: its a, b, c (3 / 2 / 0.5 = classic) · phase turns it in 3D',
  dadras: 'a, b, c: its a, c, e (3 / 2 / 0.5 = classic) · phase turns it in 3D',
  sprott: 'a, b: its a and b (3 / 2 = classic) · phase turns it in 3D',
  text: 'type in the text box; the letters’ outlines are traced, left to right',
  svg: 'load an SVG: its lines and outlines are traced in order'
}

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x)

/**
 * Fill `out` (n points as x, y pairs) with the figure, centred, scaled so its furthest point is 1 from the centre.
 * `phase` (radians) animates it: the Lissajous phase, a rose / spirograph / superformula / spiral rotation of the pattern.
 */
export function curvePoints(shape: CurveShape, a: number, b: number, c: number, phase: number, n: number, out: Float32Array) {
  const TAU = Math.PI * 2
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    let x = 0, y = 0
    switch (shape) {
      case 'lissajous': {
        const th = t * TAU
        x = Math.sin(a * th + phase)
        y = Math.sin(b * th)
        break
      }
      case 'rose': {
        const turns = Math.max(1, Math.round(b)), th = t * TAU * turns, k = a / Math.max(0.01, b)
        const r = Math.cos(k * th + phase)
        x = r * Math.cos(th)
        y = r * Math.sin(th)
        break
      }
      case 'spirograph': {
        // hypotrochoid: a wheel of radius b rolling inside a ring of radius a, pen c × b from the wheel's centre
        const R = Math.max(0.1, a), r = Math.max(0.1, b), d = c * r * 1.5
        const ri = Math.round(r), turns = Math.min(40, Math.max(1, ri / (gcd(Math.round(R), ri) || 1)))
        const th = t * TAU * turns, k = (R - r) / r
        x = (R - r) * Math.cos(th) + d * Math.cos(k * th + phase)
        y = (R - r) * Math.sin(th) - d * Math.sin(k * th + phase)
        break
      }
      case 'harmonograph': {
        // two slightly detuned pendulums per axis, dying away
        const th = t * TAU * 30, e = Math.exp(-c * 5 * t)
        x = (Math.sin(a * th + phase) + 0.8 * Math.sin(b * 1.003 * th + 1.7)) * e
        y = (Math.sin(b * th + phase * 0.5 + 0.4) + 0.8 * Math.sin(a * 0.997 * th + 2.9)) * e
        break
      }
      case 'superformula': {
        const th = t * TAU, m = a, n1 = Math.max(0.05, b * 0.5), n2 = 0.3 + c * 1.4
        const q = (m * (th + phase)) / 4
        const r = (Math.abs(Math.cos(q)) ** n2 + Math.abs(Math.sin(q)) ** n2) ** (-1 / n1)
        x = (isFinite(r) ? r : 0) * Math.cos(th)
        y = (isFinite(r) ? r : 0) * Math.sin(th)
        break
      }
      case 'spiral': {
        const th = t * TAU * Math.max(0.1, a) + phase, r = t * (1 + c * 0.3 * Math.sin(b * th))
        x = r * Math.cos(th)
        y = r * Math.sin(th)
        break
      }
    }
    out[i * 2] = x
    out[i * 2 + 1] = y
  }
  fit(out, n, false)
}

/** Scale points so the furthest is 1 from the centre (`centre`: move the bounding box's middle to 0 first). */
export function fit(out: Float32Array, n: number, centre: boolean) {
  let cx = 0, cy = 0
  if (centre) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let i = 0; i < n; i++) (x0 = Math.min(x0, out[i * 2])), (x1 = Math.max(x1, out[i * 2])), (y0 = Math.min(y0, out[i * 2 + 1])), (y1 = Math.max(y1, out[i * 2 + 1]))
    ;(cx = (x0 + x1) / 2), (cy = (y0 + y1) / 2)
  }
  let m = 0
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(out[i * 2] - cx), Math.abs(out[i * 2 + 1] - cy))
  const s = m > 1e-9 ? 1 / m : 1
  for (let i = 0; i < n; i++) (out[i * 2] = (out[i * 2] - cx) * s), (out[i * 2 + 1] = (out[i * 2 + 1] - cy) * s)
}

/**
 * Oscilloscope brightness for each segment (point i → i + 1): a real beam spends the same time on every step, so a long,
 * fast step leaves a faint line and a jump between shapes all but vanishes. `beam` 0 = even line, 1 = full effect.
 * Brightness is relative to the median step, so typical parts of the figure stay at full brightness.
 */
export function beamLight(xy: Float32Array, n: number, beam: number, out: Float32Array, scratch: Float32Array) {
  let m = 0
  for (let i = 0; i < n - 1; i++) {
    const L = Math.hypot(xy[i * 2 + 2] - xy[i * 2], xy[i * 2 + 3] - xy[i * 2 + 1])
    out[i] = L
    if (L > 1e-9) scratch[m++] = L // repeated points (zero steps) don't drag the median to 0
  }
  const ref = m ? scratch.subarray(0, m).sort()[m >> 1] : 1
  for (let i = 0; i < n - 1; i++) out[i] = 1 - beam + beam * Math.min(1, ref / Math.max(out[i], 1e-9))
}

// ---- strange attractors: a long path traced through the system (3D), normalised to the unit sphere
type V3 = [number, number, number]
const FLOWS: Record<(typeof ATTRACTORS)[number], { f: (p: V3, a: number, b: number, c: number) => V3; dt: number; start: V3; view: (p: V3) => V3 }> = {
  // a / b / c = 3 / 2 / 0.5 (the sliders' defaults) give each system's classic constants
  lorenz: { f: ([x, y, z], a, b, c) => [10 * (a / 3) * (y - x), x * (28 * (b / 2) - z) - y, x * y - (8 / 3) * (c / 0.5) * z], dt: 0.004, start: [0.1, 0, 0], view: ([x, y, z]) => [x, z, y] },
  aizawa: {
    f: ([x, y, z], a, b, c) => {
      const A = 0.95 * (a / 3), B = 0.7 * (b / 2), E = 0.25 * (c / 0.5)
      return [(z - B) * x - 3.5 * y, 3.5 * x + (z - B) * y, 0.6 + A * z - z ** 3 / 3 - (x * x + y * y) * (1 + E * z) + 0.1 * z * x ** 3]
    },
    dt: 0.01, start: [0.1, 0, 0], view: ([x, y, z]) => [x, z, y]
  },
  thomas: { f: ([x, y, z], _a, b) => { const B = 0.208186 * (b / 2); return [Math.sin(y) - B * x, Math.sin(z) - B * y, Math.sin(x) - B * z] }, dt: 0.05, start: [0.1, 0, 0], view: (p) => p },
  halvorsen: {
    f: ([x, y, z], a) => { const A = 1.4 * (a / 3); return [-A * x - 4 * y - 4 * z - y * y, -A * y - 4 * z - 4 * x - z * z, -A * z - 4 * x - 4 * y - x * x] },
    // three-fold symmetric about (1, 1, 1): look straight down that axis to see its propeller
    dt: 0.012, start: [-1.48, -1.51, 2.04], view: ([x, y, z]) => [(x - y) / Math.SQRT2, (x + y - 2 * z) / Math.sqrt(6), (x + y + z) / Math.sqrt(3)]
  },
  rössler: { f: ([x, y, z], a, b, c) => [-y - z, x + 0.2 * (a / 3) * y, 0.2 * (b / 2) + z * (x - 5.7 * (c / 0.5))], dt: 0.03, start: [1, 1, 0], view: ([x, y, z]) => [x, z, y] },
  chen: { f: ([x, y, z], a, b, c) => { const A = 35 * (a / 3), B = 3 * (b / 2), C = 28 * (c / 0.5); return [A * (y - x), (C - A) * x - x * z + C * y, x * y - B * z] }, dt: 0.002, start: [-10, 0, 37], view: ([x, y, z]) => [x, z, y] },
  dadras: { f: ([x, y, z], a, b, c) => [y - 3 * (a / 3) * x + 2.7 * y * z, 1.7 * (b / 2) * y - x * z + z, 2 * x * y - 9 * (c / 0.5) * z], dt: 0.005, start: [1, 1, 0], view: (p) => p },
  sprott: { f: ([x, y, z], a, b) => [y + 2.07 * (a / 3) * x * y + x * z, 1 - 1.79 * (b / 2) * x * x + y * z, x - x * x - y * y], dt: 0.01, start: [0.63, 0.47, -0.54], view: ([x, y, z]) => [x, z, y] }
}

/** Fill `out` (n points as x, y, z) with the attractor's path (y up), centred and fitted inside the unit sphere. */
export function attractorPoints(kind: (typeof ATTRACTORS)[number], a: number, b: number, c: number, n: number, out: Float32Array) {
  const { f, dt, start, view } = FLOWS[kind]
  const add = (p: V3, d: V3, k: number): V3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k]
  const rk4 = (p: V3): V3 => {
    const k1 = f(p, a, b, c), k2 = f(add(p, k1, dt / 2), a, b, c), k3 = f(add(p, k2, dt / 2), a, b, c), k4 = f(add(p, k3, dt), a, b, c)
    return [0, 1, 2].map((i) => p[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])) as V3
  }
  let p = start, ok = true
  for (let i = 0; i < 500; i++) p = rk4(p) // settle onto the attractor before drawing
  for (let i = 0; i < n; i++) {
    if (ok) for (let s = 0; s < 3; s++) {
      const q = rk4(p)
      if (!q.every((v) => Number.isFinite(v) && Math.abs(v) < 1e4)) { ok = false; break } // slid off to infinity: hold
      p = q
    }
    out.set(view(p), i * 3)
  }
  // centre the bounding box, scale so the furthest point is 1 away (so turning it never leaves the frame)
  const mid = [0, 1, 2].map((k) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) (lo = Math.min(lo, out[i * 3 + k])), (hi = Math.max(hi, out[i * 3 + k])); return (lo + hi) / 2 })
  let m = 0
  for (let i = 0; i < n; i++) m = Math.max(m, Math.hypot(out[i * 3] - mid[0], out[i * 3 + 1] - mid[1], out[i * 3 + 2] - mid[2]))
  for (let i = 0; i < n * 3; i++) out[i] = (out[i] - mid[i % 3]) / (m || 1)
}

// ---- outlines of a picture (text): marching squares on its alpha, chained into lines
// cell case → its crossing edges as pairs (0 top, 1 right, 2 bottom, 3 left); the two saddles get two segments
const CASES: number[][] = [[], [3, 2], [2, 1], [3, 1], [0, 1], [0, 1, 3, 2], [0, 2], [0, 3], [0, 3], [0, 2], [0, 3, 2, 1], [0, 1], [3, 1], [2, 1], [3, 2], []]

/** The outlines where `alpha` (w × h, 0–255) crosses `iso`, as polylines in pixel coordinates (closed loops repeat their start). */
export function traceContours(alpha: Uint8Array | Uint8ClampedArray, w: number, h: number, iso = 128) {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]) // outside the picture = empty, so shapes touching the edge still close
  // an edge point's id: horizontal edge (x, y)→(x+1, y) = even, vertical (x, y)→(x, y+1) = odd; grid padded by 1
  const W = w + 2, hid = (x: number, y: number) => ((y + 1) * W + x + 1) * 2, vid = (x: number, y: number) => ((y + 1) * W + x + 1) * 2 + 1
  const links = new Map<number, number[]>()
  const link = (p: number, q: number) => (links.get(p) ?? links.set(p, []).get(p)!).push(q)
  for (let y = -1; y < h; y++)
    for (let x = -1; x < w; x++) {
      const c = (at(x, y) > iso ? 8 : 0) | (at(x + 1, y) > iso ? 4 : 0) | (at(x + 1, y + 1) > iso ? 2 : 0) | (at(x, y + 1) > iso ? 1 : 0)
      const e = CASES[c]
      if (!e.length) continue
      const ids = [hid(x, y), vid(x + 1, y), hid(x, y + 1), vid(x, y)]
      for (let k = 0; k < e.length; k += 2) link(ids[e[k]], ids[e[k + 1]]), link(ids[e[k + 1]], ids[e[k]])
    }
  const point = (id: number): [number, number] => {
    const cell = id >> 1, x = (cell % W) - 1, y = Math.floor(cell / W) - 1
    if (id & 1) { const a = at(x, y), b = at(x, y + 1); return [x, y + (iso - a) / (b - a)] }
    const a = at(x, y), b = at(x + 1, y)
    return [x + (iso - a) / (b - a), y]
  }
  const seen = new Set<number>(), lines: [number, number][][] = []
  const walk = (start: number) => {
    const line = [point(start)]
    seen.add(start)
    let cur = start
    for (;;) {
      const next = links.get(cur)!.find((q) => !seen.has(q))
      if (next === undefined) {
        if (links.get(cur)!.includes(start) && line.length > 2) line.push(line[0]) // back where it began: a closed loop
        break
      }
      seen.add(next)
      line.push(point(next))
      cur = next
    }
    if (line.length > 1) lines.push(line)
  }
  for (const [id, n] of links) if (n.length === 1 && !seen.has(id)) walk(id) // open lines first, from an end
  for (const id of links.keys()) if (!seen.has(id)) walk(id)
  return lines
}

/** `n` points (x, y pairs) spread evenly along the polylines, in order (a line gets points in proportion to its length). */
export function polylinesToPoints(lines: [number, number][][], n: number, out: Float32Array) {
  const lens = lines.map((l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0))
  const total = lens.reduce((s, l) => s + l, 0)
  if (!total) return false
  const counts = lens.map((l) => Math.max(2, Math.floor((n * l) / total)))
  counts[lens.indexOf(Math.max(...lens))] += n - counts.reduce((s, c) => s + c, 0)
  let k = 0
  lines.forEach((l, j) => {
    let seg = 0, done = 0 // walk along the line, segment by segment
    for (let i = 0; i < counts[j] && k < n; i++, k++) {
      const d = (lens[j] * i) / Math.max(1, counts[j] - 1)
      while (seg < l.length - 2 && done + Math.hypot(l[seg + 1][0] - l[seg][0], l[seg + 1][1] - l[seg][1]) < d) done += Math.hypot(l[seg + 1][0] - l[seg][0], l[seg + 1][1] - l[seg][1]), seg++
      const L = Math.hypot(l[seg + 1][0] - l[seg][0], l[seg + 1][1] - l[seg][1]) || 1, t = Math.min(1, (d - done) / L)
      out[k * 2] = l[seg][0] + (l[seg + 1][0] - l[seg][0]) * t
      out[k * 2 + 1] = l[seg][1] + (l[seg + 1][1] - l[seg][1]) * t
    }
  })
  for (; k < n; k++) out.set(out.subarray((k - 1) * 2, k * 2), k * 2)
  return true
}

// ---- Wireframe solids (nodes/generators.ts): vertices; the tesseract's are 4D
const PHI = (1 + Math.sqrt(5)) / 2
export const SOLIDS: Record<string, number[][]> = {
  cube: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))),
  octahedron: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
  icosahedron: [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]])),
  dodecahedron: [
    ...[-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))),
    ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [b * PHI, 0, a / PHI]]))
  ],
  tesseract: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].flatMap((z) => [-1, 1].map((w) => [x, y, z, w]))))
}
/** The edges of a solid: every pair of vertices at the shortest distance found. */
export function solidEdges(v: number[][]) {
  const dist = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i]))
  let min = Infinity
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) min = Math.min(min, dist(v[i], v[j]))
  const e: [number, number][] = []
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (dist(v[i], v[j]) < min + 1e-6) e.push([i, j])
  return e
}

// ---- Parametric surfaces for the Wireframe node, drawn as a mesh of u and v lines. u and v run 0 → 1.
export const SURFACES = ['möbius', 'klein bottle', 'seashell', 'torus knot', 'dini'] as const
export type Surface = (typeof SURFACES)[number]
const TAU = Math.PI * 2
function surfaceRaw(s: Surface, u: number, v: number, o: number[]) {
  if (s === 'möbius') { // a strip with a half twist: one side, one edge
    const a = u * TAU, w = (v * 2 - 1) * 0.5, r = 1 + w * Math.cos(a / 2)
    o[0] = r * Math.cos(a), o[1] = w * Math.sin(a / 2), o[2] = r * Math.sin(a)
  } else if (s === 'klein bottle') { // the figure-8 immersion: a bottle whose inside is its outside
    const a = u * TAU, b = v * TAU, r = 2 + Math.cos(a / 2) * Math.sin(b) - Math.sin(a / 2) * Math.sin(2 * b)
    o[0] = r * Math.cos(a), o[1] = Math.sin(a / 2) * Math.sin(b) + Math.cos(a / 2) * Math.sin(2 * b), o[2] = r * Math.sin(a)
  } else if (s === 'seashell') { // a spiral tube widening as it winds (three turns)
    const a = u * 6 * Math.PI, b = v * TAU, g = Math.exp(a / (6 * Math.PI)), c2 = Math.cos(b / 2) ** 2
    o[0] = 2 * (1 - g) * Math.cos(a) * c2, o[1] = 1 - Math.exp(a / (3 * Math.PI)) - Math.sin(b) + g * Math.sin(b), o[2] = 2 * (-1 + g) * Math.sin(a) * c2
  } else if (s === 'torus knot') { // a tube round the (2, 3) trefoil knot
    const a = u * TAU, b = v * TAU, p = 2, q = 3
    const c = (t: number) => [(2 + Math.cos(q * t)) * Math.cos(p * t), Math.sin(q * t), (2 + Math.cos(q * t)) * Math.sin(p * t)]
    const P = c(a), N = c(a + 1e-3), T = [N[0] - P[0], N[1] - P[1], N[2] - P[2]]
    const tl = Math.hypot(...T), t = T.map((x) => x / tl)
    let n = [P[0], 0, P[2]] // a normal: away from the knot's axis, made square to the tangent
    const d = n[0] * t[0] + n[2] * t[2]
    n = [n[0] - d * t[0], -d * t[1], n[2] - d * t[2]]
    const nl = Math.hypot(...n)
    n = n.map((x) => x / nl)
    const bn = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]], r = 0.45
    for (let i = 0; i < 3; i++) o[i] = P[i] + r * (Math.cos(b) * n[i] + Math.sin(b) * bn[i])
  } else { // Dini's surface: a twisted horn spiralling upwards
    const a = u * 4 * Math.PI, b = 0.02 + v * 1.9
    o[0] = Math.cos(a) * Math.sin(b), o[2] = Math.sin(a) * Math.sin(b), o[1] = (Math.cos(b) + Math.log(Math.tan(b / 2))) + 0.2 * a
  }
}
// each surface scaled to fit a unit sphere round its centre (found once, by sampling)
const fits = new Map<Surface, { c: number[]; s: number }>()
function surfaceFit(s: Surface) {
  if (fits.has(s)) return fits.get(s)!
  const o = [0, 0, 0], pts: number[][] = []
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) surfaceRaw(s, i / 40, j / 40, o), pts.push([...o])
  const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])))
  const c = lo.map((l, k) => (l + hi[k]) / 2), r = Math.max(...pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])))
  fits.set(s, { c, s: 1 / r })
  return fits.get(s)!
}
/** A point on the surface, fitted to the unit sphere. */
export function surfacePoint(s: Surface, u: number, v: number, o: number[]) {
  const f = surfaceFit(s)
  surfaceRaw(s, u, v, o)
  for (let k = 0; k < 3; k++) o[k] = (o[k] - f.c[k]) * f.s
  return o
}
/** The surface as line segments (6 numbers each): `lines` lines each way, every one `samples` segments long.
 * `flow` slides the lines along u, so the mesh seems to stream over the surface. */
export function surfaceSegments(s: Surface, lines: number, samples: number, flow: number, out: Float32Array) {
  let k = 0
  const a = [0, 0, 0], b = [0, 0, 0]
  const seg = (u0: number, v0: number, u1: number, v1: number) => {
    surfacePoint(s, u0, v0, a), surfacePoint(s, u1, v1, b)
    out[k++] = a[0], out[k++] = a[1], out[k++] = a[2], out[k++] = b[0], out[k++] = b[1], out[k++] = b[2]
  }
  const f = ((flow % 1) + 1) % 1
  for (let i = 0; i < lines; i++) {
    const u = (((i + f) / lines) % 1), v = i / (lines - 1)
    for (let j = 0; j < samples; j++) seg(u, j / samples, u, (j + 1) / samples) // a line along v at this u
    for (let j = 0; j < samples; j++) seg(j / samples, v, (j + 1) / samples, v) // a line along u at this v
  }
  return k / 6
}

// Epicycles: the figure as a chain of turning circles (its Fourier series, biggest circles first) whose tip draws it.
export const EPI_MAX = 2048, EPI_SEG = 32 // most circles, segments per circle

/** In-place radix-2 FFT of re / im (length a power of 2): sign −1 forward, +1 inverse (unscaled). */
export function fft(re: Float64Array, im: Float64Array, sign: number) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]]
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, a = (sign * 2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a)
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0
      for (let k = i; k < i + h; k++) {
        const tr = re[k + h] * cr - im[k + h] * ci, ti = re[k + h] * ci + im[k + h] * cr
        re[k + h] = re[k] - tr, im[k + h] = im[k] - ti, re[k] += tr, im[k] += ti
        ;[cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr]
      }
    }
  }
}

/**
 * Fourier epicycles for the closed figure `p` (n x,y points, n a power of 2). Writes the trail the tip leaves over the
 * last `tail` of a lap ending at `head` (laps) into `p` (n points a lap, evenly spaced along it), with brightness rising to the tip
 * and the figure's jumps between separate shapes faded by `beam` (as in line mode) in `light`; and the circles and arms
 * as one line into `ring` / `ringLight` (each arm's tip is the next circle's centre). Returns [trail points, ring points].
 */
export function epicycles(p: Float32Array, n: number, circles: number, head: number, tail: number, bright: number, beam: number, ring: Float32Array, ringLight: Float32Array, light: Float32Array) {
  // where the figure jumps between shapes (from its own points, the closing step included)
  const loop = new Float32Array((n + 1) * 2), jump = new Float32Array(n)
  loop.set(p.subarray(0, n * 2)), loop.set(p.subarray(0, 2), n * 2)
  beamLight(loop, n + 1, beam, jump, new Float32Array(n))
  // walk the loop at an even speed, jumps included: a jump is a step the circles can't follow (they ring all along
  // the figure), but a line across it they can, so the jumps become travel, dimmed below like line mode's jumps
  const re = new Float64Array(n), im = new Float64Array(n), from = new Int32Array(n)
  let total = 0
  for (let j = 0; j < n; j++) total += Math.hypot(loop[j * 2 + 2] - loop[j * 2], loop[j * 2 + 3] - loop[j * 2 + 1])
  for (let i = 0, j = 0, at = 0; i < n; i++) {
    const want = (i * total) / n
    let L = Math.hypot(loop[j * 2 + 2] - loop[j * 2], loop[j * 2 + 3] - loop[j * 2 + 1])
    while (at + L < want && j < n - 1) (at += L), j++, (L = Math.hypot(loop[j * 2 + 2] - loop[j * 2], loop[j * 2 + 3] - loop[j * 2 + 1]))
    const f = L > 0 ? Math.min(1, (want - at) / L) : 0
    re[i] = (loop[j * 2] + (loop[j * 2 + 2] - loop[j * 2]) * f) / n
    im[i] = (loop[j * 2 + 1] + (loop[j * 2 + 3] - loop[j * 2 + 1]) * f) / n
    from[i] = j
  }
  // c_k = 1/n Σ z_j e^(−2πikj/n): circle k turns k times a lap (k − n above n/2, the other way)
  fft(re, im, -1)
  const freq = (k: number) => (k < n / 2 ? k : k - n), mag = re.map((r, k) => Math.hypot(r, im[k]))
  const order = Array.from({ length: n - 1 }, (_, i) => i + 1).sort((a, b) => mag[b] - mag[a]).slice(0, circles)
  // the trail: the chosen circles' sum at times t0 + i/n, all at once by an inverse FFT (each term turned to t0 first)
  const count = Math.max(2, Math.round(tail * n)), t0 = head - (count - 1) / n, f0 = t0 - Math.floor(t0)
  const tr = new Float64Array(n), ti = new Float64Array(n)
  tr[0] = re[0], ti[0] = im[0]
  for (const k of order) {
    const a = 2 * Math.PI * freq(k) * f0, c = Math.cos(a), s = Math.sin(a)
    tr[k] = re[k] * c - im[k] * s, ti[k] = re[k] * s + im[k] * c
  }
  fft(tr, ti, 1)
  const j0 = Math.floor(f0 * n)
  for (let i = 0; i < count; i++) {
    p[i * 2] = tr[i], p[i * 2 + 1] = ti[i]
    light[i] = (i / (count - 1)) * Math.min(jump[from[(j0 + i) % n]], jump[from[(j0 + i + 1) % n]]) // a step straddles up to two of the figure's
  }
  // the circles: from the centre, out along the arm to the tip, then once round the circle back to the tip
  let x = re[0], y = im[0], r = 0
  const fh = head - Math.floor(head)
  ring[0] = x, ring[1] = y
  for (const k of order) {
    const a = 2 * Math.PI * freq(k) * fh, ax = re[k] * Math.cos(a) - im[k] * Math.sin(a), ay = re[k] * Math.sin(a) + im[k] * Math.cos(a)
    const rad = Math.hypot(ax, ay), a0 = Math.atan2(ay, ax)
    ringLight[r] = bright // the arm
    ring[++r * 2] = x + ax, ring[r * 2 + 1] = y + ay
    const seg = Math.min(EPI_SEG, Math.ceil(rad * 400)) // small circles need fewer segments; under ~1 pixel, none
    for (let j = 1; j <= seg; j++) {
      ringLight[r] = bright * 0.45 // the circle, dimmer
      const b = a0 + (2 * Math.PI * j) / seg
      ring[++r * 2] = x + Math.cos(b) * rad, ring[r * 2 + 1] = y + Math.sin(b) * rad
    }
    x += ax, y += ay
  }
  return [count, bright > 0 ? r + 1 : 0]
}
