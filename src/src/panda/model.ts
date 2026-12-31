// Builds the panda: furry body, paws with pads, a face that can act, and its props.
import {
  type Bone, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh,
  MeshBasicMaterial, MeshPhongMaterial, type MeshPhongMaterialParameters, type Material, type Object3D, PlaneGeometry, Shape, ShapeGeometry,
  type Skeleton, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { Fur, type Painter } from './fur'
import { EYES, NOSE, ball, blob, headNormal, headPoint, limb, mouthSurface, onFace, smooth, v3 } from './shapes'
import { type BoneName, JOINT, LIFT, unpackSkin } from './body'
import * as tex from './textures'
import type { MouthShape } from './moods'

const WHITE = new Color('#fffaf1'), SNOW = new Color('#ffffff'), BLACK = new Color('#151d1b')
const BROWN = new Color('#232a27'), EAR = new Color('#6a4556'), EARDEEP = new Color('#d98a9f')

// Phong rather than physically based materials: they look the same at this size and the
// GPU compiles them far sooner, which is most of the wait on Windows and older phones.
const shine = (roughness: number) => ({ shininess: Math.min(120, 2 / Math.max(.12, roughness) ** 2), specular: new Color('#ffffff').multiplyScalar(.14 * (1 - roughness)) })
const std = (color: string, roughness = .75, extra: MeshPhongMaterialParameters = {}) => new MeshPhongMaterial({ color, ...shine(roughness), ...extra })
const gloss = (color: string, roughness = .18) => std(color, Math.max(.12, roughness * .8))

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

export interface EyeRig { root: Group; ball: Group; upper: Group; lower: Group; glints: Group }
export type Glyph = 'z' | 'note'

export interface Rig {
  root: Group; tuft: Group; bones: Record<BoneName, Bone>; head: Bone; skull: Group; ears: [Group, Group]; tail: Group; bell: Group; scarfTail: Group
  nose: Group; eyes: [EyeRig, EyeRig]; blush: Mesh[]; heart: Mesh; shades: Group; tongue: Group
  leaves: Group[]; glyphs: Record<Glyph, Sprite[]>; bamboo: Group
  butterfly: Group; wings: [Group, Group]; falling: Group
  stick: Group; snack: Group; paw: Group; shadesGrip: Vector3
  /** For the wardrobe. */
  chest: Group; feet: Object3D[]; paws: Object3D[]; coat: Object3D; skin: BufferGeometry; skeleton: Skeleton; scarf: Group
  setMouth: (m: MouthShape) => void
  mouthFrom: (a: MouthShape, b: MouthShape, t: number) => MouthShape
}

export function buildPanda(fur: Fur, packed: ArrayBuffer): Rig {
  const root = new Group()
  const pad = gloss('#f7879f', .42)
  const glossBlack = gloss('#121016', .16), white = new MeshBasicMaterial({ color: '#ffffff' })

  const plain = (color: Color, len = 1): Painter => () => ({ color, len })
  const furry = (parent: Object3D, geometry: BufferGeometry, paint: Painter, x = 0, y = 0, z = 0) => add(parent, fur.grow(geometry, paint), x, y, z)

  /** Pads and toe beans laid on the front of a paw that is an ellipsoid (a, b, c). */
  const dressPaw = (parent: Object3D, a: number, b: number, c: number, toes: number, spread: number, up: 1 | -1, scale = 1, fingers = false) => {
    const front = (x: number, y: number) => c * Math.sqrt(Math.max(.06, 1 - (x / a) ** 2 - (y / b) ** 2)) + .03
    const py = -up * b * .2
    const main = add(parent, new Mesh(blob(d => v3(d.x * a * .5 * (1 + .12 * d.y * up), d.y * b * .37 - up * .035 * Math.exp(-((d.x / .28) ** 2)) * Math.max(0, -d.y * up), d.z * .075), 40, 28), pad), 0, py, front(0, py) - .012)
    main.rotation.x = -py * .35
    for (let i = 0; i < toes; i++) {
      const angle = (i / (toes - 1) - .5) * spread
      const x = Math.sin(angle) * a * .66, y = up * Math.cos(angle) * b * .6
      if (fingers) {
        // each bean sits on a finger of its own that reaches past the palm
        furry(parent, ball(.092, .14, .12, 24, 18), plain(BLACK, .35), x * 1.34, y * 1.34, .02).rotation.z = -angle * up
      }
      const bean = add(parent, new Mesh(ball(.064 * scale, .08 * scale, .055 * scale, 20, 16), pad), x, y, front(x, y) - .012)
      bean.rotation.set(-y * .9, x * .9, -angle * up)
    }
  }
  const pawFur = (a: number, b: number): Painter => p => ({ color: p.z > 0 && Math.hypot(p.x / a, p.y / b) < .9 ? BROWN : BLACK, len: p.z > 0 ? smooth(.62, 1.08, Math.hypot(p.x / a, p.y / b)) * .9 + .06 : 1 })

  // ---- one skin for head, neck, body, arms and legs
  const skin = unpackSkin(packed)
  const bones = skin.bones
  const coat = fur.coat(skin.geometry)
  coat.add(bones.hips)
  root.add(coat)
  coat.updateMatrixWorld(true)
  coat.bind(skin.skeleton)
  /** Something rigid that rides on a bone, given its place in the standing pose. */
  const riding = (bone: Bone, at: Vector3) => add(bone, new Group(), -at.x, -at.y, -at.z)

  const onHips = riding(bones.hips, JOINT.hips), onChest = riding(bones.chest, JOINT.chest)
  const tail = add(onHips, new Group(), .3, .52, -.86)
  furry(tail, ball(.34, .31, .32), plain(WHITE, 1.6), .04, 0, -.06)

  const paws: Object3D[] = []
  for (const [side, bone] of [[-1, bones.footL], [1, bones.footR]] as const) {
    // planted paws, toes to the front and turned out a little
    const foot = part('foot', bone, side * .02, -.04, .1)
    foot.rotation.y = side * .2
    paws.push(foot)
    furry(foot, ball(.37, .25, .46, 48, 36), plain(BLACK, .8))
    for (const [x, z, size] of [[-.19, .34, .12], [0, .39, .13], [.19, .34, .12]] as const)
      furry(foot, ball(size, size * .9, size, 20, 16), plain(BLACK, .6), x, -.08, z)
  }

  // ---- neck scarf, knot and medallion
  const cloth = new MeshPhongMaterial({ map: tex.cloth(), ...shine(.82), side: DoubleSide })
  cloth.map!.repeat.set(4, 1)
  const scarf = add(onChest, new Group())
  const collar = add(scarf, new Mesh(new TorusGeometry(.77, .16, 20, 80), cloth), 0, 1.55, .1)
  collar.rotation.x = Math.PI / 2 + .14
  collar.scale.set(1.06, 1.04, 1)
  const knot = add(scarf, new Mesh(ball(.2, .17, .15), std('#235347', .7)), .5, 1.42, .94)
  knot.rotation.z = -.4
  const scarfTail = add(scarf, new Group(), .52, 1.36, 1.0)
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
    add(scarfTail, new Mesh(strip, new MeshPhongMaterial({ map: weave, color: depth > .05 ? '#dddddd' : '#ffffff', ...shine(.82), side: DoubleSide })), 0, 0, depth)
    for (let i = 0; i < 6; i++) {
      const x = lean + (i / 5 - .5) * .3
      scarfTail.add(stroke([v3(x, -length + .01, depth + .12), v3(x + lean * .12, -length - .075, depth + .13)], .012, thread))
    }
  }

  const gold = std('#ffc93d', .3, { emissive: '#4a3000' })
  const bell = part('bell', scarf, 0, 1.4, 1.08)
  add(bell, new Mesh(new TorusGeometry(.055, .018, 10, 24), gold), 0, -.03, 0)
  const medal = add(bell, new Mesh(new CylinderGeometry(.18, .18, .055, 48), [gold, new MeshPhongMaterial({ map: tex.coin(), ...shine(.32) }), gold]), 0, -.24, .03)
  medal.rotation.set(Math.PI / 2, Math.PI / 2, 0)
  add(bell, new Mesh(new TorusGeometry(.18, .022, 12, 48), gold), 0, -.24, .058)

  // ---- face and ears ride on the head bone; the head's surface is part of the skin
  const head = bones.head
  const skull = add(head, new Group(), 0, .72, 0)

  // forehead tuft
  const tuft = add(skull, new Group())
  for (const [x, lean, h] of [[-.07, -.22, .25], [.02, .05, .38], [.11, .28, .27]] as const) {
    furry(tuft, limb([v3(x, .97, .28), v3(x + lean * .4, .97 + h * .75, .38), v3(x + lean, .97 + h, .3)], t => .085 * (1 - t) + .006, 10, 8), plain(SNOW, .5))
  }

  // ears with deep insides
  const ears = ([-1, 1] as const).map(side => {
    const ear = part(side < 0 ? 'earL' : 'earR', skull, side * .8, .66, -.06)
    const inner = add(ear, new Group(), side * .12, .14, 0)
    inner.rotation.z = -side * .32
    const shell = blob(d => {
      const p = v3(d.x * .44, d.y * .43, d.z * .25)
      if (d.z > 0) p.z -= .22 * Math.exp(-((p.x / .22) ** 2) - (((p.y + .03) / .22) ** 2))
      return p
    }, 44, 34)
    furry(inner, shell, p => {
      const r = Math.hypot(p.x, p.y + .03)
      if (p.z < -.02 || r > .31) return { color: BLACK, len: 1.2 }
      return { color: EARDEEP.clone().lerp(EAR, smooth(.04, .2, r)).lerp(BLACK, smooth(.22, .31, r)), len: .22 + smooth(.16, .31, r) }
    })
    return ear
  }) as [Group, Group]

  // eyes: a dark glossy ball, a warm iris, and two real lids in the colour of the eye patch
  const irisMap = tex.iris()
  const lidSkin = std('#141b19', .92, { side: DoubleSide }), lash = std('#5d4742', .8)
  const eyes = EYES.map(d => {
    const r = .188
    const n = headNormal(d)
    const eye = add(skull, new Group())
    eye.position.copy(headPoint(d).addScaledVector(n, -.084))
    eye.quaternion.setFromUnitVectors(v3(0, 0, 1), n.clone().lerp(v3(0, 0, 1), .35).normalize())
    const eyeball = add(eye, new Group())
    eyeball.add(new Mesh(new SphereGeometry(r, 32, 24), gloss('#6b5450', .2)))
    const angle = 1.08, rim = r * 1.006
    const cap = new SphereGeometry(rim, 40, 20, 0, Math.PI * 2, 0, angle).rotateX(Math.PI / 2)
    const pos = cap.getAttribute('position'), uv = cap.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / (2 * rim * Math.sin(angle)), .5 + pos.getY(i) / (2 * rim * Math.sin(angle)))
    eyeball.add(new Mesh(cap, std('#ffffff', .15, { map: irisMap, emissive: '#ffffff', emissiveMap: irisMap, emissiveIntensity: .2 })))

    const glints = add(eye, new Group())
    for (const [x, y, size] of [[.058, .068, .038], [-.056, -.046, .017], [.07, -.052, .008]] as const)
      add(glints, new Mesh(new SphereGeometry(size, 12, 10), white), x, y, Math.sqrt(r * r - x * x - y * y) + .006)

    const lid = (top: boolean) => {
      const hinge = add(eye, new Group())
      const R = r * 1.085
      hinge.add(new Mesh(new SphereGeometry(R, 36, 14, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2), lidSkin))
      // the lid's margin, which is all that shows as a crease once the eye is shut
      add(hinge, new Mesh(new TorusGeometry(R, top ? .011 : .006, 6, 28, Math.PI), lash)).rotation.x = Math.PI / 2
      return hinge
    }
    return { root: eye, ball: eyeball, upper: lid(true), lower: lid(false), glints } satisfies EyeRig
  }) as unknown as [EyeRig, EyeRig]

  // nose and philtrum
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
  // mouth: rebuilt whenever its shape changes
  const mouthDark = std('#861f3a', .65, { side: DoubleSide }), tongueMat = gloss('#ff7590', .45)
  tongueMat.side = DoubleSide
  const mouth = add(skull, new Group())
  const surface = mouthSurface()
  const sheet = (x: (u: number) => number, top: (u: number) => number, bottom: (u: number) => number, lift: number) => {
    const cols = 18, rows = 5, verts = new Float32Array((cols + 1) * (rows + 1) * 3), index: number[] = []
    for (let i = 0; i <= cols; i++) {
      const u = i / cols * 2 - 1
      for (let j = 0; j <= rows; j++) {
        const p = surface(x(u), top(u) + (bottom(u) - top(u)) * j / rows, lift)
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
    const upper = us.map(u => surface(m.x(u), m.top(u), .05))
    mouth.add(stroke(upper, .019, lip))
    if (gap < .012) return
    mouth.add(new Mesh(sheet(m.x, m.top, m.bottom, .036), mouthDark))
    mouth.add(stroke(us.map(u => surface(m.x(u), m.bottom(u), .05)), .019, lip))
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
  const tip = surface(.085, -.52, .055)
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

  // extras for some moods
  const heartShape = new Shape()
  heartShape.moveTo(0, -.17)
  heartShape.bezierCurveTo(-.3, .02, -.2, .26, 0, .11)
  heartShape.bezierCurveTo(.2, .26, .3, .02, 0, -.17)
  const love = std('#ff4d79', .3, { emissive: '#7a0024' })
  const heart = new Mesh(new ExtrudeGeometry(heartShape, { depth: .04, bevelThickness: .045, bevelSize: .03, bevelSegments: 3, curveSegments: 16 }).center(), love)

  const shades = add(skull, new Group())
  const lens = new Shape()
  lens.absellipse(0, -.02, .29, .25, 0, Math.PI * 2, false, 0)
  const smoke = std('#163832', .08, { transparent: true, opacity: .34, depthWrite: false })
  const frame = gloss('#ff6f91', .3)
  const rims = eyes.map((e, i) => {
    const side = i ? 1 : -1
    const g = add(shades, new Group())
    g.position.copy(e.root.position).add(v3(side * .03, 0, .29))
    g.rotation.y = side * .24
    g.add(new Mesh(new ShapeGeometry(lens, 40), smoke))
    g.add(tube(lens.getSpacedPoints(48).slice(0, -1).map(p => v3(p.x, p.y, .01)), .04, frame, true))
    add(g, stroke([v3(-.18, .04, .03), v3(-.13, .12, .03), v3(-.05, .15, .03)], .018, white))
    add(g, new Mesh(new SphereGeometry(.017, 10, 8), white), .13, -.12, .03)
    const at = g.position
    shades.add(stroke([v3(at.x + side * .28, at.y + .03, at.z - .06), v3(side * 1.04, at.y + .1, at.z - .42), v3(side * 1.22, at.y + .12, .1)], .026, frame))
    return at
  })
  shades.add(stroke([rims[0]!.clone().add(v3(.27, .05, .03)), v3(0, rims[0]!.y + .13, rims[0]!.z + .1), rims[1]!.clone().add(v3(-.27, .05, .03))], .028, frame))

  // ---- the free paw, on the end of the skinned arm
  const paw = part('paw', bones.handL)
  paw.rotation.set(-.12, -.1, .45)
  furry(paw, ball(.31, .31, .24, 40, 30), pawFur(.31, .31))
  dressPaw(paw, .31, .31, .24, 4, 2.2, -1, .9, true)

  // ---- bamboo, and the paw that grips it
  const stick = add(root, new Group(), .74, 1.54, .16)
  const held = add(stick, new Group(), -.74, -1.54, -.16)
  const bamboo = part('bamboo', held, 1.68, 0, .62)
  bamboo.rotation.z = -.035
  const bark = std('#ffffff', .4, { map: tex.stalk() })
  const node = std('#a9dc62', .5)
  const joints = [-LIFT + .03, 0, .78, 1.62, 2.44, 3.2, 3.76]
  joints.slice(1).forEach((top, i) => {
    const low = joints[i]!, h = top - low
    add(bamboo, new Mesh(new CylinderGeometry(.11 - i * .0035, .12 - i * .0035, h - .02, 32), bark), 0, low + h / 2, 0)
    const ring = add(bamboo, new Mesh(new TorusGeometry(.117 - i * .0035, .028, 12, 36), node), 0, top, 0)
    ring.rotation.x = Math.PI / 2
  })

  const leafGreen = [new Color('#3f9a3c'), new Color('#9fe05a')]
  const rib = std('#e2ffbc', .6)
  const leafSkin = new MeshPhongMaterial({ vertexColors: true, ...shine(.5), side: DoubleSide })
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
    holder.add(new Mesh(g, leafSkin))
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
  const holding = part('paw', grip)
  // the palm lies against the near side of the stalk, pink side to the front
  furry(holding, ball(.22, .31, .2), plain(BLACK, .45), 1.47, 1.3, .6)
  add(holding, new Mesh(ball(.11, .18, .07, 28, 20), pad), 1.41, 1.27, .855).rotation.z = .08
  const round = (y: number, a: number, R: number, lift = 0) => v3(1.68 + y * .035 + Math.cos(a) * R, y + lift, .62 + Math.sin(a) * R)
  const bean = (at: Vector3, a: number, r: number) => {
    const b = add(holding, new Mesh(ball(r, r * .82, r * .55, 18, 14), pad), at.x, at.y, at.z)
    b.rotation.y = Math.PI / 2 - a
  }
  // four fingers close round the stalk, apart enough to count, each ending in its own pink pad
  for (const [i, y] of [1.49, 1.353, 1.216, 1.08].entries()) {
    const end = .3 + i * .03
    furry(holding, limb([round(y, 2.85, .2, .012), round(y, 2.15, .19), round(y, 1.45, .188), round(y, .85, .182, -.008), round(y, end, .172, -.012)], t => .066 - .008 * t, 18, 20), plain(BLACK, .16))
    bean(round(y, end + .2, .228, -.012), end + .2, .046)
  }
  // and the thumb closes over them from the top
  furry(holding, limb([v3(1.43, 1.55, .66), v3(1.55, 1.66, .8), v3(1.71, 1.65, .84), v3(1.84, 1.6, .74)], t => .082 - .016 * t, 18, 20), plain(BLACK, .16))
  bean(v3(1.79, 1.622, .84), 1.1, .05)

  // a young shoot to nibble, shown only while eating
  const snack = add(root, new Group())
  add(snack, new Mesh(new CylinderGeometry(.045, .055, .6, 16), bark))
  add(snack, new Mesh(new TorusGeometry(.05, .016, 8, 20), node), 0, .06, 0).rotation.x = Math.PI / 2
  for (const [y, a, len] of [[.28, .5, .36], [.3, 1.6, .34], [.22, 2.7, .3]] as const) makeLeaf(0, y, a, len, 0, snack)
  snack.visible = false

  // visitors for his idle moments
  const butterfly = add(root, new Group())
  const flat = (color: string) => new MeshBasicMaterial({ color, side: DoubleSide })
  const edge = flat('#3b2340'), orange = flat('#ff9f45'), yellow = flat('#ffd45c'), pink = flat('#ff6f91'), dot = flat('#fffaf1')
  const outline = (points: [number, number][]) => {
    const s = new Shape()
    s.moveTo(0, 0)
    for (let i = 0; i < points.length; i += 2) s.quadraticCurveTo(...points[i]!, ...points[i + 1]!)
    return new ShapeGeometry(s, 16)
  }
  const fore = outline([[.02, .3], [.22, .29], [.38, .26], [.31, .09], [.24, -.02], [0, 0]])
  const hind = outline([[.2, .02], [.24, -.09], [.26, -.23], [.12, -.22], [0, -.18], [0, 0]])
  const wings = [-1, 1].map(s => {
    const hinge = add(butterfly, new Group())
    const half = add(hinge, new Group())
    half.scale.x = s
    for (const [shape, inner, centre, ix, iy] of [[fore, orange, yellow, .12, .09], [hind, pink, orange, .08, -.08]] as const) {
      add(half, new Mesh(shape, edge))
      for (const z of [-.004, .004]) {
        add(half, new Mesh(shape, inner), ix * .14, iy * .14, z).scale.setScalar(.83)
        add(half, new Mesh(shape, centre), ix * .42, iy * .42, z * 2).scale.setScalar(.42)
      }
    }
    for (const [x, y, r] of [[.25, .22, .019], [.29, .16, .014], [.17, -.17, .016]] as const)
      for (const z of [-.012, .012]) add(half, new Mesh(new SphereGeometry(r, 8, 6), dot), x, y, z)
    return hinge
  }) as [Group, Group]
  const fuzz = std('#3b2340', .7)
  add(butterfly, new Mesh(ball(.028, .13, .028, 12, 10), fuzz), 0, -.03, 0)
  add(butterfly, new Mesh(ball(.042, .042, .042, 12, 10), fuzz), 0, .12, 0)
  for (const s of [-1, 1]) {
    add(butterfly, stroke([v3(0, .14, 0), v3(s * .04, .23, .02), v3(s * .1, .27, .03)], .007, fuzz))
    add(butterfly, new Mesh(new SphereGeometry(.018, 8, 6), pink), s * .1, .27, .03)
    add(butterfly, new Mesh(new SphereGeometry(.011, 8, 6), dot), s * .017, .135, .037)
  }
  butterfly.scale.setScalar(1.5)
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
  }

  const shadesGrip = rims[0]!.clone().add(v3(-.27, -.02, 0))
  return { chest: onChest, feet: [bones.footL, bones.footR], paws, coat, skin: skin.geometry, skeleton: skin.skeleton, scarf, root, tuft, bones, butterfly, wings, falling, stick, snack, skull, paw, shadesGrip, head, ears, tail, bell, scarfTail, nose, eyes, blush, heart, shades, tongue, leaves, glyphs, bamboo, setMouth, mouthFrom }
}
