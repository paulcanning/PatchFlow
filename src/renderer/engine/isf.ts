// ISF (Interactive Shader Format, isf.video): the shader format VDMX, Resolume, MadMapper and others share. A .fs file
// is GLSL with a JSON header in its first comment that lists its inputs (sliders, images, ...) and render passes.
// This reads the header and turns the ISF-only names (IMG_PIXEL, RENDERSIZE, TIME, ...) into plain GLSL. Pure; tested
// in test/isf.test.ts. The node is nodes/isf.ts.

export type IsfInput = {
  name: string
  type: 'float' | 'long' | 'bool' | 'event' | 'color' | 'point2D' | 'image' | 'audio' | 'audioFFT'
  def: any
  min?: any
  max?: any
  labels?: string[]
  values?: number[]
}
export type IsfPass = { target?: string; persistent: boolean; float: boolean; width?: string; height?: string }
export type Isf = { description: string; credit: string; inputs: IsfInput[]; passes: IsfPass[]; imported: Record<string, string>; code: string }

/** Read an ISF file: its header and its code (without the header). Throws if it isn't one. */
export function parseIsf(src: string): Isf {
  const m = /^\s*\/\*([\s\S]*?)\*\//.exec(src)
  if (!m) throw new Error('no ISF header (a /* { … } */ comment at the top)')
  let meta: any
  try {
    meta = JSON.parse(m[1].trim().replace(/,\s*([}\]])/g, '$1')) // trailing commas are common in the wild
  } catch (e) {
    throw new Error(`the ISF header isn't valid JSON: ${(e as Error).message}`)
  }
  const num = (v: any, d: number) => (typeof v === 'number' ? v : typeof v === 'boolean' ? Number(v) : d)
  const inputs: IsfInput[] = (meta.INPUTS ?? []).filter((i: any) => i?.NAME && i?.TYPE).map((i: any) => {
    const type = i.TYPE
    const base = { name: String(i.NAME), type, def: i.DEFAULT, min: i.MIN, max: i.MAX }
    if (type === 'float') return { ...base, def: num(i.DEFAULT, num(i.MIN, 0)), min: num(i.MIN, 0), max: num(i.MAX, 1) }
    if (type === 'long') {
      const values: number[] = Array.isArray(i.VALUES) ? i.VALUES.map(Number) : []
      const labels: string[] = Array.isArray(i.LABELS) ? i.LABELS.map(String) : values.map(String)
      return { ...base, values, labels, def: num(i.DEFAULT, values[0] ?? num(i.MIN, 0)), min: num(i.MIN, values.length ? Math.min(...values) : 0), max: num(i.MAX, values.length ? Math.max(...values) : 1) }
    }
    if (type === 'bool' || type === 'event') return { ...base, def: num(i.DEFAULT, 0) }
    if (type === 'color') return { ...base, def: Array.isArray(i.DEFAULT) ? i.DEFAULT : [1, 1, 1, 1] }
    if (type === 'point2D') return { ...base, def: Array.isArray(i.DEFAULT) ? i.DEFAULT : [0, 0], min: i.MIN, max: i.MAX }
    return base
  })
  const passes: IsfPass[] = (meta.PASSES?.length ? meta.PASSES : [{}]).map((p: any) => ({
    target: p.TARGET || undefined,
    persistent: !!p.PERSISTENT,
    float: !!p.FLOAT,
    width: p.WIDTH != null ? String(p.WIDTH) : undefined,
    height: p.HEIGHT != null ? String(p.HEIGHT) : undefined
  }))
  const imported: Record<string, string> = {}
  const imp = meta.IMPORTED ?? {}
  if (Array.isArray(imp)) for (const x of imp) x?.NAME && x?.PATH && (imported[x.NAME] = x.PATH) // ISF v1: a list
  else for (const [k, v] of Object.entries<any>(imp)) if (v?.PATH) imported[k] = v.PATH
  return { description: String(meta.DESCRIPTION ?? ''), credit: String(meta.CREDIT ?? ''), inputs, passes, imported, code: src.slice(m.index + m[0].length) }
}

/** Replace every call `name(...)` in `src` by fn(its arguments), with nested brackets handled. */
function expand(src: string, name: string, fn: (args: string[]) => string) {
  const re = new RegExp(`\\b${name}\\s*\\(`, 'g')
  let out = '', i = 0, m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    const args: string[] = []
    let depth = 1, j = re.lastIndex, start = j
    for (; j < src.length; j++) {
      const c = src[j]
      if (c === '(') depth++
      else if (c === ')' && !--depth) break
      else if (c === ',' && depth === 1) args.push(src.slice(start, j)), (start = j + 1)
    }
    args.push(src.slice(start, j))
    out += src.slice(i, m.index) + fn(args.map((a) => a.trim()))
    re.lastIndex = i = j + 1
  }
  return out + src.slice(i)
}

const UNIFORM_TYPE: Record<string, string> = { float: 'float', long: 'int', bool: 'bool', event: 'bool', color: 'vec4', point2D: 'vec2' }

/** The image-like names a shader can sample: image inputs, pass targets and imported images (each has a size uniform). */
export const isfImages = (isf: Isf) => [...isf.inputs.filter((i) => i.type === 'image').map((i) => i.name), ...new Set(isf.passes.map((p) => p.target).filter(Boolean)), ...Object.keys(isf.imported)]

// built-ins WebGL 2 won't let a shader declare again (desktop GL, where most ISF files were written, does)
const BUILTINS = ['round', 'sign', 'trunc', 'roundEven', 'isnan', 'isinf', 'modf', 'inverse', 'transpose', 'determinant', 'outerProduct', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh']
const TYPE = '(?:float|int|bool|vec[234]|ivec[234]|bvec[234]|mat[234])'

/** ISF names to GLSL, and the desktop-GLSL habits WebGL 2 refuses fixed: built-in names redeclared, globals set from uniforms. */
function translate(code: string) {
  code = code.replace(/^\s*varying\s+\w+\s+(?:isf|vv)_FragNormCoord\s*;/gm, '')
  for (let k = 0; k < 4; k++) { // a few rounds: calls nested in arguments
    code = expand(code, 'IMG_SIZE', ([i]) => `_${i}_imgSize`)
    code = expand(code, 'IMG_PIXEL', ([i, c]) => `texture2D(${i}, (${c}) / _${i}_imgSize)`)
    code = expand(code, 'IMG_NORM_PIXEL', ([i, c]) => `texture2D(${i}, ${c})`)
    code = expand(code, 'IMG_THIS_PIXEL', ([i]) => `texture2D(${i}, isf_FragNormCoord)`)
    code = expand(code, 'IMG_THIS_NORM_PIXEL', ([i]) => `texture2D(${i}, isf_FragNormCoord)`)
  }
  for (const b of BUILTINS) if (new RegExp(`^\\s*(?:(?:highp|mediump|lowp)\\s+)?(?:${TYPE}|void)\\s+${b}\\s*\\(`, 'm').test(code)) code = code.replace(new RegExp(`\\b${b}\\s*\\(`, 'g'), `isf_${b}(`)
  // a global given a value that isn't constant ("float t = TIME * 2.0;"): declared there, set at the start of main()
  const init: string[] = []
  let depth = 0
  code = code
    .split('\n')
    .map((line) => {
      const m = depth === 0 ? new RegExp(`^(\\s*(?:(?:highp|mediump|lowp)\\s+)?${TYPE}\\s+(\\w+))\\s*=\\s*([^;]+);\\s*(//.*)?$`).exec(line) : null
      for (const ch of line.replace(/\/\/.*$/, '')) depth += ch === '{' ? 1 : ch === '}' ? -1 : 0
      if (!m) return line
      init.push(`${m[2]} = ${m[3]};`)
      return `${m[1]};`
    })
    .join('\n')
  if (init.length) code = code.replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/, (s) => `${s}\n${init.join('\n')}\n`)
  return code
}

/** Uniforms for every input, and ISF's built-ins, as both of its shaders see them. */
function declarations(isf: Isf) {
  const images = [...isfImages(isf), ...isf.inputs.filter((i) => i.type === 'audio' || i.type === 'audioFFT').map((i) => i.name)]
  return [
    'varying vec2 isf_FragNormCoord;',
    '#define vv_FragNormCoord isf_FragNormCoord',
    'uniform vec2 RENDERSIZE;',
    'uniform float TIME, TIMEDELTA;',
    'uniform int FRAMEINDEX, PASSINDEX;',
    'uniform vec4 DATE;',
    ...isf.inputs.filter((i) => UNIFORM_TYPE[i.type]).map((i) => `uniform ${UNIFORM_TYPE[i.type]} ${i.name};`),
    ...images.flatMap((n) => [`uniform sampler2D ${n};`, `uniform vec2 _${n}_imgSize;`, `uniform vec4 _${n}_imgRect;`]) // _imgRect: ISF v1
  ].join('\n')
}

/** The fragment shader for three.js. */
export const isfFragment = (isf: Isf) => declarations(isf) + '\n#line 1\n' + translate(isf.code)

/** The vertex shader: the file's own .vs if it has one (it calls isf_vertShaderInit(), then sets its own varyings), else the plain one. */
export function isfVertex(isf: Isf, vs?: string) {
  const init = 'void isf_vertShaderInit() { gl_Position = vec4(position.xy, 0.0, 1.0); isf_FragNormCoord = uv; }\n#define vv_vertShaderInit isf_vertShaderInit\n'
  return declarations(isf) + '\n' + init + (vs ? '#line 1\n' + translate(vs) : 'void main() { isf_vertShaderInit(); }')
}

/**
 * A pass's WIDTH / HEIGHT: an expression of $WIDTH, $HEIGHT and $input values (e.g. "$WIDTH / 2", "floor($HEIGHT * $scale)").
 * Only numbers, + - * / ( ) and a few maths functions are evaluated; anything else falls back to `full`.
 */
export function passSize(expr: string | undefined, vars: Record<string, number>, full: number) {
  if (!expr) return full
  const e = expr.replace(/\$(\w+)/g, (_, k) => String(vars[k] ?? 0))
  if (!/^(?:[\d.+\-*/(),\s]|max|min|floor|ceil|round|abs|pow|sqrt)*$/.test(e)) return full
  try {
    const v = new Function('max', 'min', 'floor', 'ceil', 'round', 'abs', 'pow', 'sqrt', `return (${e})`)(Math.max, Math.min, Math.floor, Math.ceil, Math.round, Math.abs, Math.pow, Math.sqrt)
    return Number.isFinite(v) && v >= 1 ? Math.min(8192, Math.round(v)) : full
  } catch {
    return full
  }
}
