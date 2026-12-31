// Twenty pairs of eyewear, fitted to where the eyes really are.
import { effect } from './effects'
import { blossom, clear, curved, disc, flat, Group, glow, gloss, group, hang, heart, live, metal, orb, outline, paint, ring, slab, star, tube, v3, type Vector3 } from './kit'
import type { MeshPhongMaterial, Shape } from 'three'

interface Pair {
  lens: Shape; frame: MeshPhongMaterial; glass?: MeshPhongMaterial | ((side: number) => MeshPhongMaterial); thick?: number
  dress?: (lens: Group, side: number) => void
}

/** Two lenses, the bridge and the arms round to the ears. */
function pair(all: Group, eyes: Vector3[], { lens, frame, glass, thick = .034, dress }: Pair) {
  const edge = lens.getSpacedPoints(48).slice(0, -1)
  const at = eyes.map((eye, i) => {
    const side = i ? 1 : -1, g = group(all, eye.x + side * .03, eye.y, eye.z + .31)
    g.rotation.y = side * .24
    if (glass) flat(g, lens, typeof glass === 'function' ? glass(side) : glass)
    tube(g, edge.map(p => v3(p.x, p.y, .01)), thick, frame, true)
    tube(g, [v3(-.17, .03, .03), v3(-.12, .11, .03), v3(-.04, .14, .03)], .013, paint('#ffffff', 10, .8))
    dress?.(g, side)
    const p = g.position
    tube(all, [v3(p.x + side * .28, p.y + .03, p.z - .06), v3(side * .99, p.y + .1, p.z - .42), v3(side * 1.1, p.y + .14, .12)], .026, frame)
    return p
  })
  const [a, b] = at as [Vector3, Vector3]
  tube(all, [v3(a.x + .26, a.y + .07, a.z + .03), v3(0, a.y + .15, a.z + .11), v3(b.x - .26, b.y + .07, b.z + .03)], .028, frame)
  return at
}
const circle = (r = .27) => disc(r)
const soft = (w: number, h: number) => curved([[-w, h * .7], [0, h], [w, h * .7], [w, -h * .6], [0, -h], [-w, -h * .6]])
const green = () => clear('#bfe8d0', .18)

export const glasses: Record<string, (all: Group, eyes: Vector3[]) => void> = {
  round(all, eyes) { pair(all, eyes, { lens: circle(), frame: metal('#d9a441'), glass: green(), thick: .022 }) },
  heart(all, eyes) {
    pair(all, eyes, { lens: heart(.25), frame: gloss('#e5405f', .2), glass: clear('#ff8fab', .42), thick: .046 })
    effect(all, { kind: 'heart', colors: ['#ff5c7a', '#ffa3b8'], count: 7, size: .2, from: [0, .35, .9], spread: [.9, .2, .1], drift: [0, .3, 0] })
  },
  star(all, eyes) { pair(all, eyes, { lens: star(.36, .19), frame: gloss('#ffbd2e', .22), glass: clear('#4cc2a0', .38), thick: .038 }) },
  sun(all, eyes) { pair(all, eyes, { lens: outline([[-.3, .17], [-.12, .2], [.12, .2], [.3, .17], [.26, -.12], [.16, -.21], [-.16, -.21], [-.26, -.12]]), frame: gloss('#141f1c'), glass: clear('#0f2a24', .88), thick: .044 }) },
  aviator(all, eyes) {
    const gold = metal('#e3b45a')
    const at = pair(all, eyes, { lens: curved([[-.28, .15], [0, .2], [.3, .15], [.28, -.1], [.08, -.27], [-.2, -.18]]), frame: gold, glass: clear('#6b4a1f', .7), thick: .018 })
    tube(all, [v3(at[0]!.x + .1, at[0]!.y + .2, at[0]!.z + .04), v3(at[1]!.x - .1, at[1]!.y + .2, at[1]!.z + .04)], .018, gold)
  },
  cateye(all, eyes) {
    pair(all, eyes, { lens: outline([[-.27, .08], [-.18, .18], [.14, .17], [.4, .28], [.3, -.05], [.16, -.18], [-.16, -.18]]), frame: gloss('#9b1c3c', .15), glass: clear('#ffd9e0', .25), thick: .045,
      dress: (g, s) => { g.scale.x = s; for (const [x, y] of [[.3, .2], [.36, .26], [.24, .18]] as const) orb(g, gloss('#ffffff', .7), x, y, .05, .02) } })
  },
  nerd(all, eyes) {
    pair(all, eyes, { lens: soft(.29, .21), frame: gloss('#1c2b27'), glass: green(), thick: .056 })
    const tape = group(all, 0, eyes[0]!.y + .15, eyes[0]!.z + .43)
    orb(tape, paint('#f5ecd4', 8, .25), 0, 0, 0, .1, .055, .04).rotation.z = .12
  },
  monocle(all, eyes) {
    const gold = metal('#ffc53d'), e = eyes[1]!, g = group(all, e.x + .03, e.y, e.z + .31)
    g.rotation.y = .24
    flat(g, circle(.3), green())
    ring(g, gold, 0, 0, .01, .3, .034)
    const chain = hang(group(g, .27, -.12, 0), { len: .6, stiff: 14, damp: 2, max: 1.4 })
    for (let i = 1; i < 14; i++) ring(chain, gold, Math.sin(i * .2) * .08, -i * .065, 0, .033, .01).rotation.y = i % 2 * 1.4
    orb(chain, gold, .03, -.95, 0, .055)
  },
  retro3d(all, eyes) {
    const card = paint('#fbfaf5', 10, .2)
    pair(all, eyes, { lens: outline([[-.29, .18], [.29, .18], [.29, -.16], [-.29, -.16]]), frame: card, glass: s => clear(s < 0 ? '#ff3b4d' : '#25c6ff', .62, .3), thick: .06 })
  },
  pixel(all, eyes) {
    const black = gloss('#0d1412'), white = paint('#ffffff', 10, .8), z = eyes[0]!.z + .36
    const rows = ['1111111111111111111111', '0111111111011111111110', '0121211111001212111110', '0012121111000121211100', '0001111110000011111000']
    rows.forEach((row, r) => [...row].forEach((c, i) => {
      if (c === '0') return
      const x = (i - 10.5) * .085
      slab(all, outline([[-.043, -.043], [.043, -.043], [.043, .043], [-.043, .043]]), .05, c === '2' ? white : black, x, eyes[0]!.y + (1.6 - r) * .085, z - x * x * .22, .002)
    }))
    for (const s of [-1, 1]) tube(all, [v3(s * .9, eyes[0]!.y + .14, z - .2), v3(s * 1.2, eyes[0]!.y + .12, .1)], .03, black)
  },
  snowflake(all, eyes) {
    const ice = gloss('#8fd8ff', .45)
    pair(all, eyes, { lens: circle(.25), frame: ice, glass: clear('#e4f7ff', .25, .4), thick: .028,
      dress: g => { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, p = (r: number, d = 0) => v3(Math.cos(a + d) * r, Math.sin(a + d) * r, 0); tube(g, [p(.25), p(.41)], .022, ice); for (const d of [-.3, .3]) tube(g, [p(.33), p(.39, d * .6)], .015, ice) } } })
    effect(all, { kind: 'flake', colors: ['#ffffff', '#9fdcff'], count: 14, size: .14, life: 3, from: [0, 1, .9], spread: [1.3, .2, .3], drift: [0, -.5, 0], wobble: .2 })
  },
  daisy(all, eyes) {
    const petal = paint('#fffdf8', 30, .25), core = paint('#ffc53d', 40, .25)
    pair(all, eyes, { lens: circle(.24), frame: gloss('#ffc53d', .2), glass: clear('#ffe9a8', .22), thick: .04,
      dress: g => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; orb(g, petal, Math.cos(a) * .34, Math.sin(a) * .34, -.01, .11, .065, .03).rotation.z = a } blossom(group(g, .24, -.24, .05), paint('#ff9fb6', 30, .2), core, .045) } })
  },
  cyber(all, eyes) {
    const e = eyes[1]!, z = e.z + .4, y = e.y, dark = gloss('#17231f')
    const curve = (dy: number, out = 0) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * 2.3; return v3(Math.sin(a) * (1 + out), y + dy, z - .72 + Math.cos(a) * (.72 + out)) })
    const pane = clear('#35f0d0', .45, .9)
    for (let k = -3; k <= 3; k++) tube(all, curve(k * .045), .03, pane)
    for (const d of [.18, -.18]) tube(all, curve(d, .02), .03, dark)
    for (const s of [-1, 1]) { orb(all, dark, s * 1.0, y, z - .46, .1, .2, .14); orb(all, glow('#35f0d0'), s * 1.1, y, z - .44, .03, .07, .05) }
    const scan = live(group(all), t => { const a = Math.sin(t * 2.4) * 1.05; scan.position.set(Math.sin(a) * 1.04, y, z - .72 + Math.cos(a) * .76); scan.rotation.y = a })
    orb(scan, glow('#eafffa'), 0, 0, 0, .028, .17, .02)
  },
  ski(all, eyes) {
    const e = eyes[1]!, frame = gloss('#e8456b'), g = group(all, 0, e.y + .02, e.z + .36)
    const lens = curved([[-.82, .08], [-.6, .28], [0, .24], [.6, .28], [.82, .08], [.68, -.2], [.22, -.24], [0, -.08], [-.22, -.24], [-.68, -.2]])
    const bend = (x: number) => -x * x * .3
    const rim = lens.getSpacedPoints(64).slice(0, -1).map(p => v3(p.x, p.y, bend(p.x)))
    tube(g, rim, .06, frame, true)
    for (let k = 0; k < 7; k++) { const y = .17 - k * .05; tube(g, [-.66, -.33, 0, .33, .66].map(x => v3(x, y, bend(x) - .01)), .032, clear('#ffb347', .4, .5)) }
    tube(g, [v3(-.4, .12, 0), v3(-.2, .17, .03), v3(-.05, .17, .04)], .018, paint('#ffffff', 10, .8))
    for (const s of [-1, 1]) tube(all, [v3(s * .8, e.y + .05, e.z + .16), v3(s * 1.2, e.y + .1, e.z - .4), v3(s * 1.28, e.y + .14, -.2)], .075, paint('#235347'))
  },
  swim(all, eyes) {
    pair(all, eyes, { lens: soft(.2, .15), frame: gloss('#1fa2e0'), glass: clear('#8fe3ff', .55, .3), thick: .07 })
    effect(all, { kind: 'bubble', colors: ['#59c8ff', '#ffffff'], count: 12, size: .17, life: 2.6, from: [0, .1, .9], spread: [1.1, .2, .2], drift: [0, .55, 0], wobble: .15 })
  },
  eyepatch(all, eyes) {
    const black = gloss('#151d1b'), e = eyes[0]!, g = group(all, e.x - .02, e.y, e.z + .29)
    g.rotation.y = -.24
    slab(g, curved([[-.3, .18], [0, .24], [.3, .18], [.25, -.14], [0, -.28], [-.25, -.14]]), .06, black, 0, 0, 0, .03)
    for (const s of [-1, 1]) tube(g, [v3(-.14, s * .1 - .02, .09), v3(.14, -s * .1 - .02, .09)], .022, metal('#e8e8ee'))
    tube(all, [v3(e.x - .24, e.y + .15, e.z + .2), v3(-1.02, e.y + .34, e.z - .35), v3(-1.2, e.y + .4, -.1)], .03, black)
    tube(all, [v3(e.x + .24, e.y + .15, e.z + .24), v3(.1, e.y + .46, e.z + .3), v3(.75, e.y + .64, e.z - .1), v3(1.15, e.y + .5, -.1)], .03, black)
  },
  shutter(all, eyes) {
    const orange = gloss('#ff7a29', .25)
    pair(all, eyes, { lens: soft(.29, .2), frame: orange, thick: .045, dress: g => { for (const y of [-.11, -.035, .04, .115]) tube(g, [v3(-.27, y, .02), v3(.27, y, .02)], .022, orange) } })
  },
  flutter(all, eyes) {
    const frame = gloss('#2bb3a3', .25)
    pair(all, eyes, { lens: curved([[-.24, 0], [-.2, .16], [.08, .2], [.38, .34], [.3, .03], [.36, -.22], [.12, -.2], [-.14, -.16]]), frame, glass: clear('#ffd166', .4, .4), thick: .032,
      dress: (g, s) => { g.scale.x = s; orb(g, gloss('#ff6f91', .5), .27, .2, .03, .045); orb(g, gloss('#ffffff', .6), .27, -.11, .03, .028) } })
    effect(all, { kind: 'spark', colors: ['#7ff0dd', '#fff2a8'], count: 10, size: .15, from: [0, .1, 1], spread: [1.2, .45, .1] })
  },
  rainbow(all, eyes) {
    const frame = paint('#ffffff', 90, .3)
    pair(all, eyes, { lens: circle(.29), frame, glass: clear('#ff8fab', .35, .5), thick: .048 })
    live(all, t => { frame.color.setHSL((t * .15) % 1, .75, .6); frame.emissive.copy(frame.color).multiplyScalar(.3) })
  },
  hypno(all, eyes) {
    const black = gloss('#1d2b27'), white = paint('#fffdf5', 20, .4)
    pair(all, eyes, { lens: circle(.29), frame: black, thick: .046, dress: (g, s) => {
      flat(g, circle(.28), white)
      const spin = live(group(g, 0, 0, .025), t => { spin.rotation.z = -s * t * 3 })
      tube(spin, Array.from({ length: 56 }, (_, i) => { const a = i / 56 * Math.PI * 7, r = .02 + i / 56 * .23; return v3(Math.cos(a) * r, Math.sin(a) * r, 0) }), .022, black)
    } })
  },
}
