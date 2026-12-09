import { describe, expect, it } from 'vitest'
import { slotKind } from '../src/renderer/editor/kinds'

describe('connection kinds', () => {
  it('tells sound data from pictures', () => {
    expect(slotKind({ name: 'spectrum', type: 'texture' }, 'out')).toBe('sound')
    expect(slotKind({ name: 'spectrum', type: 'texture' }, 'in')).toBe('sound')
    expect(slotKind({ name: 'out', type: 'texture' }, 'out')).toBe('picture')
    expect(slotKind({ name: 'mask', type: 'texture' }, 'out')).toBe('picture')
    expect(slotKind({ name: 'surface', type: 'texture' }, 'out')).toBe('surface')
    expect(slotKind({ name: 'surface', type: 'texture' }, 'in')).toBe('surface')
  })
  it('tells triggers and beat counts from plain signals', () => {
    for (const o of ['beat', 'onset', 'hit', 'pulse', 'gate']) expect(slotKind({ name: o, type: 'number' }, 'out')).toBe('trigger')
    for (const i of ['trigger', 'next', 'sync', 'reseed']) expect(slotKind({ name: i, type: 'number' }, 'in')).toBe('trigger')
    expect(slotKind({ name: 'beats', type: 'number' }, 'out')).toBe('count')
    expect(slotKind({ name: 'beats', type: 'number' }, 'in')).toBe('count')
    for (const o of ['level', 'bass', 'out', 'phase', 'step', 'present']) expect(slotKind({ name: o, type: 'number' }, 'out')).toBe('signal')
    expect(slotKind({ name: 'size', type: 'number' }, 'in')).toBe('signal')
  })
})
