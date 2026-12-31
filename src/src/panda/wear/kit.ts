// The workbench every accessory is made on.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshPhongMaterial,
  type Object3D, Shape, ShapeGeometry, SphereGeometry, SplineCurve, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { dirOf, headNormal, headPoint, v3 } from '../shapes'
import { type Finish, finish } from './finish'
import type { Swing } from './physics'

export { v3, Group, Mesh, Color, Vector2, Vector3, DoubleSide }
export type Tick = (time: number, dt: number) => void

// ---------------------------------------------------------------- materials
export const paint = (color: string, shininess = 30, glow = .08, extra: object = {}, kind?: Finish) =>
  finish(new MeshPhongMaterial({ color, shininess, specular: new Color('#3a3a3a'), emissive: new Color(color).multiplyScalar(glow * .6), ...extra }), kind ?? (shininess <= 10 ? 'soft' : 'plain'))
export const cloth = (color: string, glow = .07) => paint(color, 8, glow, { side: DoubleSide }, 'weave')
export const knit = (color: string, glow = .07) => paint(color, 6, glow, { side: DoubleSide }, 'knit')
export const fluff = (color: string, glow = .18) => paint(color, 4, glow, {}, 'fluff')
export const leather = (color: string, glow = .07) => paint(color, 38, glow, { side: DoubleSide }, 'leather')
export const wood = (color: string, glow = .07) => paint(color, 55, glow, {}, 'wood')
export const straw = (color: string, glow = .08) => paint(color, 24, glow, { side: DoubleSide }, 'straw')
export const gloss = (color: string, glow = .1) => paint(color, 140, glow, { specular: new Color('#bbbbbb') }, 'gloss')
export const metal = (color: string) => paint(color, 160, .14, { specular: new Color('#fff6d0'), side: DoubleSide }, 'metal')
export const clear = (color: string, opacity: number, glow = .15) => paint(color, 160, glow, { transparent: true, opacity, depthWrite: false, side: DoubleSide }, 'gloss')
export const glow = (color: string) => paint(color, 30, 1.4, {}, 'plain')

// ---------------------------------------------------------------- shapes
// small beads need far fewer triangles than big round things
const beadGeometry = new SphereGeometry(1, 16, 12), ballGeometry = new SphereGeometry(1, 40, 28)
export function put<T extends Object3D>(parent: Object3D, object: T, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
export const group = (parent: Object3D, x = 0, y = 0, z = 0) => put(parent, new Group(), x, y, z)
export function orb(parent: Object3D, m: MeshPhongMaterial, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) {
  const o = put(parent, new Mesh(Math.max(sx, sy, sz) < .085 ? beadGeometry : ballGeometry, m), x, y, z)
  o.scale.set(sx, sy, sz)
  return o
}
export const tube = (parent: Object3D, points: Vector3[], radius: number, m: MeshPhongMaterial, closed = false) =>
  put(parent, new Mesh(new TubeGeometry(new CatmullRomCurve3(points, closed), Math.max(24, points.length * 6), radius, radius > .03 ? 14 : 8, closed), m))
export const cyl = (parent: Object3D, m: MeshPhongMaterial, x: number, y: number, z: number, top: number, bottom: number, height: number, open = false, sides = 32) =>
  put(parent, new Mesh(new CylinderGeometry(top, bottom, height, sides, 1, open), m), x, y, z)
export const cone = (parent: Object3D, m: MeshPhongMaterial, x: number, y: number, z: number, r: number, height: number, sides = 48) =>
  put(parent, new Mesh(new ConeGeometry(r, height, sides), m), x, y, z)
export const ring = (parent: Object3D, m: MeshPhongMaterial, x: number, y: number, z: number, r: number, thick: number, flat = false) => {
  const o = put(parent, new Mesh(new TorusGeometry(r, thick, 16, 64), m), x, y, z)
  if (flat) o.rotation.x = Math.PI / 2
  return o
}
export const lathe = (parent: Object3D, m: MeshPhongMaterial, profile: [number, number][], x = 0, y = 0, z = 0) =>
  put(parent, new Mesh(new LatheGeometry(new SplineCurve(profile.map(([a, b]) => new Vector2(a, b))).getPoints(profile.length * 6).map(p => new Vector2(Math.max(0, p.x), p.y)), 72), m), x, y, z)
export function outline(points: [number, number][]) {
  const s = new Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}
/** A smooth closed shape through a few points. */
export const curved = (points: [number, number][], n = 56) =>
  outline(new CatmullRomCurve3(points.map(([x, y]) => v3(x, y, 0)), true).getPoints(n).map(p => [p.x, p.y]))
export const slab = (parent: Object3D, shape: Shape, depth: number, m: MeshPhongMaterial, x = 0, y = 0, z = 0, bevel = .015) =>
  put(parent, new Mesh(new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 32 }).translate(0, 0, -depth / 2), m), x, y, z)
export const flat = (parent: Object3D, shape: Shape, m: MeshPhongMaterial, x = 0, y = 0, z = 0) => put(parent, new Mesh(new ShapeGeometry(shape, 32), m), x, y, z)
export const star = (outer: number, inner: number, points = 5) => outline(Array.from({ length: points * 2 }, (_, i): [number, number] => {
  const a = i / points * Math.PI + Math.PI / 2, r = i % 2 ? inner : outer
  return [Math.cos(a) * r, Math.sin(a) * r]
}))
export function heart(s: number) {
  const h = new Shape()
  h.moveTo(0, -s)
  h.bezierCurveTo(-s * 1.7, -s * .05, -s * 1.15, s * 1.35, 0, s * .55)
  h.bezierCurveTo(s * 1.15, s * 1.35, s * 1.7, -s * .05, 0, -s)
  return h
}
export const disc = (r: number) => outline(Array.from({ length: 32 }, (_, i): [number, number] => [Math.cos(i / 32 * Math.PI * 2) * r, Math.sin(i / 32 * Math.PI * 2) * r]))
/** A little flower facing +z: two rings of cupped petals round a seeded heart. */
export function blossom(parent: Object3D, petal: MeshPhongMaterial, core: MeshPhongMaterial, size: number, turn = 0) {
  for (const [n, k, z, off] of [[6, 1, 0, 0], [5, .68, .25, .55]] as const)
    for (let p = 0; p < n; p++) {
      const t = p / n * Math.PI * 2 + turn + off
      put(parent, new Mesh(petalGeometry(size * k), petal), Math.cos(t) * size * .12, Math.sin(t) * size * .12, size * z).rotation.z = t
    }
  orb(parent, core, 0, 0, size * .42, size * .42, size * .42, size * .26)
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = size * .34 * Math.sqrt(i / 9); orb(parent, core, Math.cos(a) * r, Math.sin(a) * r, size * (.66 - i * .012), size * .09) }
}

/** Sewing: short raised dashes along a path. */
const dash = new BoxGeometry(1, 1, 1)
export function stitch(parent: Object3D, points: Vector3[], m: MeshPhongMaterial, closed = false, gap = .07, thick = .014) {
  const curve = new CatmullRomCurve3(points, closed), n = Math.max(2, Math.round(curve.getLength() / gap))
  for (let i = 0; i < n; i++) {
    const at = (i + .5) / n, o = put(parent, new Mesh(dash, m))
    o.position.copy(curve.getPointAt(at))
    o.quaternion.setFromUnitVectors(FORWARD, curve.getTangentAt(at))
    o.scale.set(thick, thick, gap * .55)
  }
}
const FORWARD = v3(0, 0, 1)

/** A real feather: a tapered blade with a quill down the middle. It points along +y from its root. */
export function feather(parent: Object3D, m: MeshPhongMaterial, quill: MeshPhongMaterial, length: number, width: number, x = 0, y = 0, z = 0) {
  const g = group(parent, x, y, z)
  slab(g, curved([[0, 0], [width * .42, length * .2], [width * .5, length * .62], [width * .3, length * .9], [0, length], [-width * .34, length * .84], [-width * .42, length * .5], [-width * .24, length * .16]], 40), .012, m, 0, 0, 0, .008)
  tube(g, [v3(0, 0, .022), v3(width * .03, length * .45, .028), v3(0, length * .93, .018)], Math.min(.012, width * .08), quill)
  return g
}

/** A cupped petal, narrow at the root and round at the tip, pointing along +x. */
const petals = new Map<number, BufferGeometry>()
function petalGeometry(size: number) {
  let g = petals.get(size)
  if (g) return g
  g = new SphereGeometry(1, 20, 14)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + 1) / 2, wide = .22 + .78 * Math.sin(Math.min(1, u * .86 + .06) * Math.PI) ** .7
    const y = pos.getY(i) * wide, z = pos.getZ(i) * .16
    pos.setXYZ(i, u * size * 1.75, y * size * .82, z * size + size * (.55 * u * u + .35 * (pos.getY(i) * wide) ** 2))
  }
  g.computeVertexNormals()
  petals.set(size, g)
  return g
}

// ---------------------------------------------------------------- the head
/** A point on the head, lifted clear of the fur, with a group that faces outwards there. */
export function perch(parent: Object3D, x: number, y: number, z: number, lift = .12) {
  const d = dirOf(x, y, z), at = headPoint(d).addScaledVector(headNormal(d), lift)
  const g = group(parent, at.x, at.y, at.z)
  g.lookAt(at.clone().add(headNormal(d)))
  return g
}
const AXIS = dirOf(0, 1, -.12)
/** A direction `polar` radians away from the crown, `turn` radians round it. */
function around(polar: number, turn: number) {
  const side = v3(1, 0, 0), fwd = side.clone().cross(AXIS).negate().normalize()
  return AXIS.clone().multiplyScalar(Math.cos(polar)).addScaledVector(side, Math.sin(polar) * Math.sin(turn)).addScaledVector(fwd, Math.sin(polar) * Math.cos(turn))
}
export const onHead = (polar: number, turn: number, lift: number) => { const d = around(polar, turn); return headPoint(d).addScaledVector(headNormal(d), lift) }
/** A close-fitting cap of cloth that follows the shape of the head. */
export function shell(parent: Object3D, polar: number, lift: (k: number, turn: number) => number, m: MeshPhongMaterial, around = 40) {
  const g = new SphereGeometry(1, around, 16, 0, Math.PI * 2, 0, Math.PI / 2)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const k = Math.acos(Math.min(1, pos.getY(i))) / (Math.PI / 2), turn = Math.atan2(pos.getX(i), pos.getZ(i))
    const p = onHead(k * polar, turn, lift(k, turn))
    pos.setXYZ(i, p.x, p.y, p.z)
  }
  g.computeVertexNormals()
  return put(parent, new Mesh(g, m))
}
/** A folded edge of cloth: a thick band round the head between two polar angles, ribbed. */
export function band(parent: Object3D, from: number, to: number, lift: number, thick: number, ribs: number, m: MeshPhongMaterial) {
  const profile = Array.from({ length: 11 }, (_, i) => new Vector2(i / 10, 0))
  const g = new LatheGeometry(profile, ribs * 6)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const k = i % 11 / 10, turn = Math.floor(i / 11) / (ribs * 6) * Math.PI * 2
    const round = Math.sin(k * Math.PI) ** .5, rib = .012 * Math.abs(Math.sin(turn * ribs / 2))
    const p = onHead(from + (to - from) * k, turn, lift + round * (thick + rib))
    pos.setXYZ(i, p.x, p.y, p.z)
  }
  g.computeVertexNormals()
  return put(parent, new Mesh(g, m))
}
export const headRing = (parent: Object3D, polar: number, lift: number, radius: number, m: MeshPhongMaterial) =>
  tube(parent, Array.from({ length: 32 }, (_, i) => onHead(polar, i / 32 * Math.PI * 2, lift)), radius, m, true)

// ---------------------------------------------------------------- the neck (bind coordinates of the chest)
export const neckline = (dip: number, k: number, out = 0) => {
  const a = k * Math.PI * 2, front = Math.max(0, Math.cos(a))
  return v3(Math.sin(a) * (.87 + .05 * front + out), 1.63 - dip * front ** 3, .06 + Math.cos(a) * (.8 + .2 * front + out))
}
export const around_neck = (parent: Object3D, m: MeshPhongMaterial, dip: number, radius: number) =>
  tube(parent, Array.from({ length: 40 }, (_, i) => neckline(dip, i / 40)), radius, m, true)
export const beads = (parent: Object3D, dip: number, n: number, make: (g: Group, i: number) => void) => {
  for (let i = 0; i < n; i++) {
    const p = neckline(dip, i / n), g = group(parent, p.x, p.y, p.z)
    g.lookAt(p.x * 2, p.y + .5, p.z * 2)
    make(g, i)
  }
}

// ---------------------------------------------------------------- the body (bind coordinates of the chest)
const soft = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
/** The same torso and neck the skin is baked from. */
function body(p: Vector3) {
  const x = p.x, y = p.y - 1.02, z = p.z + .08, r = Math.hypot(x, y, z) || 1e-6
  const dx = x / r, dy = y / r, dz = z / r
  const a = 1.04 * (1 + .13 * Math.max(0, -dy)), c = .86 + .07 * Math.max(0, dz) * Math.max(0, -dy)
  const torso = r - 1 / Math.hypot(dx / a, dy / (dy < 0 ? .88 : 1), dz / c)
  const k = Math.min(1, Math.max(0, (p.y - 1.42) / .44))
  const neck = Math.hypot(p.x, p.y - (1.42 + .44 * k), p.z - (-.02 + .1 * k)) - (.64 - .04 * k)
  return soft(torso, neck, .2)
}
/** A flat strap with stitched edges that lies on the body along a rough path. */
export function webbing(parent: Object3D, path: Vector3[], width: number, lift: number, m: MeshPhongMaterial, thread: MeshPhongMaterial) {
  const curve = new CatmullRomCurve3(path), n = 72, heart = v3(0, 1.1, -.08)
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const out = curve.getPoint(i / n).sub(heart).normalize()
    let near = 0, far = 2.4
    for (let j = 0; j < 20; j++) { const mid = (near + far) / 2; if (body(heart.clone().addScaledVector(out, mid)) < 0) near = mid; else far = mid }
    return { at: heart.clone().addScaledVector(out, near + lift), out }
  })
  const position: number[] = [], index: number[] = [], left: Vector3[] = [], right: Vector3[] = []
  points.forEach(({ at, out }, i) => {
    const along = points[Math.min(n, i + 1)]!.at.clone().sub(points[Math.max(0, i - 1)]!.at).normalize()
    const side = along.cross(out).normalize().multiplyScalar(width / 2)
    const a = at.clone().add(side), b = at.clone().sub(side), c = at.clone().addScaledVector(out, .022)
    for (const p of [a, c, b]) position.push(p.x, p.y, p.z)
    left.push(at.clone().addScaledVector(side, .68).addScaledVector(out, .026))
    right.push(at.clone().addScaledVector(side, -.68).addScaledVector(out, .026))
    if (i) { const s = (i - 1) * 3; for (const k of [0, 1]) index.push(s + k, s + k + 1, s + k + 3, s + k + 1, s + k + 4, s + k + 3) }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setIndex(index)
  g.computeVertexNormals()
  put(parent, new Mesh(g, m))
  stitch(parent, left, thread)
  stitch(parent, right, thread)
  return points
}

// ---------------------------------------------------------------- movement and draw calls
/** Marks a group as hanging from its own origin. */
export const hang = <T extends Object3D>(o: T, swing: Swing = {}) => { o.userData.swing = swing; return o }
/** Marks a group as moving by itself. */
export const live = <T extends Object3D>(o: T, tick: Tick) => { o.userData.tick = tick; return o }

/** Joins the still meshes of a piece that share a material, so one piece costs a few draw calls. */
export function compact(root: Object3D) {
  const moving = (o: Object3D) => o.userData.swing || o.userData.tick || o.userData.strap
  const byMaterial = new Map<MeshPhongMaterial, Mesh[]>()
  root.updateMatrixWorld(true)
  const inverse = root.matrixWorld.clone().invert()
  const walk = (o: Object3D) => {
    for (const child of o.children) {
      if (moving(child) || !child.visible) { compact(child); continue }
      const mesh = child as Mesh
      if (mesh.isMesh && !('isSkinnedMesh' in mesh) && !mesh.children.length) {
        const list = byMaterial.get(mesh.material as MeshPhongMaterial)
        if (list) list.push(mesh)
        else byMaterial.set(mesh.material as MeshPhongMaterial, [mesh])
      }
      walk(child)
    }
  }
  walk(root)
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue
    const position: number[] = [], normal: number[] = [], index: number[] = []
    for (const mesh of meshes) {
      const g = mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld))
      const p = g.getAttribute('position'), n = g.getAttribute('normal'), base = position.length / 3
      for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)) }
      const own = g.getIndex()
      // a mirrored part has its triangles wound the other way
      const flip = mesh.matrixWorld.determinant() * root.matrixWorld.determinant() < 0
      for (let i = 0, count = own ? own.count : p.count; i < count; i++) {
        const j = flip ? i - (i % 3) + [0, 2, 1][i % 3]! : i
        index.push(base + (own ? own.getX(j) : j))
      }
      g.dispose()
      mesh.removeFromParent()
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
    g.setIndex(index)
    root.add(new Mesh(g, material))
  }
}
