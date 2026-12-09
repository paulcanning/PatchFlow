import { createNode, type Graph, type GraphNode } from './engine/graph'

// Built-in example scenes, built in code from the current node definitions (so they can't drift out of date; the
// self-test builds every one). Positions don't matter: they're laid out with Arrange after building.

type Add = (type: string, values?: Record<string, any>) => any
type Wire = (a: GraphNode, out: string, b: GraphNode, inp: string) => void
export interface Example {
  title: string
  blurb: string
  build: (add: Add, wire: Wire) => void
}

export const EXAMPLES: Example[] = [
  {
    title: 'Main stage',
    blurb: 'A whole show: four looks (a fractal dive, a neon tunnel, a psychedelic mandala, ferrofluid in a laser room) changing on an 8-bar plan with burn transitions, lightning on every snare and a punch on every kick.',
    build(add, wire) {
      const au = add('audio/Audio In'), clk = add('control/BPM Clock', { follow: 'follow sync input' })
      // the set list: a look per bar, painted on the Sequencer (0 = a, 0.33 = b, 0.67 = c, 1 = d); repaint to change it
      const seq = pattern(add('control/Sequencer', { steps: 8, rate: 0.25 }), [0, 0, 0.34, 0.34, 0.67, 0.67, 1, 1])
      const sw = add('mix/Switcher', { time: 0.8, style: 'burn' })
      const bass = add('signal/Map', { gain: 0.35, release: 0.3 }) // the bass, smoothed: drives the flying and flowing
      // a: flying through an endless Menger sponge
      const dive = add('sources/Dive', { world: 'menger', speed: 0.5, turn: 0.03, glow: 0.5, hue: 0.58, spread: 0.4 })
      // b: a neon hexagon tunnel of winding Truchet paths
      const tun = add('sources/Tunnel', { style: 'truchet', shape: 'hexagon', segments: 18, speed: 0.6, twist: 0.6, hue: 0.85, spread: 0.06 })
      // c: a psychedelic mandala
      // big grid cells leave room for many nested bands
      const grid = add('sources/Shape', { shape: 'grid' }), kal = add('effects/Kaleidoscope', { segments: 8, spin: 0.03 })
      const con = add('effects/Contours', { density: 12, lines: 0.15, sat: 0.85, flow: 0.3 })
      // d: ferrofluid spiking with the music, in a laser room
      const ferro = add('sources/Ferrofluid', { react: 1.4, spikes: 0.2 }), lasers = add('sources/Laser room', { origin: 'bottom', beams: 8, haze: 0.5, spread: 0.3 })
      const room = add('mix/Blend', { mode: 'screen' })
      // on top of every look: lightning on each snare, a zoom punch on each kick, and a glow with a high threshold
      // (only the bright bits bloom, so the full-frame looks keep their colour)
      const snare = add('audio/Band', { low: 2000, high: 5000 }), bolt = add('sources/Lightning', { rate: 0, bolts: 4, hue: 0.62 })
      const strike = add('mix/Blend', { mode: 'add' }), kick = add('signal/Map', { gain: 0.5, release: 0.15 })
      const punch = add('effects/Zoom blur', { amount: 0 }), g = add('effects/Glow', { intensity: 1.1, threshold: 0.7 }), o = add('output/Output')
      wire(au, 'beat', clk, 'sync'), wire(clk, 'beats', seq, 'beats'), wire(seq, 'out', sw, 'select')
      wire(au, 'bass', bass, 'in'), wire(bass, 'out', dive, 'speed'), wire(bass, 'out', tun, 'speed'), wire(bass, 'out', con, 'flow')
      wire(grid, 'out', kal, 'src'), wire(kal, 'out', con, 'src')
      wire(au, 'spectrum', ferro, 'spectrum'), wire(lasers, 'out', room, 'a'), wire(ferro, 'out', room, 'b')
      wire(dive, 'out', sw, 'a'), wire(tun, 'out', sw, 'b'), wire(con, 'out', sw, 'c'), wire(room, 'out', sw, 'd')
      wire(au, 'spectrum', snare, 'spectrum'), wire(snare, 'hit', bolt, 'trigger')
      wire(sw, 'out', strike, 'a'), wire(bolt, 'out', strike, 'b')
      wire(au, 'beat', kick, 'in'), wire(kick, 'out', punch, 'amount')
      wire(strike, 'out', punch, 'src'), wire(punch, 'out', g, 'src'), wire(g, 'out', o, 'in')
    }
  },
  {
    title: 'Kick pulse',
    blurb: 'The bass makes a glowing shape breathe, leaving trails.',
    build(add, wire) {
      const au = add('audio/Audio In'), m = add('signal/Map', { gain: 0.8, release: 0.3 }), s = add('sources/Shape', { shape: 'polygon' })
      const g = add('effects/Glow'), t = add('effects/Trails'), o = add('output/Output')
      wire(au, 'bass', m, 'in'), wire(m, 'out', s, 'size'), wire(s, 'out', g, 'src'), wire(g, 'out', t, 'src'), wire(t, 'out', o, 'in')
    }
  },
  {
    title: 'Neon oscilloscope',
    blurb: 'Left vs right drawn as a glowing trace that smears into itself. Best with stereo music.',
    build(add, wire) {
      const au = add('audio/Audio In'), sc = add('sources/Oscilloscope XY', { mode: 'mid / side', thickness: 5, hue: 0.5, size: 1 })
      const fb = add('effects/Feedback', { decay: 0.86, zoom: 1.01, rotate: 0.006, hueShift: 0.015 }), g = add('effects/Glow', { intensity: 1.5, threshold: 0.2 }), o = add('output/Output')
      wire(au, 'spectrum', sc, 'spectrum'), wire(sc, 'out', fb, 'src'), wire(fb, 'out', g, 'src'), wire(g, 'out', o, 'in')
    }
  },
  {
    title: '3D spectrum ring',
    blurb: '32 boxes in a ring, each growing with its own frequency band: bass to treble around the circle.',
    build(add, wire) {
      const au = add('audio/Audio In')
      const ob = add('3d/3D Object', { shape: 'box', copies: 32, layout: 'ring', spacing: 0.6, size: 0.3, bands: 2.5, spinX: 0.25, spinY: 0, displace: 0, distance: 6, hue: 0.55 })
      const g = add('effects/Glow', { intensity: 1.2 }), o = add('output/Output')
      wire(au, 'spectrum', ob, 'spectrum'), wire(ob, 'out', g, 'src'), wire(g, 'out', o, 'in')
    }
  },
  {
    title: 'Feedback tunnel',
    blurb: 'A ring fed back into itself: an endless MilkDrop-style tunnel that surges on the kick.',
    build(add, wire) {
      const au = add('audio/Audio In'), m = add('signal/Map', { gain: 0.25, release: 0.2 })
      const s = add('sources/Shape', { shape: 'ring', size: 0.25, stroke: 0.015, hue: 0.8 })
      const fb = add('effects/Feedback', { decay: 0.94, zoom: 1.03, rotate: 0.03, hueShift: 0.02, mode: 'add' })
      const g = add('effects/Glow'), o = add('output/Output')
      wire(au, 'bass', m, 'in'), wire(m, 'out', fb, 'zoom'), wire(s, 'out', fb, 'src'), wire(fb, 'out', g, 'src'), wire(g, 'out', o, 'in')
    }
  },
  {
    title: 'Beat-switched looks',
    blurb: 'Four looks; a BPM clock follows the beat and steps through them every 4 beats, with snare flashes.',
    build(add, wire) {
      const au = add('audio/Audio In'), clock = add('control/BPM Clock', { follow: 'follow sync input' })
      const step = add('control/Trigger', { every: 4, mode: 'step', steps: 4 }), sw = add('mix/Switcher', { time: 0.3 })
      const plasma = add('sources/Noise field', { mode: 'plasma', hue: 0.7 })
      const grad = add('sources/Gradient', { mode: 'angular', speed: 0.2, repeat: 3 })
      const grid = add('sources/Shape', { shape: 'grid', size: 0.15, stroke: 0.01, hue: 0.3 }), kal = add('effects/Kaleidoscope', { segments: 8, spin: 0.05 })
      const parts = add('3d/Particles', { count: 15000, size: 5 })
      const band = add('audio/Band', { low: 2000, high: 5000 }), strobe = add('effects/Strobe', { mode: 'invert', amount: 0.7 }), o = add('output/Output')
      wire(au, 'beat', clock, 'sync'), wire(clock, 'beat', step, 'trigger'), wire(step, 'out', sw, 'select')
      wire(plasma, 'out', sw, 'a'), wire(grad, 'out', sw, 'b'), wire(grid, 'out', kal, 'src'), wire(kal, 'out', sw, 'c'), wire(parts, 'out', sw, 'd')
      wire(au, 'beat', parts, 'burst'), wire(au, 'spectrum', band, 'spectrum'), wire(band, 'hit', strobe, 'trigger')
      wire(sw, 'out', strobe, 'src'), wire(strobe, 'out', o, 'in')
    }
  },
  {
    title: 'Particle bursts',
    blurb: 'Twenty thousand particles that explode outwards on every kick.',
    build(add, wire) {
      const au = add('audio/Audio In'), p = add('3d/Particles', { count: 20000, size: 6, spread: 1.2, spin: 0.2 })
      const t = add('effects/Trails', { decay: 0.85 }), g = add('effects/Glow'), o = add('output/Output')
      wire(au, 'beat', p, 'burst'), wire(p, 'out', t, 'src'), wire(t, 'out', g, 'src'), wire(g, 'out', o, 'in')
    }
  },
  {
    title: 'Retro TV text',
    blurb: 'Your words on a curved, rolling VHS-era screen that pumps with the music. Edit the text on the Text node.',
    build(add, wire) {
      const au = add('audio/Audio In'), m = add('signal/Map', { gain: 0.3, release: 0.25 })
      const tx = add('sources/Text', { text: 'PATCH\\nFLOW', font: 'Impact', sat: 0, size: 0.9 })
      const vhs = add('effects/VHS', { amount: 0.6 }), crt = add('effects/CRT', { curve: 0.35 }), o = add('output/Output', { 'bg bright': 0.08, 'bg sat': 0.6, 'bg hue': 0.62 })
      wire(au, 'level', m, 'in'), wire(m, 'out', tx, 'size'), wire(tx, 'out', vhs, 'src'), wire(vhs, 'out', crt, 'src'), wire(crt, 'out', o, 'in')
    }
  },
  // ---- Sequencer: a painted pattern of values, stepped by a BPM Clock (following the kick) or by hits
  {
    title: 'Step pattern',
    blurb: 'A star that hits hard on some 8th notes and soft on others, turning a step at a time: a drum-machine pattern you can repaint on the Sequencer.',
    build(add, wire) {
      const au = add('audio/Audio In'), clk = add('control/BPM Clock', { follow: 'follow sync input' })
      const seq = pattern(add('control/Sequencer', { steps: 8, rate: 2 }), [1, 0, 0.35, 0, 0.7, 0, 0.35, 0.15])
      const m = add('signal/Map', { gain: 0.35, release: 0.12 }), s = add('sources/Shape', { shape: 'star', size: 0.15, hue: 0.9 })
      const g = add('effects/Glow', { intensity: 1.4 }), t = add('effects/Trails'), o = add('output/Output')
      wire(au, 'beat', clk, 'sync'), wire(clk, 'beats', seq, 'beats'), wire(seq, 'out', m, 'in'), wire(m, 'out', s, 'size'), wire(seq, 'step', s, 'rotation')
      wire(s, 'out', g, 'src'), wire(g, 'out', t, 'src'), wire(t, 'out', o, 'in')
    }
  },
  {
    title: 'Sequenced looks',
    blurb: 'Four looks played in a painted order, a bar each: an 8-bar set list. Repaint the Sequencer bars to change the order.',
    build(add, wire) {
      const au = add('audio/Audio In'), clk = add('control/BPM Clock', { follow: 'follow sync input' })
      // a step per bar; the values pick Switcher inputs (0 = a, 0.33 = b, 0.67 = c, 1 = d)
      const seq = pattern(add('control/Sequencer', { steps: 8, rate: 0.25 }), [0, 0, 0.34, 0.34, 0.67, 0, 1, 0.67])
      const sw = add('mix/Switcher', { time: 0.3 })
      const tun = add('sources/Tunnel', { style: 'rings', hue: 0.6, spread: 0.08 }), px = add('3d/Plexus', { mode: '3d', count: 220, hue: 0.5 })
      const grid = add('sources/Shape', { shape: 'grid', size: 0.15, stroke: 0.02 }), kal = add('effects/Kaleidoscope'), con = add('effects/Contours', { density: 10, lines: 0.3 })
      const gal = add('3d/Particles', { shape: 'galaxy', count: 20000, size: 6 })
      const o = add('output/Output')
      wire(au, 'beat', clk, 'sync'), wire(clk, 'beats', seq, 'beats'), wire(seq, 'out', sw, 'select'), wire(au, 'beat', gal, 'burst')
      wire(grid, 'out', kal, 'src'), wire(kal, 'out', con, 'src')
      wire(tun, 'out', sw, 'a'), wire(px, 'out', sw, 'b'), wire(con, 'out', sw, 'c'), wire(gal, 'out', sw, 'd'), wire(sw, 'out', o, 'in')
    }
  },
  {
    title: 'Fireworks rhythm',
    blurb: 'A firework shell on each painted 16th-note step, so the sky follows a rhythm. Paint bars high to fire, low to rest.',
    build(add, wire) {
      const au = add('audio/Audio In'), clk = add('control/BPM Clock', { follow: 'follow sync input' })
      // a shell fires when a step's value rises through 0.5, so high steps need a low one between them
      const seq = pattern(add('control/Sequencer', { steps: 16, rate: 2 }), [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0])
      const p = add('3d/Particles', { shape: 'fireworks', count: 15000, size: 7, speed: 0.6 })
      const t = add('effects/Trails', { decay: 0.8 }), g = add('effects/Glow'), o = add('output/Output')
      wire(au, 'beat', clk, 'sync'), wire(clk, 'beats', seq, 'beats'), wire(seq, 'out', p, 'trigger')
      wire(p, 'out', t, 'src'), wire(t, 'out', g, 'src'), wire(g, 'out', o, 'in')
    }
  },
  {
    title: 'Palette on the kick',
    blurb: 'Each kick moves a Truchet tunnel to the next colour of a painted palette, and the tunnel surges forward with it.',
    build(add, wire) {
      const au = add('audio/Audio In')
      // advance on hits, not a clock: it follows the actual drums. The values are hues.
      const seq = pattern(add('control/Sequencer', { steps: 6, advance: 'trigger' }), [0, 0.08, 0.55, 0.6, 0.8, 0.95])
      const m = add('signal/Map', { gain: 0.25, release: 0.35 })
      const tun = add('sources/Tunnel', { style: 'truchet', shape: 'hexagon', segments: 18, speed: 0.4, hue: 0, spread: 0.02 })
      const g = add('effects/Glow'), o = add('output/Output')
      wire(au, 'beat', seq, 'trigger'), wire(seq, 'out', tun, 'hue'), wire(seq, 'pulse', m, 'in'), wire(m, 'out', tun, 'speed')
      wire(tun, 'out', g, 'src'), wire(g, 'out', o, 'in')
    }
  }
]

/** A Sequencer's painted bars (the rest of its 16 set to 0). */
function pattern(seq: any, values: number[]) {
  seq.properties.values = [...values, ...Array(16 - values.length).fill(0)]
  return seq
}

/** Replace the graph with an example (the caller then arranges, fits and resets history). */
export function buildExample(graph: Graph, ex: Example) {
  graph.clear()
  const add: Add = (type, values = {}) => {
    const n: any = createNode(type)
    if (!n) throw new Error(`example "${ex.title}": unknown node ${type}`)
    graph.add(n)
    for (const [k, v] of Object.entries(values)) {
      if (!n.w[k]) throw new Error(`example "${ex.title}": ${type} has no "${k}"`)
      n.w[k].value = v
    }
    return n
  }
  const wire: Wire = (a, out, b, inp) => {
    if (!graph.connect(a, out, b, inp)) throw new Error(`example "${ex.title}": can't wire ${a.title}.${out} → ${b.title}.${inp}`)
  }
  ex.build(add, wire)
}
