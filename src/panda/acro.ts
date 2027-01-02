// Five bamboo stunts, one per tap. Each is a pure function of time, so it always lands back where it began.
export interface Acro {
  /** tilt and turn of the stalk, added to how he is holding it */
  rz: number; ry: number
  /** where his paw carries it, from where it rests */
  dx: number; dy: number; dz: number
  /** how far up the stalk he has hold of it */
  slide: number
  size: number
  /** the stalk leaves his paw and flies this much higher */
  toss: number
  lift: number; kick: number; head: number; turn: number
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => v * v * (3 - 2 * v)
const span = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a)))
/** 0 → 1 → 0, easing in at the start and out at the end */
const hold = (p: number, a = .18, b = .2) => Math.min(span(p, 0, a), 1 - span(p, 1 - b, 1))
const TAU = Math.PI * 2

const rest = (): Acro => ({ rz: 0, ry: 0, dx: 0, dy: 0, dz: 0, slide: 0, size: 1, toss: 0, lift: 0, kick: 0, head: 0, turn: 0 })

export const acrobatics: { length: number; pose: (p: number) => Acro }[] = [
  // windmill: twirled like a staff in front of him
  { length: 2.4, pose: p => { const e = hold(p); return { ...rest(), rz: -TAU * 3 * span(p, .12, .86), dx: -.7 * e, dy: -.2 * e, dz: 1.15 * e, slide: .55 * e, size: 1 - .34 * e, head: -.1 * e } } },
  // toss it up, let it somersault, catch it
  { length: 2.2, pose: p => { const e = hold(p, .16, .16), air = clamp((p - .24) / .52); return { ...rest(), rz: -TAU * 2 * ease(air), dx: -.25 * e, dy: -.18 * Math.sin(span(p, 0, .24) * Math.PI) + .35 * e, dz: .9 * e, slide: .55 * e, size: 1 - .36 * e, toss: 1.15 * Math.sin(air * Math.PI), head: -.28 * Math.sin(air * Math.PI), lift: .18 * Math.sin(clamp((p - .76) / .18) * Math.PI) } } },
  // helicopter: flat over his head
  { length: 2.6, pose: p => { const e = hold(p, .22, .22); return { ...rest(), rz: Math.PI / 2 * e, ry: TAU * 3 * span(p, .14, .86), dx: -.62 * e, dy: 1.4 * e, dz: .25 * e, slide: .6 * e, size: 1 - .46 * e, head: -.14 * e, lift: .25 * hold(p, .4, .3) } } },
  // pole vault: plant it, swing up and around
  { length: 2, pose: p => { const up = Math.sin(span(p, .2, .84) * Math.PI); return { ...rest(), rz: .34 * Math.sin(span(p, 0, .34) * Math.PI) - .22 * up, lift: .55 * up - .12 * Math.sin(span(p, 0, .2) * Math.PI), kick: 1.1 * up, turn: TAU * span(p, .24, .8), head: -.1 * up } } },
  // swordsman: two slashes, a thrust, and a pose
  { length: 2.5, pose: p => { const e = hold(p, .1, .18), a = span(p, .1, .24), b = span(p, .3, .44), c = span(p, .52, .62); return { ...rest(), rz: (.9 * a - 2.1 * b + 2.55 * c) * e, dx: (-.35 - .45 * c) * e, dy: (-.1 + .25 * a - .35 * b + .3 * c) * e, dz: (1.05 + .35 * Math.sin(c * Math.PI)) * e, slide: .4 * e, size: 1 - .3 * e, lift: .22 * Math.sin(span(p, .5, .72) * Math.PI), head: .12 * b * e } } },
]
