// Shapes made as one continuous skin, for things a box, ball or cone cannot describe.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, type MeshPhongMaterial, type Object3D, Vector3 } from 'three'
import { Mesh, put, v3 } from './kit'

/**
 * A skin over a grid: `at(u, v)` gives the point for u and v from 0 to 1. For a solid
 * faced outwards, u runs anticlockwise seen from above and v runs upwards.
 */
export function surface(parent: Object3D, m: MeshPhongMaterial, nu: number, nv: number, at: (u: number, v: number) => Vector3, closed = false) {
  const position = new Float32Array((nu + 1) * (nv + 1) * 3), index: number[] = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = at(closed && i === nu ? 0 : i / nu, j / nv)
    position.set([p.x, p.y, p.z], (j * (nu + 1) + i) * 3)
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1
    index.push(a, b, c, b, d, c)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  if (closed) {
    // both sides of the seam share one direction, so no line shows
    const n = g.getAttribute('normal'), a = v3()
    for (let j = 0; j <= nv; j++) {
      const l = j * (nu + 1), r = l + nu
      a.set(n.getX(l) + n.getX(r), n.getY(l) + n.getY(r), n.getZ(l) + n.getZ(r)).normalize()
      n.setXYZ(l, a.x, a.y, a.z); n.setXYZ(r, a.x, a.y, a.z)
    }
  }
  return put(parent, new Mesh(g, m))
}

/** A round body along a path whose thickness changes on the way: horns, pointed hats, tails. */
export function taper(parent: Object3D, m: MeshPhongMaterial, path: Vector3[], radius: (t: number) => number, sides = 32, along = 40) {
  const curve = new CatmullRomCurve3(path), frames = curve.computeFrenetFrames(along, false)
  return surface(parent, m, sides, along, (u, t) => {
    const i = Math.round(t * along), a = u * Math.PI * 2, r = radius(t)
    return curve.getPointAt(t).addScaledVector(frames.normals[i]!, Math.cos(a) * r).addScaledVector(frames.binormals[i]!, Math.sin(a) * r)
  }, true)
}

/** A flat band along a path, `side` being the direction across it. */
export function ribbon(parent: Object3D, m: MeshPhongMaterial, path: Vector3[], width: (t: number) => number, side: (t: number) => Vector3, along = 40) {
  const curve = new CatmullRomCurve3(path)
  return surface(parent, m, along, 2, (t, v) => curve.getPointAt(t).addScaledVector(side(t), (v - .5) * width(t)))
}

/** A cut stone: a flat table, sloping facets and a point, each face catching light on its own. */
export function gem(parent: Object3D, m: MeshPhongMaterial, x: number, y: number, z: number, w: number, h: number, sides = 8) {
  const rows = [[0, .45], [.55, .38], [1, 0], [0, -.5]] as const
  const ringAt = (k: number, i: number) => { const [r, d] = rows[k]!, a = (i + .5) / sides * Math.PI * 2; return v3(Math.sin(a) * r * w, Math.cos(a) * r * h, d * Math.min(w, h)) }
  const out: number[] = []
  const tri = (...p: Vector3[]) => { for (const q of p) out.push(q.x, q.y, q.z) }
  for (let i = 0; i < sides; i++) {
    tri(v3(0, 0, .45 * Math.min(w, h)), ringAt(1, i + 1), ringAt(1, i))
    tri(ringAt(1, i), ringAt(1, i + 1), ringAt(2, i))
    tri(ringAt(1, i + 1), ringAt(2, i + 1), ringAt(2, i))
    tri(ringAt(2, i), ringAt(2, i + 1), v3(0, 0, -.5 * Math.min(w, h)))
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(out), 3))
  g.computeVertexNormals()
  // faces must point out of the stone
  const n = g.getAttribute('normal'), pos = g.getAttribute('position')
  for (let i = 0; i < n.count; i += 3) {
    if (n.getX(i) * pos.getX(i + 1) + n.getY(i) * pos.getY(i + 1) + n.getZ(i) * pos.getZ(i + 1) >= 0) continue
    const b = v3().fromBufferAttribute(pos, i + 1), c = v3().fromBufferAttribute(pos, i + 2)
    pos.setXYZ(i + 1, c.x, c.y, c.z); pos.setXYZ(i + 2, b.x, b.y, b.z)
  }
  g.computeVertexNormals()
  return put(parent, new Mesh(g, m), x, y, z)
}
export { Vector3 }
