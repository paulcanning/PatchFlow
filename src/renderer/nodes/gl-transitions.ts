// Generated from gl-transitions 3.7.0 (github.com/gl-transitions/gl-transitions): a curated set,
// each under its own licence (author and licence below and in its source). See engine/glt.ts for how they're used.
/* eslint-disable */
import type { GltParam } from '../engine/glt'
export const GL_TRANSITIONS: { name: string; author: string; license: string; params: Record<string, GltParam>; glsl: string }[] = [
 {
  "name": "FadeColor",
  "author": "gre",
  "license": "MIT",
  "params": {
   "color": {
    "type": "vec4",
    "default": [
     0,
     0,
     0,
     1
    ]
   },
   "colorPhase": {
    "type": "float",
    "default": 0.4
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: A fade through a solid color, black by default\n// Tags: fade, color\n// @color Color to fade through\nuniform vec4 color; // = vec4(0.0, 0.0, 0.0, 1.0)\n// @range(0, 1) How long the color shows in the middle\nuniform float colorPhase; // = 0.4 ; // if 0.0, there is no black phase, if 0.9, the black phase is very important\nvec4 transition (vec2 uv) {\n  return mix(\n    mix(color, getFromColor(uv), smoothstep(1.0-colorPhase, 0.0, progress)),\n    mix(color, getToColor(uv), smoothstep(    colorPhase, 1.0, progress)),\n    progress);\n}\n"
 },
 {
  "name": "FlashFade",
  "author": "gre",
  "license": "MIT",
  "params": {
   "color": {
    "type": "vec3",
    "default": [
     0.9,
     0.4,
     0.2
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: A crossfade that brightens toward a color in the middle\n// Tags: fade, color, flash\n// @color Color the images brighten toward\nuniform vec3 color /* = vec3(0.9, 0.4, 0.2) */;\nvec4 transition (vec2 uv) {\n  return mix(\n    getFromColor(uv) + vec4(progress*color, 0.0),\n    getToColor(uv) + vec4((1.0-progress)*color, 0.0),\n    progress\n  );\n}\n"
 },
 {
  "name": "CrossZoom",
  "author": "rectalogic",
  "license": "MIT",
  "params": {
   "strength": {
    "type": "float",
    "default": 0.4
   }
  },
  "glsl": "// License: MIT\n// Author: rectalogic\n// Description: A crossfade through a strong zoom blur\n// Tags: zoom, blur, blend\n// Preview: 0.5\n// ported by gre from https://gist.github.com/rectalogic/b86b90161503a0023231\n\n// Converted from https://github.com/rectalogic/rendermix-basic-effects/blob/master/assets/com/rendermix/CrossZoom/CrossZoom.frag\n// Which is based on https://github.com/evanw/glfx.js/blob/master/src/filters/blur/zoomblur.js\n// With additional easing functions from https://github.com/rectalogic/rendermix-basic-effects/blob/master/assets/com/rendermix/Easing/Easing.glsllib\n\n// @range(0, 1) Blur strength\nuniform float strength; // = 0.4\n\nconst float PI = 3.141592653589793;\n\nfloat Linear_ease(in float begin, in float change, in float duration, in float time) {\n    return change * time / duration + begin;\n}\n\nfloat Exponential_easeInOut(in float begin, in float change, in float duration, in float time) {\n    if (time == 0.0)\n        return begin;\n    else if (time == duration)\n        return begin + change;\n    time = time / (duration / 2.0);\n    if (time < 1.0)\n        return change / 2.0 * pow(2.0, 10.0 * (time - 1.0)) + begin;\n    return change / 2.0 * (-pow(2.0, -10.0 * (time - 1.0)) + 2.0) + begin;\n}\n\nfloat Sinusoidal_easeInOut(in float begin, in float change, in float duration, in float time) {\n    return -change / 2.0 * (cos(PI * time / duration) - 1.0) + begin;\n}\n\nfloat rand (vec2 co) {\n  return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);\n}\n\nvec4 crossFade(in vec2 uv, in float dissolve) {\n    return mix(getFromColor(uv), getToColor(uv), dissolve);\n}\n\nvec4 transition(vec2 uv) {\n    vec2 texCoord = uv.xy / vec2(1.0).xy;\n\n    vec2 center = vec2(Linear_ease(0.25, 0.5, 1.0, progress), 0.5);\n    float dissolve = Exponential_easeInOut(0.0, 1.0, 1.0, progress);\n\n    // Mirrored sinusoidal loop. 0->strength then strength->0\n    float strength = Sinusoidal_easeInOut(0.0, strength, 0.5, progress);\n\n    vec4 color = vec4(0.0);\n    float total = 0.0;\n    vec2 toCenter = center - texCoord;\n\n    /* randomize the lookup values to hide the fixed number of samples */\n    float offset = rand(uv);\n\n    for (float t = 0.0; t <= 40.0; t++) {\n        float percent = (t + offset) / 40.0;\n        float weight = 4.0 * (percent - percent * percent);\n        color += crossFade(texCoord + toCenter * percent * strength, dissolve) * weight;\n        total += weight;\n    }\n    return color / total;\n}\n"
 },
 {
  "name": "WhipPan",
  "author": "gre",
  "license": "MIT",
  "params": {
   "direction": {
    "type": "vec2",
    "default": [
     -1,
     0
    ]
   },
   "blur": {
    "type": "float",
    "default": 0.4
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: A fast camera pan that streaks both images with motion blur, the incoming one arriving from the opposite side\n// Tags: slide, motion-blur, directional\n\n// @param Direction in which the images move\nuniform vec2 direction; // = vec2(-1.0, 0.0)\n// @range(0, 1) Length of the motion blur at full speed\nuniform float blur; // = 0.4\n\nconst int SAMPLES = 24;\n\n// The panned strip: the outgoing image, then the incoming one behind it\nvec4 strip(vec2 q, vec2 d) {\n  vec2 qt = q + d;\n  // which side of the seam between the two images (works for diagonals too)\n  if (dot(q - 0.5, -d) < 0.5 * dot(d, d)) {\n    return getFromColor(clamp(q, 0.0, 1.0));\n  }\n  return getToColor(clamp(qt, 0.0, 1.0));\n}\n\nfloat rand(vec2 co) {\n  return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);\n}\n\nvec4 transition(vec2 uv) {\n  vec2 d = sign(direction);\n  float p = progress;\n  float h = 1.0 - abs(2.0 * p - 1.0); // 0 at both ends, 1 in the middle\n  // mostly cubic, with a bit of linear so that it starts moving at once\n  float e = 0.5 * h * (0.1 + 0.9 * h * h);\n  float pos = p < 0.5 ? e : 1.0 - e;\n  float len = blur * h * (0.1 + 2.7 * h * h) / 2.8; // follows the speed\n\n  vec2 q = uv - d * pos;\n  // average along the motion, jittered to hide the sample steps\n  float jitter = rand(uv);\n  vec3 color = vec3(0.0);\n  float alpha = 0.0;\n  for (int i = 0; i < SAMPLES; i++) {\n    float t = (float(i) + jitter) / float(SAMPLES) - 0.5;\n    vec4 c = strip(q + d * t * len, d);\n    color += c.rgb * c.a;\n    alpha += c.a;\n  }\n  return vec4(color / max(alpha, 1e-5), alpha / float(SAMPLES));\n}\n"
 },
 {
  "name": "WhipSpin",
  "author": "gre",
  "license": "MIT",
  "params": {
   "turns": {
    "type": "float",
    "default": 1
   },
   "blur": {
    "type": "float",
    "default": 0.5
   },
   "chroma": {
    "type": "float",
    "default": 0.6
   },
   "zoom": {
    "type": "float",
    "default": 0.25
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The camera rolls faster and faster around the center of the frame, streaking the outgoing image in a spin blur, then the incoming one takes over mid-spin and slows to a stop\n// Tags: rotate, motion-blur, spin\n\n// @range(-3, 3) Total rotation, in turns, split between the two images (negative turns clockwise)\nuniform float turns; // = 1.0\n// @range(0, 1) Length of the motion blur along the spin\nuniform float blur; // = 0.5\n// @range(0, 1) How much the color channels split apart as the spin speeds up\nuniform float chroma; // = 0.6\n// @range(0, 1) How much the camera zooms in at the fastest point\nuniform float zoom; // = 0.25\n\nconst float PI = 3.141592653589793;\nconst int SAMPLES = 24;\n\nfloat hash(vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));\n  p3 += dot(p3, p3.yzx + 33.33);\n  return fract((p3.x + p3.y) * p3.z);\n}\n\nvec2 mirror(vec2 v) {\n  vec2 m = mod(v, 2.0);\n  return mix(m, 2.0 - m, step(1.0, m));\n}\n\n// the camera's roll angle at time t: the outgoing image speeds up until the middle,\n// then the incoming one, already turning, slows down to rest\nfloat rollAngle(float t) {\n  float halfTurn = PI * turns;\n  if (t < 0.5) {\n    float x = 2.0 * t;\n    return halfTurn * x * x * x;\n  }\n  float x = 2.0 - 2.0 * t;\n  return -halfTurn * x * x * x;\n}\n\nvec4 transition(vec2 uv) {\n  float p = progress;\n  float h = 1.0 - abs(2.0 * p - 1.0); // 0 at both ends, 1 at the cut\n  float shutter = blur * 0.1 * h;\n  float scale = 1.0 + zoom * h * h * h;\n  vec2 q = (uv - 0.5) * vec2(ratio, 1.0);\n  float jitter = hash(uv * vec2(ratio, 1.0) * 731.0);\n  vec3 color = vec3(0.0);\n  vec3 weight = vec3(0.0);\n  float alpha = 0.0;\n  for (int i = 0; i < SAMPLES; i++) {\n    float s = (float(i) + jitter) / float(SAMPLES) - 0.5;\n    float t = clamp(p + s * shutter, 0.0, 1.0);\n    float a = rollAngle(t);\n    float c = cos(a), sn = sin(a);\n    vec2 r = vec2(c * q.x + sn * q.y, -sn * q.x + c * q.y) / scale;\n    vec2 suv = mirror(r / vec2(ratio, 1.0) + 0.5);\n    vec4 col = t < 0.5 ? getFromColor(suv) : getToColor(suv);\n    // red trails behind and blue leads along the arc: the channels split with the speed\n    vec3 w = max(vec3(1.0 - 4.0 * chroma * s, 1.0, 1.0 + 4.0 * chroma * s), 0.0);\n    color += col.rgb * col.a * w;\n    weight += col.a * w;\n    alpha += col.a;\n  }\n  return vec4(color / max(weight, vec3(1e-5)), alpha / float(SAMPLES));\n}\n"
 },
 {
  "name": "DirectionalWarp",
  "author": "pschroen",
  "license": "MIT",
  "params": {
   "smoothness": {
    "type": "float",
    "default": 0.1
   },
   "direction": {
    "type": "vec2",
    "default": [
     -1,
     1
    ]
   }
  },
  "glsl": "// Author: pschroen\n// License: MIT\n// Description: A diagonal wipe with a warped, smeared edge\n// Tags: wipe, warp, directional\n\n// @param Softness of the edge\nuniform float smoothness; // = 0.1\n// @param Direction of the wipe\nuniform vec2 direction; // = vec2(-1.0, 1.0)\n\nconst vec2 center = vec2(0.5, 0.5);\n\nvec4 transition (vec2 uv) {\n  vec2 v = normalize(direction);\n  v /= abs(v.x) + abs(v.y);\n  float d = v.x * center.x + v.y * center.y;\n  float m = 1.0 - smoothstep(-smoothness, 0.0, v.x * uv.x + v.y * uv.y - (d - 0.5 + progress * (1.0 + smoothness)));\n  return mix(getFromColor((uv - 0.5) * (1.0 - m) + 0.5), getToColor((uv - 0.5) * m + 0.5), m);\n}\n"
 },
 {
  "name": "WarpSpeed",
  "author": "gre",
  "license": "MIT",
  "params": {
   "center": {
    "type": "vec2",
    "default": [
     0.5,
     0.5
    ]
   },
   "streaks": {
    "type": "float",
    "default": 160
   },
   "streakColor": {
    "type": "vec4",
    "default": [
     0.78,
     0.88,
     1,
     1
    ]
   },
   "strength": {
    "type": "float",
    "default": 0.6
   },
   "flash": {
    "type": "float",
    "default": 0.5
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The camera jumps to light speed: star streaks shoot out from the center and stretch longer and longer while the outgoing image is pulled into a radial smear, then after a flash the incoming image emerges from the center as the streaks shrink back\n// Tags: zoom, radial, light, motion-blur, space\n\n// @param Point the camera flies toward, from (0, 0) at the bottom left to (1, 1) at the top right\nuniform vec2 center; // = vec2(0.5, 0.5)\n// @range(20, 400) Number of star streaks around the center\nuniform float streaks; // = 160.0\n// @color Color of the streaks and of the flash, added as light\nuniform vec4 streakColor; // = vec4(0.78, 0.88, 1.0, 1.0)\n// @range(0, 1) Length of the streaks and of the radial smear\nuniform float strength; // = 0.6\n// @range(0, 1) Brightness of the flash at the peak of the jump\nuniform float flash; // = 0.5\n\nconst float PI = 3.141592653589793;\nconst int TAPS = 12;\n\nfloat hash(vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n  p3 += dot(p3, p3.yzx + 33.33);\n  return fract((p3.x + p3.y) * p3.z);\n}\n\n// one layer of stars: one per angular cell, flying outward and stretched along its ray\nfloat stars(float a, float r, float n, float layer, float travel, float speed, float reach) {\n  float cell = floor(a * n);\n  float h1 = hash(vec2(cell, layer));\n  float h2 = hash(vec2(cell, layer + 17.0));\n  float h3 = hash(vec2(cell, layer + 31.0));\n  float life = fract(h1 + travel * (0.6 + 0.8 * h2));\n  float head = reach * (0.05 + 1.05 * pow(life, 1.4));\n  float tail = head * (1.0 - min(0.9, speed * (0.15 + 0.5 * h3)));\n  float along = clamp((r - tail) / max(head - tail, 1e-4), 0.0, 1.0);\n  float inside = step(tail, r) * (1.0 - smoothstep(head - 0.006, head, r));\n  float profile = inside * along * along;\n  // thin across the ray, a bit wider away from the center, with a faint halo,\n  // faded out before the edges of the cell so that no seam shows between cells\n  float f = fract(a * n);\n  float cellWidth = 2.0 * PI * r / n;\n  float offset = 0.3 + 0.4 * h3;\n  float across = (f - offset) * cellWidth;\n  float width = min(0.0014 + 0.002 * r / reach, 0.15 * cellWidth);\n  float x = across * across / (width * width);\n  float line = (exp(-x) + 0.25 * exp(-x / 9.0)) * smoothstep(0.0, 0.2, min(f, 1.0 - f));\n  float fade = smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.9, 1.0, life));\n  return profile * line * fade * (0.4 + 0.6 * h2) * step(0.25, hash(vec2(cell, layer + 43.0)));\n}\n\n// an image pulled into a radial smear toward the center: scaled by k, blurred over a fraction b\nvec4 smear(vec2 uv, float k, float b, float jitter, bool incoming) {\n  if (b <= 0.0 && k >= 1.0) {\n    vec4 c = incoming ? getToColor(uv) : getFromColor(uv);\n    return vec4(c.rgb * c.a, c.a);\n  }\n  vec4 sum = vec4(0.0);\n  for (int i = 0; i < TAPS; i++) {\n    float s = k * (1.0 - b * (float(i) + jitter) / float(TAPS));\n    vec2 q = center + (uv - center) * s;\n    vec4 c = incoming ? getToColor(q) : getFromColor(q);\n    sum += vec4(c.rgb * c.a, c.a);\n  }\n  return sum / float(TAPS);\n}\n\nvec4 transition(vec2 uv) {\n  float p = progress;\n  vec2 aspect = vec2(ratio, 1.0);\n  vec2 d = (uv - center) * aspect;\n  float r = length(d);\n  // (nudged off zero, where atan is undefined)\n  float a = atan(d.y, d.x + 1e-6) / (2.0 * PI) + 0.5;\n  vec2 far = max(center, 1.0 - center) * aspect;\n  float reach = length(far);\n\n  float speed = sin(PI * p);\n  speed *= speed;\n  float travel = 3.0 * (p - sin(2.0 * PI * p) / (2.0 * PI));\n  float jitter = hash(floor(uv * aspect * 997.0));\n\n  float goOut = smoothstep(0.0, 0.55, p);\n  float goIn = 1.0 - smoothstep(0.45, 1.0, p);\n  float soft = 0.35 * reach;\n  float edge = mix(-soft, reach + soft, smoothstep(0.42, 0.78, p));\n  float m = 1.0 - smoothstep(edge - soft, edge, r);\n  vec4 before = vec4(0.0);\n  vec4 after = vec4(0.0);\n  if (m < 1.0) before = smear(uv, 1.0 - 0.3 * strength * goOut * goOut, 0.6 * strength * goOut, jitter, false);\n  if (m > 0.0) after = smear(uv, 1.0 - 0.3 * strength * goIn * goIn, 0.6 * strength * goIn, jitter, true);\n  vec4 c = mix(before, after, m);\n  float dark = p < 0.5 ? speed : speed * speed * speed;\n  c.rgb *= 1.0 - 0.65 * (0.5 + 0.5 * strength) * dark;\n\n  float n = max(floor(streaks), 1.0);\n  float len = speed * (0.5 + 1.5 * strength);\n  float s = stars(a, r, n, 1.0, travel, len, reach);\n  s += stars(fract(a + 0.37), r, max(floor(n * 0.71), 1.0), 2.0, travel * 1.3, len, reach);\n  float core = r / (0.35 * reach);\n  float peak = (p - 0.5) * 9.0;\n  float glow = flash * exp(-peak * peak) * speed * (0.35 + 0.9 * exp(-core * core));\n  vec3 light = streakColor.rgb * streakColor.a * (2.2 * s * speed + glow);\n  // light is added to the image, but adds no opacity\n  return c.a > 0.0 ? vec4(clamp(c.rgb / c.a + light, 0.0, 1.0), c.a) : vec4(0.0);\n}\n"
 },
 {
  "name": "SpeedLines",
  "author": "gre",
  "license": "MIT",
  "params": {
   "center": {
    "type": "vec2",
    "default": [
     0.5,
     0.5
    ]
   },
   "lineColor": {
    "type": "vec4",
    "default": [
     1,
     1,
     1,
     1
    ]
   },
   "density": {
    "type": "float",
    "default": 110
   },
   "focus": {
    "type": "float",
    "default": 0.35
   },
   "zoom": {
    "type": "float",
    "default": 0.12
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: Comic-style speed lines shoot in from the edges of the frame toward a focus point as the outgoing image punches in; at the peak it cuts to the incoming image, which settles back as the lines retract to the edges\n// Tags: comic, lines, radial, zoom, stylized\n\n// @param Point the lines converge to, from (0, 0) at the bottom left to (1, 1) at the top right\nuniform vec2 center; // = vec2(0.5, 0.5)\n// @color Color of the lines\nuniform vec4 lineColor; // = vec4(1.0, 1.0, 1.0, 1.0)\n// @range(30, 240) Number of lines around the focus point\nuniform float density; // = 110.0\n// @range(0, 1) Size of the clear area around the focus point at the peak, from almost nothing to the whole frame\nuniform float focus; // = 0.35\n// @range(0, 0.5) How much the images punch in toward the focus point\nuniform float zoom; // = 0.12\n\nconst float PI = 3.141592653589793;\nconst float AA = 0.0012;\n\nfloat hash12(vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n  p3 += dot(p3, p3.yzx + 33.33);\n  return fract((p3.x + p3.y) * p3.z);\n}\n\n// how far the lines are in, from 0 (all out of the frame) to 1 (peak), for a line with random h:\n// each line shoots in up to a little later than the others and retracts the same way\nfloat reachOf(float h) {\n  float d = 0.05 * h;\n  float a = 1.0 - clamp((progress - d) / 0.4, 0.0, 1.0);\n  float b = clamp((progress - 0.5 - d) / 0.4, 0.0, 1.0);\n  return (1.0 - a * a * a) * (1.0 - b * b * b);\n}\n\n// coverage of one layer of lines: n angular cells around the focus point (a in 0..1),\n// at most one tapered line per cell. e is the elliptical radius (1 at the edges of the frame),\n// r the radius in frame heights, E the elliptical radius where the ray leaves the frame\nfloat layer(float a, float e, float r, float n, float seed, float E) {\n  // (a can be exactly 1, which is cell 0 again)\n  float cell = mod(floor(a * n), n);\n  float h1 = hash12(vec2(cell, seed));\n  float h2 = hash12(vec2(cell, seed + 7.0));\n  float h3 = hash12(vec2(cell, seed + 13.0));\n  float on = step(0.22, h1);\n  float h4 = hash12(vec2(cell, seed + 50.0 + floor(progress * 12.0)));\n  // (a share of the way from the frame's edge to the focus point, so that the burst stays even\n  // when the focus point is off-center)\n  float len = 1.0 - 0.85 * h2 * h2 - 0.15 * h4;\n  float tipPeak = E * (1.0 - (1.0 - focus) * (0.55 + 0.45 * len));\n  float tip = mix(E + 0.05, tipPeak, reachOf(h3));\n  float t = clamp((e - tip) / max(E * (0.2 + 0.5 * h2), 1e-4), 0.0, 1.0);\n  float cellWidth = 2.0 * PI * r / n;\n  // its position across the cell, and its width, kept so that its antialiased edges stay in the cell\n  float offset = 0.3 + 0.4 * h3;\n  float width = min(cellWidth * (0.06 + 0.22 * h1) * sqrt(t), (0.5 - abs(offset - 0.5)) * cellWidth - AA);\n  float across = abs(fract(a * n) - offset) * cellWidth;\n  return on * (1.0 - smoothstep(width - AA, width + AA, across)) * step(tip, e);\n}\n\nvec4 transition(vec2 uv) {\n  float p = progress;\n  vec2 asp = vec2(ratio, 1.0);\n  vec2 d = (uv - center) * asp;\n  float r = length(d);\n  // (nudged off zero, where atan is undefined)\n  float a = atan(d.y, d.x + 1e-6) / (2.0 * PI) + 0.5;\n  // elliptical radius, following the shape of the frame: 1 at the middle of its edges\n  // when the focus point is in the middle\n  float e = length((uv - center) * 2.0);\n  // where the ray from the focus point through this pixel leaves the frame, so that every line\n  // enters the frame at once\n  vec2 w = uv - center;\n  vec2 room = vec2(w.x > 0.0 ? 1.0 - center.x : center.x, w.y > 0.0 ? 1.0 - center.y : center.y);\n  vec2 exits = room / max(abs(w), vec2(1e-6));\n  float E = e * min(exits.x, exits.y);\n\n  float k = p < 0.5 ? smoothstep(0.0, 0.5, p) : 1.0 - smoothstep(0.5, 1.0, p);\n  float s = 1.0 - zoom * k * k;\n  // (between the focus point and uv, so in the frame)\n  vec2 q = center + (uv - center) * s;\n  vec4 c = p < 0.5 ? getFromColor(q) : getToColor(q);\n\n  // two interleaved layers of lines so that their spacing looks random\n  float n = max(floor(density), 2.0);\n  float l = layer(a, e, r, n, 1.0, E);\n  l = max(l, layer(fract(a + 0.5 / n), e, r, n, 31.0, E));\n  l *= lineColor.a;\n\n  vec4 pc = vec4(c.rgb * c.a, c.a);\n  pc = pc * (1.0 - l) + vec4(lineColor.rgb, 1.0) * l;\n  return pc.a > 0.0 ? vec4(pc.rgb / pc.a, pc.a) : vec4(0.0);\n}\n"
 },
 {
  "name": "Cube",
  "author": "gre",
  "license": "MIT",
  "params": {
   "persp": {
    "type": "float",
    "default": 0.7
   },
   "unzoom": {
    "type": "float",
    "default": 0.3
   },
   "reflection": {
    "type": "float",
    "default": 0.4
   },
   "floating": {
    "type": "float",
    "default": 3
   },
   "shading": {
    "type": "float",
    "default": 0.5
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The two images are faces of a box that turns a quarter turn in perspective, the outgoing face darkening as it turns away, above a reflective floor\n// Tags: 3d, cube, rotate, reflection\n// Preview: 0.4\n// @range(0, 1) Amount of perspective\nuniform float persp; // = 0.7\n// @range(0, 1) How far the camera pulls back mid-turn, as a part of the frame\nuniform float unzoom; // = 0.3\n// @range(0, 1) Strength of the reflection\nuniform float reflection; // = 0.4\n// @range(0, 20) Gap between the box and its reflection, as a percentage of the frame height\nuniform float floating; // = 3.0\n// @range(0, 1) How much the faces darken as they turn away, and the shadow on the floor\nuniform float shading; // = 0.5\n\nconst float PI = 3.141592653589793;\nconst float EDGE = 0.002;\n\n// the ray (eye, dir) in the box's frame, the box turned by (c, s) around its vertical axis:\n// returns (distance along the ray, horizontal position on the face, height, face) with face 0 for\n// the outgoing image's face, 1 for the incoming one's, and a negative distance where it misses\nvec4 hitBox(vec3 eye, vec3 dir, float w, float c, float s) {\n  vec2 pivot = vec2(0.5 * w);\n  vec2 e = eye.xz - pivot;\n  vec2 o = vec2(e.x * c + e.y * s, -e.x * s + e.y * c) + pivot;\n  vec2 d = vec2(dir.x * c + dir.z * s, -dir.x * s + dir.z * c);\n  vec2 inv = 1.0 / vec2(d.x < 0.0 ? min(d.x, -1e-6) : max(d.x, 1e-6), d.y < 0.0 ? min(d.y, -1e-6) : max(d.y, 1e-6));\n  vec2 t0 = (vec2(0.0) - o) * inv;\n  vec2 t1 = (vec2(w) - o) * inv;\n  vec2 tn = min(t0, t1);\n  vec2 tf = max(t0, t1);\n  float tin = max(tn.x, tn.y);\n  if (tin <= 0.0 || tin > min(tf.x, tf.y)) return vec4(-1.0);\n  vec2 hit = o + tin * d;\n  float y = eye.y + tin * dir.y;\n  if (y < 0.0 || y > 1.0) return vec4(-1.0);\n  // the face first entered: z = 0 is the outgoing face, x = 0 the incoming one, the others are hidden\n  if (tn.y >= tn.x) {\n    if (d.y <= 0.0) return vec4(-1.0);\n    return vec4(tin, hit.x / w, y, 0.0);\n  }\n  if (d.x <= 0.0) return vec4(-1.0);\n  return vec4(tin, 1.0 - hit.y / w, y, 1.0);\n}\n\nvec4 transition(vec2 uv) {\n  float w = ratio;\n  float turn = progress * progress * (3.0 - 2.0 * progress);\n  float a = 0.5 * PI * turn;\n  float c = cos(a), s = sin(a);\n  if (progress >= 1.0) { c = 0.0; s = 1.0; }\n  // 0 at both ends, for exact images and hard edges there\n  float motion = sin(PI * clamp(progress, 0.0, 1.0));\n  float zoom = 1.0 + max(unzoom, 0.0) * motion;\n\n  // the front of the box is the screen: the camera keeps it framed, pulling back mid-turn\n  float dist = 0.8 * max(w, 1.0) / clamp(persp, 0.01, 1.0);\n  vec3 eye = vec3(0.5 * w, 0.5, -dist);\n  vec2 sp = (uv - 0.5) * zoom + 0.5;\n  vec3 dir = vec3(sp.x * w, sp.y, 0.0) - eye;\n\n  float px = EDGE * zoom * min(10.0 * motion, 1.0);\n  float shade0 = 1.0 - shading * (1.0 - c);\n  float shade1 = 1.0 - shading * (1.0 - s);\n\n  vec4 front = vec4(0.0);\n  vec4 b = hitBox(eye, dir, w, c, s);\n  if (b.x > 0.0) {\n    vec4 img = b.w < 0.5 ? getFromColor(vec2(b.y, b.z)) : getToColor(vec2(b.y, b.z));\n    float m = 1.0;\n    if (px > 0.0) {\n      float e = px * b.x;\n      vec3 n = b.w < 0.5 ? vec3(s, 0.0, -c) : vec3(-c, 0.0, -s);\n      float fore = max(abs(dot(n, normalize(dir))), 0.05);\n      float edge = b.w < 0.5 ? 1.0 - b.y : b.y;\n      m = clamp(min(b.z, 1.0 - b.z) / e, 0.0, 1.0)\n        * clamp(edge * w * fore / e, 0.0, 1.0);\n    }\n    // where the box covers the pixel, nothing behind it shows: the exact image at both ends\n    if (m >= 1.0 && img.a >= 1.0) {\n      return vec4(img.rgb * (b.w < 0.5 ? shade0 : shade1), img.a);\n    }\n    front = vec4(img.rgb * (b.w < 0.5 ? shade0 : shade1) * img.a, img.a) * m;\n  }\n\n  vec4 ground = vec4(0.0);\n  float h = 0.005 * max(floating, 0.0);\n  if (dir.y < 0.0 && motion > 0.0) {\n    float tf = -(eye.y + h) / dir.y;\n    vec3 f = eye + tf * dir;\n    vec3 meye = vec3(eye.x, -2.0 * h - eye.y, eye.z);\n    vec3 mdir = vec3(dir.x, -dir.y, dir.z);\n    vec4 r = hitBox(meye, mdir, w, c, s);\n    if (r.x > 0.0) {\n      vec4 img = r.w < 0.5 ? getFromColor(vec2(r.y, r.z)) : getToColor(vec2(r.y, r.z));\n      float k = clamp(reflection, 0.0, 1.0) * (1.0 - r.z) * (1.0 - r.z);\n      ground = vec4(img.rgb * (r.w < 0.5 ? shade0 : shade1) * img.a, img.a) * k;\n    }\n    vec2 q = f.xz - vec2(0.5 * w);\n    vec2 l = vec2(q.x * c + q.y * s, -q.x * s + q.y * c);\n    float soft = 0.03 + 1.5 * h;\n    float sh = shading * 0.7 * exp(-length(max(abs(l) - vec2(0.5 * w), 0.0)) / soft);\n    // only as opaque as the bottom of the nearest face\n    vec2 bl = l + vec2(0.5 * w);\n    sh *= l.y < l.x\n      ? getFromColor(vec2(clamp(bl.x / w, 0.0, 1.0), 0.0)).a\n      : getToColor(vec2(clamp(1.0 - bl.y / w, 0.0, 1.0), 0.0)).a;\n    ground = ground * (1.0 - sh) + vec4(0.0, 0.0, 0.0, sh);\n    ground *= min(6.0 * motion, 1.0);\n  }\n\n  vec4 color = front + ground * (1.0 - front.a);\n  return color.a > 0.0 ? vec4(color.rgb / color.a, color.a) : vec4(0.0);\n}\n"
 },
 {
  "name": "BookFlip",
  "author": "hong",
  "license": "MIT",
  "params": {
   "perspective": {
    "type": "float",
    "default": 0.5
   },
   "shading": {
    "type": "float",
    "default": 0.6
   },
   "curl": {
    "type": "float",
    "default": 0.5
   }
  },
  "glsl": "// Author: hong\n// License: MIT\n// Description: The right half of the outgoing image is a book page that turns over from right to left on the spine at the middle of the frame, curling near its free edge, its back bringing the left half of the incoming image\n// Tags: page, flip, 3d\n// Preview: 0.45\n\n// @range(0, 1) Strength of the perspective: the page grows as it lifts toward the viewer\nuniform float perspective; // = 0.5\n// @range(0, 1) How much the page darkens as it turns away from the light, and the shadows it casts\nuniform float shading; // = 0.6\n// @range(0, 1) How much the page bends near its free edge, which trails behind as it turns\nuniform float curl; // = 0.5\n\nconst float PI = 3.141592653589793;\nconst float EDGE = 0.0015;\nconst float CURL_PART = 0.45;\n// direction of the light, in (x, height toward the viewer)\nconst vec2 LIGHT = vec2(-0.447214, 0.894427);\n\nfloat cross2(vec2 a, vec2 b) {\n  return a.x * b.y - a.y * b.x;\n}\n\n// the page's angle, 0 lying on the right to PI lying on the left: eased, but never at rest\nfloat pageAngle() {\n  float p = clamp(progress, 0.0, 1.0);\n  return PI * p * (0.35 + p * (1.95 - 1.3 * p));\n}\n\n// The page is seen in a cross-section across the spine, in (x, height toward the viewer) from the spine:\n// a straight part at angle a from the spine, then, when k is not 0, an arc of curvature k centered on c up to its free edge,\n// extruded along y. Returns the nearest point of the page hit by the ray from eye along dir:\n// (ray length, distance along the page, angle there), with a negative ray length when it is missed.\nvec3 hitPage(vec2 eye, vec2 dir, float a, float k, float straight, vec2 c, float w) {\n  vec3 best = vec3(-1.0, 0.0, 0.0);\n  vec2 d = vec2(cos(a), sin(a));\n  float den = cross2(d, dir);\n  if (abs(den) > 1e-7) {\n    float u = cross2(eye, dir) / den;\n    float t = cross2(eye, d) / den;\n    if (t > 0.0 && u >= 0.0 && u <= straight) best = vec3(t, u, a);\n  }\n  if (k != 0.0) {\n    float r = 1.0 / k;\n    vec2 oc = eye - c;\n    float qa = dot(dir, dir);\n    float qb = dot(oc, dir);\n    float disc = qb * qb - qa * (dot(oc, oc) - r * r);\n    if (disc >= 0.0) {\n      float sq = sqrt(disc);\n      for (int i = 0; i < 2; i++) {\n        float t = (-qb + (i == 0 ? -sq : sq)) / qa;\n        if (t > 0.0 && (best.x < 0.0 || t < best.x)) {\n          // (sin(b), -cos(b)) where b is the angle of the page at that point\n          vec2 v = (oc + t * dir) * k;\n          float db = atan(v.x, -v.y) - a;\n          db -= 2.0 * PI * floor((db + PI) / (2.0 * PI));\n          float s = db / k;\n          if (s >= 0.0 && s <= w - straight) best = vec3(t, straight + s, a + db);\n        }\n      }\n    }\n  }\n  return best;\n}\n\nvec2 curlPoint(vec2 c, float k, float b) {\n  return c + vec2(sin(b), -cos(b)) / k;\n}\n\nvec4 transition (vec2 uv) {\n  float a = pageAngle();\n  float lift = sin(a);\n  float w = 0.5 * ratio;\n  float x = uv.x * ratio - w;\n  float dist = w * (1.0 + 1.5 / max(perspective, 0.01));\n  vec2 eye = vec2(0.0, dist);\n  vec2 dir = vec2(x, -dist);\n\n  vec2 d = vec2(cos(a), sin(a));\n  float k = -clamp(curl, 0.0, 1.0) * lift / (CURL_PART * w);\n  if (abs(k) * CURL_PART * w <= 1e-4) k = 0.0;\n  float straight = k != 0.0 ? (1.0 - CURL_PART) * w : w;\n  vec2 c = straight * d + vec2(-d.y, d.x) / (k != 0.0 ? k : 1.0);\n  vec2 bend = straight * d;\n  vec2 middle = k != 0.0 ? curlPoint(c, k, a + 0.5 * k * (w - straight)) : bend;\n  vec2 edge = k != 0.0 ? curlPoint(c, k, a + k * (w - straight)) : bend;\n\n  // anti-aliased edges, only once the page has left the frame's plane, so that it covers it exactly at both ends\n  float aa = EDGE * min(20.0 * lift, 1.0);\n  vec4 img = vec4(0.0);\n  float m = 0.0;\n  vec3 hit = hitPage(eye, dir, a, k, straight, c, w);\n  if (hit.x > 0.0) {\n    float t = hit.x;\n    float u = hit.y;\n    float b = hit.z;\n    vec2 pt = eye + t * dir;\n    float y = clamp(0.5 + (uv.y - 0.5) * t, 0.0, 1.0);\n    float edgeX = edge.x * dist / max(dist - edge.y, 1e-4);\n    m = aa > 0.0 && u > (k != 0.0 ? straight : 0.5 * w) ? clamp(abs(x - edgeX) / aa, 0.0, 1.0) : 1.0;\n    vec2 normal = vec2(-sin(b), cos(b));\n    bool front = dot(normal, eye - pt) > 0.0;\n    img = front\n      ? getFromColor(vec2(clamp(w + u, w, ratio) / ratio, y))\n      : getToColor(vec2(clamp(w - u, 0.0, w) / ratio, y));\n    float diffuse = max(dot(front ? normal : -normal, LIGHT), 0.0) / LIGHT.y;\n    float shade = mix(1.0, 0.25 + 0.75 * diffuse, shading);\n    shade *= 1.0 - 0.35 * shading * lift * exp(-u / (0.04 * w));\n    img.rgb *= shade;\n    if (m >= 1.0) return img;\n  }\n\n  vec4 color = x < 0.0 ? getFromColor(uv) : getToColor(uv);\n  vec2 toEdge = edge - vec2(x, 0.0);\n  float cosEdge = toEdge.x / max(length(toEdge), 1e-6);\n  float blocked = 0.5 * abs((x < 0.0 ? 1.0 : -1.0) - cosEdge);\n  float shadow = blocked * blocked * (3.0 - 2.0 * blocked);\n  float slope = -LIGHT.x / LIGHT.y;\n  vec3 reach = vec3(bend.x, middle.x, edge.x) + slope * vec3(bend.y, middle.y, edge.y);\n  float lo = min(0.0, min(reach.x, min(reach.y, reach.z)));\n  float hi = max(0.0, max(reach.x, max(reach.y, reach.z)));\n  float soft = max(0.25 * edge.y, 1e-5);\n  shadow = max(0.5 * shadow, 0.85 * clamp(min(x - lo, hi - x) / soft + 0.5, 0.0, 1.0) * min(4.0 * lift, 1.0));\n  color.rgb *= 1.0 - shading * shadow;\n  return mix(color, img, m);\n}\n"
 },
 {
  "name": "Doorway",
  "author": "gre",
  "license": "MIT",
  "params": {
   "reflection": {
    "type": "float",
    "default": 0.4
   },
   "perspective": {
    "type": "float",
    "default": 0.4
   },
   "depth": {
    "type": "float",
    "default": 3
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The outgoing image opens like double doors swinging toward the viewer, as the incoming one comes forward from the dark room behind, with a floor reflection\n// Tags: doors, 3d, reflection\n// Preview: 0.5\n\n// @range(0, 1) Strength of the floor reflection under the incoming image\nuniform float reflection; // = 0.4\n// @range(0, 1) Amount of perspective on the swinging doors\nuniform float perspective; // = 0.4\n// @range(1, 10) How far back the incoming image starts (1: no distance)\nuniform float depth; // = 3\n\nconst float PI = 3.141592653589793;\n\n// cast the view ray of screen point x (aspect units, the frame is 0..w) onto a leaf of\n// width w/2 hinged on the left edge and turned toward the viewer by angle a.\n// The eye is at (w/2, 0.5, -eye) and the frame at z = 0; returns (t, distance along the leaf)\n// where t scales the ray so that t = 1 is the frame plane\nvec2 leafHit (float x, float w, float eye, float a) {\n  float c = cos(a), s = sin(a);\n  float t = (eye * c - 0.5 * w * s) / (s * (x - 0.5 * w) + eye * c);\n  vec2 hit = vec2(0.5 * w + t * (x - 0.5 * w), eye * (t - 1.0));\n  return vec2(t, hit.x * c - hit.y * s);\n}\n\nfloat project (vec2 p, float w, float eye) {\n  return 0.5 * w + (p.x - 0.5 * w) * eye / (eye + p.y);\n}\n\nfloat easeInOut (float t) {\n  return t < 0.5 ? 4.0 * t * t * t : 1.0 - 4.0 * (1.0 - t) * (1.0 - t) * (1.0 - t);\n}\n\nvec4 room (vec2 uv, float x, float edgeL, float edgeR, float close, float dolly) {\n  float size = mix(max(depth, 1.0), 1.0, dolly);\n  vec2 p = (uv - 0.5) * size + 0.5;\n  // soft border while it is far, exactly sharp once it fills the frame\n  float soft = 0.004 * (size - 1.0) + 1e-6;\n  vec2 m = smoothstep(-soft, soft, p) * smoothstep(-soft, soft, 1.0 - p);\n  vec4 c = getToColor(clamp(p, 0.0, 1.0)) * (m.x * m.y);\n  if (p.y < 0.0) {\n    vec2 r = vec2(p.x, -1.2 * p.y - 0.02);\n    float f = reflection * (1.0 - r.y) * m.x * smoothstep(0.0, 0.01, r.y);\n    c += getToColor(clamp(r, 0.0, 1.0)) * f * (1.0 - m.y);\n  }\n  float wl = 0.03 + 0.12 * close;\n  float shadow = (1.0 - smoothstep(0.0, wl, x - edgeL)) + (1.0 - smoothstep(0.0, wl, edgeR - x));\n  float light = (1.0 + 0.6 * close * close) * (1.0 - 0.7 * close * min(shadow, 1.0));\n  return vec4(min(c.rgb * light, vec3(c.a)), c.a);\n}\n\nvec4 transition (vec2 uv) {\n  float w = ratio;\n  float x = uv.x * w;\n  // camera distance: the leaves always stay in front of it\n  float eye = max(w, 1.0) * (0.5 + 0.2 / max(perspective, 0.01));\n  float swing = progress * progress * (3.0 - 2.0 * progress);\n  float a = min(atan(2.0 * eye / w) + 0.1, 0.5 * PI) * swing;\n  float dolly = mix(easeInOut(progress), progress, 0.3);\n  float hw = 0.5 * w;\n  vec2 front = hw * vec2(cos(a), -sin(a));\n  float thick = 0.02 * w * (1.0 - smoothstep(0.8, 1.0, swing));\n  float edgeL = project(front, w, eye);\n  float backL = project(front + thick * vec2(sin(a), cos(a)), w, eye);\n  float close = 1.0 - swing;\n  vec4 back = room(uv, x, backL, w - backL, close, dolly);\n  // the leaf on this side of the frame (each one stays in its own half)\n  bool left = x < hw;\n  float lx = left ? x : w - x;\n  vec2 hit = leafHit(lx, w, eye, a);\n  float s = clamp(hit.y, 0.0, hw);\n  float v = 0.5 + (uv.y - 0.5) * hit.x;\n  vec4 leaf = getFromColor(clamp(vec2(left ? s / w : 1.0 - s / w, v), 0.0, 1.0));\n  leaf.rgb *= 1.0 - 0.5 * (1.0 - cos(a)) - 0.25 * sin(a) * (s / hw);\n  vec4 side = getFromColor(clamp(vec2(left ? 0.499 : 0.501, v), 0.0, 1.0));\n  side.rgb = min(side.rgb * 1.5, vec3(side.a));\n  // sharp at both ends, so that nothing of the doors is left at the start and the end\n  float aa = 0.003 * min(1.0, 20.0 * min(a, close)) + 1e-6;\n  vec4 c = mix(back, side, smoothstep(-aa, aa, backL - lx));\n  return mix(c, leaf, smoothstep(-aa, aa, edgeL - lx));\n}\n"
 },
 {
  "name": "Swap",
  "author": "gre",
  "license": "MIT",
  "params": {
   "reflection": {
    "type": "float",
    "default": 0.4
   },
   "perspective": {
    "type": "float",
    "default": 0.2
   },
   "depth": {
    "type": "float",
    "default": 3
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The two images swap places in 3D, with a floor reflection\n// Tags: 3d, swap, reflection\n// @param Strength of the reflection\nuniform float reflection; // = 0.4\n// @param Amount of perspective\nuniform float perspective; // = 0.2\nuniform float depth; // = 3.0\n \nconst vec4 black = vec4(0.0); // where no image is drawn: transparent\nconst vec2 boundMin = vec2(0.0, 0.0);\nconst vec2 boundMax = vec2(1.0, 1.0);\n \nbool inBounds (vec2 p) {\n  return all(lessThan(boundMin, p)) && all(lessThan(p, boundMax));\n}\n \nvec2 project (vec2 p) {\n  return p * vec2(1.0, -1.2) + vec2(0.0, -0.02);\n}\n \nvec4 bgColor (vec2 p, vec2 pfr, vec2 pto) {\n  vec4 c = black;\n  pfr = project(pfr);\n  if (inBounds(pfr)) {\n    c += mix(black, getFromColor(pfr), reflection * mix(1.0, 0.0, pfr.y));\n  }\n  pto = project(pto);\n  if (inBounds(pto)) {\n    c += mix(black, getToColor(pto), reflection * mix(1.0, 0.0, pto.y));\n  }\n  return c;\n}\n \nvec4 transition(vec2 p) {\n  vec2 pfr, pto = vec2(-1.);\n \n  float size = mix(1.0, depth, progress);\n  float persp = perspective * progress;\n  pfr = (p + vec2(-0.0, -0.5)) * vec2(size/(1.0-perspective*progress), size/(1.0-size*persp*p.x)) + vec2(0.0, 0.5);\n \n  size = mix(1.0, depth, 1.-progress);\n  persp = perspective * (1.-progress);\n  pto = (p + vec2(-1.0, -0.5)) * vec2(size/(1.0-perspective*(1.0-progress)), size/(1.0-size*persp*(0.5-p.x))) + vec2(1.0, 0.5);\n\n  if (progress < 0.5) {\n    if (inBounds(pfr)) {\n      return getFromColor(pfr);\n    }\n    if (inBounds(pto)) {\n      return getToColor(pto);\n    }  \n  }\n  if (inBounds(pto)) {\n    return getToColor(pto);\n  }\n  if (inBounds(pfr)) {\n    return getFromColor(pfr);\n  }\n  return bgColor(p, pfr, pto);\n}\n"
 },
 {
  "name": "InsideCube",
  "author": "gre",
  "license": "MIT",
  "params": {
   "direction": {
    "type": "vec2",
    "default": [
     1,
     0
    ]
   },
   "fov": {
    "type": "float",
    "default": 90
   },
   "shading": {
    "type": "float",
    "default": 0.6
   },
   "background": {
    "type": "vec4",
    "default": [
     0.09,
     0.09,
     0.1,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The camera stands inside a cube: the outgoing image covers the wall in front of it and the view turns toward the next inner wall, so the outgoing image swings away in perspective as the incoming one turns into view, the walls darkening into the shaded inner corner between them\n// Tags: 3d, cube, rotate, perspective, directional\n\n// @param Direction the view turns toward, snapped to its main axis (left, right, up or down): the incoming image is on the wall on that side\nuniform vec2 direction; // = vec2(1.0, 0.0)\n// @range(60, 120) Field of view along the turn, in degrees: at 90 the camera stays at the center of the cube, a wider view makes the walls recede more\nuniform float fov; // = 90.0\n// @range(0, 1) How much the walls darken as they turn away, and the shadow in the inner corners of the cube\nuniform float shading; // = 0.6\n// @color Color of the other faces of the cube, seen where the two walls leave the frame uncovered during the turn\nuniform vec4 background; // = vec4(0.09, 0.09, 0.1, 1.0)\n\nconst float PI = 3.141592653589793;\nconst float EDGE = 0.002;\n\nvec4 premultiply(vec4 c) {\n  return vec4(c.rgb * c.a, c.a);\n}\n\nfloat cornerShadow(float dist, float size) {\n  float k = 1.0 - smoothstep(0.0, size, dist);\n  return k * k;\n}\n\n// the image on a wall at the point l of the wall, in frame heights from its center (l.x along\n// the turn, l.y across), premultiplied; s and vertical undo the mirroring and the swap of axes\n// that transition() applies to the frame coordinates\nvec4 wallColor(vec2 l, bool incoming, bool vertical, float s) {\n  vec2 h = vec2(l.x * s, l.y);\n  vec2 p = vertical ? h.yx : h;\n  vec2 st = clamp(p / vec2(ratio, 1.0) + 0.5, 0.0, 1.0);\n  return premultiply(incoming ? getToColor(st) : getFromColor(st));\n}\n\nvec4 transition(vec2 uv) {\n  bool vertical = abs(direction.y) > abs(direction.x);\n  float s = (vertical ? direction.y : direction.x) < 0.0 ? -1.0 : 1.0;\n  // q.x: along the turn, toward the incoming wall; q.y: across; in frame heights\n  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);\n  vec2 q = vertical ? p.yx : p;\n  q.x *= s;\n  float A = vertical ? 0.5 : 0.5 * ratio;\n  float B = vertical ? 0.5 * ratio : 0.5;\n  // focal length: a wall exactly fills the frame when seen square from that distance\n  // (below about 53 degrees the camera would stand outside the cube)\n  float F = A / tan(radians(clamp(fov, 55.0, 170.0)) * 0.5);\n\n  float e = smoothstep(0.0, 1.0, progress);\n  float th = 0.5 * PI * e;\n  float c = cos(th);\n  float sn = sin(th);\n  float amount = max(sin(PI * e), 0.0); // 0 at both ends, so the images are untouched there\n  float aa = EDGE * min(1.0, 40.0 * amount) + 1e-6;\n  float shadow = shading * min(1.0, 4.0 * amount);\n\n  // in the plane of the turn (a: along, z: depth), the outgoing wall is z = F, a in [-A, A],\n  // the incoming wall is a = A, z in [F - 2A, F]; the camera starts in front of the center of\n  // the first one and ends in front of the center of the second one\n  vec2 cam = (A - F) * e * vec2(1.0, -1.0);\n  vec2 d = vec2(q.x * c + F * sn, F * c - q.x * sn);\n\n  vec2 P = vec2(A, F) - cam;\n  float sc = F * (P.x * c - P.y * sn) / max(P.x * sn + P.y * c, 1e-6);\n\n  float tf = d.y > 1e-6 ? (F - cam.y) / d.y : 1e6;\n  float af = cam.x + tf * d.x;\n  vec2 lf = vec2(af, q.y * tf);\n  float ti = d.x > 1e-6 ? (A - cam.x) / d.x : 1e6;\n  float ai = (F - A) - (cam.y + ti * d.y);\n  vec2 li = vec2(ai, q.y * ti);\n\n  float size = 0.8 * min(A, B);\n  float edgeF = cornerShadow(A - af, size) + 0.5 * cornerShadow(B - abs(lf.y), size);\n  float edgeI = cornerShadow(ai + A, size) + 0.5 * cornerShadow(B - abs(li.y), size);\n  float shadeF = (1.0 - shading * 0.8 * (1.0 - c)) * (1.0 - 0.7 * shadow * min(edgeF, 1.0));\n  float shadeI = (1.0 - shading * 0.8 * (1.0 - sn)) * (1.0 - 0.7 * shadow * min(edgeI, 1.0));\n\n  // how much of the pixel each wall covers, from distances on screen in frame heights: split at\n  // the corner line, cut across by the edges of the walls (lb = q.y * t), and at their far\n  // edges (along the wall, a moves F * t / d.depth times faster than q.x)\n  float wF = clamp(0.5 + (sc - q.x) / aa, 0.0, 1.0);\n  float covF = wF * clamp(0.5 + (B / tf - abs(q.y)) / aa, 0.0, 1.0)\n    * clamp(0.5 + (af + A) * d.y / (tf * F * aa), 0.0, 1.0);\n  float covI = (1.0 - wF) * clamp(0.5 + (B / ti - abs(q.y)) / aa, 0.0, 1.0)\n    * clamp(0.5 + (A - ai) * d.x / (ti * F * aa), 0.0, 1.0);\n  vec4 colF = covF > 0.0 ? wallColor(lf, false, vertical, s) : vec4(0.0);\n  vec4 colI = covI > 0.0 ? wallColor(li, true, vertical, s) : vec4(0.0);\n  colF.rgb *= shadeF;\n  colI.rgb *= shadeI;\n\n  vec4 bg = premultiply(background);\n  float cov = covF + covI;\n  if (cov < 1.0) {\n    float tb = min(B / max(abs(q.y), 1e-6), min(tf, ti));\n    vec2 fl = cam + tb * d;\n    float edgeB = cornerShadow(F - fl.y, size) + cornerShadow(A - fl.x, size);\n    bg.rgb *= 1.0 - 0.5 * shadow * min(edgeB, 1.0);\n  }\n  vec4 col = colF * covF + colI * covI + bg * (1.0 - cov);\n  return col.a > 0.0 ? vec4(col.rgb / col.a, col.a) : vec4(0.0);\n}\n"
 },
 {
  "name": "Globe",
  "author": "gre",
  "license": "MIT",
  "params": {
   "size": {
    "type": "float",
    "default": 0.42
   },
   "shading": {
    "type": "float",
    "default": 0.7
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The outgoing image curls round into a shaded globe like a world map over a soft blurred backdrop; the globe spins half a turn to bring the incoming image round from its far side, which then unrolls flat to fill the frame\n// Tags: 3d, sphere, globe, spin, wrap\n\n// @range(0.25, 0.5) Radius of the globe, relative to the shorter side of the frame\nuniform float size; // = 0.42\n// @range(0, 1) Strength of the light and shading on the globe\nuniform float shading; // = 0.7\n\nconst float PI = 3.14159265;\nconst float D = 2.0;\nconst vec3 LIGHT = vec3(-0.45, 0.5, -0.74) / 1.00005;\n\nvec2 mirror(vec2 v) {\n  return 1.0 - abs(1.0 - mod(v, 2.0));\n}\n\n// series near 0: atan and asin are coarse at small arguments on some targets, and the\n// globe starts with a huge radius where these angles are tiny\nfloat arc(float y, float x) {\n  float q = y / max(x, 1e-7);\n  float q2 = q * q;\n  return abs(q) < 0.25 ? q * (1.0 - q2 * (1.0 / 3.0 - q2 * (0.2 - q2 / 7.0))) : atan(y, max(x, 1e-7));\n}\n\nfloat lat(float s) {\n  float s2 = s * s;\n  return abs(s) < 0.25 ? s * (1.0 + s2 * (1.0 / 6.0 + s2 * (0.075 + s2 * 0.0446429))) : asin(clamp(s, -1.0, 1.0));\n}\n\nvec4 backdrop(vec2 uv, float w, float s) {\n  vec2 q = 0.5 + (uv - 0.5) * (1.0 - 0.1 * w);\n  vec4 c = vec4(0.0);\n  vec2 g = vec2(1.0, 0.0);\n  // golden-angle spiral\n  mat2 turn = mat2(-0.73736887, 0.67549029, -0.67549029, -0.73736887);\n  for (int i = 0; i < 24; i++) {\n    vec2 o = 0.04 * w * sqrt((float(i) + 0.5) / 24.0) * g * vec2(1.0 / ratio, 1.0);\n    vec4 x = mix(getFromColor(mirror(q + o)), getToColor(mirror(q + o)), s);\n    c += vec4(x.rgb * x.a, x.a);\n    g = turn * g;\n  }\n  return vec4(c.rgb / max(c.a, 1e-6) * (1.0 - 0.4 * w), c.a / 24.0);\n}\n\nvec4 transition(vec2 uv) {\n  float p = progress;\n  // the globe's apparent size shrinks about linearly with w\n  float w = min(smoothstep(0.0, 0.48, p), 1.0 - smoothstep(0.52, 1.0, p));\n  float spin = smoothstep(0.2, 0.8, p);\n  float r1 = size * min(ratio, 1.0);\n  float wc = max(w, 1e-4);\n  float R = r1 / wc;\n  // squeeze so that at full curl each image covers exactly one hemisphere\n  float ax = mix(1.0, ratio / (PI * r1), w);\n  float a = PI * spin;\n  // once turning, the images stretch round their hemispheres so no gap opens between them\n  float closed = smoothstep(0.0, 0.6, min(a, PI - a));\n  float L = mix(0.5 * ratio * wc / (r1 * ax), 0.5 * PI, closed);\n  float ay = mix(1.0, 1.0 / (PI * r1), w);\n\n  vec2 sc = (uv - 0.5) * vec2(ratio, 1.0);\n  vec3 d = normalize(vec3(sc, D));\n  // sphere centre at (0, 0, D + R) with its front point at z = D; |o - c|^2 - R^2 without cancellation\n  float b = -(D + R) * d.z;\n  float cc = D * D + 2.0 * D * R;\n  float disc = max(b * b - cc, 0.0);\n  float t = cc / (-b + sqrt(disc));\n  vec3 h = d * t;\n  vec3 n = vec3(h.xy, h.z - D - R) / R;\n  float cs = cos(a), sn = sin(a);\n  vec3 m = vec3(cs * n.x + sn * n.z, n.y, -sn * n.x + cs * n.z);\n  bool back = m.z > 0.0;\n  float lon = back ? -arc(m.x, m.z) : arc(m.x, -m.z);\n  vec2 tuv = vec2(0.5 * lon / L, R * lat(m.y) * ay) + 0.5;\n\n  float rs = D * R / sqrt(cc);\n  float ds = length(sc);\n  float aa = 0.003 * min(1.0, 20.0 * w) + 1e-6;\n  // no edge fade along the seam once the two images meet there\n  vec2 e = min(tuv, 1.0 - tuv) * vec2(ratio, 1.0) + vec2(closed * aa, 0.0);\n  float cov = clamp(0.5 + min(e.x, e.y) / aa, 0.0, 1.0) * clamp(0.5 + (rs - ds) / aa, 0.0, 1.0);\n\n  vec4 bg = cov < 1.0 ? backdrop(uv, w, spin) : vec4(0.0);\n  float shadow = 1.0 - smoothstep(0.85 * rs, 1.3 * rs, length(sc - vec2(0.03, -0.05) * rs));\n  bg.rgb *= 1.0 - 0.45 * w * shadow;\n\n  vec4 col = back ? getToColor(clamp(tuv, 0.0, 1.0)) : getFromColor(clamp(tuv, 0.0, 1.0));\n  float diff = max(dot(n, LIGHT), 0.0) / -LIGHT.z;\n  float k = shading * w;\n  float seam = 1.0 - 0.6 * k * (1.0 - smoothstep(0.0, 0.03, abs(m.z)));\n  float spec = pow(max(dot(reflect(-LIGHT, n), -d), 0.0), 30.0);\n  col.rgb = col.rgb * mix(1.0, 0.2 + 0.85 * diff, k) * seam + 0.3 * k * spec;\n  vec4 o = mix(vec4(bg.rgb * bg.a, bg.a), vec4(col.rgb * col.a, col.a), cov);\n  return vec4(o.rgb / max(o.a, 1e-6), o.a);\n}\n"
 },
 {
  "name": "Fold",
  "author": "nwoeanhinnogaehr",
  "license": "MIT",
  "params": {},
  "glsl": "// Author: nwoeanhinnogaehr\n// License: MIT\n// Description: The incoming image unfolds from the left while the outgoing one folds away to the right\n// Tags: fold, slide, horizontal\n// Ported from https://gist.github.com/nwoeanhinnogaehr/f6fc39f4cfcbb97f96a6\n\nvec4 transition(vec2 uv) {\n  // Only sample the visible side: the other one divides by zero at progress 0 and 1.\n  if (progress == 0.0 || uv.x > progress) return getFromColor((uv - vec2(progress, 0.0)) / vec2(1.0 - progress, 1.0));\n  return getToColor(uv / vec2(progress, 1.0));\n}\n"
 },
 {
  "name": "InvertedPageCurl",
  "author": "Hewlett-Packard",
  "license": "BSD 3 Clause",
  "params": {},
  "glsl": "// Author: Hewlett-Packard\n// License: BSD 3 Clause\n// Description: The outgoing image curls away like a page, revealing the incoming one\n// Tags: page, curl, 3d\n// http://rectalogic.github.io/webvfx/examples_2transition-shader-pagecurl_8html-example.html\n\n/*\nCopyright (c) 2010 Hewlett-Packard Development Company, L.P. All rights reserved.\n\nRedistribution and use in source and binary forms, with or without\nmodification, are permitted provided that the following conditions are\nmet:\n\n   * Redistributions of source code must retain the above copyright\n     notice, this list of conditions and the following disclaimer.\n   * Redistributions in binary form must reproduce the above\n     copyright notice, this list of conditions and the following disclaimer\n     in the documentation and/or other materials provided with the\n     distribution.\n   * Neither the name of Hewlett-Packard nor the names of its\n     contributors may be used to endorse or promote products derived from\n     this software without specific prior written permission.\n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS\n\"AS IS\" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT\nLIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR\nA PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT\nOWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,\nSPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT\nLIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,\nDATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY\nTHEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT\n(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE\nOF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.\nin vec2 texCoord;\n*/\n\nconst float MIN_AMOUNT = -0.4;\nconst float MAX_AMOUNT = 1.5;\n\nconst float PI = 3.141592653589793;\n\nconst float scale = 512.0;\nconst float sharpness = 3.0;\n\nconst float cylinderRadius = 1.0 / PI / 2.0;\n\n// These depend on the progress uniform and must be computed per-fragment.\n// Global initializers with uniforms are invalid in GLSL ES and fail on Mesa.\nfloat amount;\nfloat cylinderCenter;\nfloat cylinderAngle;\n\nvec3 hitPoint(float hitAngle, float yc, vec3 point, mat3 rrotation)\n{\n        float hitPoint = hitAngle / (2.0 * PI);\n        point.y = hitPoint;\n        return rrotation * point;\n}\n\nvec4 antiAlias(vec4 color1, vec4 color2, float distanc)\n{\n        distanc *= scale;\n        if (distanc < 0.0) return color2;\n        if (distanc > 2.0) return color1;\n        float dd = pow(1.0 - distanc / 2.0, sharpness);\n        return ((color2 - color1) * dd) + color1;\n}\n\nfloat distanceToEdge(vec3 point)\n{\n        float dx = abs(point.x > 0.5 ? 1.0 - point.x : point.x);\n        float dy = abs(point.y > 0.5 ? 1.0 - point.y : point.y);\n        if (point.x < 0.0) dx = -point.x;\n        if (point.x > 1.0) dx = point.x - 1.0;\n        if (point.y < 0.0) dy = -point.y;\n        if (point.y > 1.0) dy = point.y - 1.0;\n        if ((point.x < 0.0 || point.x > 1.0) && (point.y < 0.0 || point.y > 1.0)) return sqrt(dx * dx + dy * dy);\n        return min(dx, dy);\n}\n\nvec4 seeThrough(float yc, vec2 p, mat3 rotation, mat3 rrotation)\n{\n        float hitAngle = PI - (acos(clamp(yc / cylinderRadius, -1.0, 1.0)) - cylinderAngle);\n        vec3 point = hitPoint(hitAngle, yc, rotation * vec3(p, 1.0), rrotation);\n        if (yc <= 0.0 && (point.x < 0.0 || point.y < 0.0 || point.x > 1.0 || point.y > 1.0))\n        {\n            return getToColor(p);\n        }\n\n        if (yc > 0.0) return getFromColor(p);\n\n        vec4 color = getFromColor(point.xy);\n        vec4 tcolor = vec4(0.0);\n\n        return antiAlias(color, tcolor, distanceToEdge(point));\n}\n\nvec4 seeThroughWithShadow(float yc, vec2 p, vec3 point, mat3 rotation, mat3 rrotation)\n{\n        float shadow = distanceToEdge(point) * 30.0;\n        shadow = (1.0 - shadow) / 3.0;\n\n        if (shadow < 0.0) shadow = 0.0; else shadow *= amount;\n\n        vec4 shadowColor = seeThrough(yc, p, rotation, rrotation);\n        shadowColor.r -= shadow;\n        shadowColor.g -= shadow;\n        shadowColor.b -= shadow;\n\n        return shadowColor;\n}\n\nvec4 backside(float yc, vec3 point)\n{\n        vec4 color = getFromColor(point.xy);\n        float gray = (color.r + color.b + color.g) / 15.0;\n        gray += (8.0 / 10.0) * (pow(max(0.0, 1.0 - abs(yc / cylinderRadius)), 2.0 / 10.0) / 2.0 + (5.0 / 10.0));\n        color.rgb = vec3(gray);\n        return color;\n}\n\nvec4 behindSurface(vec2 p, float yc, vec3 point, mat3 rrotation)\n{\n        float safeAmount = amount >= 0.0 ? max(amount, 1e-4) : min(amount, -1e-4);\n        float shado = (1.0 - ((-cylinderRadius - yc) / safeAmount * 7.0)) / 6.0;\n        shado *= 1.0 - abs(point.x - 0.5);\n\n        yc = (-cylinderRadius - cylinderRadius - yc);\n\n        float hitAngle = (acos(clamp(yc / cylinderRadius, -1.0, 1.0)) + cylinderAngle) - PI;\n        point = hitPoint(hitAngle, yc, point, rrotation);\n\n        if (yc < 0.0 && point.x >= 0.0 && point.y >= 0.0 && point.x <= 1.0 && point.y <= 1.0 && (hitAngle < PI || amount > 0.5))\n        {\n                float dx = point.x - 0.5;\n                float dy = point.y - 0.5;\n                shado = 1.0 - (sqrt(dx * dx + dy * dy) / (71.0 / 100.0));\n                float nyc = -yc / cylinderRadius;\n                shado *= nyc * nyc * nyc;\n                shado *= 0.5;\n        }\n        else\n        {\n                shado = 0.0;\n        }\n        vec4 to = getToColor(p);\n        return vec4(to.rgb - shado, to.a);\n}\n\nvec4 transition(vec2 p) {\n  amount = progress * (MAX_AMOUNT - MIN_AMOUNT) + MIN_AMOUNT;\n  cylinderCenter = amount;\n  cylinderAngle = 2.0 * PI * amount;\n\n  const float angle = 100.0 * PI / 180.0;\n        float c = cos(-angle);\n        float s = sin(-angle);\n\n        mat3 rotation = mat3( c, s, 0,\n                                                                -s, c, 0,\n                                                                -0.801, 0.8900, 1\n                                                                );\n        c = cos(angle);\n        s = sin(angle);\n\n        mat3 rrotation = mat3(\tc, s, 0,\n                                                                        -s, c, 0,\n                                                                        0.98500, 0.985, 1\n                                                                );\n\n        vec3 point = rotation * vec3(p, 1.0);\n\n        float yc = point.y - cylinderCenter;\n\n        if (yc < -cylinderRadius)\n        {\n                return behindSurface(p,yc, point, rrotation);\n        }\n\n        if (yc > cylinderRadius)\n        {\n                return getFromColor(p);\n        }\n\n        float hitAngle = (acos(clamp(yc / cylinderRadius, -1.0, 1.0)) + cylinderAngle) - PI;\n\n        float hitAngleMod = mod(hitAngle, 2.0 * PI);\n        if ((hitAngleMod > PI && amount < 0.5) || (hitAngleMod > PI/2.0 && amount < 0.0))\n        {\n                return seeThrough(yc, p, rotation, rrotation);\n        }\n\n        point = hitPoint(hitAngle, yc, point, rrotation);\n\n        if (point.x < 0.0 || point.y < 0.0 || point.x > 1.0 || point.y > 1.0)\n        {\n                return seeThroughWithShadow(yc, p, point, rotation, rrotation);\n        }\n\n        vec4 color = backside(yc, point);\n\n        vec4 otherColor;\n        if (yc < 0.0)\n        {\n                float dx2 = point.x - 0.5;\n                float dy2 = point.y - 0.5;\n                float shado = 1.0 - (sqrt(dx2 * dx2 + dy2 * dy2) / 0.71);\n                float nyc2 = -yc / cylinderRadius;\n                shado *= nyc2 * nyc2 * nyc2;\n                shado *= 0.5;\n                otherColor = vec4(0.0, 0.0, 0.0, shado * getToColor(p).a);\n        }\n        else\n        {\n                otherColor = getFromColor(p);\n        }\n\n        color = antiAlias(color, otherColor, cylinderRadius - abs(yc));\n\n        vec4 cl = seeThroughWithShadow(yc, p, point, rotation, rrotation);\n        float dist = distanceToEdge(point);\n\n        return antiAlias(color, cl, dist);\n}\n"
 },
 {
  "name": "PaperTear",
  "author": "gre",
  "license": "MIT",
  "params": {
   "roughness": {
    "type": "float",
    "default": 0.12
   },
   "tilt": {
    "type": "float",
    "default": 0.1
   },
   "rim": {
    "type": "float",
    "default": 0.012
   },
   "paper": {
    "type": "vec4",
    "default": [
     1,
     0.98,
     0.94,
     1
    ]
   },
   "shadow": {
    "type": "vec4",
    "default": [
     0,
     0,
     0,
     0.35
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The outgoing image tears in two along a ragged line, and the halves are pulled apart to reveal the incoming one\n// Tags: split, horizontal, shadow\n\n// @range(0, 0.3) How far the tear wanders from the middle, relative to the image height\nuniform float roughness; // = 0.12\n// @range(0, 0.5) How much the top of each half leans away first, so that the tear opens from the top\nuniform float tilt; // = 0.1\n// @range(0, 0.05) Width of the white torn edge, relative to the image height\nuniform float rim; // = 0.012\n// @color Color of the paper fibers on the torn edges\nuniform vec4 paper; // = vec4(1.0, 0.98, 0.94, 1.0)\n// @color Color of the shadow cast on the incoming image\nuniform vec4 shadow; // = vec4(0.0, 0.0, 0.0, 0.35)\n\nfloat tri (float x) {\n  return abs(fract(x) - 0.5) - 0.25;\n}\n\n// horizontal position of the tear at height y: smooth meanders...\nfloat meander (float y) {\n  return 0.5 * ratio + roughness * (0.5 * sin(y * 4.7 + 1.3) + 0.25 * sin(y * 11.3 + 4.1));\n}\n\n// ...and sharp jags\nfloat tear (float y) {\n  return meander(y) + roughness * (0.1 * sin(y * 29.0 + 0.7) + 0.35 * tri(y * 19.0 + sin(y * 7.0)) + 0.12 * tri(y * 47.0 + 0.6 * sin(y * 13.0)));\n}\n\nfloat fibers (float y, float seed) {\n  return rim * (0.7 + 0.3 * sin(y * 37.0 + seed) + 0.4 * tri(y * 83.0 + seed));\n}\n\n// the left half (or the mirrored right half) slides out, its top leaning away first:\n// from a point on screen to the point of the paper (the frame edges stay covered)\nvec2 unfold (vec2 q, float away, float lean) {\n  return vec2(q.x + away + lean * q.y, q.y);\n}\n\n// a torn half over bg; e: distance past the torn edge, limit: how far the fibers reach, aa: edge softness\nvec4 torn (vec4 bg, vec4 col, float e, float limit, float aa) {\n  vec4 c = vec4(mix(col.rgb, paper.rgb, clamp(0.5 + e / aa, 0.0, 1.0) * paper.a), col.a);\n  return mix(bg, c, clamp(0.5 - (e - limit) / aa, 0.0, 1.0));\n}\n\nvec4 transition (vec2 uv) {\n  float p = progress;\n  float away = p * p * (0.5 * ratio + 0.1 + roughness + 2.0 * rim); // far enough to leave the frame\n  float lean = tilt * p * (2.0 - p);\n  float fiber = smoothstep(0.0, 0.15, p); // no torn edge on the intact image\n  float aa = 0.002 * fiber + 1e-6;\n  vec2 q = vec2(uv.x * ratio, uv.y);\n  vec2 l = unfold(q, away, lean);\n  vec2 r = unfold(vec2(ratio - q.x, q.y), away, lean);\n  float el = l.x - tear(l.y); // > 0 right of the left half's torn edge\n  float er = r.x - (ratio - tear(r.y)); // > 0 left of the right half's torn edge\n  vec2 sq = q - vec2(0.01, 0.0);\n  float dl = unfold(sq, away, lean).x - meander(sq.y);\n  float dr = unfold(vec2(ratio - sq.x, sq.y), away, lean).x - (ratio - meander(sq.y));\n  vec4 to = getToColor(uv);\n  float sh = shadow.a * (1.0 - smoothstep(-0.02, 0.08, min(dl, dr)));\n  vec4 c = vec4(mix(to.rgb, shadow.rgb, sh), to.a);\n  if (r.x >= 0.0) {\n    c = torn(c, getFromColor(vec2(1.0 - r.x / ratio, r.y)), er, fibers(r.y, 2.0) * 1.5 * fiber, aa);\n  }\n  if (l.x >= 0.0) {\n    c = torn(c, getFromColor(vec2(l.x / ratio, l.y)), el, fibers(l.y, 0.0) * fiber, aa);\n  }\n  return c;\n}\n"
 },
 {
  "name": "StrobeToss",
  "author": "gre",
  "license": "MIT",
  "params": {
   "flashes": {
    "type": "int",
    "default": 7
   },
   "pop": {
    "type": "float",
    "default": 0.5
   },
   "dim": {
    "type": "float",
    "default": 0.35
   },
   "border": {
    "type": "vec4",
    "default": [
     0.96,
     0.95,
     0.92,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The incoming image is tossed in as a small card that flies along an arc over the outgoing image and lands full frame, lit by a strobe: every flash freezes a crisp copy of the card where it was, so a trail of pictures records its flight\n// Tags: strobe, multiple-exposure, card, toss\n\n// @range(2, 10, 1) Number of strobe flashes, each leaving a copy of the card\nuniform int flashes; // = 7\n// @range(0, 1) Strength of the strobe flash on each new copy\nuniform float pop; // = 0.5\n// @range(0, 1) How much the outgoing image darkens behind the copies\nuniform float dim; // = 0.35\n// @color Paper border around each card\nuniform vec4 border; // = vec4(0.96, 0.95, 0.92, 1.0)\n\nconst int MAX_FLASHES = 10;\nconst float PI = 3.14159265;\n\nfloat growth(float t) {\n  return smoothstep(0.5, 1.0, t);\n}\n\n// card pose at time t: center (frame units, y up), scale, angle\nvec4 pose(float t, vec2 box) {\n  float u = 1.0 - pow(1.0 - clamp(t / 0.8, 0.0, 1.0), 1.6);\n  float g = growth(t);\n  float a = PI + 0.35 - (PI + 0.2) * u;\n  // the start radius keeps the card and its shadow just outside the frame at t = 0\n  vec2 r = vec2(mix((0.5 * box.x + 0.15 * length(box) + 0.07) / 0.93, 0.31 * max(box.x, 1.0), sqrt(u)), 0.3);\n  vec2 c = r * vec2(cos(a), sin(a)) + vec2(0.0, 0.04);\n  return vec4(c * (1.0 - g), mix(0.3, 1.0, g * g), 0.9 * (u - 0.5) * (1.0 - g) * (1.0 - g) - 0.6 * (1.0 - u));\n}\n\nfloat edgeDist(vec2 l, vec4 P, vec2 box) {\n  vec2 e = abs(l) - 0.5 * box * P.z;\n  return max(e.x, e.y);\n}\n\n// shadow: strength of its drop shadow, which a new copy grows so it does not double the live card's\nvec4 card(vec4 acc, vec2 q, vec2 box, float t, float age, float shadow, float flash, float px) {\n  vec4 P = pose(t, box);\n  float k = 1.0 - growth(t);\n  float c = cos(P.w), s = sin(P.w);\n  mat2 rot = mat2(c, -s, s, c);\n  vec2 l = rot * (q - P.xy);\n  float ds = edgeDist(l - rot * vec2(0.018, -0.026) * k, P, box);\n  acc.rgb *= 1.0 - 0.5 * shadow * sqrt(k) * (1.0 - smoothstep(-0.02, 0.03, ds));\n  float d = edgeDist(l, P, box);\n  // no AA once full frame, so the frame border lands exact\n  float aa = px * clamp(k * 12.0, 1e-4, 1.0);\n  float cov = clamp(0.5 - d / aa, 0.0, 1.0);\n  vec4 col = getToColor(clamp(l / (box * P.z) + 0.5, 0.0, 1.0));\n  col = mix(col, border, clamp(0.5 + (d + 0.016 * sqrt(k)) / aa, 0.0, 1.0));\n  col.rgb *= 1.0 - 0.3 * clamp(age, 0.0, 1.0) * k;\n  col.rgb = mix(col.rgb, vec3(1.0), flash * k);\n  return mix(acc, col, cov);\n}\n\nvec4 transition(vec2 uv) {\n  vec2 box = vec2(ratio, 1.0);\n  vec2 q = (uv - 0.5) * box;\n  float px = 0.002;\n  float p = progress;\n  vec4 acc = getFromColor(uv);\n  acc.rgb *= 1.0 - clamp(dim, 0.0, 1.0) * smoothstep(0.0, 0.5, p);\n  float n = clamp(float(flashes), 2.0, float(MAX_FLASHES));\n  for (int i = 1; i <= MAX_FLASHES; i++) {\n    float t = float(i) / (n + 1.0);\n    if (float(i) > n || t > p) break;\n    float age = (p - t) * (n + 1.0);\n    acc = card(acc, q, box, t, age, smoothstep(0.0, 0.6, age), 0.0, px);\n  }\n  float last = min(floor(p * (n + 1.0)), n);\n  float flash = clamp(pop, 0.0, 1.0) * step(1.0, last) * exp(-(p * (n + 1.0) - last) * 9.0);\n  acc = card(acc, q, box, p, -1.0, 1.0, 0.6 * flash, px);\n  acc.rgb += 0.15 * flash * (1.0 - growth(p));\n  return acc;\n}\n"
 },
 {
  "name": "GlitchMemories",
  "author": "Gunnar Roth",
  "license": "MIT",
  "params": {},
  "glsl": "// Author: Gunnar Roth\n// based on work from natewave\n// License: MIT\n// Description: A crossfade with glitchy, color-shifted blocks\n// Tags: glitch, chromatic, blend\nvec4 transition(vec2 p) {\n  vec2 block = floor(p.xy / vec2(16));\n  vec2 uv_noise = block / vec2(64);\n  uv_noise += floor(vec2(progress) * vec2(1200.0, 3500.0)) / vec2(64);\n  vec2 dist = (fract(uv_noise) - 0.5) * 0.3 * (1.0 - progress) * smoothstep(0.0, 0.05, progress);\n  vec2 red = p + dist * 0.2;\n  vec2 green = p + dist * .3;\n  vec2 blue = p + dist * .5;\n\n  vec4 center = mix(getFromColor(green), getToColor(green), progress);\n  return vec4(mix(getFromColor(red), getToColor(red), progress).r, center.g, mix(getFromColor(blue), getToColor(blue), progress).b, center.a);\n}\n\n"
 },
 {
  "name": "GlitchDisplace",
  "author": "Matt DesLauriers",
  "license": "MIT",
  "params": {},
  "glsl": "// Author: Matt DesLauriers\n// License: MIT\n// Description: Blocks of the image are displaced in a glitch that flashes into the incoming image\n// Tags: glitch, displace\n\nfloat random(vec2 co)\n{\n    float a = 12.9898;\n    float b = 78.233;\n    float c = 43758.5453;\n    float dt= dot(co.xy ,vec2(a,b));\n    float sn= mod(dt,3.14);\n    return fract(sin(sn) * c);\n}\nfloat voronoi( in vec2 x ) {\n    vec2 p = floor( x );\n    vec2 f = fract( x );\n    float res = 8.0;\n    for( float j=-1.; j<=1.; j++ )\n    for( float i=-1.; i<=1.; i++ ) {\n        vec2  b = vec2( i, j );\n        vec2  r = b - f + random( p + b );\n        float d = dot( r, r );\n        res = min( res, d );\n    }\n    return sqrt( res );\n}\n\nvec2 displace(vec4 tex, vec2 texCoord, float dotDepth, float textureDepth, float strength) {\n    float b = voronoi(.003 * texCoord + 2.0);\n    float g = voronoi(0.2 * texCoord);\n    float r = voronoi(texCoord - 1.0);\n    vec4 dt = tex * 1.0;\n    vec4 dis = dt * dotDepth + 1.0 - tex * textureDepth;\n\n    dis.x = dis.x - 1.0 + textureDepth*dotDepth;\n    dis.y = dis.y - 1.0 + textureDepth*dotDepth;\n    dis.x *= strength;\n    dis.y *= strength;\n    vec2 res_uv = texCoord ;\n    res_uv.x = res_uv.x + dis.x - 0.0;\n    res_uv.y = res_uv.y + dis.y;\n    return res_uv;\n}\n\nfloat ease1(float t) {\n  return t == 0.0 || t == 1.0\n    ? t\n    : t < 0.5\n      ? +0.5 * pow(2.0, (20.0 * t) - 10.0)\n      : -0.5 * pow(2.0, 10.0 - (t * 20.0)) + 1.0;\n}\nfloat ease2(float t) {\n  return t == 1.0 ? t : 1.0 - pow(2.0, -10.0 * t);\n}\n\n\n\nvec4 transition(vec2 uv) {\n  vec2 p = uv.xy / vec2(1.0).xy;\n  vec4 color1 = getFromColor(p);\n  vec4 color2 = getToColor(p);\n  vec2 disp = displace(color1, p, 0.33, 0.7, 1.0-ease1(progress));\n  vec2 disp2 = displace(color2, p, 0.33, 0.5, ease2(progress));\n  vec4 dColor1 = getToColor(disp);\n  vec4 dColor2 = getFromColor(disp2);\n  float val = ease1(progress);\n  vec3 gray = vec3(dot(min(dColor2, dColor1).rgb, vec3(0.299, 0.587, 0.114)));\n  dColor2 = vec4(gray * 2.0, dColor2.a);\n  color1 = mix(color1, dColor2, smoothstep(0.0, 0.5, progress));\n  color2 = mix(color2, dColor1, smoothstep(1.0, 0.5, progress));\n  return mix(color1, color2, val);\n}\n"
 },
 {
  "name": "VhsTracking",
  "author": "gre",
  "license": "MIT",
  "params": {
   "bands": {
    "type": "int",
    "default": 3
   },
   "noise": {
    "type": "float",
    "default": 0.6
   },
   "bleed": {
    "type": "float",
    "default": 0.5
   },
   "wobble": {
    "type": "float",
    "default": 0.5
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: Tape-tracking bands of white snow roll down the frame, tearing the lines around them, with smeared color, wobbling lines, a jittering strip at the bottom and a dropout flash, as the incoming image is recorded over the outgoing one under the densest band\n// Tags: retro, glitch, noise, tape, scanlines\n\n// @range(1, 4, 1) Number of noise bands rolling down (the first one carries the cut)\nuniform int bands; // = 3\n// @range(0, 1) Amount of snow and tearing in the bands\nuniform float noise; // = 0.6\n// @range(0, 1) How far the color smears to the right of the picture\nuniform float bleed; // = 0.5\n// @range(0, 1) How much the lines wobble sideways\nuniform float wobble; // = 0.5\n\nconst float LINES = 220.0; // tape lines over the frame height\nconst float FRAMES = 40.0; // the noise changes this many times over the transition\nconst float BAND = 0.11;\nconst float STRIP = 0.06;\nconst int TAPS = 6;\n\nfloat hash12(vec2 v) {\n  vec3 v3 = fract(vec3(v.xyx) * 0.1031);\n  v3 += dot(v3, v3.yzx + 33.33);\n  return fract((v3.x + v3.y) * v3.z);\n}\n\nvec2 mirror(vec2 v) {\n  return 1.0 - abs(1.0 - mod(v, 2.0));\n}\n\n// the tape image on the outgoing (or, once re-recorded, incoming) side, premultiplied\nvec4 tape(vec2 p, bool fresh) {\n  p = mirror(p);\n  vec4 c = fresh ? getToColor(p) : getFromColor(p);\n  return vec4(c.rgb * c.a, c.a);\n}\n\nfloat luma(vec3 c) {\n  return dot(c, vec3(0.299, 0.587, 0.114));\n}\n\n// how dense a band centered at y = c of half height w is on line y, with ragged edges\nfloat bandDensity(float y, float c, float w, float jitter) {\n  float d = abs(y - c) / w + 0.35 * jitter;\n  return 1.0 - smoothstep(0.0, 1.0, d);\n}\n\nvec4 transition(vec2 uv) {\n  // the effects build up quickly and settle at the end: exactly 0 at both ends\n  float h = clamp(2.5 * (1.0 - abs(2.0 * progress - 1.0)), 0.0, 1.0);\n  float env = h * h * (3.0 - 2.0 * h);\n  float f = clamp(1.0 - abs(progress - 0.5) / 0.04, 0.0, 1.0);\n  float flash = f * f * (3.0 - 2.0 * f);\n\n  float frame = floor(progress * FRAMES);\n  float line = floor(uv.y * LINES);\n  float jitter = hash12(vec2(line, frame + 7.0)) - 0.5;\n\n  // the main band rolls from above the frame to below it; the incoming image is above it\n  float c0 = mix(1.0 + 1.2 * BAND, -1.2 * BAND, progress);\n  bool fresh = uv.y > c0 + 0.8 * BAND * jitter;\n  float dens = bandDensity(uv.y, c0, BAND, jitter);\n  float tear = 1.0 - smoothstep(0.0, 1.0, abs(uv.y - c0) / (2.5 * BAND));\n  for (int i = 1; i < 4; i++) {\n    if (i < bands) {\n      float k = float(i);\n      float w = BAND * (0.35 + 0.2 * hash12(vec2(k, 3.0)));\n      float speed = 1.3 + 0.9 * k;\n      float cy = -w + (1.0 + 2.0 * w) * fract(hash12(vec2(k, 5.0)) - speed * progress);\n      dens = max(dens, 0.6 * bandDensity(uv.y, cy, w, jitter));\n      tear = max(tear, 0.5 * (1.0 - smoothstep(0.0, 1.0, abs(uv.y - cy) / (2.5 * w))));\n    }\n  }\n  dens *= env;\n  tear *= env;\n\n  float rowTear = hash12(vec2(floor(uv.y * LINES * 0.5), frame + 31.0)) - 0.5;\n  float dx = wobble * env * (0.006 * sin(uv.y * 7.0 + progress * 23.0) + 0.004 * jitter);\n  dx += (0.3 + 0.7 * noise) * tear * 0.18 * rowTear;\n  float strip = env * (1.0 - smoothstep(0.0, STRIP, uv.y));\n  dx += strip * (0.03 + 0.06 * (1.0 - uv.y / STRIP)) * (0.6 + 0.8 * hash12(vec2(frame, 41.0)));\n  vec2 q = vec2(uv.x + dx, uv.y);\n\n  vec4 c = tape(q, fresh);\n  if (c.a <= 0.0) return vec4(0.0);\n  float len = bleed * (0.02 + 0.05 * dens) * env;\n  vec4 avg = c;\n  if (len > 0.0) {\n    avg = vec4(0.0);\n    for (int i = 0; i < TAPS; i++) {\n      float u = (float(i) + 0.5) / float(TAPS);\n      avg += tape(q - vec2(len * (0.4 + u), 0.0), fresh);\n    }\n    avg /= float(TAPS);\n  }\n  vec3 chroma = (avg.rgb - luma(avg.rgb)) / max(avg.a, 1e-5);\n  vec3 rgb = luma(c.rgb) + chroma * c.a; // premultiplied by c.a\n  rgb = mix(rgb, vec3(luma(rgb)), 0.6 * dens);\n\n  // snow: short white streaks on the tape lines, starting at a random offset on each line so they never line up\n  vec2 cell = vec2(floor(uv.x * LINES * 0.3 * ratio + 40.0 * jitter), line);\n  float n = hash12(cell + frame * vec2(37.0, 17.0));\n  float amount = clamp(noise * max(1.3 * dens, 0.8 * strip) + 0.35 * flash, 0.0, 1.0);\n  float snow = amount > 0.0 ? smoothstep(1.0 - amount, 1.0 - 0.6 * amount, n) : 0.0;\n  snow *= 0.55 + 0.45 * hash12(cell.yx + frame);\n  float g = hash12(vec2(floor(uv.x * LINES * ratio), line) + frame * vec2(13.0, 29.0));\n  snow = max(snow, amount > 0.0 ? 0.7 * smoothstep(1.0 - 0.4 * amount, 1.0, g) : 0.0);\n  float dark = g < 0.1 * amount ? min(10.0 * amount, 1.0) : 0.0;\n  float group = floor(uv.y * LINES / 3.0);\n  float drop = step(1.0 - 0.15 * flash, hash12(vec2(group, floor(uv.x * 6.0 + 5.0 * hash12(vec2(group, frame))) + frame * 7.0)));\n  rgb *= 1.0 - 0.5 * dark;\n  snow *= min(10.0 * amount, 1.0);\n  rgb += (clamp(snow + drop + 0.12 * flash, 0.0, 1.0)) * (c.a - rgb);\n\n  return vec4(clamp(rgb / c.a, 0.0, 1.0), c.a);\n}\n"
 },
 {
  "name": "TvTurnOff",
  "author": "gre",
  "license": "MIT",
  "params": {
   "color": {
    "type": "vec4",
    "default": [
     0,
     0,
     0,
     1
    ]
   },
   "glow": {
    "type": "float",
    "default": 1
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The outgoing image collapses into a glowing line and a dot, like an old TV turned off, then the incoming image powers on from the dot\n// Tags: retro, vertical, flash\n// Preview: 0.1\n\n// @color Color of the switched-off screen\nuniform vec4 color; // = vec4(0.0, 0.0, 0.0, 1.0)\n// @range(0, 2) Strength of the glow around the line and the dot\nuniform float glow; // = 1.0\n\nvec4 getColor(vec2 uv, bool isFrom) {\n  return isFrom ? getFromColor(uv) : getToColor(uv);\n}\n\n// The screen at a time t of its power-off: 0 is the full image, 1 is off\nvec4 screen(vec2 uv, float t, bool isFrom) {\n  float collapse = smoothstep(0.0, 0.4, t); // the image squeezes into a line\n  float shrink = smoothstep(0.3, 0.65, t); // the line shrinks into a dot\n  float fade = 0.4 * smoothstep(0.75, 1.0, t); // the dot dims\n  float radius = 0.01 * (1.0 - fade);\n  // half size of the picture, in height units (x is scaled by ratio)\n  vec2 size = vec2(mix(0.5 * ratio, radius, shrink), mix(0.5, radius, collapse));\n  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);\n  vec2 q = clamp(0.5 + 0.5 * p / size, 0.0, 1.0);\n  vec4 c = getColor(q, isFrom);\n  float white = smoothstep(0.4, 1.0, collapse);\n  vec4 light = vec4(mix(min(c.rgb * (1.0 + 2.0 * collapse), 1.0), vec3(1.0), white), c.a);\n  // soft edges, outside the picture so that t = 0 is the exact image\n  vec2 d = abs(p) - size;\n  float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);\n  float inside = clamp(1.0 - dist / 0.004, 0.0, 1.0);\n  vec4 mid = getColor(vec2(0.5), isFrom);\n  vec4 halo = vec4(mix(mix(mid.rgb, vec3(1.0), 0.7), vec3(1.0, 0.92, 0.8), shrink), mid.a);\n  float h = 1.0 - exp(-2.0 * glow * white * exp(-max(dist, 0.0) / (0.02 + 0.04 * shrink)));\n  vec4 col = mix(color, halo, h * (1.0 - fade));\n  return mix(col, light, inside * (1.0 - fade));\n}\n\nvec4 transition(vec2 uv) {\n  if (progress < 0.5) {\n    return screen(uv, 2.0 * progress, true);\n  }\n  return screen(uv, 2.0 - 2.0 * progress, false);\n}\n"
 },
 {
  "name": "TvRoll",
  "author": "gre",
  "license": "MIT",
  "params": {
   "rolls": {
    "type": "int",
    "default": 3
   },
   "barHeight": {
    "type": "float",
    "default": 0.12
   },
   "barColor": {
    "type": "vec4",
    "default": [
     0,
     0,
     0,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The outgoing image rolls faster and faster, like an old TV losing its vertical hold, then the roll slows down and locks on the incoming image\n// Tags: retro, vertical, scanlines\n\n// @range(1, 8) Number of frames that roll by\nuniform int rolls; // = 3\n// @range(0, 0.5) Height of the bar between the frames\nuniform float barHeight; // = 0.12\n// @color Color of the bar between the frames\nuniform vec4 barColor; // = vec4(0.0, 0.0, 0.0, 1.0)\n\n// The rolling picture at a vertical position y, in frames of height 1 + barHeight\nvec4 picture(vec2 uv, float y, float m) {\n  float period = 1.0 + barHeight;\n  y = mod(y, period);\n  if (y > 1.0) return barColor;\n  vec2 q = vec2(uv.x, y);\n  return mix(getFromColor(q), getToColor(q), m);\n}\n\nvec4 transition(vec2 uv) {\n  float period = 1.0 + barHeight;\n  // smooth start and stop: the picture locks again after a whole number of frames\n  float s = progress * progress * (3.0 - 2.0 * progress);\n  float offset = period * fract(float(rolls) * s);\n  float speed = 4.0 * progress * (1.0 - progress); // 0 at both ends, 1 in the middle\n  float m = smoothstep(0.42, 0.58, progress); // the channel changes at full speed\n  vec2 p = uv + vec2(0.004 * speed * sin(uv.y * 9.0 + progress * 30.0), 0.0);\n  vec4 c = vec4(0.0);\n  for (int i = 0; i < 5; i++) {\n    c += picture(p, p.y + offset - 0.0015 * float(rolls) * speed * float(i), m);\n  }\n  c /= 5.0;\n  float scan = 0.5 + 0.5 * sin(uv.y * 400.0);\n  float flicker = 0.08 * (0.5 + 0.5 * sin(progress * 97.0));\n  c.rgb *= 1.0 - speed * (0.08 * scan + flicker);\n  return c;\n}\n"
 },
 {
  "name": "StripDatamoshGlitch",
  "author": "bread",
  "license": "MIT",
  "params": {
   "strength": {
    "type": "float",
    "default": 1
   },
   "horizontalBars": {
    "type": "float",
    "default": 42
   },
   "verticalSlits": {
    "type": "float",
    "default": 18
   },
   "tear": {
    "type": "float",
    "default": 0.18
   },
   "chroma": {
    "type": "float",
    "default": 0.032
   },
   "residue": {
    "type": "float",
    "default": 0.62
   },
   "noiseAmount": {
    "type": "float",
    "default": 0.16
   },
   "scanAmount": {
    "type": "float",
    "default": 0.13
   },
   "flashAmount": {
    "type": "float",
    "default": 0.2
   }
  },
  "glsl": "// Author: bread\n// License: MIT\n// Description: A datamosh glitch: torn strips, chroma shifts and scan noise drag the outgoing image into the incoming one\n// Tags: glitch, datamosh, chromatic\n\nuniform float strength;       // = 1.0\nuniform float horizontalBars; // = 42.0\nuniform float verticalSlits;  // = 18.0\nuniform float tear;           // = 0.18\nuniform float chroma;         // = 0.032\nuniform float residue;        // = 0.62\nuniform float noiseAmount;    // = 0.16\nuniform float scanAmount;     // = 0.13\nuniform float flashAmount;    // = 0.20\n\nconst float PI = 3.141592653589793;\n\nfloat hash(float n) {\n  return fract(sin(n) * 43758.5453123);\n}\n\nfloat hash(vec2 p) {\n  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);\n}\n\nfloat sat(float v) {\n  return clamp(v, 0.0, 1.0);\n}\n\nfloat burst() {\n  return pow(max(0.0, sin(progress * PI)), 0.42) * strength;\n}\n\nvec2 safeUv(vec2 uv) {\n  return clamp(uv, vec2(0.0), vec2(1.0));\n}\n\nfloat stripeY(vec2 uv, float density, float seed, float minWidth, float maxWidth) {\n  float y = uv.y * density + seed * 0.137;\n  float id = floor(y);\n  float f = fract(y);\n  float c = hash(vec2(id, seed));\n  float w = mix(minWidth, maxWidth, hash(vec2(id + 9.17, seed + 2.31)));\n  return 1.0 - smoothstep(w, w + 0.018, abs(f - c));\n}\n\nfloat stripeX(vec2 uv, float density, float seed, float minWidth, float maxWidth) {\n  float x = uv.x * density + seed * 0.091;\n  float id = floor(x);\n  float f = fract(x);\n  float c = hash(vec2(id, seed + 41.0));\n  float w = mix(minWidth, maxWidth, hash(vec2(id + 4.7, seed + 8.9)));\n  return 1.0 - smoothstep(w, w + 0.012, abs(f - c));\n}\n\nfloat brokenGate(vec2 uv, float row, float rnd, float frame) {\n  float segs = mix(1.0, 9.0, hash(vec2(row, frame + 44.0)));\n  float seg = floor(uv.x * segs);\n  return step(0.16, hash(vec2(seg, row + frame * 3.0 + rnd)));\n}\n\nfloat horizontalMask(vec2 uv, float frame) {\n  float r1 = floor((uv.y + hash(frame) * 0.031) * horizontalBars * 0.38);\n  float r2 = floor((uv.y + hash(frame + 2.0) * 0.013) * horizontalBars);\n  float r3 = floor((uv.y + hash(frame + 7.0) * 0.006) * horizontalBars * 3.4);\n\n  float thick = stripeY(uv, horizontalBars * 0.38, frame + 1.0, 0.035, 0.22);\n  float mid   = stripeY(uv, horizontalBars,        frame + 4.0, 0.014, 0.11);\n  float hair  = stripeY(uv, horizontalBars * 3.4,  frame + 9.0, 0.004, 0.035);\n\n  thick *= step(0.42, hash(vec2(r1, frame + 10.0)));\n  mid   *= step(0.48, hash(vec2(r2, frame + 20.0)));\n  hair  *= step(0.62, hash(vec2(r3, frame + 30.0)));\n\n  thick *= brokenGate(uv, r1, hash(vec2(r1, frame)), frame);\n  mid   *= brokenGate(uv, r2, hash(vec2(r2, frame)), frame + 3.0);\n\n  return sat(max(thick, max(mid, hair)));\n}\n\nfloat verticalMask(vec2 uv, float frame) {\n  float col = floor((uv.x + hash(frame + 12.0) * 0.017) * verticalSlits);\n  float slit = stripeX(uv, verticalSlits, frame + 13.0, 0.01, 0.075);\n  slit *= step(0.66, hash(vec2(col, frame + 19.0)));\n  return sat(slit);\n}\n\nvec4 chromaFrom(vec2 uv, vec2 s) {\n  uv = safeUv(uv);\n  vec4 center = getFromColor(uv);\n  return vec4(\n    getFromColor(safeUv(uv + s)).r,\n    center.g,\n    getFromColor(safeUv(uv - s)).b,\n    center.a\n  );\n}\n\nvec4 chromaTo(vec2 uv, vec2 s) {\n  uv = safeUv(uv);\n  vec4 center = getToColor(uv);\n  return vec4(\n    getToColor(safeUv(uv - s)).r,\n    center.g,\n    getToColor(safeUv(uv + s)).b,\n    center.a\n  );\n}\n\nvec2 distortUv(vec2 uv, float dir, float b, float h, float v, float frame) {\n  float row = floor(uv.y * horizontalBars);\n  float col = floor(uv.x * verticalSlits);\n\n  float rowRnd = hash(vec2(row, frame));\n  float colRnd = hash(vec2(col, frame + 27.0));\n\n  float xTear = (rowRnd - 0.5) * 2.0 * tear * b * h;\n  xTear += sin(uv.y * 120.0 + progress * 95.0) * 0.006 * b;\n\n  float yDrag = (colRnd - 0.5) * 0.13 * b * v;\n  float micro = (hash(vec2(row, col + frame)) - 0.5) * 0.018 * b * max(h, v);\n\n  return uv + vec2(xTear * dir + micro, yDrag);\n}\n\nvec4 transition(vec2 uv) {\n  float b = burst();\n  float frame = floor(progress * 30.0);\n\n  float h = horizontalMask(uv, frame);\n  float v = verticalMask(uv, frame);\n  float glitch = sat(max(h, v * 0.75));\n\n  float row = floor(uv.y * horizontalBars);\n  float rowRnd = hash(vec2(row, frame + 5.0));\n\n  float bandDelay = (rowRnd - 0.5) * 0.30 * h;\n  float reveal = smoothstep(0.18, 0.84, progress + bandDelay);\n\n  vec2 split = vec2(chroma * b * (1.0 + 1.7 * glitch), chroma * 0.22 * b * v);\n\n  vec2 fromUv = distortUv(uv,  1.0, b, h, v, frame);\n  vec2 toUv   = distortUv(uv, -1.0, b, h, v, frame);\n\n  vec4 color = mix(\n    chromaFrom(fromUv, split),\n    chromaTo(toUv, split),\n    reveal\n  );\n\n  vec2 smearUv = uv;\n  smearUv.x += (rowRnd - 0.5) * 0.46 * b * h;\n  smearUv.y += (hash(vec2(row, frame + 31.0)) - 0.5) * 0.045 * b * h;\n\n  float sliceReveal = smoothstep(0.28, 0.78, progress + (rowRnd - 0.5) * 0.22);\n  vec4 sliceColor = mix(\n    chromaFrom(smearUv, split * 1.65),\n    chromaTo(smearUv - vec2((rowRnd - 0.5) * 0.18 * b, 0.0), split * 1.65),\n    sliceReveal\n  );\n\n  color = mix(color, sliceColor, h * b * residue);\n\n  float hairLine = stripeY(uv, 190.0, frame + 55.0, 0.002, 0.012);\n  hairLine *= step(0.70, hash(vec2(floor(uv.y * 190.0), frame + 56.0)));\n  color.rgb += vec3(0.72, 0.90, 1.0) * hairLine * b * 0.28;\n\n  float scan = 0.5 + 0.5 * sin(uv.y * 980.0 + progress * 130.0);\n  color.rgb *= 1.0 - scanAmount * b * scan;\n\n  vec2 nCell = floor(uv * vec2(360.0 * ratio, 210.0));\n  float n = hash(nCell + vec2(frame * 7.0, frame * 13.0));\n  color.rgb += (n - 0.5) * noiseAmount * b * (0.55 + glitch);\n\n  float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));\n  color.rgb = mix(color.rgb, vec3(luma), 0.18 * b * glitch);\n\n  float strobe = step(0.78, hash(vec2(frame, 3.14))) * pow(b, 1.65);\n  color.rgb += vec3(strobe * flashAmount);\n\n  return vec4(clamp(color.rgb, vec3(0.0), vec3(1.0)), color.a);\n}\n"
 },
 {
  "name": "BadBytes",
  "author": "gre",
  "license": "MIT",
  "params": {
   "rows": {
    "type": "float",
    "default": 30
   },
   "tint": {
    "type": "float",
    "default": 0.55
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: Bytes of the compressed outgoing picture go bad one after another: everything after each bad byte slips sideways and takes a wrong color, until the incoming picture is decoded instead and recovers segment by segment\n// Tags: glitch, codec, corruption, blocks, color\n// Preview: 0.45\n\n// @param Number of rows of blocks\n// @range(10, 60)\nuniform float rows; // = 30.0\n// @param Strength of the wrong colors\n// @range(0, 1)\nuniform float tint; // = 0.55\n\nconst int EVENTS = 9;\n\nfloat hash(float n) {\n  float q = fract(n * 0.1031 + 0.37);\n  q *= q + 33.33;\n  return fract(q * (q + q));\n}\n\nfloat luma(vec3 c) {\n  return dot(c, vec3(0.299, 0.587, 0.114));\n}\n\nvec4 transition(vec2 uv) {\n  float p = progress;\n  vec2 n = floor(vec2(rows * ratio, rows));\n  vec2 b = min(floor(uv * n), n - 1.0);\n  // reading order\n  float d = (n.y - 1.0 - b.y) * n.x + b.x;\n  float shift = 0.0, chroma = 0.0, seg = 0.0;\n  vec3 dc = vec3(0.0);\n  for (int i = 0; i < EVENTS; i++) {\n    float f = float(i), h = hash(f + 3.0);\n    if (d < floor(n.x * n.y * (f + 0.8 * h) / float(EVENTS))) break;\n    float on = 0.03 + 0.4 * hash(f + 41.0), off = 0.6 + 0.36 * hash(f + 19.0);\n    seg = f + 1.0;\n    if (p < on || p > off) continue;\n    // a decoder keeps the bad offset until the next restart marker\n    float restart = 1.0 + floor(3.0 * (p - on) / (off - on));\n    shift += floor((h - 0.5) * 0.5 * n.x) * (0.5 + 0.5 * restart);\n    chroma += floor((hash(f + 77.0) - 0.5) * 8.0);\n    dc += (vec3(hash(f + 5.0 + restart), hash(f + 25.0), hash(f + 61.0)) - 0.5) * 1.6 * (mod(f, 2.0) * 2.0 - 1.0);\n  }\n  dc /= 1.0 + 0.9 * length(dc);\n  vec2 q = vec2(fract(uv.x + floor(shift) / n.x), uv.y);\n  vec2 r = vec2(fract(uv.x + (floor(shift) + chroma) / n.x), uv.y);\n  bool incoming = p > 0.3 + 0.4 * hash(seg + 11.0);\n  vec4 c = incoming ? getToColor(q) : getFromColor(q);\n  vec3 hue = incoming ? getToColor(r).rgb : getFromColor(r).rgb;\n  vec3 col = luma(c.rgb) + (hue - luma(hue)) * (1.0 + 0.8 * min(length(dc), 1.0));\n  col += tint * (dc - 0.6 * luma(dc));\n  return vec4(clamp(col, 0.0, 1.0), c.a);\n}\n"
 },
 {
  "name": "StaticFade",
  "author": "Ben Lucas",
  "license": "MIT",
  "params": {
   "n_noise_pixels": {
    "type": "float",
    "default": 200
   },
   "static_luminosity": {
    "type": "float",
    "default": 0.8
   }
  },
  "glsl": "// Author: Ben Lucas\n// License: MIT\n// Description: Cuts to the incoming image halfway, hidden behind a burst of TV static\n// Tags: static, noise, retro\n\nuniform float n_noise_pixels ; // = 200.0\nuniform float static_luminosity ; // = 0.8\n\nfloat rnd (vec2 st) {\n    return fract(sin(dot(st.xy,\n                         vec2(10.5302340293,70.23492931)))*\n        12345.5453123);\n}\n\nvec4 staticNoise (vec2 st, float offset, float luminosity, float alpha) {\n  float staticR = luminosity * rnd(st * vec2(offset * 2.0, offset * 3.0));\n  float staticG = luminosity * rnd(st * vec2(offset * 3.0, offset * 5.0));\n  float staticB = luminosity * rnd(st * vec2(offset * 5.0, offset * 7.0));\n  return vec4(staticR, staticG, staticB, alpha);\n}\n\nfloat staticIntensity(float t)\n{\n  float transitionProgress = abs(2.0*(t-0.5));\n  float transformedThreshold =1.2*(1.0 - transitionProgress)-0.1;\n  return min(1.0, transformedThreshold);\n}\n  \nvec4 transition (vec2 uv) {\n\n  float baseMix = step(0.5, progress);\n  vec4 transitionMix = mix(\n    getFromColor(uv),\n    getToColor(uv),\n    baseMix\n  );\n  \n  vec2 uvStatic = floor(uv * n_noise_pixels)/n_noise_pixels;\n  \n  vec4 staticColor = staticNoise(uvStatic, progress, static_luminosity, transitionMix.a); // static where the image is\n\n  float staticThresh = staticIntensity(progress);\n  float staticMix = step(rnd(uvStatic), staticThresh);\n\n  return mix(transitionMix, staticColor, staticMix);\n}\n"
 },
 {
  "name": "SplitFlap",
  "author": "gre",
  "license": "MIT",
  "params": {
   "size": {
    "type": "ivec2",
    "default": [
     8,
     6
    ]
   },
   "stagger": {
    "type": "float",
    "default": 0.6
   },
   "randomness": {
    "type": "float",
    "default": 0.3
   },
   "flaps": {
    "type": "int",
    "default": 1
   },
   "gap": {
    "type": "float",
    "default": 0.004
   },
   "perspective": {
    "type": "float",
    "default": 0.35
   },
   "shading": {
    "type": "float",
    "default": 0.4
   },
   "background": {
    "type": "vec4",
    "default": [
     0,
     0,
     0,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The frame becomes a split-flap board: in each cell the top half of the outgoing image flips down on a hinge across the middle, cell after cell, its back bringing the bottom half of the incoming image\n// Tags: 3d, flip, grid\n// Preview: 0.5\n\n// @param Number of cells (columns, rows)\nuniform ivec2 size; // = ivec2(8, 6)\n// @range(0, 0.9) Delay of the last cell's flip, as a part of the transition\nuniform float stagger; // = 0.6\n// @range(0, 1) How much the order of the cells is shuffled, from a wave across the board to random\nuniform float randomness; // = 0.3\n// @range(1, 4, 1) Number of flaps that fall in each cell, the ones before the last showing other parts of the incoming image\nuniform int flaps; // = 1\n// @range(0, 0.05) Width of the gaps between the cells, as a part of the frame's shorter side (the hinges get half of it)\nuniform float gap; // = 0.004\n// @range(0, 1) Amount of perspective: the falling flaps grow as they come toward the viewer\nuniform float perspective; // = 0.35\n// @range(0, 1) How much the flaps darken as they turn away from the light, and the shadows they cast\nuniform float shading; // = 0.4\n// @color Color seen in the gaps between the cells\nuniform vec4 background; // = vec4(0.0, 0.0, 0.0, 1.0)\n\nconst float PI = 3.141592653589793;\nconst float EDGE = 0.001;\n\nfloat hash12(vec2 v) {\n  vec3 v3 = fract(vec3(v.xyx) * 0.1031);\n  v3 += dot(v3, v3.yzx + 33.33);\n  return fract((v3.x + v3.y) * v3.z);\n}\n\nfloat cellTime(vec2 cell, vec2 grid) {\n  float wave = (cell.x + 0.5 * (grid.y - 1.0 - cell.y)) / max(grid.x - 1.0 + 0.5 * (grid.y - 1.0), 1.0);\n  float order = mix(wave, hash12(cell + 17.0), randomness);\n  float delay = clamp(stagger, 0.0, 0.99);\n  return clamp((progress - order * delay) / (1.0 - delay), 0.0, 1.0);\n}\n\n// the card on the front of the falling flap, at the cell's flip t\nfloat flapIndex(float t, float n) {\n  return min(floor(t * n), n - 1.0);\n}\n\n// the falling flap's angle, 0 upright to PI down: it starts gently and lands fast\nfloat flapAngle(float t, float n) {\n  float u = t * n - flapIndex(t, n);\n  return PI * u * (0.3 + 0.7 * u);\n}\n\n// card i of a cell at the point lc of the card: the outgoing image first, the incoming one last,\n// and in between the incoming image of another cell\nvec4 card(float i, float n, vec2 cell, vec2 grid, vec2 lc) {\n  if (i < 0.5) return getFromColor((cell + lc) / grid);\n  vec2 src = cell;\n  if (i < n - 0.5) src = floor(vec2(hash12(cell * 3.7 + i * 11.3), hash12(cell * 5.3 + i * 7.9 + 1.7)) * grid);\n  return getToColor((src + lc) / grid);\n}\n\n// 1 inside a half card, 0 in the gaps: x across the card and f the distance from the hinge, in cell sizes\nfloat cardMask(float x, float f, vec2 cellSize, float g) {\n  if (g <= 0.0) return 1.0;\n  float e = EDGE * min(1.0, g / max(gap, 1e-4));\n  // the gap at the hinge is half as wide as the one between the cells\n  float d = min(min(x, 1.0 - x) * cellSize.x, min(2.0 * f, 0.5 - f) * cellSize.y);\n  return smoothstep(0.5 * g - e, 0.5 * g + e, d);\n}\n\nvec4 transition (vec2 uv) {\n  vec2 grid = max(vec2(size), 1.0);\n  float n = max(float(flaps), 1.0);\n  vec2 cellSize = vec2(ratio, 1.0) / grid / min(ratio, 1.0);\n  vec2 cell = floor(uv * grid);\n  vec2 l = uv * grid - cell;\n  float g = gap * smoothstep(0.0, 0.12, progress) * (1.0 - smoothstep(0.88, 1.0, progress));\n  // w: height above the hinge, in cell heights\n  float w = l.y - 0.5;\n  bool upper = w >= 0.0;\n\n  // the board behind the falling flaps: the top half of the next card once the flap has left it,\n  // the bottom half of the current card until the flap has landed on it\n  float t = cellTime(cell, grid);\n  float k = flapIndex(t, n);\n  float a = flapAngle(t, n);\n  bool started = t * n > k;\n  bool landed = t >= 1.0;\n  vec4 color = card(k + (upper ? (started ? 1.0 : 0.0) : (landed ? 1.0 : 0.0)), n, cell, grid, l);\n  if (started && !landed) color.rgb *= 1.0 - 0.45 * shading * max(upper ? cos(a) : -cos(a), 0.0);\n  color = mix(background, color, cardMask(l.x, abs(w), cellSize, g));\n\n  // the falling flaps of this cell and of its neighbors, which grow beyond their cells as they come closer\n  float nearest = -1.0;\n  for (int d = -1; d <= 1; d++) {\n    vec2 nc = cell + vec2(float(d), 0.0);\n    if (nc.x < 0.0 || nc.x > grid.x - 1.0) continue;\n    float nt = d == 0 ? t : cellTime(nc, grid);\n    float na = d == 0 ? a : flapAngle(nt, n);\n    float fc = cos(na);\n    float fs = sin(na);\n    // a point at distance f from the hinge is at height f * fc and depth f * fs, nearer points look wider\n    if (abs(fc) < 1e-5 || (w >= 0.0) != (fc > 0.0)) continue;\n    float f = w / fc;\n    if (f > 0.5) continue;\n    float z = f * fs;\n    if (z <= nearest) continue;\n    float lx = 0.5 + (l.x - float(d) - 0.5) * (1.0 - perspective * z);\n    if (lx < 0.0 || lx > 1.0) continue;\n    bool front = fc > 0.0;\n    vec2 lc = vec2(lx, front ? 0.5 + f : 0.5 - f);\n    float m = cardMask(lx, f, cellSize, g);\n    if (m <= 0.0) continue;\n    vec4 img = card(flapIndex(nt, n) + (front ? 0.0 : 1.0), n, nc, grid, lc);\n    float lambert = (front ? 0.92 * fc - 0.4 * fs : 0.4 * fs - 0.92 * fc) / 0.92;\n    img.rgb *= mix(1.0 - shading, 1.0, clamp(lambert, 0.0, 1.0));\n    color = mix(color, img, m);\n    nearest = z;\n  }\n  return color;\n}\n"
 },
 {
  "name": "Morph",
  "author": "paniq",
  "license": "MIT",
  "params": {
   "strength": {
    "type": "float",
    "default": 0.1
   }
  },
  "glsl": "// Author: paniq\n// License: MIT\n// Description: A crossfade in which each image is displaced by the other's colors, like a morph\n// Tags: morph, distort, blend\n// @param Strength of the displacement\nuniform float strength; // = 0.1\n\nvec4 transition(vec2 p) {\n  vec4 ca = getFromColor(p);\n  vec4 cb = getToColor(p);\n  \n  vec2 oa = (((ca.rg+ca.b)*0.5)*2.0-1.0);\n  vec2 ob = (((cb.rg+cb.b)*0.5)*2.0-1.0);\n  vec2 oc = mix(oa,ob,0.5)*strength;\n  \n  float w0 = progress;\n  float w1 = 1.0-w0;\n  return mix(getFromColor(p+oc*w0), getToColor(p-oc*w1), progress);\n}\n"
 },
 {
  "name": "InkBleed",
  "author": "gre",
  "license": "MIT",
  "params": {
   "drops": {
    "type": "float",
    "default": 4
   },
   "tendrils": {
    "type": "float",
    "default": 0.7
   },
   "rim": {
    "type": "float",
    "default": 0.5
   },
   "seed": {
    "type": "float",
    "default": 3
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The incoming image spreads over the outgoing one like drops of ink in water, blooming from a few points with curling, wispy edges and a darker rim, until it fills the frame\n// Tags: ink, organic, fluid, noise\n\n// @range(1, 8, 1) Number of ink drops\nuniform float drops; // = 4.0\n// @range(0, 1) How far the curling tendrils reach out of the blooms\nuniform float tendrils; // = 0.7\n// @range(0, 1) How dark the rim of ink at the front of the blooms is\nuniform float rim; // = 0.5\n// @param Random seed for the drop positions and the swirls\nuniform float seed; // = 3.0\n\nfloat hash (vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n  p3 += dot(p3, p3.yzx + 33.33);\n  return fract((p3.x + p3.y) * p3.z);\n}\n\nfloat vnoise (vec2 p) {\n  vec2 i = floor(p);\n  vec2 f = fract(p);\n  f = f * f * (3.0 - 2.0 * f);\n  return mix(\n    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),\n    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),\n    f.y\n  );\n}\n\nfloat fbm (vec2 p) {\n  float v = 0.0;\n  float a = 0.5;\n  for (int i = 0; i < 4; i++) {\n    v += a * vnoise(p);\n    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;\n    a *= 0.5;\n  }\n  return v / 0.9375;\n}\n\nvec2 fold (vec2 p) {\n  return 1.0 - abs(1.0 - mod(p, 2.0));\n}\n\nvec4 transition (vec2 uv) {\n  float p = progress;\n  vec2 q = vec2(uv.x * ratio, uv.y);\n  vec2 o = vec2(seed * 3.1, seed * 1.7);\n  vec2 sq = q * 2.2 + o;\n  vec2 w1 = vec2(fbm(sq + vec2(0.0, 0.6 * p)), fbm(sq + vec2(5.2, 1.3) - vec2(0.5 * p, 0.0)));\n  vec2 w2 = vec2(fbm(sq + 3.0 * w1 + vec2(1.7, 9.2)), fbm(sq + 3.0 * w1 + vec2(8.3, 2.8)));\n  float swirl = fbm(sq * 0.8 + 2.5 * w2) - 0.5;\n  vec2 flow = w2 - 0.5;\n  float amp = 0.05 + 0.35 * tendrils;\n  float n = clamp(floor(drops + 0.5), 1.0, 8.0);\n  float rimW = 0.1;\n  float feather = 0.05;\n  float margin = 1.2 * amp + rimW + 0.08; // how far the swirls can pull the front back\n  float f = -1e3; // > 0 inside the ink\n  float fs = -1e3; // the same, only for the drops already fallen, which fades their haze in\n  for (int i = 0; i < 8; i++) {\n    float fi = float(i);\n    if (fi < n) {\n      vec2 hs = vec2(fi * 7.13 + seed, fi * 3.71 - seed);\n      vec2 c = vec2(mix(0.15, 0.85, hash(hs)) * ratio, mix(0.15, 0.85, hash(hs + 19.7)));\n      float start = 0.2 * fi / n;\n      float s = clamp((p - start) / (1.0 - start), 0.0, 1.0);\n      // distance to the farthest corner: each bloom alone covers the frame in the end\n      vec2 m = max(c, vec2(ratio, 1.0) - c);\n      float far = length(m) + margin;\n      float s3 = s * s * s;\n      float r = (far + 0.02) * s * (0.35 + 0.65 * s3 * s3) - 0.02;\n      float reach = amp * min(1.0, max(r, 0.0) * 5.0);\n      float g = r - length(q - c + 1.3 * reach * flow) + reach * 0.9 * swirl;\n      f = max(f, g);\n      fs = max(fs, g - 0.15 * (1.0 - min(1.0, s * 12.0)));\n    }\n  }\n  float aa = 0.003;\n  float inside = smoothstep(-aa, aa, f);\n  float wisp = 1.0 - smoothstep(0.0, 0.08, abs(fbm(sq * 2.0 + 5.0 * w2) - 0.5));\n  float soft = smoothstep(-feather, 0.0, fs) * (0.35 + 0.4 * wisp);\n  float haze = 0.35 * wisp * (1.0 - smoothstep(0.0, 0.1, -fs));\n  float cover = max(inside, max(soft, haze));\n  float edge = 1.0 - smoothstep(0.0, rimW, f);\n  vec4 to = getToColor(fold(uv - 0.015 * edge * flow / vec2(ratio, 1.0)));\n  to.rgb = mix(to.rgb, to.rgb * to.rgb * 0.7, rim * edge);\n  return mix(getFromColor(uv), to, cover);\n}\n"
 },
 {
  "name": "WaterDrop",
  "author": "Paweł Płóciennik",
  "license": "MIT",
  "params": {
   "amplitude": {
    "type": "float",
    "default": 30
   },
   "speed": {
    "type": "float",
    "default": 30
   },
   "center": {
    "type": "vec2",
    "default": [
     0.5,
     0.5
    ]
   },
   "refraction": {
    "type": "float",
    "default": 0.015
   },
   "highlight": {
    "type": "float",
    "default": 0.5
   }
  },
  "glsl": "// Author: Paweł Płóciennik\n// License: MIT\n// Description: A drop falls into the image like into still water: round ripples spread out from where it hits, bending the image with glints on their slopes, the incoming image shows up inside the leading ripple, and the water calms down\n// Tags: ripple, water, refraction, circle\n// @range(10, 80) Frequency of the ripples: higher makes them closer together\nuniform float amplitude; // = 30\n// @range(0, 80) Speed of the ripples as they run outward through the spreading rings\nuniform float speed; // = 30\n// @param Where the drop falls, in texture coordinates\nuniform vec2 center; // = vec2(0.5, 0.5)\n// @range(0, 0.08) How far the ripples bend the image, in frame heights\nuniform float refraction; // = 0.015\n// @range(0, 1) Brightness of the glints on the ripples\nuniform float highlight; // = 0.5\n\nvec2 mirror(vec2 v) {\n  return 1.0 - abs(1.0 - mod(v, 2.0));\n}\n\n// height of the water, from -1 to 1, at a distance s inside the front\nfloat wave(float s, float k, float lambda, float t) {\n  float env = smoothstep(-0.3 * lambda, 0.6 * lambda, s) * exp(-s / (3.5 * lambda));\n  // the ripples run out through the train, faster than the train itself spreads\n  return env * sin(k * s + speed * t);\n}\n\nvec4 transition(vec2 uv) {\n  float k = 2.0 * max(amplitude, 1.0);\n  float lambda = 6.2831853 / k;\n  // measured in square pixels, so the ripples are round\n  vec2 q = (uv - center) * vec2(ratio, 1.0);\n  float r = length(q);\n  vec2 dir = r > 0.0 ? q / r : vec2(0.0);\n  vec2 far = max(center, 1.0 - center) * vec2(ratio, 1.0);\n  float R = length(far);\n\n  float edge = 0.35 * lambda;\n  float soft = 0.1 * lambda;\n  // the front spreads out, slowing down a little, from just before the drop hits until\n  // its revealed area is past the farthest corner\n  float t = progress;\n  float e = mix(t, 1.0 - (1.0 - t) * (1.0 - t), 0.4);\n  float front = mix(-0.3 * lambda, R + edge + soft + 0.01, e);\n  float s = front - r;\n\n  float calm = 1.0 - smoothstep(0.55, 1.0, t);\n  calm *= calm;\n  // slope of the water along the radius, normalized to at most about 1\n  // (one-sided at the very center)\n  float d = 0.02 * lambda;\n  float r0 = max(r - d, 0.0);\n  float slope = calm * (wave(front - r - d, k, lambda, t) - wave(front - r0, k, lambda, t)) / ((r + d - r0) * k);\n  vec2 offset = dir * slope * refraction / vec2(ratio, 1.0);\n\n  vec4 ca = getFromColor(mirror(uv - offset));\n  vec4 cb = getToColor(mirror(uv - offset));\n  float m = smoothstep(edge - soft, edge + soft, s);\n  // mixed premultiplied, so transparent images do not bleed their color\n  vec4 c = mix(vec4(ca.rgb * ca.a, ca.a), vec4(cb.rgb * cb.a, cb.a), m);\n\n  float h = calm * wave(s, k, lambda, t);\n  float lit = -dot(dir, normalize(vec2(-0.6, 0.8))) * slope;\n  float glint = highlight * (0.2 * h + 0.6 * smoothstep(0.2, 0.9, lit) - 0.3 * smoothstep(0.2, 0.9, -lit));\n  c.rgb = clamp(c.rgb + glint * c.a, 0.0, c.a);\n  return c.a > 0.0 ? vec4(c.rgb / c.a, c.a) : vec4(0.0);\n}\n"
 },
 {
  "name": "Wormhole",
  "author": "gre",
  "license": "MIT",
  "params": {
   "swirl": {
    "type": "float",
    "default": 0.5
   },
   "ring": {
    "type": "float",
    "default": 0.6
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: A small glass-like sphere opens in the outgoing picture and bends the scene around it, with the incoming world visible inside; the camera falls through its mouth and comes out into the incoming picture\n// Tags: wormhole, space, lens, travel, distort\n\n// @range(-1, 1) How much the bent light twists around the mouth\nuniform float swirl; // = 0.5\n// @range(0, 1) Brightness of the ring of light around the mouth\nuniform float ring; // = 0.6\n\nconst float PI = 3.14159265;\nconst int STEPS = 16;\n\nvec2 mirrored(vec2 v) {\n  return 1.0 - abs(1.0 - mod(v, 2.0));\n}\n\n// levels off past the frame's corners (1.39 rad with the field below) so the repeats near the rim stay calm\nfloat skyRadius(float th) {\n  float k = 1.2 * max(th - 1.4, 0.0);\n  return th < 1.4 ? tan(0.5 * th) : tan(0.7) + 0.7 * k / (1.0 + k);\n}\n\n// the curved space only has a scale through the mouth's apparent half angle A\nvec4 trace(float rs, vec2 dir, float A, float field) {\n  vec2 asp = vec2(ratio, 1.0);\n  float b = max(sin(A), 0.0);\n  float l0 = cos(A);\n  float al = 2.0 * atan(rs / (2.0 * field));\n  float L = sin(al);\n  float m2 = (L - b) * (L + b);\n  bool through = m2 < 0.0;\n  // both smooth substitutions are singular at the critical ray, harmless once the throat is behind\n  bool crit = l0 < 0.0 && abs(m2) < 0.3 * b * b;\n  float x0 = 0.0, x1 = 1.0;\n  if (!crit) {\n    if (through) {\n      x0 = -0.5 * PI;\n      x1 = atan(l0, sqrt(-m2));\n    } else {\n      float psi = asin(clamp(sqrt(m2) / max(abs(l0), 1e-4), 0.0, 1.0));\n      x0 = l0 > 0.0 ? psi : 0.0;\n      x1 = l0 > 0.0 ? PI : psi;\n    }\n  }\n  // angle swept along a null geodesic of ds2 = dl2 + (b2 + l2) dO2\n  float w = (x1 - x0) / float(STEPS);\n  float phi = 0.0;\n  for (int i = 0; i < STEPS; i++) {\n    float x = x0 + (float(i) + 0.5) * w;\n    float s = sin(x);\n    float h = 1.0 - x;\n    float l = x - l0 * h;\n    phi += crit\n      ? L / sqrt(max((l * l + b * b * h * h) * (l * l - m2 * h * h), 1e-9))\n      : L / sqrt(max(through ? b * b - L * L * s * s : m2 + b * b * s * s, 0.02 * b * b + 1e-9));\n  }\n  phi *= w;\n  bool other = through || l0 < 0.0;\n  float th = other ? phi : PI - phi;\n  float bend = th - al;\n  float a = swirl * 2.0 * bend / (1.0 + abs(bend));\n  vec2 e = mat2(cos(a), sin(a), -sin(a), cos(a)) * dir;\n  // a negative angle is the far side of the axis: the mirrored inner image\n  vec2 q = e * sign(th) * skyRadius(abs(th)) * 2.0 * field;\n  if (other) {\n    // the far world is squeezed into the mouth instead of repeating in it\n    vec2 k = 1.8 / asp * (1.0 - smoothstep(0.7, 2.7, A));\n    q /= sqrt(1.0 + q * q * k * k);\n  }\n  vec2 st = mirrored(0.5 + q / asp);\n  vec4 c = other ? getToColor(st) : getFromColor(st);\n\n  float off = (L - b) / (0.03 + 0.1 * b);\n  float edge = smoothstep(0.0, 0.12, b) * smoothstep(0.0, 0.3, l0);\n  c.rgb *= 1.0 - 0.35 * edge * exp(-abs(off) * 0.6) * (through ? 1.0 : 0.6);\n  c.rgb = min(c.rgb + ring * edge * (0.25 + 0.75 * c.rgb) * exp(-off * off * 5.0), 1.0);\n  return vec4(c.rgb * c.a, c.a);\n}\n\nvec4 transition(vec2 uv) {\n  float p = progress;\n  // still moving at the end: the last of the bending fades like the square of what is left\n  float A = PI * p * p * (2.0 - p);\n  vec2 asp = vec2(ratio, 1.0);\n  float field = 0.3 * length(asp);\n  vec2 d = (uv - 0.5) * asp;\n  // kept off the axis, where the deflection of a closed mouth is 0 / 0\n  float rs = max(length(d), 1e-4);\n  vec2 dir = length(d) > 1e-5 ? normalize(d) : vec2(1.0, 0.0);\n  // radial samples around the rim, where the images wind up endlessly\n  float rim = 2.0 * field * tan(0.5 * min(A, 1.6));\n  float dr = 0.0014 * exp(-abs(rs - rim) / (0.02 + 0.06 * rim)) * smoothstep(0.0, 0.15, A) * (1.0 - smoothstep(1.4, 1.6, A));\n  vec4 c = trace(rs, dir, A, field);\n  if (dr > 1e-4) {\n    c += trace(max(abs(rs - dr), 1e-4), rs < dr ? -dir : dir, A, field) + trace(rs + dr, dir, A, field);\n    c /= 3.0;\n  }\n  return c.a > 0.0 ? vec4(c.rgb / c.a, c.a) : vec4(0.0);\n}\n"
 },
 {
  "name": "GravityLens",
  "author": "gre",
  "license": "MIT",
  "params": {
   "center": {
    "type": "vec2",
    "default": [
     0.5,
     0.5
    ]
   },
   "strength": {
    "type": "float",
    "default": 0.6
   },
   "glow": {
    "type": "float",
    "default": 0.6
   },
   "hole": {
    "type": "vec4",
    "default": [
     0,
     0,
     0,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: A black disk appears and grows, bending the outgoing image around it like a heavy mass bends light: the image is stretched into a bright ring at the disk's edge and swallowed until the frame is black, then the disk shrinks back, unbending the incoming image\n// Tags: distort, lens, space, circular, dark\n\n// Center of the disk\nuniform vec2 center; // = vec2(0.5, 0.5)\n// @range(0, 1.5) How strongly the light bends: radius of the lensed ring beyond the disk's edge, in disk radii\nuniform float strength; // = 0.6\n// @range(0, 1) Brightness of the lensed ring and of the thin ring of light hugging the disk's edge\nuniform float glow; // = 0.6\n// @color Color of the disk\nuniform vec4 hole; // = vec4(0.0, 0.0, 0.0, 1.0)\n\n// how far past the farthest corner the disk grows, so the frame is fully covered for a brief moment\nconst float OVERSHOOT = 0.12;\n// moment the frame is black: the swallow takes a little longer than the release\nconst float PEAK = 0.55;\nconst float AA = 0.002;\nconst vec3 WARM = vec3(1.0, 0.86, 0.68);\n\n// fold the coordinates back into the frame, so the image stays filled without smearing its border\nvec2 mirrored(vec2 v) {\n  vec2 m = mod(v, 2.0);\n  return mix(m, 2.0 - m, step(1.0, m));\n}\n\nvec4 transition(vec2 uv) {\n  // the disk grows with an accelerating swallow, then shrinks back a little faster: exactly 0 at both ends\n  bool swallowing = progress < PEAK;\n  float u = swallowing ? progress / PEAK : (1.0 - progress) / (1.0 - PEAK);\n  float u2 = u * u;\n  float k = u2 * (0.6 + 0.4 * u2);\n\n  vec2 aspect = vec2(ratio, 1.0);\n  vec2 far = max(center, 1.0 - center) * aspect;\n  float rh = length(far) * (1.0 + OVERSHOOT) * k;\n  // radius where the light coming from right behind the disk shows up as a ring\n  float re = rh * (1.0 + max(strength, 0.0));\n\n  vec2 d = (uv - center) * aspect;\n  float r = max(length(d), 1e-5);\n  // a point mass deflects the light by an angle falling off as 1/r\n  vec2 q = mirrored(center + d * (1.0 - re * re / (r * r)) / aspect);\n  vec4 c = swallowing ? getFromColor(q) : getToColor(q);\n  // the shading fades in with the disk, so it is exactly 0 at both ends\n  float amount = smoothstep(0.0, 0.04, rh);\n  float inner = clamp((r - rh) / (re - rh + 1e-4), 0.0, 1.0);\n  c.rgb *= 1.0 - 0.7 * amount * (1.0 - inner * inner * (3.0 - 2.0 * inner));\n\n  float g = max(glow, 0.0) * amount;\n  float einstein = (r - re) / (0.3 * (re - rh) + 0.01);\n  float photon = max(r - rh, 0.0) / (0.006 + 0.012 * rh);\n  float light = g * (0.7 * exp(-einstein * einstein) + 1.6 * exp(-photon * photon));\n  c.rgb = min(c.rgb * (1.0 + light) + WARM * (0.35 * light * c.a), vec3(1.0));\n\n  // antialiased horizon, kept inside the disk so it vanishes with it\n  float cov = clamp((rh - r) / (2.0 * AA), 0.0, 1.0);\n  return mix(c, hole, cov);\n}\n"
 },
 {
  "name": "DoomMelt",
  "author": "Zeh Fernando",
  "license": "MIT",
  "params": {
   "bars": {
    "type": "int",
    "default": 30
   },
   "amplitude": {
    "type": "float",
    "default": 2
   },
   "noise": {
    "type": "float",
    "default": 0.1
   },
   "frequency": {
    "type": "float",
    "default": 0.5
   },
   "dripScale": {
    "type": "float",
    "default": 0.5
   }
  },
  "glsl": "// Author: Zeh Fernando\n// License: MIT\n// Description: The outgoing image melts down in uneven columns, like the Doom screen wipe\n// Tags: melt, columns, retro\n// Preview: 0.15\n\n\n// Number of total bars/columns\nuniform int bars; // = 30\n\n// Multiplier for speed ratio. 0 = no variation when going down, higher = some elements go much faster\nuniform float amplitude; // = 2\n\n// Further variations in speed. 0 = no noise, 1 = super noisy (ignore frequency)\nuniform float noise; // = 0.1\n\n// Speed variation horizontally. the bigger the value, the shorter the waves\nuniform float frequency; // = 0.5\n\n// How much the bars seem to \"run\" from the middle of the screen first (sticking to the sides). 0 = no drip, 1 = curved drip\nuniform float dripScale; // = 0.5\n\n\nfloat rand(int num) {\n  return fract(mod(float(num) * 67123.313, 12.0) * sin(float(num) * 10.3) * cos(float(num)));\n}\n\nfloat wave(int num) {\n  float fn = float(num) * frequency * 0.1 * float(bars);\n  return cos(fn * 0.5) * cos(fn * 0.13) * sin((fn+10.0) * 0.3) / 2.0 + 0.5;\n}\n\nfloat drip(int num) {\n  return sin(float(num) / float(bars - 1) * 3.141592) * dripScale;\n}\n\nfloat pos(int num) {\n  return (noise == 0.0 ? wave(num) : mix(wave(num), rand(num), noise)) + (dripScale == 0.0 ? 0.0 : drip(num));\n}\n\nvec4 transition(vec2 uv) {\n  int bar = int(uv.x * (float(bars)));\n  float scale = 1.0 + pos(bar) * amplitude;\n  float phase = progress * scale;\n  float posY = uv.y / vec2(1.0).y;\n  vec2 p;\n  vec4 c;\n  if (phase + posY < 1.0) {\n    p = vec2(uv.x, uv.y + mix(0.0, vec2(1.0).y, phase)) / vec2(1.0).xy;\n    c = getFromColor(p);\n  } else {\n    p = uv.xy / vec2(1.0).xy;\n    c = getToColor(p);\n  }\n\n  return c;\n}\n"
 },
 {
  "name": "FilmBurn",
  "author": "Anastasia Dunbar",
  "license": "MIT",
  "params": {
   "Seed": {
    "type": "float",
    "default": 2.31
   }
  },
  "glsl": "// Author: Anastasia Dunbar\n// License: MIT\n// Description: Glowing film-burn light leaks wash over the image and reveal the incoming one\n// Tags: burn, film, light-leak\n// Preview: 0.5\n// @param Random seed\nuniform float Seed; // = 2.31\nfloat sigmoid(float x, float a) {\n    float b = pow(x*2.,a)/2.;\n    if (x > .5) {\n        b = 1.-pow(2.-(x*2.),a)/2.;\n    }\n\treturn b;\n}\nfloat rand(float co){\n    return fract(sin((co*24.9898)+Seed)*43758.5453);\n}\nfloat rand(vec2 co){\n    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);\n}\nfloat apow(float a,float b) { return pow(abs(a),b)*sign(b); }\nvec3 pow3(vec3 a,vec3 b) { return vec3(apow(a.r,b.r),apow(a.g,b.g),apow(a.b,b.b)); }\nfloat ease(float x) {\n    return x > .5 ? 1.-2.*(1.-x)*(1.-x) : 2.*x*x;\n}\nfloat random(vec2 co, float k) {\n    return fract(sin(dot(co+10., vec2(12.9898+(k*.5),78.233+Seed))) * 43758.5453);\n}\nvec4 corners(vec2 co, float k) {\n    vec2 c = floor(co);\n    return vec4(random(c,k),random(c+vec2(1.,0.),k),random(c+vec2(0.,1.),k),random(c+vec2(1.,1.),k));\n}\nfloat bilinear(vec4 v, vec2 co) {\n    float x = ease(fract(co.x));\n    return mix(mix(v.x,v.y,x),mix(v.z,v.w,x),ease(fract(co.y)));\n}\nfloat smooth_random(vec2 co, float shft) {\n    return bilinear(mix(corners(co,floor(shft)),corners(co,floor(shft+1.)),ease(fract(shft))),co);\n}\n#define pi 3.14159265358979323\n#define clamps(x) clamp(x,0.,1.)\n\nvec4 transition(vec2 p) {\n  vec3 f = vec3(0.);\n  for (float i = 0.; i < 13.; i++) {\n    f += sin(((p.x*rand(i)*6.)+(progress*8.))+rand(i+1.43))*sin(((p.y*rand(i+4.4)*6.)+(progress*6.))+rand(i+2.4));\n    float x = p.x-bilinear(corners(vec2(progress*1.3),i+1.),vec2(progress*1.3));\n    float sharp = mix(20.,70.,rand(i));\n    if (abs(x)*sharp < 1.) f += 1.-clamps(length(vec2(x,p.y-smooth_random(vec2(progress*.5),i+6.25)))*sharp);\n  }\n  f += 4.;\n  f /= 11.;\n  f = pow3(f*vec3(1.,0.7,0.6),vec3(1.,2.-sin(progress*pi),1.3));\n  f *= sin(progress*pi);\n  \n  p -= .5;\n  p *= 1.+(smooth_random(vec2(progress*5.),6.3)*sin(progress*pi)*.05);\n  p += .5;\n  \n  float bluramount = sin(progress*pi)*.03;\n  #define repeats  50.\n  float turned = sigmoid(progress,10.);\n  vec4 blurred_image = vec4(0.);\n  vec2 dir = vec2(1.,0.);\n  // from one tap to the next, degrees(360./repeats)\n  vec2 turn = vec2(cos(412.5296125),sin(412.5296125));\n  for (float i = 0.; i < repeats; i++) { \n      vec2 q = dir * (rand(vec2(i,p.x+p.y))+bluramount);\n      vec2 uv2 = p+(q*bluramount);\n      blurred_image += mix(getFromColor(uv2),getToColor(uv2),turned);\n      dir = vec2(dir.x*turn.x-dir.y*turn.y, dir.x*turn.y+dir.y*turn.x);\n  }\n  blurred_image /= repeats;\n  \n  return blurred_image+vec4(f,0.);\n}\n"
 },
 {
  "name": "LightningFlash",
  "author": "gre",
  "license": "MIT",
  "params": {
   "bolts": {
    "type": "int",
    "default": 2
   },
   "strike": {
    "type": "float",
    "default": 0.55
   },
   "seed": {
    "type": "float",
    "default": 0
   },
   "color": {
    "type": "vec3",
    "default": [
     0.75,
     0.85,
     1
    ]
   },
   "glow": {
    "type": "float",
    "default": 0.5
   },
   "flashes": {
    "type": "int",
    "default": 3
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: Forked lightning bolts crack down from the top of the frame, the screen flashes white in a few stuttering strobes, and the incoming image appears lit by the last flickers as they fade out\n// Tags: light, flash, weather, strobe\n// Preview: 0.2\n\n// @range(1, 3, 1) Number of bolts: the main one strikes the ground, the others fork out higher in the sky\nuniform int bolts; // = 2\n// @range(0, 1) Where the main bolt strikes, from the left (0) to the right (1) of the frame\nuniform float strike; // = 0.55\n// @range(0, 100, 1) Changes the shape of the bolts\nuniform float seed; // = 0.0\n// @color Color of the light, added to the images\nuniform vec3 color; // = vec3(0.75, 0.85, 1.0)\n// @range(0, 1) Size and brightness of the glow around the bolts\nuniform float glow; // = 0.5\n// @range(1, 4, 1) Number of strobes; the images switch during the brightest one\nuniform int flashes; // = 3\n\n// the bolts crack down until this time, then the strobes start\nconst float LEADER = 0.3;\n\nfloat hash(vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n  p3 += dot(p3, p3.yzx + 33.33);\n  return fract((p3.x + p3.y) * p3.z);\n}\n\n// a value noise that is linear between its cells: a jagged polyline, centered on 0\nfloat jag(float s, float k) {\n  float i = floor(s);\n  return mix(hash(vec2(i, k)), hash(vec2(i + 1.0, k)), fract(s)) - 0.5;\n}\n\nfloat zigzag(float y, float k) {\n  return min(ratio, 1.0) * (0.15 * jag(y * 5.0, k) + 0.06 * jag(y * 13.0, k + 1.0) + 0.03 * jag(y * 31.0, k + 2.0) + 0.012 * jag(y * 67.0, k + 3.0));\n}\n\n// the x of a bolt at height y: from x0 at the top (y = 1) to x1 at its end (y = y1),\n// given z0 and z1, its zigzag at both ends\nfloat boltX(float y, float x0, float x1, float y1, float z0, float z1, float k) {\n  float t = (1.0 - y) / (1.0 - y1);\n  return mix(x0 - z0, x1 - z1, t) + zigzag(y, k);\n}\n\n// the x of a branch at height y: it leaves its bolt at (xb, yb), where its own zigzag is zb,\n// and drifts sideways by dir per unit of height\nfloat branchX(float y, float xb, float yb, float zb, float dir, float k) {\n  return xb + dir * (yb - y) + 0.6 * (zigzag(y, k) - zb);\n}\n\n// distance to a curve x = f(y), knowing its x and its slope at the pixel's height,\n// and how far above or below its ends the pixel is; the slope only corrects the distance\n// close to the curve, so the glow farther away does not streak along the zigzags\nfloat curveDist(vec2 q, float x, float slope, float outside) {\n  float dx = abs(q.x - x);\n  float d = dx * mix(inversesqrt(1.0 + slope * slope), 1.0, smoothstep(0.0, 0.08, dx));\n  return length(vec2(d, max(outside, 0.0)));\n}\n\n// a strobe at time t0: a quick rise, a plateau of length hold, then a decay\nfloat pulse(float p, float t0, float hold, float decay) {\n  float x = p - t0;\n  if (x < 0.0) return smoothstep(-0.012, 0.0, x);\n  return exp(-max(x - hold, 0.0) / decay);\n}\n\nvec4 transition(vec2 uv) {\n  float p = progress;\n  vec2 q = vec2(uv.x * ratio, uv.y);\n  // (seeds far apart, so that neighboring seeds share no hash keys)\n  float k0 = floor(seed) * 61.0;\n  int nb = bolts < 1 ? 1 : (bolts > 3 ? 3 : bolts);\n  int nf = flashes < 1 ? 1 : (flashes > 4 ? 4 : flashes);\n  // the images switch during the brightest strobe, the second one (or the only one)\n  int cut = nf > 1 ? 1 : 0;\n\n  float flash = 0.0;\n  float lit = 0.0;\n  float tCut = LEADER;\n  float tLast = LEADER;\n  float t = LEADER;\n  for (int i = 0; i < 4; i++) {\n    if (i < nf) {\n      bool isCut = i == cut;\n      float amp = isCut ? 1.0 : (i < cut ? 0.55 : 0.7 * pow(0.75, float(i - cut - 1)));\n      float s = amp * pulse(p, t, isCut ? 0.025 : 0.004, isCut ? 0.03 : 0.022);\n      flash = max(flash, s);\n      lit = max(lit, pulse(p, t, 0.01, 0.045));\n      if (isCut) tCut = t;\n      tLast = t;\n      t += (isCut ? 0.12 : 0.08) + 0.04 * hash(vec2(float(i), k0 + 5.0));\n    }\n  }\n  float stutter = mix(0.7, 1.0, hash(vec2(floor(p * 70.0), k0 + 9.0)));\n  flash *= stutter;\n  float whiteout = pulse(p, tCut, 0.025, 0.02);\n  float tail = p > tLast ? exp(-(p - tLast) / 0.1) * smoothstep(0.03, 0.06, p - tLast) : 0.0;\n  flash = max(flash, 0.35 * tail * step(0.45, hash(vec2(floor(p * 40.0), k0 + 13.0))));\n\n  float grow = clamp(p / LEADER, 0.0, 1.0);\n  grow = (floor(grow * 7.0) + smoothstep(0.0, 1.0, fract(grow * 7.0))) / 7.0;\n  float faint = 0.5 * mix(0.6, 1.0, hash(vec2(floor(p * 50.0), k0 + 11.0)));\n  float boltLight = p < LEADER ? faint * smoothstep(0.0, 0.06, p) : max(lit * stutter, faint * exp(-(p - LEADER) / 0.12));\n  boltLight = max(boltLight, 0.6 * flash * tail);\n  boltLight *= 1.0 - smoothstep(tLast + 0.1, tLast + 0.3, p);\n\n  float core = 0.0;\n  float halo = 0.0;\n  float near = 10.0;\n  bool lightsOn = boltLight > 0.0 || flash > 0.0;\n  for (int b = 0; b < 3; b++) {\n    if (b < nb && lightsOn) {\n      float fb = float(b);\n      float kb = k0 + fb * 17.0;\n      float x1 = strike * ratio;\n      float y1 = -0.05;\n      float bright = 1.0;\n      if (b > 0) {\n        float roomy = strike < 0.5 ? 1.0 : -1.0;\n        bool cramped = min(strike, 1.0 - strike) < 0.25;\n        float side = b == 1 || cramped ? roomy : -roomy;\n        float dist = b == 2 && cramped ? 0.5 : 0.22;\n        x1 = clamp(x1 + side * ratio * (dist + 0.12 * hash(vec2(fb, kb))), 0.08 * ratio, 0.92 * ratio);\n        y1 = 0.25 + 0.25 * hash(vec2(fb, kb + 1.0));\n        bright = 0.7;\n      }\n      float x0 = clamp(x1 + (hash(vec2(fb, kb + 2.0)) - 0.5) * 0.5 * min(ratio, 1.0), 0.1 * ratio, 0.9 * ratio);\n      float tip = mix(1.02, y1, grow);\n      // (the slope is measured over a few pixels, so it changes smoothly at the corners)\n      float e = 0.01;\n      float z0 = zigzag(1.0, kb);\n      float z1 = zigzag(y1, kb);\n      float x = boltX(q.y, x0, x1, y1, z0, z1, kb);\n      float slope = (boltX(q.y + e, x0, x1, y1, z0, z1, kb) - boltX(q.y - e, x0, x1, y1, z0, z1, kb)) / (2.0 * e);\n      float d = curveDist(q, x, slope, max(max(y1, tip) - q.y, q.y - 1.05));\n      near = min(near, d);\n      float w = 0.003 * mix(1.0, 0.7, fb / 2.0);\n      core += bright * exp(-d * d / (w * w));\n      halo += bright * (0.7 * exp(-d * 24.0) + 0.25 * exp(-d * 6.0));\n      for (int j = 0; j < 3; j++) {\n        float fj = float(j);\n        float kj = kb + 3.0 + fj * 5.0;\n        float tb = 0.12 + 0.2 * fj + 0.15 * hash(vec2(fj, kj));\n        float yb = mix(1.0, y1, tb);\n        float len = (0.3 + 0.25 * hash(vec2(fj, kj + 1.0))) * (1.0 - tb) * (1.0 - y1);\n        float dir = (j == 1 ? -1.0 : 1.0) * (0.2 + 0.45 * hash(vec2(fj, kj + 2.0))) * min(ratio, 1.0);\n        float xb = boltX(yb, x0, x1, y1, z0, z1, kb);\n        float zb = zigzag(yb, kj);\n        float bx = branchX(q.y, xb, yb, zb, dir, kj);\n        float bs = (branchX(q.y + e, xb, yb, zb, dir, kj) - branchX(q.y - e, xb, yb, zb, dir, kj)) / (2.0 * e);\n        float bd = curveDist(q, bx, bs, max(max(yb - len, tip) - q.y, q.y - yb));\n        near = min(near, bd);\n        float along = clamp((yb - q.y) / len, 0.0, 1.0);\n        float fade = bright * (1.0 - 0.8 * along);\n        float bw = w * mix(0.8, 0.4, along);\n        core += fade * exp(-bd * bd / (bw * bw));\n        halo += fade * 0.6 * (0.7 * exp(-bd * 24.0) + 0.25 * exp(-bd * 6.0));\n      }\n    }\n  }\n\n  float m = smoothstep(tCut, tCut + 0.025, p);\n  vec4 c = vec4(0.0);\n  if (m < 1.0) {\n    vec4 a = getFromColor(uv);\n    c += (1.0 - m) * vec4(a.rgb * a.a, a.a);\n  }\n  if (m > 0.0) {\n    vec4 a = getToColor(uv);\n    c += m * vec4(a.rgb * a.a, a.a);\n  }\n  if (c.a <= 0.0) return vec4(0.0);\n  vec3 col = c.rgb / c.a;\n\n  float live = smoothstep(0.0, 0.03, p) * (1.0 - smoothstep(0.85, 1.0, p));\n  float dim = 0.4 * smoothstep(0.0, LEADER, p) * (1.0 - smoothstep(tCut, tLast + 0.15, p));\n  float f = flash * mix(0.6 + 0.4 * exp(-near * 4.0), 1.0, smoothstep(0.6, 1.0, flash));\n  col *= 1.0 - dim * live;\n  col = col * (1.0 + 2.5 * f * live) + color * (1.1 * f * live);\n  float g = 0.4 + 1.2 * glow;\n  vec3 light = mix(color, vec3(1.0), 0.75) * min(core, 1.5) * 1.6 + color * g * halo;\n  col += light * boltLight * live;\n  col = mix(col, vec3(1.0), 0.92 * whiteout * live);\n  return vec4(clamp(col, 0.0, 1.0), c.a);\n}\n"
 },
 {
  "name": "Shatter",
  "author": "lbl",
  "license": "MIT",
  "params": {
   "center": {
    "type": "vec2",
    "default": [
     0.5,
     0.5
    ]
   },
   "shards": {
    "type": "float",
    "default": 6
   },
   "gravity": {
    "type": "float",
    "default": 1
   },
   "seed": {
    "type": "float",
    "default": 0
   }
  },
  "glsl": "// Author: lbl\n// License: MIT\n// Description: The outgoing image cracks like a pane of glass from an impact point, then its shards break loose from the impact outward, tumbling in 3D and falling away with gravity to reveal the incoming image behind\n// Tags: shatter, fragments, glass, 3d\n\n// @param Impact point where the cracks start, from (0, 0) at the bottom left to (1, 1) at the top right\nuniform vec2 center; // = vec2(0.5, 0.5)\n// @range(3, 8) Approximate number of rows of shards across the height of the frame\nuniform float shards; // = 6.0\n// @range(0.5, 3) Strength of the gravity: the shards fall faster, and break loose over a longer time\nuniform float gravity; // = 1.0\n// @param Random seed: another value gives other shards, tumbling another way\nuniform float seed; // = 0.0\n\n// distance from the camera to the pane, as a part of the frame's height\nconst float EYE = 2.5;\n// how far the corners of the shards are moved from a regular grid, as a part of a cell\nconst float JITTER = 0.32;\n// width of the anti-aliased edges, the crack lines and the bevels, as a part of the frame's height\nconst float EDGE = 0.0012;\nconst float CRACK_WIDTH = 0.0025;\nconst float BEVEL = 0.006;\n\nvec3 hash32(vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));\n  p3 += dot(p3, p3.yxz + 33.33);\n  return fract((p3.xxy + p3.yzz) * p3.zyx);\n}\n\nfloat cellSize() {\n  return 1.0 / clamp(shards, 3.0, 8.0);\n}\n\nvec2 seedOffset() {\n  return vec2(37.0, 17.0) * floor(seed);\n}\n\nvec2 corner(vec2 p) {\n  return (p + JITTER * (2.0 * hash32(p + seedOffset()).xy - 1.0)) * cellSize();\n}\n\n// signed distance from q to the line a -> b, positive on its left\nfloat side(vec2 q, vec2 a, vec2 b) {\n  vec2 d = b - a;\n  return (d.x * (q.y - a.y) - d.y * (q.x - a.x)) / length(d);\n}\n\nbool diagonalUp(vec2 c) {\n  return hash32(c + seedOffset() + 0.5).z > 0.5;\n}\n\n// distance from q to the edges of the triangle p0 p1 p2 (counterclockwise), positive inside\nfloat triangleDist(vec2 q, vec2 p0, vec2 p1, vec2 p2) {\n  return min(min(side(q, p0, p1), side(q, p1, p2)), side(q, p2, p0));\n}\n\n// the shard that contains q on the unbroken pane: (its cell, its triangle, the distance from q to its nearest crack)\nvec4 locate(vec2 q) {\n  vec2 c = floor(q / cellSize());\n  // the cells' sides are not straight: step to the neighbor cell when q is beyond one of them\n  vec2 a, b, cc, d;\n  for (int i = 0; i < 2; i++) {\n    a = corner(c);\n    b = corner(c + vec2(1.0, 0.0));\n    cc = corner(c + 1.0);\n    d = corner(c + vec2(0.0, 1.0));\n    c.x += side(q, d, a) < 0.0 ? -1.0 : (side(q, b, cc) < 0.0 ? 1.0 : 0.0);\n    a = corner(c);\n    b = corner(c + vec2(1.0, 0.0));\n    cc = corner(c + 1.0);\n    d = corner(c + vec2(0.0, 1.0));\n    c.y += side(q, a, b) < 0.0 ? -1.0 : (side(q, cc, d) < 0.0 ? 1.0 : 0.0);\n  }\n  a = corner(c);\n  b = corner(c + vec2(1.0, 0.0));\n  cc = corner(c + 1.0);\n  d = corner(c + vec2(0.0, 1.0));\n  bool up = diagonalUp(c);\n  float d0 = up ? triangleDist(q, a, b, cc) : triangleDist(q, a, b, d);\n  float d1 = up ? triangleDist(q, a, cc, d) : triangleDist(q, b, cc, d);\n  return vec4(c, d1 > d0 ? 1.0 : 0.0, abs(max(d0, d1)));\n}\n\n// Rodrigues' rotation of v around the unit axis k\nvec3 rotate(vec3 v, vec3 k, float c, float s) {\n  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);\n}\n\nvec2 impact() {\n  return clamp(center, 0.0, 1.0) * vec2(ratio, 1.0);\n}\n\nfloat reach() {\n  vec2 c = impact();\n  return length(max(c, vec2(ratio, 1.0) - c));\n}\n\nfloat fallMargin() {\n  return 0.1 + 1.5 * cellSize();\n}\n\n// the time a shard breaks loose: the nearer the impact the sooner, and late enough to fall out of the frame by the end\n// (dn: its distance to the impact, as a part of the reach)\nfloat releaseTime(vec2 mid, float dn, float h, float g, float margin) {\n  float latest = max(0.98 - sqrt(2.0 * (mid.y + margin) / g), 0.04);\n  return 0.04 + (latest - 0.04) * (0.8 * pow(dn, 0.8) + 0.2 * h);\n}\n\nfloat flash(vec2 q) {\n  float f = sin(3.141592653589793 * clamp(progress / 0.12, 0.0, 1.0));\n  vec2 d = q - impact();\n  return 0.6 * f * exp(-dot(d, d) / (0.004 + 0.02 * progress));\n}\n\nvec4 transition(vec2 uv) {\n  float s = cellSize();\n  vec2 a = vec2(uv.x * ratio, uv.y);\n  vec3 eye = vec3(0.5 * ratio, 0.5, -EYE);\n  vec3 ray = vec3(a, 0.0) - eye;\n  vec3 light = normalize(vec3(-0.35, 0.55, -1.0));\n  vec3 halfway = normalize(light - normalize(ray));\n  float g = 12.0 * clamp(gravity, 0.5, 3.0);\n  vec2 imp = impact();\n  float rch = reach();\n  float margin = fallMargin();\n  // the cracks run from the impact to the farthest corner, before the last shards break loose\n  float crackTime = clamp(0.6 * (0.94 - sqrt(2.0 * (1.0 + margin) / g)), 0.05, 0.22);\n\n  vec4 pane = vec4(0.0);\n  float paneDepth = 1e9;\n  vec4 here = locate(a);\n  vec2 hc = here.xy;\n  vec2 ha = corner(hc), hb = corner(hc + vec2(1.0, 0.0)), hcc = corner(hc + 1.0), hd = corner(hc + vec2(0.0, 1.0));\n  bool hup = diagonalUp(hc);\n  vec2 hcenter = here.z < 0.5 ? (hup ? ha + hb + hcc : ha + hb + hd) : (hup ? ha + hcc + hd : hb + hcc + hd);\n  vec3 hh = hash32(hc + vec2(0.31, 0.57) * (here.z + 1.0) + seedOffset());\n  hcenter /= 3.0;\n  if (progress < releaseTime(hcenter, clamp(length(hcenter - imp) / rch, 0.0, 1.0), hh.x, g, margin)) {\n    vec4 col = getFromColor(uv);\n    float crack = clamp((progress - crackTime * length(a - imp) / rch) / 0.03, 0.0, 1.0);\n    // cracked shards settle at slightly different angles (no change while flat: dot(n, light) = -light.z)\n    float tilt = 0.06 * crack * (hh.x - 0.5);\n    vec3 n = rotate(vec3(0.0, 0.0, -1.0), normalize(vec3(hh.yz - 0.5, 0.0) + 1e-4), cos(tilt), sin(tilt));\n    col.rgb *= 1.0 + 1.2 * (dot(n, light) + light.z);\n    col.rgb += crack * 0.35 * pow(max(dot(n, halfway), 0.0), 400.0) * col.a;\n    float line = crack * (1.0 - smoothstep(0.0, CRACK_WIDTH, here.w));\n    col.rgb = mix(col.rgb, vec3(0.95, 0.98, 1.0) * col.a, 0.85 * line);\n    pane = col;\n    paneDepth = 1.0;\n  }\n\n  // the two nearest loose shards: depth along the ray, color, coverage\n  float t1 = 1e9, t2 = 1e9;\n  vec4 c1 = vec4(0.0), c2 = vec4(0.0);\n  float a1 = 0.0, a2 = 0.0;\n  float shadow = 0.0;\n\n  // the shards that broke loose, searched in the cells around and above the pixel since they fall,\n  // looking a bit toward the impact and the middle since they drift away and grow toward the camera\n  vec2 look = a - 0.06 * progress * (a - imp) / rch - (a - eye.xy) * 0.06 * progress;\n  vec2 g0 = floor(look / s) - 1.0;\n  float rows = ceil(1.0 / s);\n  float j0 = max(g0.y, -1.0);\n  // a shard from above had no time to fall down to here\n  float highest = g0.y + min(10.5, 4.0 + (0.5 * g * progress * progress + 0.25 * progress) / s);\n  float raySq = dot(ray, ray);\n  for (int ci = 0; ci < 3; ci++) {\n    vec2 cd = corner(vec2(g0.x + float(ci), j0)), ccc = corner(vec2(g0.x + float(ci) + 1.0, j0));\n    for (int ri = 0; ri < 11; ri++) {\n      vec2 c = vec2(g0.x + float(ci), j0 + float(ri));\n      if (c.y > rows || c.y > highest) break;\n      vec2 ca = cd, cb = ccc;\n      cd = corner(c + vec2(0.0, 1.0));\n      ccc = corner(c + 1.0);\n      bool up = diagonalUp(c);\n      for (int k = 0; k < 2; k++) {\n        vec2 p0 = (k == 1 && !up) ? cb : ca;\n        vec2 p1 = k == 0 ? cb : ccc;\n        vec2 p2 = (k == 0 && up) ? ccc : cd;\n        vec2 mid = (p0 + p1 + p2) / 3.0;\n        vec3 h1 = hash32(c + vec2(0.31, 0.57) * float(k + 1) + seedOffset());\n        vec2 away = mid - imp;\n        float dist = length(away);\n        float dn = clamp(dist / rch, 0.0, 1.0);\n        float e = progress - releaseTime(mid, dn, h1.x, g, margin);\n        if (e <= 0.0) continue;\n        vec2 d0 = p0 - mid, d1 = p1 - mid, d2 = p2 - mid;\n        float size2 = max(dot(d0, d0), max(dot(d1, d1), dot(d2, d2)));\n        // it fell too far or not enough to be met from here, whatever its own speed and the slants of the rays\n        if (abs(mid.y - 0.5 * g * e * e - a.y) > 1.25 * sqrt(size2) + 0.36 * e) continue;\n        float near = 1.0 - dn;\n        vec3 vel = vec3(away / max(dist, 1e-3) * (0.03 + 0.08 * h1.y) * (0.4 + near), -(0.05 + 0.2 * near * h1.z));\n        vec3 pos = vec3(mid, 0.0) + vel * e - vec3(0.0, 0.5 * g * e * e, 0.0);\n        if (pos.y + 1.5 * s < -0.05) continue;\n        // neither the eye nor the light can reach the shard from here\n        vec3 missed = cross(pos - eye, ray);\n        vec3 unlit = cross(pos - vec3(a, 0.0), light);\n        bool seen = dot(missed, missed) < size2 * raySq;\n        bool lit = dot(unlit, unlit) < size2;\n        if (!seen && !lit) continue;\n        vec3 h2 = hash32(c + vec2(0.73, 0.19) * float(k + 1) + seedOffset());\n        vec3 axis = normalize(vec3(h2.x - 0.5, h2.y - 0.5, 0.3 * (h2.z - 0.5)) + 1e-4);\n        float angle = (3.0 + 5.0 * h2.z) * (h2.x < 0.5 ? -1.0 : 1.0) * e;\n        float cs = cos(angle), sn = sin(angle);\n        vec3 n = rotate(vec3(0.0, 0.0, -1.0), axis, cs, sn);\n        float rel = smoothstep(0.0, 0.04, e);\n\n        float den = dot(ray, n);\n        float t = dot(pos - eye, n) / (abs(den) > 1e-4 ? den : 1e-4);\n        if (seen && t > 0.0 && t < t2 && t < paneDepth) {\n          vec2 q = mid + rotate(eye + t * ray - pos, axis, cs, -sn).xy;\n          float border = min(min(q.x, ratio - q.x), min(q.y, 1.0 - q.y));\n          float inside = triangleDist(q, p0, p1, p2);\n          float ed = min(inside, border);\n          if (ed > 0.0) {\n            vec3 nf = den > 0.0 ? -n : n;\n            vec4 col = getFromColor(vec2(q.x / ratio, q.y));\n            col.rgb *= mix(1.0, clamp(dot(nf, light) / -light.z, 0.45, 1.1), rel);\n            float glint = max(dot(nf, halfway), 0.0);\n            col.rgb += rel * 0.3 * pow(glint, 60.0) * col.a;\n            float line = 0.85 * (1.0 - smoothstep(0.0, CRACK_WIDTH, inside)) * (1.0 - rel);\n            float bevel = 0.8 * rel * (1.0 - smoothstep(0.0, BEVEL, ed)) * (0.3 + 0.7 * pow(glint, 6.0));\n            col.rgb = mix(col.rgb, vec3(0.92, 0.97, 0.97) * col.a, max(line, bevel));\n            float cover = mix(1.0, smoothstep(0.0, 2.0 * EDGE, ed), rel);\n            if (t < t1) {\n              t2 = t1; c2 = c1; a2 = a1;\n              t1 = t; c1 = col; a1 = cover;\n            } else {\n              t2 = t; c2 = col; a2 = cover;\n            }\n          }\n        }\n\n        float lden = dot(light, n);\n        float ts = dot(pos - vec3(a, 0.0), n) / (abs(lden) > 1e-4 ? lden : 1e-4);\n        if (lit && ts > 0.0) {\n          vec2 qs = mid + rotate(vec3(a, 0.0) + ts * light - pos, axis, cs, -sn).xy;\n          float eds = min(triangleDist(qs, p0, p1, p2), min(min(qs.x, ratio - qs.x), min(qs.y, 1.0 - qs.y)));\n          if (eds > 0.0) {\n            shadow = max(shadow, rel * smoothstep(0.0, 0.004 + 0.08 * ts, eds) * 0.45 * (1.0 - smoothstep(0.1, 0.9, ts)));\n          }\n        }\n      }\n    }\n  }\n\n  // the incoming image behind, then the pane still in place, then the loose shards in front\n  vec4 back = getToColor(uv);\n  back.rgb *= 1.0 - shadow;\n  pane.rgb *= 1.0 - shadow;\n  if (paneDepth == 1.0) back = pane;\n  vec4 color = c1 * a1 + c2 * min(a2, 1.0 - a1) + back * max(1.0 - a1 - a2, 0.0);\n  color.rgb += flash(a) * color.a;\n  return color;\n}\n"
 },
 {
  "name": "CodeRain",
  "author": "gre",
  "license": "MIT",
  "params": {
   "cellSize": {
    "type": "float",
    "default": 0.045
   },
   "trail": {
    "type": "float",
    "default": 0.5
   },
   "tint": {
    "type": "float",
    "default": 0.5
   },
   "glow": {
    "type": "vec4",
    "default": [
     0.2,
     1,
     0.4,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The outgoing image darkens into a grid of flickering code characters tinted by its colors, then glowing streams of characters fall down the columns at their own speeds, each with a bright head and a fading tail, leaving the incoming image behind\n// Tags: text, digital, rain, reveal\n\n// @range(0.02, 0.1) Height of a character, in frame heights\nuniform float cellSize; // = 0.045\n// @range(0.05, 1) Average length of the streams' fading tails, in frame heights\nuniform float trail; // = 0.5\n// @range(0, 1) How much the characters of the outgoing image take its colors, instead of the glow color\nuniform float tint; // = 0.5\n// @color Color of the falling streams and their glow\nuniform vec4 glow; // = vec4(0.2, 1.0, 0.4, 1.0)\n\nfloat hash12(vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n  p3 += dot(p3, p3.yzx + 33.33);\n  return fract((p3.x + p3.y) * p3.z);\n}\n\nvec4 hash42(vec2 p) {\n  vec4 p4 = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));\n  p4 += dot(p4, p4.wzxy + 33.33);\n  return fract((p4.xxyz + p4.yzzw) * p4.zywx);\n}\n\nvec4 band(vec4 d) {\n  return 1.0 - smoothstep(0.3, 0.6, d);\n}\n\n// coverage of the character of this cell at this time, drawn on a 5x7 dot grid in a 6x8 cell\n// (local: 0..1 in the cell, from its top left), made of strokes picked by hashes\nfloat glyph(vec2 cell, float t, vec2 local) {\n  vec2 b = local * vec2(6.0, 8.0) - 0.5;\n  float x = b.x;\n  float y = b.y;\n  float d = 0.667 * y;\n  // how far outside the spans 0..4, 0..6, 0..3 and 3..6, in dots\n  float x04 = abs(x - 2.0) - 2.0;\n  float y06 = abs(y - 3.0) - 3.0;\n  float y03 = abs(y - 1.5) - 1.5;\n  float y36 = abs(y - 4.5) - 1.5;\n  vec2 seed = cell + t * vec2(37.0, 61.0);\n  // strokes: three bars and a diagonal, the halves of the side verticals,\n  // the halves of the middle vertical, the other diagonal and a short bar\n  vec4 sa = band(abs(vec4(y, y - 3.0, y - 6.0, x - d))) * band(vec4(x04, x04, x04, y06));\n  vec4 sb = band(abs(vec4(x, x, x - 4.0, x - 4.0))) * band(vec4(y03, y36, y03, y36));\n  vec4 sc = band(abs(vec4(x - 2.0, x - 2.0, x + d - 4.0, y - 1.0))) * band(vec4(y03, y36, y06, abs(x - 2.0) - 1.0));\n  float on = dot(step(0.68, hash42(seed)), sa);\n  on += dot(step(0.68, hash42(seed + 41.0)), sb);\n  on += dot(step(0.68, hash42(seed + 83.0)), sc);\n  return min(on, 1.0);\n}\n\nvec4 transition(vec2 uv) {\n  float h = max(cellSize, 0.005);\n  vec2 dims = vec2(0.75 * h, h);\n  vec2 fp = vec2(uv.x * ratio, 1.0 - uv.y);\n  // (shifted by odd fractions of a cell, so that pixel centers don't fall on its lines at usual sizes)\n  vec2 grid = fp / dims + vec2(0.389, 0.278);\n  vec2 cell = floor(grid);\n  vec2 local = grid - cell;\n  float rc = hash12(cell + vec2(97.0, 131.0));\n\n  float r1 = hash12(vec2(cell.x, 11.0));\n  float r2 = hash12(vec2(cell.x, 23.0));\n  float r3 = hash12(vec2(cell.x, 37.0));\n  float T = mix(progress, progress * progress * (3.0 - 2.0 * progress), 0.5);\n  float len = max(trail, 0.01) * (0.5 + r3);\n  float u = clamp((T - 0.03 - 0.5 * r1) / (0.3 + 0.12 * r2), 0.0, 1.0);\n  float head = mix(-0.2, 1.0 + h + len, u * (0.7 + 0.3 * u));\n  float dy = head - (cell.y - 0.278) * h;\n\n  vec4 a = getFromColor(uv);\n  vec4 b = getToColor(uv);\n\n  vec2 cuv = clamp(vec2((cell.x + 0.111) * dims.x / ratio, 1.0 - (cell.y + 0.222) * h), 0.0, 1.0);\n  vec4 ca = getFromColor(cuv);\n  float lum = dot(ca.rgb, vec3(0.299, 0.587, 0.114));\n  vec3 hue = ca.rgb / max(max(ca.r, max(ca.g, ca.b)), 0.05);\n  vec3 ink = mix(glow.rgb * glow.a, hue, tint) * (0.1 + 0.6 * lum);\n  float near = smoothstep(-0.15, 0.0, dy);\n  float dim = max(smoothstep(0.0, 0.3, T), near);\n  float g = max(smoothstep(0.0, 0.2, T - 0.12 * rc), near);\n  float passed = step(0.0, dy);\n  float slow = mod(floor(T * 12.0 + rc * 7.0), 32.0);\n  float fast = 32.0 + mod(floor(T * 40.0 + rc * 13.0), 32.0);\n  float chr = glyph(cell, mix(slow, fast, passed), local);\n  vec3 code = a.rgb * (1.0 - 0.8 * dim) + ink * chr * g;\n\n  float fade = clamp(1.0 - dy / len, 0.0, 1.0);\n  float shade = 1.0 - smoothstep(0.3 * len, len, dy);\n  float hot = 1.0 - smoothstep(h, 3.0 * h, dy);\n  vec3 col = mix(glow.rgb * 1.2, vec3(1.0), 0.8 * hot) * glow.a;\n  vec3 stream = b.rgb * (1.0 - 0.8 * shade) + col * chr * (fade * (2.0 - fade) + hot * fade);\n\n  float yy = (head - fp.y) / (1.5 * h);\n  float halo = 1.6 * u * (1.0 - u) * exp(-yy * yy) * (1.0 - smoothstep(0.25, 0.5, abs(local.x - 0.5)));\n  vec3 rgb = mix(code, stream, passed) + glow.rgb * glow.a * halo;\n  return vec4(clamp(rgb, 0.0, 1.0), mix(a.a, mix(b.a, a.a, shade), passed));\n}\n"
 },
 {
  "name": "HeartWipe",
  "author": "gre",
  "license": "MIT",
  "params": {
   "center": {
    "type": "vec2",
    "default": [
     0.5,
     0.5
    ]
   },
   "smoothness": {
    "type": "float",
    "default": 0.006
   },
   "pulse": {
    "type": "float",
    "default": 0.5
   },
   "glowColor": {
    "type": "vec3",
    "default": [
     1,
     0.85,
     0.9
    ]
   },
   "glow": {
    "type": "float",
    "default": 0.3
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: A heart grows from the center with a little heartbeat to reveal the incoming image\n// Tags: shape, wipe, heart\n\n// @param Center of the heart\nuniform vec2 center; // = vec2(0.5, 0.5)\n// @range(0, 0.1) Softness of the heart's edge\nuniform float smoothness; // = 0.006\n// @range(0, 1) Strength of the heartbeat throb as the heart grows\nuniform float pulse; // = 0.5\n// @color Color of the soft light glowing along the heart's edge\nuniform vec3 glowColor; // = vec3(1.0, 0.85, 0.9)\n// @range(0, 1) Strength of the glow (0 for a clean edge)\nuniform float glow; // = 0.3\n\n// The heart shape: tip at (0, 0), notch at (0, 1), lobes are circles of radius sqrt(2)/4\n// centered at (+-0.25, 0.75), tangent to the lines y = |x|. HEART_O is its center.\n#define HEART_O vec2(0.0, 0.55)\n#define LOBE vec2(0.25, 0.75)\n#define LOBE_R 0.35355339\n\nfloat dot2(vec2 v) { return dot(v, v); }\n\nfloat sdHeart(vec2 p) {\n  p.x = abs(p.x);\n  if (p.x + p.y > 1.0) return sqrt(dot2(p - LOBE)) - LOBE_R;\n  return sqrt(min(dot2(p - vec2(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);\n}\n\n// Scale of the smallest heart (centered on HEART_O) that contains p: the heart is the union of a\n// lobe disk and the triangle |x| <= y, |x| + y <= 1, both convex around HEART_O, so the boundary\n// along a ray is the farthest of their exits.\nfloat heartScale(vec2 p) {\n  float l = length(p);\n  if (l < 1e-6) return 0.0;\n  vec2 d = vec2(abs(p.x), p.y) / l;\n  vec2 m = HEART_O - LOBE;\n  float b = dot(m, d);\n  float tDisk = -b + sqrt(b * b - dot2(m) + LOBE_R * LOBE_R);\n  float tSide = d.x > d.y ? HEART_O.y / (d.x - d.y) : 1e6;\n  float tTop = d.x + d.y > 0.0 ? (1.0 - HEART_O.y) / (d.x + d.y) : 1e6;\n  return l / max(tDisk, min(tSide, tTop));\n}\n\nvec4 transition (vec2 uv) {\n  vec4 a = getFromColor(uv);\n  vec4 b = getToColor(uv);\n  vec2 asp = vec2(ratio, 1.0);\n  vec2 c = center * asp;\n  // Scale at which the heart covers the whole frame: the corners, plus the point of the top edge\n  // in line with the notch (the only concave part of the heart)\n  float cx = clamp(center.x, 0.0, 1.0) * ratio;\n  float full = max(\n    max(max(heartScale(vec2(0.0, 0.0) - c), heartScale(vec2(ratio, 0.0) - c)),\n        max(heartScale(vec2(0.0, 1.0) - c), heartScale(vec2(ratio, 1.0) - c))),\n    heartScale(vec2(cx, 1.0) - c));\n  float sm = max(smoothness, 0.001);\n  // Margin so the soft edge is past the frame at progress = 1\n  full += 4.0 * sm;\n\n  float p = progress;\n  float e = p * p * (2.0 - p);\n  float env = max(sin(3.14159265 * p), 0.0);\n  float beat = sin(6.28318531 * 2.0 * p) * env * env;\n  float s = full * clamp(e + 0.09 * pulse * beat, 0.0, 1.0);\n  if (s <= 0.0) return a;\n\n  vec2 q = uv * asp - c;\n  float d = s * sdHeart(q / s + HEART_O);\n  float m = smoothstep(0.0, sm, -d);\n  vec4 col = mix(a, b, m);\n  // Soft light just outside the edge, faded in and out with the transition (adds no alpha)\n  float light = exp(-max(d, 0.0) / (0.008 + sm)) * (1.0 - m) * glow * min(1.0, 4.0 * env);\n  return col + vec4(glowColor * light, 0.0);\n}\n"
 },
 {
  "name": "StarWipe",
  "author": "Ben Lucas",
  "license": "MIT",
  "params": {
   "border_thickness": {
    "type": "float",
    "default": 0.01
   },
   "star_rotation": {
    "type": "float",
    "default": 0.75
   },
   "border_color": {
    "type": "vec4",
    "default": [
     1,
     1,
     1,
     1
    ]
   },
   "star_center": {
    "type": "vec2",
    "default": [
     0.5,
     0.5
    ]
   }
  },
  "glsl": "// Author: Ben Lucas\n// License: MIT\n// Description: A growing star reveals the incoming image\n// Tags: wipe, shape, star\n#define PI 3.141592653589793\n#define STAR_ANGLE 1.2566370614359172\n\n// @param Thickness of the star's border\nuniform float border_thickness;// = 0.01\nuniform float star_rotation;// = 0.75\n// @color Color of the star's border\nuniform vec4 border_color; // = vec4(1.0)\n// @param Center of the star\nuniform vec2 star_center;// = vec2(0.5)\n\nvec2 rotate(vec2 v, float theta) {\n    float cosTheta = cos(theta);\n    float sinTheta = sin(theta);\n\n    return vec2(\n        cosTheta * v.x - sinTheta * v.y,\n        sinTheta * v.x + cosTheta * v.y\n    );\n}\n\nbool inStar(vec2 uv, vec2 center, float radius){\n  vec2 uv_centered = uv - center;\n  uv_centered = rotate(uv_centered, star_rotation * STAR_ANGLE);\n  float theta = atan(uv_centered.y, uv_centered.x) + PI;\n\n  vec2 uv_rotated = rotate(uv_centered, -STAR_ANGLE * (floor(theta / STAR_ANGLE) + 0.5));\n\n  float slope = 0.3;\n  if(uv_rotated.y > 0.0){\n      return (radius + uv_rotated.x * slope > uv_rotated.y);\n  } else {\n     return (-radius - uv_rotated.x * slope < uv_rotated.y);\n  }\n}\n\nvec4 transition (vec2 uv) {\n  float progressScaled = (2.0 * border_thickness + 1.0) * progress - border_thickness;\n  if(inStar(uv, star_center, progressScaled)){\n    return getToColor(uv);\n  } else if(inStar(uv, star_center, progressScaled+border_thickness)){\n    return border_color;\n  } else {\n    return getFromColor(uv);\n  }\n}\n"
 },
 {
  "name": "Pinwheel",
  "author": "Mr Speaker",
  "license": "MIT",
  "params": {
   "speed": {
    "type": "float",
    "default": 2
   }
  },
  "glsl": "// Author: Mr Speaker\n// License: MIT\n// Description: A spinning pinwheel reveals the incoming image\n// Tags: pinwheel, radial, rotate\n\n// @param Rotation speed\nuniform float speed; // = 2.0\n\nvec4 transition(vec2 uv) {\n  \n  vec2 p = uv.xy / vec2(1.0).xy;\n  \n  float circPos = atan(p.y - 0.5, p.x - 0.5) + progress * speed;\n  float modPos = mod(circPos, 3.1415 / 4.);\n  // starts just below 0 so the sector edges are not drawn on the first frame\n  float signed = sign(progress * (3.1415 / 4. + 0.01) - 0.01 - modPos);\n  \n  return mix(getToColor(p), getFromColor(p), step(signed, 0.5));\n  \n}\n"
 },
 {
  "name": "PolkaDotsCurtain",
  "author": "bobylito",
  "license": "MIT",
  "params": {
   "dots": {
    "type": "float",
    "default": 20
   },
   "center": {
    "type": "vec2",
    "default": [
     0,
     0
    ]
   }
  },
  "glsl": "// Author: bobylito\n// License: MIT\n// Description: The incoming image appears through growing polka dots\n// Tags: dots, pattern\nconst float SQRT_2 = 1.414213562373;\n// @param Number of dots across the image\nuniform float dots; // = 20.0\nuniform vec2 center; // = vec2(0, 0)\n\nvec4 transition(vec2 uv) {\n  bool nextImage = distance(fract(uv * dots), vec2(0.5, 0.5)) < ( progress / distance(uv, center));\n  return nextImage ? getToColor(uv) : getFromColor(uv);\n}\n"
 },
 {
  "name": "Hexagonalize",
  "author": "Fernando Kuteken",
  "license": "MIT",
  "params": {
   "steps": {
    "type": "int",
    "default": 50
   },
   "horizontalHexagons": {
    "type": "float",
    "default": 20
   }
  },
  "glsl": "// Author: Fernando Kuteken\n// License: MIT\n// Description: Both images turn into hexagons, crossfade, then sharpen again\n// Tags: pixelate, hexagon, blend\n// Hexagonal math from: http://www.redblobgames.com/grids/hexagons/\n\nuniform int steps; // = 50\n// @param Number of hexagons across\nuniform float horizontalHexagons; // = 20\n\nstruct Hexagon {\n  float q;\n  float r;\n  float s;\n};\n\nHexagon createHexagon(float q, float r){\n  Hexagon hex;\n  hex.q = q;\n  hex.r = r;\n  hex.s = -q - r;\n  return hex;\n}\n\nHexagon roundHexagon(Hexagon hex){\n  \n  float q = floor(hex.q + 0.5);\n  float r = floor(hex.r + 0.5);\n  float s = floor(hex.s + 0.5);\n\n  float deltaQ = abs(q - hex.q);\n  float deltaR = abs(r - hex.r);\n  float deltaS = abs(s - hex.s);\n\n  if (deltaQ > deltaR && deltaQ > deltaS)\n    q = -r - s;\n  else if (deltaR > deltaS)\n    r = -q - s;\n  else\n    s = -q - r;\n\n  return createHexagon(q, r);\n}\n\nHexagon hexagonFromPoint(vec2 point, float size) {\n  \n  point.y /= ratio;\n  point = (point - 0.5) / size;\n  \n  float q = (sqrt(3.0) / 3.0) * point.x + (-1.0 / 3.0) * point.y;\n  float r = 0.0 * point.x + 2.0 / 3.0 * point.y;\n\n  Hexagon hex = createHexagon(q, r);\n  return roundHexagon(hex);\n  \n}\n\nvec2 pointFromHexagon(Hexagon hex, float size) {\n  \n  float x = (sqrt(3.0) * hex.q + (sqrt(3.0) / 2.0) * hex.r) * size + 0.5;\n  float y = (0.0 * hex.q + (3.0 / 2.0) * hex.r) * size + 0.5;\n  \n  return vec2(x, y * ratio);\n}\n\nvec4 transition (vec2 uv) {\n  \n  float dist = 2.0 * min(progress, 1.0 - progress);\n  dist = steps > 0 ? ceil(dist * float(steps)) / float(steps) : dist;\n  \n  float size = (sqrt(3.0) / 3.0) * dist / horizontalHexagons;\n  \n  vec2 point = dist > 0.0 ? pointFromHexagon(hexagonFromPoint(uv, size), size) : uv;\n\n  return mix(getFromColor(point), getToColor(point), progress);\n  \n}\n"
 },
 {
  "name": "LedWall",
  "author": "gre",
  "license": "MIT",
  "params": {
   "cells": {
    "type": "float",
    "default": 24
   },
   "glow": {
    "type": "float",
    "default": 0.6
   },
   "flash": {
    "type": "float",
    "default": 0.7
   },
   "zoom": {
    "type": "float",
    "default": 0.15
   },
   "triads": {
    "type": "bool",
    "default": false
   },
   "direction": {
    "type": "vec2",
    "default": [
     1,
     0
    ]
   },
   "panel": {
    "type": "vec4",
    "default": [
     0.02,
     0.02,
     0.025,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The picture zooms into a giant LED screen of round glowing diodes on a dark panel; a refresh wave sweeps across it, each diode flicking with a bright pop as it switches to the incoming image, then the diodes melt back into the plain picture\n// Tags: dots, glow, grid, wave\n\n// @range(6, 80) Number of diodes across the shorter side\nuniform float cells; // = 24.0\n// @range(0, 1) Strength of the glow bleeding from the diodes into the dark panel\nuniform float glow; // = 0.6\n// @range(0, 1) Brightness of the flash of each diode as it switches\nuniform float flash; // = 0.7\n// @range(0, 0.5) How much the picture zooms in while it is a screen\nuniform float zoom; // = 0.15\n// @param Each diode is made of red, green and blue sub-diodes\nuniform bool triads; // = false\n// @param Direction in which the refresh wave sweeps across the screen\nuniform vec2 direction; // = vec2(1.0, 0.0)\n// @color Color of the panel between the diodes\nuniform vec4 panel; // = vec4(0.02, 0.02, 0.025, 1.0)\n\nconst float RADIUS = 0.36;\nconst float EDGE = 0.05;\n\nfloat hash12(vec2 p) {\n  vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n  p3 += dot(p3, p3.yzx + 33.33);\n  return fract((p3.x + p3.y) * p3.z);\n}\n\nvec2 mirrored(vec2 v) {\n  vec2 m = mod(v, 2.0);\n  return mix(m, 2.0 - m, step(1.0, m));\n}\n\nfloat disc(float d, float r) {\n  return 1.0 - smoothstep(r - EDGE, r + EDGE, d);\n}\n\nvec4 transition(vec2 uv) {\n  float led = smoothstep(0.0, 0.3, progress) * (1.0 - smoothstep(0.7, 1.0, progress));\n  float z = 1.0 + max(zoom, 0.0) * smoothstep(0.0, 0.45, progress) * (1.0 - smoothstep(0.55, 1.0, progress));\n  vec2 p = 0.5 + (uv - 0.5) / z;\n\n  vec2 aspect = vec2(ratio, 1.0);\n  vec2 toCells = aspect * max(cells, 1.0) / min(ratio, 1.0);\n  vec2 q = (p - 0.5) * toCells;\n  vec2 id = floor(q + 0.5);\n  vec2 local = q - id;\n  vec2 side = vec2(local.x < 0.0 ? -1.0 : 1.0, local.y < 0.0 ? -1.0 : 1.0);\n\n  vec2 dir = length(direction) > 1e-4 ? normalize(direction) : vec2(1.0, 0.0);\n  float extent = abs(dir.x) * ratio + abs(dir.y);\n\n  vec4 own = vec4(0.0);\n  float ownSwitch = 0.0;\n  vec4 halo = vec4(0.0);\n  float haloWeight = 0.0;\n  // this diode and the three nearest ones, whose glow reaches this point\n  for (int i = 0; i < 4; i++) {\n    if (i > 0 && glow * led <= 0.0) break;\n    vec2 o = vec2(mod(float(i), 2.0), floor(float(i) / 2.0)) * side;\n    vec2 c = id + o;\n    vec2 cuv = c / toCells + 0.5;\n    // where the diode is seen in the frame, so that the wave crosses the visible screen\n    float s = clamp(dot((cuv - 0.5) * z * aspect, dir) / extent + 0.5, 0.0, 1.0);\n    float when = 0.2 + 0.52 * s + 0.05 * (hash12(c + 71.0) - 0.5);\n    float sw = smoothstep(when - 0.012, when + 0.012, progress);\n    float x = (progress - when) / 0.018;\n    float pop = exp(-x * x) - 0.5 * exp(-(x + 1.6) * (x + 1.6));\n    vec2 suv = mirrored(cuv);\n    vec4 col = mix(getFromColor(suv), getToColor(suv), sw);\n    col.rgb = col.rgb * (1.0 + 1.4 * flash * pop) + 0.2 * flash * max(pop, 0.0);\n    if (i == 0) {\n      own = col;\n      ownSwitch = sw;\n    }\n    float d = length(local - o);\n    float w = 0.9 * glow * exp(-6.0 * max(d - RADIUS, 0.0)) * (1.0 + 0.8 * flash * max(pop, 0.0));\n    // the neighbors fade out where the next ones in the other direction take over, so the glow has no seam\n    if (o.x != 0.0) w *= smoothstep(0.0, 0.2, abs(local.x));\n    if (o.y != 0.0) w *= smoothstep(0.0, 0.2, abs(local.y));\n    halo += w * col;\n    haloWeight += w;\n  }\n\n  vec4 plain = mix(getFromColor(p), getToColor(p), ownSwitch);\n  float d = length(local);\n  // the diodes cover their whole cell with the plain picture when led = 0: the dark panel\n  // shows up first between them, then they light up with the color of their center\n  float r = mix(0.8, RADIUS, smoothstep(0.0, 0.6, led));\n  vec4 gap = vec4(panel.rgb, panel.a * own.a);\n  if (haloWeight > 0.0) {\n    gap = mix(gap, halo / haloWeight, clamp(haloWeight * led, 0.0, 1.0));\n  }\n  vec4 body = own;\n  if (triads) {\n    vec3 sub = vec3(\n      disc(length(local - vec2(0.0, 0.15)), 0.2),\n      disc(length(local - vec2(-0.13, -0.075)), 0.2),\n      disc(length(local - vec2(0.13, -0.075)), 0.2));\n    float m = max(sub.r, max(sub.g, sub.b));\n    body = vec4(gap.rgb * (1.0 - m) + own.rgb * 1.5 * sub, mix(gap.a, own.a, m));\n    r = max(r, 0.45);\n  } else {\n    float k = clamp(d / RADIUS, 0.0, 1.0);\n    body.rgb *= 0.8 + 0.45 * (1.0 - k * k);\n  }\n  float lit = smoothstep(0.0, 0.8, led);\n  body = mix(plain, body, lit * mix(1.0, lit, smoothstep(0.0, 0.7, d)));\n  vec4 color = mix(gap, body, disc(d, r));\n  return clamp(color, 0.0, 1.0);\n}\n"
 },
 {
  "name": "Halftone",
  "author": "gre",
  "license": "MIT",
  "params": {
   "dots": {
    "type": "float",
    "default": 28
   },
   "angle": {
    "type": "float",
    "default": 45
   },
   "paper": {
    "type": "vec4",
    "default": [
     1,
     1,
     1,
     1
    ]
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The image breaks into printed halftone dots whose size follows its shades, the dots reshape into the incoming image, then merge back into it\n// Tags: dots, pattern, retro\n\n// @range(4, 80) Number of dots across the shorter side\nuniform float dots; // = 28.0\n// @range(0, 90) Angle of the dot grid, in degrees\nuniform float angle; // = 45.0\n// @color Color of the paper between the dots\nuniform vec4 paper; // = vec4(1.0, 1.0, 1.0, 1.0)\n\n// Dot radius, in cells, of a halftone printing this color (darker is bigger)\nfloat dotRadius(vec4 c) {\n  float shade = 1.0 - dot(c.rgb, vec3(0.299, 0.587, 0.114));\n  return mix(0.1, 0.74, sqrt(clamp(shade, 0.0, 1.0))) * c.a;\n}\n\nvec4 transition(vec2 uv) {\n  float h = smoothstep(0.0, 0.3, progress) * (1.0 - smoothstep(0.7, 1.0, progress));\n  float t = (progress - 0.3) / 0.4;\n  float a = radians(angle);\n  mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));\n  vec2 scale = vec2(ratio, 1.0) * dots / min(ratio, 1.0);\n  vec2 g = rot * ((uv - 0.5) * scale);\n  vec2 base = floor(g - 0.5) + 0.5;\n  vec4 pixel = progress < 0.5 ? getFromColor(uv) : getToColor(uv);\n  // the dots of the 4 nearest cells may overlap this point: keep the one it is deepest in\n  float best = 1e3;\n  vec4 ink = pixel;\n  for (int i = 0; i < 4; i++) {\n    vec2 center = base + vec2(mod(float(i), 2.0), floor(float(i) / 2.0));\n    vec2 cuv = (center * rot) / scale + 0.5;\n    vec4 cf = getFromColor(cuv);\n    vec4 ct = getToColor(cuv);\n    float m = smoothstep(0.0, 1.0, clamp(2.5 * t - 1.5 * cuv.x, 0.0, 1.0));\n    // at h = 0, the dots cover their whole cell with the image itself\n    float r = mix(0.78, mix(dotRadius(cf), dotRadius(ct), m), h);\n    float sd = length(g - center) - r;\n    if (sd < best) {\n      best = sd;\n      ink = mix(pixel, mix(cf, ct, m), h);\n    }\n  }\n  return mix(paper, ink, 1.0 - smoothstep(-0.06, 0.06, best));\n}\n"
 },
 {
  "name": "PowerKaleido",
  "author": "Boundless",
  "license": "MIT",
  "params": {
   "scale": {
    "type": "float",
    "default": 2
   },
   "z": {
    "type": "float",
    "default": 1.5
   },
   "speed": {
    "type": "float",
    "default": 5
   }
  },
  "glsl": "// Name: Power Kaleido\n// Author: Boundless\n// License: MIT\n// Description: The image folds into an animated kaleidoscope before revealing the incoming one\n// Tags: kaleidoscope, distort\n#define PI 3.14159265358979\nconst float rad = 120.; // change this value to get different mirror effects\nconst float deg = rad / 180. * PI;\nuniform float scale; // = 2.0\nuniform float z; // = 1.5\nuniform float speed; // = 5.\nvec2 refl(vec2 p,vec2 o,vec2 n)\n{\n\treturn 2.0*o+2.0*n*dot(p-o,n)-p;\n}\n\nvec2 rot(vec2 p, vec2 o, float a)\n{\n    float s = sin(a);\n    float c = cos(a);\n\treturn o + mat2(c, -s, s, c) * (p - o);\n}\n\nvec4 mainImage(vec2 uv)\n{\n  float dist = scale / 10.;\n  vec2 uv0 = uv;\n\tuv -= 0.5;\n  uv.x *= ratio;\n  uv *= z;\n  uv = rot(uv, vec2(0.0), progress*speed);\n\tfloat theta = progress*6.+PI/.5;\n\tfor(int iter = 0; iter < 10; iter++) {\n    for(float i = 0.; i < 2. * PI; i+=deg) {\n\t    float ts = sign(asin(cos(i))) == 1.0 ? 1.0 : 0.0;\n      if(((ts == 1.0) && (uv.y-dist*cos(i) > tan(i)*(uv.x+dist*+sin(i)))) || ((ts == 0.0) && (uv.y-dist*cos(i) < tan(i)*(uv.x+dist*+sin(i))))) {\n        uv = refl(vec2(uv.x+sin(i)*dist*2.,uv.y-cos(i)*dist*2.), vec2(0.,0.), vec2(cos(i),sin(i)));\n      }\n    }\n  }\n  uv += 0.5;\n  uv = rot(uv, vec2(0.5), progress*-speed);\n  uv -= 0.5;\n  uv.x /= ratio;\n  uv += 0.5;\n  uv = 2.*abs(uv/2.-floor(uv/2.+0.5));\n  vec2 uvMix = mix(uv,uv0,cos(progress*PI*2.)/2.+0.5);\n  vec4 color = mix(getFromColor(uvMix),getToColor(uvMix),cos((progress-1.)*PI)/2.+0.5);\n\treturn color;\n    \n}\nvec4 transition (vec2 uv) {\n  vec4 color = mainImage(uv);\n  return color;\n}\n"
 },
 {
  "name": "Tunnel",
  "author": "gre",
  "license": "MIT",
  "params": {
   "speed": {
    "type": "float",
    "default": 6
   },
   "twist": {
    "type": "float",
    "default": 0.5
   }
  },
  "glsl": "// Author: gre\n// License: MIT\n// Description: The camera flies down a tunnel lined with the outgoing image toward the incoming one, which opens at its far end and grows to fill the frame\n// Tags: zoom, 3d, warp, radial\n\n// @range(0.5, 10) How far and fast the camera flies down the tunnel\nuniform float speed; // = 6.0\n// @range(-2, 2) How much the walls spiral as they rush by\nuniform float twist; // = 0.5\n\nvec2 rotate(vec2 v, float a) {\n  float c = cos(a);\n  float s = sin(a);\n  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);\n}\n\nvec4 transition(vec2 uv) {\n  vec2 aspect = vec2(ratio, 1.0);\n  vec2 c = (uv - 0.5) * aspect;\n  float r = length(c);\n  // A tube as wide as the frame's corners runs from the camera to an end wall\n  // at depth `far`; the outgoing image is projected onto it from the starting\n  // point of view, so it looks flat at first. The camera flies to one unit\n  // before the end wall, where the incoming image hangs.\n  float R = length(0.5 * aspect);\n  float far = 1.0 + speed;\n  // the distance to the end wall shrinks geometrically, so the end grows evenly\n  float e = mix(progress, progress * progress * (3.0 - 2.0 * progress), 0.7);\n  float d = pow(far, 1.0 - e);\n  float t = far - d; // distance flown\n  float k = r * d < R ? d / far : R / (R + t * r); // image scale at that point\n  float a = twist * min(t * r / R, t / d); // spiral, continuous at the end wall\n  vec4 walls = getFromColor(0.5 + rotate(c * k, a) / aspect);\n  walls.rgb *= 0.4 + 0.6 * sqrt(k); // darker where the walls are close\n  float open = smoothstep(0.0, 0.6, progress);\n  vec2 q = 0.5 + (uv - 0.5) * d / max(open, 1e-4);\n  vec2 inside = step(0.0, q) * step(q, vec2(1.0));\n  return mix(walls, getToColor(q), inside.x * inside.y * step(r * d, R));\n}\n"
 }
]
