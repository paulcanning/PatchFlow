// gl-transitions (github.com/gl-transitions/gl-transitions) adapter (pure; tested in test/glt.test.ts).
// A gl-transition is GLSL with `vec4 transition(vec2 uv)` that reads getFromColor(uv) / getToColor(uv), `progress` and
// `ratio`, and declares its settings as uniforms. Many share one shader here, so each one's settings become constants
// (their defaults) and everything it declares at the top level gets its own prefix, so no two clash.

export type GltParam = { type: string; default: any }

const TYPES = 'float|int|bool|vec[234]|ivec[234]|bvec[234]|mat[234]|void'

/** A GLSL literal for a default value. */
function literal(type: string, v: any): string {
  const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : String(x))
  if (type === 'float') return f(Number(v))
  if (type === 'int') return String(Math.round(Number(v)))
  if (type === 'bool') return v ? 'true' : 'false'
  const vals = Array.isArray(v) ? v : [v]
  if (/^ivec/.test(type)) return `${type}(${vals.map((x) => Math.round(x)).join(', ')})`
  if (/^bvec/.test(type)) return `${type}(${vals.map((x) => (x ? 'true' : 'false')).join(', ')})`
  return `${type}(${vals.map(f).join(', ')})`
}

/**
 * `glsl` rewritten so its entry point is `vec4 <prefix>transition(vec2 uv)`, reading gltFrom(uv) / gltTo(uv) (define them: the two pictures) and the globals
 * gltP (progress) and gltR (aspect ratio), its settings fixed at `params`' defaults.
 */
export function adaptTransition(glsl: string, params: Record<string, GltParam>, prefix: string) {
  let src = glsl
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '') // comments (the original, credits and all, is kept in gl-transitions.ts)
    .replace(/^\s*precision\s+\w+\s+\w+\s*;/gm, '')
    .replace(/^\s*#ifdef GL_ES[\s\S]*?#endif/gm, '')
    .replace(/^\s*uniform\s+[^;]+;.*$/gm, '') // settings: constants below
  const consts = Object.entries(params).map(([k, p]) => `const ${p.type} ${k} = ${literal(p.type, p.default)};`)
  src = consts.join('\n') + '\n' + src
  // names declared at the top level (functions, constants, globals, macros, structs), found outside any braces
  const names = new Set<string>()
  let depth = 0
  for (const line of src.split('\n')) {
    if (depth === 0) {
      const d = new RegExp(`^\\s*(?:const\\s+|highp\\s+|mediump\\s+|lowp\\s+)*(?:${TYPES}|\\w+)\\s+(\\w+)\\s*[(=;\\[]`).exec(line)
      if (d && !/^(return|else)$/.test(d[1])) names.add(d[1])
      const m = /^\s*#define\s+(\w+)/.exec(line) ?? /^\s*struct\s+(\w+)/.exec(line)
      if (m) names.add(m[1])
      // more names after commas in a declaration: const float a = 1.0, b = 2.0;
      if (d && !line.includes('(')) for (const x of line.matchAll(/,\s*(\w+)\s*(?==|;|,)/g)) names.add(x[1])
    }
    for (const ch of line) depth += ch === '{' ? 1 : ch === '}' ? -1 : 0
  }
  for (const n of names) src = src.replace(new RegExp(`(?<![.\\w])${n}\\b`, 'g'), prefix + n)
  return src.replace(/(?<![.\w])getFromColor\b/g, 'gltFrom').replace(/(?<![.\w])getToColor\b/g, 'gltTo').replace(/(?<![.\w])progress\b/g, 'gltP').replace(/(?<![.\w])ratio\b/g, 'gltR')
}
