import { describe, expect, it } from 'vitest'
import { autoAction, cueState, finalState, goState, nextIndex, pickStyle, prepare, remapSnapshots, uncueState, type State } from '../src/renderer/engine/setlist'

const node = (id: number, type: string, pos: [number, number] = [0, 0]) => ({ id, type, pos, properties: {}, flags: {} })
const link = (from: number, out: string, to: number, inp: string) => ({ from, out, to, in: inp })
const wires = (s: State) => s.links.map((l) => `${l.from}.${l.out}>${l.to}.${l.in}`).sort()

// live: Audio In → Shape → Output
const live: State = {
  nodes: [node(1, 'audio/Audio In'), node(2, 'sources/Shape'), node(3, 'output/Output', [800, 0])],
  links: [{ id: 1, ...link(1, 'bass', 2, 'size') }, { id: 2, ...link(2, 'out', 3, 'in') }],
  groups: []
}
// next scene: its own Audio In → Noise → Glow → Output, and an LFO into the Output's bg hue
const scene: State = {
  nodes: [node(1, 'audio/Audio In', [10, 10]), node(2, 'sources/Noise', [300, 0]), node(3, 'effects/Glow', [600, 0]), node(4, 'output/Output', [900, 0]), node(6, 'signal/LFO', [600, 300])],
  links: [link(1, 'level', 2, 'speed'), link(2, 'out', 3, 'src'), link(3, 'out', 4, 'in'), link(6, 'out', 4, 'bg hue')],
  groups: []
}

describe('set list', () => {
  const p = prepare(live, scene)

  it('maps the scene onto the live rig and renumbers its look', () => {
    expect(p.ids.get(1)).toBe(1) // its Audio In is the live one
    expect(p.ids.get(4)).toBe(3) // its Output is the live one
    expect([...p.lookIds].sort()).toEqual([4, 5, 6]) // Noise, Glow, LFO: new ids past the live scene's
  })

  it('cues the look beside the live scene without touching what is on screen', () => {
    const c = cueState(live, p)
    expect(c.nodes.map((n) => n.id)).toEqual([1, 2, 3, 4, 5, 6])
    expect(wires(c)).toContain('2.out>3.in') // the Output still shows the live look
    expect(wires(c)).toContain('1.level>4.speed') // the cued look already hears the live Audio In
    expect(wires(c)).not.toContain('6.out>3.bg hue') // and doesn't reach into the rig yet
    expect(Math.min(...c.nodes.filter((n) => p.lookIds.has(n.id)).map((n) => n.pos[0]))).toBeGreaterThan(800) // off to the right
    expect(uncueState(c, p)).toEqual({ ...live, links: live.links })
  })

  it('fades through a Crossfade, then keeps only the rig and the new look', () => {
    const g = goState(cueState(live, p), p)
    expect(g.fades).toEqual([7])
    expect(wires(g.state)).toEqual(expect.arrayContaining(['2.out>7.a', '5.out>7.b', '7.out>3.in']))
    expect(wires(g.state)).not.toContain('2.out>3.in')
    const f = finalState(g.state, p)
    expect(f.nodes.map((n) => n.id).sort()).toEqual([1, 3, 4, 5, 6]) // old Shape and the fade are gone
    expect(wires(f)).toEqual(['1.level>4.speed', '4.out>5.src', '5.out>3.in', '6.out>3.bg hue'])
    expect(f.nodes.find((n) => n.id === 1)!.pos).toEqual([10, 10]) // the rig sits where the scene had its own
    expect(f.nodes.find((n) => n.id === 4)!.pos).toEqual([300, 0]) // the look at its saved place
  })

  it('cuts straight over when the Output showed nothing', () => {
    const empty = { ...live, links: [live.links[0]] }
    const q = prepare(empty, scene), g = goState(cueState(empty, q), q)
    expect(g.fades).toEqual([])
    expect(wires(g.state)).toContain('5.out>3.in')
  })

  it('shows the look on every screen, and keeps extra Audio Ins of the scene as its own', () => {
    const two: State = { ...live, nodes: [...live.nodes, node(9, 'output/Output')] }
    const big: State = { ...scene, nodes: [...scene.nodes, node(7, 'audio/Audio In')] }
    const q = prepare(two, big)
    expect(q.lookIds.has(q.ids.get(7)!)).toBe(true)
    const f = finalState(goState(cueState(two, q), q).state, q)
    expect(wires(f)).toEqual(expect.arrayContaining([`${q.ids.get(3)}.out>3.in`, `${q.ids.get(3)}.out>9.in`]))
  })

  it('brings the scene snapshots along under the new ids', () => {
    expect(remapSnapshots([{ 2: { speed: 1 }, 4: { 'bg hue': 0.5 } }, null], p)).toEqual([{ 4: { speed: 1 }, 3: { 'bg hue': 0.5 } }, null])
  })
})

describe('set list auto mode', () => {
  it('plays the scenes in order, round to the first, skipping unreadable ones and the live one', () => {
    const list = ['a', 'b', 'c']
    expect(nextIndex(list, 'a', new Set())).toBe(1)
    expect(nextIndex(list, 'c', new Set())).toBe(0)
    expect(nextIndex(list, 'a', new Set(['b']))).toBe(2)
    expect(nextIndex(list, 'elsewhere.patchflow', new Set())).toBe(0) // live scene not in the list: start at the top
    expect(nextIndex(['a'], 'a', new Set())).toBe(-1)
    expect(nextIndex(list, 'a', new Set(['b', 'c']))).toBe(-1)
  })
  it('cues ahead, then goes when time is up and the scene has warmed up', () => {
    expect(autoAction(30, 60, false, false)).toBe(null)
    expect(autoAction(5, 60, false, false)).toBe('cue')
    expect(autoAction(7, 15, false, false)).toBe(null) // short times: cue at most half way
    expect(autoAction(5, 10, false, false)).toBe('cue')
    expect(autoAction(2, 60, true, true)).toBe(null)
    expect(autoAction(0, 60, true, false)).toBe(null) // not warm yet: wait for it
    expect(autoAction(0, 60, true, true)).toBe('go')
  })
  it('random style: a different transition from the last each time', () => {
    const all = ['mix', 'cube', 'iris']
    expect(pickStyle('cube', all, 'cube')).toBe('cube')
    for (let i = 0; i < 20; i++) {
      const s = pickStyle('random', all, 'cube')
      expect(all).toContain(s)
      expect(s).not.toBe('cube')
    }
    expect(pickStyle('random', all, null, () => 0.999)).toBe('iris')
  })
})
