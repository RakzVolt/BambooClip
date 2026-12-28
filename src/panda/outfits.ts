// Things the panda can wear. Each is built the first time it is chosen.
import {
  type BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshPhongMaterial,
  type Object3D, PlaneGeometry, Shape, ShapeGeometry, type Skeleton, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { garment, isTop } from './garments'
import { type Look, type Outfit, SLOTS, type Slot } from './outfit-names'
import { dirOf, headNormal, headPoint, v3 } from './shapes'

export type { Look, Outfit }

/** What the wardrobe needs to know about the body it dresses. */
export interface Body {
  skull: Object3D; chest: Object3D; feet: Object3D[]
  /** The furry coat and what it is bound to; jackets are cut from the same skin. */
  coat: Object3D; skin: BufferGeometry; skeleton: Skeleton
  eyes: Vector3[]
}
type Tick = (time: number) => void
interface Piece { parts: [Object3D, Object3D][]; tick?: Tick }

const paint = (color: string, shininess = 30, glow = 0, extra = {}) =>
  new MeshPhongMaterial({ color, shininess, specular: new Color('#333333'), emissive: new Color(color).multiplyScalar(glow), ...extra })
const metal = (color: string) => new MeshPhongMaterial({ color, shininess: 110, specular: new Color('#fff6d0'), emissive: new Color(color).multiplyScalar(.14), side: DoubleSide })
const ball = new SphereGeometry(1, 20, 14)

function put(parent: Object3D, mesh: Object3D, at: Vector3, sx = 1, sy = sx, sz = sx) {
  mesh.position.copy(at)
  mesh.scale.set(sx, sy, sz)
  parent.add(mesh)
  return mesh
}
const orb = (parent: Object3D, material: MeshPhongMaterial, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) =>
  put(parent, new Mesh(ball, material), v3(x, y, z), sx, sy, sz)
const tube = (points: Vector3[], radius: number, material: MeshPhongMaterial, closed = false) =>
  new Mesh(new TubeGeometry(new CatmullRomCurve3(points, closed), Math.max(32, points.length * 4), radius, 12, closed), material)
const slab = (shape: Shape, depth: number, material: MeshPhongMaterial, bevel = .015) =>
  new Mesh(new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, -depth / 2), material)

function outline(points: [number, number][]) {
  const s = new Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}
const star = (outer: number, inner: number) => outline(Array.from({ length: 10 }, (_, i): [number, number] => {
  const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? inner : outer
  return [Math.cos(a) * r, Math.sin(a) * r]
}))
function heart(s: number) {
  const h = new Shape()
  h.moveTo(0, -s)
  h.bezierCurveTo(-s * 1.7, -s * .05, -s * 1.15, s * 1.35, 0, s * .55)
  h.bezierCurveTo(s * 1.15, s * 1.35, s * 1.7, -s * .05, 0, -s)
  return h
}

// ---------------------------------------------------------------- hats
/** A point on the head, lifted clear of the fur, with a group that faces outwards there. */
function perch(parent: Object3D, x: number, y: number, z: number, lift = .12) {
  const d = dirOf(x, y, z), at = headPoint(d).addScaledVector(headNormal(d), lift)
  const g = new Group()
  g.position.copy(at)
  g.lookAt(at.clone().add(headNormal(d)))
  parent.add(g)
  return g
}
const AXIS = dirOf(0, 1, -.12)
/** A direction `polar` radians away from the crown, `turn` radians round it. */
function around(polar: number, turn: number) {
  const side = v3(1, 0, 0), fwd = side.clone().cross(AXIS).negate().normalize()
  return AXIS.clone().multiplyScalar(Math.cos(polar)).addScaledVector(side, Math.sin(polar) * Math.sin(turn)).addScaledVector(fwd, Math.sin(polar) * Math.cos(turn))
}
const onHead = (polar: number, turn: number, lift: number) => { const d = around(polar, turn); return headPoint(d).addScaledVector(headNormal(d), lift) }
/** A close-fitting cap of cloth that follows the shape of the head. */
function crownShell(polar: number, lift: (p: number, turn: number) => number, material: MeshPhongMaterial) {
  const g = new SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const k = Math.acos(Math.min(1, y)) / (Math.PI / 2), turn = Math.atan2(x, z)
    const p = onHead(k * polar, turn, lift(k, turn))
    pos.setXYZ(i, p.x, p.y, p.z)
  }
  g.computeVertexNormals()
  return new Mesh(g, material)
}
const ringOnHead = (polar: number, lift: number, radius: number, material: MeshPhongMaterial) =>
  tube(Array.from({ length: 36 }, (_, i) => onHead(polar, i / 36 * Math.PI * 2, lift)), radius, material, true)

function flowers() {
  const all = new Group()
  const petals = ['#ff9fb6', '#fff4f6', '#ffd166', '#ff9fb6', '#fff4f6', '#ffb4a2', '#ff9fb6'].map(c => paint(c, 40, .12))
  const core = paint('#f6a623', 60, .2), leaf = paint('#5fbf5a', 30, .08)
  const crown = petals.map((m, i) => {
    const a = (i / (petals.length - 1) - .5) * 1.9
    const g = perch(all, Math.sin(a) * .62, .76, Math.cos(a) * .42 + .12, .13)
    const size = i === 3 ? 1.3 : i % 2 ? .82 : 1
    for (let p = 0; p < 5; p++) {
      const t = p / 5 * Math.PI * 2 + i
      orb(g, m, Math.cos(t) * .085 * size, Math.sin(t) * .085 * size, 0, .075 * size, .075 * size, .032).rotation.z = t
    }
    orb(g, core, 0, 0, .028, .052 * size, .052 * size, .04)
    for (const side of [-1, 1]) orb(g, leaf, side * .14, -.05, -.03, .08, .038, .018).rotation.z = side * -.5
    return g.position.clone()
  })
  all.add(tube(crown, .022, leaf))
  return all
}

function bow() {
  const all = new Group()
  const silk = paint('#ff6f91', 70, .1), dot = paint('#ffffff', 40, .25)
  const g = perch(all, .5, .72, .46, .15)
  g.rotateZ(-.35)
  for (const s of [-1, 1]) {
    orb(g, silk, s * .2, .015, 0, .21, .15, .085).rotation.z = s * .22
    for (const [x, y] of [[.17, .07], [.27, -.03], [.14, -.06]] as const) orb(g, dot, s * x, y, .08, .022, .022, .012)
    orb(g, silk, s * .1, -.17, -.02, .06, .13, .032).rotation.z = s * .5
  }
  orb(g, silk, 0, 0, .05, .078, .09, .075)
  return all
}

function beanie() {
  const all = new Group()
  const wool = paint('#d9534a', 6, .06, { side: DoubleSide }), rib = paint('#b63c36', 6, .06), pom = paint('#fff4e6', 6, .12)
  all.add(crownShell(1.0, (k, turn) => .15 + .2 * (1 - k * k) + Math.abs(Math.sin(turn * 18)) * .012, wool))
  for (const [p, r] of [[1.0, .08], [.87, .066]] as const) all.add(ringOnHead(p, .165, r, rib))
  const top = onHead(0, 0, .46)
  orb(all, pom, top.x, top.y, top.z, .2)
  for (let i = 0; i < 90; i++) {
    const y = 1 - 2 * (i + .5) / 90, r = Math.sqrt(1 - y * y), a = i * 2.4
    orb(all, pom, top.x + Math.cos(a) * r * .19, top.y + y * .19, top.z + Math.sin(a) * r * .19, .045)
  }
  return all
}

function cap() {
  const all = new Group()
  const cloth = paint('#235347', 14, .08, { side: DoubleSide }), light = paint('#daf1de', 20, .1, { side: DoubleSide })
  all.add(crownShell(.84, (k, turn) => .12 + .12 * (1 - k * k) * (.7 + .3 * Math.max(0, Math.cos(turn))), cloth))
  all.add(ringOnHead(.84, .12, .035, light))
  for (let i = 0; i < 6; i++) all.add(tube([0, .25, .5, .75, 1].map(k => onHead(k * .82, i / 6 * Math.PI * 2 + .52, .13 + .12 * (1 - k * k) * (.7 + .3 * Math.max(0, Math.cos(i / 6 * Math.PI * 2 + .52))))), .008, light))
  const brim = new PlaneGeometry(1, 1, 24, 8), pos = brim.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2, v = pos.getY(i) + .5
    const root = onHead(.83, u * .72, .12)
    const reach = .42 * Math.sqrt(Math.max(0, 1 - u * u)) * v
    pos.setXYZ(i, root.x * (1 + reach * .12), root.y + reach * .2 - u * u * v * .08, root.z + reach)
  }
  brim.computeVertexNormals()
  all.add(new Mesh(brim, cloth))
  const top = onHead(0, 0, .26)
  orb(all, light, top.x, top.y, top.z, .055, .035, .055)
  const badge = perch(all, 0, .9, .45, .25)
  put(badge, slab(star(.11, .05), .02, light), v3(0, 0, 0))
  return all
}

function crown() {
  const all = new Group(), g = new Group()
  const gold = metal('#ffc53d'), gems = ['#e8456b', '#3fb6e8', '#4cc27a'].map(c => paint(c, 120, .3))
  put(all, g, v3(0, 1.06, .1))
  g.rotation.set(-.08, 0, -.1)
  g.add(new Mesh(new CylinderGeometry(.42, .38, .2, 48, 1, true), gold))
  for (const [y, r] of [[-.1, .38], [.1, .42]] as const) put(g, new Mesh(new TorusGeometry(r, .032, 10, 48), gold), v3(0, y, 0)).rotation.x = Math.PI / 2
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2, x = Math.sin(a) * .42, z = Math.cos(a) * .42
    put(g, new Mesh(new ConeGeometry(.11, .3, 4), gold), v3(x * .99, .24, z * .99)).rotation.y = a + Math.PI / 4
    orb(g, gold, x, .41, z, .045)
    orb(g, gems[i % 3]!, x * .99, .0, z * .99, .055, .065, .055)
  }
  return all
}

function straw() {
  const all = new Group(), g = new Group()
  const weave = paint('#e9c879', 8, .1, { side: DoubleSide }), dark = paint('#cfa955', 8, .08), band = paint('#235347', 30, .1)
  put(all, g, v3(0, .84, .02))
  g.rotation.set(-.2, 0, -.06)
  const profile = [[0, .48], [.3, .47], [.48, .38], [.56, .2], [.6, .03], [.82, -.01], [1.08, -.02], [1.16, .04]].map(([x, y]) => new Vector2(x, y))
  g.add(new Mesh(new LatheGeometry(profile, 56), weave))
  for (const [r, y] of [[.7, .0], [.84, -.005], [.97, -.012], [1.16, .04], [.45, .41], [.28, .475]] as const) put(g, new Mesh(new TorusGeometry(r, .016, 8, 56), dark), v3(0, y, 0)).rotation.x = Math.PI / 2
  put(g, new Mesh(new CylinderGeometry(.575, .615, .14, 48, 1, true), paint('#235347', 30, .1, { side: DoubleSide })), v3(0, .11, 0))
  for (const s of [-1, 1]) orb(g, band, .32 + s * .1, .11, .53, .11, .07, .035).rotation.z = s * .4
  orb(g, paint('#ff9fb6', 40, .2), .32, .11, .56, .07)
  return all
}

function party() {
  const all = new Group()
  const cone = paint('#ffb347', 50, .1), stripe = paint('#ff6f91', 50, .1), pom = paint('#fff4f6', 10, .2)
  const g = new Group()
  put(all, g, v3(.3, .97, .22))
  g.rotation.set(.12, 0, -.24)
  put(g, new Mesh(new ConeGeometry(.3, .66, 32), cone), v3(0, .3, 0))
  for (const [y, r] of [[.1, .255], [.3, .165], [.48, .083]] as const) put(g, new Mesh(new TorusGeometry(r, .022, 8, 40), stripe), v3(0, y, 0)).rotation.x = Math.PI / 2
  put(g, new Mesh(new TorusGeometry(.3, .045, 10, 40), pom), v3(0, -.02, 0)).rotation.x = Math.PI / 2
  orb(g, pom, 0, .68, 0, .095)
  return all
}

function headphones() {
  const all = new Group()
  const shell = paint('#235347', 80), pad = paint('#daf1de', 20, .1), accent = paint('#8eb69b', 60, .1)
  const arc = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16 - .5) * Math.PI
    return v3(Math.sin(a) * 1.34, Math.cos(a) * 1.2 + .02, -.16)
  })
  all.add(tube(arc, .06, shell))
  for (const s of [-1, 1]) {
    const cup = new Group()
    put(all, cup, v3(s * 1.33, -.02, -.12))
    const side = (mesh: Mesh, x: number) => put(cup, mesh, v3(s * x, 0, 0)).rotateZ(Math.PI / 2)
    side(new Mesh(new CylinderGeometry(.3, .3, .2, 32), shell), .08)
    side(new Mesh(new CylinderGeometry(.2, .2, .04, 32), accent), .2)
    put(cup, new Mesh(new TorusGeometry(.25, .085, 14, 32), pad), v3(s * -.04, 0, 0)).rotation.y = Math.PI / 2
    orb(cup, pad, s * .23, 0, 0, .035, .07, .07)
  }
  return all
}

// ---------------------------------------------------------------- glasses
function spectacles(eyes: Vector3[], lens: Shape, frame: MeshPhongMaterial, glass: string, opacity: number, thick: number) {
  const all = new Group()
  const tint = paint(glass, 140, .1, { transparent: true, opacity, depthWrite: false, side: DoubleSide })
  const edge = lens.getSpacedPoints(60).slice(0, -1)
  const centres = eyes.map((eye, i) => {
    const side = i ? 1 : -1, g = new Group()
    put(all, g, eye.clone().add(v3(side * .03, 0, .31)))
    g.rotation.y = side * .24
    g.add(new Mesh(new ShapeGeometry(lens, 40), tint))
    g.add(tube(edge.map(p => v3(p.x, p.y, .01)), thick, frame, true))
    g.add(tube([v3(-.17, .03, .03), v3(-.12, .11, .03), v3(-.04, .14, .03)], .014, paint('#ffffff', 10, .8)))
    const at = g.position
    all.add(tube([v3(at.x + side * .28, at.y + .03, at.z - .06), v3(side * 1.04, at.y + .1, at.z - .44), v3(side * 1.22, at.y + .12, .1)], .026, frame))
    return at
  })
  const [a, b] = centres as [Vector3, Vector3]
  all.add(tube([a.clone().add(v3(.26, .07, .03)), v3(0, a.y + .15, a.z + .11), b.clone().add(v3(-.26, .07, .03))], .028, frame))
  return all
}
const circle = () => new Shape().absellipse(0, -.01, .27, .26, 0, Math.PI * 2, false, 0) as unknown as Shape
const square = () => outline([[-.3, .17], [-.12, .2], [.12, .2], [.3, .17], [.26, -.12], [.16, -.21], [-.16, -.21], [-.26, -.12]])

// ---------------------------------------------------------------- necklaces (bind coordinates of the chest)
const chain = (dip: number, k: number) => {
  const a = k * Math.PI * 2, front = Math.max(0, Math.cos(a))
  return v3(Math.sin(a) * (.87 + .05 * front), 1.63 - dip * front ** 3, .06 + Math.cos(a) * (.8 + .2 * front))
}

function pearls() {
  const all = new Group()
  const pearl = paint('#fdf6ee', 120, .22, { specular: new Color('#ffd9e6') })
  for (const [dip, n, size] of [[.2, 54, .058], [.42, 62, .05]] as const)
    for (let i = 0; i < n; i++) { const p = chain(dip, i / n); orb(all, pearl, p.x, p.y, p.z, size) }
  const drop = chain(.42, 0)
  orb(all, metal('#ffd166'), 0, drop.y - .07, drop.z + .01, .04)
  orb(all, pearl, 0, drop.y - .17, drop.z + .02, .08, .095, .08)
  return all
}

function lei() {
  const all = new Group()
  const colors = ['#ff7a9c', '#ffd166', '#fff4f6', '#ff9f6e', '#ffb3c7'].map(c => paint(c, 25, .18))
  const core = paint('#f08c1a', 40, .2), leaf = paint('#4cae55', 20, .1)
  const n = 26
  for (let i = 0; i < n; i++) {
    const p = chain(.34, i / n), g = new Group()
    put(all, g, p)
    g.lookAt(p.x * 2, p.y + .9, p.z * 2)
    for (let k = 0; k < 5; k++) { const t = k / 5 * Math.PI * 2 + i; orb(g, colors[i % 5]!, Math.cos(t) * .08, Math.sin(t) * .08, .02, .08, .08, .04) }
    orb(g, core, 0, 0, .06, .045)
    orb(g, leaf, .11, -.05, -.02, .1, .045, .025).rotation.z = -.5
  }
  return all
}

function bowtie() {
  const all = new Group()
  const silk = paint('#c9364a', 70, .12), dark = paint('#9c2338', 40, .1)
  all.add(tube(Array.from({ length: 40 }, (_, i) => chain(.1, i / 40)), .045, dark, true))
  const g = new Group()
  put(all, g, v3(0, 1.48, 1.1))
  for (const s of [-1, 1]) {
    put(g, slab(outline([[0, .05], [s * .34, .19], [s * .37, 0], [s * .34, -.19], [0, -.05]]), .05, silk, .035), v3(0, 0, 0))
    g.add(tube([v3(s * .06, .015, .07), v3(s * .28, .08, .06)], .012, dark), tube([v3(s * .06, -.015, .07), v3(s * .28, -.08, .06)], .012, dark))
  }
  orb(g, dark, 0, 0, .03, .08, .095, .075)
  return all
}

function medal() {
  const all = new Group()
  const red = paint('#d8434e', 30, .12), white = paint('#fff4e6', 30, .14), gold = metal('#ffc53d')
  const end = v3(0, 1.22, 1.13)
  for (const s of [-1, 1]) {
    const path = [v3(s * .84, 1.66, .3), v3(s * .58, 1.6, .86), v3(s * .26, 1.42, 1.07), end]
    all.add(tube(path, .055, red), tube(path.map(p => p.clone().add(v3(0, .015, .045))), .018, white))
  }
  const g = new Group()
  put(all, g, v3(0, 1.02, 1.14))
  put(all, new Mesh(new TorusGeometry(.06, .02, 10, 24), gold), v3(0, 1.21, 1.14))
  put(g, new Mesh(new CylinderGeometry(.22, .22, .06, 48), gold), v3(0, 0, 0)).rotation.x = Math.PI / 2
  g.add(new Mesh(new TorusGeometry(.22, .03, 12, 48), gold))
  put(g, slab(star(.15, .065), .03, paint('#fff0b0', 100, .35)), v3(0, 0, .045))
  return all
}

/** The hoodie's hood, resting on the shoulders, and its drawstrings. */
function hood() {
  const all = new Group()
  const cloth = paint('#438a69', 8, .08), cord = paint('#f4efe2', 30, .15)
  orb(all, cloth, 0, 1.55, -.92, .66, .42, .3).rotation.x = .3
  all.add(tube(Array.from({ length: 40 }, (_, i) => chain(.06, i / 40)), .095, cloth, true))
  for (const s of [-1, 1]) {
    all.add(tube([v3(s * .14, 1.58, 1.02), v3(s * .2, 1.36, 1.08), v3(s * .2, 1.12, 1.07)], .022, cord))
    orb(all, cord, s * .2, 1.09, 1.07, .038, .06, .038)
  }
  return all
}

// ---------------------------------------------------------------- on the back
function backpack(): { group: Group } {
  const group = new Group()
  const canvas = paint('#e8804a', 10, .08), dark = paint('#c65f30', 10, .06), cream = paint('#ffe9c9', 10, .1), buckle = metal('#ffd166')
  const box = (w: number, h: number, r: number) => {
    const s = new Shape()
    s.moveTo(-w + r, -h)
    for (const [cx, cy, a] of [[w - r, -h + r, -.5], [w - r, h - r, 0], [-w + r, h - r, .5], [-w + r, -h + r, 1]] as const) s.absarc(cx, cy, r, a * Math.PI, (a + .5) * Math.PI, false)
    return s
  }
  put(group, slab(box(.55, .6, .26), .28, canvas, .12), v3(0, 1.1, -1.24))
  put(group, slab(box(.4, .25, .14), .12, dark, .07), v3(0, .87, -1.54))
  put(group, slab(box(.45, .2, .16), .08, cream, .05), v3(0, 1.53, -1.47))
  group.add(tube([v3(-.17, 1.75, -1.22), v3(0, 1.93, -1.24), v3(.17, 1.75, -1.22)], .045, dark))
  group.add(tube([v3(-.3, .96, -1.65), v3(0, .93, -1.68), v3(.3, .96, -1.65)], .018, cream))
  for (const s of [-1, 1]) {
    orb(group, buckle, s * .22, 1.4, -1.57, .055, .075, .03)
    group.add(tube([v3(s * .42, 1.6, -1.1), v3(s * .66, 1.78, -.35), v3(s * .74, 1.55, .45), v3(s * .8, 1.15, .62), v3(s * .97, .78, .1), v3(s * .5, .66, -1.05)], .068, dark))
  }
  return { group }
}

function wings() {
  const group = new Group()
  const film = paint('#8fe0b4', 120, .3, { transparent: true, opacity: .78, side: DoubleSide, depthWrite: false })
  const inner = paint('#ffdc6e', 80, .35, { transparent: true, opacity: .85, side: DoubleSide, depthWrite: false })
  const vein = paint('#ffffff', 40, .6)
  const pairs = [-1, 1].map(s => {
    const hinge = new Group()
    put(group, hinge, v3(s * .18, 1.5, -1.08))
    for (const [points, lift] of [[[[0, 0], [.55, .95], [1.45, 1.25], [1.95, .9], [1.7, .25], [.9, -.05]], 0], [[[0, -.08], [.85, -.2], [1.4, -.65], [1.15, -1.08], [.6, -.9]], -.01]] as [[number, number][], number][]) {
      const edge = new CatmullRomCurve3(points.map(([x, y]) => v3(s * x, y, 0)), true).getPoints(64)
      const shape = outline(edge.map(p => [p.x, p.y]))
      put(hinge, new Mesh(new ShapeGeometry(shape), film), v3(0, 0, lift))
      const centre = edge.reduce((c, p) => c.add(p), v3()).divideScalar(edge.length)
      const small = new Mesh(new ShapeGeometry(outline(edge.map(p => [(p.x - centre.x) * .5, (p.y - centre.y) * .5]))), inner)
      put(hinge, small, v3(centre.x, centre.y, lift - .012))
      hinge.add(tube(edge, .022, vein, true))
      for (const k of [.2, .34, .5]) hinge.add(tube([v3(), edge[Math.floor(k * 64)]!.clone().multiplyScalar(.85)], .01, vein))
    }
    return [hinge, s] as const
  })
  const tick: Tick = t => pairs.forEach(([h, s]) => { h.rotation.y = s * (.25 + Math.sin(t * 3.4) * .22) })
  tick(0)
  return { group, tick }
}

function cape() {
  const group = new Group()
  const red = paint('#c23a4b', 40, .14, { side: DoubleSide }), gold = metal('#ffc53d')
  const cloth = new PlaneGeometry(1, 1, 32, 32), pos = cloth.getAttribute('position')
  const rest = Array.from({ length: pos.count }, (_, i) => [pos.getX(i) * 2, .5 - pos.getY(i)] as const)
  const tick: Tick = t => {
    rest.forEach(([u, v], i) => {
      const half = .78 + .6 * v
      const fold = Math.sin(u * 9) * .07 * v + Math.sin(t * 2.2 + v * 4 + u * 2) * .06 * v
      pos.setXYZ(i, u * half, 1.72 - v * 1.75 + u * u * .06, -.86 - Math.sin(v * 1.9) * .46 + u * u * (.34 - .1 * v) + fold)
    })
    pos.needsUpdate = true
    cloth.computeVertexNormals()
  }
  tick(0)
  group.add(new Mesh(cloth, red))
  for (const s of [-1, 1]) {
    group.add(tube([v3(s * .78, 1.72, -.5), v3(s * .83, 1.74, .25), v3(s * .55, 1.6, .85), v3(s * .1, 1.5, 1.05)], .05, red))
    orb(group, gold, s * .55, 1.6, .9, .11, .11, .06)
  }
  group.add(tube([v3(-.1, 1.5, 1.05), v3(0, 1.44, 1.08), v3(.1, 1.5, 1.05)], .025, gold))
  return { group, tick }
}

// ---------------------------------------------------------------- shoes (in a foot bone's own space)
function sneaker(side: number) {
  const g = new Group()
  const upper = paint('#f7f3ea', 40, .12), accent = paint('#2f8f6b', 40, .08), sole = paint('#e8b64a', 20, .08), lace = paint('#235347', 20)
  g.position.set(side * .02, -.04, .1)
  g.rotation.y = side * .2
  orb(g, upper, 0, .02, .05, .47, .36, .6)
  orb(g, accent, 0, -.02, .44, .36, .24, .26)
  for (const s of [-1, 1]) g.add(tube([v3(s * .46, .04, -.22), v3(s * .48, -.05, .12), v3(s * .4, .1, .36)], .04, accent))
  const rim = (y: number, rx: number, rz: number, r: number, m: MeshPhongMaterial) => g.add(tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return v3(Math.sin(a) * rx, y, .07 + Math.cos(a) * rz) }), r, m, true))
  rim(-.19, .42, .55, .09, sole)
  rim(-.12, .44, .57, .025, upper)
  put(g, new Mesh(new CylinderGeometry(.42, .42, .1, 32), sole), v3(0, -.24, .07), 1, 1, 1.3)
  rim(.27, .31, .31, .06, accent)
  for (const [y, z] of [[.34, .22], [.3, .34], [.23, .45]] as const) g.add(tube([v3(-.15, y - .02, z), v3(0, y + .04, z + .02), v3(.15, y - .02, z)], .024, lace))
  for (const s of [-1, 1]) orb(g, lace, s * .09, .38, .2, .08, .035, .045).rotation.z = s * .5
  return g
}

function boot(side: number) {
  const g = new Group()
  const rubber = paint('#f2bd2c', 100, .1, { side: DoubleSide }), dark = paint('#c98f12', 60, .08), eye = paint('#163832', 80)
  g.position.set(side * .02, -.04, .1)
  g.rotation.y = side * .2
  orb(g, rubber, 0, -.02, .09, .47, .33, .6)
  put(g, new Mesh(new CylinderGeometry(.43, .4, .52, 40, 1, true), rubber), v3(0, .24, -.07))
  put(g, new Mesh(new TorusGeometry(.43, .06, 10, 40), dark), v3(0, .5, -.07)).rotation.x = Math.PI / 2
  put(g, new Mesh(new CylinderGeometry(.43, .43, .1, 32), dark), v3(0, -.24, .06), 1.02, 1, 1.34)
  // a frog face on each toe
  for (const s of [-1, 1]) {
    orb(g, rubber, s * .16, .27, .4, .11)
    orb(g, eye, s * .165, .29, .5, .045)
  }
  g.add(tube([v3(-.14, .05, .66), v3(0, 0, .69), v3(.14, .05, .66)], .018, eye))
  return g
}

// ---------------------------------------------------------------- the wardrobe itself
export function wardrobe(body: Body) {
  const { skull, chest, feet, coat, skin, skeleton, eyes } = body
  const head = (make: () => Group): Piece => ({ parts: [[skull, make()]] })
  const neck = (make: () => Group): Piece => ({ parts: [[chest, make()]] })
  const back = ({ group, tick }: { group: Group; tick?: Tick }): Piece => ({ parts: [[chest, group]], tick })
  const shoes = (make: (side: number) => Group): Piece => ({ parts: feet.map((bone, i) => [bone, make(i ? 1 : -1)]) })

  function build(name: Outfit): Piece | undefined {
    if (isTop(name)) {
      const { group, trimmings } = garment(skin, skeleton, name)
      if (name === 'hoodie') group.userData.extra = hood()
      const extra = (group.userData.extra as Group | undefined) ?? trimmings
      return { parts: extra ? [[coat, group], [chest, extra]] : [[coat, group]] }
    }
    switch (name) {
      case 'flowers': return head(flowers)
      case 'bow': return head(bow)
      case 'beanie': return head(beanie)
      case 'cap': return head(cap)
      case 'crown': return head(crown)
      case 'straw': return head(straw)
      case 'party': return head(party)
      case 'headphones': return head(headphones)
      case 'round': return head(() => spectacles(eyes, circle(), metal('#d9a441'), '#bfe8d0', .18, .022))
      case 'heart': return head(() => spectacles(eyes, heart(.25), paint('#e5405f', 90, .2), '#ff8fab', .42, .046))
      case 'star': return head(() => spectacles(eyes, star(.36, .19), paint('#ffbd2e', 90, .22), '#4cc2a0', .38, .038))
      case 'sun': return head(() => spectacles(eyes, square(), paint('#141f1c', 100), '#0f2a24', .86, .044))
      case 'pearls': return neck(pearls)
      case 'lei': return neck(lei)
      case 'bowtie': return neck(bowtie)
      case 'medal': return neck(medal)
      case 'backpack': return back(backpack())
      case 'wings': return back(wings())
      case 'cape': return back(cape())
      case 'sneakers': return shoes(sneaker)
      case 'boots': return shoes(boot)
      // the scarf is part of the panda already
      case 'scarf': return undefined
    }
  }

  const built = new Map<Outfit, Piece>()
  const worn: Partial<Record<Slot, Piece>> = {}
  function make(name: Outfit) {
    let piece = built.get(name)
    if (!piece) {
      piece = build(name)
      if (!piece) return
      for (const [parent, object] of piece.parts) parent.add(object)
      built.set(name, piece)
    }
    return piece
  }
  return {
    wear(look: Look) {
      built.forEach(p => p.parts.forEach(([, o]) => { o.visible = false }))
      for (const { id } of SLOTS) {
        const name = look[id]
        worn[id] = name ? make(name) : undefined
        worn[id]?.parts.forEach(([, o]) => { o.visible = true })
      }
    },
    /** The pieces worn in one slot, for the engine to hide or show. */
    parts: (slot: Slot) => worn[slot]?.parts.map(p => p[1]) ?? [],
    tick(time: number) { for (const slot in worn) worn[slot as Slot]?.tick?.(time) },
  }
}
