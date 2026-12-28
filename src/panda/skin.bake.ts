// Runs at build time (scripts/bake.mjs), never in the browser. It blends the parts of the
// body as distance fields, turns them into one mesh and packs it into a small binary file,
// so a phone only has to unpack it.
import { Color, type Vector3 } from 'three'
import { HEAD_AT, JOINT, NAMES, type BoneName } from './body'
import { MUZZLE, NOSE, EYES, dirOf, headPoint, smooth, v3 } from './shapes'

const STEP = .062
const MIN = [-2.4, -.76, -1.25] as const, MAX = [2.4, 3.72, 1.6] as const

const WHITE = new Color('#fffaf1'), SNOW = new Color('#ffffff'), SHADE = new Color('#dde9e1'), RIDGE = new Color('#e3ece6')

// ---- distance fields
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * .25
}

const q = v3(), dir = v3()
function headField(p: Vector3) {
  q.subVectors(p, HEAD_AT)
  const r = q.length()
  if (r > 1.9) return r - 1.5
  return r - headPoint(dir.copy(q).divideScalar(r || 1)).length()
}
function torsoField(p: Vector3) {
  const x = p.x, y = p.y - 1.02, z = p.z + .08
  const r = Math.hypot(x, y, z) || 1e-6
  // flatter underneath, so the legs show below the belly
  const dx = x / r, dy = y / r, dz = z / r
  const a = 1.04 * (1 + .13 * Math.max(0, -dy)), c = .86 + .07 * Math.max(0, dz) * Math.max(0, -dy)
  return r - 1 / Math.hypot(dx / a, dy / (dy < 0 ? .88 : 1), dz / c)
}

interface Seg { a: Vector3; b: Vector3; ra: number; rb: number }
const seg = (a: Vector3, b: Vector3, ra: number, rb: number): Seg => ({ a, b, ra, rb })
let along = 0
function segField(p: Vector3, s: Seg) {
  const ax = s.b.x - s.a.x, ay = s.b.y - s.a.y, az = s.b.z - s.a.z
  const px = p.x - s.a.x, py = p.y - s.a.y, pz = p.z - s.a.z
  along = Math.min(1, Math.max(0, (px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az)))
  return Math.hypot(px - ax * along, py - ay * along, pz - az * along) - (s.ra + (s.rb - s.ra) * along)
}

const neck = seg(v3(0, 1.42, -.02), v3(0, 1.86, .08), .64, .6)
const chains = [-1, 1].map(s => [seg(JOINT.shoulder(s), JOINT.elbow(s), .36, .29), seg(JOINT.elbow(s), JOINT.hand(s), .29, .24)])
const legs = [-1, 1].map(s => [seg(JOINT.hip(s), JOINT.knee(s), .46, .37), seg(JOINT.knee(s), JOINT.foot(s), .37, .31)])

/** Distance to a two-bone chain; `chainAt` runs 0 to 2 from its root to its tip. */
let chainAt = 0
function chainField(p: Vector3, chain: Seg[]) {
  const d0 = segField(p, chain[0]!), t0 = along
  const d1 = segField(p, chain[1]!), t1 = along
  chainAt = d0 < d1 ? t0 : 1 + t1
  return smin(d0, d1, .06)
}

function field(p: Vector3) {
  let d = smin(torsoField(p), segField(p, neck), .2)
  d = smin(d, headField(p), .16)
  const side = p.x < 0 ? 0 : 1
  d = smin(d, chainField(p, chains[side]!), .1)
  return smin(d, chainField(p, legs[side]!), .1)
}

// ---- surface nets
function surface() {
  const n = [0, 1, 2].map(i => Math.ceil((MAX[i]! - MIN[i]!) / STEP) + 1) as [number, number, number]
  const [nx, ny, nz] = n
  const values = new Float32Array(nx * ny * nz).fill(NaN)
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  const probe = v3()
  const sample = (i: number, j: number, k: number) => {
    const id = at(i, j, k)
    let d = values[id]!
    if (d !== d) values[id] = d = field(probe.set(MIN[0] + i * STEP, MIN[1] + j * STEP, MIN[2] + k * STEP))
    return d
  }

  const position: number[] = [], cell = new Map<number, number>(), corner = new Float32Array(8), BLOCK = 4
  // blocks whose middle is far from the skin are skipped without being sampled
  for (let bk = 0; bk < nz - 1; bk += BLOCK) for (let bj = 0; bj < ny - 1; bj += BLOCK) for (let bi = 0; bi < nx - 1; bi += BLOCK) {
    const h = BLOCK * STEP / 2
    probe.set(MIN[0] + bi * STEP + h, MIN[1] + bj * STEP + h, MIN[2] + bk * STEP + h)
    if (Math.abs(field(probe)) > h * 2.6) continue
    for (let k = bk; k < Math.min(bk + BLOCK, nz - 1); k++)
      for (let j = bj; j < Math.min(bj + BLOCK, ny - 1); j++)
        for (let i = bi; i < Math.min(bi + BLOCK, nx - 1); i++) {
          let inside = 0
          for (let c = 0; c < 8; c++) if ((corner[c] = sample(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))) < 0) inside++
          if (!inside || inside === 8) continue
          let x = 0, y = 0, z = 0, count = 0
          for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
            if (c & bit) continue
            const a = corner[c]!, b = corner[c | bit]!
            if (a < 0 === b < 0) continue
            const t = a / (a - b)
            x += (c & 1) + (bit === 1 ? t : 0)
            y += (c >> 1 & 1) + (bit === 2 ? t : 0)
            z += (c >> 2) + (bit === 4 ? t : 0)
            count++
          }
          cell.set(at(i, j, k), position.length / 3)
          position.push(MIN[0] + (i + x / count) * STEP, MIN[1] + (j + y / count) * STEP, MIN[2] + (k + z / count) * STEP)
        }
  }

  const index: number[] = []
  const stride = [1, nx, nx * ny]
  for (const id of cell.keys()) {
    const i = id % nx, j = Math.floor(id / nx) % ny, k = Math.floor(id / (nx * ny)), c = [i, j, k]
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3, w = (axis + 2) % 3
      if (!c[u] || !c[w]) continue
      const a = values[id]!, b = values[id + stride[axis]!]!
      if (a !== a || b !== b || a < 0 === b < 0) continue
      const quad = [cell.get(id - stride[u]! - stride[w]!), cell.get(id - stride[w]!), cell.get(id), cell.get(id - stride[u]!)]
      if (quad.some(v => v === undefined)) continue
      const [p, r, s, t] = quad as number[]
      if (a < 0) index.push(p!, r!, s!, p!, s!, t!)
      else index.push(p!, s!, r!, p!, t!, s!)
    }
  }
  return { position: new Float32Array(position), index }
}

// ---- colour, fur length and weights
const tint = new Color()
/** How black the last painted spot is; the shader cuts it at one half, hair by hair. */
let ink = 0
const patchCentres = [-1, 1].map(s => {
  const c = dirOf(s * .43, -.05, .9), u = v3(0, 1, 0).cross(c).normalize()
  return { c, u, w: c.clone().cross(u), tilt: -s * .62 }
})
function paintHead(p: Vector3) {
  const rel = q.subVectors(p, HEAD_AT), d = dir.copy(rel).normalize()
  let dark = 0
  for (const { c, u, w, tilt } of patchCentres) {
    if (d.dot(c) < .5) continue
    const dx = d.dot(u), dy = d.dot(w)
    const long = dx * Math.sin(tilt) + dy * Math.cos(tilt), across = dx * Math.cos(tilt) - dy * Math.sin(tilt)
    dark = Math.max(dark, 1 - smooth(.78, 1.22, Math.hypot(long / .43, across / (.292 * (1 - .34 * long)))))
  }
  const muzzle = 1 - smooth(.27, .43, d.angleTo(MUZZLE))
  tint.copy(WHITE).lerp(SHADE, smooth(-.66, -1, d.y)).lerp(SNOW, muzzle)
  ink = dark
  // a faint crease under the brow, so the forehead reads as soft fur with a shape
  if (rel.z > .4) {
    const x = Math.abs(rel.x)
    const under = Math.exp(-(((rel.y - (.4 - .12 * smooth(.25, .66, x))) / .05) ** 2)) * smooth(.14, .24, x) * (1 - smooth(.6, .72, x))
    tint.lerp(RIDGE, under * .7 * (1 - dark))
  }
  const eye = Math.min(d.angleTo(EYES[0]!), d.angleTo(EYES[1]!))
  let len = 1 + .7 * smooth(.45, .85, Math.abs(d.x)) * smooth(.1, -.45, d.y)
  len *= (1 - .36 * dark) * (1 - .84 * muzzle) * smooth(.21, .36, eye) * smooth(.1, .2, d.angleTo(NOSE))
  return len
}
/** The black saddle runs over the shoulders and all the way round the back. */
function paintTorso(p: Vector3) {
  const band = smooth(1.3, 1.42, p.y - .1 * p.x * p.x) * (1 - smooth(1.66, 1.78, p.y))
  tint.copy(WHITE).lerp(SHADE, smooth(.8, .1, p.y) * .7).lerp(SNOW, smooth(.4, .75, p.z) * .7)
  ink = band
  return p.z > .6 && Math.abs(p.x) < .22 && p.y > .98 && p.y < 1.45 ? .35 : 1.05
}

/** How much of the sky a point can see: creases under the chin, the arms and the belly get less. */
function openness(at: Vector3, n: Vector3) {
  let hidden = 0
  for (const [reach, weight] of [[.1, .5], [.24, .3], [.48, .2]] as const)
    hidden += weight * Math.max(0, reach - field(ray.copy(at).addScaledVector(n, reach))) / reach
  return 1 - Math.min(1, hidden * 1.25)
}
const ray = v3(), SHADOW = new Color('#7f9d96'), WHITE_LIGHT = new Color(1, 1, 1)

/** Layout: two uint32 counts, then the 16-bit arrays, then the 8-bit ones. Read by unpackSkin in body.ts. */
export function bakeSkin() {
  const { position, index } = surface()
  const count = position.length / 3
  const normal = new Float32Array(count * 3), color = new Float32Array(count * 3), len = new Float32Array(count)
  const inks = new Float32Array(count)
  const face = new Float32Array(count), belly = new Float32Array(count)
  const joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4)
  const p = v3(), g = v3(), probe = v3(), mixed = new Color()
  const share = new Float32Array(NAMES.length)
  const bone = (name: BoneName) => NAMES.indexOf(name)

  for (let v = 0; v < count; v++) {
    p.fromArray(position, v * 3)
    // pull the vertex exactly onto the blended surface and read its normal there
    for (let pass = 0; pass < 2; pass++) {
      const e = .012, d = field(p)
      g.set(
        field(probe.copy(p).setX(p.x + e)) - field(probe.copy(p).setX(p.x - e)),
        field(probe.copy(p).setY(p.y + e)) - field(probe.copy(p).setY(p.y - e)),
        field(probe.copy(p).setZ(p.z + e)) - field(probe.copy(p).setZ(p.z - e)),
      ).normalize()
      p.addScaledVector(g, -Math.max(-STEP / 2, Math.min(STEP / 2, d)))
    }
    p.toArray(position, v * 3)
    g.toArray(normal, v * 3)

    const side = p.x < 0 ? 0 : 1, L = side ? 'R' : 'L'
    const dHead = headField(p), dNeck = segField(p, neck), dTorso = torsoField(p)
    const dArm = chainField(p, chains[side]!), armAt = chainAt
    const dLeg = chainField(p, legs[side]!), legAt = chainAt
    const nearest = Math.min(dHead, dNeck, dTorso, dArm, dLeg)
    const near = (d: number) => Math.exp(-(d - nearest) / .05)
    const wHead = near(dHead), wNeck = near(dNeck), wTorso = near(dTorso), wArm = near(dArm), wLeg = near(dLeg)
    const total = wHead + wNeck + wTorso + wArm + wLeg

    share.fill(0)
    share[bone('head')] = wHead
    share[bone('neck')] = wNeck
    const hips = 1 - smooth(.55, 1.05, p.y), chest = smooth(1.0, 1.42, p.y)
    share[bone('hips')] += wTorso * hips
    share[bone('chest')] += wTorso * chest
    share[bone('spine')] += wTorso * Math.max(0, 1 - hips - chest)
    const root = .65 * (1 - smooth(0, .5, armAt)), upper = 1 - smooth(.72, 1.28, armAt)
    share[bone('chest')] += wArm * root
    share[bone(`arm${L}`)] += wArm * (1 - root) * upper
    share[bone(`fore${L}`)] += wArm * (1 - root) * (1 - upper)
    const seat = .7 * (1 - smooth(0, .7, legAt)), foot = smooth(1.45, 1.85, legAt)
    share[bone('hips')] += wLeg * seat
    share[bone(`leg${L}`)] += wLeg * (1 - seat) * (1 - foot)
    share[bone(`foot${L}`)] += wLeg * (1 - seat) * foot

    const top = [...share.keys()].sort((a, b) => share[b]! - share[a]!).slice(0, 4)
    const sum = top.reduce((s, i) => s + (share[i]! > total * .012 ? share[i]! : 0), 0)
    top.forEach((i, k) => {
      joints[v * 4 + k] = i
      weights[v * 4 + k] = share[i]! > total * .012 ? share[i]! / sum : 0
    })

    mixed.setRGB(0, 0, 0)
    let fur = 0
    const blend = (w: number) => { mixed.r += tint.r * w / total; mixed.g += tint.g * w / total; mixed.b += tint.b * w / total }
    fur += paintHead(p) * wHead; blend(wHead)
    const headInk = ink
    fur += paintTorso(p) * (wTorso + wNeck); blend(wTorso + wNeck)
    const torsoInk = ink
    fur += wArm + wLeg; mixed.r /= Math.max(1e-6, 1 - (wArm + wLeg) / total); mixed.g /= Math.max(1e-6, 1 - (wArm + wLeg) / total); mixed.b /= Math.max(1e-6, 1 - (wArm + wLeg) / total)
    // a limb is black exactly where it is nearer than the rest of the body, so its outline stays crisp
    const limb = Math.max(0, Math.min(1, .5 + (Math.min(dHead, dNeck, dTorso) - Math.min(dArm, dLeg)) / .12))
    const own = (headInk * wHead + torsoInk * (wTorso + wNeck)) / Math.max(1e-6, wHead + wNeck + wTorso)
    inks[v] = Math.max(limb, own)
    if (wHead + wNeck + wTorso < total * .02) mixed.copy(WHITE)
    const open = openness(p, g)
    mixed.multiply(tint.copy(SHADOW).lerp(WHITE_LIGHT, open))
    color.set([mixed.r, mixed.g, mixed.b], v * 3)
    len[v] = fur / total
    face[v] = p.z - HEAD_AT.z > .35 ? wHead / total : 0
    belly[v] = wTorso / total
  }

  if (count > 65535) throw new Error(`skin has ${count} vertices, too many for 16-bit indices`)
  const parts = [
    Uint32Array.of(count, index.length),
    Int16Array.from(position, x => Math.round(x * 8000)),
    Uint16Array.from(color, x => Math.round(x * 65535)),
    Uint16Array.from(len, x => Math.round(x * 20000)),
    Uint16Array.from(index),
    Int8Array.from(normal, x => Math.round(x * 127)),
    Uint8Array.from(face, x => Math.round(x * 255)),
    Uint8Array.from(belly, x => Math.round(x * 255)),
    Uint8Array.from(weights, x => Math.round(x * 255)),
    Uint8Array.from(joints),
    Uint8Array.from(inks, x => Math.round(x * 255)),
  ]
  const out = new Uint8Array(parts.reduce((n, p) => n + p.byteLength, 0))
  let at = 0
  for (const p of parts) {
    out.set(new Uint8Array(p.buffer), at)
    at += p.byteLength
  }
  return out
}
