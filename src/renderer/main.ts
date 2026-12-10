import { editorApi, mountEditor, settled } from './editor/Editor'
import { runLive } from './editor/live'
import { blit, clock, glCanvas, globals, renderer, res, setResolution } from './engine/gl'
import { Graph, createNode, registry, type GraphNode } from './engine/graph'
import { refreshDevices } from './engine/media'
import './nodes/audio'
import './nodes/effects'
import { loadDisplays } from './nodes/mix'
import './nodes/sources'
import './nodes/three'
import './nodes/tracking'
import './nodes/generators'
import './nodes/isf'
import './nodes/control'
import { initMidi } from './engine/midi'
import { createHistory } from './history'
import { EXAMPLES, buildExample } from './examples'
import { load, serialize } from './scenes'
import { loadSnapshots, recallSnapshot, snapshots, storeSnapshot, tickSnapshots } from './snapshots'
import { drawSetlist, dropCue, initSetlist, outputThumb, setlistShown, tickSetlist, withoutCue } from './setlist'
import { selftest } from './selftest'
import { initRemote, onPhones, showRemoteQR } from './lan'
import { initBundle, showBundle } from './bundle'
import { initHelp, showHelp } from './help'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const graph = new Graph()
Object.assign(window, { graph, createNode, editorApi, registry, renderer, clock }) // handy from devtools (and test scripts)
mountEditor($('graph'), graph)

// ---- preview: shows the selected node (or the first Output's input)
const preview = $<HTMLCanvasElement>('preview')
const previewCtx = preview.getContext('2d')
preview.width = 480 * devicePixelRatio
preview.height = 270 * devicePixelRatio
let previewNode: GraphNode | null = null
editorApi.onSelect = (n) => (previewNode = n)

// The selected node if it makes an image, otherwise the Output (Audio In's `spectrum` is sound data, not a picture).
const imageSlot = (n: any) => n?.outputs?.findIndex((o) => o.type === 'texture' && o.name !== 'spectrum') ?? -1
let shown: any = undefined
function previewTexture() {
  const n = graph.nodes.includes(previewNode) && imageSlot(previewNode) >= 0 ? previewNode : graph.nodes.find((n) => n.type === 'output/Output')
  if (n !== shown) {
    shown = n
    $('previewLabel').textContent = n ? `preview: ${n.title}` : 'preview'
  }
  if (!n) return null
  return n.type === 'output/Output' ? (n as any).tex('in') : n.getOutputData(imageSlot(n))
}

// ---- frame loop: one broken node is marked red and skipped, never blanks the show
// only what's on screen runs: the outputs (and anything that makes numbers) plus the node in the preview
const step = () => graph.step((n, e) => console.error(`${n.title}:`, e), [previewOn ? previewNode : null, ...setlistShown()])

// what shows through a node's transparent parts in the preview: chosen per node, saved with the scene (in flags, so
// undo doesn't reload the node). The Output previews over its own real background instead.
const PREVIEW_BG: Record<string, [number, number, number, number]> = { black: [0, 0, 0, 1], white: [1, 1, 1, 1], checker: [0, 0, 0, 2] }
const previewBg = $<HTMLButtonElement>('previewBg')
function showPreviewBg() {
  // every frame (undo can change it): touch the DOM only when something differs
  const hide = !shown || shown.type === 'output/Output', text = `bg: ${shown?.flags.previewBg ?? 'black'}`
  if (previewBg.hidden !== hide) previewBg.hidden = hide
  if (previewBg.textContent !== text) previewBg.textContent = text
}
previewBg.onclick = () => {
  const names = Object.keys(PREVIEW_BG)
  shown.flags.previewBg = names[(names.indexOf(shown.flags.previewBg ?? 'black') + 1) % names.length]
  showPreviewBg()
  graph.changed()
}

// preview on/off, remembered per machine
let previewOn = true
try {
  previewOn = localStorage.getItem('av:preview') !== '0'
} catch {}
function setPreview(on: boolean) {
  previewOn = on
  $('previewBox').hidden = !on
  $('previewToggle').setAttribute('aria-pressed', String(on))
  try {
    localStorage.setItem('av:preview', on ? '1' : '0')
  } catch {}
}
setPreview(previewOn)
$('previewClose').onclick = () => setPreview(false)
$('previewToggle').onclick = () => setPreview(!previewOn)

const SHADER_CLOCK_WRAP = 4 * 3600
let last = performance.now(), frames = 0, fpsAt = last
function frame(now: number) {
  clock.dt = Math.min(0.1, (now - last) / 1000)
  clock.t += clock.dt
  // shaders get 32-bit time, which turns steppy after about a day: wrap it every 4 hours (one tiny jump each time)
  globals.uTime.value = clock.t % SHADER_CLOCK_WRAP
  last = now
  tickSnapshots()
  tickSetlist()
  step()
  drawSetlist()
  runLive() // meters, slider markers, labels, scrubber
  if (previewOn) {
    // hidden preview isn't rendered at all
    const t = previewTexture()
    showPreviewBg()
    if (t) blit(t, previewCtx, shown?.type === 'output/Output' ? shown.bg() : PREVIEW_BG[shown?.flags.previewBg] ?? PREVIEW_BG.black)
    else previewCtx.clearRect(0, 0, preview.width, preview.height)
  }
  if (++frames, now - fpsAt > 1000) {
    $('collapse').textContent = editorApi.collapseLabel()
    clock.fps = Math.round((frames * 1000) / (now - fpsAt))
    $('fps').textContent = `${clock.fps} fps` // the resolution is in its dropdown
    frames = 0
    fpsAt = now
  }
  requestAnimationFrame(frame)
}

// ---- scenes
let scenePath: string | null = null
const AUTOSAVE = 'av:last-session'
// the scene's name lives in the window's title bar, like any document app; macOS also shows the unsaved dot
let savedId = -1
let sceneName: string | null = null // a name for an unsaved scene (e.g. an example)
function syncTitle() {
  const edited = history.stateId() !== savedId
  const name = scenePath?.split(/[\\/]/).pop() ?? sceneName ?? 'Untitled'
  document.title = `${name}${edited && !isMac ? ' •' : ''} — PatchFlow`
  window.av.windowDoc(scenePath, edited)
}
const isMac = navigator.platform.startsWith('Mac')
const setScene = (p: string | null, name: string | null = null) => ((scenePath = p), (sceneName = name), (savedId = history.stateId()), syncTitle(), p && addRecent(p))
const syncRes = () => ($<HTMLSelectElement>('res').value = `${res.w}x${res.h}`)
// ---- undo / redo: a step is recorded shortly after any interaction settles (see history.ts)
const history = createHistory(graph, () => {
  $<HTMLButtonElement>('undo').disabled = !history.canUndo()
  $<HTMLButtonElement>('redo').disabled = !history.canRedo()
  syncTitle()
})
for (const ev of ['pointerup', 'keyup', 'change']) addEventListener(ev, history.soon, true)
graph.subscribe(history.soon) // node / wire / group changes from code paths too (menus, drops, paste…)
$('undo').onclick = () => history.undo()
$('redo').onclick = () => history.redo()
window.av.onMenu((cmd) => {
  if (cmd === 'undo') history.undo()
  else if (cmd === 'redo') history.redo()
  else editorApi[cmd]?.() // copy, paste, cut, duplicate, selectAll
})
const fitSoon = () => settled(() => editorApi.fit()) // after the editor has drawn and measured the new nodes

async function save(as = false) {
  const p = await window.av.saveScene(serialize(graph, { graph: withoutCue(graph), thumb: outputThumb(graph) }), as ? undefined : scenePath ?? undefined)
  if (p) setScene(p)
}
function openScene(r: { path: string; json: string }) {
  try {
    dropCue()
    load(graph, r.json)
    syncSnaps()
    history.reset()
    fitSoon()
    setScene(r.path)
    syncRes()
    return true
  } catch (e) {
    alert(`Could not open scene: ${e.message}`)
    return false
  }
}
async function open() {
  const r = await window.av.openScene()
  return !!r && openScene(r)
}

// ---- recent scenes (last 5, newest first)
const RECENT = 'av:recent'
const recent = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT)) ?? []
  } catch {
    return []
  }
}
const setRecent = (list: string[]) => {
  try {
    localStorage.setItem(RECENT, JSON.stringify(list.slice(0, 5)))
  } catch {}
}
const addRecent = (p: string) => setRecent([p, ...recent().filter((x) => x !== p)])

// ---- start panel: new / open / recent / examples
const welcome = $('welcome')
function showWelcome() {
  const list = $('w-recent')
  list.replaceChildren()
  for (const p of recent()) {
    const li = document.createElement('li'), b = document.createElement('button')
    const parts = p.split(/[\\/]/)
    b.innerHTML = '<span class="w-name"></span><span class="w-meta"></span>'
    b.children[0].textContent = parts.pop()
    b.children[1].textContent = parts.join('/').replace(/^\/Users\/[^/]+/, '~')
    b.onclick = async () => {
      const r = await window.av.readScene(p)
      if (!r) {
        setRecent(recent().filter((x) => x !== p))
        alert(`"${p.split(/[\\/]/).pop()}" has been moved or deleted, so it was removed from Recent.`)
        return showWelcome()
      }
      if (openScene(r)) hideWelcome()
    }
    li.append(b)
    list.append(li)
  }
  if (!list.children.length) list.innerHTML = '<li class="w-empty">Scenes you save or open appear here.</li>'
  welcome.hidden = false
  $('w-continue').focus()
}
const hideWelcome = () => (welcome.hidden = true)
EXAMPLES.forEach((ex) => {
  const li = document.createElement('li'), b = document.createElement('button')
  b.innerHTML = '<span class="w-name"></span><span class="w-meta"></span>'
  b.children[0].textContent = ex.title
  b.children[1].textContent = ex.blurb
  b.title = ex.blurb
  b.onclick = () => (hideWelcome(), openExample(ex))
  li.append(b)
  $('w-examples').append(li)
})
async function openExample(ex: (typeof EXAMPLES)[number]) {
  dropCue()
  buildExample(graph, ex)
  snapshots.fill(null)
  syncSnaps()
  await new Promise((r) => settled(r as () => void)) // let the editor draw (and measure) the nodes first
  await editorApi.arrange()
  history.reset()
  setScene(null, `${ex.title} (example)`) // untitled: Save asks where, so the example itself never changes
}
$('home').onclick = showWelcome
$('w-close').onclick = hideWelcome
$('w-continue').onclick = hideWelcome
$('w-new').onclick = () => (hideWelcome(), newScene())
$('w-open').onclick = async () => (await open()) && hideWelcome()
welcome.onclick = (e) => void (e.target === welcome && hideWelcome()) // click outside the card. void: an on* handler returning false cancels the click (the checkbox wouldn't toggle)
const startup = $<HTMLInputElement>('w-startup')
try {
  startup.checked = localStorage.getItem('av:welcome') !== 'off'
} catch {}
startup.onchange = () => {
  try {
    localStorage.setItem('av:welcome', startup.checked ? 'on' : 'off')
  } catch {}
}

/** A fresh scene: blank (New), or with the starter patch (first launch, so a new install shows something working). */
function newScene(withStarter = false) {
  dropCue()
  graph.clear()
  if (withStarter) starterPatch()
  snapshots.fill(null)
  syncSnaps()
  history.reset()
  setScene(null) // after the reset: a fresh scene is "saved" (no unsaved dot)
  fitSoon()
}

function starterPatch() {
  const add = (type: string, x: number, y: number) => {
    const n: any = createNode(type)
    n.pos = [x, y]
    graph.add(n)
    return n
  }
  const audio = add('audio/Audio In', 40, 60)
  const map = add('signal/Map', 380, 60)
  const shape = add('sources/Shape', 720, 60)
  const glow = add('effects/Glow', 1060, 60)
  const trails = add('effects/Trails', 1400, 60)
  const out = add('output/Output', 1740, 60)
  audio.connect(1, map, 0) // bass -> Map.in
  map.connect(0, shape, 0) // -> Shape.size (added to the slider value)
  shape.connect(0, glow, 0)
  glow.connect(0, trails, 0)
  trails.connect(0, out, 0)
  shape.w.shape.value = 'polygon'
  map.w.gain.value = 0.8
}

$('new').onclick = () => (history.stateId() === savedId || confirm('Start a new scene? Unsaved changes are lost.')) && newScene()
$('open').onclick = open
$('save').onclick = () => save()
$('saveAs').onclick = () => save(true)
initBundle()
initHelp()
$('helpBtn').onclick = showHelp
$('prefab').onclick = () => editorApi.savePrefab()
$('bundle').onclick = () => showBundle(serialize(graph, { graph: withoutCue(graph) }), (scenePath?.split(/[\\/]/).pop() ?? sceneName ?? 'Scene').replace(/\.(patchflow|avscene)$/i, ''))
$<HTMLSelectElement>('res').onchange = (e) => {
  const [w, h] = (e.target as HTMLSelectElement).value.split('x').map(Number)
  setResolution(w, h)
}

// toolbar: a group that wrapped to the start of a row drops its divider
new ResizeObserver(() => {
  let top = -1
  for (const g of document.querySelectorAll<HTMLElement>('#bar .grp')) {
    g.classList.toggle('row-start', top >= 0 && g.offsetTop > top)
    top = g.offsetTop
  }
}).observe($('bar'))

// ---- layout & view (the editor does the work; see editor/Editor.tsx)
$('arrange').onclick = () => editorApi.arrange()
$('collapse').onclick = () => (editorApi.toggleCollapse(), ($('collapse').textContent = editorApi.collapseLabel()))
$('group').onclick = () => editorApi.group()
$('ungroup').onclick = () => editorApi.ungroup()
$('fit').onclick = () => editorApi.fit()
$('zoomOut').onclick = () => editorApi.zoomOut()
$('zoomIn').onclick = () => editorApi.zoomIn()
$('zoom100').onclick = () => editorApi.zoom100()

// drag media files in from Finder (see editorApi.dropFile)
addEventListener('dragover', (e) => e.preventDefault())
addEventListener('drop', (e) => {
  e.preventDefault()
  for (const [i, f] of [...(e.dataTransfer?.files ?? [])].entries()) editorApi.dropFile(window.av.pathForFile(f), e.clientX + i * 40, e.clientY + i * 40)
})

// ---- snapshots (toolbar 1–8; keys 1–8 recall, Shift+1–8 store)
const snapButtons = [...document.querySelectorAll<HTMLButtonElement>('#snaps .snap')]
const syncSnaps = () => snapButtons.forEach((b, i) => {
  b.classList.toggle('has', !!snapshots[i])
  b.title = snapshots[i] ? `Snapshot ${i + 1}: click to recall · Shift-click to overwrite · Alt-click to clear` : `Empty: click to store the current look`
})
function snap(i: number, store: boolean) {
  if (store || !snapshots[i]) storeSnapshot(graph, i)
  else recallSnapshot(graph, i, Number($<HTMLSelectElement>('morph').value))
  snapButtons[i].classList.add('flash')
  setTimeout(() => snapButtons[i].classList.remove('flash'), 150)
  syncSnaps()
}
snapButtons.forEach((b, i) => (b.onclick = (e) => (e.altKey ? ((snapshots[i] = null), syncSnaps()) : snap(i, e.shiftKey))))
// phone remote: its snapshot pads recall like the toolbar (never store: an empty pad does nothing)
initRemote(graph, (i) => snap(i, false))
$('remote').onclick = showRemoteQR
// set list: whole scenes switched live, faded in on the outputs (see setlist.ts)
initSetlist(graph, {
  scenePath: () => scenePath,
  onLive: (path, snaps) => {
    loadSnapshots(snaps)
    syncSnaps()
    history.reset()
    setScene(path)
  },
  reset: () => {
    const clean = history.stateId() === savedId // a cue isn't an unsaved change
    history.reset()
    if (clean) savedId = history.stateId()
    syncTitle()
  }
})
onPhones((n) => ($('remote').textContent = n ? `Phone remote (${n})` : 'Phone remote'))
const lanDialog = $<HTMLDialogElement>('lan')
lanDialog.querySelector<HTMLButtonElement>('.w-x')!.onclick = () => lanDialog.close()
lanDialog.querySelector('a')!.onclick = (e) => {
  e.preventDefault() // the editor never navigates: copy the link instead (to paste into a browser or a message)
  const a = e.currentTarget as HTMLAnchorElement
  navigator.clipboard.writeText(a.href).then(() => ((a.textContent = 'link copied'), setTimeout(() => (a.textContent = a.href), 1500)), () => {})
}
// the same keys pressed in an output window (forwarded by the main process, which owns those windows' keys)
window.av.onOutputKey((_window, key) => {
  const m = /^(store|recall):([1-8])$/.exec(key)
  if (m) snap(Number(m[2]) - 1, m[1] === 'store')
})

addEventListener('keydown', (e) => {
  if (!welcome.hidden) return e.key === 'Escape' && hideWelcome() // the start panel owns the keyboard while open
  const typing = (e.target as HTMLElement).closest?.('input, textarea, select')
  const plain = !e.metaKey && !e.ctrlKey && !e.altKey && !typing
  if (plain && e.key.toLowerCase() === 'f') return editorApi.fit()
  if (plain && e.key.toLowerCase() === 'p') return setPreview(!previewOn)
  if (plain && e.key.toLowerCase() === 'b') return editorApi.toggleBypass()
  if (plain && (e.key === '?' || e.key === 'F1')) return e.preventDefault(), showHelp()
  const digit = /^Digit([1-8])$/.exec(e.code)
  if (digit && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) return snap(Number(digit[1]) - 1, e.shiftKey)
  if (!(e.metaKey || e.ctrlKey)) return
  if (e.key === 's') e.preventDefault(), save(e.shiftKey)
  if (e.key === 'o') e.preventDefault(), open()
})

// ---- boot
await Promise.all([loadDisplays(), refreshDevices().catch((e) => console.warn('devices:', e)), initMidi(graph)])
if (new URLSearchParams(location.search).has('selftest')) {
  selftest(graph, () => graph.step((n, e) => console.error(`${n.title}:`, e))) // every node, wired or not
} else {
  // last session is kept so a crash or accidental quit never loses the patch
  const saved = localStorage.getItem(AUTOSAVE)
  try {
    if (saved) load(graph, saved), syncRes(), syncSnaps()
    else newScene(true)
  } catch (e) {
    console.error('Could not restore the last session:', e)
    newScene(true)
  }
  fitSoon()
  history.reset() // the restored session is the starting point
  // the window title comes back too: which file it was, and whether it had unsaved changes
  const doc = (() => {
    try {
      return JSON.parse(localStorage.getItem(AUTOSAVE + ':doc')) ?? {}
    } catch {
      return {}
    }
  })()
  setScene(doc.path ?? null)
  if (doc.edited) (savedId = -1), syncTitle()
  const autosave = () => {
    localStorage.setItem(AUTOSAVE, serialize(graph, { graph: withoutCue(graph) }))
    localStorage.setItem(AUTOSAVE + ':doc', JSON.stringify({ path: scenePath, edited: history.stateId() !== savedId }))
  }
  setInterval(autosave, 5000)
  addEventListener('beforeunload', autosave)
  // GPU reset (driver hiccup, display change): three.js rebuilds everything if the context comes back; if it hasn't
  // within 3 s, save and let the main process reload the page and reopen the outputs
  let lost = 0
  glCanvas.addEventListener('webglcontextlost', () => (lost = window.setTimeout(() => (autosave(), window.av.gpuLost()), 3000)))
  glCanvas.addEventListener('webglcontextrestored', () => (clearTimeout(lost), console.warn('GPU context restored')))
  // back from a recovery: the outputs that were open come back on their screens, and no start panel
  const reopen = await window.av.takeReopen()
  for (const name of reopen) (graph.getNodeById(Number(name.split('-').pop())) as any)?.toggle?.()
  if (startup.checked && !reopen.length) showWelcome()
  // a scene double-clicked in Finder (or dropped on the Dock icon), at launch or later
  const openPath = async (p: string) => {
    const r = await window.av.readScene(p)
    if (!r) return alert(`Could not open "${p.split(/[\\/]/).pop()}": it isn't a PatchFlow scene, or it can't be read.`)
    if (openScene(r)) hideWelcome()
  }
  window.av.onOpenPath(openPath)
  const launchedWith = await window.av.takeOpenPath()
  if (launchedWith) openPath(launchedWith)
  requestAnimationFrame(frame)
}
