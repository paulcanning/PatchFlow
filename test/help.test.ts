import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { slug } from '../src/renderer/help'

describe('help', () => {
  it('makes GitHub-style heading anchors', () => {
    expect(slug('Video In')).toBe('video-in')
    expect(slug('Oscilloscope XY')).toBe('oscilloscope-xy')
    expect(slug('3D Object')).toBe('3d-object')
    expect(slug('Moire')).toBe('moire')
  })
  it('every contents link in the README lands on a heading', () => {
    const md = readFileSync('README.md', 'utf8').replace(/```[\s\S]*?```/g, '')
    const seen = new Map<string, number>(), ids = new Set<string>()
    for (const [, text] of md.matchAll(/^#{1,6} (.+)$/gm)) {
      const s = slug(text.replace(/[*`_]/g, '')), n = seen.get(s) ?? 0
      seen.set(s, n + 1)
      ids.add(n ? `${s}-${n}` : s)
    }
    const missing = [...md.matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1]).filter((a) => !ids.has(a))
    expect(missing).toEqual([])
  })
})
