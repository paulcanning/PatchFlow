import { describe, expect, it } from 'vitest'
import { adaptTransition } from '../src/renderer/engine/glt'
import { GL_TRANSITIONS } from '../src/renderer/nodes/gl-transitions'

describe('gl-transitions adapter', () => {
  const src = `// Author: someone
uniform float strength; // = 0.4
uniform vec4 color; // = vec4(0.0)
const float PI = 3.14, k = 2.0;
#define SCALE 2.0
float rand(vec2 co) { return fract(sin(dot(co.xy, vec2(12.9, 78.2))) * 43758.5); }
/* a block comment mentioning mix (it */
vec4 transition(vec2 uv) {
  float strength = strength * PI * k; // local shadows the setting
  return mix(getFromColor(uv), getToColor(uv.yx), progress * ratio * SCALE) * color.x + rand(uv);
}`
  const out = adaptTransition(src, { strength: { type: 'float', default: 0.4 }, color: { type: 'vec4', default: [1, 0, 0, 1] } }, 'g_')
  it('turns settings into constants and prefixes what it declares, leaving builtins and swizzles alone', () => {
    expect(out).toContain('const float g_strength = 0.4;')
    expect(out).toContain('const vec4 g_color = vec4(1.0, 0.0, 0.0, 1.0);')
    expect(out).toContain('vec4 g_transition(vec2 uv)')
    expect(out).toContain('float g_rand(vec2 co)')
    for (const n of ['g_PI', 'g_k', '#define g_SCALE']) expect(out).toContain(n)
    expect(out).toContain('g_color.x') // its own name before a swizzle is renamed, the swizzle isn't
    expect(out).toContain('co.xy')
    expect(out).toContain('mix(gltFrom(uv), gltTo(uv.yx), gltP * gltR * g_SCALE)')
    expect(out).not.toMatch(/uniform|getFromColor|progress|\/\/|\/\*/)
  })
  it('every bundled transition has its entry point and no leftover inputs', () => {
    for (const t of GL_TRANSITIONS) {
      const a = adaptTransition(t.glsl, t.params, 'g_')
      expect(a, t.name).toMatch(/vec4\s+g_transition\s*\(/)
      expect(a, t.name).not.toMatch(/\buniform\b|getFromColor|getToColor/)
    }
  })
})
