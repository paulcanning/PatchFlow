import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, Menu, net, powerSaveBlocker, protocol, screen, session, shell, systemPreferences } from 'electron'
import { createWriteStream, mkdirSync, type WriteStream } from 'node:fs'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { relativeAssets, resolveAssets, scanAssets, SEQ_EXT, writeBundle } from './bundle'
import { createLan } from './lan'

const selftest = process.argv.includes('--selftest')
const isMac = process.platform === 'darwin'

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// streams to other devices: offer this machine's real LAN address, not a hidden mDNS name some phones can't resolve
app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns')

// Scenes opened from Finder (double-click, Open With, dropped on the Dock icon). At launch this fires before the
// editor exists, so the path waits until the editor asks for it.
let mainWin: BrowserWindow | null = null
let editorReady = false
let pendingOpen: string | null = null
app.on('open-file', (e, path) => {
  e.preventDefault()
  if (mainWin && editorReady) mainWin.webContents.send('open-path', path), mainWin.show(), mainWin.focus()
  else pendingOpen = path
})
// Recovery: when the editor page crashes or loses its GPU, it's reloaded (the autosave brings the patch back) and the
// output windows that were open are reopened, so an unattended show comes back by itself.
let reopen: string[] = []
const recoveries: number[] = []
ipcMain.handle('outputs:reopen', () => reopen.splice(0))
ipcMain.handle('open:pending', () => {
  editorReady = true
  const p = pendingOpen
  pendingOpen = null
  return p
})
protocol.registerSchemesAsPrivileged([
  { scheme: 'media', privileges: { stream: true, supportFetchAPI: true, corsEnabled: true, secure: true } }
])

const MEDIA_FILTERS = {
  audio: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'mp4', 'mov', 'webm'] }],
  video: [{ name: 'Video', extensions: ['mp4', 'webm', 'mov', 'm4v', 'mkv'] }],
  image: [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg'] }],
  text: [{ name: 'Text', extensions: ['txt', 'md', 'lrc', 'srt', 'vtt'] }],
  model: [{ name: '3D model', extensions: ['glb', 'gltf', 'obj', 'stl'] }],
  svg: [{ name: 'SVG', extensions: ['svg'] }],
  isf: [{ name: 'ISF shader', extensions: ['fs', 'isf', 'frag'] }]
}
// scenes are .patchflow; .avscene (the earlier name, same format) still opens
const SAVE_FILTERS = [{ name: 'PatchFlow scene', extensions: ['patchflow'] }]
const OPEN_FILTERS = [{ name: 'PatchFlow scene', extensions: ['patchflow', 'avscene'] }]

function displays() {
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: `Display ${i + 1} (${d.size.width}x${d.size.height})`
  }))
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 1000,
    show: !selftest,
    backgroundColor: '#151515',
    webPreferences: { preload: join(__dirname, '../preload/index.js'), backgroundThrottling: false }
  })
  mainWin = win
  win.webContents.on('did-start-navigation', (d) => d.isMainFrame && !d.isSameDocument && (editorReady = false)) // reloading: wait to be asked again
  win.on('closed', () => ((mainWin = null), (editorReady = false)))

  // Output windows: the renderer calls window.open('', '_blank', 'display=<id>,fs=0|1').
  const pending: { display: number; fs: boolean }[] = []
  win.webContents.setWindowOpenHandler(({ features }) => {
    const f = Object.fromEntries(features.split(',').map((kv) => kv.split('=')))
    pending.push({ display: Number(f.display), fs: f.fs === '1' })
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: 960,
        height: 540,
        backgroundColor: '#000',
        autoHideMenuBar: true,
        title: 'AV Output',
        webPreferences: { backgroundThrottling: false }
      }
    }
  })
  const outputs = new Map<BrowserWindow, string>() // output window → its frame name (av-output-<node id>)
  // while any output is open the display never sleeps: a WebGL picture, unlike a playing video, doesn't keep it awake
  let awake: number | null = null
  const syncAwake = () => {
    if (outputs.size && awake === null) awake = powerSaveBlocker.start('prevent-display-sleep')
    else if (!outputs.size && awake !== null) powerSaveBlocker.stop(awake), (awake = null)
  }
  const recover = (why: string) => {
    const now = Date.now()
    while (recoveries.length && now - recoveries[0] > 60000) recoveries.shift()
    if (recoveries.length >= 3 || win.isDestroyed()) return console.error(`not recovering again (${why}): 3 times in the last minute`)
    recoveries.push(now)
    console.error(`recovering: ${why}`)
    reopen = [...outputs.values()]
    win.webContents.reload()
  }
  ipcMain.removeAllListeners('gpu:lost')
  ipcMain.on('gpu:lost', () => recover('the GPU context was lost and did not come back'))
  win.webContents.on('render-process-gone', (_e, d) => d.reason !== 'clean-exit' && recover(`the editor page stopped (${d.reason})`))
  win.webContents.on('did-create-window', (child, { frameName }) => {
    outputs.set(child, frameName)
    syncAwake()
    child.on('closed', () => (outputs.delete(child), syncAwake()))
    // always leave fullscreen before closing, or macOS can keep the menu bar / dock hidden
    child.on('close', () => {
      if (isMac && child.isSimpleFullScreen()) child.setSimpleFullScreen(false)
      else if (child.isFullScreen()) child.setFullScreen(false)
    })
    // keys are handled here, not in the page, so they work even if the editor page has reloaded
    child.webContents.on('before-input-event', (e, input) => {
      if (input.type !== 'keyDown' || input.meta || input.control || input.alt) return
      const digit = /^Digit([1-8])$/.exec(input.code)
      if (input.key === 'Escape') e.preventDefault(), child.close()
      else if (digit) e.preventDefault(), win.webContents.send('output:key', frameName, `${input.shift ? 'store' : 'recall'}:${digit[1]}`) // snapshots mid-show
      else if (input.key.toLowerCase() === 'f') e.preventDefault(), win.webContents.send('output:key', frameName, 'f')
    })
    const req = pending.shift()
    if (!req) return
    const d = screen.getAllDisplays().find((d) => d.id === req.display) ?? screen.getPrimaryDisplay()
    if (!req.fs) child.setPosition(d.bounds.x + 40, d.bounds.y + 40)
    else {
      child.setBounds(d.bounds)
      // simpleFullScreen avoids macOS's animated Spaces fullscreen and stays on the chosen display
      if (isMac) child.setSimpleFullScreen(true)
      else child.setFullScreen(true)
    }
    // so F / Esc work without a click first: focusing the window alone leaves its page without keyboard focus
    setTimeout(() => {
      if (child.isDestroyed()) return
      child.focus()
      child.webContents.focus()
    }, 150)
  })
  // an editor reload (dev hot-reload, Cmd+R) loses its handle on open outputs: close them rather than leave frozen windows
  win.webContents.on('did-start-navigation', (e: any) => {
    if (e.isMainFrame && !e.isSameDocument) for (const o of outputs.keys()) o.close()
  })
  // a file dropped on a window must never replace the editor (or an output) with a bare media player
  // (reloads to the same page, i.e. dev hot-reload, still go through: Electron reports those as navigations too)
  const page = (u: string) => u.split(/[?#]/)[0]
  const stayPut = (wc: Electron.WebContents) => wc.on('will-navigate', (e, url) => page(url) !== page(wc.getURL()) && e.preventDefault())
  stayPut(win.webContents)
  win.webContents.on('did-create-window', (child) => stayPut(child.webContents))
  win.on('closed', () => app.quit())

  // Edit menu: in a text box these keys do the usual text thing; anywhere else they act on nodes in the editor.
  // (Menu shortcuts are caught before the page sees the key, so this is the one place they can be handled.)
  const edit = (cmd: string, native: 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll' | null) => async () => {
    const wc = win.webContents
    const typing = await wc.executeJavaScript("!!document.activeElement?.closest?.('input, textarea, select, [contenteditable=true]')").catch(() => false)
    if (typing && native) wc[native]()
    else wc.send('menu', cmd)
  }
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(isMac ? [{ role: 'appMenu' as const }] : []),
      {
        label: 'Edit',
        submenu: [
          { label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: edit('undo', 'undo') },
          { label: 'Redo', accelerator: 'Shift+CmdOrCtrl+Z', click: edit('redo', 'redo') },
          { label: 'Redo ', accelerator: 'CmdOrCtrl+Y', click: edit('redo', 'redo'), visible: false },
          { type: 'separator' },
          { label: 'Cut', accelerator: 'CmdOrCtrl+X', click: edit('cut', 'cut') },
          { label: 'Copy', accelerator: 'CmdOrCtrl+C', click: edit('copy', 'copy') },
          { label: 'Paste', accelerator: 'CmdOrCtrl+V', click: edit('paste', 'paste') },
          { label: 'Duplicate', accelerator: 'CmdOrCtrl+D', click: edit('duplicate', null) },
          { label: 'Select All', accelerator: 'CmdOrCtrl+A', click: edit('selectAll', 'selectAll') }
        ]
      },
      { role: 'viewMenu' },
      { role: 'windowMenu' }
    ])
  )

  const query = selftest ? `?selftest=1&tmp=${encodeURIComponent(app.getPath('temp'))}` : '' // tmp: where the selftest may write files
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL + query)
  else win.loadFile(join(__dirname, '../renderer/index.html'), { search: query })
}

app.whenReady().then(async () => {
  // the packaged app gets its icon from the bundle; in development show it in the Dock too
  if (isMac && !app.isPackaged) app.dock?.setIcon(join(__dirname, '../../build/icon.png'))
  // Local media files are served as media://local/<encoded absolute path>
  protocol.handle('media', async (req) => {
    const path = decodeURIComponent(new URL(req.url).pathname.slice(1))
    const size = (await stat(path).catch(() => null))?.size
    if (size === undefined) return new Response('not found', { status: 404 }) // moved / deleted: the node says it can't read it
    const res = await net.fetch(pathToFileURL(path).toString(), { headers: req.headers })
    const headers = new Headers(res.headers)
    headers.set('Access-Control-Allow-Origin', '*') // keeps WebGL textures from media:// untainted
    if (!res.ok) return new Response(res.body, { status: res.status, headers })
    // net.fetch(file://) slices ranges but omits length / range headers; <audio>/<video> need them for duration and seeking
    headers.set('Accept-Ranges', 'bytes')
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') ?? '')
    if (!m) return headers.set('Content-Length', String(size)), new Response(res.body, { status: 200, headers })
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])) // "bytes=-N" means the last N bytes
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
    headers.set('Content-Length', String(end - start + 1))
    return new Response(res.body, { status: 206, headers })
  })

  const allowed = new Set(['media', 'display-capture', 'fullscreen', 'window-management', 'midi', 'midiSysex'])
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(allowed.has(perm)))
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => allowed.has(perm))
  // macOS asks for microphone / camera only when a node is about to use one (never at launch)
  ipcMain.handle('media:access', async (_e, kind: 'microphone' | 'camera') =>
    !isMac || systemPreferences.getMediaAccessStatus(kind) === 'granted' || (await systemPreferences.askForMediaAccess(kind))
  )

  ipcMain.handle('displays', () => displays())
  // window frame: the scene's file (macOS proxy icon) and the unsaved-changes dot in the close button
  ipcMain.on('window:doc', (e, path: string | null, edited: boolean) => {
    const w = BrowserWindow.fromWebContents(e.sender)
    // macOS only (title-bar proxy icon, unsaved dot); the methods don't exist on Windows
    if (isMac) w?.setRepresentedFilename(path ?? ''), w?.setDocumentEdited(edited)
  })
  // Syphon (macOS): each Output can publish its frames for Resolume / OBS / MadMapper… to pick up
  const syphons = new Map<string, any>()
  ipcMain.handle('syphon:start', (_e, name: string) => {
    if (!isMac) return 'Syphon is macOS only'
    try {
      const { SyphonOpenGLServer } = require('node-syphon')
      syphons.get(name)?.dispose()
      syphons.set(name, new SyphonOpenGLServer(name))
      return null
    } catch (e) {
      return String(e?.message ?? e)
    }
  })
  ipcMain.on('syphon:frame', (_e, name: string, data: ArrayBuffer, w: number, h: number) =>
    syphons.get(name)?.publishImageData(new Uint8ClampedArray(data), { x: 0, y: 0, width: w, height: h }, { width: w, height: h }, false, 'GL_TEXTURE_2D') // not flipped: WebGL reads rows bottom-up, as GL textures are stored
  )
  ipcMain.handle('syphon:stop', (_e, name: string) => (syphons.get(name)?.dispose(), syphons.delete(name)))
  // recordings: streamed to disk a second at a time (a long set never sits in memory)
  const recs = new Map<string, WriteStream>()
  ipcMain.handle('rec:start', (_e, ext: string) => {
    const dir = join(app.getPath('videos'), 'AV Recordings')
    mkdirSync(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/T/, ' ').replace(/:/g, '.').slice(0, 19)
    const path = join(dir, `AV ${stamp}.${ext}`)
    recs.set(path, createWriteStream(path))
    return path
  })
  ipcMain.on('rec:chunk', (_e, path: string, data: ArrayBuffer) => recs.get(path)?.write(Buffer.from(data)))
  ipcMain.handle('rec:stop', (_e, path: string) => new Promise((done) => (recs.get(path) ? recs.get(path).end(done) : done(null), recs.delete(path))))
  // screens and app windows Video In can capture (macOS asks for Screen Recording permission on first use)
  // getDisplayMedia (Audio In's 'system audio'): the main screen plus the computer's sound. Only the sound is kept.
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, cb) => {
    const [screen] = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
    cb(screen ? { video: screen, audio: 'loopback' } : {})
  })
  ipcMain.handle('capture:permission', () => (isMac ? systemPreferences.getMediaAccessStatus('screen') : 'granted'))
  ipcMain.handle('capture:sources', async () =>
    (await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 0, height: 0 } })).map((s) => ({ id: s.id, name: s.name }))
  )
  ipcMain.handle('file:pick', async (_e, kind: keyof typeof MEDIA_FILTERS) => {
    // 'All files' as a second choice: a file the filter greys out is never a dead end (the node reports if it can't play it)
    // images: a folder can be picked too (an image sequence; macOS lets one dialog choose either)
    const r = await dialog.showOpenDialog({ properties: kind === 'image' ? ['openFile', 'openDirectory'] : ['openFile'], filters: [...MEDIA_FILTERS[kind], { name: 'All files', extensions: ['*'] }] })
    return r.canceled ? null : r.filePaths[0]
  })
  // image sequence: a folder's images in natural order (frame2 before frame10); null if it isn't a folder
  ipcMain.handle('dir:images', async (_e, path: string) => {
    if (!(await stat(path).catch(() => null))?.isDirectory()) return null
    const names = (await readdir(path)).filter((n) => !n.startsWith('.') && SEQ_EXT.has(extname(n).slice(1).toLowerCase()))
    return names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((n) => join(path, n))
  })
  ipcMain.handle('scene:save', async (_e, json: string, path?: string) => {
    if (!path) {
      const r = await dialog.showSaveDialog({ defaultPath: join(app.getPath('documents'), 'scene.patchflow'), filters: SAVE_FILTERS })
      if (r.canceled || !r.filePath) return null
      path = r.filePath
    }
    await writeFile(path, relativeAssets(json, path), 'utf8')
    return path
  })
  // prefabs: scene files in Documents/PatchFlow/Prefabs, listed in the editor's right-click menu
  const prefabDir = join(app.getPath('documents'), 'PatchFlow', 'Prefabs')
  ipcMain.handle('prefab:list', async () =>
    (await readdir(prefabDir).catch(() => [] as string[]))
      .filter((n) => /\.patchflow$/i.test(n) && !n.startsWith('.'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((n) => ({ name: n.replace(/\.patchflow$/i, ''), path: join(prefabDir, n) }))
  )
  ipcMain.handle('prefab:save', async (_e, json: string, name: string) => {
    await mkdir(prefabDir, { recursive: true })
    const r = await dialog.showSaveDialog({ title: 'Save prefab', buttonLabel: 'Save Prefab', defaultPath: join(prefabDir, `${name.replace(/[\\/:*?"<>|]/g, '-')}.patchflow`), filters: SAVE_FILTERS })
    if (r.canceled || !r.filePath) return null
    await writeFile(r.filePath, relativeAssets(json, r.filePath), 'utf8')
    return r.filePath
  })
  ipcMain.on('prefab:reveal', () => void mkdir(prefabDir, { recursive: true }).then(() => shell.openPath(prefabDir)))
  // scene bundle: the scene + its media in one folder (and a .zip), see bundle.ts
  ipcMain.handle('bundle:scan', (_e, json: string) => scanAssets(json))
  ipcMain.handle('bundle:save', async (_e, json: string, name: string, zip: boolean) => {
    const r = await dialog.showSaveDialog({ title: 'Save scene bundle', buttonLabel: 'Save Bundle', defaultPath: join(app.getPath('documents'), name.replace(/[\\/:*?"<>|]/g, '-')) })
    if (r.canceled || !r.filePath) return null
    return writeBundle(json, r.filePath.replace(/\.(patchflow|zip)$/i, ''), zip).catch((e) => ({ error: String(e?.message ?? e) }))
  })
  ipcMain.on('bundle:reveal', (_e, path: string) => shell.showItemInFolder(path))
  // links in the help open in the browser; only web links (never file: or app protocols)
  ipcMain.on('open:url', (_e, url: string) => /^https?:\/\//i.test(String(url)) && shell.openExternal(url))
  // open a recent scene by path (scene files only; the start panel lists them)
  ipcMain.handle('scene:read', async (_e, path: string) => {
    if (!/\.(patchflow|avscene)$/i.test(path)) return null
    try {
      return { path, json: resolveAssets(await readFile(path, 'utf8'), path) }
    } catch {
      return null // moved or deleted
    }
  })
  ipcMain.handle('scene:open', async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: OPEN_FILTERS, defaultPath: app.getPath('documents') })
    if (r.canceled) return null
    return { path: r.filePaths[0], json: resolveAssets(await readFile(r.filePaths[0], 'utf8'), r.filePaths[0]) }
  })
  // Local network: Output streams for browsers and the phone remote (src/main/lan.ts). Starts on first use.
  const offers = new Map<number, (r: { sdp?: string; error?: string }) => void>()
  let offerId = 0
  const lan = createLan({
    offer: (output, sdp) =>
      new Promise((resolve) => {
        if (!mainWin) return resolve({ error: 'PatchFlow is closed' })
        const id = ++offerId
        offers.set(id, resolve)
        mainWin.webContents.send('lan:offer', id, output, sdp)
        setTimeout(() => offers.delete(id) && resolve({ error: 'PatchFlow didn’t answer. Retrying…' }), 10000)
      }),
    set: (id, value) => mainWin?.webContents.send('lan:set', id, value),
    phones: (n) => mainWin?.webContents.send('lan:phones', n)
  })
  ipcMain.on('lan:answer', (_e, id: number, r) => (offers.get(id)?.(r), offers.delete(id)))
  ipcMain.handle('lan:info', () => lan.start().catch((e) => ({ error: String(e?.message ?? e) })))
  ipcMain.on('lan:state', (_e, json: string) => lan.setState(json))
  ipcMain.on('selftest:done', (_e, errors: string[]) => {
    console.log(errors.length ? `SELFTEST FAILED\n${errors.join('\n')}` : 'SELFTEST OK')
    app.exit(errors.length ? 1 : 0)
  })

  createWindow()
})
