import { describe, expect, it } from 'vitest'
import { startPlayers } from '../src/renderer/engine/transport'

const el = (paused: boolean, t = 5) => ({ src: 'x', paused, currentTime: t, play() { this.paused = false; return Promise.resolve() } })
const node = (e: any) => ({ transportMedia: () => e })

describe('startPlayers (record button)', () => {
  it('starts every paused file from the top when nothing is playing', () => {
    const a = el(true), b = el(true)
    expect(startPlayers([node(a), node(b), {}])).toBe(true)
    expect([a.currentTime, a.paused, b.currentTime, b.paused]).toEqual([0, false, 0, false])
  })
  it('leaves everything alone mid-set (something already playing)', () => {
    const a = el(false), b = el(true)
    expect(startPlayers([node(a), node(b)])).toBe(false)
    expect([a.currentTime, b.currentTime, b.paused]).toEqual([5, 5, true])
  })
  it('ignores nodes with no file loaded', () => {
    expect(startPlayers([node(null), node({ ...el(true), src: '' })])).toBe(false)
  })
})
