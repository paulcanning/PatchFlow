import { afterAll, describe, expect, it } from 'vitest'
import { createLan } from '../src/main/lan'

describe('network server', () => {
  const sets: [string, unknown][] = [], phones: number[] = []
  const lan = createLan({ offer: async (o, sdp) => ({ sdp: `answer for ${o}: ${sdp}` }), set: (id, v) => sets.push([id, v]), phones: (n) => phones.push(n) }, 0)
  afterAll(() => lan.close())
  const url = async (path: string, withKey = true) => {
    const { base, key } = await lan.start()
    const local = base.replace(/\/\/[^:]+:/, '//127.0.0.1:')
    return `${local}${path}${withKey ? `${path.includes('?') ? '&' : '?'}k=${key}` : ''}`
  }

  it('refuses anything without the key', async () => {
    expect((await fetch(await url('/remote', false))).status).toBe(403)
    expect((await fetch((await url('/remote', false)) + '?k=wrong')).status).toBe(403)
  })
  it('serves both pages with it', async () => {
    expect(await (await fetch(await url('/remote'))).text()).toContain('PatchFlow remote')
    expect(await (await fetch(await url('/view?o=3'))).text()).toContain('RTCPeerConnection')
  })
  it('passes stream offers and control moves to the app', async () => {
    const r = await fetch(await url('/offer?o=3'), { method: 'POST', body: JSON.stringify({ sdp: 'x' }) })
    expect(await r.json()).toEqual({ sdp: 'answer for 3: x' })
    await fetch(await url('/set'), { method: 'POST', body: JSON.stringify({ id: '4:amount', value: 0.7 }) })
    expect(sets).toEqual([['4:amount', 0.7]])
  })
  it('rejects bad and oversized bodies', async () => {
    expect((await fetch(await url('/set'), { method: 'POST', body: '{nope' })).status).toBe(400)
    const big = await fetch(await url('/set'), { method: 'POST', body: JSON.stringify({ id: 'x'.repeat(200_000) }) }).catch(() => null)
    expect(big === null || big.status >= 400).toBe(true)
    expect(sets.length).toBe(1)
  })
  it('pushes the controls to phones as they change', async () => {
    lan.setState('{"controls":[1],"snaps":[]}')
    const ac = new AbortController()
    const res = await fetch(await url('/events'), { signal: ac.signal })
    const reader = res.body!.getReader(), dec = new TextDecoder()
    const next = async () => dec.decode((await reader.read()).value)
    expect(await next()).toBe('data: {"controls":[1],"snaps":[]}\n\n')
    expect(phones.at(-1)).toBe(1)
    lan.setState('{"controls":[2],"snaps":[]}')
    expect(await next()).toBe('data: {"controls":[2],"snaps":[]}\n\n')
    ac.abort()
    await new Promise((r) => setTimeout(r, 50))
    expect(phones.at(-1)).toBe(0)
  })
})
