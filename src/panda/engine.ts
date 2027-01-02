// Scene, lights, animation loop, moods and touch. React only talks to the returned API.
import {
  CatmullRomCurve3, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhongMaterial, type Object3D,
  PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { acrobatics, type Acro } from './acro'
import { wardrobe, type Look } from './outfits'
import { SLOTS, type Slot } from './outfit-names'
import type { View } from './view'
import { JOINT, LIFT } from './body'
import { Fur } from './fur'
import { buildPanda, type Glyph } from './model'
import { brows, eyes as eyeShapes, type Mood, moods, mouths, type MouthShape } from './moods'
import { blob, onFace, v3 } from './shapes'
import { type Stage, type TrickName, tricks } from './tricks'
import { shadow } from './textures'

export interface PandaApi {
  /** Resolves once the first frame is on the canvas. */
  ready: Promise<void>
  feel: (mood: Mood, ms?: number) => void
  cycle: () => void
  wave: () => void
  /** The next bamboo stunt. */
  acro: () => void
  jump: () => void
  /** Do one of the idle tricks, a random one unless named. */
  trick: (name?: TrickName) => void
  /** Keep looking at a point on screen (the text caret). */
  watch: (x: number, y: number) => void
  release: () => void
  dress: (look: Look) => void
  dispose: () => void
}
export interface PandaOptions {
  /** Draw one still frame with no listeners, used to render icons. */
  still?: boolean
  framing?: 'full' | 'head'
}

type Gesture = 'wave' | 'flickL' | 'flickR' | 'boop' | 'jump' | 'ring' | 'sob'
const LENGTH: Record<Gesture, number> = { wave: 2.6, flickL: .65, flickR: .65, boop: .55, jump: .85, ring: .9, sob: .6 }

const ease = (t: number) => t * t * (3 - 2 * t)
const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v))
/** 0 to 1 as p travels from a to b, eased. */
const span = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a), 0, 1))
/** Overshoots a little before settling, for things that pop into view. */
const popOut = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2

// paw targets, in the space of the panda as a whole
const RESTING = v3(-1.3, .9, .52), POCKET = v3(-1.02, .7, .92), SHOW = v3(-.92, 1.72, 1.55), LIPS = v3(-.3, 1.86, 1.42)
const WAVE = v3(-1.66, 2.5, 1), GRIP = v3(1.46, 1.3, .46), STICK_AT = v3(.74, 1.54, .16)
const POSES: Partial<Record<Mood, Vector3>> = {
  think: v3(-.34, 1.82, 1.36), shy: v3(-.82, 2.02, 1.26), yawn: v3(-.14, 1.98, 1.46), tears: v3(-.62, 2.22, 1.42),
  cry: v3(-.62, 2.2, 1.44), love: v3(-.16, 1.34, 1.34), laugh: v3(-.34, 1.04, 1.3), wow: v3(-.96, 2.12, 1.14),
  angry: v3(-1.45, 2.02, .8), sad: v3(-.62, 1.1, 1.16), sleep: v3(-.66, 1.1, 1.14), dizzy: v3(-1.05, 2.5, .75),
}

/** A value that chases its target with a little overshoot, so nothing moves like a machine. */
function spring(stiffness = 90, damping = 13) {
  let speed = 0
  const self = {
    at: 0,
    to(target: number, dt: number) {
      for (let left = dt; left > 0; left -= .016) {
        const step = Math.min(left, .016)
        speed += ((target - self.at) * stiffness - speed * damping) * step
        self.at += speed * step
      }
      return self.at
    },
    get speed() { return speed },
  }
  return self
}

export function createPanda(view: View, skin: ArrayBuffer, { still = false, framing = 'full' }: PandaOptions = {}): PandaApi {
  const { calm, small, weak, canvas, input, page } = view
  // "default" lets phones stay on their efficient GPU
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default', preserveDrawingBuffer: still })
  let ratio = still ? Math.min(view.dpr, 2) : Math.min(view.dpr, weak ? 1.15 : small ? 1.4 : 1.6)
  renderer.setPixelRatio(ratio)
  // reading back the compile log makes the page wait for the GPU
  renderer.debug.checkShaderErrors = false

  const scene = new Scene()
  scene.add(new HemisphereLight('#eefaf0', '#2c5a4a', 1.6))
  const lamp = (color: string, power: number, x: number, y: number, z: number) => {
    const l = new DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  lamp('#fff0da', 1.85, 2.2, 4, 4.5)
  lamp('#a5e8c0', 1.5, -5, 2, -1.5)
  lamp('#e4f7d8', 1.1, 5, 1, -1.5)

  const fur = new Fur(still ? 48 : weak ? 14 : small ? 16 : 26)
  const rig = buildPanda(fur, skin)
  scene.add(rig.root)
  const closet = wardrobe({ ...rig, eyes: rig.eyes.map(e => e.root.position) })

  const floor = new Mesh(new PlaneGeometry(4, 1.7), new MeshBasicMaterial({ map: shadow(), transparent: true, depthWrite: false }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set(.12, .03, .08)
  scene.add(floor)

  if (framing === 'head') floor.visible = rig.stick.visible = false

  const camera = new PerspectiveCamera(24, 1, .1, 60)
  let aim = { x: 0, y: 0, d: 1 }, camLift = 0
  // lifting him makes the camera step back so he stays in the picture
  const frameUp = () => {
    const d = aim.d + camLift * 2.7
    camera.position.set(aim.x, aim.y + d * .055 + camLift * .4, d)
    camera.lookAt(aim.x, aim.y + camLift * .62, 0)
  }
  let sizedAs = ''
  const resize = () => {
    const w = view.rect.width || 1, h = view.rect.height || 1
    // setting a canvas size wipes the picture and rebuilds its buffers, even to the same value,
    // and this runs on every scroll: only do it when something really changed
    const key = `${w}x${h}@${ratio}`
    if (key === sizedAs) return
    sizedAs = key
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const [cx, cy, width, height] = framing === 'head' ? [0, 2.5 + LIFT, 2.85, 2.55] : [.16, 2.15 + LIFT / 2, 4.5, 4.7 + LIFT]
    const tan = Math.tan(camera.fov * Math.PI / 360)
    const distance = Math.max(height / 2 / tan, width / 2 / tan / camera.aspect) + .9
    aim = { x: cx, y: cy, d: distance }
    frameUp()
    camera.updateProjectionMatrix()
  }
  resize()

  // ---- tears roll down the cheeks, drop to the floor and splash
  const water = new MeshPhongMaterial({ color: '#59b8ff', emissive: '#0b4f96', shininess: 90, transparent: true, opacity: .9 })
  const dropShape = blob(d => v3(d.x * .075 * (1 - .55 * Math.max(0, d.y)), d.y * .085 + .07 * Math.max(0, d.y) ** 3, d.z * .06), 20, 16)
  const bead = new SphereGeometry(.028, 8, 6)
  const cheeks = [-1, 1].map(s => new CatmullRomCurve3([[.42, -.19], [.56, -.3], [.66, -.45], [.62, -.66]].map(([x, y]) => onFace(s * x!, y!, .15))))
  interface Drop { mesh: Mesh; side: number; t: number; speed: number; falling: boolean; world: Vector3 }
  let drops: Drop[] = [], splashes: { mesh: Mesh; speed: Vector3; age: number }[] = [], nextDrop = 0

  const skull = rig.skull
  function cry(now: number, dt: number) {
    if ((mood === 'cry' || mood === 'tears') && now > nextDrop) {
      for (const side of mood === 'cry' ? [0, 1] : [0]) {
        const mesh = new Mesh(dropShape, water)
        skull.add(mesh)
        drops.push({ mesh, side, t: 0, speed: 0, falling: false, world: v3() })
      }
      nextDrop = now + (mood === 'cry' ? .36 : 1.5)
    }
    drops = drops.filter(o => {
      if (!o.falling) {
        o.speed = Math.min(o.speed + dt * (mood === 'cry' ? 1.8 : .7), mood === 'cry' ? 1.3 : .6)
        o.t += o.speed * dt
        o.mesh.position.copy(cheeks[o.side]!.getPointAt(Math.min(1, o.t)))
        o.mesh.scale.setScalar(Math.min(1, .35 + o.t * 3))
        if (o.t >= 1) { o.falling = true; scene.attach(o.mesh) }
      } else {
        o.speed += dt * 7
        o.mesh.position.y -= o.speed * dt
        if (o.mesh.position.y < .12) {
          for (let i = 0; i < 5; i++) {
            const mesh = new Mesh(bead, water)
            mesh.position.copy(o.mesh.position)
            scene.add(mesh)
            splashes.push({ mesh, speed: v3((i - 2) * .35, 1.2 - Math.abs(i - 2) * .2, .2), age: 0 })
          }
          o.mesh.removeFromParent()
          return false
        }
      }
      return true
    })
    splashes = splashes.filter(s => {
      s.age += dt
      s.speed.y -= dt * 6
      s.mesh.position.addScaledVector(s.speed, dt)
      if (s.age < .4) return true
      s.mesh.removeFromParent()
      return false
    })
  }

  // ---- state
  let mood: Mood = 'idle', moodTimer: ReturnType<typeof setTimeout> | undefined, lastAction = performance.now(), held = false, clock = 0
  let mouthNow: MouthShape = mouths.smile, mouthFrom: MouthShape = mouths.smile, mouthTo: MouthShape = mouths.smile, mouthT = 1
  const look = new Vector2(), lookTarget = new Vector2()
  // turning round by himself to show off something on his back
  let showUntil = 0, onBack: string | undefined, dressed = false
  let before_: Look = {}, putAt = -9, putSlot: Slot | null = null
  const sizes = new WeakMap<Object3D, Vector3>()
  const REACH: Partial<Record<Slot, Vector3>> = { hat: v3(-1.12, 2.85, .8), neck: v3(-.6, 1.72, 1.22) }
  let blinkAt = 2.5, spin = 0, spinSpeed = 0, turnedAt = 0, dragging = false
  let since = 0, wear = 0, raise = 0, lean = 0, chewing = false, nextHeart = 0
  const armAt = RESTING.clone(), armTo = v3(), target = v3(), hand = v3(), rest = v3()
  const lids = rig.eyes.map(() => ({ ...eyeShapes.open }))
  // one spring for each thing that moves the body
  const sp = {
    headX: spring(), headY: spring(70, 12), headZ: spring(70, 11), lean: spring(40, 9), sway: spring(35, 7),
    kickL: spring(80, 9), kickR: spring(80, 9), armX: spring(130, 17), armY: spring(130, 17), armZ: spring(130, 17),
    ears: spring(120, 9), tail: spring(60, 6),
    jiggle: spring(140, 7), flop: spring(90, 6), squish: spring(190, 9), swing: spring(38, 4),
  }
  // ---- being picked up: he is pulled towards the finger like something with weight, and falls when let go
  const body = { x: 0, y: 0, vx: 0, vy: 0, held: false, tx: 0, ty: 0 }
  let airborne = false, highest = 0
  function physics(dt: number) {
    const before = { vx: body.vx, vy: body.vy }
    for (let left = dt; left > 0; left -= .016) {
      const h = Math.min(left, .016)
      if (body.held) {
        // the pull of the hand against his own weight, so he trails behind and overshoots
        body.vx += ((body.tx - body.x) * 95 - body.vx * 11) * h
        body.vy += ((body.ty - body.y) * 95 - body.vy * 11 - 4) * h
      } else {
        body.vx += (-body.x * 26 - body.vx * 7) * h
        if (airborne || body.y > 0) body.vy -= 13 * h
      }
      body.x += body.vx * h
      body.y += body.vy * h
      if (body.y <= 0) {
        const impact = Math.max(0, -body.vy)
        body.y = 0
        if (impact > .5) sp.squish.at = Math.min(.17, impact * .033)
        body.vy = !body.held && impact > 1.4 ? impact * .36 : Math.max(0, body.vy)
      }
    }
    airborne = body.y > .002 || Math.abs(body.vy) > .05
    if (airborne) highest = Math.max(highest, body.y)
    else if (highest && !body.held) {
      // a proper fall leaves him seeing stars
      if (highest > .75) feel('dizzy', 1800)
      else if (highest > .15) feel('happy', 1500)
      highest = 0
    }
    return { ax: dt ? (body.vx - before.vx) / dt : 0, ay: dt ? (body.vy - before.vy) / dt : 0 }
  }
  sp.armX.at = RESTING.x; sp.armY.at = RESTING.y; sp.armZ.at = RESTING.z
  const bits: { mesh: Mesh; speed: Vector3; age: number }[] = []
  const bit = new SphereGeometry(.035, 8, 6), greens = new MeshBasicMaterial({ color: '#8fd15a' }), puffs = new MeshBasicMaterial({ color: '#daf1de' })
  const kisses: { mesh: Object3D; age: number }[] = []
  const spray = (material: MeshBasicMaterial, from: Vector3, speed: Vector3) => {
    const mesh = new Mesh(bit, material)
    mesh.position.copy(from)
    rig.root.add(mesh)
    bits.push({ mesh, speed, age: 0 })
  }
  let nextBit = 0
  const started: Partial<Record<Gesture, number>> = {}

  const play = (g: Gesture) => { if (!calm || g === 'wave') started[g] = clock }
  const progress = (g: Gesture) => {
    const at = started[g]
    if (at === undefined) return -1
    const p = (clock - at) / LENGTH[g]
    if (p >= 1) { delete started[g]; return -1 }
    return p
  }

  function apply() {
    const m = moods[mood].mouth
    since = 0
    mouthFrom = mouthNow
    mouthTo = mouths[m]
    mouthT = 0
    if (mood !== 'cry' && mood !== 'tears') {
      for (const o of [...drops, ...splashes]) o.mesh.removeFromParent()
      drops = []
      splashes = []
    }
    rig.tongue.visible = mood === 'wink'
    const symbol: Partial<Record<Mood, Glyph>> = { sleep: 'z', music: 'note' }
    for (const k of Object.keys(rig.glyphs) as Glyph[]) for (const s of rig.glyphs[k]) s.visible = symbol[mood] === k
  }
  function float(x: number, y: number, z: number) {
    const heart = rig.heart.clone()
    heart.scale.setScalar(.8)
    heart.position.set(x, y, z)
    rig.root.add(heart)
    kisses.push({ mesh: heart, age: 0 })
  }
  // ---- bamboo stunts: each tap is the next one of the five
  const H0 = v3(1.68, 1.3, .62), grab = v3(), arm0 = v3(), offset = v3()
  let stunt: (typeof acrobatics)[number] | null = null, stuntAt = 0, stuntNo = 0, move: Acro | null = null
  function acro() {
    if (stunt) return
    endTrick()
    feel(stuntNo % acrobatics.length === 4 ? 'wink' : 'happy', 3000)
    stunt = acrobatics[stuntNo++ % acrobatics.length]!
    stuntAt = clock
    lastAction = performance.now()
  }
  /** Puts the stalk, the paw on it and the arm's target where this moment of the stunt wants them. */
  function swingStick() {
    const m = move
    grab.copy(H0)
    if (m) grab.add(offset.set(m.dx, m.dy + m.slide, m.dz))
    const pivot = rig.stick
    pivot.scale.setScalar(m?.size ?? 1)
    pivot.rotation.set(0, m?.ry ?? 0, lean + (m?.rz ?? 0))
    pivot.position.copy(STICK_AT)
    if (m) {
      // turn it about the point he holds, not about the middle of the scene
      offset.set(H0.x - STICK_AT.x, H0.y + m.slide - STICK_AT.y, H0.z - STICK_AT.z).applyEuler(pivot.rotation).multiplyScalar(m.size)
      pivot.position.copy(grab).sub(offset)
      pivot.position.y += m.toss
    }
    rig.gripPivot.rotation.copy(rig.stick.rotation)
    offset.set(H0.x - STICK_AT.x, H0.y - STICK_AT.y, H0.z - STICK_AT.z).applyEuler(rig.gripPivot.rotation)
    if (m) rig.gripPivot.position.copy(grab).sub(offset)
    else rig.gripPivot.position.copy(STICK_AT)
    // the shoulder's target is the same point on the paw, wherever the pivot has gone
    return arm0.set(GRIP.x - STICK_AT.x, GRIP.y - STICK_AT.y, GRIP.z - STICK_AT.z).applyEuler(rig.gripPivot.rotation).add(rig.gripPivot.position)
  }

  // ---- idle tricks
  let playing: TrickName | null = null, played = 0, before = 0, nextTrick = 5, bag: TrickName[] = []
  const stage: Stage = {
    arm: null, headX: 0, headY: 0, headZ: 0, lift: 0, tilt: 0, squash: 0, lean: null, gaze: null, cross: 0, kickL: 0, kickR: 0, sway: 0,
    face: next => { if (mood !== next) { clearTimeout(moodTimer); mood = next; apply() } },
    at: second => before < second && played >= second,
    hop: () => play('jump'), wave: () => play('wave'), ring: () => play('ring'),
    flick: () => { play('flickL'); play('flickR') },
    puff: () => {
      for (let i = 0; i < 12; i++) spray(puffs, v3(0, 2.02, 1.3), v3((Math.random() - .5) * 2.4, Math.random() * .8 - .2, 1 + Math.random()))
    },
    kiss: () => float(-.2, 2.05, 1.5),
    butterfly: at => { rig.butterfly.visible = !!at; if (at) rig.butterfly.position.copy(at) },
    leaf: (at, turn = 0) => { rig.falling.visible = !!at; if (at) { rig.falling.position.copy(at); rig.falling.rotation.set(.5, turn * .4, turn) } },
  }
  const rest3 = () => Object.assign(stage, { arm: null, headX: 0, headY: 0, headZ: 0, lift: 0, tilt: 0, squash: 0, lean: null, gaze: null, cross: 0, kickL: 0, kickR: 0, sway: 0 })
  function endTrick() {
    if (!playing) return
    playing = null
    rest3()
    rig.butterfly.visible = rig.falling.visible = false
    nextTrick = clock + 1.4 + Math.random() * 1.8
  }
  /** Every trick comes up once before any of them repeats. */
  function trick(name?: TrickName) {
    if (!name) {
      if (!bag.length) bag = (Object.keys(tricks) as TrickName[]).sort(() => Math.random() - .5)
      name = bag.pop()!
    }
    endTrick()
    feel('idle')
    playing = name
    played = before = 0
  }
  function perform(dt: number) {
    for (let i = kisses.length - 1; i >= 0; i--) {
      const k = kisses[i]!
      k.age += dt
      k.mesh.position.x -= dt * .7
      k.mesh.position.y += dt * (.7 + Math.sin(k.age * 9) * .3)
      k.mesh.scale.setScalar(.8 + k.age * .5 - Math.max(0, k.age - 1) * 3)
      if (k.age > 1.3) { k.mesh.removeFromParent(); kisses.splice(i, 1) }
    }
    rig.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (.2 + Math.abs(Math.sin(clock * (rig.butterfly.position.z > 1.4 ? 6 : 17))) * 1.1) })
    if (!playing) return
    before = played
    played += dt
    rest3()
    tricks[playing].play(played, stage)
    if (played >= tricks[playing].length) { endTrick(); feel('idle') }
  }

  function feel(next: Mood, ms = 2500) {
    // anything asked of him from outside interrupts what he was doing
    endTrick()
    // long enough to fetch the glasses, or to enjoy the bamboo
    if (next === 'cool') ms = Math.max(ms, 4200)
    if (next === 'hug' || next === 'munch') ms = Math.max(ms, 3800)
    mood = next
    apply()
    clearTimeout(moodTimer)
    if (next === 'cry') nextDrop = 0
    if (next !== 'idle' && next !== 'sleep') moodTimer = setTimeout(() => feel('idle'), ms)
  }

  // ---- arms: shoulder and elbow are solved so the paw lands on its target
  const UPPER = .68, FORE = .68
  const S = v3(), E = v3(), T = v3(), reach = v3(), pole = v3(), bone = v3()
  const zAxis = v3(0, 0, 1), rootQ = new Quaternion(), parentQ = new Quaternion(), upperQ = new Quaternion(), foreQ = new Quaternion(), wristQ = new Quaternion()
  const arms = ([-1, 1] as const).map(s => {
    const L = s < 0 ? 'L' : 'R'
    const upper = rig.bones[`arm${L}`], fore = rig.bones[`fore${L}`], end = rig.bones[`hand${L}`]
    return {
      side: s, upper, fore, end,
      elbow: fore.position.clone(), wrist: end.position.clone(),
      upperDir: JOINT.elbow(s).sub(JOINT.shoulder(s)).normalize(), foreDir: JOINT.hand(s).sub(JOINT.elbow(s)).normalize(),
    }
  })
  /** Point one arm at `goal`; `wrist` is the way the paw should face, relative to the whole panda. */
  function solve(arm: (typeof arms)[number], goal: Vector3, wrist: Quaternion) {
    rig.root.worldToLocal(arm.upper.getWorldPosition(S))
    reach.subVectors(goal, S)
    const far = Math.max(.3, reach.length())
    reach.normalize()
    // he is a soft toy, so a target just out of reach stretches the arm a little
    const k = clamp(far / (UPPER + FORE - .02), 1, 1.22)
    const a = UPPER * k, b = FORE * k, d = Math.min(far, a + b - .005)
    const cos = clamp((a * a + d * d - b * b) / (2 * a * d))
    pole.set(arm.side, -.55, -.15).addScaledVector(reach, -(arm.side * reach.x - .55 * reach.y - .15 * reach.z)).normalize()
    E.copy(S).addScaledVector(reach, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos))
    T.copy(S).addScaledVector(reach, d)

    rig.root.getWorldQuaternion(rootQ).invert()
    arm.upper.parent!.getWorldQuaternion(parentQ).premultiply(rootQ)
    upperQ.setFromUnitVectors(arm.upperDir, bone.subVectors(E, S).normalize())
    arm.upper.quaternion.copy(parentQ.invert()).multiply(upperQ)
    foreQ.setFromUnitVectors(arm.foreDir, bone.subVectors(T, E).normalize())
    arm.fore.quaternion.copy(upperQ).invert().multiply(foreQ)
    arm.end.quaternion.copy(foreQ).invert().multiply(wrist)
    arm.fore.position.copy(arm.elbow).multiplyScalar(k)
    arm.end.position.copy(arm.wrist).multiplyScalar(k)
  }

  // ---- the free paw: glasses, snack, mood poses and waving
  function act(dt: number, t: number) {
    const worn = mood === 'cool' ? 1 : 0
    wear = still ? worn : clamp(wear + Math.sign(worn - wear) * dt / (worn ? 1.7 : 1.2), worn ? wear : 0, worn ? 1 : wear)
    const busy = wear > 0 && wear < 1
    rig.root.updateMatrixWorld()
    // where the hinge of the glasses sits once they are on
    rig.root.worldToLocal(rig.skull.localToWorld(rest.copy(rig.shadesGrip)))

    chewing = mood === 'munch' && since > .45
    if (busy) {
      // reach into the pocket, hold them up, put them on, let go
      if (wear < .24) armTo.lerpVectors(RESTING, POCKET, span(wear, 0, .22))
      else if (wear < .56) armTo.lerpVectors(POCKET, SHOW, span(wear, .24, .48))
      else if (wear < .82) armTo.lerpVectors(SHOW, rest, span(wear, .58, .8))
      else armTo.lerpVectors(rest, RESTING, span(wear, .84, 1))
    } else if (mood === 'munch') {
      armTo.lerpVectors(POCKET, LIPS, span(since, .18, .6))
    } else {
      armTo.copy(stage.arm ?? POSES[mood] ?? RESTING)
      if (mood === 'think') armTo.y += Math.max(0, Math.sin(t * 7)) * .05
      if (mood === 'cry' || mood === 'tears') armTo.x += Math.sin(t * 9) * .09
      if (mood === 'angry') armTo.y += Math.sin(t * 17) * .1
      if (mood === 'laugh') armTo.y += Math.sin(t * 15) * .05
      if (mood === 'music') armTo.y += .25 + Math.sin(t * 10) * .22
    }
    if (stage.arm && !busy) armTo.copy(stage.arm)
    // a paw goes up to set a hat straight, or to the collar
    const put = clock - putAt
    if (putSlot && REACH[putSlot] && put > .12 && put < .95 && !busy) armTo.copy(REACH[putSlot]!)
    if ((body.held || airborne) && !busy) { armTo.copy(POSES.wow!); armTo.y += Math.sin(t * 11) * .12 + clamp(-body.vy * .12, -.3, .35) }
    if (still || busy) armAt.copy(armTo)
    else armAt.set(sp.armX.to(armTo.x, dt), sp.armY.to(armTo.y, dt), sp.armZ.to(armTo.z, dt))

    // a hello: the paw comes up beside his face, fingers to the sky, and rocks from the elbow
    const wave = progress('wave')
    const up = wave >= 0 && !busy ? ease(clamp(Math.min(wave / .17, (1 - wave) / .2), 0, 1)) : 0
    // three swings that grow, then die away
    const beat = clamp((wave - .15) / .66, 0, 1)
    const swing = up ? Math.sin(beat * Math.PI * 6) * Math.sin(beat * Math.PI) ** .35 : 0
    raise += (up - raise) * (still ? 1 : 1 - Math.exp(-dt * 14))
    target.copy(armAt).lerp(hand.copy(WAVE), raise)
    // out to the side on the way up, so the paw never crosses his face
    target.x += (swing * .3 - Math.sin(raise * Math.PI) * .22) * raise
    target.y += -swing * swing * .1 * raise

    // pads stay turned in, except while he is saying hello
    const show = ease(clamp((raise - .15) / .6, 0, 1))
    rig.paw.rotation.y = -.1 + (1 - show) * Math.PI * .92
    rig.paw.rotation.z = .45 * (1 - show) + (.06 - swing * .42) * show

    solve(arms[0]!, target, wristQ.identity())
    // the other paw never lets go of the bamboo, however he moves
    solve(arms[1]!, hand.copy(swingStick()), wristQ.setFromAxisAngle(zAxis, lean))

    // glasses travel with the paw, then stay on the face
    rig.shades.visible = wear > .23
    // the panda takes off what it has on its nose before trying on the other pair
    for (const pair of closet.parts('glasses')) pair.visible = !rig.shades.visible
    closet.tick(still ? 0 : t, still ? 0 : dt)
    if (rig.shades.visible) {
      rig.root.updateMatrixWorld()
      rig.skull.worldToLocal(rig.paw.getWorldPosition(hand))
      const held = 1 - span(wear, .66, .82)
      rig.shades.position.copy(hand.sub(rig.shadesGrip)).multiplyScalar(held)
      rig.shades.rotation.z = held * -.16
      const click = wear > .82 && wear < 1 ? Math.sin((wear - .82) / .18 * Math.PI) : 0
      rig.shades.position.y -= click * .07
      rig.skull.rotation.x += click * .09
    }

    // the snack: bitten shorter while he chews, with crumbs falling
    rig.snack.visible = mood === 'munch' && since > .2
    if (rig.snack.visible) {
      rig.root.updateMatrixWorld()
      rig.root.worldToLocal(rig.paw.getWorldPosition(rig.snack.position))
      rig.snack.position.x += .16
      rig.snack.position.y += .08
      rig.snack.position.z += .12
      rig.snack.rotation.z = -.75 + Math.sin(t * 9) * .04
      rig.snack.scale.setScalar(1.25 - span(since, 1, 3.6) * .5)
    }
    if (chewing && !calm) {
      const bite = Math.abs(Math.sin(since * 9))
      mouthNow = rig.mouthFrom(mouths.small, mouths.oh, bite)
      rig.setMouth(mouthNow)
      rig.skull.rotation.x += bite * .035
      if (clock > nextBit) {
        nextBit = clock + .28
        spray(greens, v3(-.15 + Math.random() * .2, 1.95, 1.35), v3(Math.random() - .5, .6, .3))
      }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]!
      b.age += dt
      b.speed.y -= dt * 5
      b.mesh.position.addScaledVector(b.speed, dt)
      b.mesh.rotation.x += dt * 8
      if (b.age > .8) { b.mesh.removeFromParent(); bits.splice(i, 1) }
    }
  }

  // ---- one frame
  function frame(dt: number) {
    clock += dt
    const t = calm || still ? 0 : clock
    perform(dt)
    if (stage.gaze) lookTarget.set(clamp(stage.gaze[0]), clamp(stage.gaze[1]))
    fur.tick(t)
    look.lerp(lookTarget, 1 - Math.exp(-dt * 9))

    since += dt
    if (mouthT < 1) {
      mouthT = still ? 1 : Math.min(1, mouthT + dt * 6)
      mouthNow = rig.mouthFrom(mouthFrom, mouthTo, ease(mouthT))
      rig.setMouth(mouthNow)
    }

    const force = still ? { ax: 0, ay: 0 } : physics(dt)
    const dangling = body.held ? 1 : clamp(body.y * 3, 0, 1)
    const face = moods[mood], settle = still ? 1 : 1 - Math.exp(-dt * 10)
    const set = (s: ReturnType<typeof spring>, to: number) => still ? (s.at = to) : s.to(to, dt)

    // ---- the whole body: weight shifts, breathing, legs, and a head that leads with a slight lag
    const breath = Math.sin(t * 1.7)
    fur.breathe(calm ? 0 : Math.max(0, breath) * .014)
    const idleSway = Math.sin(t * .83) * .03 + Math.sin(t * .31 + 2) * .02
    const moodSway = mood === 'music' ? Math.sin(t * 5) * .14 : mood === 'laugh' ? Math.sin(t * 13) * .035
      : mood === 'dizzy' ? Math.sin(t * 3.2) * .16 : mood === 'happy' || mood === 'love' ? Math.sin(t * 3) * .07 : 0
    const sway = set(sp.sway, idleSway + moodSway + stage.sway + stage.headZ * .25)
    const pitch = set(sp.lean, face.lean + stage.headX * .3 + (mood === 'cry' ? Math.sin(t * 8) * .03 : 0) + (mood === 'angry' ? Math.sin(t * 19) * .012 : 0))

    const headX = set(sp.headX, look.y * .16 + face.lean * .5 + (mood === 'sleep' ? .12 : 0) + stage.headX + (move?.head ?? 0))
    const headY = set(sp.headY, look.x * .34 + (mood === 'hug' ? .12 : 0) + stage.headY)
    const headZ = set(sp.headZ, -look.x * .05 + Math.sin(t * .8) * .02 + (mood === 'think' ? .12 : 0)
      + (mood === 'dizzy' ? Math.sin(t * 6) * .12 : 0) + (mood === 'music' ? Math.sin(t * 5) * .1 : 0)
      + (mood === 'hug' ? -.15 + Math.sin(t * 2.2) * .03 : 0) + stage.headZ - raise * .09)

    const b = rig.bones
    b.hips.position.set(JOINT.hips.x + sway * .12, JOINT.hips.y + breath * .004, JOINT.hips.z)
    b.hips.rotation.set(0, headY * .08, -sway * .3)
    b.spine.rotation.set(pitch * .55, headY * .14, sway * .45)
    b.chest.rotation.set(pitch * .45 - breath * .012, headY * .16, -sway * .3 + headZ * .14)
    b.neck.rotation.set(headX * .45 - pitch * .4 + breath * .008, headY * .26, headZ * .4)
    b.head.rotation.set(headX * .55 - pitch * .3, headY * .36, headZ * .5 - sway * .12)
    b.head.position.y = .16 + breath * .012
    rig.skull.rotation.x = 0

    const kicking = mood === 'laugh' ? 9 : mood === 'happy' || mood === 'music' || mood === 'munch' ? 5 : mood === 'angry' ? 11 : 0
    const kick = (i: number) => kicking ? Math.max(0, Math.sin(t * kicking + i * Math.PI)) * (mood === 'music' ? .28 : .2) : 0
    ;([['legL', 'footL', sp.kickL, stage.kickL + (move?.kick ?? 0)], ['legR', 'footR', sp.kickR, stage.kickR + (move?.kick ?? 0) * .5]] as const).forEach(([leg, foot, spr, asked], i) => {
      const up = set(spr, asked + kick(i))
      // off the ground the legs hang loose and pedal
      const loose = dangling * (.22 + Math.sin(t * 9 + i * Math.PI) * .24) - sp.flop.at * .5
      b[leg].rotation.set(-up * .42 + loose, up * (i ? .12 : -.12), sway * .2 + dangling * (i ? .1 : -.1))
      // now and then the toes curl by themselves
      const wiggle = Math.max(0, Math.sin(t * .9 + i * 2.1) - .82) * Math.sin(t * 15) * 1.1
      b[foot].rotation.set(up * .22 + wiggle * .1, 0, spr.speed * .02 * (i ? 1 : -1))
    })

    const jiggle = set(sp.jiggle, clamp(body.vy * .16, -.6, .6))
    const flop = set(sp.flop, clamp(body.vx * .13, -.6, .6))
    rig.tail.rotation.x = jiggle * .8
    rig.tail.rotation.y = set(sp.tail, Math.sin(t * (mood === 'happy' || mood === 'love' ? 11 : 2.6)) * .35)
    rig.scarfTail.rotation.z = Math.sin(t * 2) * .09 - sway * .5 + flop * 1.4
    rig.scarfTail.rotation.x = -Math.abs(jiggle) * .7
    rig.tuft.rotation.set(jiggle * .9, 0, flop * 1.2)
    rig.bell.rotation.z = Math.sin(t * 2.2) * .06 - sway * .8 + flop * 1.6
    rig.bamboo.rotation.z = -.035 + Math.sin(t * .9) * .008
    const rustle = mood === 'hug' || mood === 'music' || mood === 'munch' ? 2 : 1
    rig.leaves.forEach((l, i) => { l.rotation.x = Math.sin(t * 2 * rustle + i * 1.7) * .16 * rustle })
    // hugging pulls the stalk against his cheek; music makes him rock it
    const tilt = stage.lean ?? (mood === 'hug' ? .4 + Math.sin(t * 2.2) * .035 : mood === 'music' ? Math.sin(t * 5) * .09 : mood === 'munch' ? .08 : Math.sin(t * .7) * .018 - sway * .25)
    lean += (tilt - lean) * (still ? 1 : 1 - Math.exp(-dt * 6))

    // a small bounce every time the face changes
    const pop = still || calm || since > .45 ? 0 : Math.sin(since / .45 * Math.PI * 2) * (1 - since / .45)
    b.head.scale.set(1 + pop * .025, 1 - pop * .03, 1 + pop * .025)
    const grown = still || calm ? 1 : popOut(clamp((since - .08) / .34, .001, 1))

    // ---- face: brows are part of the skin, eyes are made by real lids
    const brow = brows[face.brow]
    fur.brows(brow.l, brow.r, brow.ridge, settle)
    if (clock > blinkAt + .15) blinkAt = clock + 2 + Math.random() * 3.5
    const blinking = !calm && !still && clock > blinkAt && !['closed', 'tight'].includes(face.eyes[0])
    rig.eyes.forEach((eye, i) => {
      const side = i ? 1 : -1, name = face.eyes[i]!, lid = lids[i]!
      const want = blinking ? eyeShapes.closed : eyeShapes[name]
      const k = still ? 1 : 1 - Math.exp(-dt * (blinking ? 34 : 16))
      lid.up += (want.up - lid.up) * k
      lid.low += (want.low - lid.low) * k
      lid.tilt += (want.tilt - lid.tilt) * k
      // open lids follow where he looks, as real ones do
      const follow = lid.up > .5 ? -look.y * .14 : 0
      eye.upper.rotation.set(-(lid.up + follow), 0, side * lid.tilt)
      eye.lower.rotation.set(-(lid.low + follow * .5), 0, side * lid.tilt * .3)
      eye.glints.visible = lid.up > .3 && lid.up - lid.low > .5
      const up = mood === 'think' ? -.34 : 0
      const roll = mood === 'dizzy' ? clock * 7 * -side : 0
      eye.ball.rotation.set(look.y * .2 + up + (roll && Math.sin(roll) * .35), look.x * .28 + (mood === 'think' ? .2 : 0) - side * stage.cross * .34 + (roll && Math.cos(roll) * .35), 0)
      eye.ball.scale.setScalar(mood === 'wow' ? 1.03 : 1)
      eye.glints.position.set(look.x * .012, -look.y * .012, 0)
    })
    const rosy = mood === 'love' || mood === 'shy' || mood === 'happy' || mood === 'laugh' ? 1.18 : .9
    for (const c of rig.blush) c.scale.setScalar(c.scale.x + (rosy - c.scale.x) * (still ? 1 : 1 - Math.exp(-dt * 8)))
    if (mood === 'love' && !calm && clock > nextHeart) {
      nextHeart = clock + .7
      float((Math.random() - .5) * 2.4, 2.9 + Math.random() * .4, 1)
    }

    for (const list of Object.values(rig.glyphs)) list.forEach((s, i) => {
      if (!s.visible) return
      const home = s.userData.home as Vector3
      s.position.set(home.x + Math.sin(t * 2.4 + i) * .05, home.y + Math.sin(t * 3 - i * 1.3) * .09, home.z)
      s.scale.setScalar((s.userData.size as number) * grown * (1 + Math.sin(t * 3 - i) * .09))
    })

    // ears fold with the mood, lag behind the head, and flick when touched
    const back = set(sp.ears, face.ears)
    rig.ears.forEach((ear, i) => {
      const side = i ? 1 : -1
      const p = progress(i ? 'flickR' : 'flickL')
      const flick = p < 0 ? 0 : Math.sin(p * Math.PI * 4) * .34 * (1 - p) * side
      ear.rotation.set(-back * .55 + jiggle * .7, 0, flick - side * back * .28 + sp.headZ.speed * .05 + flop * .6 - side * jiggle * .35)
    })
    const boop = progress('boop')
    rig.nose.scale.set(1 + (boop < 0 ? 0 : Math.sin(boop * Math.PI * 3) * .4 * (1 - boop)), 1 - (boop < 0 ? 0 : Math.sin(boop * Math.PI * 3) * .28 * (1 - boop)), 1)
    const ring = progress('ring')
    if (ring >= 0) rig.bell.rotation.z = Math.sin(ring * Math.PI * 9) * .5 * (1 - ring)
    const jump = progress('jump'), sob = progress('sob')
    let y = 0, squash = 0
    if (jump >= 0) {
      if (jump < .18) squash = Math.sin(jump / .18 * Math.PI / 2) * .08
      // thrown up and pulled back down: a true parabola
      else if (jump < .72) { const k = (jump - .18) / .54; y = 4 * k * (1 - k) * .42; squash = -Math.abs(1 - 2 * k) * .055 }
      else squash = Math.sin((jump - .72) / .28 * Math.PI) * .07
    }
    if (sob >= 0) squash += Math.sin(sob * Math.PI * 4) * .025
    // the pull stretches him towards the finger, and landing squashes him
    squash += stage.squash + set(sp.squish, 0)
    if (body.held) squash -= clamp((body.ty - body.y) * .2, -.08, .12)
    else if (airborne) squash -= clamp(Math.abs(body.vy) * .014, 0, .06)
    // he swings from the scruff: the higher the pivot, the more his feet trail
    const tip = set(sp.swing, clamp(body.vx * .11 + force.ax * .006 + (body.held ? Math.sin(t * 4) * .03 : 0), -.5, .5))
    rig.root.position.x = body.x + Math.sin(tip) * 1.7
    rig.root.position.y = y + stage.lift + (move?.lift ?? 0) + body.y + (1 - Math.cos(tip)) * 1.7 + LIFT * (1 - squash)
    rig.root.scale.set(1 + squash * .7, 1 - squash, 1 + squash * .7)
    rig.root.rotation.z = stage.tilt + tip
    const height = Math.max(0, body.y + y + (move?.lift ?? 0))
    floor.position.x = .12 + body.x
    floor.scale.setScalar(Math.max(.45, 1 - height * .3))
    const wanted = clamp(body.y, 0, 1.4)
    if (Math.abs(wanted - camLift) > .004) { camLift += (wanted - camLift) * (1 - Math.exp(-dt * 5)); frameUp() }

    if (!dragging && showUntil > performance.now()) {
      // three quarters round, the short way, so the face stays in sight
      const turn = Math.PI * .82, goal = Math.round((spin - turn) / (Math.PI * 2)) * Math.PI * 2 + turn
      spin += (goal - spin) * (1 - Math.exp(-dt * 4))
      turnedAt = performance.now() - 5500
    } else if (!dragging) {
      // a flick keeps him turning; left alone for a while he faces the front again
      spin += spinSpeed * dt
      spinSpeed *= Math.exp(-dt * 3.5)
      if (Math.abs(spinSpeed) < .4 && performance.now() - turnedAt > 7000) {
        const front = Math.round(spin / (Math.PI * 2)) * Math.PI * 2
        spin += (front - spin) * (1 - Math.exp(-dt * 3))
      }
    }
    move = null
    if (stunt) {
      const p = (clock - stuntAt) / stunt.length
      if (p >= 1) stunt = null
      else move = stunt.pose(p)
    }
    rig.root.rotation.y = spin + look.x * .05 + (move?.turn ?? 0)
    act(dt, t)

    // the new piece springs into place
    if (putSlot) {
      const put = clock - putAt, p = clamp(put / .7, 0, 1)
      const k = p < 1 ? 1 - Math.exp(-6 * p) * Math.cos(p * 11) : 1
      for (const o of closet.parts(putSlot)) {
        if ('isSkinnedMesh' in o || o.getObjectByProperty('isSkinnedMesh', true)) continue
        let size = sizes.get(o)
        if (!size) sizes.set(o, size = o.scale.clone())
        o.scale.copy(size).multiplyScalar(Math.max(.01, k))
      }
      if (put > 1.3) putSlot = null
    }

    cry(clock, dt)
    renderer.render(scene, camera)
  }

  apply()
  const api: PandaApi = {
    ready: Promise.resolve(),
    feel,
    cycle: () => {
      const all = Object.keys(moods) as Mood[]
      feel(all[(all.indexOf(mood) + 1) % all.length]!)
      play('jump')
    },
    wave: () => play('wave'),
    acro,
    jump: () => play('jump'),
    trick,
    watch: (x, y) => { endTrick(); if (mood !== 'idle' && !held) feel('idle'); held = true; gaze(x, y); lastAction = performance.now() },
    release: () => { held = false; lookTarget.set(0, 0) },
    dress: look => {
      closet.wear(look)
      // not for the outfit he arrives in
      if (dressed && look.back && look.back !== onBack) showUntil = performance.now() + 3800
      else if (look.back !== onBack) showUntil = 0
      onBack = look.back
      dressed = true
      rig.tuft.visible = !look.hat || look.hat === 'bow'
      rig.scarf.visible = look.neck === 'scarf'
      for (const paw of rig.paws) paw.visible = !look.feet
      // finish whatever was still popping before starting on the next
      if (putSlot) for (const o of closet.parts(putSlot)) { const size = sizes.get(o); if (size) o.scale.copy(size) }
      const added = SLOTS.filter(s => look[s.id] && look[s.id] !== before_[s.id])
      before_ = { ...look }
      putSlot = null
      // several at once is a saved outfit being restored
      if (added.length === 1 && !calm) {
        putSlot = added[0]!.id
        putAt = clock
        if (putSlot === 'feet') play('jump')
        else if (putSlot === 'top') { spinSpeed = 22; turnedAt = performance.now(); feel('love', 1500) }
        else { play('boop'); feel(putSlot === 'glasses' ? 'cool' : 'happy', 1600) }
        for (let i = 0; i < 9; i++) spray(puffs, v3((Math.random() - .5) * 1.8, putSlot === 'feet' ? .1 : putSlot === 'hat' ? 3.2 : 1.9, 1.1), v3((Math.random() - .5) * 2, Math.random() * 1.2, .5))
      } else play('jump')
    },
    dispose: () => {},
  }
  function gaze(px: number, py: number) {
    const b = view.rect
    lookTarget.set(clamp((px - b.x - b.width / 2) / 300), clamp((py - b.y - b.height * .42) / 300))
  }

  if (still) {
    frame(.016)
    api.dispose = () => renderer.dispose()
    return api
  }

  // ---- input
  const listen = (on: EventTarget, type: string, fn: (e: PointerEvent & { at: number; touch: boolean }) => void, o: AddEventListenerOptions) => on.addEventListener(type, fn as EventListener, o)
  const stop = new AbortController()
  const { signal } = stop
  const ray = new Raycaster(), pointer = new Vector2()
  let down: { x: number; y: number; at: number; spin: number; lastX: number; moved: number; on: boolean } | null = null, holding: ReturnType<typeof setTimeout> | undefined, taps: number[] = [], mode = 0

  const partAt = (e: PointerEvent) => {
    const b = view.rect
    pointer.set((e.clientX - b.x) / b.width * 2 - 1, -((e.clientY - b.y) / b.height) * 2 + 1)
    ray.setFromCamera(pointer, camera)
    const hit = ray.intersectObject(rig.root, true).find(h => h.object.visible && 'isMesh' in h.object)
    if (!hit) return null
    for (let o: Object3D | null = hit.object; o; o = o.parent) if (o.userData.part) return o.userData.part as string
    return 'body'
  }
  const tap = (e: PointerEvent) => {
    const hit = partAt(e)
    if (!hit) return
    const now = performance.now()
    taps = taps.filter(x => now - x < 2000).concat(now)
    if (hit === 'bamboo') return acro()
    if (taps.length > 6) return feel('angry')
    if (taps.length > 4) return feel('dizzy')
    if (hit === 'earL' || hit === 'earR') { play(hit === 'earL' ? 'flickL' : 'flickR'); feel('shy', 1500) }
    else if (hit === 'nose') { play('boop'); feel('laugh', 1400) }
    else if (hit === 'bell') { play('ring'); feel('music', 2000) }
    else if (hit === 'paw' || hit === 'foot') { play('wave'); feel('happy', 1900) }
    else {
      const all = Object.keys(moods) as Mood[]
      feel(all[++mode % all.length]!)
      play('jump')
    }
  }
  const pick = () => {
    if (!down?.on || dragging || body.held || calm) return
    endTrick()
    body.held = true
    body.tx = body.x
    body.ty = body.y + .2
    feel('wow', 60000)
  }
  const drop = () => {
    clearTimeout(holding)
    if (!body.held) return
    body.held = false
    airborne = true
    feel('idle')
  }
  listen(input, 'pointerdown', e => {
    const now = e.at, b = view.rect
    // near enough to him to take hold of
    const on = Math.abs(e.clientX - b.x - b.width / 2) < b.width * .34 && e.clientY - b.y > b.height * .08
    down = { x: e.clientX, y: e.clientY, at: now, spin, lastX: e.clientX, moved: now, on }
    spinSpeed = 0
    showUntil = 0
    clearTimeout(holding)
    holding = setTimeout(pick, 230)
  }, { signal })
  listen(input, 'pointermove', e => {
    if (!down) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y
    if (!body.held && !dragging) {
      if (Math.hypot(dx, dy) < 8) return
      clearTimeout(holding)
      // a mouse can simply pull him up; a finger moving up or down is scrolling the page
      if (!e.touch && Math.abs(dy) > Math.abs(dx)) pick()
      else if (Math.abs(dx) >= 8) dragging = true
    }
    lastAction = performance.now()
    if (body.held) {
      const unit = 2 * aim.d * Math.tan(camera.fov * Math.PI / 360) / (view.rect.height || 1)
      body.tx = clamp(dx * unit, -1.1, 1.1)
      body.ty = clamp(-dy * unit, 0, 1.5)
      return
    }
    if (!dragging) return
    const now = e.at
    spinSpeed = clamp((e.clientX - down.lastX) * .012 / Math.max(.016, (now - down.moved) / 1000), -9, 9)
    down.lastX = e.clientX
    down.moved = now
    turnedAt = performance.now()
    spin = down.spin + dx * .012
  }, { signal })
  listen(input, 'pointerup', e => {
    if (down && !dragging && !body.held && e.at - down.at < 600) tap(e)
    // a finger that stopped before lifting should not fling him
    if (down && e.at - down.moved > 90) spinSpeed = 0
    drop()
    down = null; dragging = false
  }, { signal })
  listen(input, 'pointercancel', () => { drop(); down = null; dragging = false; spinSpeed = 0 }, { signal })

  const wake = () => {
    lastAction = performance.now()
    if (mood === 'sleep' && !playing) { feel('wow', 900); play('jump') }
  }
  for (const type of ['pointerdown', 'keydown', 'scroll']) page.addEventListener(type, wake, { signal })
  listen(page, 'pointermove', e => { if (!held) gaze(e.clientX, e.clientY); wake() }, { signal })

  const idle = setInterval(() => {
    if (view.hidden || held || calm || dragging || playing || mood !== 'idle') return
    if (performance.now() - lastAction > 90000) feel('sleep')
    else if (clock > nextTrick) trick()
  }, 500)
  const sobbing = setInterval(() => { if (mood === 'cry') play('sob') }, 800)

  // ---- loop: paused off screen, capped so the phone stays cool, lighter on slow devices
  let raf = 0, previous = performance.now(), late = 0, frames = 0
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    const lively = dragging || body.held || airborne || showUntil > now || playing || stunt || Math.abs(spinSpeed) > .2 || now - lastAction < 2000 || since < 1 || clock - putAt < 1.3
    const fps = mood === 'sleep' ? 15 : lively ? (weak ? 24 : small ? 30 : 60) : closet.busy && !weak ? 30 : small ? 18 : 24
    const gap = now - previous
    if (gap < 1000 / fps - 5) return
    previous = now
    if (!view.visible || view.hidden) return
    frame(Math.min(gap / 1000, .07))
    if (gap > 1600 / fps) late++
    if (++frames === 90) {
      if (late > 45 && fur.count > 10) {
        fur.setLayers(fur.count - 4)
        ratio = Math.max(1, ratio - .25)
        renderer.setPixelRatio(ratio)
        resize()
      }
      late = 0
      frames = 0
    }
  }
  // shaders compile on the GPU's own thread where the browser allows it, so scrolling and
  // typing keep working while the picture is still up
  api.ready = renderer.compileAsync(scene, camera).then(() => {
    if (stop.signal.aborted) return
    previous = performance.now()
    frame(0)
    raf = requestAnimationFrame(tick)
  })
  input.addEventListener('resize', resize, { signal })

  const hello = setTimeout(() => { play('wave'); feel('happy', 1900) }, 700)

  api.dispose = () => {
    stop.abort()
    cancelAnimationFrame(raf)
    clearInterval(idle)
    clearInterval(sobbing)
    clearTimeout(moodTimer)
    clearTimeout(hello)
    clearTimeout(holding)
    scene.traverse(o => { if (o instanceof Mesh) o.geometry.dispose() })
    renderer.dispose()
  }
  return api
}
