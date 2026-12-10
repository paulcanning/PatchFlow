// Other devices on the network: Output streams (WebRTC) and the phone remote. The server is in src/main/lan.ts;
// this side answers stream requests, applies the phone's moves, and shows the pairing QR codes.
import QRCode from 'qrcode'
import type { Graph } from './engine/graph'
import { applyRemote, remoteControls } from './engine/remote'
import { snapshots } from './snapshots'
import { setlistRemote, setlistState } from './setlist'

type Info = { base: string; key: string; offline: boolean }
let info: Promise<Info | { error: string }> | null = null
const lanInfo = () => (info ??= window.av.lanInfo())

// ---- streams: one canvas stream per Output, sent to every browser watching it
const streams = new Map<string, { stream: MediaStream; peers: Set<RTCPeerConnection> }>()

/** Offer (or with null, stop offering and drop the viewers of) Output `id`'s stream. */
export function shareStream(id: string, stream: MediaStream | null) {
  const old = streams.get(id)
  old?.peers.forEach((pc) => pc.close())
  streams.delete(id)
  if (stream) streams.set(id, { stream, peers: new Set() })
  else old?.stream.getTracks().forEach((t) => t.stop())
  if (stream) lanInfo() // start the server
}
export const viewers = (id: string) => streams.get(id)?.peers.size ?? 0

/**
 * WebRTC starts every call at a few hundred kbit/s and takes ~15 s to climb to full size (blurry 320x180 meanwhile).
 * On a local network it can start high: Chromium reads these x-google bitrates (kbit/s) from the viewer's offer.
 */
export function startFast(sdp: string) {
  const fast = 'x-google-start-bitrate=6000;x-google-min-bitrate=1500'
  for (const [, pt] of sdp.matchAll(/^a=rtpmap:(\d+) (?:VP8|VP9|H264|AV1)\/90000\r?$/gm)) {
    const fmtp = new RegExp(`^(a=fmtp:${pt} .*?)(\r?)$`, 'm')
    sdp = fmtp.test(sdp) ? sdp.replace(fmtp, `$1;${fast}$2`) : sdp.replace(new RegExp(`^(a=rtpmap:${pt} .*?)(\r?)$`, 'm'), `$1$2\na=fmtp:${pt} ${fast}$2`)
  }
  return sdp
}

window.av.onLanOffer(async (req, output, sdp) => {
  const s = streams.get(output)
  if (!s) return window.av.lanAnswer(req, { error: 'This Output isn’t streaming. Turn on “stream” on the Output node.' })
  const pc = new RTCPeerConnection()
  try {
    await pc.setRemoteDescription({ type: 'offer', sdp: startFast(sdp) })
    const t = pc.getTransceivers()[0]
    t.direction = 'sendonly'
    await t.sender.replaceTrack(s.stream.getVideoTracks()[0])
    await pc.setLocalDescription(await pc.createAnswer())
    await new Promise<void>((r) => {
      if (pc.iceGatheringState === 'complete') return r()
      pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r()
      setTimeout(r, 1500)
    })
    // visuals need far more than WebRTC's video-call default bitrate, and smooth motion over sharp still frames
    const p = t.sender.getParameters()
    if (p.encodings?.[0]) (p.encodings[0].maxBitrate = 12e6), (p.encodings[0].maxFramerate = 60)
    ;(p as any).degradationPreference = 'maintain-framerate'
    await t.sender.setParameters(p).catch(() => {})
    s.peers.add(pc)
    pc.onconnectionstatechange = () => ['failed', 'closed'].includes(pc.connectionState) && (s.peers.delete(pc), pc.close())
    window.av.lanAnswer(req, { sdp: pc.localDescription!.sdp })
  } catch (e) {
    pc.close()
    window.av.lanAnswer(req, { error: `Couldn’t start the stream: ${e?.message ?? e}` })
  }
})

// ---- phone remote
let phones = 0
const phoneListeners = new Set<(n: number) => void>()
window.av.onLanPhones((n) => ((phones = n), phoneListeners.forEach((f) => f(n))))

/** Keep the phones' controls in sync with the patch, and apply what they send. Call once at startup. */
export function initRemote(graph: Graph, recall: (i: number) => void) {
  window.av.onLanSet((id, value) => {
    const snap = /^snap:([0-7])$/.exec(id)
    if (snap) snapshots[Number(snap[1])] && recall(Number(snap[1]))
    else if (!setlistRemote(id)) applyRemote(graph, id, value)
  })
  // a few times a second: cheap, and the main process only forwards it to phones when something changed
  setInterval(() => phones && window.av.lanState(JSON.stringify({ controls: remoteControls(graph), snaps: snapshots.map((s) => !!s), setlist: setlistState() })), 100)
}

// ---- pairing: the QR dialog
const dialog = () => document.getElementById('lan') as HTMLDialogElement
export async function showQR(title: string, path: string, hint: string) {
  const d = dialog()
  d.querySelector('h2')!.textContent = title
  d.querySelector<HTMLElement>('.lan-hint')!.textContent = hint
  const img = d.querySelector('img')!, link = d.querySelector('a')!, warn = d.querySelector<HTMLElement>('.lan-warn')!
  img.hidden = true
  link.textContent = 'starting…'
  warn.textContent = ''
  if (!d.open) d.showModal()
  const i = await lanInfo()
  if ('error' in i) return (link.textContent = ''), (warn.textContent = `Couldn’t start the network server: ${i.error}`)
  const url = `${i.base}${path}${path.includes('?') ? '&' : '?'}k=${i.key}`
  img.src = await QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: '#000', light: '#fff' } })
  img.hidden = false
  link.href = url
  link.textContent = url
  if (i.offline) warn.textContent = 'This Mac isn’t on a network (Wi-Fi or Ethernet), so other devices can’t reach it yet.'
}
export const showRemoteQR = () =>
  showQR('Phone remote', '/remote', 'Scan with your phone’s camera (same Wi-Fi as this Mac). To put a control on the remote, right-click it and choose “Show on phone remote”.')
export const onPhones = (f: (n: number) => void) => (phoneListeners.add(f), f(phones))
