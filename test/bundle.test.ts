import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { bundleNames, relativeAssets, resolveAssets, scanAssets, writeBundle } from '../src/main/bundle'

const scene = (nodes: any[]) => JSON.stringify({ version: 2, graph: { nodes, links: [] } })
const props = (json: string) => JSON.parse(json).graph.nodes.map((n: any) => n.properties)

describe('scene bundles', () => {
  let tmp = ''
  afterAll(() => tmp && rm(tmp, { recursive: true, force: true }))

  it('names assets uniquely, case-insensitively', () => {
    const n = bundleNames([{ path: '/a/clip.mp4' }, { path: '/b/Clip.mp4' }, { path: '/c/clip.mp4' }, { path: '/d/frames', folder: true }, { path: '/e/car.gltf' }, { path: '/f/Heart+Candy.obj' }])
    expect([...n.values()]).toEqual(['assets/clip.mp4', 'assets/Clip-2.mp4', 'assets/clip-3.mp4', 'assets/frames', 'assets/car/car.gltf', 'assets/Heart+Candy/Heart+Candy.obj'])
  })

  it('makes bundle paths relative on save and absolute on open, leaving other paths alone', () => {
    const json = scene([{ properties: { path: '/x/show/assets/a.png' } }, { properties: { model: '/elsewhere/m.glb', svg: '' } }, { properties: { code: 'assets/not-a-path' } }])
    const saved = relativeAssets(json, '/x/show/show.patchflow')
    expect(props(saved)).toEqual([{ path: 'assets/a.png' }, { model: '/elsewhere/m.glb', svg: '' }, { code: 'assets/not-a-path' }])
    expect(props(resolveAssets(saved, '/moved/show/show.patchflow'))[0].path).toBe('/moved/show/assets/a.png')
    expect(resolveAssets('not json', '/x/s.patchflow')).toBe('not json') // the editor reports it, as before
  })

  it('copies files, sequences and a gltf with its buffer, rewrites paths, zips, and never overwrites', async () => {
    tmp = await mkdtemp(join(tmpdir(), 'pf-bundle-'))
    const src = join(tmp, 'src')
    await mkdir(join(src, 'seq'), { recursive: true })
    await writeFile(join(src, 'a.png'), 'png!')
    await writeFile(join(src, 'seq', '1.png'), '1')
    await writeFile(join(src, 'seq', '2.png'), '22')
    await writeFile(join(src, 'seq', 'notes.txt'), 'not an image')
    await writeFile(join(src, 'car.gltf'), JSON.stringify({ buffers: [{ uri: 'car.bin' }, { uri: 'data:,inline' }], images: [{ uri: '../outside.png' }] }))
    await writeFile(join(src, 'car.bin'), 'bin')
    // an OBJ as exported: mtllib names a file that isn't there, map_Kd points at the exporter's drive
    await mkdir(join(src, 'heart'))
    await writeFile(join(src, 'heart', 'Heart+Candy.obj'), 'mtllib Heart Candy.mtl\nv 0 0 0\n')
    await writeFile(join(src, 'heart', 'Heart+Candy.mtl'), 'newmtl a\nmap_Kd /Volumes/Main 4TB/x/tex.png\n')
    await writeFile(join(src, 'heart', 'tex.png'), 't')
    await writeFile(join(src, 'heart', 'Heart_BaseColor.png'), 'c')
    await writeFile(join(src, 'heart', 'Heart_Normal.png'), 'n')
    const json = scene([
      { title: 'Image', properties: { path: join(src, 'a.png') } },
      { title: 'Image 2', properties: { path: join(src, 'a.png') } },
      { title: 'Seq', properties: { path: join(src, 'seq') } },
      { title: '3D', properties: { model: join(src, 'car.gltf') } },
      { title: 'Video In', properties: { path: join(src, 'gone.mp4') } },
      { title: 'Heart', properties: { model: join(src, 'heart', 'Heart+Candy.obj') } }
    ])

    const scan = await scanAssets(json)
    expect(scan.map((a) => [a.nodes, a.files.length, a.size, a.missing])).toEqual([
      [['Image', 'Image 2'], 1, 4, false],
      [['Seq'], 2, 3, false],
      [['3D'], 2, (await stat(join(src, 'car.gltf'))).size + 3, false],
      [['Video In'], 0, 0, true],
      [['Heart'], 4, expect.any(Number), false]
    ])

    const dest = join(tmp, 'Show')
    const r = await writeBundle(json, dest, true)
    expect((await readdir(join(dest, 'assets'))).sort()).toEqual(['Heart+Candy', 'a.png', 'car', 'seq'])
    expect((await readdir(join(dest, 'assets', 'Heart+Candy'))).sort()).toEqual(['Heart+Candy.mtl', 'Heart+Candy.obj', 'Heart_BaseColor.png', 'tex.png'])
    expect((await readdir(join(dest, 'assets', 'seq'))).sort()).toEqual(['1.png', '2.png'])
    expect((await readdir(join(dest, 'assets', 'car'))).sort()).toEqual(['car.bin', 'car.gltf'])
    expect(props(await readFile(r.scene, 'utf8')).map((p: any) => p.path ?? p.model)).toEqual(['assets/a.png', 'assets/a.png', 'assets/seq', 'assets/car/car.gltf', join(src, 'gone.mp4'), 'assets/Heart+Candy/Heart+Candy.obj'])
    expect(r.zipSize).toBeGreaterThan(0)
    await expect(writeBundle(json, dest, false)).rejects.toThrow('already exists')
  })
})
