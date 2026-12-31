// Twenty kinds of footwear. Each is drawn in a foot bone's space: paw centred near (0,-.04,.1), floor at y -.29.
import { effect } from './effects'
import { surface } from './form'
import { blossom, cone, cyl, Group, glow, gloss, group, hang, live, metal, orb, outline, paint, ring, slab, star, tube, v3, cloth, fluff, knit, leather, Mesh, put, stitch, straw, wood } from './kit'
import { type MeshPhongMaterial, SphereGeometry } from 'three'

/** A loop round the shoe at height y. */
const loop = (g: Group, y: number, rx: number, rz: number, r: number, m: MeshPhongMaterial) =>
  tube(g, Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2; return v3(Math.sin(a) * rx, y, .07 + Math.cos(a) * rz) }), r, m, true)
const soleSlab = (g: Group, m: MeshPhongMaterial, y = -.24, h = .1, k = 1) => {
  cyl(g, m, 0, y, .07, .42 * k, .42 * k, h).scale.set(1, 1, 1.3)
  // tread blocks round the edge
  const tread = paint('#3b4642', 10, .1)
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, t = orb(g, tread, Math.sin(a) * .39 * k, y - h / 2 - .004, .07 + Math.cos(a) * .51 * k, .035, .022, .05); t.rotation.y = a }
}
/** The shoe's last: flat underneath, a full heel, a rounded toe that sits a little lower. */
let shoeLast: SphereGeometry | undefined
function last() {
  if (shoeLast) return shoeLast
  shoeLast = new SphereGeometry(1, 48, 32)
  const pos = shoeLast.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    if (y < 0) y *= .62
    // the toe box flattens and narrows, the ankle stands up
    if (z > 0) { y *= 1 - .3 * z ** 1.5; x *= 1 - .08 * z * z } else y *= 1 + .08 * -z
    x *= 1 + .06 * Math.max(0, z) * (1 - z)
    pos.setXYZ(i, x, y, z)
  }
  shoeLast.computeVertexNormals()
  return shoeLast
}
const vamp = (g: Group, m: MeshPhongMaterial) => put(g, new Mesh(last(), m), 0, .02, .07).scale.set(.47, .38, .62)
type Edge = (a: number) => number
const level: Edge = () => 0
const shaft = (g: Group, m: MeshPhongMaterial, h: number, top = .5, bottom = .46, edge: Edge = level) => {
  g.userData.shaft = h
  const at = (u: number, v: number) => {
    const a = u * Math.PI * 2, r = bottom + (top - bottom) * v * v - .02 * Math.sin(v * Math.PI) + .006 * Math.sin(v * 24) * Math.exp(-((v - .28) ** 2) * 60)
    return v3(Math.sin(a) * r, -.02 + v * (h + edge(a)), -.07 + Math.cos(a) * r)
  }
  // a double-sided skin, whatever the material
  m.side = 2
  const skin = surface(g, m, 56, 14, at, true)
  tube(g, Array.from({ length: 48 }, (_, i) => at(i / 48, 1)), .026, m, true)
  return skin
}
const cuff = (g: Group, m: MeshPhongMaterial, y: number, r = .5, t = .065) => ring(g, m, 0, y, -.07, r, t, true)
const laces = (g: Group, m: MeshPhongMaterial) => {
  for (const [y, z] of [[.42, .2], [.38, .34], [.3, .47]] as const) for (const s of [-1, 1]) tube(g, [v3(-.16 * s, y - .01, z - .05), v3(0, y + .035, z), v3(.16 * s, y - .01, z + .05)], .022, m)
  for (const s of [-1, 1]) orb(g, m, s * .1, .47, .16, .095, .04, .05).rotation.z = s * .5
}
function trainer(g: Group, upper: MeshPhongMaterial, accent: MeshPhongMaterial, base: MeshPhongMaterial, lace: MeshPhongMaterial) {
  const thread = paint('#f6efdc', 20, .3)
  vamp(g, upper)
  orb(g, accent, 0, -.03, .45, .37, .22, .26)
  stitch(g, [v3(-.36, .05, .48), v3(-.2, .17, .53), v3(0, .2, .55), v3(.2, .17, .53), v3(.36, .05, .48)], thread, false, .05, .01)
  for (const s of [-1, 1]) {
    stitch(g, [v3(s * .465, .12, -.18), v3(s * .485, .06, .14), v3(s * .42, .08, .38)], thread, false, .05, .01)
    for (const [y, z] of [[.34, .23], [.29, .35], [.22, .46]] as const) ring(g, metal('#d9dfe3'), s * .17, y + .06, z, .03, .01).rotation.x = -1
  }
  // tongue
  orb(g, accent, 0, .36, .16, .17, .09, .24).rotation.x = .45
  for (const s of [-1, 1]) tube(g, [v3(s * .46, .04, -.22), v3(s * .48, -.05, .12), v3(s * .4, .1, .36)], .04, accent)
  loop(g, -.19, .42, .55, .09, base)
  loop(g, -.12, .44, .57, .025, upper)
  soleSlab(g, base)
  loop(g, .27, .31, .31, .06, accent)
  laces(g, lace)
}

export const feet: Record<string, (g: Group, side: number) => void> = {
  sneakers(g) { trainer(g, paint('#f7f3ea', 40, .14), paint('#2f8f6b', 40), paint('#e8b64a', 20), paint('#235347')) },
  boots(g) {
    const rubber = paint('#f2bd2c', 120, .12, { side: 2 }, 'gloss'), dark = paint('#c98f12', 90, .1, {}, 'gloss'), eye = gloss('#163832')
    orb(g, rubber, 0, -.02, .09, .47, .33, .6); shaft(g, rubber, .52); cuff(g, dark, .5); soleSlab(g, dark, -.24, .1, 1.02)
    for (const s of [-1, 1]) { orb(g, rubber, s * .16, .27, .4, .11); orb(g, eye, s * .165, .29, .5, .045) }
    tube(g, [v3(-.14, .05, .66), v3(0, 0, .69), v3(.14, .05, .66)], .018, eye)
  },
  hightops(g, side) {
    const red = cloth('#d9483f', .12), white = leather('#fbf8f0', .2)
    trainer(g, red, white, white, white)
    shaft(g, red, .5, .48, .47); cuff(g, white, .47, .48, .055); cuff(g, white, .34, .48, .022)
    const badge = group(g, side * .43, .22, -.05); badge.rotation.y = side * Math.PI / 2
    orb(badge, white, 0, 0, 0, .14, .14, .03); slab(badge, star(.1, .045), .02, red, 0, 0, .035)
  },
  skates(g) {
    trainer(g, leather('#ff7fa8', .14), leather('#fff4f6', .2), metal('#c3ccd2'), cloth('#fff4f6', .2))
    shaft(g, leather('#ff7fa8', .14), .4, .48, .47); cuff(g, paint('#fff4f6'), .38, .48)
    for (const [x, z] of [[-.3, .46], [.3, .46], [-.3, -.3], [.3, -.3]] as const) {
      const w = live(group(g, x, -.33, z), t => { w.rotation.x = t * 1.5 })
      cyl(w, gloss('#59d0c0', .25), 0, 0, 0, .12, .12, .13).rotation.z = Math.PI / 2
      cyl(w, paint('#ffffff', 40, .3), 0, 0, 0, .045, .045, .15).rotation.z = Math.PI / 2
      orb(w, paint('#ffffff', 40, .3), Math.sign(x) * .07, .07, 0, .022)
    }
    effect(g, { kind: 'spark', colors: ['#ffb3d0', '#fff2a8'], count: 8, size: .14, from: [0, -.25, -.3], spread: [.4, .1, .3], drift: [0, .15, -.5] })
  },
  iceskates(g) {
    const white = leather('#f6fbff', .2), blade = metal('#cfe4f2')
    vamp(g, white); shaft(g, white, .5, .48, .47); cuff(g, paint('#8fd8ff', 30, .2), .49, .48, .08); laces(g, paint('#3aa0d8', 30, .2)); soleSlab(g, paint('#3aa0d8'), -.23, .07)
    for (const z of [-.22, .38]) cyl(g, blade, 0, -.31, z, .05, .07, .13, false, 10)
    tube(g, [v3(0, -.37, -.4), v3(0, -.38, .1), v3(0, -.37, .55), v3(0, -.28, .7)], .032, blade)
    effect(g, { kind: 'flake', colors: ['#ffffff', '#a8dcff'], count: 9, size: .13, from: [0, -.25, 0], spread: [.55, .1, .5], drift: [0, .18, 0] })
  },
  cowboy(g, side) {
    const hide = leather('#9a5a30', .1), dark = leather('#5a3218'), stitch = paint('#e8c56a', 30, .25)
    orb(g, hide, 0, -.04, .08, .44, .3, .58); cone(g, hide, 0, -.1, .62, .2, .36).rotation.x = Math.PI / 2
    const scallop: Edge = a => .1 * Math.sin(a) ** 2 - .05 * Math.cos(a) ** 2
    shaft(g, hide, .62, .53, .45, scallop)
    tube(g, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return v3(Math.sin(a) * .535, .6 + scallop(a), -.07 + Math.cos(a) * .535) }), .045, dark, true); soleSlab(g, dark, -.24, .09, .96)
    for (const s of [-1, 1]) tube(g, [v3(s * .41, .1, .08), v3(s * .47, .3, -.02), v3(s * .43, .5, .06)], .016, stitch)
    const spur = live(group(g, 0, -.1, -.6), t => { spur.rotation.x = t * 2 })
    slab(spur, star(.12, .045, 8), .025, metal('#e8e8ee')).rotation.y = Math.PI / 2
    tube(g, [v3(side * .3, -.08, -.4), v3(0, -.1, -.58)], .022, metal('#c3ccd2'))
  },
  santa(g) {
    const red = cloth('#c8323a', .14), white = fluff('#fdfaf3'), black = gloss('#161d1b')
    vamp(g, red); shaft(g, red, .5); soleSlab(g, black)
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; orb(g, white, Math.sin(a) * .5, .48, -.07 + Math.cos(a) * .5, .11) }
    loop(g, .2, .44, .46, .05, black); slab(g, outline([[-.11, -.09], [.11, -.09], [.11, .09], [-.11, .09]]), .04, metal('#ffc53d'), 0, .2, .55)
    effect(g, { kind: 'flake', colors: ['#ffffff'], count: 7, size: .12, from: [0, .6, .1], spread: [.55, .1, .45], drift: [0, -.3, 0] })
  },
  moon(g) {
    const silver = metal('#cfd8de'), white = cloth('#f4f7fa', .2), blue = glow('#59c8ff')
    orb(g, white, 0, .02, .08, .54, .42, .66); shaft(g, silver, .55, .54, .5); cuff(g, white, .53, .54, .085); cuff(g, blue, .3, .53, .028); soleSlab(g, paint('#46525a', 20), -.25, .12, 1.12)
    for (const x of [-.18, .18]) orb(g, silver, x, .22, .58, .075, .075, .03)
  },
  bunny(g) {
    const soft = fluff('#ffd3df'), white = fluff('#fdfbf7'), black = gloss('#2a1a20')
    orb(g, soft, 0, -.02, .1, .52, .34, .62); loop(g, .2, .34, .34, .09, white)
    for (const s of [-1, 1]) {
      orb(g, black, s * .14, .12, .68, .045, .055, .025)
      const ear = hang(group(g, s * .18, .24, .42), { rest: [s * .35, 1, .35], len: .3, stiff: 42, weight: 1, damp: 2.6 })
      orb(ear, soft, s * .09, .26, .09, .09, .3, .05).rotation.z = -s * .3
      orb(ear, white, s * .09, .26, .125, .045, .22, .025).rotation.z = -s * .3
    }
    orb(g, paint('#ff7fa0', 30, .25), 0, .02, .73, .06, .045, .03)
    orb(g, white, 0, 0, -.52, .16)
  },
  sandals(g) {
    const sole = straw('#d9a05b'), strap = leather('#2f8f6b', .14), flower = paint('#ff9fb6', 30, .25), core = paint('#ffd166', 30, .3)
    soleSlab(g, sole, -.24, .11, 1.06); soleSlab(g, paint('#fff0d4', 10, .2), -.175, .025, 1)
    for (const [z, y] of [[.34, .3], [-.08, .36]] as const) tube(g, [v3(-.43, -.14, z), v3(-.34, y - .1, z), v3(0, y, z), v3(.34, y - .1, z), v3(.43, -.14, z)], .055, strap)
    const f = group(g, 0, .37, .34); f.rotation.x = -.7; blossom(f, flower, core, .1)
  },
  ballet(g) {
    const satin = gloss('#ffc2d1', .2)
    orb(g, satin, 0, -.08, .12, .46, .25, .6); soleSlab(g, paint('#e89ab0'), -.26, .05, .96); loop(g, .08, .38, .46, .04, satin)
    for (const y of [.12, .22]) { tube(g, [v3(-.33, y, -.25), v3(0, y + .07, .3), v3(.33, y + .14, -.2)], .022, satin); tube(g, [v3(.33, y, -.25), v3(0, y + .07, .31), v3(-.33, y + .14, -.2)], .022, satin) }
    for (const s of [-1, 1]) { orb(g, satin, s * .09, .14, .64, .09, .05, .035).rotation.z = s * .4; tube(hang(group(g, 0, .12, .66), { len: .2 }), [v3(), v3(s * .1, -.18, .02)], .016, satin) }
  },
  flippers(g, side) {
    const fin = paint('#1fb0c8', 90, .16, {}, 'gloss'), dark = paint('#14758a', 40)
    orb(g, fin, 0, -.02, .02, .45, .3, .5)
    const blade = group(g, 0, -.2, .35); blade.rotation.x = -Math.PI / 2
    slab(blade, outline([[-.3, 0], [.3, 0], [.58 + side * .02, -.72], [.3, -.62], [0, -.76], [-.3, -.62], [-.58 + side * .02, -.72]]), .06, fin)
    for (const x of [-.3, 0, .3]) tube(blade, [v3(x * .45, -.05, .05), v3(x * 1.35, -.64, .05)], .026, dark)
    loop(g, .08, .4, .44, .05, dark)
    effect(g, { kind: 'bubble', colors: ['#59c8ff', '#ffffff'], count: 8, size: .13, life: 2, from: [0, -.1, .4], spread: [.45, .05, .35], drift: [0, .45, 0] })
  },
  clogs(g) {
    const timber = wood('#e0a860', .1), dark = wood('#a9733a'), red = gloss('#d8434e', .2), leaf = paint('#4cae55', 30, .2)
    orb(g, timber, 0, -.04, .12, .5, .33, .66); orb(g, timber, 0, .02, .66, .2, .13, .2); loop(g, .24, .31, .31, .055, dark)
    for (const z of [-.2, .42]) cyl(g, dark, 0, -.3, z, .3, .34, .1).scale.set(1.2, 1, .55)
    const f = group(g, 0, .27, .5); f.rotation.x = -.9; blossom(f, red, paint('#ffd166', 30, .3), .09)
    for (const s of [-1, 1]) orb(g, leaf, s * .2, .24, .5, .12, .04, .06).rotation.z = s * .4
  },
  football(g) {
    const lime = leather('#b6e62e', .2), black = paint('#161d1b', 30), white = paint('#ffffff', 40, .3)
    trainer(g, lime, black, black, white)
    for (const s of [-1, 1]) for (const k of [0, 1, 2]) tube(g, [v3(s * .465, .1 - k * .02, -.1 + k * .15), v3(s * .47, -.1, -.02 + k * .15)], .022, black)
    for (const [x, z] of [[-.25, .5], [.25, .5], [-.25, -.25], [.25, -.25], [0, .65]] as const) cone(g, metal('#c3ccd2'), x, -.33, z, .06, .1, 10).rotation.x = Math.PI
  },
  socks(g) {
    g.userData.shaft = .72
    const a = knit('#59b8ff', .18), b = knit('#fdfbf7', .25), c = knit('#ff7a9c', .2)
    orb(g, a, 0, -.01, .08, .46, .34, .58); orb(g, c, 0, -.01, .5, .32, .25, .22); orb(g, c, 0, -.03, -.34, .3, .27, .2)
    for (let i = 0; i < 7; i++) cyl(g, i % 2 ? b : a, 0, .22 + i * .075, -.07, .49, .49, .076, true)
    cuff(g, c, .72, .49, .06)
  },
  rocket(g) {
    const red = gloss('#e0483f', .14), steel = metal('#c3ccd2'), gold = metal('#ffc53d')
    vamp(g, red); shaft(g, red, .46); cuff(g, gold, .44, .5, .06); soleSlab(g, paint('#2a3632', 20), -.25, .12, 1.04)
    for (const s of [-1, 1]) {
      cyl(g, steel, s * .46, .02, -.18, .14, .14, .4); orb(g, red, s * .46, .23, -.18, .14, .1, .14); cone(g, steel, s * .46, -.25, -.18, .15, .16).rotation.x = Math.PI
      effect(g, { kind: 'dot', colors: ['#ffd166', '#ff7a29', '#ff4d3d'], count: 10, size: .19, life: .45, from: [s * .46, -.3, -.18], spread: [.05, .02, .05], drift: [0, -.5, -.5], wobble: .03 })
    }
    slab(g, star(.12, .055), .03, gold, 0, .14, .62)
  },
  lightup(g) {
    const white = paint('#f7f9fb', 40, .16), dark = paint('#26332f', 30), sole = glow('#59ffe0')
    trainer(g, dark, white, sole, sole)
    live(group(g), t => { sole.color.setHSL((t * .25) % 1, .9, .6); sole.emissive.copy(sole.color).multiplyScalar(.85) })
    effect(g, { kind: 'dot', colors: ['#59ffe0', '#ff7ae0', '#ffe259'], count: 10, size: .16, life: 1.2, from: [0, -.26, .05], spread: [.55, .02, .6], drift: [0, .1, 0] })
  },
  cloud(g) {
    const puff = paint('#fbfdff', 10, .35), shade = paint('#dcebf7', 10, .25), eye = gloss('#2a3a55')
    for (const [x, y, z, r] of [[0, -.05, .1, .42], [-.3, -.1, .3, .25], [.3, -.1, .3, .25], [0, -.08, .55, .27], [-.33, -.08, -.14, .27], [.33, -.08, -.14, .27], [0, -.02, -.34, .27], [0, .12, .26, .28]] as const) orb(g, y < -.07 ? shade : puff, x, y, z, r, r * .82, r)
    for (const s of [-1, 1]) { orb(g, eye, s * .12, -.02, .83, .035, .05, .02); orb(g, paint('#ff9fb6', 10, .3), s * .22, -.11, .76, .05, .032, .02) }
    effect(g, { kind: 'bubble', colors: ['#a8d8ff', '#ffffff'], count: 8, size: .13, life: 2.2, from: [0, -.2, 0], spread: [.6, .05, .5], drift: [0, .22, 0] })
  },
  hermes(g, side) {
    const gold = metal('#ffc53d'), white = paint('#fdfdfb', 30, .35)
    trainer(g, gold, white, white, white)
    const wing = live(group(g, side * .46, .08, -.12), t => { wing.rotation.y = side * (.2 + Math.sin(t * 7) * .35) })
    for (let i = 0; i < 4; i++) orb(wing, white, side * (.06 + i * .02), .08 + i * .1, -.14 - i * .09, .03, .075, .24 - i * .03).rotation.x = .35 + i * .16
    effect(g, { kind: 'spark', colors: ['#ffd166', '#ffffff'], count: 9, size: .15, from: [0, -.1, -.3], spread: [.5, .2, .2], drift: [0, .12, -.25] })
  },
  duck(g) {
    const orange = gloss('#ff9d2e', .18), yellow = paint('#ffd84a', 20, .2), eye = gloss('#1c1a14'), beak = gloss('#ff7a29', .2)
    orb(g, yellow, 0, .02, .05, .48, .36, .55)
    const web = group(g, 0, -.25, .4); web.rotation.x = -Math.PI / 2
    slab(web, outline([[-.3, -.1], [.3, -.1], [.55, -.5], [.3, -.44], [0, -.58], [-.3, -.44], [-.55, -.5]]), .06, orange)
    for (const s of [-1, 1]) { orb(g, eye, s * .15, .22, .5, .05, .06, .03); orb(g, paint('#ffffff', 10, .8), s * .13, .245, .53, .016) }
    orb(g, beak, 0, .07, .63, .17, .06, .13)
    for (let i = -1; i <= 1; i++) orb(g, yellow, i * .06, .4, .05, .035, .12, .035).rotation.z = -i * .5
  },
}
