// Jackets are cut out of the panda's own skin: the part a garment covers is clipped out,
// puffed out past the fur and bound to the same bones, so it bends exactly as he does.
import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, type MeshPhongMaterial, type Skeleton, SkinnedMesh } from 'three'
import { HEAD_AT, NAMES } from './body'
import { smooth } from './shapes'
import { effect } from './wear/effects'
import { cloth, clear, cone, glow, gloss, group as node, hang, live, metal, orb, outline, paint, ring, slab, star, tube, v3 } from './wear/kit'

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

const cache = new WeakMap<BufferGeometry, Vert[]>()
function skinVertices(skin: BufferGeometry) {
  const known = cache.get(skin)
  if (known) return known
  const position = skin.getAttribute('position'), normal = skin.getAttribute('normal')
  const joints = skin.getAttribute('skinIndex'), weights = skin.getAttribute('skinWeight')
  const verts = Array.from({ length: position.count }, (_, i): Vert => ({
    p: [position.getX(i), position.getY(i), position.getZ(i)], n: [normal.getX(i), normal.getY(i), normal.getZ(i)],
    bones: [joints.getX(i), joints.getY(i), joints.getZ(i), joints.getW(i)], w: [weights.getX(i), weights.getY(i), weights.getZ(i), weights.getW(i)],
  }))
  cache.set(skin, verts)
  return verts
}

interface Layer { cut: Cut; lift: number; material: MeshPhongMaterial }

function layer(verts: Vert[], index: ArrayLike<number>, skeleton: Skeleton, { cut, lift, material }: Layer) {
  const position: number[] = [], normal: number[] = [], arms: number[] = [], joints: number[] = [], weights: number[] = []
  const value = (v: Vert) => cut(v.p[0]!, v.p[1]!, v.p[2]!, armShare(v))
  for (let t = 0; t < index.length; t += 3) {
    const poly = clip([verts[index[t]!]!, verts[index[t + 1]!]!, verts[index[t + 2]!]!], value)
    if (poly.length < 3) continue
    for (let i = 1; i < poly.length - 1; i++) for (const v of [poly[0]!, poly[i]!, poly[i + 1]!]) {
      const len = Math.hypot(...(v.n as [number, number, number])) || 1
      position.push(...v.p.map((x, k) => x + v.n[k]! / len * lift))
      normal.push(...v.n.map(x => x / len))
      arms.push(armShare(v))
      joints.push(...v.bones)
      weights.push(...v.w)
    }
  }
  const g = new BufferGeometry()
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['armShare', arms, 1], ['skinWeight', weights, 4]] as const)
    g.setAttribute(name, new BufferAttribute(new Float32Array(data), size))
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(joints), 4))
  const mesh = new SkinnedMesh(g, material)
  mesh.frustumCulled = false
  // the skin is in bind coordinates already, wherever the panda happens to be now
  mesh.bind(skeleton, new Matrix4())
  return mesh
}

/** A colour written out for a shader. */
const rgb = (hex: string) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})` }
const HELPERS = 'float hash(vec3 q){return fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.5453);}'

/** Cloth coloured pixel by pixel: `paint` may change `c` using `p` (where on him) and `arm`. */
function fabric(name: string, body: string, sleeve: string, paint: string, shine: number) {
  const m = cloth('#ffffff', 0)
  m.shininess = shine
  m.emissive.set('#0b0d0c')
  const before = m.onBeforeCompile
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer)
    shader.vertexShader = 'attribute float armShare;\nvarying vec3 vAt;\nvarying float vArm;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vArm = armShare;')
    shader.fragmentShader = 'varying vec3 vAt;\nvarying float vArm;\n' + HELPERS + '\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 p = vAt; float arm = vArm; vec3 c = arm > .5 ? ${rgb(sleeve)} : ${rgb(body)};
${paint}
diffuseColor.rgb = c; }`)
  }
  m.customProgramCacheKey = () => `cloth-${name}`
  return m
}

/** A point on the front of the cloth at height y, x to the side. */
type Front = (x: number, y: number, out?: number) => ReturnType<typeof v3>
interface Style {
  body: string; sleeve: string; trim: string
  /** Height of the bottom hem and how far down the arm the sleeves reach. */
  hem: number; cuff: number
  shine?: number
  /** Shader lines that paint the print. */
  pattern?: string
  /** Skin left showing inside the edges, such as the V of an open jacket. */
  open?: (x: number, y: number, z: number) => number
  buttons?: [string, number[]]
  extra?: (g: Group, front: Front) => void
}

const zipper = `if (p.z > .5 && abs(p.x) < .045) c = ${rgb('#d8dee2')};`
const vee = (top: number, bottom: number, width: number) => (x: number, y: number, z: number) =>
  z > .4 && y > bottom ? Math.abs(x) - width * Math.min(1, (y - bottom) / (top - bottom)) : 1

const lapels = (color: string, top: number, bottom: number, width: number) => (g: Group, front: Front) => {
  const m = cloth(color, .12)
  for (const s of [-1, 1]) {
    const path = [0, .25, .5, .75, 1].map(k => front(s * (width * (1 - k) + .03), top - (top - bottom) * k, .05))
    tube(g, path, .055, m)
    tube(g, [front(s * width, top, .05), front(s * (width + .2), top - .18, .06), front(s * (width * .6), top - .3, .06)], .045, m)
  }
}
const pockets = (color: string, y: number, x = .46) => (g: Group, front: Front) => {
  const m = cloth(color, .12)
  for (const s of [-1, 1]) {
    tube(g, [front(s * (x - .2), y), front(s * x, y + .015), front(s * (x + .18), y)], .032, m)
    orb(g, metal('#e8c56a'), 0, 0, 0, .035).position.copy(front(s * x, y - .08, .02))
  }
}

export const STYLES = {
  hoodie: {
    body: '#4f9d78', sleeve: '#4f9d78', trim: '#2f6a50', hem: .42, cuff: 1.6,
    extra: (g, front) => {
      const fold = cloth('#438a69'), cord = paint('#f4efe2', 20, .2)
      tube(g, [v3(-.72, 1.82, .3), v3(-.82, 1.8, -.5), v3(-.4, 1.68, -.98), v3(0, 1.64, -1.08), v3(.4, 1.68, -.98), v3(.82, 1.8, -.5), v3(.72, 1.82, .3)], .17, fold)
      orb(g, fold, 0, 1.45, -1.02, .55, .4, .26)
      for (const s of [-1, 1]) {
        const string = hang(node(g, s * .16, front(s * .16, 1.55).y, front(s * .16, 1.55, .04).z), { len: .42, stiff: 34, damp: 3 })
        tube(string, [v3(), v3(s * .04, -.22, .04), v3(s * .05, -.42, .03)], .022, cord)
        orb(string, cord, s * .05, -.45, .03, .045, .065, .045)
      }
      tube(g, [front(-.5, .56), front(-.3, .9), front(0, .93), front(.3, .9), front(.5, .56)], .028, cloth('#2f6a50'))
    },
  },
  varsity: {
    body: '#1d4a3c', sleeve: '#f4efe2', trim: '#e0a93b', hem: .46, cuff: 1.62, buttons: ['#f4efe2', [1.34, 1.06, .78]],
    pattern: `if (p.z > .5 && abs(p.x) < .045) c = ${rgb('#e0a93b')};`,
    extra: (g, front) => { const badge = node(g); badge.position.copy(front(-.38, 1.18, .02)); slab(badge, star(.16, .075), .03, metal('#ffd166')) },
  },
  raincoat: {
    body: '#ffc933', sleeve: '#ffc933', trim: '#e39b12', hem: .2, cuff: 1.6, shine: 70, buttons: ['#235347', [1.36, 1.05, .74, .43]],
    pattern: `if (p.z > .5 && abs(p.x) < .07) c = ${rgb('#f0b41f')};`, extra: pockets('#e39b12', .62),
  },
  sweater: {
    body: '#c9473f', sleeve: '#c9473f', trim: '#f4efe2', hem: .48, cuff: 1.5,
    pattern: `float zig = abs(fract(p.x * 4.) - .5) * .16; if (arm < .5 && ((p.y + zig > 1.18 && p.y + zig < 1.27) || (p.y > 1. && p.y < 1.06) || (p.y > .8 && p.y < .86))) c = ${rgb('#f4efe2')};`,
  },
  denim: {
    body: '#4a77a8', sleeve: '#4a77a8', trim: '#33597f', hem: .55, cuff: 1.55, buttons: ['#e8c56a', [1.3, 1.02, .74]], open: vee(1.75, 1.35, .25),
    pattern: `if (hash(floor(p * 38.)) > .72) c = ${rgb('#5a88b8')}; if (arm < .5 && p.z > 0. && (abs(p.y - 1.3) < .014 || abs(abs(p.x) - .26) < .012)) c = ${rgb('#e8c56a')};`,
    extra: (g, front) => { lapels('#5a88b8', 1.74, 1.4, .27)(g, front); pockets('#33597f', 1.12, .5)(g, front) },
  },
  leather: {
    body: '#232827', sleeve: '#232827', trim: '#14191a', hem: .55, cuff: 1.58, shine: 90, open: vee(1.75, 1.05, .34),
    pattern: `if (arm < .5 && p.z > .3 && abs(p.x - (p.y - .9) * .25 - .12) < .02) c = ${rgb('#d8dee2')};`,
    extra: (g, front) => {
      lapels('#343b3a', 1.74, 1.08, .36)(g, front)
      for (const s of [-1, 1]) for (const k of [0, 1, 2]) orb(g, metal('#e8eef2'), 0, 0, 0, .032).position.copy(front(s * (.46 + k * .1), 1.52 - k * .05, .02))
    },
  },
  kimono: {
    body: '#b8364e', sleeve: '#b8364e', trim: '#f6e7c8', hem: .3, cuff: 1.5, open: vee(1.75, 1.15, .28),
    pattern: `vec2 g = vec2(p.x * 2.1 + floor(p.y * 2.6) * .5, p.y * 2.6); vec2 u = fract(g) - .5; float r = length(u), edge = .23 + .07 * cos(atan(u.y, u.x) * 5.); if (r < edge) c = r < .08 ? ${rgb('#ffd166')} : ${rgb('#ffc2d1')};`,
    extra: (g, front) => {
      lapels('#f6e7c8', 1.74, 1.14, .3)(g, front)
      const obi = cloth('#235347', .14)
      tube(g, Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return v3(Math.sin(a) * 1.1, .86, Math.cos(a) * front(0, .86).z + .02) }), .1, obi, true)
      const knot = node(g); knot.position.copy(front(0, .86, .1)); orb(knot, metal('#ffd166'), 0, 0, 0, .09, .07, .05)
    },
  },
  tux: {
    body: '#171d24', sleeve: '#171d24', trim: '#0e1217', hem: .45, cuff: 1.62, shine: 40,
    pattern: `if (arm < .5 && p.z > .4 && p.y > .8 && abs(p.x) < .34 * (p.y - .8) / .95) c = ${rgb('#fbfaf6')};`,
    extra: (g, front) => {
      lapels('#2a333d', 1.72, .84, .36)(g, front)
      for (const y of [1.34, 1.14, .96]) orb(g, gloss('#171d24'), 0, 0, 0, .04).position.copy(front(0, y, .02))
      const rose = node(g); rose.position.copy(front(-.52, 1.34, .04)); orb(rose, paint('#d8434e', 30, .2), 0, 0, 0, .085, .085, .06)
    },
  },
  jersey: {
    body: '#e8eef2', sleeve: '#2f7fc4', trim: '#14508a', hem: .55, cuff: 1.2,
    pattern: `if (arm < .5 && fract(p.x * 2.2 + .25) < .5) c = ${rgb('#2f7fc4')};`,
    extra: (g, front) => {
      const n = node(g); n.position.copy(front(0, 1.18, .02))
      const m = paint('#ffd166', 40, .35)
      tube(n, [v3(-.16, .2, 0), v3(.14, .2, 0), v3(-.06, -.22, 0)], .045, m)
    },
  },
  stripes: {
    body: '#f4efe2', sleeve: '#f4efe2', trim: '#1f4e79', hem: .46, cuff: 1.55,
    pattern: `if (fract(p.y * 5.) < .45) c = ${rgb('#1f4e79')};`,
  },
  puffer: {
    body: '#f2782f', sleeve: '#f2782f', trim: '#26332f', hem: .5, cuff: 1.58, shine: 60,
    pattern: `if (fract((arm > .5 ? abs(p.x) : p.y) * 4.2) < .13) c = ${rgb('#c4551a')}; ${zipper}`,
    extra: (g, front) => {
      const pad = paint('#f2782f', 60, .14)
      for (const y of [1.36, 1.12, .88, .64]) for (const s of [-1, 1]) tube(g, [front(s * .07, y, -.02), front(s * .35, y + .02, .02), front(s * .68, y, -.02)], .065, pad)
    },
  },
  space: {
    body: '#eef2f5', sleeve: '#eef2f5', trim: '#8f9aa3', hem: .34, cuff: 1.62, shine: 50,
    pattern: `if (abs(p.y - .56) < .05) c = ${rgb('#8f9aa3')}; if (arm > .5 && abs(abs(p.x) - 1.3) < .06) c = ${rgb('#f2782f')};`,
    extra: (g, front) => {
      const box = node(g); box.position.copy(front(0, 1.14, .04))
      slab(box, outline([[-.3, -.2], [.3, -.2], [.3, .2], [-.3, .2]]), .08, paint('#3a464e', 40))
      ;['#ff4d5e', '#ffd166', '#59ffb0'].forEach((c, i) => {
        const m = glow(c), lamp = live(node(box, -.15 + i * .15, .06, .07), t => { lamp.scale.setScalar(.75 + .35 * Math.max(0, Math.sin(t * 3 + i * 2))) })
        orb(lamp, m, 0, 0, 0, .05)
      })
      for (const y of [-.07, -.13]) tube(box, [v3(-.2, y, .08), v3(.2, y, .08)], .012, paint('#8fe3ff', 40, .5))
      tube(g, [front(-.3, 1.14, .05), front(-.62, 1.32, .12), front(-.6, 1.62, .06)], .04, paint('#8f9aa3', 60))
      ring(g, metal('#c3ccd2'), 0, 1.72, 0, .84, .07, true).scale.set(1.04, .98, 1)
    },
  },
  overalls: {
    body: '#3f6ea5', sleeve: '#f4efe2', trim: '#2a4c75', hem: .25, cuff: 1.35,
    pattern: `if (!(arm < .5 && (p.y < 1. || (p.z > .3 && p.y < 1.32 && abs(p.x) < .46) || abs(abs(p.x) - .42) < .085))) c = fract(p.y * 7.) < .4 && abs(p.x) < 1.35 ? ${rgb('#d9534a')} : ${rgb('#f4efe2')};`,
    extra: (g, front) => {
      for (const s of [-1, 1]) orb(g, metal('#ffc53d'), 0, 0, 0, .075, .075, .04).position.copy(front(s * .42, 1.3, .03))
      const pocket = node(g); pocket.position.copy(front(0, 1.1, .02))
      tube(pocket, [v3(-.2, .09, 0), v3(-.18, -.12, .01), v3(0, -.17, .02), v3(.18, -.12, .01), v3(.2, .09, 0)], .022, paint('#e8c56a', 20, .2), true)
    },
  },
  batik: {
    body: '#5b3418', sleeve: '#5b3418', trim: '#e0b15a', hem: .42, cuff: 1.45, buttons: ['#e0b15a', [1.34, 1.08, .82]], open: vee(1.75, 1.45, .2),
    pattern: `float u = p.x * 3.2 + p.z * .4, v = p.y * 3.2; float d = abs(fract(u + v) - .5), e = abs(fract(u - v) - .5), r = length(vec2(fract(u), fract(v)) - .5); if (r < .24) c = ${rgb('#9a5a22')}; if (r < .14) c = ${rgb('#f3e3c2')}; if (d < .05 || e < .05) c = ${rgb('#e0b15a')};`,
    extra: (g, front) => lapels('#e0b15a', 1.73, 1.48, .2)(g, front),
  },
  hawaii: {
    body: '#22a3a0', sleeve: '#22a3a0', trim: '#f6e7c8', hem: .5, cuff: 1.25, open: vee(1.75, 1.05, .26), buttons: ['#f6e7c8', [.94, .72]],
    pattern: `vec2 g = vec2(p.x * 1.9 + floor(p.y * 2.3) * .5, p.y * 2.3); vec2 u = fract(g) - .5; float r = length(u), edge = .28 + .09 * cos(atan(u.y, u.x) * 5.); vec2 l = fract(g + vec2(.5, .5)) - .5; if (length(l * vec2(1., 2.4) * mat2(.8, -.6, .6, .8)) < .22) c = ${rgb('#8fd65a')}; if (r < edge) c = r < .08 ? ${rgb('#ffd166')} : ${rgb('#ff6f7d')};`,
    extra: (g, front) => lapels('#2fbcb8', 1.74, 1.1, .28)(g, front),
  },
  xmas: {
    body: '#1f6b46', sleeve: '#1f6b46', trim: '#c9342f', hem: .46, cuff: 1.52,
    pattern: `vec2 g = p.xy * 4.5; g.x += floor(g.y) * .5; if (length(fract(g) - .5) < .13) c = ${rgb('#f4f7f5')}; if (arm < .5 && abs(p.y - .66 - abs(fract(p.x * 3.4) - .5) * .2) < .035) c = ${rgb('#c9342f')};`,
    extra: (g, front) => {
      const tree = node(g); tree.position.copy(front(0, 1.14, .02))
      const leaf = paint('#8fd65a', 20, .25)
      for (const [y, r] of [[-.12, .26], [.04, .2], [.18, .14]] as const) cone(tree, leaf, 0, y, 0, r, .22, 24).scale.z = .3
      slab(tree, star(.085, .037), .03, glow('#ffd166'), 0, .34, .02)
      ;([['#ff4d5e', -.1, -.12], ['#ffd166', .09, -.07], ['#59b8ff', -.04, .03], ['#ff7ae0', .05, .15]] as const).forEach(([c, x, y], i) => {
        const bulb = live(node(tree, x, y, .09), t => { bulb.scale.setScalar(.6 + .7 * Math.max(0, Math.sin(t * 4 + i * 1.7))) })
        orb(bulb, glow(c), 0, 0, 0, .042)
      })
      effect(g, { kind: 'flake', colors: ['#ffffff', '#cfe8ff'], count: 18, size: .14, life: 3.6, from: [0, 2.1, .8], spread: [1.5, .3, .6], drift: [0, -.55, 0], wobble: .2 })
    },
  },
  cardigan: {
    body: '#d9c3a0', sleeve: '#d9c3a0', trim: '#a8845c', hem: .38, cuff: 1.56, open: vee(1.75, .95, .32), buttons: ['#7a5230', [.86, .66]],
    pattern: `if (arm < .5 && fract(p.x * 9.) < .28) c = ${rgb('#cbb18a')};`,
    extra: (g, front) => { lapels('#a8845c', 1.73, .98, .34)(g, front); pockets('#a8845c', .7)(g, front) },
  },
  armor: {
    body: '#aab7c0', sleeve: '#76848f', trim: '#d9a441', hem: .5, cuff: 1.5, shine: 120,
    pattern: `if (arm > .5) { if (fract(abs(p.x) * 6.) < .18) c = ${rgb('#55626c')}; } else { if (fract(p.y * 3.3) < .1 && p.y < 1.) c = ${rgb('#55626c')}; if (p.z > .3 && abs(p.x) < .03) c = ${rgb('#d9a441')}; }`,
    extra: (g, front) => {
      const steel = metal('#b9c6ce'), gold = metal('#e0a93b')
      for (const s of [-1, 1]) {
        orb(g, steel, s * .9, 1.68, .02, .34, .2, .42).rotation.z = -s * .45
        tube(g, [v3(s * .66, 1.82, .4), v3(s * 1.04, 1.68, .34), v3(s * 1.18, 1.52, .06)], .035, gold)
      }
      const crest = node(g); crest.position.copy(front(0, 1.2, .04))
      slab(crest, outline([[-.2, .18], [.2, .18], [.18, -.06], [0, -.24], [-.18, -.06]]), .05, gold)
      orb(crest, gloss('#e8456b', .5), 0, .03, .06, .08, .09, .04)
      effect(crest, { kind: 'spark', colors: ['#ffffff', '#fff2a8'], count: 8, size: .2, from: [0, -.1, .15], spread: [.7, .45, .05], drift: [0, .02, 0] })
    },
  },
  galaxy: {
    body: '#2b2260', sleeve: '#2b2260', trim: '#59d8ff', hem: .4, cuff: 1.58, shine: 40,
    pattern: `float swirl = sin(p.x * 2.3 + p.y * 3.1 + sin(p.z * 2. + p.y)); c = mix(c, ${rgb('#4a35a0')}, smoothstep(.3, .6, swirl)); c = mix(c, ${rgb('#8a3fb0')}, smoothstep(.65, .95, swirl)); c = mix(c, ${rgb('#1f5f8f')}, smoothstep(.55, .9, -swirl)); vec3 cell = floor(p * 13.); if (hash(cell) > .9 && length(fract(p * 13.) - .5) < .3) c = ${rgb('#fff6c8')};`,
    extra: (g, front) => {
      const moon = node(g); moon.position.copy(front(.4, 1.22, .03))
      orb(moon, glow('#ffe9a8'), 0, 0, 0, .11, .11, .04)
      const orbit = live(node(g, 0, 1.0, 0), t => { orbit.rotation.y = t * .8 })
      ;['#59d8ff', '#ff7ae0', '#ffd166'].forEach((c, i) => { const a = i * 2.1; orb(orbit, clear(c, .95, .9), Math.sin(a) * 1.45, Math.sin(a * 2) * .2, Math.cos(a) * 1.45, .085) })
      effect(g, { kind: 'spark', colors: ['#ffffff', '#59d8ff', '#ff9ae8'], count: 24, size: .19, life: 2.2, from: [0, 1.1, .2], spread: [1.5, .9, 1.1], drift: [0, .12, 0] })
    },
  },
  safety: {
    body: '#c8f23a', sleeve: '#26332f', trim: '#ff8a1f', hem: .5, cuff: 1.55, open: vee(1.75, 1.3, .24),
    pattern: `if (arm < .5 && (abs(p.y - .82) < .055 || abs(p.y - 1.02) < .03 || abs(abs(p.x) - .5) < .055)) c = ${rgb('#e8eef2')}; ${zipper}`,
    extra: (g, front) => pockets('#ff8a1f', .66)(g, front),
  },
} satisfies Record<string, Style>

export type TopName = keyof typeof STYLES

const TRIM = .085

/** The cloth and its ribbing, all on the skeleton of the skin it was cut from. */
export function garment(skin: BufferGeometry, skeleton: Skeleton, name: TopName) {
  const style: Style = STYLES[name], group = new Group()
  const verts = skinVertices(skin), index = skin.getIndex()!.array
  const covered: Cut = (x, y, z, arm) => {
    const ax = Math.abs(x)
    const neckline = 1.69 + .18 * smooth(.55, .95, ax) - .06 * smooth(.3, .9, z) - y
    const sleeve = style.cuff - ax
    const hem = arm > .5 ? 1 : y - style.hem
    // nothing of the face, however low the cheeks hang
    const face = arm > .5 ? 1 : (Math.hypot(x - HEAD_AT.x, (y - HEAD_AT.y) * 1.08, z - HEAD_AT.z) - .98)
    const gap = arm > .5 || !style.open ? 1 : style.open(x, y, z)
    return Math.min(neckline, sleeve, hem, face, gap)
  }
  const inner: Cut = (x, y, z, arm) => covered(x, y, z, arm) - TRIM
  const edge: Cut = (x, y, z, arm) => Math.min(covered(x, y, z, arm), TRIM - covered(x, y, z, arm))
  const shine = style.shine ?? 8
  group.add(layer(verts, index, skeleton, { cut: inner, lift: .152, material: fabric(name, style.body, style.sleeve, style.pattern ?? '', shine) }))
  group.add(layer(verts, index, skeleton, { cut: edge, lift: .172, material: fabric(`${name}-trim`, style.trim, style.trim, '', shine) }))

  // where the cloth's surface is, for things that sit on it
  const position = skin.getAttribute('position'), normal = skin.getAttribute('normal')
  const front: Front = (x, y, out = 0) => {
    let z = 0
    for (let i = 0; i < position.count; i++)
      if (normal.getZ(i) > 0 && Math.abs(position.getX(i) - x) < .09 && Math.abs(position.getY(i) - y) < .07) z = Math.max(z, position.getZ(i))
    return v3(x, y, (z || .9) + .172 + out)
  }
  // fastenings ride on the chest, so they are handed back apart from the skinned cloth
  const trimmings = new Group()
  if (style.buttons) {
    const [color, ys] = style.buttons, m = gloss(color)
    for (const y of ys) orb(trimmings, m, 0, 0, 0, .062, .062, .04).position.copy(front(0, y))
  }
  style.extra?.(trimmings, front)
  return { group, trimmings: trimmings.children.length ? trimmings : undefined }
}

export const isTop = (name: string): name is TopName => name in STYLES
