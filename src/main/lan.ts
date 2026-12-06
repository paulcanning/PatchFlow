// Local-network server: Output streams for browsers (WebRTC) and the phone remote. No Electron imports, so it can be
// unit-tested (test/lan.test.ts). Every request needs the session key that's in the QR code's link.
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'
import { REMOTE_PAGE, VIEW_PAGE } from './lanPages'

export type LanHooks = {
  /** a browser wants Output `output`'s stream: return PatchFlow's WebRTC answer (or why not) */
  offer(output: string, sdp: string): Promise<{ sdp?: string; error?: string }>
  /** the phone moved control `id` */
  set(id: string, value: unknown): void
  /** phones connected to the remote right now */
  phones(n: number): void
}

/** This machine's address on the local network (Wi-Fi / Ethernet), for links other devices can open. */
export function lanAddress() {
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) => (list ?? []).map((a) => ({ name, ...a })))
  const v4 = all.filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
  return (v4.find((a) => /^(en|eth|wl)/.test(a.name)) ?? v4[0])?.address ?? null
}

export function createLan(hooks: LanHooks, port = 8090) {
  // shortcut: a new key each launch, so old QR codes stop working after a restart; persist it if people want bookmarks
  const key = randomBytes(12).toString('base64url')
  const phones = new Set<ServerResponse>()
  let state = '{"controls":[],"snaps":[]}'
  const keyOk = (k: string | null) => !!k && k.length === key.length && timingSafeEqual(Buffer.from(k), Buffer.from(key))
  const readJson = (req: IncomingMessage) =>
    new Promise<any>((resolve, reject) => {
      let s = ''
      req.on('data', (c) => ((s += c), s.length > 100_000 && (req.destroy(), reject(new Error('too big')))))
      req.on('end', () => {
        try {
          resolve(JSON.parse(s))
        } catch (e) {
          reject(e)
        }
      })
    })
  const send = (res: ServerResponse, status: number, type: string, body: string) => res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body)

  const server = createServer(async (req, res) => {
    const u = new URL(req.url ?? '/', 'http://x')
    if (!keyOk(u.searchParams.get('k'))) return send(res, 403, 'text/plain; charset=utf-8', 'This link has expired. Scan the QR code in PatchFlow again.')
    try {
      switch (`${req.method} ${u.pathname}`) {
        case 'GET /view':
          return send(res, 200, 'text/html; charset=utf-8', VIEW_PAGE)
        case 'GET /remote':
          return send(res, 200, 'text/html; charset=utf-8', REMOTE_PAGE)
        case 'POST /offer': {
          const { sdp } = await readJson(req)
          return send(res, 200, 'application/json', JSON.stringify(await hooks.offer(u.searchParams.get('o') ?? '', String(sdp))))
        }
        case 'POST /set': {
          const { id, value } = await readJson(req)
          hooks.set(String(id), value)
          return send(res, 204, 'text/plain', '')
        }
        case 'GET /events': {
          // Server-sent events: the current controls now, then every change
          res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
          res.write(`data: ${state}\n\n`)
          phones.add(res)
          hooks.phones(phones.size)
          const ping = setInterval(() => res.write(':\n\n'), 15000) // keeps Wi-Fi routers from dropping an idle connection
          req.on('close', () => (clearInterval(ping), phones.delete(res), hooks.phones(phones.size)))
          return
        }
        default:
          return send(res, 404, 'text/plain', 'not found')
      }
    } catch {
      if (!res.headersSent) send(res, 400, 'text/plain', 'bad request')
    }
  })

  let listening: Promise<number> | null = null
  /** Start (once) and return the links' base and key. Port 8090, or any free port if that's taken. */
  async function start() {
    listening ??= new Promise<number>((resolve, reject) => {
      const tryPort = (p: number) => {
        server.once('error', (e: any) => (e.code === 'EADDRINUSE' && p ? tryPort(0) : reject(e)))
        server.listen(p, '0.0.0.0', () => resolve((server.address() as any).port))
      }
      tryPort(port)
    })
    const p = await listening
    const ip = lanAddress()
    return { base: `http://${ip ?? '127.0.0.1'}:${p}`, key, offline: !ip }
  }

  return {
    start,
    /** the phone remote's controls and snapshot pads (JSON), pushed to every connected phone when it changes */
    setState(json: string) {
      if (json === state) return
      state = json
      for (const res of phones) res.write(`data: ${json}\n\n`)
    },
    close: () => (phones.forEach((r) => r.end()), server.close())
  }
}
