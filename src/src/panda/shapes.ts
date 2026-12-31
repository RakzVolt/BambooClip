// Geometry and painting helpers. The head is one smooth surface described by `headPoint`,
// so eyes, nose, mouth and blush can all be placed exactly on it.
import { BufferGeometry, CapsuleGeometry, CatmullRomCurve3, SphereGeometry, Vector3 } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const dirOf = (x: number, y: number, z: number) => v3(x, y, z).normalize()
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function weld(g: BufferGeometry, reshape: (p: Vector3) => void) {
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  const m = mergeVertices(g, 1e-4)
  const pos = m.getAttribute('position'), p = v3()
  for (let i = 0; i < pos.count; i++) {
    reshape(p.fromBufferAttribute(pos, i))
    pos.setXYZ(i, p.x, p.y, p.z)
  }
  m.computeVertexNormals()
  g.dispose()
  return m
}

/** A sphere reshaped by a function of the direction from its centre. */
export const blob = (shape: (d: Vector3) => Vector3, w = 48, h = 36) => weld(new SphereGeometry(1, w, h), p => p.copy(shape(p.normalize())))

export const ball = (a: number, b: number, c: number, w = 32, h = 24) => blob(d => v3(d.x * a, d.y * b, d.z * c), w, h)

/** A rounded tube along a curve, with its radius given along the way. */
export function limb(points: Vector3[], radius: (t: number) => number, radial = 32, along = 24) {
  const curve = new CatmullRomCurve3(points)
  const frames = curve.computeFrenetFrames(along, false)
  return weld(new CapsuleGeometry(1, 1, 10, radial, along), p => {
    const t = Math.min(1, Math.max(0, p.y + .5))
    const cap = p.y - Math.min(.5, Math.max(-.5, p.y))
    const i = Math.round(t * along), r = radius(t)
    const { x, z } = p
    p.copy(curve.getPointAt(t))
      .addScaledVector(frames.binormals[i]!, x * r)
      .addScaledVector(frames.normals[i]!, z * r)
      .addScaledVector(frames.tangents[i]!, cap * r)
  })
}

export const HEAD = { a: 1.2, b: 1.02, c: 1.0 }
const CHEEKS = [dirOf(-.78, -.46, .42), dirOf(.78, -.46, .42)]
export const MUZZLE = dirOf(0, -.36, .93)
export const NOSE = dirOf(0, -.21, .98)
export const EYES = [dirOf(-.355, .03, .93), dirOf(.355, .03, .93)]

const bump = (d: Vector3, c: Vector3, width: number) => Math.exp(-((d.angleTo(c) / width) ** 2))

export function headPoint(d: Vector3) {
  const k = 1 / Math.hypot(d.x / HEAD.a, d.y / HEAD.b, d.z / HEAD.c)
  const cheek = 1 + .12 * (bump(d, CHEEKS[0]!, .46) + bump(d, CHEEKS[1]!, .46))
  return v3(d.x, d.y, d.z).multiplyScalar(k * cheek + .17 * bump(d, MUZZLE, .3))
}

export function headNormal(d: Vector3) {
  const side = dirOf(-d.z, 0, d.x), up = v3().crossVectors(d, side).normalize(), e = .01
  const at = (s: number, u: number) => headPoint(v3().copy(d).addScaledVector(side, s).addScaledVector(up, u).normalize())
  const n = v3().crossVectors(at(e, 0).sub(at(-e, 0)), at(0, e).sub(at(0, -e))).normalize()
  return n.dot(d) < 0 ? n.negate() : n
}

/** The point on the front of the head above (x, y), pushed out by `lift`. */
export function onFace(x: number, y: number, lift = 0) {
  const d = dirOf(x / HEAD.a, y / HEAD.b, .8)
  for (let i = 0; i < 16; i++) {
    const p = headPoint(d)
    d.x += (x - p.x) * .55
    d.y += (y - p.y) * .55
    d.normalize()
  }
  return headPoint(d).addScaledVector(headNormal(d), lift)
}

/** `onFace` for the mouth, which is redrawn while the face changes: looked up, not solved. */
export function mouthSurface() {
  const X0 = -.34, Y0 = -.84, STEP = .02, W = 35, H = 27
  const points: Vector3[] = [], normals: Vector3[] = []
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = onFace(X0 + i * STEP, Y0 + j * STEP)
    points.push(p)
    normals.push(headNormal(p.clone().normalize()))
  }
  return (x: number, y: number, lift: number) => {
    const fx = Math.min(W - 1.001, Math.max(0, (x - X0) / STEP)), fy = Math.min(H - 1.001, Math.max(0, (y - Y0) / STEP))
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, at = j * W + i
    const out = points[at]!.clone().lerp(points[at + 1]!, u).lerp(points[at + W]!.clone().lerp(points[at + W + 1]!, u), v)
    return out.addScaledVector(normals[at]!, lift)
  }
}
