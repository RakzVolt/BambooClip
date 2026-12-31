// The things he gets up to when left alone. Each one is a little script: given the
// seconds since it began, it poses him for that frame.
import { Vector3 } from 'three'
import type { Mood } from './moods'

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export interface Stage {
  /** Where the free paw should be, or null to leave it alone. */
  arm: Vector3 | null
  headX: number; headY: number; headZ: number
  lift: number; tilt: number; squash: number
  /** Angle of the bamboo, or null to leave it alone. */
  lean: number | null
  gaze: [number, number] | null
  cross: number
  /** Kick of each leg, and a shift of weight across the hips. */
  kickL: number; kickR: number; sway: number
  face: (mood: Mood) => void
  /** True the first time the script passes this moment. */
  at: (second: number) => boolean
  hop: () => void
  wave: () => void
  flick: () => void
  ring: () => void
  puff: () => void
  kiss: () => void
  butterfly: (position: Vector3 | null) => void
  leaf: (position: Vector3 | null, spin?: number) => void
}

export interface Trick { length: number; play: (s: number, o: Stage) => void }

const sin = Math.sin, PI = Math.PI
const step = (s: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (s - a) / (b - a))); return t * t * (3 - 2 * t) }
const hold = (s: number, a: number, b: number, fade = .3) => step(s, a, a + fade) * (1 - step(s, b - fade, b))
const path = (from: Vector3, to: Vector3, k: number) => from.clone().lerp(to, k)

export const tricks = {
  lookAround: { length: 3.2, play: (s, o) => {
    o.gaze = s < 1 ? [-1, -.1] : s < 2 ? [1, -.1] : s < 2.7 ? [0, -.8] : [0, 0]
  } },
  sneeze: { length: 2.8, play: (s, o) => {
    if (s < 1.5) { o.face(s < .5 ? 'think' : 'yawn'); o.headX = -.3 * step(s, .2, 1.45) + sin(s * 30) * .015 }
    else if (s < 2.3) { o.face('laugh'); o.headX = .42 * (1 - step(s, 1.7, 2.3)); o.squash = .09 * (1 - step(s, 1.5, 2.1)) }
    else o.face('shy')
    if (o.at(1.5)) { o.puff(); o.flick() }
  } },
  stretch: { length: 3.4, play: (s, o) => {
    o.face(s < 2.6 ? 'yawn' : 'happy')
    const up = hold(s, 0, 2.9, .7)
    o.arm = v(-1.95, 2.75, .55)
    if (s > 2.7) o.arm = null
    o.squash = -.075 * up
    o.kickL = o.kickR = .35 * up
    o.headX = -.22 * up
    o.headZ = sin(s * 2.4) * .08 * up
  } },
  scratch: { length: 3.2, play: (s, o) => {
    o.face('think')
    if (s < 2.7) o.arm = v(-1.12 + sin(s * 19) * .09 * step(s, .5, .8), 3.02, .82)
    o.headZ = .14 * hold(s, .2, 2.9) + sin(s * 19) * .012
    o.gaze = [.5, -.7]
  } },
  butterfly: { length: 6.6, play: (s, o) => {
    const nose = v(.02, 2.42, 1.42)
    let at: Vector3
    if (s < 2.6) {
      const a = s * 2.7
      at = path(v(2.4, 3.9, .8), v(Math.sin(a) * 1.5, 2.9 + Math.cos(a * 1.4) * .5, 1.5), step(s, 0, .8))
      at.lerp(nose, step(s, 2, 2.6))
    } else if (s < 4.4) at = nose
    else at = path(nose, v(-2.6, 4.3, 1), step(s, 4.4, 6)).add(v(sin(s * 9) * .16, sin(s * 13) * .1, 0))
    o.butterfly(s < 6.2 ? at : null)
    if (s < 2.6) { o.face('wow'); o.gaze = [at.x / 1.6, (2.5 - at.y) / 1.4] }
    else if (s < 4.4) { o.face('idle'); o.cross = step(s, 2.6, 3); o.gaze = [0, .25] }
    else o.face('happy')
    if (o.at(3.3)) o.flick()
  } },
  leafFall: { length: 5, play: (s, o) => {
    const top = v(.18, 3.66, .72)
    if (s < 1.6) { o.leaf(path(v(-.5, 4.7, .7), top, step(s, 0, 1.6)).add(v(sin(s * 6) * .25 * (1 - s / 1.6), 0, 0)), sin(s * 5)); o.gaze = [0, -.9] }
    else if (s < 3.2) { o.face(s < 2.4 ? 'idle' : 'sus'); o.leaf(top, .3); o.gaze = [0, -1]; o.headX = -.05 }
    else if (s < 3.9) { o.face('squint'); o.headZ = sin((s - 3.2) * 28) * .2; o.leaf(top, .3 + sin(s * 30) * .5) }
    else if (s < 4.7) { o.face('happy'); o.leaf(path(top, v(1.5, .5, 1.6), step(s, 3.9, 4.7)).add(v(sin(s * 9) * .2, 0, 0)), s * 7) }
    else o.leaf(null)
  } },
  dance: { length: 4.4, play: (s, o) => {
    o.face('music')
    const k = hold(s, 0, 4.4, .5), beat = s * PI * 2.2
    o.tilt = sin(beat) * .11 * k
    o.lift = Math.abs(sin(beat)) * .13 * k
    o.headZ = -sin(beat) * .2 * k
    o.arm = v(-1.55, 1.75 + sin(beat) * .75, 1)
    o.lean = sin(beat) * .13 * k
    o.sway = sin(beat) * .16 * k
    o.kickL = Math.max(0, sin(beat)) * .5 * k
    o.kickR = Math.max(0, -sin(beat)) * .5 * k
  } },
  peekaboo: { length: 3.8, play: (s, o) => {
    if (s < 1.7) { o.face('idle'); o.arm = v(-.45, 2.45, 1.55); o.headX = .12 * step(s, 0, .5) }
    else if (s < 2.9) { o.face('laugh'); o.arm = v(-1.55, 2.3, 1.25); o.headZ = sin((s - 1.7) * 9) * .1 }
    else o.face('happy')
    if (o.at(1.7)) o.hop()
  } },
  doze: { length: 6.2, play: (s, o) => {
    if (s < 1.4) { o.face('yawn'); o.arm = v(-.14, 1.98, 1.46) }
    else if (s < 4.6) {
      o.face('sleep')
      // the head sinks, catches itself, then sinks further
      o.headX = s < 3 ? .24 * step(s, 1.4, 2.7) * (1 - step(s, 2.75, 3)) : .34 * step(s, 3, 4.5)
      o.headZ = .08 * step(s, 2, 4.4)
      o.lean = .1
    } else if (s < 5.4) o.face('wow')
    else o.face('shy')
    if (o.at(4.6)) { o.hop(); o.flick() }
  } },
  tummy: { length: 3.6, play: (s, o) => {
    o.face(s < 2.2 ? 'sad' : 'wow')
    if (s < 2.6) o.arm = v(-.28 + sin(s * 8) * .22, 1.05, 1.36)
    o.headX = .2 * hold(s, .1, 2.2)
    if (s > 2.7) o.face('munch')
  } },
  kiss: { length: 3.4, play: (s, o) => {
    if (s < 1) { o.face('wink'); o.arm = v(-.14, 2, 1.48) }
    else if (s < 2.4) { o.face('wink'); o.arm = v(-1.5, 2.15, 1.55); o.headZ = -.12 }
    else o.face('shy')
    if (o.at(1.05)) o.kiss()
  } },
  rock: { length: 4.2, play: (s, o) => {
    o.face('happy')
    const k = hold(s, 0, 4.2, .8)
    o.tilt = sin(s * 3.1) * .19 * k
    o.headZ = sin(s * 3.1) * .08 * k
    o.lean = -sin(s * 3.1) * .08 * k
    o.sway = sin(s * 3.1) * .12 * k
    o.kickL = o.kickR = Math.max(0, sin(s * 6.2)) * .22 * k
  } },
  thump: { length: 2.8, play: (s, o) => {
    o.face(s < 1.9 ? 'laugh' : 'happy')
    const beat = s < 1.8 ? Math.abs(sin(s * PI * 1.7)) : 0
    o.lean = -.16 * beat
    o.kickR = .4 * beat
    o.squash = .035 * (1 - beat) * (s < 1.8 ? 1 : 0)
    o.headZ = sin(s * PI * 1.7) * .09
    if (o.at(.6) || o.at(1.2)) o.ring()
  } },
  hiccup: { length: 3.2, play: (s, o) => {
    const jolt = (t: number) => (s > t && s < t + .25 ? sin((s - t) / .25 * PI) : 0)
    const k = jolt(.3) + jolt(1.1) + jolt(1.9)
    o.face(k > .1 ? 'wow' : s > 2.3 ? 'shy' : 'idle')
    o.lift = k * .14
    o.headX = -k * .14
    if (s > 2.2) o.arm = v(-.14, 1.98, 1.46)
  } },
  hug: { length: 4, play: (_, o) => o.face('hug') },
  munch: { length: 4, play: (_, o) => o.face('munch') },
  shades: { length: 4.4, play: (_, o) => o.face('cool') },
  music: { length: 3, play: (_, o) => o.face('music') },
  love: { length: 2.6, play: (_, o) => o.face('love') },
  wink: { length: 1.4, play: (_, o) => o.face('wink') },
  greet: { length: 2.4, play: (_, o) => { o.face('happy'); if (o.at(.05)) o.wave() } },
  bounce: { length: 1.8, play: (s, o) => { o.face('laugh'); o.kickL = o.kickR = Math.abs(sin(s * PI * 2.2)) * .45; if (o.at(.05) || o.at(.9)) o.hop() } },
} satisfies Record<string, Trick>

export type TrickName = keyof typeof tricks
