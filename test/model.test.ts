import * as THREE from 'three'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { describe, expect, it } from 'vitest'
import { COLOUR_TEXTURE, modelGeometry, modelTexture } from '../src/renderer/engine/model'

// two triangles far from the origin, in two OBJ objects (two meshes)
const OBJ = `
o a
v 10 10 10
v 12 10 10
v 10 12 10
f 1 2 3
o b
v 10 10 14
v 12 10 14
v 10 12 14
vt 0 0
vt 1 0
vt 0 1
f 4/1 5/2 6/3
`

describe('modelGeometry', () => {
  it('merges every mesh, centres it and scales it to radius 1', () => {
    const g = modelGeometry(new OBJLoader().parse(OBJ))
    expect(g.attributes.position.count).toBe(6) // both triangles
    g.computeBoundingBox()
    const c = g.boundingBox.getCenter(new THREE.Vector3())
    expect(c.length()).toBeLessThan(1e-6)
    expect(g.boundingSphere.radius).toBeCloseTo(1, 5)
  })
  it('always has normals and uvs (made up when the file has none)', () => {
    const g = modelGeometry(new OBJLoader().parse(OBJ))
    expect(g.attributes.normal.count).toBe(6)
    expect(g.attributes.uv.count).toBe(6)
  })
  it("applies each mesh's transform", () => {
    const root = new THREE.Group()
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))
    b.position.x = 9 // two boxes 9 apart: the merged model is 10 wide, so each box ends up ~0.2 across
    root.add(a, b)
    const g = modelGeometry(root)
    g.computeBoundingBox()
    expect(g.boundingBox.max.x - g.boundingBox.min.x).toBeGreaterThan(1.9)
    expect(g.index).toBeNull()
  })
  it('accepts a bare geometry (STL) and rejects a file with no meshes', () => {
    expect(modelGeometry(new THREE.TorusGeometry(5, 1)).boundingSphere.radius).toBeCloseTo(1, 5)
    expect(() => modelGeometry(new THREE.Group())).toThrow('no meshes')
  })
})

describe('modelTexture', () => {
  it("uses a glTF material's own colour texture", async () => {
    const map = new THREE.Texture(), root = new THREE.Group()
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map })))
    expect(await modelTexture(root, null, 'media://local/x', [])).toBe(map)
  })
  it('finds a colour map beside the model by name, and nothing when there is none', async () => {
    const names = ['Heart Candy_Heart Candy_BaseColor.png', 'wood_albedo.jpg', 'Rock-Base_Colour.png', 'brick_diffuse.png']
    expect(names.every((n) => COLOUR_TEXTURE.test(n))).toBe(true)
    expect(['x_Normal.png', 'x_Roughness.png', 'x_Metallic.png', 'Height.png'].some((n) => COLOUR_TEXTURE.test(n))).toBe(false)
    expect(await modelTexture(new THREE.Group(), null, 'media://local/x', ['/m/x_Normal.png'])).toBeNull()
  })
})
