import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// 3D models for the 3D Object node: glTF / GLB, OBJ, STL. Every mesh in the file is merged into one geometry,
// centred and scaled to radius 1 (the built-in shapes' size), with normals and uvs, so copies, displace, bands,
// materials and the map input all work on it.
// The model's colour texture comes along (see modelTexture), but only one for the whole model.
// shortcut: other material settings, extra textures (normal, roughness…), animation and skinning are dropped, and
// Draco / meshopt-compressed glTF isn't decoded. Add those if models need them.

export const MODEL_EXTENSIONS = ['glb', 'gltf', 'obj', 'stl']

/** Merge every mesh under `root` (or a single geometry) into one centred geometry of radius 1. */
export function modelGeometry(src: THREE.Object3D | THREE.BufferGeometry): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const add = (g: THREE.BufferGeometry, m?: THREE.Matrix4) => {
    let p = g.clone()
    if (m) p.applyMatrix4(m)
    if (!p.attributes.position) return
    if (!p.attributes.normal) p.computeVertexNormals() // smooth while still indexed
    p = p.index ? p.toNonIndexed() : p // all parts alike, so they can merge
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', p.attributes.position)
    out.setAttribute('normal', p.attributes.normal)
    out.setAttribute('uv', p.attributes.uv ?? new THREE.Float32BufferAttribute(new Float32Array(p.attributes.position.count * 2), 2))
    parts.push(out)
  }
  if (src instanceof THREE.BufferGeometry) add(src)
  else {
    src.updateMatrixWorld(true)
    src.traverse((o: any) => o.isMesh && o.geometry && add(o.geometry, o.matrixWorld))
  }
  if (!parts.length) throw new Error('no meshes in the file')
  // the same attribute layout everywhere (e.g. 2-component uvs), or merging fails
  const geo = parts.length === 1 ? parts[0] : mergeGeometries(parts, false)
  if (!geo) throw new Error("the file's meshes can't be combined")
  geo.computeBoundingBox()
  const c = geo.boundingBox.getCenter(new THREE.Vector3())
  geo.translate(-c.x, -c.y, -c.z)
  geo.computeBoundingSphere()
  const r = geo.boundingSphere.radius || 1
  geo.scale(1 / r, 1 / r, 1 / r)
  geo.computeBoundingSphere()
  return geo
}

/** A colour texture's name: base colour / albedo / diffuse, as texture packs (and Substance exports) name them. */
export const COLOUR_TEXTURE = /base.?colou?r|albedo|diffuse/i

const loadTexture = async (url: string) => {
  const t = await new THREE.TextureLoader().loadAsync(url)
  t.premultiplyAlpha = true // the 3D Object shader expects premultiplied colour, like every other image here
  return t
}

const base = (p: string) => p.split(/[\\/]/).pop()
const isAbsolute = (p: string) => /^([\\/]|[a-z]:[\\/])/i.test(p)
/** The first of these that loads, or null. */
async function first<T>(tries: (() => Promise<T>)[]) {
  for (const t of tries) {
    try {
      return await t()
    } catch {}
  }
  return null
}

/**
 * The model's colour texture: a glTF material's own, or an OBJ's .mtl `map_Kd`, else an image beside the model
 * named like a colour map (an OBJ whose .mtl is missing, a texture pack's loose files). null = none, use the node's colour.
 * Exported files often point at the exporting machine (`map_Kd /Volumes/…/x.png`) or name the .mtl differently from
 * the file that ships, so each lookup also tries the same file name in the model's own folder.
 * objName: the OBJ's file name; siblings: the image files in the model's folder.
 */
export async function modelTexture(obj: THREE.Object3D | null, objText: string | null, dirUrl: string, siblings: string[], objName = '') {
  let own: THREE.Texture | null = null
  obj?.traverse((o: any) => (own ??= (Array.isArray(o.material) ? o.material[0] : o.material)?.map ?? null))
  if (own) return own
  const inDir = (name: string) => dirUrl + encodeURIComponent(name)
  const fetchText = async (url: string) => {
    const r = await fetch(url)
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.text()
  }
  const mtlName = objText && /^\s*mtllib\s+(.+?)\s*$/m.exec(objText)?.[1]
  const mtl = objText ? await first([mtlName, objName.replace(/\.obj$/i, '.mtl')].filter(Boolean).map((n) => () => fetchText(inDir(n)))) : null
  if (mtl) {
    const mc: any = new MTLLoader().parse(mtl, '')
    const kd = Object.values<any>(mc.materialsInfo).find((m) => m.map_kd)?.map_kd
    const url: string | undefined = kd && mc.getTextureParams(kd, {}).url
    const tex = url && (await first([() => loadTexture(isAbsolute(url) ? 'media://local/' + encodeURIComponent(url) : inDir(url)), () => loadTexture(inDir(base(url)))]))
    if (tex) return tex
  }
  const file = siblings.find((f) => COLOUR_TEXTURE.test(base(f)))
  return file ? first([() => loadTexture('media://local/' + encodeURIComponent(file))]) : null
}

/**
 * Fetch and parse a model file (url = its media:// address; dirUrl = its folder's, for a .gltf's external files and an
 * OBJ's .mtl). The texture is null for STL (no texture coordinates) or when the model has none.
 */
export async function loadModel(url: string, ext: string, dirUrl: string, siblings: string[] = [], name = ''): Promise<{ geo: THREE.BufferGeometry; tex: THREE.Texture | null }> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (ext === 'stl') return { geo: modelGeometry(new STLLoader().parse(await res.arrayBuffer())), tex: null }
  if (ext === 'obj') {
    const text = await res.text(), obj = new OBJLoader().parse(text)
    return { geo: modelGeometry(obj), tex: await modelTexture(null, text, dirUrl, siblings, name) }
  }
  const scene = (await new GLTFLoader().parseAsync(await res.arrayBuffer(), dirUrl)).scene
  return { geo: modelGeometry(scene), tex: await modelTexture(scene, null, dirUrl, siblings) }
}
