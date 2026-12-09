import { describe, expect, it } from 'vitest'
import { cueAt, parseTimed, toLrc } from '../src/renderer/engine/lyrics'

describe('timed lyrics', () => {
  it('reads LRC: repeated stamps, metadata, offset and enhanced word stamps', () => {
    const c = parseTimed('[ar:Someone]\n[offset:+500]\n[00:12.40]I walked\n[00:20.00][01:05.5]chorus <00:20.30>line\n[00:30.00]\n')
    expect(c).toEqual([
      { t: 11.9, text: 'I walked' },
      { t: 19.5, text: 'chorus line' },
      { t: 29.5, text: '' },
      { t: 65, text: 'chorus line' }
    ])
    expect(cueAt(c, 5)).toBe('')
    expect(cueAt(c, 11.9)).toBe('I walked')
    expect(cueAt(c, 25)).toBe('chorus line')
    expect(cueAt(c, 40)).toBe('')
    expect(cueAt(c, 999)).toBe('chorus line')
  })
  it('reads SRT: clears in the gaps, not between back-to-back cues', () => {
    const c = parseTimed('1\r\n00:00:01,000 --> 00:00:02,500\r\n<i>one</i>\r\ntwo\r\n\r\n2\r\n00:00:02,500 --> 00:00:04,000\r\nthree\r\n\r\n3\r\n00:01:00,000 --> 00:01:01,000\r\nfour\r\n')
    expect(c).toEqual([
      { t: 1, text: 'one two' },
      { t: 2.5, text: 'three' },
      { t: 4, text: '' },
      { t: 60, text: 'four' },
      { t: 61, text: '' }
    ])
  })
  it('reads WebVTT with cue settings and short times', () => {
    const c = parseTimed('WEBVTT\n\nintro\n00:05.000 --> 00:07.250 align:center\nhello\n')
    expect(c).toEqual([{ t: 5, text: 'hello' }, { t: 7.25, text: '' }])
  })
  it('plain text is not timed, and LRC round-trips', () => {
    expect(parseTimed('just\nsome lines')).toBeNull()
    expect(parseTimed('[intro]\nverse')).toBeNull()
    const c = parseTimed('[00:12.40]I walked\n[01:05.00]')
    expect(toLrc(c)).toEqual(['[00:12.40]I walked', '[01:05.00]'])
    expect(parseTimed(toLrc(c).join('\n'))).toEqual(c)
  })
})
