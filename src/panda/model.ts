// Builds the panda: furry body, paws with pads, a face that can act, and its props.
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, type Material, type Object3D, PlaneGeometry, Shape,
  SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { Fur, type Painter } from './fur'
import { EYES, MUZZLE, NOSE, ball, blob, dirOf, headNormal, headPoint, limb, onFace, smooth, v3 } from './shapes'
import * as tex from './textures'
import type { MouthShape } from './moods'

const WHITE = new Color('#fffaf1'), SNOW = new Color('#ffffff'), SHADE = new Color('#dde9e1'), BLACK = new Color('#151d1b')
const BROWN = new Color('#232a27'), EAR = new Color('#6a4556'), EARDEEP = new Color('#d98a9f')

const std = (color: string, roughness = .75, extra: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
  new MeshStandardMaterial({ color, roughness, ...extra })
const gloss = (color: string, roughness = .18) => new MeshStandardMaterial({ color, roughness })

function add<T extends Object3D>(parent: Object3D, child: T, x = 0, y = 0, z = 0) {
  child.position.set(x, y, z)
  parent.add(child)
  return child
}
const part = (name: string, parent: Object3D, x = 0, y = 0, z = 0) => {
  const g = add(parent, new Group(), x, y, z)
  g.userData.part = name
  return g
}
const tube = (points: Vector3[], radius: number, material: Material, closed = false) =>
  new Mesh(new TubeGeometry(new CatmullRomCurve3(points, closed), Math.max(24, points.length * 3), radius, 10, closed), material)

/** A line with rounded ends. */
function stroke(points: Vector3[], radius: number, material: Material) {
  const g = new Group()
  g.add(tube(points, radius, material))
  for (const end of [points[0]!, points.at(-1)!]) add(g, new Mesh(new SphereGeometry(radius, 10, 8), material), end.x, end.y, end.z)
  return g
}

export interface EyeRig { root: Group; ball: Group; lid: Mesh; arc: Group; closed: Group; squeeze: Group; glints: Group }
export type Glyph = 'z' | 'note' | 'dot' | 'anger' | 'sweat' | 'swirl'

export interface Rig {
  root: Group; body: Group; head: Group; ears: [Group, Group]; waveArm: Group; elbow: Group; feet: Group[]; tail: Group; bell: Group; scarfTail: Group
  nose: Group; eyes: [EyeRig, EyeRig]; blush: Mesh[]; brows: Group; droop: Group; hearts: Group; shades: Group; tongue: Group
  leaves: Group[]; glyphs: Record<Glyph, Sprite[]>; bamboo: Group
  butterfly: Group; wings: [Group, Group]; falling: Group
  stick: Group; snack: Group; skull: Group; wavePaw: Group; shadesGrip: Vector3
  setMouth: (m: MouthShape) => void
  mouthFrom: (a: MouthShape, b: MouthShape, t: number) => MouthShape
}

export function buildPanda(fur: Fur): Rig {
  const root = new Group()
  const pad = gloss('#f7879f', .42), ink = std('#151d1b', .9)
  const glossBlack = gloss('#121016', .16), white = new MeshBasicMaterial({ color: '#ffffff' })

  const plain = (color: Color, len = 1): Painter => () => ({ color, len })
  const furry = (parent: Object3D, geometry: BufferGeometry, paint: Painter, x = 0, y = 0, z = 0) => add(parent, fur.grow(geometry, paint), x, y, z)

  /** Pads and toe beans laid on the front of a paw that is an ellipsoid (a, b, c). */
  const dressPaw = (parent: Object3D, a: number, b: number, c: number, toes: number, spread: number, up: 1 | -1, scale = 1) => {
    const front = (x: number, y: number) => c * Math.sqrt(Math.max(.06, 1 - (x / a) ** 2 - (y / b) ** 2)) + .03
    const py = -up * b * .2
    const main = add(parent, new Mesh(blob(d => v3(d.x * a * .5 * (1 + .12 * d.y * up), d.y * b * .37 - up * .035 * Math.exp(-((d.x / .28) ** 2)) * Math.max(0, -d.y * up), d.z * .075), 40, 28), pad), 0, py, front(0, py) - .012)
    main.rotation.x = -py * .35
    for (let i = 0; i < toes; i++) {
      const angle = (i / (toes - 1) - .5) * spread
      const x = Math.sin(angle) * a * .66, y = up * Math.cos(angle) * b * .6
      const bean = add(parent, new Mesh(ball(.064 * scale, .08 * scale, .055 * scale, 20, 16), pad), x, y, front(x, y) - .012)
      bean.rotation.set(-y * .9, x * .9, -angle * up)
    }
  }
  const pawFur = (a: number, b: number): Painter => p => ({ color: p.z > 0 && Math.hypot(p.x / a, p.y / b) < .9 ? BROWN : BLACK, len: p.z > 0 ? smooth(.62, 1.08, Math.hypot(p.x / a, p.y / b)) * .9 + .06 : 1 })

  // ---- body, tail and hind legs
  const body = add(root, new Group())
  const feet: Group[] = []
  const torso = blob(d => v3(d.x * 1.04 * (1 + .13 * Math.max(0, -d.y)), d.y * 1.0, d.z * (.86 + .07 * Math.max(0, d.z) * Math.max(0, -d.y))), 80, 60)
  furry(body, torso, p => {
    const band = smooth(.3, .42, p.y - .1 * p.x * p.x)
    const color = WHITE.clone().lerp(SHADE, smooth(-.25, -.95, p.y)).lerp(SNOW, smooth(.5, .85, p.z) * .7).lerp(BLACK, band)
    return { color, len: p.z > .7 && Math.abs(p.x) < .22 && p.y > -.02 && p.y < .42 ? .35 : 1.05 }
  }, 0, 1.02, -.08)

  const tail = add(root, new Group(), .72, .5, -.6)
  furry(tail, ball(.34, .31, .32), plain(WHITE, 1.6), .08, 0, -.1)

  for (const side of [-1, 1] as const) {
    furry(body, limb([v3(side * .5, .66, -.05), v3(side * .84, .54, .42), v3(side * .98, .5, .8)], t => .45 - .06 * t), plain(BLACK))
    const foot = part('foot', body, side * 1.02, .52, .92)
    feet.push(foot)
    foot.rotation.set(-.08, side * .2, side * -.14)
    furry(foot, ball(.45, .47, .3, 56, 44), pawFur(.45, .47))
    dressPaw(foot, .45, .47, .3, 5, 2.35, 1, 1.06)
  }

  // ---- neck scarf, knot and medallion
  const cloth = new MeshStandardMaterial({ map: tex.cloth(), roughness: .82, side: DoubleSide })
  cloth.map!.repeat.set(4, 1)
  const collar = add(body, new Mesh(new TorusGeometry(.76, .165, 24, 96), cloth), 0, 1.55, .1)
  collar.rotation.x = Math.PI / 2 + .14
  collar.scale.set(1.06, 1.04, 1)
  const knot = add(body, new Mesh(ball(.2, .17, .15), std('#235347', .7)), .5, 1.42, .94)
  knot.rotation.z = -.4
  const scarfTail = add(body, new Group(), .52, 1.36, 1.0)
  const weave = cloth.map!.clone()
  weave.repeat.set(1, 1)
  weave.center.set(.5, .5)
  weave.rotation = Math.PI / 2
  const thread = std('#daf1de', .8)
  for (const [lean, length, depth] of [[.22, .74, .03], [-.14, .56, .08]] as const) {
    const strip = new PlaneGeometry(.26, length, 8, 20)
    const pos = strip.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) - length / 2, k = -y / length
      let x = pos.getX(i) * (1 + k * .35)
      const notch = k > .96 ? .09 * (1 - Math.abs(x) / .18) : 0
      pos.setXYZ(i, x + lean * k, y + notch, Math.sin(k * 5 + x * 8) * .035 + k * .12)
    }
    strip.computeVertexNormals()
    add(scarfTail, new Mesh(strip, new MeshStandardMaterial({ map: weave, color: depth > .05 ? '#dddddd' : '#ffffff', roughness: .82, side: DoubleSide })), 0, 0, depth)
    for (let i = 0; i < 6; i++) {
      const x = lean + (i / 5 - .5) * .3
      scarfTail.add(stroke([v3(x, -length + .01, depth + .12), v3(x + lean * .12, -length - .075, depth + .13)], .012, thread))
    }
  }

  const gold = std('#ffc93d', .26, { metalness: .85 })
  const bell = part('bell', body, 0, 1.4, 1.08)
  add(bell, new Mesh(new TorusGeometry(.055, .018, 10, 24), gold), 0, -.03, 0)
  const medal = add(bell, new Mesh(new CylinderGeometry(.18, .18, .055, 48), [gold, new MeshStandardMaterial({ map: tex.coin(), roughness: .32, metalness: .45 }), gold]), 0, -.24, .03)
  medal.rotation.set(Math.PI / 2, Math.PI / 2, 0)
  add(bell, new Mesh(new TorusGeometry(.18, .022, 12, 48), gold), 0, -.24, .058)

  // ---- head
  const head = add(root, new Group(), 0, 1.76, .1)
  const skull = add(head, new Group(), 0, .72, 0)
  const patch = (p: Vector3, side: -1 | 1) => {
    const c = dirOf(side * .43, -.05, .9)
    if (p.dot(c) < .5) return 0
    const u = v3(0, 1, 0).cross(c).normalize(), w = c.clone().cross(u)
    const dx = p.dot(u), dy = p.dot(w), tilt = -side * .62
    const long = dx * Math.sin(tilt) + dy * Math.cos(tilt), across = dx * Math.cos(tilt) - dy * Math.sin(tilt)
    const wobble = Math.sin(long * 46) * .012 + Math.sin(across * 61) * .01
    return 1 - smooth(.93, 1.08, Math.hypot(long / .43, across / (.292 * (1 - .34 * long))) + wobble)
  }
  furry(skull, blob(headPoint, 168, 128), p => {
    const d = p.clone().normalize()
    const dark = Math.max(patch(d, -1), patch(d, 1))
    const muzzle = 1 - smooth(.27, .43, d.angleTo(MUZZLE))
    const color = WHITE.clone().lerp(SHADE, smooth(-.66, -1, d.y)).lerp(SNOW, muzzle).lerp(BLACK, dark)
    const eye = Math.min(d.angleTo(EYES[0]!), d.angleTo(EYES[1]!))
    let len = 1 + .75 * smooth(.45, .85, Math.abs(d.x)) * smooth(.1, -.45, d.y)
    len *= 1 - .52 * dark
    len *= 1 - .84 * muzzle
    len *= smooth(.19, .33, eye) * smooth(.1, .2, d.angleTo(NOSE))
    return { color, len }
  })

  // forehead tuft
  for (const [x, lean, h] of [[-.07, -.22, .25], [.02, .05, .38], [.11, .28, .27]] as const) {
    furry(skull, limb([v3(x, .97, .28), v3(x + lean * .4, .97 + h * .75, .38), v3(x + lean, .97 + h, .3)], t => .085 * (1 - t) + .006, 14, 12), plain(SNOW, .5))
  }

  // ears with deep, hairy insides
  const hair = std('#cbd9d0', .9)
  const ears = ([-1, 1] as const).map(side => {
    const ear = part(side < 0 ? 'earL' : 'earR', skull, side * .8, .66, -.06)
    const inner = add(ear, new Group(), side * .12, .14, 0)
    inner.rotation.z = -side * .32
    const shell = blob(d => {
      const p = v3(d.x * .44, d.y * .43, d.z * .25)
      if (d.z > 0) p.z -= .22 * Math.exp(-((p.x / .22) ** 2) - (((p.y + .03) / .22) ** 2))
      return p
    }, 72, 56)
    furry(inner, shell, p => {
      const r = Math.hypot(p.x, p.y + .03)
      if (p.z < -.02 || r > .31) return { color: BLACK, len: 1.2 }
      return { color: EARDEEP.clone().lerp(EAR, smooth(.04, .2, r)).lerp(BLACK, smooth(.22, .31, r)), len: .22 + smooth(.16, .31, r) }
    })
    for (let i = 0; i < 17; i++) {
      const k = i / 16 - .5, x = k * .38, y = -.2 + k * k * .2
      const tip = v3(x * 1.5 + Math.sin(i * 4.7) * .03, y + .17 + Math.cos(i * 3.3) * .05, .17)
      inner.add(new Mesh(limb([v3(x, y, .09), v3(x * 1.2, y + .08, .17), tip], t => .009 * (1 - t) + .0015, 6, 8), hair))
    }
    return ear
  }) as [Group, Group]

  // eyes: glossy balls with painted irises, lids for blinking and drawn lines for expressions
  const irisMap = tex.iris()
  const eyes = EYES.map((d, index) => {
    const side = index ? 1 : -1, r = .19
    const n = headNormal(d)
    const eye = add(skull, new Group())
    eye.position.copy(headPoint(d).addScaledVector(n, -.088))
    eye.quaternion.setFromUnitVectors(v3(0, 0, 1), n.clone().lerp(v3(0, 0, 1), .35).normalize())
    const eyeball = add(eye, new Group())
    eyeball.add(new Mesh(new SphereGeometry(r, 48, 32), gloss('#e9e6f6', .12)))
    const angle = .93, rim = r * 1.006
    const cap = new SphereGeometry(rim, 48, 24, 0, Math.PI * 2, 0, angle).rotateX(Math.PI / 2)
    const pos = cap.getAttribute('position'), uv = cap.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / (2 * rim * Math.sin(angle)), .5 + pos.getY(i) / (2 * rim * Math.sin(angle)))
    eyeball.add(new Mesh(cap, new MeshStandardMaterial({ map: irisMap, roughness: .2, emissive: '#ffffff', emissiveMap: irisMap, emissiveIntensity: .22 })))

    const glints = add(eye, new Group())
    for (const [x, y, size] of [[.062, .072, .04], [-.062, -.05, .019], [.082, -.035, .01]] as const)
      add(glints, new Mesh(new SphereGeometry(size, 16, 12), white), x, y, Math.sqrt(r * r - x * x - y * y) + .008)

    const lid = add(eye, new Mesh(new SphereGeometry(r * 1.08, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), ink))
    lid.rotation.x = -.92

    const onLid = (x: number, y: number) => { const R = r * 1.14; return v3(x * r, y * r, Math.sqrt(Math.max(.002, R * R - (x * r) ** 2 - (y * r) ** 2))) }
    const curve = (fn: (u: number) => number) => Array.from({ length: 9 }, (_, i) => onLid((i / 4 - 1) * .7, fn(i / 4 - 1)))
    const arc = add(eye, stroke(curve(u => .27 - .5 * u * u), .032, white))
    const closed = add(eye, new Group())
    closed.add(stroke(curve(u => -.22 + .3 * u * u), .024, white))
    for (const [x, len] of [[.7, .3], [.45, .24]] as const)
      closed.add(stroke([onLid(side * x, -.22 + .3 * (x / .7) ** 2), onLid(side * (x + .14), -.22 + .3 * (x / .7) ** 2 - len)], .014, white))
    const squeeze = add(eye, stroke([onLid(side * .55, .45), onLid(side * .12, .22), onLid(-side * .42, 0), onLid(side * .12, -.22), onLid(side * .55, -.45)], .031, white))
    return { root: eye, ball: eyeball, lid, arc, closed, squeeze, glints } satisfies EyeRig
  }) as unknown as [EyeRig, EyeRig]

  // nose, philtrum and whiskers
  const nose = part('nose', skull)
  nose.position.copy(headPoint(NOSE).addScaledVector(headNormal(NOSE), .035))
  nose.add(new Mesh(blob(d => v3(d.x * .175 * (1 + .34 * d.y), d.y * .112 - .012 * d.x * d.x, d.z * .1), 48, 32), glossBlack))
  for (const s of [-1, 1]) {
    const hole = add(nose, new Mesh(ball(.036, .024, .012, 16, 12), std('#000000', 1)), s * .064, -.028, .083)
    hole.rotation.set(.2, s * .45, s * .5)
  }
  const lip = std('#231a24', .55)
  const nosePoint = nose.position
  skull.add(stroke([v3(0, nosePoint.y - .09, nosePoint.z + .025), onFace(0, -.36, .045), onFace(0, -.43, .045)], .018, lip))
  const whisker = std('#a9bfb1', .6), freckle = std('#7f988a', .8)
  for (const s of [-1, 1]) {
    for (const [y, dy] of [[-.34, .06], [-.43, -.04]] as const)
      skull.add(tube([onFace(s * .34, y, .045), onFace(s * .66, y + dy * .4, .17), onFace(s * .98, y + dy, .22)], .0055, whisker))
    for (const [x, y] of [[.26, -.34], [.32, -.4], [.24, -.43]] as const) {
      const p = onFace(s * x, y, .035)
      add(skull, new Mesh(new SphereGeometry(.013, 8, 6), freckle), p.x, p.y, p.z)
    }
  }

  // mouth: rebuilt whenever its shape changes
  const mouthDark = std('#861f3a', .65, { side: DoubleSide }), tongueMat = gloss('#ff7590', .45)
  tongueMat.side = DoubleSide
  const mouth = add(skull, new Group())
  const sheet = (x: (u: number) => number, top: (u: number) => number, bottom: (u: number) => number, lift: number) => {
    const cols = 22, rows = 6, verts = new Float32Array((cols + 1) * (rows + 1) * 3), index: number[] = []
    for (let i = 0; i <= cols; i++) {
      const u = i / cols * 2 - 1
      for (let j = 0; j <= rows; j++) {
        const p = onFace(x(u), top(u) + (bottom(u) - top(u)) * j / rows, lift)
        verts.set([p.x, p.y, p.z], (i * (rows + 1) + j) * 3)
        if (i < cols && j < rows) {
          const a = i * (rows + 1) + j, b = a + rows + 1
          index.push(a, a + 1, b, b, a + 1, b + 1)
        }
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(verts, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  const setMouth = (m: MouthShape) => {
    mouth.traverse(o => { if (o instanceof Mesh) o.geometry.dispose() })
    mouth.clear()
    const us = Array.from({ length: 19 }, (_, i) => i / 9 - 1)
    const gap = m.top(0) - m.bottom(0)
    const upper = us.map(u => onFace(m.x(u), m.top(u), .05))
    mouth.add(stroke(upper, .019, lip))
    if (gap < .012) return
    mouth.add(new Mesh(sheet(m.x, m.top, m.bottom, .036), mouthDark))
    mouth.add(stroke(us.map(u => onFace(m.x(u), m.bottom(u), .05)), .019, lip))
    const tongueTop = (u: number) => m.bottom(u * .7) + gap * .46 * Math.sqrt(Math.max(0, 1 - u * u)) - gap * .02 * Math.exp(-u * u * 30)
    mouth.add(new Mesh(sheet(u => m.x(u * .7), tongueTop, u => m.bottom(u * .7) + .006, .046), tongueMat))
  }
  // The in-between shape is stored as plain numbers. Returning functions that call the
  // previous shape would stack up with every change of face until the page froze.
  const mouthFrom = (a: MouthShape, b: MouthShape, t: number): MouthShape => {
    const mix = (f: (u: number) => number, g: (u: number) => number) => {
      const table = Array.from({ length: 41 }, (_, n) => { const u = n / 20 - 1, from = f(u); return from + (g(u) - from) * t })
      return (u: number) => {
        const at = Math.min(40, Math.max(0, (u + 1) * 20)), n = Math.min(39, Math.floor(at))
        return table[n]! + (table[n + 1]! - table[n]!) * (at - n)
      }
    }
    return { x: mix(a.x, b.x), top: mix(a.top, b.top), bottom: mix(a.bottom, b.bottom) }
  }

  const tongue = add(skull, new Group())
  const tip = onFace(.085, -.52, .055)
  add(tongue, new Mesh(ball(.074, .095, .035), tongueMat), tip.x, tip.y, tip.z).rotation.z = .2

  // blush sits just above the fur
  const blushMat = new MeshBasicMaterial({ map: tex.blush(), transparent: true, depthWrite: false, opacity: .85 })
  const blush = [-1, 1].map(s => {
    const g = new PlaneGeometry(1, 1, 12, 12), pos = g.getAttribute('position')
    const cx = s * .7, cy = -.27, centre = onFace(cx, cy, .165)
    for (let i = 0; i < pos.count; i++) {
      const p = onFace(cx + pos.getX(i) * .46, cy + pos.getY(i) * .3, .165).sub(centre)
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    return add(skull, new Mesh(g, blushMat), centre.x, centre.y, centre.z)
  })

  // expression extras
  const brows = add(skull, new Group()), droop = add(skull, new Group())
  const browFur = std('#25332e', .85)
  const brow = (parent: Group, points: [number, number][]) => {
    const curve = points.map(([x, y]) => onFace(x, y, .14))
    parent.add(new Mesh(limb(curve, t => .012 + .022 * Math.sin(Math.PI * (.12 + t * .76)) ** 1.5, 20, 10), browFur))
    for (const [end, r] of [[curve[0]!, .02], [curve.at(-1)!, .02]] as const) add(parent, new Mesh(new SphereGeometry(r, 10, 8), browFur), end.x, end.y, end.z)
  }
  for (const s of [-1, 1]) {
    brow(brows, [[s * .62, .5], [s * .44, .45], [s * .23, .33]])
    brow(droop, [[s * .64, .34], [s * .46, .45], [s * .24, .49]])
  }

  const heartShape = new Shape()
  heartShape.moveTo(0, -.17)
  heartShape.bezierCurveTo(-.3, .02, -.2, .26, 0, .11)
  heartShape.bezierCurveTo(.2, .26, .3, .02, 0, -.17)
  const love = new MeshStandardMaterial({ color: '#ff3b6b', emissive: '#7a0024', roughness: .2 })
  const hearts = add(skull, new Group())
  eyes.forEach(e => {
    const h = new Mesh(new ExtrudeGeometry(heartShape, { depth: .04, bevelThickness: .045, bevelSize: .03, bevelSegments: 4, curveSegments: 24 }).center(), love)
    h.position.copy(e.root.position).add(v3(0, 0, .24))
    h.scale.setScalar(1.12)
    hearts.add(h)
  })

  const shades = add(skull, new Group())
  const lens = new Shape()
  lens.moveTo(-.27, .1)
  lens.quadraticCurveTo(0, .19, .27, .1)
  lens.quadraticCurveTo(.27, -.21, 0, -.2)
  lens.quadraticCurveTo(-.27, -.21, -.27, .1)
  const smoke = new MeshStandardMaterial({ color: '#0a0912', roughness: .04, metalness: .4 })
  const rims = eyes.map((e, i) => {
    const g = add(shades, new Group())
    g.position.copy(e.root.position).add(v3((i ? 1 : -1) * .02, 0, .27))
    g.rotation.y = (i ? 1 : -1) * .26
    g.add(new Mesh(new ExtrudeGeometry(lens, { depth: .02, bevelEnabled: false, curveSegments: 24 }), smoke))
    g.add(tube(lens.getSpacedPoints(48).slice(0, -1).map(p => v3(p.x, p.y, .025)), .022, gold, true))
    add(g, stroke([v3(-.17, .03, .035), v3(-.07, .085, .035)], .013, white))
    return g.position
  })
  shades.add(stroke([rims[0]!.clone().add(v3(.25, .07, .02)), v3(0, rims[0]!.y + .13, rims[0]!.z + .08), rims[1]!.clone().add(v3(-.25, .07, .02))], .022, gold))

  // ---- the arm that waves
  const waveArm = add(root, new Group(), -.76, 1.52, .22)
  // dua ruas dengan siku supaya lengan bisa menekuk
  furry(waveArm, limb([v3(0, 0, 0), v3(-.05, -.18, .26), v3(-.04, -.32, .47)], t => .33 - .02 * t), plain(BLACK))
  const elbow = add(waveArm, new Group(), -.04, -.32, .47)
  furry(elbow, limb([v3(0, 0, 0), v3(.11, -.13, .15), v3(.26, -.23, .27)], t => .31 - .04 * t), plain(BLACK))
  const wavePaw = part('paw', elbow, .31, -.28, .37)
  wavePaw.rotation.set(-.12, -.1, .45)
  furry(wavePaw, ball(.33, .33, .25, 52, 40), pawFur(.33, .33))
  dressPaw(wavePaw, .33, .33, .25, 4, 2.0, -1, .94)

  // ---- bamboo, and the paw that grips it
  const stick = add(root, new Group(), .74, 1.54, .16)
  const held = add(stick, new Group(), -.74, -1.54, -.16)
  const bamboo = part('bamboo', held, 1.68, 0, .62)
  bamboo.rotation.z = -.035
  const bark = new MeshStandardMaterial({ map: tex.stalk(), roughness: .38 })
  const node = std('#a9dc62', .5)
  const joints = [0, .78, 1.62, 2.44, 3.2, 3.76]
  joints.slice(1).forEach((top, i) => {
    const low = joints[i]!, h = top - low
    add(bamboo, new Mesh(new CylinderGeometry(.108 - i * .004, .118 - i * .004, h - .02, 32), bark), 0, low + h / 2, 0)
    const ring = add(bamboo, new Mesh(new TorusGeometry(.115 - i * .004, .028, 12, 36), node), 0, top, 0)
    ring.rotation.x = Math.PI / 2
  })

  const leafGreen = [new Color('#3f9a3c'), new Color('#9fe05a')]
  const rib = std('#e2ffbc', .6)
  const makeLeaf = (x: number, y: number, angle: number, length: number, turn = 0, parent: Object3D = bamboo) => {
    const holder = add(parent, new Group(), x, y, 0)
    holder.rotation.set(0, turn, angle)
    const g = new PlaneGeometry(1, 1, 24, 8), pos = g.getAttribute('position')
    const colors = new Float32Array(pos.count * 3), c = new Color()
    const spine = (k: number) => v3(k * length, -.16 * k * k * length, .05 * Math.sin(k * 3.14))
    for (let i = 0; i < pos.count; i++) {
      const k = pos.getX(i) + .5, w = pos.getY(i) * 2
      const half = length * .17 * Math.sin(Math.PI * Math.min(1, k * .93 + .03)) ** .85 * (1 - k * .35)
      const p = spine(k)
      pos.setXYZ(i, p.x, p.y + w * half, p.z + Math.abs(w) * half * .45)
      c.copy(leafGreen[0]!).lerp(leafGreen[1]!, Math.min(1, k * .7 + (w > 0 ? .28 : 0)))
      colors.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new BufferAttribute(colors, 3))
    g.computeVertexNormals()
    holder.add(new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: .45, side: DoubleSide })))
    holder.add(tube([0, .25, .5, .75, .97].map(k => spine(k).add(v3(0, 0, .012))), .008, rib))
    return holder
  }
  bamboo.add(stroke([v3(0, 1.62, 0), v3(.18, 1.9, .05), v3(.26, 2.08, .08)], .028, node))
  bamboo.add(stroke([v3(0, 3.2, 0), v3(-.2, 3.36, .05), v3(-.3, 3.52, .06)], .025, node))
  const leaves = [
    makeLeaf(.26, 2.08, 1.15, .66), makeLeaf(.26, 2.08, .1, .56, -.3), makeLeaf(0, 3.76, 1.78, .66), makeLeaf(0, 3.76, .98, .76, .2),
    makeLeaf(0, 3.74, .12, .68, -.25), makeLeaf(-.3, 3.52, 2.62, .6, .2), makeLeaf(-.3, 3.5, 3.4, .48, -.2),
  ]

  const grip = add(held, new Group())
  furry(grip, limb([v3(.74, 1.54, .16), v3(1.2, 1.18, .46), v3(1.52, 1.24, .56)], t => .33 - .08 * t), plain(BLACK))
  const holding = part('paw', grip)
  furry(holding, ball(.25, .32, .24), plain(BLACK, .9), 1.5, 1.3, .6)
  for (const y of [1.51, 1.31, 1.11]) {
    const cx = 1.68 + y * .035, R = .185
    const at = (a: number, lift = 0) => v3(cx + Math.cos(a) * R, y + lift, .62 + Math.sin(a) * R)
    furry(holding, limb([at(Math.PI, .01), at(2.3), at(1.5), at(.75, -.01), at(.2, -.02)], t => .098 - .02 * t, 20, 20), plain(BLACK, .38))
  }

  // a young shoot to nibble, shown only while eating
  const snack = add(root, new Group())
  add(snack, new Mesh(new CylinderGeometry(.045, .055, .6, 16), bark))
  add(snack, new Mesh(new TorusGeometry(.05, .016, 8, 20), node), 0, .06, 0).rotation.x = Math.PI / 2
  for (const [y, a, len] of [[.28, .5, .36], [.3, 1.6, .34], [.22, 2.7, .3]] as const) makeLeaf(0, y, a, len, 0, snack)
  snack.visible = false

  // visitors for his idle moments
  const butterfly = add(root, new Group())
  const wing = new MeshStandardMaterial({ color: '#8eb69b', roughness: .5, side: DoubleSide, emissive: '#163832', emissiveIntensity: .5 })
  const wings = [-1, 1].map(s => {
    const hinge = add(butterfly, new Group())
    add(hinge, new Mesh(ball(.13, .11, .008, 20, 14), wing), s * .12, .05, 0)
    add(hinge, new Mesh(ball(.085, .07, .008, 16, 12), std('#235347', .5)), s * .08, -.08, 0)
    return hinge
  }) as [Group, Group]
  add(butterfly, new Mesh(ball(.022, .11, .022, 12, 10), browFur))
  butterfly.scale.setScalar(1.35)
  butterfly.visible = false

  const falling = add(root, new Group())
  makeLeaf(-.24, 0, 0, .52, 0, falling)
  falling.visible = false

  // ---- floating symbols
  const sprite = (kind: Glyph, x: number, y: number, z: number, size: number) => {
    const s = add(root, new Sprite(new SpriteMaterial({ map: tex.glyph(kind), transparent: true, depthWrite: false, depthTest: false })), x, y, z)
    s.scale.setScalar(size)
    s.userData.home = s.position.clone()
    s.userData.size = size
    return s
  }
  const glyphs: Rig['glyphs'] = {
    z: [sprite('z', 1.02, 3.28, .8, .42), sprite('z', 1.34, 3.66, .6, .33), sprite('z', 1.6, 3.96, .4, .25)],
    note: [sprite('note', -1.62, 2.9, .6, .5), sprite('note', 1.3, 3.66, .6, .42)],
    dot: [sprite('dot', -1.12, 3.36, .7, .14), sprite('dot', -1.34, 3.62, .7, .2), sprite('dot', -1.64, 3.92, .7, .28)],
    anger: [sprite('anger', -.98, 3.26, 1.0, .52)],
    sweat: [sprite('sweat', .98, 2.82, 1.25, .34)],
    swirl: eyes.map((e, i) => {
      const s = sprite('swirl', 0, 0, 0, .34)
      s.userData.home = e.root.position.clone().add(v3(0, 1.76 + .72, .1 + .26))
      s.position.copy(s.userData.home as Vector3)
      s.userData.spin = i ? -1 : 1
      return s
    }),
  }

  const shadesGrip = rims[0]!.clone().add(v3(-.27, -.02, 0))
  return { root, butterfly, wings, falling, stick, snack, skull, wavePaw, shadesGrip, body, head, ears, waveArm, elbow, feet, tail, bell, scarfTail, nose, eyes, blush, brows, droop, hearts, shades, tongue, leaves, glyphs, bamboo, setMouth, mouthFrom }
}
