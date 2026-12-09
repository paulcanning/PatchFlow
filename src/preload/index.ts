import { contextBridge, ipcRenderer, webUtils } from 'electron'

const api = {
  displays: (): Promise<{ id: number; label: string }[]> => ipcRenderer.invoke('displays'),
  captureSources: (): Promise<{ id: string; name: string }[]> => ipcRenderer.invoke('capture:sources'),
  mediaAccess: (kind: 'microphone' | 'camera'): Promise<boolean> => ipcRenderer.invoke('media:access', kind),
  capturePermission: (): Promise<string> => ipcRenderer.invoke('capture:permission'),
  pickFile: (kind: 'audio' | 'video' | 'image' | 'text' | 'model' | 'svg' | 'isf'): Promise<string | null> => ipcRenderer.invoke('file:pick', kind),
  listImages: (path: string): Promise<string[] | null> => ipcRenderer.invoke('dir:images', path),
  saveScene: (json: string, path?: string): Promise<string | null> => ipcRenderer.invoke('scene:save', json, path),
  openScene: (): Promise<{ path: string; json: string } | null> => ipcRenderer.invoke('scene:open'),
  bundleScan: (json: string): Promise<{ path: string; nodes: string[]; files: string[]; size: number; folder: boolean; missing: boolean }[]> => ipcRenderer.invoke('bundle:scan', json),
  bundleSave: (json: string, name: string, zip: boolean): Promise<{ dir: string; scene: string; zip?: string; zipSize: number } | { error: string } | null> => ipcRenderer.invoke('bundle:save', json, name, zip),
  reveal: (path: string) => ipcRenderer.send('bundle:reveal', path),
  prefabList: (): Promise<{ name: string; path: string }[]> => ipcRenderer.invoke('prefab:list'),
  prefabSave: (json: string, name: string): Promise<string | null> => ipcRenderer.invoke('prefab:save', json, name),
  prefabReveal: () => ipcRenderer.send('prefab:reveal'),
  readScene: (path: string): Promise<{ path: string; json: string } | null> => ipcRenderer.invoke('scene:read', path),
  selftestDone: (errors: string[]) => ipcRenderer.send('selftest:done', errors),
  recStart: (ext: string): Promise<string> => ipcRenderer.invoke('rec:start', ext),
  syphonStart: (name: string): Promise<string | null> => ipcRenderer.invoke('syphon:start', name),
  syphonFrame: (name: string, data: ArrayBuffer, w: number, h: number) => ipcRenderer.send('syphon:frame', name, data, w, h),
  syphonStop: (name: string) => ipcRenderer.invoke('syphon:stop', name),
  recChunk: (path: string, data: ArrayBuffer) => ipcRenderer.send('rec:chunk', path, data),
  recStop: (path: string): Promise<void> => ipcRenderer.invoke('rec:stop', path),
  pathForFile: (f: File) => webUtils.getPathForFile(f),
  openExternal: (url: string) => ipcRenderer.send('open:url', url),
  windowDoc: (path: string | null, edited: boolean) => ipcRenderer.send('window:doc', path, edited),
  onMenu: (cb: (cmd: string) => void) => ipcRenderer.on('menu', (_e, cmd: string) => cb(cmd)),
  takeOpenPath: (): Promise<string | null> => ipcRenderer.invoke('open:pending'),
  onOpenPath: (cb: (path: string) => void) => ipcRenderer.on('open-path', (_e, path: string) => cb(path)),
  lanInfo: (): Promise<{ base: string; key: string; offline: boolean } | { error: string }> => ipcRenderer.invoke('lan:info'),
  lanState: (json: string) => ipcRenderer.send('lan:state', json),
  lanAnswer: (id: number, r: { sdp?: string; error?: string }) => ipcRenderer.send('lan:answer', id, r),
  onLanOffer: (cb: (id: number, output: string, sdp: string) => void) => ipcRenderer.on('lan:offer', (_e, id: number, output: string, sdp: string) => cb(id, output, sdp)),
  onLanSet: (cb: (id: string, value: unknown) => void) => ipcRenderer.on('lan:set', (_e, id: string, value: unknown) => cb(id, value)),
  onLanPhones: (cb: (n: number) => void) => ipcRenderer.on('lan:phones', (_e, n: number) => cb(n)),
  gpuLost: () => ipcRenderer.send('gpu:lost'),
  takeReopen: (): Promise<string[]> => ipcRenderer.invoke('outputs:reopen'),
  onOutputKey: (cb: (window: string, key: string) => void) => ipcRenderer.on('output:key', (_e, window: string, key: string) => cb(window, key))
}
export type AvApi = typeof api

contextBridge.exposeInMainWorld('av', api)
