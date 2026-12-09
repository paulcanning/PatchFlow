import { describe, expect, it } from 'vitest'
import { isfFragment, isfImages, isfVertex, parseIsf, passSize } from '../src/renderer/engine/isf'

const FILE = `/*{
  "DESCRIPTION": "test",
  "CREDIT": "me",
  "ISFVSN": "2",
  "INPUTS": [
    { "NAME": "inputImage", "TYPE": "image" },
    { "NAME": "amount", "TYPE": "float", "DEFAULT": 0.5, "MIN": 0, "MAX": 2 },
    { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["a", "b", "c"], "DEFAULT": 1 },
    { "NAME": "flip", "TYPE": "bool", "DEFAULT": true },
    { "NAME": "tint", "TYPE": "color", "DEFAULT": [1, 0.5, 0, 1] },
    { "NAME": "centre", "TYPE": "point2D", "DEFAULT": [0.5, 0.5] },
  ],
  "PASSES": [ { "TARGET": "buf", "PERSISTENT": true, "WIDTH": "$WIDTH / 2" }, {} ],
  "IMPORTED": { "noiseTex": { "PATH": "noise.png" } }
}*/
varying vec2 isf_FragNormCoord;
void main() {
  vec4 a = IMG_PIXEL(inputImage, gl_FragCoord.xy + vec2(IMG_SIZE(buf).x, 0.0));
  vec4 b = IMG_NORM_PIXEL(buf, mod(isf_FragNormCoord + vec2(TIME), 1.0));
  gl_FragColor = mix(a, b, amount) + IMG_THIS_PIXEL(noiseTex);
}`

describe('ISF', () => {
  const isf = parseIsf(FILE)
  it('reads the header (trailing commas and all)', () => {
    expect(isf.description).toBe('test')
    expect(isf.inputs.map((i) => i.name)).toEqual(['inputImage', 'amount', 'mode', 'flip', 'tint', 'centre'])
    expect(isf.inputs[1]).toMatchObject({ def: 0.5, min: 0, max: 2 })
    expect(isf.inputs[2]).toMatchObject({ labels: ['a', 'b', 'c'], values: [0, 1, 2], def: 1 })
    expect(isf.inputs[3].def).toBe(1)
    expect(isf.passes).toEqual([{ target: 'buf', persistent: true, float: false, width: '$WIDTH / 2', height: undefined }, { target: undefined, persistent: false, float: false, width: undefined, height: undefined }])
    expect(isf.imported).toEqual({ noiseTex: 'noise.png' })
    expect(isfImages(isf)).toEqual(['inputImage', 'buf', 'noiseTex'])
  })
  it('turns ISF names into GLSL, nested calls included', () => {
    const f = isfFragment(isf)
    expect(f).toContain('uniform float amount;')
    expect(f).toContain('uniform int mode;')
    expect(f).toContain('uniform bool flip;')
    expect(f).toContain('uniform vec4 tint;')
    expect(f).toContain('uniform vec2 centre;')
    expect(f).toContain('uniform sampler2D buf;')
    expect(f).toContain('texture2D(inputImage, (gl_FragCoord.xy + vec2(_buf_imgSize.x, 0.0)) / _inputImage_imgSize)')
    expect(f).toContain('texture2D(buf, mod(isf_FragNormCoord + vec2(TIME), 1.0))')
    expect(f).toContain('texture2D(noiseTex, isf_FragNormCoord)')
    expect(f).not.toMatch(/IMG_/)
    expect(f.match(/varying vec2 isf_FragNormCoord;/g)).toHaveLength(1) // the file's own declaration goes, ours stays
  })
  it('fixes what WebGL 2 refuses: built-in names redeclared, globals set from uniforms', () => {
    const f = isfFragment(parseIsf(`/*{ "INPUTS": [] }*/
float sign(vec2 a, vec2 b) { return a.x - b.x; }
vec2 centre = RENDERSIZE * 0.5; // set from a uniform
const float K = 2.0;
void main() {
  gl_FragColor = vec4(sign(centre, vec2(K)));
}`))
    expect(f).toContain('float isf_sign(vec2 a, vec2 b)')
    expect(f).toContain('vec4(isf_sign(centre, vec2(K)))')
    expect(f).toMatch(/^vec2 centre;$/m)
    expect(f).toMatch(/void main\(\) \{\ncentre = RENDERSIZE \* 0.5;/)
    expect(f).toContain('const float K = 2.0;')
  })
  it("uses the file's vertex shader when it has one", () => {
    const isf = parseIsf('/*{}*/ void main() {}')
    expect(isfVertex(isf)).toContain('void main() { isf_vertShaderInit(); }')
    const v = isfVertex(isf, 'varying vec2 left;\nvoid main() { vv_vertShaderInit(); left = isf_FragNormCoord - vec2(1.0 / RENDERSIZE.x, 0.0); }')
    expect(v).toContain('isf_FragNormCoord = uv;')
    expect(v).toContain('left = isf_FragNormCoord')
  })
  it('refuses a file without a header', () => {
    expect(() => parseIsf('void main() {}')).toThrow(/header/)
    expect(() => parseIsf('/* not json */ void main() {}')).toThrow(/JSON/)
  })
  it('works out pass sizes, and evaluates nothing but arithmetic', () => {
    expect(passSize('$WIDTH / 2', { WIDTH: 1920, HEIGHT: 1080 }, 1920)).toBe(960)
    expect(passSize('floor($HEIGHT * $scale)', { WIDTH: 1920, HEIGHT: 1080, scale: 0.25 }, 1080)).toBe(270)
    expect(passSize(undefined, {}, 1080)).toBe(1080)
    expect(passSize('alert(1)', {}, 1080)).toBe(1080)
    expect(passSize('this.constructor', {}, 1080)).toBe(1080)
  })
})
