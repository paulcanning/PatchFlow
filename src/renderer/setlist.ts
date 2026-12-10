// Set list panel: a list of scenes to play in a show. Click one to cue it (it loads beside the live scene and warms up,
// with a small live preview), then Go fades it in on the outputs. The Audio In and Outputs never reload, so the music
// and the screens carry on. The merging is engine/setlist.ts; this is the panel and the timing.
import { blit } from './engine/gl'
import { fromLitegraph, isLitegraph, type Graph } from './engine/graph'
import { autoAction, cueState, finalState, goState, nextIndex, pickStyle, prepare, remapSnapshots, uncueState, type Prepared } from './engine/setlist'
import { TRANSITIONS } from './nodes/mix'

type Item = { path: string; thumb?: string }
type Saved = { items: Item[]; fade: number; style: string; every: number }
const KEY = 'av:setlist'
const WARM = 5 // frames the cued look runs back to back (shaders compile here, not on Go)
const EVERY = 6 // then its preview updates every 6th frame: about 10 a second, a small cost

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const nameOf = (p: string) => p.split(/[\\/]/).pop()!.replace(/\.(patchflow|avscene)$/i, '')

let saved: Saved = { items: [], fade: 2, style: 'mix', every: 60 }
try {
  saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
} catch {}
const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {}
}

let graph: Graph
let hooks: { scenePath: () => string | null; onLive: (path: string, snapshots: any[]) => void; reset: () => void }
let cued: { path: string; p: Prepared; snaps: any[]; frames: number; canvas?: HTMLCanvasElement } | null = null
let fading: { path: string; p: Prepared; snaps: any[]; fades: number[]; start: number; ms: number; style: string } | null = null
let lastStyle: string | null = null
let busy = false // a scene file is being read
// auto: the scenes play in order, each for `saved.every` seconds (off at launch, so a show never starts by itself)
let auto = false
let played = 0 // seconds a set list scene has been live (the timer stands still until one is)
let lastTick = performance.now()
const missing = new Set<string>() // scene files auto mode couldn't read: skipped
const LEAD = 5 // seconds before a change that the next scene is cued (time to load and warm up)
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** The first Output's picture as a small JPEG (saved into scene files, shown in the set list). */
export function outputThumb(g: Graph) {
  const o: any = g.nodes.find((n) => n.type === 'output/Output'), tex = o?.tex('in')
  if (!tex) return undefined
  const c = document.createElement('canvas')
  ;(c.width = 192), (c.height = 108)
  blit(tex, c.getContext('2d')!, o.bg())
  return c.toDataURL('image/jpeg', 0.7)
}

/** Load a scene beside the live one, ready to Go. quiet (auto mode): a scene that can't be read is skipped, no dialog. */
export async function cue(path: string, quiet = false) {
  if (busy || fading) return
  busy = true
  try {
    const r = await window.av.readScene(path)
    if (!r) throw new Error('it has been moved or deleted')
    const d = JSON.parse(r.json)
    if (cued) graph.applyState(uncueState(graph.serialize() as any, cued.p))
    const scene = isLitegraph(d.graph) ? fromLitegraph(d.graph) : d.graph
    const p = prepare(graph.serialize() as any, scene)
    graph.applyState(cueState(graph.serialize() as any, p))
    cued = { path, p, snaps: d.snapshots, frames: 0 }
    const item = saved.items.find((i) => i.path === path)
    if (item && !item.thumb && d.thumb) (item.thumb = d.thumb), store()
    missing.delete(path)
    hooks.reset() // cueing isn't an undo step
  } catch (e) {
    missing.add(path)
    if (!quiet) alert(`Could not cue "${nameOf(path)}": ${(e as Error).message}`)
  } finally {
    busy = false
    render()
  }
}

export function go() {
  if (!cued || fading) return
  const { path, p, snaps } = cued
  cued = null
  const { state, fades } = goState(graph.serialize() as any, p)
  graph.applyState(state)
  const style = (lastStyle = pickStyle(saved.style, TRANSITIONS, lastStyle))
  for (const id of fades) {
    const x: any = graph.getNodeById(id)
    x.w.style.value = style
    x.w.fade.value = 0
  }
  fading = { path, p, snaps, fades, start: performance.now(), ms: saved.fade * 1000, style }
  render()
}

/** Each frame, before the graph runs: move the fade along; finish the switch when it's done. */
export function tickSetlist() {
  if (!fading) return autoTick()
  const t = fading.ms > 0 ? Math.min(1, (performance.now() - fading.start) / fading.ms) : 1
  for (const id of fading.fades) {
    const x: any = graph.getNodeById(id)
    if (x) x.w.fade.value = t
  }
  if (t < 1) return
  const { path, p, snaps } = fading
  fading = null
  graph.applyState(finalState(graph.serialize() as any, p))
  hooks.onLive(path, remapSnapshots(snaps, p))
  played = 0
  render()
}


/** Seconds until auto mode changes scene (null: auto is off). */
const autoLeft = () => (auto ? Math.max(0, saved.every - played) : null)

/** Is one of the set list's scenes live? Until one is (Go on a scene, or open one), auto mode's timer waits. */
const playing = () => saved.items.some((i) => i.path === hooks.scenePath())

function autoTick() {
  const now = performance.now(), on = auto && playing()
  if (on) played += Math.min(0.1, (now - lastTick) / 1000)
  lastTick = now
  const left = autoLeft(), label = $('sl-left')
  const text = left == null ? '' : saved.items.length < 2 ? 'add 2+ scenes' : on ? `next in ${mmss(Math.ceil(left))}` : 'waiting: Go a scene to start'
  if (label.textContent !== text) label.textContent = text
  if (left == null || busy || saved.items.length < 2) return
  const act = autoAction(left, saved.every, !!cued, (cued?.frames ?? 0) >= WARM, LEAD)
  const next = saved.items[nextIndex(saved.items.map((i) => i.path), hooks.scenePath(), missing)]
  if (act === 'cue' && next) void cue(next.path, true)
  else if (act === 'go') go() // a scene cued by hand meanwhile goes instead: your pick wins
}

function setAuto(on: boolean) {
  auto = on
  played = 0 // the live scene gets its full time from now
  $<HTMLInputElement>('sl-auto').checked = on
  autoTick()
}

/** Extra nodes to run this frame: the cued look, back to back while it warms up, then now and then for its preview. */
export function setlistShown() {
  if (!cued || !cued.p.feed) return []
  const n = graph.getNodeById(cued.p.feed.from)
  return n && (cued.frames < WARM || cued.frames % EVERY === 0) ? [n] : []
}

/** After the graph ran: draw the cued look's preview (on the frames it ran). */
export function drawSetlist() {
  if (!cued) return
  const f = cued.frames++
  if (!cued.p.feed || (f >= WARM && f % EVERY !== 0) || !cued.canvas?.isConnected) return
  const n = graph.getNodeById(cued.p.feed.from), tex = n?.outputs.find((o) => o.name === cued!.p.feed!.out)?.data
  if (!tex) return
  blit(tex, cued.canvas.getContext('2d')!, [0, 0, 0, 1])
  const item = saved.items.find((i) => i.path === cued!.path)
  if (item && f === WARM + EVERY * 10) (item.thumb = cued.canvas.toDataURL('image/jpeg', 0.7)), store() // a second in: keep it as the thumbnail
}

function render() {
  const list = $('sl-list')
  list.replaceChildren()
  const live = hooks.scenePath()
  for (const [i, item] of saved.items.entries()) {
    const li = document.createElement('li'), b = document.createElement('button'), x = document.createElement('button')
    const state = fading?.path === item.path ? 'fading in' : cued?.path === item.path ? 'cued' : live === item.path ? 'live' : ''
    li.className = state.replace(' ', '-')
    b.className = 'sl-item'
    // the cued scene: its live preview; others: the saved thumbnail, or a striped blank until there is one
    const pic = document.createElement(cued?.path === item.path ? 'canvas' : item.thumb ? 'img' : 'div')
    if (pic instanceof HTMLCanvasElement) ((pic.width = 192), (pic.height = 108), (cued!.canvas = pic))
    else if (pic instanceof HTMLImageElement) pic.src = item.thumb!
    pic.className = 'sl-pic'
    const label = document.createElement('span')
    label.className = 'sl-name'
    label.textContent = `${i + 1}. ${nameOf(item.path)}`
    b.append(pic, label)
    if (state) {
      const badge = document.createElement('span')
      badge.className = 'sl-badge'
      badge.textContent = state === 'live' ? '● LIVE' : state === 'cued' ? '◆ CUED' : '▶ FADING IN'
      b.append(badge)
    }
    b.title = state === 'cued' ? 'Cued: press Go (Enter) to fade it in' : 'Click to cue (load it ready, with a preview)'
    b.onclick = () => (cued?.path === item.path ? go() : cue(item.path))
    x.className = 'sl-x'
    x.textContent = '×'
    x.title = x.ariaLabel = `Remove ${nameOf(item.path)} from the set list`
    x.onclick = () => {
      if (cued?.path === item.path) graph.applyState(uncueState(graph.serialize() as any, cued.p)), (cued = null), hooks.reset()
      saved.items.splice(i, 1)
      store()
      render()
    }
    li.append(b, x)
    list.append(li)
  }
  if (!saved.items.length) list.innerHTML = '<li class="sl-empty">Add the scenes for your show. Click one to cue it, then Go.</li>'
  $<HTMLButtonElement>('sl-go').disabled = !cued
  $<HTMLButtonElement>('sl-go').textContent = fading ? `Fading… (${fading.style})` : cued ? `Go: ${nameOf(cued.path)}` : 'Go'
}

/** Cue the scene after (or before) the live / cued one. */
function step(by: number) {
  const at = saved.items.findIndex((i) => i.path === (cued?.path ?? hooks.scenePath()))
  const next = saved.items[at + by]
  if (next) cue(next.path)
}

export function initSetlist(g: Graph, h: typeof hooks) {
  graph = g
  hooks = h
  const panel = $('setlist'), fade = $<HTMLSelectElement>('sl-fade'), style = $<HTMLSelectElement>('sl-style')
  for (const s of ['random', ...TRANSITIONS]) style.add(new Option(s, s))
  fade.value = String(saved.fade)
  style.value = saved.style === 'random' || TRANSITIONS.includes(saved.style) ? saved.style : 'mix'
  fade.onchange = () => ((saved.fade = Number(fade.value)), store())
  const every = $<HTMLSelectElement>('sl-every')
  every.value = String(saved.every)
  if (every.value !== String(saved.every)) (every.value = '60'), (saved.every = 60)
  every.onchange = () => ((saved.every = Number(every.value)), store())
  $<HTMLInputElement>('sl-auto').onchange = (e) => setAuto((e.target as HTMLInputElement).checked)
  style.onchange = () => ((saved.style = style.value), store())
  $('sl-add').onclick = async () => {
    const r = await window.av.openScene()
    if (!r || saved.items.some((i) => i.path === r.path)) return
    let thumb: string | undefined
    try {
      thumb = JSON.parse(r.json).thumb
    } catch {}
    saved.items.push({ path: r.path, thumb })
    store()
    render()
  }
  $('sl-addThis').onclick = () => {
    const p = hooks.scenePath()
    if (!p) return alert('Save this scene first, then add it.')
    if (!saved.items.some((i) => i.path === p)) saved.items.push({ path: p, thumb: outputThumb(graph) }), store(), render()
  }
  $('sl-go').onclick = go
  const show = (on: boolean) => {
    panel.hidden = !on
    $('setlistBtn').setAttribute('aria-pressed', String(on))
    if (on) render()
  }
  $('setlistBtn').onclick = () => show(panel.hidden !== false)
  $('sl-close').onclick = () => show(false)
  // keys while the panel is open: Enter goes, ↑ / ↓ cue the previous / next scene
  addEventListener('keydown', (e) => {
    if (panel.hidden || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Enter' && !(e.target as HTMLElement).closest?.('button')) e.preventDefault(), go()
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') e.preventDefault(), step(e.key === 'ArrowDown' ? 1 : -1)
  })
  show(false)
}

/** For the phone remote: the scenes in order, and which one is live, cued or fading in (-1: none). */
export const setlistState = () => ({
  items: saved.items.map((i) => nameOf(i.path)),
  live: saved.items.findIndex((i) => i.path === hooks?.scenePath()),
  cued: saved.items.findIndex((i) => i.path === (fading ?? cued)?.path),
  fading: !!fading,
  auto,
  left: auto && saved.items.length > 1 ? (playing() ? mmss(Math.ceil(autoLeft()!)) : 'waiting: Go a scene to start') : ''
})

/** A press on the phone remote: `setlist:cue:<n>` (the cued one again: go) or `setlist:go`. False if it isn't one. */
export function setlistRemote(id: string) {
  const m = /^setlist:cue:(\d+)$/.exec(id), item = m && saved.items[Number(m[1])]
  if (id === 'setlist:auto') setAuto(!auto)
  else if (id === 'setlist:go' || (item && cued?.path === item.path)) go()
  else if (item) cue(item.path)
  return id.startsWith('setlist:')
}

/** The graph as it is without a cued scene (what saving and autosave keep). */
export const withoutCue = (g: Graph) => (cued ? uncueState(g.serialize() as any, cued.p) : g.serialize())

/** The live scene changed some other way (opened, new, example): a cue made for the old one no longer fits. */
export function dropCue() {
  cued = null
  fading = null
  if (!$('setlist').hidden) render()
}
