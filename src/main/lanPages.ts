// Pages served to other devices on the network (see lan.ts). Plain HTML + JS, no build step. Their scripts avoid
// backticks and "${" so they can live inside these template strings.

const HEAD = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#111">`

/** Watch an Output: WebRTC video, tap for fullscreen, reconnects on its own. URL: /view?k=<key>&o=<output id> */
export const VIEW_PAGE = `${HEAD}<title>PatchFlow</title>
<style>
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  video { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #000; }
  #msg { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); max-width: 80vw; color: #aaa; text-align: center;
         font: 16px/1.5 -apple-system, system-ui, sans-serif; pointer-events: none; }
  body.idle { cursor: none; }
</style></head><body>
<video id="v" autoplay muted playsinline></video>
<div id="msg">Connecting to PatchFlow…</div>
<script>
const q = new URLSearchParams(location.search), v = document.getElementById('v'), msg = document.getElementById('msg')
const say = (t) => (msg.textContent = t, msg.style.display = t ? '' : 'none')
let pc = null, retry = 0
async function connect() {
  clearTimeout(retry)
  if (pc) pc.close()
  pc = new RTCPeerConnection()
  const me = pc
  pc.addTransceiver('video', { direction: 'recvonly' })
  pc.ontrack = (e) => { v.srcObject = e.streams[0] || new MediaStream([e.track]); v.play().catch(() => {}) }
  pc.onconnectionstatechange = () => {
    if (me !== pc) return
    if (pc.connectionState === 'connected') say('')
    if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') { say('Lost the stream. Reconnecting…'); retry = setTimeout(connect, 2000) }
  }
  try {
    await pc.setLocalDescription(await pc.createOffer())
    await new Promise((r) => { if (pc.iceGatheringState === 'complete') r(); pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r(); setTimeout(r, 1500) })
    const res = await fetch('/offer?k=' + encodeURIComponent(q.get('k')) + '&o=' + encodeURIComponent(q.get('o')), { method: 'POST', body: JSON.stringify({ sdp: pc.localDescription.sdp }) })
    if (res.status === 403) return say('This link has expired. Scan the QR code in PatchFlow again.')
    const a = await res.json()
    if (a.error) { say(a.error); retry = setTimeout(connect, 3000); return }
    await pc.setRemoteDescription({ type: 'answer', sdp: a.sdp })
  } catch (e) {
    say('Can’t reach PatchFlow. Retrying…'); retry = setTimeout(connect, 3000)
  }
}
connect()
// watchdog: the picture stopped (PatchFlow quit, stream switched off and on, Wi-Fi blip) → reconnect without waiting
// for WebRTC's own timeout. PatchFlow sends frames continuously while anyone watches, so no frames = broken.
let frames = 0, seen = 0, stalls = 0
if (v.requestVideoFrameCallback) {
  const tick = () => { frames++; v.requestVideoFrameCallback(tick) }
  v.requestVideoFrameCallback(tick)
  setInterval(() => {
    const live = pc && pc.connectionState === 'connected'
    stalls = live && frames === seen ? stalls + 1 : 0
    seen = frames
    if (stalls >= 2) { stalls = 0; say('Lost the stream. Reconnecting…'); connect() }
  }, 1000)
}
// tap / click: fullscreen (iPhone Safari only lets the video itself go fullscreen)
document.addEventListener('click', () => {
  const el = document.documentElement
  if (document.fullscreenElement || document.webkitFullscreenElement) return
  if (el.requestFullscreen) el.requestFullscreen().catch(() => v.webkitEnterFullscreen && v.webkitEnterFullscreen())
  else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
  else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen()
})
let idle = 0
addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2000) })
</script></body></html>`

/** The phone remote: the controls marked "Show on phone remote" in PatchFlow, the 8 snapshot pads and the set list. URL: /remote?k=<key> */
export const REMOTE_PAGE = `${HEAD}<title>PatchFlow remote</title>
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html, body { margin: 0; background: #111; color: #ddd; font: 15px/1.4 -apple-system, system-ui, sans-serif; overscroll-behavior: none; }
  body { padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 40px max(12px, env(safe-area-inset-left)); user-select: none; -webkit-user-select: none; }
  header { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; font-weight: 600; }
  #dot { width: 10px; height: 10px; border-radius: 50%; background: #c44; }
  #dot.on { background: #4c8; }
  #status { color: #888; font-weight: 400; font-size: 13px; }
  h2 { margin: 18px 0 8px; font-size: 13px; font-weight: 600; color: #8a9bb8; text-transform: uppercase; letter-spacing: .05em; }
  .pads { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  button { font: inherit; color: #eee; background: #2a2a2a; border: 1px solid #3a3a3a; border-radius: 10px; min-height: 56px; touch-action: manipulation; }
  button:active, button.flash { background: #4a6a98; }
  button.on { background: #3d5c8a; border-color: #6af; }
  button:disabled { opacity: .35; }
  .slider { position: relative; height: 56px; border-radius: 10px; background: #222; border: 1px solid #3a3a3a; overflow: hidden; touch-action: none; margin-bottom: 8px; }
  .slider .fill { position: absolute; inset: 0 auto 0 0; background: #3d5c8a; }
  .slider span { position: absolute; inset: 0; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; pointer-events: none; }
  .row { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; margin-bottom: 8px; }
  select { width: 100%; min-height: 48px; font: inherit; color: #eee; background: #2a2a2a; border: 1px solid #3a3a3a; border-radius: 10px; padding: 0 10px; margin-bottom: 8px; }
  label.combo { display: block; color: #aaa; font-size: 13px; margin-bottom: 4px; }
  #empty { color: #888; line-height: 1.6; }
  #scenes { display: grid; gap: 8px; }
  #scenes button { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 0 14px; text-align: left; border-width: 2px; }
  #scenes button.live { border-color: #E69F00; }
  #scenes button.cued { border-style: dashed; border-color: #56B4E9; }
  #scenes small { font-size: 12px; font-weight: 700; letter-spacing: .04em; white-space: nowrap; }
  #go { width: 100%; margin-top: 8px; font-weight: 700; background: #56B4E9; color: #111; border-color: #56B4E9; }
  #go:disabled { background: #2a2a2a; color: #eee; border-color: #3a3a3a; }
  #auto { width: 100%; margin-top: 8px; }
</style></head><body>
<header><div id="dot"></div>PatchFlow remote <span id="status">connecting…</span></header>
<div id="setlist" hidden><h2>Set list</h2><div id="scenes"></div><button id="go" disabled>Go</button><button id="auto">Auto</button></div>
<h2>Snapshots</h2><div class="pads" id="pads"></div>
<div id="controls"></div>
<script>
const key = new URLSearchParams(location.search).get('k')
const $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
let layout = '', touching = new Map(), widgets = new Map()
// one request in flight per control; the newest value wins
const out = new Map(), busy = new Set()
function send(id, value) {
  touching.set(id, Date.now())
  out.set(id, value)
  if (busy.has(id)) return
  busy.add(id)
  const v = out.get(id); out.delete(id)
  fetch('/set?k=' + encodeURIComponent(key), { method: 'POST', body: JSON.stringify({ id: id, value: v }) })
    .catch(() => {}).finally(() => { busy.delete(id); if (out.has(id)) send(id, out.get(id)) })
}
const fmt = (c, v) => c.step >= 1 ? String(Math.round(v)) : Math.abs(c.max - c.min) > 20 ? v.toFixed(1) : v.toFixed(2)
function slider(c) {
  const box = el('div', 'slider'), fill = el('div', 'fill'), txt = el('span')
  const name = el('b', '', c.name), val = el('em', '')
  txt.append(name, val); box.append(fill, txt)
  const show = (v) => { fill.style.width = Math.max(0, Math.min(1, (v - c.min) / (c.max - c.min))) * 100 + '%'; val.textContent = fmt(c, v) }
  // drag anywhere: relative, so touching the slider never makes the value jump
  let startX = 0, startV = 0
  box.onpointerdown = (e) => { box.setPointerCapture(e.pointerId); startX = e.clientX; startV = c.value }
  box.onpointermove = (e) => {
    if (!box.hasPointerCapture(e.pointerId)) return
    let v = startV + (e.clientX - startX) / box.clientWidth * (c.max - c.min)
    v = Math.max(c.min, Math.min(c.max, v))
    if (c.step) v = Math.round(v / c.step) * c.step
    c.value = v; show(v); send(c.id, v)
  }
  show(c.value)
  return { node: box, update: (x) => { c.value = x.value; show(x.value) } }
}
// set list: tap a scene to cue it, tap it again (or Go) to fade it in
function renderSetlist(s) {
  $('setlist').hidden = !s || !s.items.length
  if (!s) return
  const list = $('scenes'); list.textContent = ''
  s.items.forEach((name, i) => {
    const state = i === s.cued ? (s.fading ? '▶ FADING IN' : '◆ CUED') : i === s.live ? '● LIVE' : ''
    const b = el('button', i === s.cued ? 'cued' : i === s.live ? 'live' : '')
    b.append(el('span', '', (i + 1) + '. ' + name), el('small', '', state))
    b.onclick = () => send('setlist:cue:' + i, 1)
    list.append(b)
  })
  const go = $('go')
  go.disabled = s.cued < 0 || s.fading
  go.textContent = s.fading ? 'Fading…' : s.cued >= 0 ? 'Go: ' + s.items[s.cued] : 'Go (cue a scene first)'
  go.onclick = () => send('setlist:go', 1)
  const a = $('auto')
  a.classList.toggle('on', s.auto)
  a.textContent = s.auto ? 'Auto: on' + (s.left ? ' · ' + (s.left.startsWith('waiting') ? s.left : 'next in ' + s.left) : '') : 'Auto: off (tap to play the list in order)'
  a.onclick = () => send('setlist:auto', 1)
}
function render(state) {
  renderSetlist(state.setlist)
  const pads = $('pads')
  if (pads.children.length !== 8) for (let i = 0; i < 8; i++) { const b = el('button', '', String(i + 1)); b.onclick = () => send('snap:' + i, 1); pads.append(b) }
  state.snaps.forEach((has, i) => (pads.children[i].disabled = !has))
  const shape = JSON.stringify(state.controls.map((c) => [c.id, c.type, c.min, c.max, c.values]))
  if (shape !== layout) {
    layout = shape
    widgets.clear()
    const root = $('controls'); root.textContent = ''
    if (!state.controls.length) root.append(Object.assign(el('div'), { id: 'empty', innerHTML: 'No controls yet.<br>In PatchFlow, right-click a slider, switch, button or dropdown and choose <b>Show on phone remote</b>.' }))
    let group = null, row = null
    for (const c of state.controls) {
      if (c.node !== group) { group = c.node; root.append(el('h2', '', group)); row = null }
      let w
      if (c.type === 'slider') { w = slider(c); root.append(w.node); row = null; widgets.set(c.id, w); continue }
      if (c.type === 'combo') {
        const s = el('select'); c.values.forEach((v) => s.append(Object.assign(el('option', '', v), { value: v })))
        s.value = c.value; s.onchange = () => send(c.id, s.value)
        root.append(el('label', 'combo', c.name), s); row = null
        widgets.set(c.id, { update: (x) => { if (document.activeElement !== s) s.value = x.value } }); continue
      }
      if (!row) { row = el('div', 'row'); root.append(row) }
      const b = el('button', '', c.name)
      if (c.type === 'toggle') { b.classList.toggle('on', !!c.value); b.onclick = () => { c.value = !c.value; b.classList.toggle('on', c.value); send(c.id, c.value) } }
      else b.onclick = () => { b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 150); send(c.id, 1) }
      row.append(b)
      widgets.set(c.id, { update: (x) => { if (c.type === 'toggle') { c.value = x.value; b.classList.toggle('on', !!x.value) } else b.textContent = x.name } })
    }
  }
  // values from PatchFlow (MIDI, LFO-free sliders, the editor…), except a control the phone is moving right now
  for (const c of state.controls) if (Date.now() - (touching.get(c.id) || 0) > 600) widgets.get(c.id)?.update(c)
}
function listen() {
  const es = new EventSource('/events?k=' + encodeURIComponent(key))
  es.onopen = () => { $('dot').className = 'on'; $('status').textContent = '' }
  es.onmessage = (e) => render(JSON.parse(e.data))
  es.onerror = async () => {
    $('dot').className = ''; $('status').textContent = 'reconnecting…'
    const r = await fetch('/remote?k=' + encodeURIComponent(key), { method: 'HEAD' }).catch(() => null)
    if (r && r.status === 403) { es.close(); $('status').textContent = 'link expired: scan the QR code in PatchFlow again' }
  }
}
listen()
</script></body></html>`
