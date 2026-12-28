// Jackets are cut out of the panda's own skin: the part a garment covers is clipped out,
// puffed out past the fur and bound to the same bones, so it bends exactly as he does.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Matrix4, Mesh, MeshPhongMaterial, type Skeleton, SkinnedMesh, SphereGeometry } from 'three'
import { HEAD_AT, NAMES } from './body'
import { smooth } from './shapes'

interface Vert { p: number[]; n: number[]; bones: number[]; w: number[] }
/** Positive inside the cloth, negative outside; zero is the edge. */
type Cut = (x: number, y: number, z: number, arm: number) => number

const ARMS = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map(n => NAMES.indexOf(n as never)))

function blend(a: Vert, b: Vert, t: number): Vert {
  const share = new Map<number, number>()
  a.bones.forEach((bone, i) => share.set(bone, (share.get(bone) ?? 0) + a.w[i]! * (1 - t)))
  b.bones.forEach((bone, i) => share.set(bone, (share.get(bone) ?? 0) + b.w[i]! * t))
  const top = [...share].sort((x, y) => y[1] - x[1]).slice(0, 4)
  const sum = top.reduce((s, e) => s + e[1], 0) || 1
  while (top.length < 4) top.push([0, 0])
  return { p: a.p.map((v, i) => v + (b.p[i]! - v) * t), n: a.n.map((v, i) => v + (b.n[i]! - v) * t), bones: top.map(e => e[0]), w: top.map(e => e[1] / sum) }
}

/** Keeps the part of a polygon where `value` is positive. */
function clip(poly: Vert[], value: (v: Vert) => number) {
  const out: Vert[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!, va = value(a), vb = value(b)
    if (va >= 0) out.push(a)
    if (va >= 0 !== vb >= 0) out.push(blend(a, b, va / (va - vb)))
  }
  return out
}

const armShare = (v: Vert) => v.bones.reduce((s, bone, i) => s + (ARMS.has(bone) ? v.w[i]! : 0), 0)

function skinVertices(skin: BufferGeometry) {
  const position = skin.getAttribute('position'), normal = skin.getAttribute('normal')
  const joints = skin.getAttribute('skinIndex'), weights = skin.getAttribute('skinWeight')
  return Array.from({ length: position.count }, (_, i): Vert => ({
    p: [position.getX(i), position.getY(i), position.getZ(i)], n: [normal.getX(i), normal.getY(i), normal.getZ(i)],
    bones: [joints.getX(i), joints.getY(i), joints.getZ(i), joints.getW(i)], w: [weights.getX(i), weights.getY(i), weights.getZ(i), weights.getW(i)],
  }))
}

interface Layer { cut: Cut; lift: number; color: (x: number, y: number, z: number, arm: number) => string; shine?: number }

function layer(verts: Vert[], index: ArrayLike<number>, skeleton: Skeleton, { cut, lift, color, shine = 8 }: Layer) {
  const position: number[] = [], normal: number[] = [], tint: number[] = [], joints: number[] = [], weights: number[] = []
  const value = (v: Vert) => cut(v.p[0]!, v.p[1]!, v.p[2]!, armShare(v))
  const c = new Color()
  for (let t = 0; t < index.length; t += 3) {
    const tri = [verts[index[t]!]!, verts[index[t + 1]!]!, verts[index[t + 2]!]!]
    const poly = clip(tri, value)
    if (poly.length < 3) continue
    // one colour for each facet, so stripes keep sharp edges
    const mid = [0, 1, 2].map(k => poly.reduce((s, v) => s + v.p[k]!, 0) / poly.length)
    c.set(color(mid[0]!, mid[1]!, mid[2]!, armShare(poly[0]!)))
    for (let i = 1; i < poly.length - 1; i++) for (const v of [poly[0]!, poly[i]!, poly[i + 1]!]) {
      const len = Math.hypot(...(v.n as [number, number, number])) || 1
      position.push(...v.p.map((x, k) => x + v.n[k]! / len * lift))
      normal.push(...v.n.map(x => x / len))
      tint.push(c.r, c.g, c.b)
      joints.push(...v.bones)
      weights.push(...v.w)
    }
  }
  const g = new BufferGeometry()
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['color', tint, 3], ['skinWeight', weights, 4]] as const)
    g.setAttribute(name, new BufferAttribute(new Float32Array(data), size))
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(joints), 4))
  const mesh = new SkinnedMesh(g, new MeshPhongMaterial({ vertexColors: true, shininess: shine, specular: new Color('#222222'), side: DoubleSide }))
  mesh.frustumCulled = false
  // the skin is in bind coordinates already, wherever the panda happens to be now
  mesh.bind(skeleton, new Matrix4())
  return mesh
}

export type TopName = 'hoodie' | 'varsity' | 'raincoat' | 'sweater'

interface Style {
  body: string; sleeve: string; trim: string
  /** Height of the bottom hem and how far down the arm the sleeves reach. */
  hem: number; cuff: number
  pattern?: (x: number, y: number, z: number, arm: number) => string | undefined
}

export const STYLES: Record<TopName, Style> = {
  hoodie: { body: '#4f9d78', sleeve: '#4f9d78', trim: '#2f6a50', hem: .42, cuff: 1.6 },
  varsity: { body: '#1d4a3c', sleeve: '#f4efe2', trim: '#e0a93b', hem: .46, cuff: 1.62, pattern: (x, _, z) => (z > .5 && Math.abs(x) < .045 ? '#e0a93b' : undefined) },
  raincoat: { body: '#ffc933', sleeve: '#ffc933', trim: '#e39b12', hem: .2, cuff: 1.6, pattern: (x, _, z) => (z > .5 && Math.abs(x) < .07 ? '#f0b41f' : undefined) },
  sweater: { body: '#c9473f', sleeve: '#c9473f', trim: '#f4efe2', hem: .48, cuff: 1.5, pattern: (x, y, _, arm) => {
    // a zigzag band across the chest, between two plain stripes
    const zig = Math.abs((((x * 4) % 1) + 1) % 1 - .5) * .16
    return arm < .5 && ((y + zig > 1.18 && y + zig < 1.27) || (y > 1.0 && y < 1.06) || (y > .8 && y < .86)) ? '#f4efe2' : undefined
  } },
}

const TRIM = .085

/** The cloth and its ribbing, all on the skeleton of the skin it was cut from. */
export function garment(skin: BufferGeometry, skeleton: Skeleton, name: TopName) {
  const style = STYLES[name], group = new Group()
  const verts = skinVertices(skin), index = skin.getIndex()!.array
  const covered: Cut = (x, y, z, arm) => {
    const ax = Math.abs(x)
    const neckline = 1.69 + .18 * smooth(.55, .95, ax) - .06 * smooth(.3, .9, z) - y
    const sleeve = style.cuff - ax
    const hem = arm > .5 ? 1 : y - style.hem
    // nothing of the face, however low the cheeks hang
    const face = arm > .5 ? 1 : (Math.hypot(x - HEAD_AT.x, (y - HEAD_AT.y) * 1.08, z - HEAD_AT.z) - .98)
    return Math.min(neckline, sleeve, hem, face)
  }
  const inner: Cut = (x, y, z, arm) => covered(x, y, z, arm) - TRIM
  const edge: Cut = (x, y, z, arm) => Math.min(covered(x, y, z, arm), TRIM - covered(x, y, z, arm))
  group.add(layer(verts, index, skeleton, { cut: inner, lift: .152, shine: name === 'raincoat' ? 70 : 8, color: (x, y, z, arm) => style.pattern?.(x, y, z, arm) ?? (arm > .5 ? style.sleeve : style.body) }))
  group.add(layer(verts, index, skeleton, { cut: edge, lift: .172, color: () => style.trim }))
  if (name === 'hoodie') {
    // kangaroo pocket
    group.add(layer(verts, index, skeleton, {
      lift: .186, color: () => '#438a69',
      cut: (x, y, z, arm) => (arm > .3 ? -1 : Math.min(z - .5, y - .56, .98 - y, .5 - Math.abs(x) - Math.max(0, y - .8) * .9)),
    }))
  }
  // fastenings ride on the chest, so they are handed back apart from the skinned cloth
  return { group, trimmings: name === 'raincoat' ? fastenings(skin, '#235347', [1.36, 1.05, .74, .43]) : name === 'varsity' ? fastenings(skin, '#f4efe2', [1.34, 1.06, .78]) : undefined }
}

export const isTop = (name: string): name is TopName => name in STYLES

/** Buttons or a zip pull down the front, sitting on whatever the cloth's surface is there. */
function fastenings(skin: BufferGeometry, color: string, ys: readonly number[]) {
  const position = skin.getAttribute('position'), normal = skin.getAttribute('normal')
  const g = new Group(), ball = new SphereGeometry(1, 16, 10), material = new MeshPhongMaterial({ color, shininess: 90, specular: new Color('#777777') })
  for (const y of ys) {
    let z = 0
    for (let i = 0; i < position.count; i++)
      if (Math.abs(position.getX(i)) < .09 && Math.abs(position.getY(i) - y) < .07 && normal.getZ(i) > 0) z = Math.max(z, position.getZ(i))
    const b = new Mesh(ball, material)
    b.position.set(0, y, z + .168)
    b.scale.set(.062, .062, .04)
    g.add(b)
  }
  return g
}
