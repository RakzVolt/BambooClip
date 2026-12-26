// Scene, lights, animation loop, moods and touch. React only talks to the returned API.
import {
  CatmullRomCurve3, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, type Object3D,
  PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { Fur } from './fur'
import { buildPanda, type Glyph } from './model'
import { type Eye, type Mood, moods, mouths, type MouthShape } from './moods'
import { blob, onFace, v3 } from './shapes'
import { type Stage, type TrickName, tricks } from './tricks'
import { shadow } from './textures'

export interface PandaApi {
  feel: (mood: Mood, ms?: number) => void
  cycle: () => void
  wave: () => void
  jump: () => void
  /** Do one of the idle tricks, a random one unless named. */
  trick: (name?: TrickName) => void
  /** Keep looking at a point on screen (the text caret). */
  watch: (x: number, y: number) => void
  release: () => void
  dispose: () => void
}
export interface PandaOptions {
  /** Draw one still frame with no listeners, used to render icons. */
  still?: boolean
  framing?: 'full' | 'head'
}

type Gesture = 'wave' | 'flickL' | 'flickR' | 'boop' | 'jump' | 'ring' | 'sob'
const LENGTH: Record<Gesture, number> = { wave: 1.9, flickL: .65, flickR: .65, boop: .55, jump: .85, ring: .9, sob: .6 }

const ease = (t: number) => t * t * (3 - 2 * t)
const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v))
/** 0 to 1 as p travels from a to b, eased. */
const span = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a), 0, 1))
/** Overshoots a little before settling, for things that pop into view. */
const popOut = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2

// the free arm: where it starts and where its paw rests, in body space
const SHOULDER = v3(-.76, 1.52, .22), REST = v3(.27, -.6, .84), REACH = REST.length(), RESTING = v3(-.76, 1.04, 1.12)
const POCKET = v3(-1.3, .92, .72), SHOW = v3(-.92, 1.72, 1.55), LIPS = v3(-.3, 1.86, 1.42)
const POSES: Partial<Record<Mood, Vector3>> = {
  think: v3(-.34, 1.82, 1.36), shy: v3(-.82, 2.02, 1.26), yawn: v3(-.14, 1.98, 1.46), tears: v3(-.62, 2.22, 1.42),
  cry: v3(-.62, 2.2, 1.44), love: v3(-.16, 1.34, 1.34), laugh: v3(-.34, 1.04, 1.3), wow: v3(-.96, 2.12, 1.14),
  angry: v3(-1.45, 2.02, .8), sad: v3(-.8, .84, 1.02), sleep: v3(-.68, .78, 1.1), dizzy: v3(-1.05, 2.5, .75),
}

export function createPanda(host: HTMLElement, { still = false, framing = 'full' }: PandaOptions = {}): PandaApi {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const small = matchMedia('(pointer: coarse)').matches || innerWidth < 700
  const renderer = new WebGLRenderer({ antialias: !small || devicePixelRatio < 2, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: still })
  let ratio = Math.min(devicePixelRatio, small ? 1.25 : 1.75)
  renderer.setPixelRatio(ratio)
  host.append(renderer.domElement)

  const scene = new Scene()
  scene.add(new HemisphereLight('#eefaf0', '#12362c', 1.6))
  const lamp = (color: string, power: number, x: number, y: number, z: number) => {
    const l = new DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  lamp('#fff0da', 1.85, 2.2, 4, 4.5)
  lamp('#a5e8c0', 1.5, -5, 2, -1.5)
  lamp('#e4f7d8', 1.1, 5, 1, -1.5)

  const fur = new Fur(still ? 64 : small ? 10 : 18)
  const rig = buildPanda(fur)
  scene.add(rig.root)

  const floor = new Mesh(new PlaneGeometry(4.8, 2.4), new MeshBasicMaterial({ map: shadow(), transparent: true, depthWrite: false }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set(.1, .03, .3)
  scene.add(floor)

  if (framing === 'head') {
    for (const child of rig.root.children) child.visible = child === rig.head
    floor.visible = false
  }

  const camera = new PerspectiveCamera(24, 1, .1, 60)
  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const [cx, cy, width, height] = framing === 'head' ? [0, 2.5, 2.85, 2.55] : [.16, 2.06, 4.5, 4.45]
    const tan = Math.tan(camera.fov * Math.PI / 360)
    const distance = Math.max(height / 2 / tan, width / 2 / tan / camera.aspect) + .9
    camera.position.set(cx, cy + distance * .055, distance)
    camera.lookAt(cx, cy, 0)
    camera.updateProjectionMatrix()
  }
  resize()

  // ---- tears roll down the cheeks, drop to the floor and splash
  const water = new MeshPhysicalMaterial({ color: '#59b8ff', emissive: '#0b4f96', roughness: .05, clearcoat: 1, transparent: true, opacity: .9 })
  const dropShape = blob(d => v3(d.x * .075 * (1 - .55 * Math.max(0, d.y)), d.y * .085 + .07 * Math.max(0, d.y) ** 3, d.z * .06), 20, 16)
  const bead = new SphereGeometry(.028, 8, 6)
  const cheeks = [-1, 1].map(s => new CatmullRomCurve3([[.42, -.19], [.56, -.3], [.66, -.45], [.62, -.66]].map(([x, y]) => onFace(s * x!, y!, .15))))
  interface Drop { mesh: Mesh; side: number; t: number; speed: number; falling: boolean; world: Vector3 }
  let drops: Drop[] = [], splashes: { mesh: Mesh; speed: Vector3; age: number }[] = [], nextDrop = 0

  const skull = rig.blush[0]!.parent!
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
  let mood: Mood = 'idle', moodTimer = 0, lastAction = performance.now(), held = false, clock = 0
  let mouthNow: MouthShape = mouths.smile, mouthFrom: MouthShape = mouths.smile, mouthTo: MouthShape = mouths.smile, mouthT = 1
  const look = new Vector2(), lookTarget = new Vector2()
  let blinkAt = 2.5, spin = 0, spinSpeed = 0, dragging = false
  let since = 0, eyesPending = false, wear = 0, raise = 0, lean = 0, chewing = false
  const armAt = RESTING.clone(), armTo = v3(), aim = v3(), hand = v3(), rest = v3(), spun = new Quaternion(), zAxis = v3(0, 0, 1)
  const armVel = v3()
  // pegas teredam: bagian tubuh tertinggal sedikit lalu mengayun (follow-through)
  const spring = (k = 70, damp = 9) => {
    let x = 0, v = 0
    return (target: number, dt: number) => { v += ((target - x) * k - v * damp) * dt; x += v * dt; return x }
  }
  const elbowX = spring(), elbowZ = spring(55, 6), headLag = spring(45, 7), headNod = spring(60, 7)
  const earLag = spring(120, 6), tailLag = spring(60, 4)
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

  function show(eye: (typeof rig.eyes)[number], kind: Eye) {
    eye.arc.visible = kind === 'arc'
    eye.closed.visible = kind === 'closed'
    eye.squeeze.visible = kind === 'squeeze'
  }
  function swapEyes() {
    const [l, r] = moods[mood]
    show(rig.eyes[0], l)
    show(rig.eyes[1], r)
    eyesPending = false
  }
  function apply() {
    const m = moods[mood][2]
    // the lids shut for a moment and the new eyes appear behind them
    since = 0
    eyesPending = true
    if (still || calm) swapEyes()
    mouthFrom = mouthNow
    mouthTo = mouths[m]
    mouthT = 0
    if (mood !== 'cry' && mood !== 'tears') {
      for (const o of [...drops, ...splashes]) o.mesh.removeFromParent()
      drops = []
      splashes = []
    }
    rig.brows.visible = mood === 'angry'
    rig.droop.visible = mood === 'sad' || mood === 'tears' || mood === 'cry'
    rig.hearts.visible = mood === 'love'
    rig.tongue.visible = mood === 'wink'
    const symbol: Partial<Record<Mood, Glyph>> = { sleep: 'z', music: 'note', think: 'dot', angry: 'anger', sus: 'sweat', dizzy: 'swirl' }
    for (const k of Object.keys(rig.glyphs) as Glyph[]) for (const s of rig.glyphs[k]) s.visible = symbol[mood] === k
  }
  // ---- idle tricks
  let playing: TrickName | null = null, played = 0, before = 0, nextTrick = 5, bag: TrickName[] = []
  const stage: Stage = {
    arm: null, headX: 0, headY: 0, headZ: 0, lift: 0, tilt: 0, squash: 0, lean: null, gaze: null, cross: 0,
    face: next => { if (mood !== next) { clearTimeout(moodTimer); mood = next; apply() } },
    at: second => before < second && played >= second,
    hop: () => play('jump'), wave: () => play('wave'), ring: () => play('ring'),
    flick: () => { play('flickL'); play('flickR') },
    puff: () => {
      for (let i = 0; i < 12; i++) spray(puffs, v3(0, 2.02, 1.3), v3((Math.random() - .5) * 2.4, Math.random() * .8 - .2, 1 + Math.random()))
    },
    kiss: () => {
      const heart = rig.hearts.children[0]!.clone()
      heart.scale.setScalar(.8)
      heart.position.set(-.2, 2.05, 1.5)
      rig.root.add(heart)
      kisses.push({ mesh: heart, age: 0 })
    },
    butterfly: at => { rig.butterfly.visible = !!at; if (at) rig.butterfly.position.copy(at) },
    leaf: (at, turn = 0) => { rig.falling.visible = !!at; if (at) { rig.falling.position.copy(at); rig.falling.rotation.set(.5, turn * .4, turn) } },
  }
  const rest3 = () => Object.assign(stage, { arm: null, headX: 0, headY: 0, headZ: 0, lift: 0, tilt: 0, squash: 0, lean: null, gaze: null, cross: 0 })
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
    if (next !== 'idle' && next !== 'sleep') moodTimer = window.setTimeout(() => feel('idle'), ms)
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
    if (still) armAt.copy(armTo)
    else if (busy) armAt.lerp(armTo, 1 - Math.exp(-dt * 22))
    else {
      // pegas: sedikit melewati target lalu mengayun balik, tidak berhenti mendadak
      armVel.addScaledVector(hand.copy(armTo).sub(armAt), 90 * dt).multiplyScalar(Math.exp(-dt * 11))
      armAt.addScaledVector(armVel, dt)
      armAt.y += Math.sin(t * 1.7 - .8) * .0016
    }

    const wave = progress('wave')
    let lift = 0
    if (wave >= 0 && !busy) lift = -2.4 * ease(clamp(Math.min(wave, 1 - wave) / .2, 0, 1)) + (wave > .2 && wave < .8 ? Math.sin((wave - .2) / .6 * Math.PI * 6) * .26 : 0)
    raise += (lift - raise) * (still ? 1 : 1 - Math.exp(-dt * 16))

    // aim the arm at the target and slide the shoulder out when it is too far
    aim.copy(armAt).sub(SHOULDER)
    const far = aim.length()
    aim.normalize()
    rig.waveArm.position.copy(SHOULDER).addScaledVector(aim, Math.max(-.12, far - REACH))
    rig.waveArm.quaternion.setFromUnitVectors(hand.copy(REST).normalize(), aim).premultiply(spun.setFromAxisAngle(zAxis, raise))

    // resting on his tummy the paw shows its furry back; in action it turns the pads out
    rig.wavePaw.rotation.z = .45 + Math.sin(t * 2.3) * .07 - clamp(armVel.x * .12, -.3, .3)
    const resting = 1 - clamp(Math.max(armAt.distanceTo(RESTING) / .4, Math.abs(raise)), 0, 1)
    rig.wavePaw.rotation.y = -.1 + resting * Math.PI * .92

    // siku menekuk mengikuti kecepatan tangan dan lambaian
    const waving = wave > .2 && wave < .8 ? Math.sin((wave - .2) / .6 * Math.PI * 6 - .9) * .5 : 0
    const free = still || busy || mood === 'munch' ? 0 : 1
    rig.elbow.rotation.x = elbowX(free * (clamp(armVel.y * .22, -.5, .5) + Math.sin(t * 1.7 - 1) * .07), dt)
    rig.elbow.rotation.z = elbowZ(free * (waving + clamp(-armVel.x * .2, -.45, .45)), dt)

    // glasses travel with the paw, then stay on the face
    rig.shades.visible = wear > .23
    if (rig.shades.visible) {
      rig.root.updateMatrixWorld()
      rig.skull.worldToLocal(rig.wavePaw.getWorldPosition(hand))
      const held = 1 - span(wear, .66, .82)
      rig.shades.position.copy(hand.sub(rig.shadesGrip)).multiplyScalar(held)
      rig.shades.rotation.z = held * -.16
      const click = wear > .82 && wear < 1 ? Math.sin((wear - .82) / .18 * Math.PI) : 0
      rig.shades.position.y -= click * .07
      rig.head.rotation.x += click * .09
    }

    // the snack: bitten shorter while he chews, with crumbs falling
    rig.snack.visible = mood === 'munch' && since > .2
    if (rig.snack.visible) {
      rig.root.updateMatrixWorld()
      rig.root.worldToLocal(rig.wavePaw.getWorldPosition(rig.snack.position))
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
      rig.head.rotation.x += bite * .035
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
    if (eyesPending && since > .11) swapEyes()
    if (mouthT < 1) {
      mouthT = still ? 1 : Math.min(1, mouthT + dt * 6)
      mouthNow = rig.mouthFrom(mouthFrom, mouthTo, ease(mouthT))
      rig.setMouth(mouthNow)
    }

    const breath = Math.sin(t * 1.7)
    rig.body.scale.set(1 + breath * .006, 1 + breath * .012, 1 + breath * .008)
    rig.head.position.y = 1.76 + breath * .024
    rig.head.rotation.set(look.y * .16 + (mood === 'sleep' ? .16 : 0), look.x * .34, -look.x * .05 + Math.sin(t * .8) * .016 + (mood === 'think' ? .1 : 0))
    if (mood === 'dizzy') rig.head.rotation.z = Math.sin(t * 6) * .12
    if (mood === 'music') rig.head.rotation.z = Math.sin(t * 5) * .1
    rig.head.rotation.x += stage.headX
    rig.head.rotation.y += stage.headY
    rig.head.rotation.z += stage.headZ
    rig.tail.rotation.y = Math.sin(t * 2.6) * .3
    rig.scarfTail.rotation.z = Math.sin(t * 2) * .09
    rig.bell.rotation.z = Math.sin(t * 2.2) * .08
    rig.bamboo.rotation.z = -.035 + Math.sin(t * .9) * .008
    const rustle = mood === 'hug' || mood === 'music' || mood === 'munch' ? 2 : 1
    rig.leaves.forEach((l, i) => { l.rotation.x = Math.sin(t * 2 * rustle + i * 1.7) * .16 * rustle })
    // hugging pulls the stalk against his cheek; music makes him rock it
    const tilt = stage.lean ?? (mood === 'hug' ? .4 + Math.sin(t * 2.2) * .035 : mood === 'music' ? Math.sin(t * 5) * .09 : mood === 'munch' ? .08 : Math.sin(t * .7) * .018)
    lean += (tilt - lean) * (still ? 1 : 1 - Math.exp(-dt * 6))
    rig.stick.rotation.z = lean
    rig.stick.position.y = 1.54 + Math.sin(t * 1.7 - .5) * .022
    const happy = mood === 'happy' || mood === 'laugh' || mood === 'music' || mood === 'love'
    rig.feet.forEach((foot, i) => {
      const s = i ? 1 : -1, wiggle = Math.sin(t * (happy ? 8 : 1.6) + i * 2.1)
      foot.rotation.set(-.08 + wiggle * (happy ? .16 : .05), s * .2, s * -.14 + wiggle * (happy ? .09 : .025))
    })
    rig.body.rotation.z = Math.sin(t * .85) * .014
    if (mood === 'hug') { rig.head.rotation.z = -.15 + Math.sin(t * 2.2) * .03; rig.head.rotation.y += .12 }

    // a small bounce every time the face changes
    const pop = still || calm || since > .45 ? 0 : Math.sin(since / .45 * Math.PI * 2) * (1 - since / .45)
    rig.head.scale.set(1 + pop * .05, 1 - pop * .065, 1 + pop * .05)
    const grown = still || calm ? 1 : popOut(clamp((since - .08) / .34, .001, 1))
    for (const o of [rig.brows, rig.droop, rig.tongue]) o.scale.setScalar(o === rig.tongue ? 1 : .6 + .4 * grown)
    rig.brows.position.y = (1 - grown) * .2
    rig.droop.position.y = (1 - grown) * -.12

    // eyes: gaze, blinking and lids
    if (clock > blinkAt + .16) blinkAt = clock + 2 + Math.random() * 3.5
    const blinking = !calm && !still && clock > blinkAt && (mood === 'idle' || mood === 'think')
    const [l, r] = moods[mood]
    rig.eyes.forEach((eye, i) => {
      const kind: Eye = i ? r : l
      const want = eyesPending || blinking || kind === 'arc' || kind === 'closed' || kind === 'squeeze' ? 1.57
        : kind === 'half' ? .12 : mood === 'angry' ? -.45 : mood === 'sad' || mood === 'tears' ? -.6 : -.92
      eye.lid.rotation.x = still ? want : eye.lid.rotation.x + (want - eye.lid.rotation.x) * (1 - Math.exp(-dt * 32))
      eye.glints.visible = eye.lid.rotation.x < .5 && mood !== 'dizzy' && mood !== 'love'
      const up = mood === 'think' ? -.34 : 0
      eye.ball.rotation.set(clamp(look.y * .11 + up, -.22, .14), look.x * .15 + (mood === 'think' ? .09 : 0) + (i ? -1 : 1) * stage.cross * .24, 0)
      const size = mood === 'wow' ? 1.08 : mood === 'sad' || mood === 'tears' ? 1.03 : 1
      eye.ball.scale.setScalar(size)
      eye.glints.position.set(Math.sin(eye.ball.rotation.y) * .17, -Math.sin(eye.ball.rotation.x) * .17, mood === 'sad' || mood === 'tears' ? .006 : 0)
    })
    const rosy = mood === 'love' || mood === 'shy' || mood === 'happy' || mood === 'laugh' ? 1.22 : 1
    for (const b of rig.blush) b.scale.setScalar(b.scale.x + (rosy - b.scale.x) * (still ? 1 : 1 - Math.exp(-dt * 8)))
    rig.hearts.children.forEach(h => h.scale.setScalar((1.1 + Math.max(0, Math.sin(clock * 9)) * .16) * grown))

    for (const list of Object.values(rig.glyphs)) list.forEach((s, i) => {
      if (!s.visible) return
      const home = s.userData.home as Vector3, turn = s.userData.spin as number | undefined
      if (turn) { s.material.rotation -= dt * 7 * turn; return }
      s.position.set(home.x + Math.sin(t * 2.4 + i) * .05, home.y + Math.sin(t * 3 - i * 1.3) * .09, home.z)
      if (s.userData.size) s.scale.setScalar((s.userData.size as number) * grown * (1 + Math.sin(t * (mood === 'angry' ? 12 : 3) - i) * .09))
    })

    // gestures
    act(dt, t)
    rig.ears.forEach((ear, i) => {
      const p = progress(i ? 'flickR' : 'flickL')
      ear.rotation.z = p < 0 ? 0 : Math.sin(p * Math.PI * 4) * .34 * (1 - p) * (i ? 1 : -1)
    })
    const boop = progress('boop')
    rig.nose.scale.set(1 + (boop < 0 ? 0 : Math.sin(boop * Math.PI * 3) * .4 * (1 - boop)), 1 - (boop < 0 ? 0 : Math.sin(boop * Math.PI * 3) * .28 * (1 - boop)), 1)
    const ring = progress('ring')
    if (ring >= 0) rig.bell.rotation.z = Math.sin(ring * Math.PI * 9) * .5 * (1 - ring)
    const jump = progress('jump'), sob = progress('sob')
    let y = 0, squash = 0
    if (jump >= 0) {
      if (jump < .18) squash = Math.sin(jump / .18 * Math.PI / 2) * .08
      else if (jump < .72) { const k = (jump - .18) / .54; y = Math.sin(k * Math.PI) * .34; squash = -Math.sin(k * Math.PI) * .045 }
      else squash = Math.sin((jump - .72) / .28 * Math.PI) * .07
    }
    if (sob >= 0) squash += Math.sin(sob * Math.PI * 4) * .025
    squash += stage.squash
    rig.root.position.y = y + stage.lift
    rig.root.scale.set(1 + squash * .7, 1 - squash, 1 + squash * .7)
    rig.root.rotation.z = stage.tilt

    if (!dragging) {
      // spring back to face the front after a drag
      spinSpeed += (-spin * 30 - spinSpeed * 7) * dt
      spin += spinSpeed * dt
    }
    rig.root.rotation.y = spin + look.x * .05

    if (!still && !calm) {
      // pindah tumpuan: badan bergeser, kepala dan telinga menyusul belakangan
      const sway = Math.sin(t * 1.15), bob = Math.sin(t * 2.3)
      rig.root.position.x = sway * .045
      rig.root.rotation.z += sway * .022
      rig.body.rotation.z = -sway * .03
      rig.body.rotation.y = Math.sin(t * .9 - .6) * .045
      const lagZ = headLag(-sway * .07 - spin * .12, dt), nod = headNod(y * .45 - squash * 1.4 + bob * .018, dt)
      rig.head.rotation.z += lagZ
      rig.head.rotation.x += nod
      rig.head.position.x = lagZ * -.22
      const flop = earLag(lagZ * 1.8 + nod * 1.2, dt)
      rig.ears.forEach((ear, i) => { ear.rotation.x = flop * .9; ear.rotation.z += (i ? 1 : -1) * (flop * .5 + Math.sin(t * 1.9 + i * 2) * .035) })
      rig.tail.rotation.y = tailLag(Math.sin(t * 2.6) * .45 - sway * .3, dt)
      rig.feet.forEach((foot, i) => { foot.position.y = .52 + Math.max(0, (i ? -sway : sway) - .35) * .13 })
    }
    cry(clock, dt)
    renderer.render(scene, camera)
  }

  apply()
  const api: PandaApi = {
    feel,
    cycle: () => {
      const all = Object.keys(moods) as Mood[]
      feel(all[(all.indexOf(mood) + 1) % all.length]!)
      play('jump')
    },
    wave: () => play('wave'),
    jump: () => play('jump'),
    trick,
    watch: (x, y) => { endTrick(); if (mood !== 'idle' && !held) feel('idle'); held = true; gaze(x, y); lastAction = performance.now() },
    release: () => { held = false; lookTarget.set(0, 0) },
    dispose: () => {},
  }
  function gaze(px: number, py: number) {
    const b = renderer.domElement.getBoundingClientRect()
    lookTarget.set(clamp((px - b.x - b.width / 2) / 300), clamp((py - b.y - b.height * .42) / 300))
  }

  if (still) {
    frame(.016)
    api.dispose = () => { renderer.dispose(); renderer.domElement.remove() }
    return api
  }

  // ---- input
  const canvas = renderer.domElement
  const stop = new AbortController()
  const { signal } = stop
  const ray = new Raycaster(), pointer = new Vector2()
  let down: { x: number; y: number; at: number; spin: number } | null = null, taps: number[] = [], mode = 0

  const partAt = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect()
    pointer.set((e.clientX - b.x) / b.width * 2 - 1, -((e.clientY - b.y) / b.height) * 2 + 1)
    ray.setFromCamera(pointer, camera)
    const hit = ray.intersectObject(rig.root, true).find(h => h.object.visible && h.object.type === 'Mesh')
    if (!hit) return null
    for (let o: Object3D | null = hit.object; o; o = o.parent) if (o.userData.part) return o.userData.part as string
    return 'body'
  }
  const tap = (e: PointerEvent) => {
    const hit = partAt(e)
    if (!hit) return
    const now = performance.now()
    taps = taps.filter(x => now - x < 2000).concat(now)
    if (taps.length > 6) return feel('angry')
    if (taps.length > 4) return feel('dizzy')
    if (hit === 'earL' || hit === 'earR') { play(hit === 'earL' ? 'flickL' : 'flickR'); feel('shy', 1500) }
    else if (hit === 'bamboo') { feel(taps.length % 2 ? 'hug' : 'munch') }
    else if (hit === 'nose') { play('boop'); feel('laugh', 1400) }
    else if (hit === 'bell') { play('ring'); feel('music', 2000) }
    else if (hit === 'paw' || hit === 'foot') { play('wave'); feel('happy', 1900) }
    else {
      const all = Object.keys(moods) as Mood[]
      feel(all[++mode % all.length]!)
      play('jump')
    }
  }
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, at: performance.now(), spin }; canvas.setPointerCapture(e.pointerId) }, { signal })
  canvas.addEventListener('pointermove', e => {
    if (!down || Math.abs(e.clientX - down.x) < 8 && !dragging) return
    dragging = true
    spin = clamp(down.spin + (e.clientX - down.x) * .011, -1.25, 1.25)
  }, { signal })
  canvas.addEventListener('pointerup', e => {
    if (down && !dragging && performance.now() - down.at < 600) tap(e)
    down = null; dragging = false; spinSpeed = 0
  }, { signal })
  canvas.addEventListener('pointercancel', () => { down = null; dragging = false }, { signal })

  // di HP tidak ada kursor: kembali menghadap depan setelah jari diangkat
  if (small) for (const type of ['pointerup', 'pointercancel', 'touchend'] as const) addEventListener(type, () => { if (!held) lookTarget.set(0, 0) }, { passive: true, signal })
  const wake = () => {
    lastAction = performance.now()
    if (mood === 'sleep' && !playing) { feel('wow', 900); play('jump') }
  }
  for (const type of ['pointerdown', 'keydown', 'scroll'] as const) addEventListener(type, wake, { passive: true, signal })
  addEventListener('pointermove', e => { if (!held) gaze(e.clientX, e.clientY); wake() }, { passive: true, signal })

  const idle = setInterval(() => {
    if (document.hidden || held || calm || dragging || playing || mood !== 'idle') return
    if (performance.now() - lastAction > 90000) feel('sleep')
    else if (clock > nextTrick) trick()
  }, 500)
  const sobbing = setInterval(() => { if (mood === 'cry') play('sob') }, 800)

  // ---- loop: paused off screen, and lighter on slow devices
  let raf = 0, previous = performance.now(), visible = true, slow = 0, frames = 0
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    if (now - previous < 15) return
    const dt = Math.min((now - previous) / 1000, .05)
    previous = now
    if (!visible) return
    frame(dt)
    slow += dt
    if (++frames === 90) {
      if (slow / frames > 1 / 40 && fur.count > 8) {
        fur.setLayers(fur.count - 3)
        ratio = Math.max(1, ratio - .25)
        renderer.setPixelRatio(ratio)
        resize()
      }
      slow = 0
      frames = 0
    }
  }
  raf = requestAnimationFrame(tick)
  const seen = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting })
  seen.observe(host)
  const sized = new ResizeObserver(resize)
  sized.observe(host)

  const hello = window.setTimeout(() => { play('wave'); feel('happy', 1900) }, 700)

  api.dispose = () => {
    stop.abort()
    cancelAnimationFrame(raf)
    clearInterval(idle)
    clearInterval(sobbing)
    clearTimeout(moodTimer)
    clearTimeout(hello)
    seen.disconnect()
    sized.disconnect()
    scene.traverse(o => { if (o instanceof Mesh) o.geometry.dispose() })
    renderer.dispose()
    canvas.remove()
  }
  return api
}
