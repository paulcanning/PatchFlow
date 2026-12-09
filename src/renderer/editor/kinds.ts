// What a connection carries, for colour-coding wires and their end dots (pure; tested in test/kinds.test.ts).
// Two slot types (texture, number) hide five different things, and mixing them up is the usual wiring mistake.

export type Kind = 'picture' | 'sound' | 'signal' | 'trigger' | 'count' | 'surface'

// Okabe–Ito colours (they stay apart for red-green colour blindness), and a second cue that needs no colour at all:
// triggers are dashed, the beat count dotted (wires here; dot shapes in editor.css)
export const KIND_COLOUR: Record<Kind, string> = { picture: '#E69F00', sound: '#009E73', signal: '#56B4E9', trigger: '#CC79A7', count: '#F0E442', surface: '#D55E00' }
export const KIND_DASH: Partial<Record<Kind, string>> = { trigger: '7 5', count: '1.5 4.5', surface: '10 4 2 4' }

export const KIND_NAME: Record<Kind, string> = {
  picture: 'picture',
  sound: 'sound data (Audio In spectrum)',
  signal: 'signal (a value that moves)',
  trigger: 'trigger (a flash on each hit)',
  count: 'beat count (keeps counting up: for "beats" inputs)',
  surface: '3D surface (points on a 3D Object, for Particles)'
}

// outputs that flash on each hit, and inputs that act on a rise through 0.5
const TRIGGER_OUT = new Set(['beat', 'onset', 'hit', 'pulse', 'gate'])
const TRIGGER_IN = new Set(['trigger', 'next', 'sync', 'reseed'])

export function slotKind(s: { name: string; type: string }, dir: 'in' | 'out'): Kind {
  if (s.type === 'texture') return s.name === 'spectrum' ? 'sound' : s.name === 'surface' ? 'surface' : 'picture'
  if (s.name === 'beats') return 'count'
  return (dir === 'out' ? TRIGGER_OUT : TRIGGER_IN).has(s.name) ? 'trigger' : 'signal'
}
