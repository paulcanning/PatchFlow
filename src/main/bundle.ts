// Scene bundles: the scene plus every media file it uses, copied into one folder (and optionally zipped), so it opens
// on another computer. Inside a bundle, media paths are relative ("assets/clip.mp4") to the scene file.
import { execFile } from 'node:child_process'
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, sep } from 'node:path'
import { promisify } from 'node:util'

/** Node properties holding a media file's path (Image / Video In / Audio In: path, 3D Object: model, Curve: svg). */
const ASSET_KEYS = ['path', 'model', 'svg']
export const SEQ_EXT = new Set(['png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp'])

export interface Asset {
  path: string
  nodes: string[] // titles of the nodes using it
  files: string[] // what gets copied: the file, a sequence folder's images, or a .gltf / .obj and the files it uses
  size: number
  folder: boolean
  missing: boolean
}

/** Change every media path in a scene's JSON. */
export function mapAssets(json: string, fn: (p: string) => string) {
  const d = JSON.parse(json)
  for (const n of d.graph?.nodes ?? []) for (const k of ASSET_KEYS) if (typeof n.properties?.[k] === 'string' && n.properties[k]) n.properties[k] = fn(n.properties[k])
  return JSON.stringify(d)
}

/** Opening: a bundle's relative paths become absolute, next to the scene file. Not a scene: left as is (the editor reports it). */
export function resolveAssets(json: string, scenePath: string) {
  try {
    return mapAssets(json, (p) => (isAbsolute(p) ? p : join(dirname(scenePath), p)))
  } catch {
    return json
  }
}

/** Saving: files inside the scene's own assets folder stay relative, so a bundle that's edited and saved stays a bundle. */
export function relativeAssets(json: string, scenePath: string) {
  const dir = dirname(scenePath)
  try {
    return mapAssets(json, (p) => (p.startsWith(join(dir, 'assets') + sep) ? relative(dir, p).split(sep).join('/') : p))
  } catch {
    return json
  }
}

/** Where each asset goes in the bundle: assets/<name>, names made unique (case-insensitively, for macOS / Windows). */
export function bundleNames(assets: { path: string; folder?: boolean }[]) {
  const used = new Set<string>(), names = new Map<string, string>()
  for (const a of assets) {
    const own = /\.(gltf|obj)$/i.test(a.path) // gets its own folder: its .bin / .mtl / textures sit next to it
    const base = basename(a.path), ext = a.folder || own ? '' : extname(base), stem = own ? base.slice(0, base.lastIndexOf('.')) : base.slice(0, base.length - ext.length)
    let name = stem + ext
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${stem}-${i}${ext}`
    used.add(name.toLowerCase())
    names.set(a.path, own ? `assets/${name}/${base}` : `assets/${name}`)
  }
  return names
}

/** The files a .gltf points to (buffers, textures) that sit in or below its folder. */
async function gltfFiles(path: string) {
  try {
    const g = JSON.parse(await readFile(path, 'utf8'))
    return [...(g.buffers ?? []), ...(g.images ?? [])]
      .map((x) => x.uri)
      .filter((u) => typeof u === 'string' && !u.startsWith('data:'))
      .map((u) => join(dirname(path), decodeURIComponent(u)))
      .filter((f) => !relative(dirname(path), f).startsWith('..'))
  } catch {
    return []
  }
}

/** An OBJ's .mtl (as named inside it, or named like the .obj) and its colour texture: what the 3D Object loads
 * (src/renderer/engine/model.ts). Textures are looked up by file name in the OBJ's folder, as exporters often write
 * paths from their own machine. */
async function objFiles(path: string) {
  const dir = dirname(path), exists = (f: string) => stat(f).then((s) => s.isFile(), () => false)
  const named = /^\s*mtllib\s+(.+?)\s*$/m.exec(await readFile(path, 'utf8').catch(() => ''))?.[1]
  const mtls: string[] = []
  for (const n of [named, basename(path).replace(/\.obj$/i, '.mtl')]) if (n && (await exists(join(dir, n))) && !mtls.includes(join(dir, n))) mtls.push(join(dir, n))
  const textures = new Set<string>()
  for (const m of mtls)
    for (const [, p] of (await readFile(m, 'utf8')).matchAll(/^\s*map_Kd\s+(.+?)\s*$/gim)) {
      const f = join(dir, p.split(/[\\/]/).pop()) // shortcut: assumes no -options before the file name; the colour-name match below backs it up
      if (await exists(f)) textures.add(f)
    }
  for (const n of await readdir(dir)) if (/base.?colou?r|albedo|diffuse/i.test(n) && SEQ_EXT.has(extname(n).slice(1).toLowerCase())) textures.add(join(dir, n))
  return [...mtls, ...textures]
}

export async function scanAssets(json: string): Promise<Asset[]> {
  const titles = new Map<string, string[]>()
  for (const n of JSON.parse(json).graph?.nodes ?? [])
    for (const k of ASSET_KEYS) if (typeof n.properties?.[k] === 'string' && n.properties[k]) titles.set(n.properties[k], [...(titles.get(n.properties[k]) ?? []), n.title ?? n.type])
  return Promise.all(
    [...titles].map(async ([path, nodes]) => {
      const s = await stat(path).catch(() => null)
      if (!s) return { path, nodes, files: [], size: 0, folder: false, missing: true }
      const folder = s.isDirectory()
      const files = folder
        ? (await readdir(path)).filter((n) => !n.startsWith('.') && SEQ_EXT.has(extname(n).slice(1).toLowerCase())).map((n) => join(path, n))
        : /\.gltf$/i.test(path) ? [path, ...(await gltfFiles(path))] : /\.obj$/i.test(path) ? [path, ...(await objFiles(path))] : [path]
      const sizes = await Promise.all(files.map((f) => stat(f).then((x) => x.size, () => -1)))
      const ok = files.filter((_, i) => sizes[i] >= 0) // a .gltf's missing texture is skipped, not fatal
      return { path, nodes, files: ok, size: sizes.reduce((a, b) => a + Math.max(b, 0), 0), folder, missing: false }
    })
  )
}

const run = promisify(execFile)
async function zipFolder(dir: string, out: string) {
  if (process.platform === 'darwin') await run('ditto', ['-c', '-k', '--keepParent', dir, out]) // built in, handles files over 4 GB
  else if (process.platform === 'win32') await run('tar', ['-a', '-c', '-f', out, '-C', dirname(dir), basename(dir)]) // Windows 10+ bsdtar
  else await run('zip', ['-r', '-q', out, basename(dir)], { cwd: dirname(dir) })
}

/** Write <dest>/<name>.patchflow + <dest>/assets/…, and <dest>.zip if asked. Never overwrites anything. */
export async function writeBundle(json: string, dest: string, zip: boolean) {
  const zipPath = zip ? dest + '.zip' : undefined
  for (const p of [dest, zipPath]) if (p && (await stat(p).catch(() => null))) throw new Error(`"${basename(p)}" already exists there. Choose another name.`)
  const assets = (await scanAssets(json)).filter((a) => !a.missing)
  const names = bundleNames(assets)
  await mkdir(join(dest, 'assets'), { recursive: true })
  for (const a of assets) {
    const to = join(dest, names.get(a.path))
    for (const f of a.files) {
      const t = a.folder ? join(to, basename(f)) : f === a.path ? to : join(dirname(to), relative(dirname(a.path), f))
      await mkdir(dirname(t), { recursive: true })
      await copyFile(f, t)
    }
  }
  const scene = join(dest, basename(dest) + '.patchflow')
  await writeFile(scene, mapAssets(json, (p) => names.get(p) ?? p), 'utf8') // missing files keep their old path
  if (zipPath) await zipFolder(dest, zipPath)
  return { dir: dest, scene, zip: zipPath, zipSize: zipPath ? (await stat(zipPath)).size : 0 }
}
