import { describe, expect, it } from 'vitest'
import { Graph, GraphNode } from '../src/renderer/engine/graph'
import { applyRemote, remoteControls } from '../src/renderer/engine/remote'

class Panel extends GraphNode {
  static type = 'test/Panel'
  pressed = 0
  constructor() {
    super()
    this.title = 'Panel'
    Object.assign(this.addWidget('slider', 'amount', 0.5, undefined, { min: 0, max: 2 }), { remote: true })
    Object.assign(this.addWidget('toggle', 'on', false), { remote: true })
    Object.assign(this.addWidget('combo', 'mode', 'a', undefined, { values: ['a', 'b'] }), { remote: true })
    Object.assign(this.addWidget('button', 'tap', null, () => this.pressed++), { remote: true })
    this.addWidget('slider', 'private', 0.1, undefined, { min: 0, max: 1 }) // not on the remote
  }
}

describe('phone remote', () => {
  const g = new Graph(), n = g.add(new Panel()) as Panel
  const w = (name: string) => n.widgets.find((x) => x.name === name)!
  it('lists only the controls marked for the remote', () => {
    expect(remoteControls(g).map((c) => c.name)).toEqual(['amount', 'on', 'mode', 'tap'])
    expect(remoteControls(g)[2]).toMatchObject({ node: 'Panel', type: 'combo', values: ['a', 'b'] })
  })
  it('applies values, clamped to the control', () => {
    expect(applyRemote(g, `${n.id}:amount`, 9)).toBe(true)
    expect(w('amount').value).toBe(2)
    applyRemote(g, `${n.id}:on`, 1)
    expect(w('on').value).toBe(true)
    applyRemote(g, `${n.id}:mode`, 'b')
    expect(w('mode').value).toBe('b')
    applyRemote(g, `${n.id}:tap`, 1)
    expect(n.pressed).toBe(1)
  })
  it('rejects unmarked controls, unknown options and non-numbers', () => {
    expect(applyRemote(g, `${n.id}:private`, 0.9)).toBe(false)
    expect(w('private').value).toBe(0.1)
    expect(applyRemote(g, `${n.id}:mode`, 'evil')).toBe(false)
    expect(applyRemote(g, `${n.id}:amount`, '1')).toBe(false)
    expect(applyRemote(g, `${n.id}:amount`, NaN)).toBe(false)
    expect(applyRemote(g, '999:amount', 1)).toBe(false)
    expect(w('mode').value).toBe('b')
  })
})
