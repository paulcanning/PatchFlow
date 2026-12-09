import * as THREE from 'three'
import { COMMON, VERT, black, clock, freeTarget, globals, makeTarget, pass, passLayer, res } from '../engine/gl'
import { type ShaderDef, defineShaderNode, register, shaderNode } from '../engine/node'
import { Edge } from '../engine/signal'

// Every effect: texture `src` in, texture out. Uniform names = param / combo names.
const S = ['src']
// map centred, aspect-corrected coords back to uv
const UV = 'vec2 toUv(vec2 p) { return p / vec2(aspect(), 1.0) * 0.5 + 0.5; }\nvec2 mirrorUv(vec2 uv) { return 1.0 - abs(1.0 - mod(uv, 2.0)); }\n'

defineShaderNode({
  type: 'effects/Aberration',
  textures: S,
  params: { amount: [0.01, 0, 0.1], angle: [0, 0, 1] },
  combos: { mode: ['radial', 'linear'] },
  frag: /* glsl */ `
void main() {
  vec2 d = mode < 0.5 ? (vUv - 0.5) * amount * 2.0 : vec2(cos(angle * 2.0 * PI), sin(angle * 2.0 * PI)) * amount;
  vec4 c = texture2D(src, vUv);
  gl_FragColor = vec4(texture2D(src, vUv + d).r, c.g, texture2D(src, vUv - d).b, c.a);
}`
})

defineShaderNode({
  type: 'effects/Trails',
  textures: S,
  params: { decay: [0.9, 0, 0.99], zoom: [1, 0.9, 1.1], rotate: [0, -0.05, 0.05], hueShift: [0, 0, 0.1] },
  feedback: true,
  frag: /* glsl */ `
void main() {
  vec2 p = (vUv - 0.5) * vec2(aspect(), 1.0);
  p = rot(rotate) * p / zoom;
  vec2 uv = p / vec2(aspect(), 1.0) + 0.5;
  vec4 prev = (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? vec4(0) : texture2D(uPrev, uv);
  if (hueShift > 0.0) { vec3 h = rgb2hsv(prev.rgb); prev.rgb = hsv(h.x + hueShift, h.y, h.z); }
  gl_FragColor = max(texture2D(src, vUv), prev * clamp(decay, 0.0, 0.995));
}`
})

// Glow: threshold into a mipmapped target, then sum blurred mip levels (cheap wide bloom, 2 passes)
defineShaderNode({
  type: 'effects/Glow',
  textures: S,
  params: { intensity: [1, 0, 4], threshold: [0.4, 0, 1], radius: [7, 1, 10, 1] },
  frag: [
    { mips: true, frag: 'void main() { vec4 c = texture2D(src, vUv); gl_FragColor = vec4(max(c.rgb - threshold, 0.0), 1.0); }' },
    {
      frag: /* glsl */ `
void main() {
  vec3 g = vec3(0);
  for (int i = 1; i <= 10; i++) {
    float l = float(i);
    if (l > radius) break;
    vec2 o = exp2(l) / uRes;
    g += (textureLod(uPass0, vUv, l) * 2.0 + textureLod(uPass0, vUv + o, l) + textureLod(uPass0, vUv - o, l)
        + textureLod(uPass0, vUv + vec2(o.x, -o.y), l) + textureLod(uPass0, vUv - vec2(o.x, -o.y), l)).rgb / 6.0 * l; // wider levels weigh more
  }
  vec4 c = texture2D(src, vUv);
  gl_FragColor = vec4(c.rgb + g * intensity / radius, c.a);
}`
    }
  ]
})

// shortcut: curl-noise advection of the previous frame, not a Navier-Stokes solver; upgrade to stable-fluids if it looks too uniform
defineShaderNode({
  type: 'effects/Fluid',
  textures: S,
  params: { strength: [0.5, 0, 2], scale: [3, 0.5, 10], decay: [0.97, 0.8, 0.999], speed: [0.2, 0, 2] },
  feedback: true,
  frag: /* glsl */ `
vec2 curl(vec2 p) {
  float e = 0.05;
  return vec2(noise(p + vec2(0, e)) - noise(p - vec2(0, e)), noise(p - vec2(e, 0)) - noise(p + vec2(e, 0))) / (2.0 * e);
}
void main() {
  vec2 p = vUv * scale * vec2(aspect(), 1.0);
  float t = uTime * speed;
  vec2 v = curl(p + t) + 0.5 * curl(p * 2.1 - t * 1.3);
  vec4 prev = texture2D(uPrev, vUv - v * strength * 0.003);
  gl_FragColor = max(texture2D(src, vUv), prev * decay);
}`
})

defineShaderNode({
  type: 'effects/Glitch',
  textures: S,
  params: { amount: [0.3, 0, 1], blocks: [16, 2, 64, 1], speed: [10, 0, 30] },
  frag: /* glsl */ `
void main() {
  float t = floor(uTime * speed);
  vec2 b = floor(vUv * vec2(blocks, blocks * 0.5));
  float on = step(1.0 - amount * 0.5, hash(b + t));
  float row = hash(vec2(floor(vUv.y * blocks * 2.0), t));
  vec2 uv = vUv;
  uv.x += on * (hash(b * 1.7 + t) - 0.5) * 0.2 * amount + step(1.0 - amount * 0.3, row) * (row - 0.5) * 0.1;
  float split = amount * 0.02 * (on + 0.2);
  vec4 c = texture2D(src, uv);
  c.r = texture2D(src, uv + vec2(split, 0)).r;
  c.b = texture2D(src, uv - vec2(split, 0)).b;
  if (on > 0.5 && hash(b + t + 3.0) > 0.8) c.rgb = 1.0 - c.rgb;
  gl_FragColor = c;
}`
})

defineShaderNode({
  type: 'effects/Noise',
  textures: S,
  params: { amount: [0.2, 0, 1], scale: [1, 0.1, 10], speed: [1, 0, 10] },
  combos: { mode: ['grain', 'static', 'colour', 'smooth'] },
  frag: /* glsl */ `
void main() {
  vec4 c = texture2D(src, vUv);
  vec2 p = floor(vUv * uRes / (scale * 2.0));
  float t = floor(uTime * 24.0 * speed);
  float n = hash(p + t);
  if (mode < 0.5) c.rgb += (n - 0.5) * amount;
  else if (mode < 1.5) c.rgb = mix(c.rgb, vec3(n), amount);
  else if (mode < 2.5) c.rgb += (vec3(n, hash(p + t + 1.3), hash(p + t + 2.7)) - 0.5) * amount;
  else c.rgb *= 1.0 - amount + amount * 2.0 * noise(vUv * scale * 8.0 * vec2(aspect(), 1.0) + uTime * speed);
  gl_FragColor = c;
}`
})

defineShaderNode({
  type: 'effects/Displace',
  textures: ['src', 'map'],
  params: { amount: [0.05, 0, 0.5] },
  combos: { mode: ['luma', 'red-green'] },
  frag: /* glsl */ `
void main() {
  vec4 m = texture2D(map, vUv);
  float l = luma(m.rgb);
  vec2 d = mode < 0.5 ? vec2(cos(l * 2.0 * PI), sin(l * 2.0 * PI)) * l : m.rg - 0.5;
  gl_FragColor = texture2D(src, vUv + d * amount);
}`
})

defineShaderNode({
  type: 'effects/Kaleidoscope',
  textures: S,
  params: { segments: [6, 2, 16, 1], rotation: [0, 0, 1], zoom: [1, 0.2, 4], spin: [0, -1, 1] },
  frag:
    UV +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv) / zoom;
  float s = 2.0 * PI / floor(segments), a = mod(atan(p.y, p.x) + (rotation + spin * uTime) * 2.0 * PI, s);
  a = abs(a - s * 0.5);
  gl_FragColor = texture2D(src, mirrorUv(toUv(vec2(cos(a), sin(a)) * length(p))));
}`
})

defineShaderNode({
  type: 'effects/Twirl',
  textures: S,
  params: { amount: [1, -10, 10], radius: [0.8, 0.05, 2] },
  frag:
    UV +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  float k = smoothstep(radius, 0.0, length(p));
  gl_FragColor = texture2D(src, toUv(rot(amount * k * k) * p));
}`
})

defineShaderNode({
  type: 'effects/Ripple',
  textures: S,
  params: { amount: [0.02, 0, 0.2], freq: [20, 1, 80], speed: [2, -10, 10] },
  combos: { mode: ['radial', 'horizontal', 'vertical'] },
  frag: /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  float ph = uTime * speed;
  vec2 d = mode < 0.5 ? normalize(p + 1e-5) * sin(length(p) * freq - ph)
         : mode < 1.5 ? vec2(sin(vUv.y * freq - ph), 0) : vec2(0, sin(vUv.x * freq - ph));
  gl_FragColor = texture2D(src, vUv + d * amount);
}`
})

// Outline of whatever's in the image (alpha or brightness changes), so effects can follow a stencil's path
defineShaderNode({
  type: 'effects/Edges',
  textures: S,
  params: { width: [2, 0.5, 10], strength: [1, 0, 4] },
  combos: { colour: ['white', 'source'] },
  frag: /* glsl */ `
float v(vec2 uv) { vec4 c = texture2D(src, uv); return luma(c.rgb) + c.a; }
void main() {
  vec2 o = width / uRes;
  float tl = v(vUv + vec2(-o.x, o.y)), t = v(vUv + vec2(0, o.y)), tr = v(vUv + o), l = v(vUv - vec2(o.x, 0));
  float r = v(vUv + vec2(o.x, 0)), bl = v(vUv - o), b = v(vUv - vec2(0, o.y)), br = v(vUv + vec2(o.x, -o.y));
  vec2 g = vec2(tr + 2.0 * r + br - tl - 2.0 * l - bl, tl + 2.0 * t + tr - bl - 2.0 * b - br);
  float e = clamp(length(g) * 0.25 * strength, 0.0, 1.0);
  vec4 m = max(max(texture2D(src, vUv + vec2(o.x, 0)), texture2D(src, vUv - vec2(o.x, 0))), max(texture2D(src, vUv + vec2(0, o.y)), texture2D(src, vUv - vec2(0, o.y))));
  vec3 col = colour < 0.5 ? vec3(1) : m.rgb / max(m.a, 1e-3);
  gl_FragColor = vec4(col * e, e);
}`
})

defineShaderNode({
  type: 'effects/Pixelate',
  textures: S,
  params: { cells: [8, 1, 128, 1] },
  frag: 'void main() { vec2 c = max(cells, 1.0) / uRes; gl_FragColor = texture2D(src, (floor(vUv / c) + 0.5) * c); }'
})

defineShaderNode({
  type: 'effects/Mirror',
  textures: S,
  combos: { mode: ['left to right', 'right to left', 'top to bottom', 'bottom to top', 'quad'] },
  frag: /* glsl */ `
void main() {
  vec2 uv = vUv;
  if (mode < 0.5 || mode > 3.5) uv.x = 0.5 - abs(uv.x - 0.5);
  else if (mode < 1.5) uv.x = 0.5 + abs(uv.x - 0.5);
  if (mode > 1.5 && mode < 2.5) uv.y = 0.5 + abs(uv.y - 0.5);
  else if (mode > 2.5) uv.y = 0.5 - abs(uv.y - 0.5);
  gl_FragColor = texture2D(src, uv);
}`
})

defineShaderNode({
  type: 'effects/Colour',
  textures: S,
  params: { hue: [0, -1, 1], saturation: [1, 0, 3], brightness: [1, 0, 3], contrast: [1, 0, 3], invert: [0, 0, 1] },
  frag: /* glsl */ `
void main() {
  vec4 c = texture2D(src, vUv);
  vec3 h = rgb2hsv(c.rgb);
  vec3 r = hsv(h.x + hue, h.y * saturation, h.z * brightness);
  r = (r - 0.5) * contrast + 0.5;
  gl_FragColor = vec4(mix(r, 1.0 - r, invert), c.a);
}`
})

defineShaderNode({
  type: 'effects/Transform',
  textures: S,
  params: { scale: [1, 0.1, 5], rotate: [0, -1, 1], x: [0, -1, 1], y: [0, -1, 1], spin: [0, -2, 2] },
  combos: { wrap: ['none', 'repeat', 'mirror', 'clamp'] },
  frag:
    UV +
    /* glsl */ `
void main() {
  vec2 p = rot((rotate + spin * uTime) * 2.0 * PI) * (cuv(vUv) - vec2(x * aspect(), y)) / max(scale, 0.001);
  vec2 uv = toUv(p);
  if (wrap < 0.5 && (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0)) { gl_FragColor = vec4(0); return; }
  gl_FragColor = texture2D(src, wrap < 1.5 ? fract(uv) : wrap < 2.5 ? mirrorUv(uv) : clamp(uv, 0.0, 1.0));
}`
})

// ---------------------------------------------------------------------------------------------------------------
// More effects

// Blur: gaussian via a mipmapped copy (wide and cheap), or zoom / spin / motion along a direction
defineShaderNode({
  type: 'effects/Blur',
  textures: S,
  params: { amount: [0.3, 0, 1], angle: [0, 0, 1] },
  combos: { mode: ['gaussian', 'zoom', 'spin', 'motion'] },
  frag: [
    { mips: true, frag: 'void main() { gl_FragColor = texture2D(src, vUv); }' },
    {
      frag: /* glsl */ `
void main() {
  vec4 c = vec4(0);
  if (mode < 0.5) {
    float l = amount * 9.0; // up to ~500 px
    vec2 o = exp2(l) / uRes * 0.5;
    c = (textureLod(uPass0, vUv, l) * 2.0 + textureLod(uPass0, vUv + o, l) + textureLod(uPass0, vUv - o, l)
       + textureLod(uPass0, vUv + vec2(o.x, -o.y), l) + textureLod(uPass0, vUv - vec2(o.x, -o.y), l)) / 6.0;
  } else {
    for (int i = 0; i < 24; i++) {
      float t = (float(i) / 23.0 - 0.5) * amount;
      vec2 uv = vUv;
      if (mode < 1.5) uv = 0.5 + (vUv - 0.5) * (1.0 - t * 0.5);
      else if (mode < 2.5) uv = toUv(rot(t * 1.5) * cuv(vUv));
      else uv = vUv + vec2(cos(angle * 2.0 * PI), sin(angle * 2.0 * PI)) * t * 0.15;
      c += texture2D(src, uv);
    }
    c /= 24.0;
  }
  gl_FragColor = c;
}`.replace('void main', UV + 'void main')
    }
  ]
})

// Strobe: free-running at `rate` flashes / s, or fire from a wire into `trigger` (e.g. Audio In beat)
defineShaderNode({
  type: 'effects/Strobe',
  textures: S,
  params: { amount: [1, 0, 1], rate: [0, 0, 20], duty: [0.3, 0.05, 1], trigger: [0, 0, 1] },
  combos: { mode: ['white', 'black', 'invert', 'colour cycle'] },
  frag: /* glsl */ `
void main() {
  vec4 c = texture2D(src, vUv);
  float on = max(step(0.5, trigger), rate > 0.0 ? step(fract(uTime * rate), duty) : 0.0) * amount;
  vec3 f = mode < 0.5 ? vec3(1) : mode < 1.5 ? vec3(0) : mode < 2.5 ? 1.0 - c.rgb : hsv(fract(uTime * 0.7), 1.0, 1.0);
  gl_FragColor = vec4(mix(c.rgb, f, on), max(c.a, on * step(mode, 0.5)));
}`
})

// Polar: wrap the image into a ring / unwrap it, or fly down an infinite tunnel of it
defineShaderNode({
  type: 'effects/Polar',
  textures: S,
  params: { zoom: [1, 0.2, 4], twist: [0, -2, 2], speed: [0.3, -3, 3], repeat: [1, 1, 8, 1] },
  combos: { mode: ['tunnel', 'to polar', 'from polar'] },
  frag: /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  float r = length(p), a = atan(p.y, p.x) / (2.0 * PI) + 0.5;
  vec2 uv;
  if (mode < 0.5) uv = vec2(a * floor(repeat) + twist * r, zoom * 0.3 / max(r, 1e-3) + uTime * speed);
  else if (mode < 1.5) uv = vec2(a * floor(repeat) + twist * r, r / zoom);
  else { float ang = (vUv.x - 0.5) * 2.0 * PI / floor(repeat) + twist * vUv.y; uv = toUv(vec2(cos(ang), sin(ang)) * vUv.y * zoom); }
  vec4 c = texture2D(src, mode < 1.5 ? fract(uv) : uv);
  if (mode < 0.5) c.rgb *= smoothstep(0.0, 0.35, r); // fade into the distance
  gl_FragColor = c;
}`.replace('void main', UV + 'void main')
})

// Feedback: the previous frame zoomed / turned / drifted / hue-shifted under the new one (the MilkDrop engine)
defineShaderNode({
  type: 'effects/Feedback',
  textures: S,
  params: { decay: [0.92, 0, 0.995], zoom: [1.02, 0.8, 1.2], rotate: [0.01, -0.2, 0.2], x: [0, -0.05, 0.05], y: [0, -0.05, 0.05], hueShift: [0.01, 0, 0.2], gain: [1, 0.5, 1.5] },
  combos: { mode: ['max', 'add', 'over', 'difference'] },
  feedback: true,
  frag: /* glsl */ `
void main() {
  vec2 p = rot(rotate) * (cuv(vUv) - vec2(x, y) * 2.0) / zoom;
  vec2 uv = toUv(p);
  vec4 prev = (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? vec4(0) : texture2D(uPrev, uv);
  vec3 h = rgb2hsv(prev.rgb);
  prev.rgb = hsv(h.x + hueShift, h.y, h.z * gain) * decay;
  prev.a *= decay;
  vec4 c = texture2D(src, vUv);
  gl_FragColor = mode < 0.5 ? max(c, prev) : mode < 1.5 ? min(c + prev, vec4(4.0)) : mode < 2.5 ? c + prev * (1.0 - c.a) : vec4(abs(c.rgb - prev.rgb), max(c.a, prev.a));
}`.replace('void main', UV + 'void main')
})

defineShaderNode({
  type: 'effects/Posterize',
  textures: S,
  params: { levels: [4, 2, 16, 1], gamma: [1, 0.3, 3] },
  frag: 'void main() { vec4 c = texture2D(src, vUv); vec3 g = pow(max(c.rgb, 0.0), vec3(gamma)); gl_FragColor = vec4(pow(floor(g * levels + 0.5) / levels, vec3(1.0 / gamma)), c.a); }'
})

defineShaderNode({
  type: 'effects/Threshold',
  textures: S,
  params: { level: [0.5, 0, 1], soft: [0.02, 0, 0.5] },
  combos: { style: ['white on black', 'black on white', 'keep colour'] }, // ('output' is reserved in GLSL)
  frag: /* glsl */ `
void main() {
  vec4 c = texture2D(src, vUv);
  float m = smoothstep(level - soft - 1e-4, level + soft + 1e-4, luma(c.rgb));
  gl_FragColor = style < 0.5 ? vec4(vec3(m), 1.0) : style < 1.5 ? vec4(vec3(1.0 - m), 1.0) : vec4(c.rgb * m, c.a * m);
}`
})

// Key: make dark/bright (luma) or one colour (chroma) transparent, e.g. a green screen or a black video background
defineShaderNode({
  type: 'effects/Key',
  textures: S,
  params: { level: [0.1, 0, 1], soft: [0.05, 0, 0.5], hue: [0.33, 0, 1], tolerance: [0.1, 0, 0.5] },
  combos: { mode: ['luma (remove dark)', 'luma (remove bright)', 'chroma (remove hue)'] },
  frag: /* glsl */ `
void main() {
  vec4 c = texture2D(src, vUv);
  float l = luma(c.rgb), k;
  if (mode < 0.5) k = smoothstep(level - soft, level + soft, l);
  else if (mode < 1.5) k = 1.0 - smoothstep(level - soft, level + soft, l);
  else { vec3 h = rgb2hsv(c.rgb); float d = abs(fract(h.x - hue + 0.5) - 0.5); k = mix(1.0, smoothstep(tolerance, tolerance + soft + 1e-4, d), smoothstep(0.1, 0.25, h.y)); }
  gl_FragColor = c * k; // premultiplied: colour and alpha go together
}`
})

defineShaderNode({
  type: 'effects/Vignette',
  textures: S,
  params: { amount: [0.6, 0, 1], size: [0.7, 0.1, 1.5], soft: [0.5, 0.01, 1] },
  frag: 'void main() { vec4 c = texture2D(src, vUv); float v = smoothstep(size, size - soft, length(cuv(vUv) / vec2(aspect(), 1.0))); gl_FragColor = vec4(c.rgb * mix(1.0, v, amount), c.a); }'
})

defineShaderNode({
  type: 'effects/Lens',
  textures: S,
  params: { amount: [0.5, -1, 1], zoom: [1, 0.5, 2] },
  frag: 'void main() { vec2 p = cuv(vUv) / vec2(aspect(), 1.0); float r2 = dot(p, p); vec2 uv = p * (1.0 + amount * r2) / zoom * 0.5 + 0.5; gl_FragColor = (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? vec4(0) : texture2D(src, uv); }'
})

// Retro looks
defineShaderNode({
  type: 'effects/CRT',
  textures: S,
  params: { curve: [0.2, 0, 1], scanlines: [0.5, 0, 1], mask: [0.3, 0, 1], lines: [300, 100, 1080, 1] },
  frag: /* glsl */ `
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  p *= 1.0 + curve * 0.25 * dot(p.yx, p.yx);
  vec2 uv = p * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0, 0, 0, 1); return; }
  vec4 c = texture2D(src, uv);
  c.rgb *= 1.0 - scanlines * 0.5 * (0.5 + 0.5 * cos(uv.y * lines * 2.0 * PI));
  float m = mod(floor(vUv.x * uRes.x), 3.0); // aperture-grille stripes
  c.rgb *= mix(vec3(1), vec3(m < 0.5 ? 1.2 : 0.8, m > 0.5 && m < 1.5 ? 1.2 : 0.8, m > 1.5 ? 1.2 : 0.8), mask);
  c.rgb *= smoothstep(1.0, 0.7, max(abs(p.x), abs(p.y)) * (1.0 - 0.1 * curve)) * 0.3 + 0.7;
  gl_FragColor = vec4(c.rgb, 1.0);
}`
})

defineShaderNode({
  type: 'effects/VHS',
  textures: S,
  params: { amount: [0.5, 0, 1], speed: [1, 0, 5] },
  frag: /* glsl */ `
void main() {
  float t = uTime * speed, y = vUv.y;
  float wobble = (noise(vec2(y * 40.0, t * 5.0)) - 0.5) * 0.004 * amount;
  float band = smoothstep(0.03, 0.0, abs(fract(y - t * 0.1) - 0.5)) * amount; // the rolling tracking band
  vec2 uv = vUv + vec2(wobble + band * 0.03 * (hash(vec2(floor(y * 200.0), t)) - 0.5), 0.0);
  float s = 0.004 * amount;
  vec4 c = texture2D(src, uv);
  c.r = texture2D(src, uv + vec2(s, 0)).r;
  c.b = texture2D(src, uv - vec2(s, 0)).b;
  c.rgb = mix(c.rgb, vec3(luma(c.rgb)), 0.25 * amount) + (hash(vUv * uRes + t) - 0.5) * 0.12 * amount + band * 0.3;
  gl_FragColor = c;
}`
})

defineShaderNode({
  type: 'effects/Halftone',
  textures: S,
  params: { size: [10, 3, 60, 1], angle: [0.12, 0, 1] },
  combos: { mode: ['dots', 'lines', 'colour dots'] },
  frag: /* glsl */ `
void main() {
  vec2 px = rot(angle * PI) * (vUv * uRes);
  vec2 cell = (floor(px / size) + 0.5) * size;
  vec2 back = (rot(-angle * PI) * cell) / uRes;
  vec4 c = texture2D(src, back);
  float l = luma(c.rgb), d = mode > 0.5 && mode < 1.5 ? abs(px.y - cell.y) / size * 2.0 : length(px - cell) / size * 2.0;
  float r = mode > 0.5 && mode < 1.5 ? l : sqrt(l) * 1.2;
  float m = 1.0 - smoothstep(r - 0.08, r + 0.08, d);
  gl_FragColor = vec4((mode > 1.5 ? c.rgb / max(l, 0.01) * 0.8 : vec3(1)) * m, 1.0);
}`
})

defineShaderNode({
  type: 'effects/Dither',
  textures: S,
  params: { levels: [2, 2, 8, 1], scale: [2, 1, 8, 1] },
  combos: { colour: ['mono', 'colour'] },
  frag: /* glsl */ `
float bayer(vec2 p) { // standard 4x4 ordered-dither threshold, 0..1
  const float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  ivec2 q = ivec2(mod(floor(p), 4.0));
  return (m[q.x + q.y * 4] + 0.5) / 16.0;
}
void main() {
  vec2 cell = floor(vUv * uRes / scale);
  vec4 c = texture2D(src, (cell + 0.5) * scale / uRes);
  vec3 v = colour < 0.5 ? vec3(luma(c.rgb)) : c.rgb;
  float t = bayer(cell) - 0.5;
  float n = levels - 1.0;
  gl_FragColor = vec4(floor(v * n + 0.5 + t) / n, c.a);
}`
})

// ASCII: each cell becomes the character whose ink matches its brightness
const GLYPHS = ' .:-=+*#%@'
const glyphTex = (() => {
  const c = document.createElement('canvas')
  c.width = GLYPHS.length * 32
  c.height = 32
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 28px ui-monospace, Menlo, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ;[...GLYPHS].forEach((g, i) => ctx.fillText(g, i * 32 + 16, 17))
  const t = new THREE.CanvasTexture(c)
  t.minFilter = THREE.LinearFilter
  t.generateMipmaps = false
  return t
})()
class Ascii extends shaderNode({
  type: 'effects/ASCII',
  textures: S,
  params: { size: [12, 4, 48, 1] },
  combos: { colour: ['source colour', 'white', 'terminal green'] },
  uniforms: 'uniform sampler2D glyphs;',
  frag: /* glsl */ `
void main() {
  vec2 px = vUv * uRes, cell = floor(px / size);
  vec4 c = texture2D(src, (cell + 0.5) * size / uRes);
  float idx = min(floor(luma(c.rgb) * ${GLYPHS.length}.0), ${GLYPHS.length - 1}.0);
  vec2 f = fract(px / size);
  float ink = texture2D(glyphs, vec2((idx + f.x) / ${GLYPHS.length}.0, f.y)).a;
  vec3 col = colour < 0.5 ? c.rgb / max(luma(c.rgb), 0.15) * 0.7 : colour < 1.5 ? vec3(1) : vec3(0.3, 1.0, 0.4);
  gl_FragColor = vec4(col * ink, ink);
}`
}) {
  update(u) {
    u.glyphs ??= { value: glyphTex }
  }
}
register(Ascii)

// Frame history: a shader node that also keeps its input's last HISTORY frames (Slit-scan, Echo)
const HISTORY = 32
const historyNode = (def: ShaderDef) =>
  class extends shaderNode({ ...def, uniforms: 'precision highp sampler2DArray;\nuniform sampler2DArray hist;\nuniform float head;' }) {
    // shortcut: history kept at half the project resolution (32 full-res frames would be ~0.5 GB); upgrade if it looks soft
    hist = new THREE.WebGLArrayRenderTarget(Math.round(res.w / 2), Math.round(res.h / 2), HISTORY)
    head = 0
    copy = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv; uniform sampler2D map; void main() { gl_FragColor = texture2D(map, vUv); }', uniforms: { map: { value: black } }, depthTest: false })
    update(u) {
      if (this.hist.width !== Math.round(res.w / 2)) this.hist.setSize(Math.round(res.w / 2), Math.round(res.h / 2), HISTORY)
      this.head = (this.head + 1) % HISTORY
      this.copy.uniforms.map.value = this.tex('src')
      passLayer(this.copy, this.hist, this.head)
      u.hist ??= { value: null }
      u.head ??= { value: 0 }
      u.hist.value = this.hist.texture
      u.head.value = this.head
    }
    onRemoved() {
      super.onRemoved()
      this.hist.dispose()
      this.copy.dispose()
    }
  }

// Slit-scan: each row / column / ring shows a different moment
register(historyNode({
  type: 'effects/Slit-scan',
  textures: ['src', 'map'],
  params: { span: [1, 0, 1] },
  combos: { direction: ['top → bottom', 'left → right', 'centre → out', 'by map brightness'] },
  frag: /* glsl */ `
void main() {
  float t = direction < 0.5 ? 1.0 - vUv.y : direction < 1.5 ? vUv.x : direction < 2.5 ? length(cuv(vUv)) / length(vec2(aspect(), 1.0)) : luma(texture2D(map, vUv).rgb);
  float back = floor(clamp(t, 0.0, 1.0) * span * ${HISTORY - 1}.0);
  gl_FragColor = texture(hist, vec3(vUv, mod(head - back + ${HISTORY}.0, ${HISTORY}.0)));
}`
}))

// Echo: earlier frames layered behind the current one, each older copy fainter, hue-shifted and zoomed
register(historyNode({
  type: 'effects/Echo',
  textures: S,
  params: { copies: [4, 2, 8, 1], delay: [4, 1, 10, 1], fade: [0.7, 0, 1], hueShift: [0.08, 0, 0.5], zoom: [1, 0.8, 1.25] },
  combos: { mode: ['max', 'add', 'behind'] },
  frag: /* glsl */ `
void main() {
  vec4 c = texture2D(src, vUv), acc = vec4(0);
  float k = 1.0;
  for (int i = 1; i < 8; i++) {
    if (float(i) >= copies) break;
    k *= fade;
    float back = min(float(i) * floor(delay), ${HISTORY - 1}.0);
    vec2 p = (vUv - 0.5) / pow(zoom, float(i)) + 0.5;
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) continue;
    vec4 e = texture(hist, vec3(p, mod(head - back + ${HISTORY}.0, ${HISTORY}.0)));
    vec3 h = rgb2hsv(e.rgb);
    e.rgb = hsv(h.x + hueShift * float(i), h.y, h.z);
    e *= k;
    acc = mode < 0.5 || mode > 1.5 ? max(acc, e) : acc + e;
  }
  // behind: the echoes only show where the current frame is transparent
  gl_FragColor = mode < 0.5 ? max(c, acc) : mode < 1.5 ? min(c + acc, vec4(4.0)) : c + acc * (1.0 - c.a);
}`
}))

// ---- Tile: a grid of repeats, plain, mirrored so edges meet, or randomly flipped; brick offset, scroll, gaps
defineShaderNode({
  type: 'effects/Tile',
  textures: S,
  params: { tiles: [3, 1, 16], offset: [0, 0, 1], scroll: [0, -2, 2], zoom: [1, 0.2, 3], gap: [0, 0, 0.5] },
  combos: { mode: ['repeat', 'mirror', 'random flip'] },
  frag: /* glsl */ `
void main() {
  float n = max(1.0, tiles); // tiles across and down: each tile keeps the frame's shape
  vec2 g = vUv * n;
  g.x += offset * mod(floor(g.y), 2.0) + scroll * uTime;
  vec2 id = floor(g), f = fract(g);
  float m = gap * 0.5;
  if (f.x < m || f.y < m || f.x > 1.0 - m || f.y > 1.0 - m) { gl_FragColor = vec4(0); return; }
  f = (f - m) / (1.0 - gap);
  if (mode > 0.5 && mode < 1.5) f = mix(f, 1.0 - f, mod(id, 2.0));
  else if (mode > 1.5) f = mix(f, 1.0 - f, step(0.5, vec2(hash(id), hash(id + 17.3))));
  f = (f - 0.5) / zoom + 0.5;
  gl_FragColor = f.x < 0.0 || f.x > 1.0 || f.y < 0.0 || f.y > 1.0 ? vec4(0) : texture2D(src, f);
}`
})

// ---- Droste: the picture inside itself, forever, zooming in; twist turns each level for an Escher spiral
defineShaderNode({
  type: 'effects/Droste',
  textures: S,
  params: { size: [0.5, 0.1, 0.9], speed: [0.2, -2, 2], twist: [0, -1, 1] },
  combos: { shape: ['box', 'circle'] },
  frag:
    UV +
    /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  float s = clamp(size, 0.05, 0.95);
  float r = shape < 0.5 ? max(abs(p.x) / aspect(), abs(p.y)) : length(vec2(p.x / aspect(), p.y));
  // levels in from the frame's edge (each one a copy at 'size' of the one outside it), shifted by the zoom
  float z = fract(uTime * speed), u = log(max(r, 1e-5)) / log(s) + z;
  vec2 q = rot(twist * u * 2.0 * PI) * p * pow(s, z - floor(u));
  vec2 uv = toUv(q);
  gl_FragColor = uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ? vec4(0) : texture2D(src, uv);
}`
})

// ---- Gradient map: recolour by brightness through a palette
defineShaderNode({
  type: 'effects/Gradient map',
  textures: S,
  params: { amount: [1, 0, 1], shift: [0, 0, 1], repeat: [1, 1, 8], hueA: [0.6, 0, 1], satA: [0.9, 0, 1], brightA: [0.1, 0, 2], hueB: [0.1, 0, 1], satB: [0.8, 0, 1], brightB: [1, 0, 2] },
  combos: { palette: ['fire', 'neon', 'ice', 'sunset', 'rainbow', 'dusk', 'A → B'], colour: ['hsb', 'rgb'] },
  frag: /* glsl */ `
vec3 ramp(vec3 a, vec3 b, vec3 c, float t) { return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0); }
vec3 pal(float t) {
  if (palette < 0.5) return clamp(vec3(t * 3.0, t * 3.0 - 1.0, t * 3.0 - 2.0), 0.0, 1.0);
  if (palette < 1.5) return hsv(0.83 - 0.36 * t, 1.0, smoothstep(0.0, 0.35, t));
  if (palette < 2.5) return ramp(vec3(0.0, 0.02, 0.1), vec3(0.15, 0.5, 1.0), vec3(0.9, 1.0, 1.0), t);
  if (palette < 3.5) return ramp(vec3(0.12, 0.02, 0.25), vec3(1.0, 0.35, 0.15), vec3(1.0, 0.95, 0.6), t);
  if (palette < 4.5) return hsv(t * 0.85, 0.9, smoothstep(0.0, 0.15, t));
  if (palette < 5.5) return ramp(vec3(0.03, 0.04, 0.16), vec3(0.55, 0.5, 0.82), vec3(1.0, 0.96, 0.86), t); // navy, lavender, cream: faded dusk video
  return mix(colour < 0.5 ? hsv(hueA, satA, brightA) : vec3(hueA, satA, brightA), colour < 0.5 ? hsv(hueB, satB, brightB) : vec3(hueB, satB, brightB), t);
}
void main() {
  vec4 c = texture2D(src, vUv);
  float t = luma(c.rgb / max(c.a, 1e-4)) * repeat + shift;
  t = 1.0 - abs(1.0 - mod(t, 2.0)); // repeats go back and forth instead of jumping
  gl_FragColor = vec4(mix(c.rgb, pal(t) * c.a, amount), c.a);
}`
})

// ---- Pixel sort: within each column / row, pixels whose brightness is between low and high slide into
// brightness order (odd-even sort, `steps` swaps a frame); hold carries the sorted picture into the next frame
const sortMat = (uniforms: string, frag: string, extra: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: COMMON + uniforms + frag, uniforms: { ...globals, ...extra }, depthTest: false, depthWrite: false })
class PixelSort extends shaderNode({
  type: 'effects/Pixel sort',
  textures: S,
  params: { low: [0.25, 0, 1], high: [0.85, 0, 1], steps: [24, 1, 64, 1], hold: [0.7, 0, 0.98] },
  combos: { direction: ['down', 'up', 'right', 'left'] },
  uniforms: 'uniform sampler2D sorted;',
  frag: 'void main() { gl_FragColor = texture2D(sorted, vUv); }'
}) {
  work = [makeTarget(), makeTarget()]
  seed = sortMat('uniform sampler2D map, prev; uniform float hold;', 'void main() { gl_FragColor = mix(texture2D(map, vUv), texture2D(prev, vUv), hold); }', { map: { value: black }, prev: { value: black }, hold: { value: 0 } })
  sort = sortMat(
    'uniform sampler2D state; uniform float parity, low, high, axis, dir;',
    /* glsl */ `
void main() {
  vec2 px = floor(vUv * uRes), ax = axis < 0.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  float side = mod(dot(px, ax) + parity, 2.0) < 0.5 ? 1.0 : -1.0; // partner: the next pixel along, or the one before
  vec2 q = px + ax * side;
  vec4 a = texture2D(state, vUv);
  if (dot(q, ax) < 0.0 || dot(q, ax) >= dot(uRes, ax)) { gl_FragColor = a; return; }
  vec4 b = texture2D(state, (q + 0.5) / uRes);
  float la = luma(a.rgb), lb = luma(b.rgb);
  if (la < low || la > high || lb < low || lb > high) { gl_FragColor = a; return; } // outside the range: stays put
  bool keepBright = (side > 0.0) == (dir < 0.0); // the one further along 'dir' takes the brighter pixel
  gl_FragColor = keepBright ? (la >= lb ? a : b) : (la <= lb ? a : b);
}`,
    { state: { value: black }, parity: { value: 0 }, low: { value: 0 }, high: { value: 1 }, axis: { value: 0 }, dir: { value: 1 } }
  )
  update(u) {
    const d = this.combo('direction') // down, up, right, left (uv y points up)
    const su = this.sort.uniforms, prev = this.out?.[0]?.texture ?? black
    this.seed.uniforms.map.value = this.tex('src')
    this.seed.uniforms.prev.value = prev
    this.seed.uniforms.hold.value = this.param('hold')
    pass(this.seed, this.work[0])
    su.low.value = this.param('low')
    su.high.value = this.param('high')
    su.axis.value = d < 2 ? 0 : 1
    su.dir.value = d === 0 || d === 3 ? -1 : 1
    let a = 0
    for (let i = 0; i < this.param('steps'); i++) {
      su.state.value = this.work[a].texture
      su.parity.value = i % 2
      pass(this.sort, this.work[1 - a])
      a = 1 - a
    }
    u.sorted ??= { value: null }
    u.sorted.value = this.work[a].texture
  }
  onRemoved() {
    super.onRemoved()
    this.work.forEach(freeTarget)
    this.seed.dispose()
    this.sort.dispose()
  }
}
register(PixelSort)

// ---- Datamosh: the old picture is dragged along by the new one's motion (estimated per block from how its
// brightness changed), like a video with its keyframes removed; refresh lets the real picture back in
class Datamosh extends shaderNode({
  type: 'effects/Datamosh',
  textures: S,
  params: { amount: [1, 0, 4], block: [16, 4, 64, 1], refresh: [0.03, 0, 1] },
  combos: { mode: ['motion', 'melt'] },
  feedback: true,
  uniforms: 'uniform sampler2D last; uniform float started, frame;',
  frag: /* glsl */ `
float L(vec2 uv) { return luma(texture2D(src, uv).rgb); }
// a hash without sin: the sin kind loses precision as the frame count grows and made diagonal stripes of refreshes
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main() {
  if (started < 0.5) { gl_FragColor = texture2D(src, vUv); return; } // start from the picture, not from black
  vec2 bs = floor(block) / uRes, cell = floor(vUv / bs), bc = (cell + 0.5) * bs;
  // each block's flow, one step of optical flow. motion: how the input moved since last frame (the old picture is
  // dragged along with the movement and stays smeared). melt: how far the moshed picture is from the input, so it
  // keeps being dragged until it matches (a cut between still images melts one into the next).
  float dt = L(bc) - luma((mode < 0.5 ? texture2D(last, bc) : texture2D(uPrev, bc)).rgb);
  vec2 g = vec2(L(bc + vec2(bs.x, 0.0)) - L(bc - vec2(bs.x, 0.0)), L(bc + vec2(0.0, bs.y)) - L(bc - vec2(0.0, bs.y))) * 0.5;
  vec2 flow = clamp(-dt * g / (dot(g, g) + 0.002) * bs * amount * (mode < 0.5 ? 1.0 : 0.5), -bs * 3.0, bs * 3.0);
  vec4 moshed = texture2D(uPrev, vUv - flow);
  float fresh = step(h3(vec3(cell, mod(frame, 997.0))), refresh); // each block, now and then: a clean copy
  gl_FragColor = mix(moshed, texture2D(src, vUv), fresh);
}`
}) {
  srcs = [makeTarget(), makeTarget()] // this frame's and last frame's input (motion mode)
  copy = sortMat('uniform sampler2D map;', 'void main() { gl_FragColor = texture2D(map, vUv); }', { map: { value: black } })
  frame = 0
  update(u) {
    ;(u.last ??= { value: null }).value = this.srcs[0].texture
    this.copy.uniforms.map.value = this.tex('src')
    pass(this.copy, this.srcs[1])
    this.srcs.reverse()
    ;(u.started ??= { value: 0 }).value = this.frame > 0 ? 1 : 0
    ;(u.frame ??= { value: 0 }).value = this.frame++
  }
  onRemoved() {
    super.onRemoved()
    this.srcs.forEach(freeTarget)
    this.copy.dispose()
  }
}
register(Datamosh)

// ---------------------------------------------------------------------------------------------------------------
// Time, light and texture effects

const COPY = { mips: true, frag: 'void main() { gl_FragColor = texture2D(src, vUv); }' } // a mipmapped copy of src as uPass0

// ---- RGB delay: red, green and blue each from a different moment, so movement splits into colour ghosts
register(historyNode({
  type: 'effects/RGB delay',
  textures: S,
  params: { spread: [4, 0, 15, 1], red: [0, 0, 31, 1], green: [6, 0, 31, 1], blue: [12, 0, 31, 1], offset: [0, 0, 0.05], angle: [0, 0, 1] },
  combos: { mode: ['spread', 'per channel'] },
  frag: /* glsl */ `
vec4 at(float back, vec2 uv) { return back < 0.5 ? texture2D(src, uv) : texture(hist, vec3(uv, mod(head - back + ${HISTORY}.0, ${HISTORY}.0))); }
void main() {
  vec3 d = mode < 0.5 ? vec3(2.0, 1.0, 0.0) * spread : vec3(red, green, blue); // spread: red oldest, blue newest
  vec2 o = vec2(cos(angle * 2.0 * PI), sin(angle * 2.0 * PI)) * offset;
  vec4 r = at(d.r, vUv + o), g = at(d.g, vUv), b = at(d.b, vUv - o);
  gl_FragColor = vec4(r.r, g.g, b.b, max(max(r.a, g.a), b.a));
}`
}))

// ---- Motion: only what moved since `gap` frames ago lights up; trails let it linger
register(historyNode({
  type: 'effects/Motion',
  textures: S,
  params: { threshold: [0.08, 0, 1], gain: [4, 0.5, 20], trails: [0, 0, 0.98], gap: [1, 1, 16, 1], hue: [0.55, 0, 1] },
  combos: { colour: ['source', 'white', 'tint'] },
  feedback: true,
  frag: /* glsl */ `
void main() {
  // both frames from the (half-res) history, so resolution differences don't read as movement
  vec4 now = texture(hist, vec3(vUv, head)), then = texture(hist, vec3(vUv, mod(head - gap + ${HISTORY}.0, ${HISTORY}.0)));
  float m = clamp((length(now - then) - threshold) * gain, 0.0, 1.0);
  vec4 c = texture2D(src, vUv);
  vec3 col = colour < 0.5 ? c.rgb / max(c.a, 1e-3) : colour < 1.5 ? vec3(1) : hsv(hue, 0.8, 1.0);
  gl_FragColor = max(vec4(col * m, m), texture2D(uPrev, vUv) * trails);
}`
}))

// ---- Light rays: bright parts smeared along lines through a centre point (god rays); the picture stays sharp
defineShaderNode({
  type: 'effects/Light rays',
  textures: S,
  params: { threshold: [0.5, 0, 1], reach: [0.4, 0, 1], intensity: [1, 0, 4], x: [0, -1, 1], y: [0.3, -1, 1], decay: [0.96, 0.8, 1] },
  frag: [
    { frag: 'void main() { vec4 c = texture2D(src, vUv); gl_FragColor = vec4(max(c.rgb - threshold, 0.0), 1.0); }' },
    {
      frag: /* glsl */ `
void main() {
  vec2 d = (vec2(x, y) * 0.5 + 0.5 - vUv) * reach / 48.0;
  vec2 uv = vUv + d * hash(vUv * uRes); // jittered start hides the banding of 48 steps
  vec3 r = vec3(0);
  float w = 1.0, sum = 0.0;
  for (int i = 0; i < 48; i++) { r += texture2D(uPass0, uv).rgb * w; sum += w; w *= decay; uv += d; }
  r *= intensity * 1.5 / sum;
  vec4 c = texture2D(src, vUv);
  gl_FragColor = vec4(c.rgb + r, max(c.a, clamp(luma(r), 0.0, 1.0)));
}`
    }
  ]
})

// ---- Anamorphic flare: threshold, then four 17-tap streak passes along `angle`, each 4× wider than the last
// (a long smear that stays 1 px thin), tinted and added back
const streak = (k: number, last: boolean) => ({
  frag: /* glsl */ `
void main() {
  vec2 d = vec2(cos(angle * PI), sin(angle * PI)) * ${2 * 4 ** k}.0 * reach * uRes.y / 1080.0 / uRes;
  vec3 s = texture2D(uPass${k}, vUv).rgb;
  float w = 1.0;
  for (int i = 1; i <= 8; i++) {
    float k = exp(-float(i) / 4.0);
    s += (texture2D(uPass${k}, vUv + d * float(i)).rgb + texture2D(uPass${k}, vUv - d * float(i)).rgb) * k;
    w += 2.0 * k;
  }
  s /= w;
  ${last ? `vec3 f = (1.0 - exp(-s * 12.0)) * hsv(hue, 0.75, 1.0) * intensity; // soft-clipped so big bright areas don't blow out
  vec4 c = texture2D(src, vUv);
  gl_FragColor = vec4(c.rgb + f, max(c.a, clamp(luma(f), 0.0, 1.0)));` : 'gl_FragColor = vec4(s, 1.0);'}
}`
})
defineShaderNode({
  type: 'effects/Anamorphic flare',
  textures: S,
  params: { threshold: [0.6, 0, 1], reach: [0.5, 0.05, 1], intensity: [1, 0, 4], hue: [0.6, 0, 1], angle: [0, 0, 1] },
  frag: [{ frag: 'void main() { vec4 c = texture2D(src, vUv); gl_FragColor = vec4(max(c.rgb - threshold, 0.0), 1.0); }' }, streak(0, false), streak(1, false), streak(2, false), streak(3, true)]
})

// ---- Tilt-shift: sharp in a band, blurred more the further from it (mip blur), plus a saturation boost: a miniature
defineShaderNode({
  type: 'effects/Tilt-shift',
  textures: S,
  params: { centre: [0, -1, 1], width: [0.2, 0, 1], soft: [0.4, 0.01, 1], angle: [0, -0.5, 0.5], blur: [0.5, 0, 1], saturation: [1.3, 0, 3] },
  frag: [
    COPY,
    {
      frag: /* glsl */ `
void main() {
  float d = max(abs((rot(angle * PI) * cuv(vUv)).y - centre) - width, 0.0);
  float l = smoothstep(0.0, soft, d) * blur * 7.0;
  vec2 o = exp2(l) / uRes;
  vec4 c = vec4(0);
  if (l < 0.01) c = texture2D(src, vUv);
  else for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) // 3×3 tent over the mip level hides its blocks
    c += textureLod(uPass0, vUv + vec2(float(i), float(j)) * o, l) * (2.0 - abs(float(i))) * (2.0 - abs(float(j))) / 16.0;
  gl_FragColor = vec4(max(mix(vec3(luma(c.rgb)), c.rgb, saturation), 0.0), c.a);
}`
    }
  ]
})

// ---- Glass: the picture through fluted (ribbed) glass, glass bricks or frosted glass
defineShaderNode({
  type: 'effects/Glass',
  textures: S,
  params: { size: [60, 8, 300, 1], refraction: [0.5, 0, 1], angle: [0, 0, 1], frost: [0.1, 0, 1] },
  combos: { mode: ['fluted', 'bricks', 'frosted'] },
  frag: /* glsl */ `
void main() {
  float s = size * uRes.y / 1080.0;
  mat2 R = rot(angle * PI);
  vec2 q = R * (vUv * uRes) / s, off; // q in cells, off: where to look instead (cells)
  float shade = 0.0, lit = 0.0;
  if (mode < 0.5) { // each ridge a cylinder lens: shows a squeezed copy of a wider strip
    float f = fract(q.x) - 0.5;
    off = vec2(f * refraction * 2.0, 0.0);
    shade = pow(abs(f) * 2.0, 4.0);
    lit = exp(-pow((f - 0.2) * 10.0, 2.0));
  } else if (mode < 1.5) { // each brick a lens, rows offset like a wall
    q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 f = fract(q) - 0.5;
    off = f * refraction * 2.0;
    shade = smoothstep(0.8, 1.0, max(abs(f.x), abs(f.y)) * 2.0);
    lit = exp(-dot(f - vec2(-0.2, 0.2), f - vec2(-0.2, 0.2)) * 30.0);
  } else off = (vec2(noise(q * 3.0), noise(q * 3.0 + 7.1)) - 0.5) * refraction;
  vec2 uv = vUv + transpose(R) * off * s / uRes;
  float j = (frost + (mode > 1.5 ? 0.3 : 0.0)) * 12.0 * uRes.y / 1080.0; // scatter, px
  vec4 c = vec4(0);
  for (int i = 0; i < 4; i++) c += texture2D(src, uv + (vec2(hash(vUv * uRes + float(i) * 1.7), hash(vUv * uRes + float(i) * 3.1 + 5.0)) - 0.5) * j / uRes);
  c /= 4.0;
  c.rgb *= 1.0 - shade * 0.35 * refraction;
  float L = lit * 0.15 * refraction;
  gl_FragColor = vec4(c.rgb + L, min(c.a + L, 1.0));
}`
})

// ---- Relief: the picture as an embossed surface (normals from its brightness), lit by a light that can orbit
defineShaderNode({
  type: 'effects/Relief',
  textures: S,
  params: { depth: [4, 0, 20], angle: [0.125, 0, 1], height: [0.6, 0.05, 2], spin: [0, -1, 1], shine: [0.3, 0, 1] },
  combos: { surface: ['source', 'metal', 'stone'] },
  frag: /* glsl */ `
float H(vec2 uv) { vec4 c = texture2D(src, uv); return luma(c.rgb) * 0.5 + c.a * 0.5; } // transparency edges emboss too
void main() {
  vec2 o = 1.5 * uRes.y / 1080.0 / uRes;
  vec2 g = vec2(H(vUv + vec2(o.x, 0.0)) - H(vUv - vec2(o.x, 0.0)), H(vUv + vec2(0.0, o.y)) - H(vUv - vec2(0.0, o.y)));
  vec3 n = normalize(vec3(-g * depth, 1.0));
  float a = (angle + spin * uTime) * 2.0 * PI;
  vec3 l = normalize(vec3(cos(a), sin(a), height));
  float dif = max(dot(n, l), 0.0) / l.z; // flat = 1
  float sp = pow(max(reflect(-l, n).z, 0.0), 4.0 + shine * 60.0) * shine;
  vec4 c = texture2D(src, vUv);
  vec3 base = surface < 0.5 ? c.rgb / max(c.a, 1e-3) : surface < 1.5 ? vec3(0.78, 0.76, 0.72) : vec3(0.5, 0.48, 0.44) * (0.85 + 0.3 * noise(vUv * uRes / 3.0));
  float alpha = surface < 0.5 ? c.a : 1.0;
  gl_FragColor = vec4((base * (0.25 + 0.75 * dif) + sp) * alpha, alpha);
}`
})

// ---- Oil paint: generalised Kuwahara: each pixel takes the mean of its four quadrants, the smoothest weighted most.
// 4×4 taps a quadrant from a mip level matching the tap spacing, so the cost doesn't grow with radius
defineShaderNode({
  type: 'effects/Oil paint',
  textures: S,
  params: { radius: [6, 2, 24], sharpness: [4, 0, 8] },
  frag: [
    COPY,
    {
      frag: /* glsl */ `
void main() {
  float st = radius * uRes.y / 1080.0 / 3.0, l = max(log2(st) - 0.5, 0.0);
  vec4 acc = vec4(0);
  float wsum = 0.0;
  for (int q = 0; q < 4; q++) {
    vec2 sg = vec2(q == 0 || q == 3 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0) * st / uRes;
    vec4 m = vec4(0);
    vec3 m2 = vec3(0);
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec4 c = textureLod(uPass0, vUv + sg * vec2(float(i), float(j)), l);
      m += c;
      m2 += c.rgb * c.rgb;
    }
    m /= 16.0;
    vec3 v = max(m2 / 16.0 - m.rgb * m.rgb, 0.0);
    float w = 1.0 / pow(1.0 + 255.0 * (v.r + v.g + v.b), sharpness); // sharpness 0 = plain blur, high = classic Kuwahara
    acc += m * w;
    wsum += w;
  }
  gl_FragColor = acc / wsum;
}`
    }
  ]
})

// ---- Mosaic: stained glass (Voronoi), hexagons or triangles, each cell its average colour, with dark grout lines
defineShaderNode({
  type: 'effects/Mosaic',
  textures: S,
  params: { size: [40, 6, 200, 1], grout: [0.15, 0, 1], jitter: [0.8, 0, 1] },
  combos: { mode: ['stained glass', 'hexagons', 'triangles'] },
  frag: [
    COPY,
    {
      frag: /* glsl */ `
void main() {
  float s = size * uRes.y / 1080.0;
  vec2 p = vUv * uRes / s, c = p; // c: the cell's centre, e: distance to its edge (both in cells)
  float e;
  if (mode < 0.5) {
    vec2 i = floor(p);
    float d1 = 9.0, d2 = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = i + vec2(float(x), float(y)), q = g + 0.5 + (vec2(hash(g), hash(g + 31.7)) - 0.5) * jitter;
      float d = length(p - q);
      if (d < d1) { d2 = d1; d1 = d; c = q; } else if (d < d2) d2 = d;
    }
    e = (d2 - d1) * 0.5;
  } else if (mode < 1.5) {
    vec2 r = vec2(1.0, 1.7320508), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b;
    c = p - g;
    e = 0.5 - max(dot(abs(g), normalize(r)), abs(g.x));
  } else { // skewed (axial) coords: each unit square is two triangles
    vec2 q = vec2(p.x - p.y / 1.7320508, p.y * 2.0 / 1.7320508), i = floor(q), f = fract(q);
    bool up = f.x + f.y > 1.0;
    vec2 k = i + (up ? vec2(2.0 / 3.0) : vec2(1.0 / 3.0));
    c = vec2(k.x + k.y * 0.5, k.y * 0.8660254);
    vec3 b = up ? vec3(1.0 - f, f.x + f.y - 1.0) : vec3(f, 1.0 - f.x - f.y);
    e = min(min(b.x, b.y), b.z) * 0.8660254;
  }
  vec4 col = textureLod(uPass0, c * s / uRes, log2(s) - 1.0);
  float gw = grout * 0.15, m = grout > 0.0 ? smoothstep(gw, gw + 1.5 / s, e) : 1.0;
  gl_FragColor = vec4(col.rgb * m, mix(1.0, col.a, m));
}`
    }
  ]
})

// ---- LED wall: a grid of soft round LEDs (or RGB sub-pixel triplets) on black, with a little glow
defineShaderNode({
  type: 'effects/LED wall',
  textures: S,
  params: { size: [14, 4, 64, 1], roundness: [1, 0, 1], gap: [0.25, 0, 0.9], glow: [0.4, 0, 1] },
  combos: { mode: ['single dot', 'RGB sub-pixels'] },
  frag: [
    COPY,
    {
      frag: /* glsl */ `
void main() {
  float s = size * uRes.y / 1080.0;
  vec2 p = vUv * uRes / s, cell = floor(p), f = fract(p) - 0.5;
  vec3 col = textureLod(uPass0, (cell + 0.5) * s / uRes, log2(s) - 1.0).rgb;
  vec2 rad = vec2(0.5 * (1.0 - gap));
  if (mode > 0.5) { // three tall sub-pixels, each one channel (brighter, as each covers a third)
    float k = floor((f.x + 0.5) * 3.0);
    f.x = (fract((f.x + 0.5) * 3.0) - 0.5) / 3.0;
    rad.x /= 3.0;
    col *= vec3(k < 0.5, k > 0.5 && k < 1.5, k > 1.5) * 2.0;
  }
  vec2 e = abs(f) / rad;
  float d = mix(max(e.x, e.y), length(e), roundness), aa = 1.0 / (s * min(rad.x, rad.y));
  float m = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, d);
  gl_FragColor = vec4(col * (m + glow * 0.4 * exp(-max(d - 1.0, 0.0) * 3.0) * (1.0 - m)), 1.0);
}`
    }
  ]
})

// ---- Wave warp: rows (or columns, or rings) pushed by the live waveform from Audio In's spectrum; unwired = no change
defineShaderNode({
  type: 'effects/Wave warp',
  textures: ['src', 'spectrum'],
  params: { amount: [0.1, 0, 0.5], stretch: [1, 0.1, 4] },
  combos: { direction: ['rows', 'columns', 'radial'] },
  frag:
    UV +
    /* glsl */ `
float wv(float t) { t = 1.0 - abs(1.0 - mod(t * stretch, 2.0)); return (texture2D(spectrum, vec2(t, 0.375)).r * 255.0 - 128.0) / 127.5; } // 128 = silence, exactly 0
void main() {
  vec2 p = cuv(vUv), uv;
  if (direction < 0.5) uv = vUv + vec2(wv(vUv.y) * amount, 0.0);
  else if (direction < 1.5) uv = vUv + vec2(0.0, wv(vUv.x) * amount);
  else uv = toUv(p * (1.0 + wv(length(p) / length(vec2(aspect(), 1.0))) * amount * 2.0));
  gl_FragColor = texture2D(src, uv);
}`
})

// ---- Contours: rainbow bands nested around (and inside) every shape, like a psychedelic topographic map. The distance
// to the nearest edge is exact, by jump flooding: mark the edge pixels, then 12 passes where each pixel takes the
// nearest edge seen by its neighbours 2048, 1024 … 1 pixels away. Noise wobbles the bands so they look hand-drawn.
const JUMPS = 12 // 2^11 = 2048 px: enough for 4K wide
const jump = (k: number) => /* glsl */ `
void main() {
  float stride = exp2(float(${JUMPS - 1 - k})), best = 1e9;
  vec4 keep = vec4(-1);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec4 s = texture2D(uPass${k}, vUv + vec2(float(i), float(j)) * stride / uRes);
    if (s.x < 0.0) continue; // no edge found there yet
    float d = length((s.xy - vUv) * uRes);
    if (d < best) (best = d, keep = s);
  }
  gl_FragColor = keep;
}`
// seeds (pixels on a shape's edge store their own position, the rest "none"), then the jumps: afterwards uPass${JUMPS}
// holds, for every pixel, the position of its nearest edge pixel. Needs an `inside(uv)` function in the node's uniforms.
const edgeDistance = [
  {
    frag: /* glsl */ `
void main() {
  bool m = inside(vUv);
  vec2 p = 1.0 / uRes;
  bool edge = inside(vUv + vec2(p.x, 0)) != m || inside(vUv - vec2(p.x, 0)) != m || inside(vUv + vec2(0, p.y)) != m || inside(vUv - vec2(0, p.y)) != m;
  gl_FragColor = edge ? vec4(vUv, 0, 1) : vec4(-1);
}`
  },
  ...Array.from({ length: JUMPS }, (_, k) => ({ frag: jump(k) }))
]
class Contours extends shaderNode({
  type: 'effects/Contours',
  textures: S,
  params: { density: [6, 1, 30], level: [0.5, 0.01, 0.99], flow: [0.3, -2, 2], wobble: [0.3, 0, 1], lines: [0.2, 0, 0.6], hue: [0, 0, 1], hueStep: [0.13, 0, 0.5], sat: [0.75, 0, 1] },
  combos: { from: ['brightness', 'alpha'] },
  uniforms: 'uniform float phase;\nbool inside(vec2 uv) { vec4 c = texture2D(src, uv); return (from < 0.5 ? luma(c.rgb) : c.a) > level; }',
  frag: [
    ...edgeDistance,
    {
      frag: /* glsl */ `
void main() {
  vec2 q = cuv(vUv);
  vec2 j = vec2(noise(q * 9.0 + uTime * 0.3), noise(q * 9.0 + 17.0 - uTime * 0.3)) - 0.5;
  vec2 uv = vUv + j * wobble * 0.012; // hand-drawn: read the distance from a slightly shaken spot
  vec4 s = texture2D(uPass${JUMPS}, uv);
  float d = s.x < 0.0 ? 1.0 : length((s.xy - uv) * uRes) / uRes.y; // in screen heights; no edges at all: far away
  if (inside(uv)) d = -d;
  float x = d * density * 4.0 - phase + (noise(q * 45.0) - 0.5) * wobble * 0.35;
  float k = floor(x), fr = fract(x);
  vec3 c = hsv(hue + k * hueStep, sat, 1.0);
  // a pale stripe at the start of each band, with a darker pen line along its edge
  c = mix(vec3(0.95), c, smoothstep(lines, lines + 0.05, fr));
  c *= 0.55 + 0.45 * smoothstep(0.0, 0.05, fr);
  gl_FragColor = vec4(c, 1.0);
}`
    }
  ]
}) {
  phase = 0 // flow is integrated, so a wired (beat, bass) flow speeds the rings up without them jumping
  update(u) {
    this.phase += this.param('flow') * clock.dt
    ;(u.phase ??= { value: 0 }).value = this.phase
  }
}
register(Contours)

// ---- Zoom blur / Spin blur: the picture smeared towards a point, or around it (a punch on the beat)
const radialBlur = (spin: boolean) => /* glsl */ `
void main() {
  vec2 a = vec2(aspect(), 1.0), c = vec2(x, y) * 0.5 + 0.5, d = (vUv - c) * a;
  float j = hash(vUv * uRes) - 0.5; // dithered taps: a smooth smear, no visible copies
  vec4 s = vec4(0);
  for (int i = 0; i < 32; i++) {
    float t = (float(i) + 0.5 + j) / 32.0;
    vec2 q = ${spin ? 'rot((t - 0.5) * amount * 1.5) * d' : 'd * (1.0 - t * amount * 0.6)'};
    s += texture2D(src, c + q / a);
  }
  gl_FragColor = s / 32.0;
}`
const BLUR_PARAMS: Record<string, [number, number, number]> = { amount: [0.3, 0, 1], x: [0, -1, 1], y: [0, -1, 1] }
defineShaderNode({ type: 'effects/Zoom blur', textures: S, params: BLUR_PARAMS, frag: radialBlur(false) })
defineShaderNode({ type: 'effects/Spin blur', textures: S, params: BLUR_PARAMS, frag: radialBlur(true) })

// ---- Ridgelines: the picture as stacked lines, each lifted by the brightness under it, nearer lines hiding farther
// ones (the "Unknown Pleasures" cover). Going up from the lowest line that could reach this pixel, the first line whose
// curve rises above it decides it: its stroke, or the fill under its curve.
defineShaderNode({
  type: 'effects/Ridgelines',
  textures: S,
  params: { lines: [60, 10, 200, 1], height: [0.12, 0, 0.5], thickness: [1.5, 0.5, 6], soften: [0.3, 0, 1] },
  combos: { fill: ['black', 'clear'], colour: ['white', 'picture'] },
  frag: [
    COPY,
    {
      frag: /* glsl */ `
void main() {
  float y = vUv.y, px = 1.0 / uRes.y, th = thickness * px * 0.5;
  int first = int(floor((y - height - th) * lines - 0.5));
  for (int k = 0; k < 128; k++) {
    float i = float(first + k), base = (i + 0.5) / lines;
    if (i > lines - 1.0 || base > y + th) break;
    if (i < 0.0) continue;
    float lod = soften * 6.0, dx = 1.0 / uRes.x; // soften: read a blurrier copy, smoother ridges
    vec4 c = textureLod(uPass0, vec2(vUv.x, base), lod);
    float top = base + luma(c.rgb) * height;
    if (y > top + th + px) continue; // above this line's curve: it's further back
    // thickness across the curve, not just up and down, so steep sides keep their line
    float slope = (luma(textureLod(uPass0, vec2(vUv.x + dx, base), lod).rgb) - luma(textureLod(uPass0, vec2(vUv.x - dx, base), lod).rgb)) * height * uRes.y * 0.5;
    float stroke = 1.0 - smoothstep(th, th + px, abs(y - top) / sqrt(1.0 + slope * slope));
    gl_FragColor = mix(fill < 0.5 ? vec4(0, 0, 0, 1) : vec4(0), vec4(colour < 0.5 ? vec3(1) : c.rgb, 1), stroke);
    return;
  }
  gl_FragColor = vec4(0);
}`
    }
  ]
})

// ---- Hex kaleidoscope: the picture mirrored into a honeycomb. Each hexagon is folded into a 60° wedge, mirrored,
// so the six triangles of every cell show the same slice of the picture.
defineShaderNode({
  type: 'effects/Hex kaleidoscope',
  textures: S,
  params: { cells: [3, 1, 8], rotation: [0, 0, 1], zoom: [1, 0.2, 4], x: [0, -1, 1], y: [0, -1, 1], spin: [0, -1, 1] },
  frag: /* glsl */ `
void main() {
  vec2 p = rot(rotation * 6.2832) * cuv(vUv) * cells * 0.5;
  // nearest hexagon centre (two offset rectangular grids, take the closer)
  vec2 r = vec2(1.0, 1.7320508), h = r * 0.5;
  vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
  vec2 q = dot(a, a) < dot(b, b) ? a : b;
  float ang = atan(q.y, q.x) + uTime * spin * 6.2832, seg = PI / 3.0;
  ang = abs(mod(ang, seg) - seg * 0.5); // fold into a mirrored 30° slice
  vec2 s = length(q) * vec2(cos(ang), sin(ang)) / zoom;
  gl_FragColor = texture2D(src, s / vec2(aspect(), 1.0) + 0.5 + vec2(x, y) * 0.5);
}`
})

// ---- Kaleido tunnel: the picture mirrored into segments and wrapped onto the walls of a tunnel flying at you
class KaleidoTunnel extends shaderNode({
  type: 'effects/Kaleido tunnel',
  textures: S,
  params: { segments: [6, 2, 16, 1], speed: [0.3, -3, 3], twist: [0, -2, 2], fog: [0.4, 0, 1], zoom: [1, 0.25, 4] },
  uniforms: 'uniform float phase;',
  frag: /* glsl */ `
void main() {
  vec2 p = cuv(vUv);
  float r = length(p), z = 0.5 / max(r, 1e-3);
  float a = atan(p.y, p.x) / 6.2832 + 0.5 + z * twist * 0.05;
  float u = fract(a * segments), v = fract((z + phase) / (zoom * 2.0));
  u = 1.0 - abs(u * 2.0 - 1.0); // mirror each segment, so neighbours meet seamlessly
  v = 1.0 - abs(v * 2.0 - 1.0); // and along the length, so the picture never jumps
  gl_FragColor = texture2D(src, vec2(u, v)) * exp(-z * fog * 0.35) * smoothstep(0.0, 0.05, r);
}`
}) {
  phase = 0 // speed is integrated: a wired speed surges smoothly
  update(u) {
    this.phase += this.param('speed') * clock.dt
    ;(u.phase ??= { value: 0 }).value = this.phase
  }
}
register(KaleidoTunnel)

// ---- Shake: the picture jolted around like a hand-held camera hit by the bass; zooms in a little so no edges show
defineShaderNode({
  type: 'effects/Shake',
  textures: S,
  params: { amount: [0.2, 0, 1], speed: [12, 1, 30], rotate: [0.3, 0, 1] },
  frag: /* glsl */ `
void main() {
  float t = uTime * speed;
  vec2 j = vec2(noise(vec2(t, 1.3)), noise(vec2(t, 7.9))) - 0.5;
  float r = (noise(vec2(t, 13.1)) - 0.5) * rotate * amount * 0.3;
  vec2 a = vec2(aspect(), 1.0), p = (vUv - 0.5) * a;
  p = rot(r) * p * (1.0 - amount * 0.12) + j * amount * 0.12;
  gl_FragColor = texture2D(src, p / a + 0.5);
}`
})

// ---- Iris: the picture seen through a shape (or with the shape cut out); outside is transparent
defineShaderNode({
  type: 'effects/Iris',
  textures: S,
  params: { size: [0.6, 0, 2], soft: [0.02, 0, 0.5], sides: [6, 3, 12, 1], rotation: [0, 0, 1], x: [0, -1, 1], y: [0, -1, 1] },
  combos: { shape: ['circle', 'polygon', 'star', 'heart', 'diamond'], show: ['inside', 'outside'] },
  frag: /* glsl */ `
float poly(vec2 p, float n, float r) { // distance to a regular n-gon
  float a = atan(p.x, p.y), s = 6.2832 / n;
  return cos(floor(0.5 + a / s) * s - a) * length(p) - r;
}
float heart(vec2 p, float r) { // a square on its corner, with a circle on each upper edge
  p = p / r + vec2(0.0, 0.2);
  vec2 b = abs(rot(PI * 0.25) * p) - 0.5;
  float sq = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
  float lobes = min(length(p - vec2(-0.354, 0.354)), length(p - vec2(0.354, 0.354))) - 0.5;
  return min(sq, lobes) * r;
}
void main() {
  vec2 p = rot(rotation * 6.2832) * (cuv(vUv) - vec2(x * aspect(), y));
  float d;
  if (shape < 0.5) d = length(p) - size;
  else if (shape < 1.5) d = poly(p, sides, size * 0.87);
  else if (shape < 2.5) { // star: a polygon whose radius dips between points
    float a = atan(p.x, p.y), s = 6.2832 / sides, f = abs(fract(a / s + 0.5) - 0.5) * 2.0;
    d = length(p) - size * mix(1.0, 0.45, f);
  } else if (shape < 3.5) d = heart(p, size);
  else d = (abs(p.x) + abs(p.y)) * 0.7071 - size * 0.7071;
  float m = 1.0 - smoothstep(-soft - fwidth(d), soft + fwidth(d), d);
  if (show > 0.5) m = 1.0 - m;
  gl_FragColor = texture2D(src, vUv) * m;
}`
})

// ---- Clone: copies of the picture round a ring, along a line or in a grid
defineShaderNode({
  type: 'effects/Clone',
  textures: S,
  params: { copies: [6, 2, 12, 1], spacing: [0.6, 0, 1], size: [0.3, 0.05, 1], rotation: [0, 0, 1], arc: [1, 0.1, 1], shrink: [0, 0, 1] },
  combos: { arrange: ['ring', 'line', 'grid'] }, // not 'layout': a GLSL keyword
  frag: /* glsl */ `
vec4 copyAt(vec2 p, vec2 c, float s) { // one copy, the whole frame shrunk to s, centred on c
  vec2 q = (p - c) / s / vec2(aspect(), 1.0) * 0.5 + 0.5;
  return q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 ? vec4(0) : texture2D(src, q);
}
void main() {
  vec2 p = rot(rotation * 6.2832) * cuv(vUv);
  vec4 col = vec4(0);
  if (arrange > 1.5) { // grid: copies × copies, one lookup (the cell this pixel is in)
    vec2 cellSize = vec2(aspect(), 1.0) * 2.0 / copies, id = floor((p + vec2(aspect(), 1.0)) / cellSize);
    vec2 c = (id + 0.5) * cellSize - vec2(aspect(), 1.0);
    gl_FragColor = copyAt(p, c, size * 2.0 / copies * (0.5 + spacing));
    return;
  }
  for (int i = 0; i < 12; i++) {
    if (float(i) >= copies) break;
    float k = float(i), f = copies > 1.0 ? k / (copies - (arrange > 0.5 || arc < 1.0 ? 1.0 : 0.0)) : 0.0;
    vec2 c = arrange < 0.5 ? spacing * vec2(cos(f * arc * 6.2832 + PI * 0.5), sin(f * arc * 6.2832 + PI * 0.5)) * vec2(aspect(), 1.0) * 0.9
                          : vec2((f * 2.0 - 1.0) * spacing * aspect() * 0.9, 0.0);
    vec4 s = copyAt(p, c, size * (1.0 - shrink * f * 0.8));
    col = s + col * (1.0 - s.a); // later copies on top
  }
  gl_FragColor = col;
}`
})

// A full-frame copy of a node's input, kept for later frames (Hold, Interlace)
const copyMaterial = () => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv; uniform sampler2D map; void main() { gl_FragColor = texture2D(map, vUv); }', uniforms: { map: { value: black } }, depthTest: false })

// ---- Wrap: the picture on a ball, on a floor and ceiling running to the horizon, or on the walls of a tunnel. It
// repeats mirrored (left → right → left), so its edges always meet without a seam.
class Wrap extends shaderNode({
  type: 'effects/Wrap',
  textures: S,
  params: { size: [0.7, 0.1, 1.5], speed: [0.2, -2, 2], tilt: [0.2, -1, 1], fog: [0.4, 0, 1], repeat: [1, 1, 8, 1] },
  combos: { shape: ['sphere', 'plane', 'tunnel'] },
  uniforms: 'uniform float phase;',
  frag: /* glsl */ `
float tri(float x) { return 1.0 - abs(fract(x * 0.5) * 2.0 - 1.0); } // 0 → 1 → 0: mirrored repeat
void main() {
  vec2 p = cuv(vUv);
  if (shape < 0.5) {
    float r = length(p), edge = 1.0 - smoothstep(size - 2.0 / uRes.y, size, r);
    if (edge <= 0.0) { gl_FragColor = vec4(0); return; }
    vec3 n = vec3(p, sqrt(max(size * size - r * r, 0.0))) / size, m = n;
    m.yz = rot(tilt * 1.2) * m.yz;
    float lon = atan(m.x, m.z) / 6.2832 + phase * 0.1, lat = acos(clamp(m.y, -1.0, 1.0)) / PI;
    float light = 0.35 + 0.65 * max(dot(n, normalize(vec3(-0.4, 0.5, 0.8))), 0.0);
    gl_FragColor = texture2D(src, vec2(tri(lon * 2.0 * repeat), 1.0 - lat)) * light * edge;
    return;
  }
  float z, fade;
  vec2 uv;
  if (shape < 1.5) { // floor below the horizon, ceiling above
    z = size / max(abs(p.y), 1e-3);
    uv = vec2(tri((p.x * z * 0.5 + 0.5) * repeat), tri((z + phase) * 0.5 * repeat));
    fade = smoothstep(0.0, 0.02, abs(p.y));
  } else {
    float r = length(p);
    z = size * 0.5 / max(r, 1e-3);
    uv = vec2(tri((atan(p.y, p.x) / 6.2832 + 0.5) * 2.0 * repeat), tri((z + phase) * 0.5));
    fade = smoothstep(0.0, 0.05, r);
  }
  gl_FragColor = texture2D(src, uv) * exp(-z * fog * 0.35) * fade;
}`
}) {
  phase = 0 // speed is integrated: a wired speed surges smoothly
  update(u) {
    this.phase += this.param('speed') * clock.dt
    ;(u.phase ??= { value: 0 }).value = this.phase
  }
}
register(Wrap)

// ---- Hold: freezes the picture, and grabs a new still on each trigger (wire a beat or a Trigger) or every
// `interval` seconds: stutter and freeze-frame cuts
class Hold extends shaderNode({
  type: 'effects/Hold',
  textures: S,
  params: { amount: [1, 0, 1], trigger: [0, 0, 1], interval: [0, 0, 8] },
  uniforms: 'uniform sampler2D held;',
  frag: 'void main() { gl_FragColor = mix(texture2D(src, vUv), texture2D(held, vUv), amount); }'
}) {
  keep = makeTarget()
  copy = copyMaterial()
  edge = new Edge()
  grabbed = -Infinity
  update(u) {
    const iv = this.param('interval'), hit = this.edge.update(this.param('trigger'))
    if (hit || this.grabbed === -Infinity || (iv > 0 && clock.t - this.grabbed >= iv)) {
      this.copy.uniforms.map.value = this.tex('src')
      pass(this.copy, this.keep)
      this.grabbed = clock.t
    }
    ;(u.held ??= { value: null }).value = this.keep.texture
  }
  onRemoved() {
    super.onRemoved()
    freeTarget(this.keep)
    this.copy.dispose()
  }
}
register(Hold)

// ---- Interlace: alternate lines from this frame and the last, swapping each frame: the combing of old TV fields
class Interlace extends shaderNode({
  type: 'effects/Interlace',
  textures: S,
  params: { amount: [1, 0, 1], lines: [2, 1, 8, 1] },
  uniforms: 'uniform sampler2D last; uniform float field;',
  frag: /* glsl */ `
void main() {
  vec4 c = texture2D(src, vUv);
  bool old = mod(floor(gl_FragCoord.y / lines) + field, 2.0) > 0.5;
  gl_FragColor = old ? mix(c, texture2D(last, vUv), amount) : c;
}`
}) {
  keep = [makeTarget(), makeTarget()] // [last frame, this frame]
  copy = copyMaterial()
  field = 0
  update(u) {
    this.copy.uniforms.map.value = this.tex('src')
    pass(this.copy, this.keep[1])
    ;(u.last ??= { value: null }).value = this.keep[0].texture
    ;(u.field ??= { value: 0 }).value = this.field = 1 - this.field
    this.keep.reverse() // this frame becomes "last" for the next one
  }
  onRemoved() {
    super.onRemoved()
    this.keep.forEach(freeTarget)
    this.copy.dispose()
  }
}
register(Interlace)

// ---- Shatter: the picture broken into glass shards that shift and turn. Each output pixel asks the nearby shards
// "after your move, am I inside you?" and shows the first one that says yes; the gaps are transparent.
defineShaderNode({
  type: 'effects/Shatter',
  textures: S,
  params: { shards: [8, 3, 16], scatter: [0.3, 0, 1], // not 'break': a GLSL keyword
  drift: [0.2, 0, 1], edge: [0.3, 0, 1] },
  frag: /* glsl */ `
vec2 seed(vec2 c) { return c + 0.5 + (vec2(hash(c), hash(c + 31.7)) - 0.5) * 0.8; }
vec2 owner(vec2 q) { // which cell's seed is nearest to q, and the gap to the second nearest (0 on a crack)
  vec2 i = floor(q), best = i;
  float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y);
    float d = length(q - seed(c));
    if (d < d1) (d2 = d1, d1 = d, best = c); else if (d < d2) d2 = d;
  }
  return vec2(best.x + best.y * 1000.0, d2 - d1);
}
void main() {
  float k = shards * 0.5;
  vec2 g = cuv(vUv) * k, i = floor(g);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 c = i + vec2(x, y), h = vec2(hash(c + 7.1), hash(c + 3.3)) - 0.5;
    float t = uTime * 0.7 + hash(c) * 6.2832;
    vec2 off = h * scatter * 0.8 + drift * 0.15 * vec2(sin(t), cos(t * 0.8));
    float a = (hash(c + 11.9) - 0.5) * scatter * 0.8 + drift * 0.1 * sin(t * 0.6);
    vec2 s = seed(c), q = rot(-a) * (g - s - off) + s; // undo this shard's move
    vec2 o = owner(q);
    if (o.x != c.x + c.y * 1000.0) continue;
    vec2 uv = (q / k) / vec2(aspect(), 1.0) * 0.5 + 0.5;
    vec4 col = texture2D(src, uv);
    col.rgb += edge * (1.0 - smoothstep(0.0, 0.06, o.y)) * col.a; // a glint along the broken edge
    gl_FragColor = col;
    return;
  }
  gl_FragColor = vec4(0);
}`
})

// ---- Compression: blocky codec damage. Each block keeps its average colour plus coarsely rounded detail, colour is
// shared across bigger blocks (it bleeds), and some blocks glitch into their neighbour's colour.
defineShaderNode({
  type: 'effects/Compression',
  textures: S,
  params: { amount: [0.5, 0, 1], block: [8, 4, 32, 1], chroma: [0.5, 0, 1], glitch: [0.1, 0, 1] },
  frag: [
    COPY,
    {
      frag: /* glsl */ `
vec3 ycc(vec3 c) { return vec3(dot(c, vec3(0.299, 0.587, 0.114)), dot(c, vec3(-0.169, -0.331, 0.5)), dot(c, vec3(0.5, -0.419, -0.081))); }
vec3 rgb(vec3 y) { return vec3(y.x + 1.402 * y.z, y.x - 0.344 * y.y - 0.714 * y.z, y.x + 1.772 * y.y); }
void main() {
  vec2 id = floor(vUv * uRes / block), bc = (id + 0.5) * block / uRes;
  float lod = log2(block);
  vec4 c = texture2D(src, vUv);
  // glitched blocks: stuck on a neighbouring block's average for a moment
  if (hash(id + floor(uTime * 6.0)) < glitch * 0.25) { gl_FragColor = vec4(textureLod(uPass0, bc + vec2(block, 0) / uRes, lod).rgb, c.a); return; }
  vec3 base = textureLod(uPass0, bc, lod).rgb, d = c.rgb - base;
  float q = mix(24.0, 2.0, amount); // fewer steps of detail = more damage
  vec3 y = ycc(base + floor(d * q + 0.5) / q);
  vec2 cb = (floor(vUv * uRes / (block * 2.0)) + 0.5) * block * 2.0 / uRes;
  y.yz = mix(y.yz, ycc(textureLod(uPass0, cb, lod + 1.0).rgb).yz, chroma); // colour from a bigger block: it bleeds
  gl_FragColor = vec4(clamp(rgb(y), 0.0, 1.0) * c.a, c.a);
}`
    }
  ]
})

// ---- Signal loss: a weak analogue signal. Now and then the picture rolls (with the black sync bar), lines tear
// sideways and snow bursts through. A trigger pulse rolls it on cue as well.
const ROLL_TIME = 0.8 // seconds a triggered roll takes
class SignalLoss extends shaderNode({
  type: 'effects/Signal loss',
  textures: S,
  params: { roll: [0.3, 0, 1], trigger: [0, 0, 1], tear: [0.3, 0, 1], snow: [0.3, 0, 1] },
  uniforms: 'uniform float rollAt;',
  frag: /* glsl */ `
void main() {
  vec2 uv = vUv;
  float ev = floor(uTime * 0.6), local = fract(uTime * 0.6);
  // a roll: some 1.7 s windows the picture slides down a full frame (roll = how many), or one on each trigger
  float yoff = hash(vec2(ev, 1.3)) < roll ? smoothstep(0.1, 0.9, local) : 0.0, k = (uTime - rollAt) / ${ROLL_TIME};
  if (k >= 0.0 && k < 1.0) yoff = smoothstep(0.0, 1.0, k);
  uv.y = fract(uv.y + yoff);
  float bar = yoff > 0.0 ? smoothstep(0.0, 0.01, abs(uv.y - 0.03) - 0.03) : 1.0; // the sync bar between frames
  float burst = smoothstep(1.0 - tear, 1.05 - tear, noise(vec2(uTime * 3.0, 5.0)));
  uv.x += ((noise(vec2(uv.y * 30.0 + uTime * 20.0, 2.0)) - 0.5) * 0.15 + sin(uv.y * 200.0 + uTime * 50.0) * 0.004) * burst;
  vec4 c = texture2D(src, uv) * bar;
  float s = smoothstep(1.0 - snow, 1.05 - snow, noise(vec2(uTime * 2.0, 9.0))) * snow;
  c = mix(c, vec4(vec3(hash(floor(vUv * uRes * 0.5) + fract(uTime) * 91.0)), 1.0), s * 0.8);
  gl_FragColor = c;
}`
}) {
  edge = new Edge()
  update(u) {
    const now = globals.uTime.value, at = (u.rollAt ??= { value: -1e4 })
    // one roll at a time: pulses during a roll (a fast beat) don't restart it
    if (this.edge.update(this.param('trigger')) && now - at.value >= ROLL_TIME) at.value = now
    if (now < at.value) at.value = -1e4 // clock reset
  }
}
register(SignalLoss)

// ---- Wiggle 3D: depth without glasses for any picture. A depth map (the picture's brightness, or the `depth` input:
// bright = near) slides each pixel sideways by how far it is from the `focus` depth, back and forth: near things one
// way, far ones the other, so the picture rocks like a wigglegram. Each pixel looks up where it came from, refined a
// few times, as the shift depends on the depth there
class Wiggle3D extends shaderNode({
  type: 'effects/Wiggle 3D',
  textures: ['src', 'depth'],
  params: { amount: [0.015, 0, 0.06], wiggle: [3, 0.5, 6], focus: [0.5, 0, 1], soften: [0.4, 0, 1] },
  combos: { style: ['wiggle', 'sway'] },
  uniforms: 'uniform float depthOn, swing;',
  frag: [
    { mips: true, frag: 'void main() { gl_FragColor = vec4(vec3(luma((depthOn > 0.5 ? texture2D(depth, vUv) : texture2D(src, vUv)).rgb)), 1.0); }' },
    {
      frag: /* glsl */ `
float Z(vec2 uv) { return textureLod(uPass0, uv, soften * 6.0).r; } // softened: sharp depth edges tear
void main() {
  float k = swing * amount; // this frame's sideways shift (frame widths) per unit of depth from the focus
  vec2 q = vUv;
  for (int i = 0; i < 4; i++) q.x = vUv.x - k * (Z(q) - focus);
  gl_FragColor = texture2D(src, clamp(q, 0.0, 1.0));
}`
    }
  ]
}) {
  phase = 0
  update(u) {
    this.phase += this.param('wiggle') * clock.dt
    ;(u.swing ??= { value: 0 }).value = this.w.style.value === 'wiggle' ? (this.phase % 1 < 0.5 ? -1 : 1) : Math.sin(this.phase * 2 * Math.PI)
    ;(u.depthOn ??= { value: 0 }).value = this.input('depth') ? 1 : 0
  }
}
register(Wiggle3D)

// ---- Stereogram: a Magic Eye picture. The input's brightness is depth (bright = near). A pattern repeats across
// the frame; where the picture is near, the repeat is shorter, and relaxed (or crossed) eyes see the shape in 3D.
// Thimbleby, Inglis & Witten's SIRDS (1994): each point of the surface ties two pixels together, one for each eye,
// spaced by its depth and centred on it; a point one eye can't see (hidden behind something nearer) ties nothing.
// Copying from one side only (the simple way) leaves echoes of the shape that the eyes also fuse: it looks blurred.
// GPU form: pass 1 finds, for each pixel, the point whose right-eye pixel it is (its left partner); pass 2 follows
// those links leftwards to the first pixel with none, and takes that one's dot, so every tied pair matches.
const SIRDS = /* glsl */ `
float Z(float c) { // depth at column c on this row: 0 far … 1 near
  float z = textureLod(uPass0, vec2((c + 0.5) / uRes.x, vUv.y), soften * 4.0).r;
  return view < 0.5 ? z : 1.0 - z; // crossing the eyes swaps near and far
}
float strip0() { return floor(strip * uRes.x + 0.5); } // the repeat (px) far away
// eye distance E = 2 × the far repeat; mu set so the near repeat is (1 − depth) × the far one, as the slider says
float mu() { return 2.0 * depth / (1.0 + depth); }
float sep(float z) { float m = mu(), e = 2.0 * strip0(); return floor((1.0 - m * z) * e / (2.0 - m * z) + 0.5); }
`
class Stereogram extends shaderNode({
  type: 'effects/Stereogram',
  textures: ['src', 'pattern'],
  params: { depth: [0.3, 0, 0.5], strip: [0.1, 0.05, 0.2], dots: [2, 1, 8, 1], soften: [0.3, 0, 1], sat: [0.6, 0, 1] },
  // moving shapes: still dots slide where the shape changes, which shows its outline repeated across the picture;
  // new dots every frame shimmer evenly all over, so only the 3D shape stands out
  combos: { view: ['wall-eyed (relax)', 'cross-eyed'], motion: ['still dots', 'new dots every frame'] },
  uniforms: 'uniform float patternOn, seed;',
  frag: [
    { mips: true, frag: 'void main() { vec4 c = texture2D(src, vUv); gl_FragColor = vec4(vec3(luma(c.rgb)), 1.0); }' },
    {
      frag:
        SIRDS +
        /* glsl */ `
void main() { // r = how far left this pixel's partner is (px), 0 = none
  float i = floor(gl_FragCoord.x), m = mu(), e = 2.0 * strip0();
  // the point c whose pair ends here: its left pixel is c − floor(s/2), its right one s further on
  float c = i - ceil(strip0() / 2.0), s;
  for (int k = 0; k < 6; k++) (s = sep(Z(c)), c = i - (s - floor(s / 2.0)));
  float zc = Z(c);
  s = sep(zc);
  float found = c + s - floor(s / 2.0) == i && c - floor(s / 2.0) >= 0.0 ? s : 0.0;
  // hidden surfaces: the lines of sight from c to the two eyes rise as they go out; anything nearer above them blocks
  if (found > 0.0 && m > 0.001) {
    float far = (1.0 - zc) * m * e / (2.0 * (2.0 - m * zc)), step = max(1.0, ceil(far / 32.0));
    for (int k = 1; k <= 32; k++) {
      float t = float(k) * step, zt = zc + 2.0 * (2.0 - m * zc) * t / (m * e);
      if (zt >= 1.0) break;
      if (Z(c - t) >= zt || Z(c + t) >= zt) { found = 0.0; break; }
    }
  }
  gl_FragColor = vec4(found, 0.0, 0.0, 1.0);
}`
    },
    {
      frag:
        SIRDS +
        /* glsl */ `
void main() {
  // follow the links left to the first pixel of the chain: every pixel on it shows that one's dot
  float x = floor(gl_FragCoord.x);
  for (int i = 0; i < 160; i++) {
    float s = texelFetch(uPass1, ivec2(int(x), int(gl_FragCoord.y)), 0).r;
    if (s < 0.5) break;
    x -= s;
  }
  vec2 cell = vec2(x + 0.5, gl_FragCoord.y);
  vec4 c;
  if (patternOn > 0.5) c = texture2D(pattern, fract(cell / strip0() + seed * vec2(1.0, 0.618))); // the pattern image, tiled square
  else { // random coloured dots
    vec2 d = floor(cell / dots) + floor(seed * 997.0);
    c = vec4(hsv(hash(d), sat, 0.35 + 0.65 * hash(d + 7.7)), 1.0);
  }
  gl_FragColor = c;
}`
    }
  ]
}) {
  update(u) {
    ;(u.patternOn ??= { value: 0 }).value = this.input('pattern') ? 1 : 0
    ;(u.seed ??= { value: 0 }).value = this.combo('motion') ? Math.random() : 0
  }
}
register(Stereogram)

// ---- Goo: any shape (text, a logo, a dancer's mask) turns to liquid. Its exact distance field (jump flooding, as in
// Contours) is smoothly merged with drifting blobs, which fuse with it when they touch, and with drips: threads that
// hang from the shape in some columns, stretching and thinning until they let go. Drips and blobs take
// the colour of the shape's nearest edge; a slope from the distance gives a wet highlight.
defineShaderNode({
  type: 'effects/Goo',
  textures: S,
  params: { blobs: [5, 0, 12, 1], size: [0.05, 0.01, 0.25], goo: [0.05, 0, 0.25], drip: [0.4, 0, 1], speed: [0.5, 0, 3], shine: [0.5, 0, 1], level: [0.5, 0.01, 0.99] },
  combos: { from: ['alpha', 'brightness'] },
  uniforms: 'bool inside(vec2 uv) { vec4 c = texture2D(src, uv); return (from < 0.5 ? c.a : luma(c.rgb)) > level; }',
  frag: [
    ...edgeDistance,
    // the shape as a mipmapped mask: blurred, it gives the letters a smooth rounded bulge to light
    { mips: true, frag: 'void main() { gl_FragColor = vec4(vec3(inside(vUv) ? 1.0 : 0.0), 1.0); }' },
    {
      frag: /* glsl */ `
float shapeD(vec2 uv) { // signed distance to the shapes in screen heights (− inside)
  vec4 s = texture2D(uPass${JUMPS}, uv), c = texture2D(src, uv);
  float px = s.x < 0.0 ? 1e4 : length((s.xy - uv) * uRes), v = from < 0.5 ? c.a : luma(c.rgb);
  // right at the edge, the picture's own smooth (anti-aliased) edge rather than whole-pixel steps
  if (px < 2.0) return (level - v) * 2.0 / uRes.y;
  return (inside(uv) ? -px : px) / uRes.y;
}
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / max(k, 1e-5); return min(a, b) - h * h * k * 0.25; }
// a drip hanging in column "cell": look straight up from this pixel for the shape; within the drip's current
// length, this pixel is in a thread that thins as it stretches, with a round drop at its tip
float dripD(vec2 uv, float cell) {
  float col = 0.04, h = hash(vec2(cell, 7.0));
  if (h >= drip) return 1.0;
  float len = pow(fract(uTime * speed * 0.15 + h * 7.0), 2.0) * 0.3; // grows faster and faster, then lets go
  float xc = (cell + 0.5) * col, dx = uv.x * aspect() - xc, x = xc / aspect(), reach = len + 0.06, above = -1.0, lo = 0.0;
  // reach goes past the drop, so where the search gives up the drip is too far away to matter (no seams)
  for (int k = 0; k <= 16; k++) {
    float up = float(k) / 16.0 * reach;
    if (inside(vec2(x, uv.y + up))) { above = up; break; }
    lo = up;
  }
  if (above <= 0.0) return 1.0; // no shape above within reach, or the shape is right here (drips only hang below it)
  for (int k = 0; k < 6; k++) { // narrow down where the shape starts: smooth threads, round drops
    float mid = (lo + above) * 0.5;
    if (inside(vec2(x, uv.y + mid))) above = mid; else lo = mid;
  }
  // the thread starts as nothing at the shape (the smooth union makes the join) and thins as it stretches
  float r = mix(0.010, 0.004, clamp(above / max(len, 1e-3), 0.0, 1.0)) * smoothstep(0.0, 0.015, above);
  float thread = max(abs(dx) - r, above - len);
  return min(thread, length(vec2(dx, above - len)) - 0.013);
}
float gooD(vec2 uv) {
  float d = shapeD(uv), cell = floor(uv.x * aspect() / 0.04);
  // neighbours too (no seams); a small fixed blend just rounds the join. (Blending them by goo puffed every dripping
  // column out into a slab under the letters: ghost bands and filled-in holes.)
  for (int i = -1; i <= 1; i++) d = smin(d, dripD(uv, cell + float(i)), 0.012);
  for (int i = 0; i < 12; i++) {
    if (float(i) >= blobs) break;
    float k = float(i) + 1.0, t = uTime * speed * 0.3;
    vec2 c = vec2(0.5 + 0.45 * sin(t * (0.5 + 0.13 * k) + k * 1.7), 0.5 + 0.42 * cos(t * (0.4 + 0.11 * k) + k * 2.3));
    d = smin(d, length((uv - c) * vec2(aspect(), 1.0)) - size * (0.6 + 0.4 * hash(vec2(k, 1.0))), goo);
  }
  return d;
}
void main() {
  float d = gooD(vUv), aa = min(fwidth(d), 2.0 / uRes.y), m = 1.0 - smoothstep(-aa, aa, d); // capped: where d jumps (a drip's reach ends) no faint line
  vec4 s = texture2D(uPass${JUMPS}, vUv);
  // outside the shape: the colour of its nearest edge, 2 px in (the edge pixel itself may be the transparent side)
  vec4 c = texture2D(src, inside(vUv) || s.x < 0.0 ? vUv : s.xy + normalize(s.xy - vUv + 1e-6) * 2.0 / uRes);
  vec3 col = c.a > 0.01 ? c.rgb / c.a : vec3(0.8);
  // a wet bulge to light. The shape: the slope of its blurred mask, from neighbouring samples (smooth, no creases
  // down the strokes). Drips and blobs: tilted outwards in their outer few pixels, along the way their distance grows
  // (a thin thread reads as a cylinder). Blended by which one forms the surface here, so edges don't flicker.
  vec2 e = 1.5 / uRes;
  #define H(o) smoothstep(0.25, 0.95, textureLod(uPass${JUMPS + 1}, vUv + o, 2.5).r)
  vec3 nShape = normalize(vec3(-(H(vec2(e.x, 0)) - H(vec2(-e.x, 0))) * 4.0, -(H(vec2(0, e.y)) - H(vec2(0, -e.y))) * 4.0, 1.0));
  vec2 g = vec2(dFdx(d), dFdy(d));
  vec3 nGoo = normalize(vec3(g / max(length(g), 1e-6) * (1.0 - smoothstep(0.0, 0.003, -d)) * 0.8, 1.0));
  vec3 n = normalize(mix(nShape, nGoo, smoothstep(0.001, 0.006, shapeD(vUv) - d)));
  float spec = pow(max(dot(reflect(vec3(0, 0, -1), n), normalize(vec3(-0.4, 0.5, 0.8))), 0.0), 30.0) * shine;
  gl_FragColor = vec4(col * (0.85 + 0.15 * n.z) + spec, 1.0) * m; // a gentle sheen: strong shading turns pale goo grey in patches
}`
    }
  ]
})
