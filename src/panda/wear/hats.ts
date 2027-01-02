// Twenty things for the head. Everything here is in the skull's space: origin at its middle, crown near y 1.
import { CatmullRomCurve3 } from 'three'
import { effect } from './effects'
import { gem, ribbon, surface, taper } from './form'
import { blossom, clear, cloth, cone, cyl, Group, glow, gloss, group, hang, headRing, lathe, live, metal, band, onHead, orb, outline, paint, perch, ring, shell, slab, star, tube, v3, knit, fluff, leather, wood, straw, stitch, curved } from './kit'

// A stiff hat perches between the ears: `size` keeps its brim clear of them and `seat` is where
// its base settles into the fur on the crown, so it neither floats nor cuts through.
const top = (all: Group, size: number, x = 0, seat = .94, z = .08) => {
  const g = group(all, x, seat, z)
  g.scale.setScalar(size)
  return g
}

export const hats: Record<string, (all: Group) => void> = {
  flowers(all) {
    const petals = ['#ff9fb6', '#fff4f6', '#ffd166'].map(c => paint(c, 40, .14)), core = paint('#f6a623', 60, .2), leaf = paint('#5fbf5a')
    const at = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6 - .5) * 1.9, g = perch(all, Math.sin(a) * .64, .76, Math.cos(a) * .42 + .14, .3)
      blossom(g, petals[i % 3]!, core, i === 3 ? .15 : i % 2 ? .1 : .125, i)
      for (const s of [-1, 1]) orb(g, leaf, s * .14, -.05, -.03, .08, .038, .018).rotation.z = s * -.5
      return g.position.clone()
    })
    tube(all, at, .022, leaf)
  },
  bow(all) {
    const silk = paint('#ff6f91', 70, .12, {}, 'weave'), deep = paint('#d94a70', 50, .1, {}, 'weave'), dot = paint('#ffffff', 40, .3), thread = paint('#ffe3ea', 20, .4), g = perch(all, .5, .72, .46, .15)
    g.rotateZ(-.35)
    for (const s of [-1, 1]) {
      // a loop of ribbon: pinched at the knot, full and rounded at the end, with a hollow fold inside
      const loop = curved([[s * .03, .04], [s * .2, .19], [s * .42, .2], [s * .45, .01], [s * .4, -.17], [s * .2, -.14], [s * .03, -.04]])
      slab(g, loop, .07, silk, 0, 0, 0, .04)
      slab(g, curved([[s * .08, .015], [s * .24, .085], [s * .35, .03], [s * .26, -.055]]), .02, deep, 0, 0, .075)
      for (const d of [.11, -.09]) tube(g, [v3(s * .06, d * .2, .09), v3(s * .18, d * .85, .095), v3(s * .32, d * 1.15, .08)], .01, deep)
      stitch(g, [v3(s * .14, .15, .08), v3(s * .4, .16, .078), v3(s * .41, .01, .08), v3(s * .36, -.13, .078), v3(s * .2, -.11, .08)], thread, false, .05, .008)
      for (const [x, y] of [[.29, .11], [.35, -.06], [.18, -.08]] as const) orb(g, dot, s * x, y, .085, .018, .018, .01)
      const tail = hang(group(g, s * .05, -.06, -.04), { len: .28, stiff: 45 })
      slab(tail, outline([[-.045, 0], [.045, 0], [s * .1 + .08, -.34], [s * .1, -.28], [s * .1 - .08, -.34]]), .03, silk)
    }
    orb(g, silk, 0, 0, .06, .075, .095, .085)
    for (const s of [-1, 1]) tube(g, [v3(s * .03, .08, .11), v3(s * .045, 0, .146), v3(s * .03, -.08, .11)], .009, deep)
  },
  beanie(all) {
    const wool = knit('#d9534a'), rib = knit('#b63c36'), pom = fluff('#fff4e6')
    // a tall slouched crown with knitted columns, over a thick turned-up cuff
    shell(all, .8, (k, turn) => .13 + .58 * (1 - k * k) ** .75 + Math.abs(Math.sin(turn * 12)) * .028 * Math.sin(k * Math.PI), wool, 144)
    band(all, .66, .88, .13, .09, 36, rib)
    stitch(all, Array.from({ length: 24 }, (_, i) => onHead(.65, i / 24 * Math.PI * 2, .2)), paint('#ffd9c9', 10, .3), true)
    const tag = perch(all, -.42, .74, .5, .22); slab(tag, outline([[-.11, -.075], [.11, -.075], [.11, .075], [-.11, .075]]), .03, leather('#8a5a35')); slab(tag, star(.05, .022), .02, metal('#ffd166'), 0, 0, .035)
    const p = onHead(0, 0, .62), ball = hang(group(all, p.x, p.y, p.z), { rest: [0, 1, 0], len: .22, stiff: 130, weight: .6 })
    orb(ball, pom, 0, .18, 0, .2)
    for (let i = 0; i < 70; i++) {
      const y = 1 - 2 * (i + .5) / 70, r = Math.sqrt(1 - y * y), a = i * 2.4
      orb(ball, pom, Math.cos(a) * r * .19, .18 + y * .19, Math.sin(a) * r * .19, .048)
    }
  },
  cap(all) {
    const main = cloth('#235347'), light = paint('#daf1de', 20, .12)
    const lift = (k: number, turn: number) => .08 + .48 * (1 - k * k) ** .8 * (.75 + .25 * Math.max(0, -Math.cos(turn)))
    shell(all, .74, lift, main)
    headRing(all, .74, .08, .045, light)
    stitch(all, Array.from({ length: 36 }, (_, i) => onHead(.68, i / 36 * Math.PI * 2, lift(.93, i / 36 * Math.PI * 2) + .015)), light, true, .065, .01)
    for (let i = 0; i < 6; i++) tube(all, [0, .25, .5, .75, 1].map(k => onHead(k * .72, i / 6 * Math.PI * 2 + .52, lift(k, i / 6 * Math.PI * 2 + .52) + .012)), .008, light)
    const visor = (u: number, v: number, lift: number) => {
      const s = u * 2 - 1, at = onHead(.72, Math.PI - s * .86, .1)
      at.z += v * .58 * Math.cos(s * Math.PI / 2) ** .55
      at.x *= 1 + v * .06
      at.y += lift - v * .15 - v * s * s * .08 + Math.sin(v * Math.PI) * .05
      return at
    }
    for (const lift of [0, -.035]) surface(all, main, 36, 8, (u, v) => visor(u, v, lift))
    tube(all, Array.from({ length: 25 }, (_, i) => visor(i / 24, 1, -.017)), .024, light)
    for (const k of [.82, .64]) stitch(all, Array.from({ length: 15 }, (_, i) => visor(.06 + i / 14 * .88, k, .012)), light, false, .055, .009)
    const p = onHead(0, 0, .57)
    orb(all, light, p.x, p.y, p.z, .055, .035, .055)
    slab(perch(all, 0, .9, .45, .46), star(.11, .05), .02, light)
  },
  crown(all) {
    const gold = metal('#ffc53d'), deep = metal('#d99a1e'), pearl = gloss('#fdf6ee', .45), velvet = cloth('#9b1c3c', .14)
    const ruby = gloss('#e0244f', .42), sapphire = gloss('#1f7fd6', .42), emerald = gloss('#14a05f', .42), g = top(all, 1.15, 0, 1.01)
    g.rotation.set(-.04, 0, -.06)
    const flare = (y: number) => .42 + .1 * y
    const at = (a: number, y: number, out = 0) => v3(Math.sin(a) * (flare(y) + out), y, Math.cos(a) * (flare(y) + out))
    // eight points cut from one sheet of gold: four tall ones carry a lily, four small ones a pearl
    const crest = (a: number) => {
      const k = a / (Math.PI / 4), i = Math.round(k), d = Math.abs(k - i) * 2
      return .2 + (i % 2 ? .1 : .17) * (1 - d) ** 1.8
    }
    for (const out of [0, -.035]) surface(g, gold, 160, 4, (u, v) => { const a = u * Math.PI * 2; return at(a, -.1 + v * (crest(a) + .1), out) }, true)
    tube(g, Array.from({ length: 128 }, (_, i) => { const a = i / 128 * Math.PI * 2; return at(a, crest(a), -.017) }), .022, gold, true)
    // the circlet: two raised rims with pearls between them
    for (const y of [-.11, .1]) {
      tube(g, Array.from({ length: 48 }, (_, i) => at(i / 48 * Math.PI * 2, y, .004)), .032, gold, true)
      for (let i = 0; i < 40; i++) { const p = at((i + .5) / 40 * Math.PI * 2, y, .034); orb(g, y < 0 ? gold : pearl, p.x, p.y, p.z, .017) }
    }
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, f = group(g, 0, 0, 0); f.rotation.y = a
      const z = flare(0) + .012
      if (i % 2) { orb(f, pearl, 0, 0, z, .028); continue }
      const oval = i % 4 === 0, w = oval ? .058 : .048, h = .066
      ring(f, deep, 0, 0, z, .058, .012).scale.set(w / .052, 1.12, 1)
      gem(f, [ruby, emerald, sapphire, emerald][(i / 2) % 4]!, 0, 0, z + .012, w, h, oval ? 12 : 4)
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, f = group(g, 0, 0, 0); f.rotation.y = a
      if (i % 2) { const h = crest(a); orb(f, pearl, 0, h + .045, flare(h) - .015, .045); continue }
      const lily = group(f, 0, .34, flare(.37) - .012)
      lily.rotation.x = .1
      slab(lily, curved([[0, .2], [.05, .12], [.04, .03], [0, -.02], [-.04, .03], [-.05, .12]]), .024, gold)
      for (const s of [-1, 1]) slab(lily, curved([[s * .02, .01], [s * .07, .11], [s * .13, .1], [s * .12, .04], [s * .085, .065], [s * .07, .02], [s * .035, -.03]]), .02, gold)
      slab(lily, curved([[-.055, -.015], [.055, -.015], [.055, -.048], [-.055, -.048]], 24), .034, deep)
      gem(f, ruby, 0, .2, flare(.2) + .012, .04, .048, 10)
      // an arch from the lily over to the middle, studded with pearls
      const path = [at(a, .5, -.03), at(a, .66, -.1), v3(Math.sin(a) * .2, .68, Math.cos(a) * .2), v3(0, .6, 0)]
      ribbon(g, gold, path, t => .085 - .03 * t, () => v3(Math.cos(a), 0, -Math.sin(a)))
      const arch = new CatmullRomCurve3(path)
      for (let k = 1; k < 8; k++) { const p = arch.getPointAt(k / 8.4); orb(g, pearl, p.x, p.y + .022, p.z, .024 - k * .001) }
    }
    // velvet cap under the arches, then the orb and cross
    surface(g, velvet, 64, 14, (u, v) => {
      const a = u * Math.PI * 2, r = .39 * Math.cos(v * Math.PI / 2) ** .6 * (1 - .035 * Math.abs(Math.sin(a * 2)) * Math.sin(v * Math.PI))
      return v3(Math.sin(a) * r, .08 + .48 * Math.sin(v * Math.PI / 2), Math.cos(a) * r)
    }, true)
    orb(g, gold, 0, .66, 0, .085)
    ring(g, deep, 0, .66, 0, .087, .012, true)
    slab(g, outline([[-.022, .73], [.022, .73], [.018, .8], [.07, .79], [.07, .85], [.018, .84], [.028, .9], [-.028, .9], [-.018, .84], [-.07, .85], [-.07, .79], [-.018, .8]]), .03, gold)
    gem(g, ruby, 0, .818, .034, .02, .02, 8)
    effect(g, { kind: 'spark', colors: ['#fff2a8', '#ffffff'], count: 8, size: .17, from: [0, .3, 0], spread: [.55, .35, .5], drift: [0, .08, 0] })
  },
  straw(all) {
    const weave = straw('#e9c879', .1), dark = straw('#cfa955'), band = cloth('#235347', .12), g = top(all, .78, 0, 1.07)
    g.rotation.set(-.1, 0, -.05)
    lathe(g, weave, [[0, .48], [.3, .47], [.48, .38], [.56, .2], [.6, .03], [.82, -.01], [1.08, -.02], [1.16, .04]])
    for (const [r, y] of [[.7, 0], [.84, -.005], [.97, -.012], [1.16, .04], [.45, .41], [.28, .475]] as const) ring(g, dark, 0, y, 0, r, .016, true)
    cyl(g, cloth('#235347'), 0, .11, 0, .575, .615, .14, true, 48)
    for (const s of [-1, 1]) { const t = hang(group(g, .32, .1, .54), { len: .18 }); orb(t, band, s * .07, -.09, .02, .045, .12, .025).rotation.z = s * .5 }
    blossom(group(g, .32, .11, .57), paint('#ff9fb6', 40, .2), paint('#ffd166', 40, .3), .06)
  },
  party(all) {
    const body = gloss('#ffb347'), stripe = gloss('#ff6f91'), pom = paint('#fff4f6', 10, .2), g = top(all, 1.15, .16, .99, .16)
    g.rotation.set(.1, 0, -.14)
    cone(g, body, 0, .3, 0, .3, .66)
    for (let k = 0; k < 3; k++) surface(g, stripe, 80, 2, (u, v) => {
      const y = -.02 + u * .6 + v * .075 * (1 - u * .6), a = u * Math.PI * 4 + k * Math.PI * 2 / 3, r = .3 * (1 - (y + .03) / .66) + .006
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    })
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * Math.PI * 2, out = .36 + (i % 3) * .03
      tube(g, [v3(Math.sin(a) * .29, -.01, Math.cos(a) * .29), v3(Math.sin(a) * out, -.03 - (i % 2) * .03, Math.cos(a) * out)], .016, i % 2 ? pom : stripe)
    }
    orb(hang(group(g, 0, .62, 0), { rest: [0, 1, 0], len: .12, stiff: 110 }), pom, 0, .07, 0, .095)
    effect(g, { kind: 'dot', colors: ['#ff6f91', '#ffd166', '#5fd0a0', '#59b8ff'], count: 18, size: .09, from: [0, .7, 0], spread: [.15, .05, .15], drift: [0, .5, 0], gravity: .7, wobble: .35 })
  },
  headphones(all) {
    const hard = gloss('#235347'), pad = paint('#daf1de', 20, .12), accent = gloss('#8eb69b')
    tube(all, Array.from({ length: 17 }, (_, i) => { const a = (i / 16 - .5) * Math.PI; return v3(Math.sin(a) * 1.34, Math.cos(a) * 1.36 + .02, -.1) }), .06, hard)
    for (const s of [-1, 1]) {
      const cup = group(all, s * 1.33, -.02, -.12)
      cyl(cup, hard, s * .08, 0, 0, .3, .3, .2).rotation.z = Math.PI / 2
      cyl(cup, accent, s * .2, 0, 0, .2, .2, .04).rotation.z = Math.PI / 2
      ring(cup, pad, s * -.04, 0, 0, .25, .085).rotation.y = Math.PI / 2
      orb(cup, pad, s * .23, 0, 0, .035, .07, .07)
    }
    effect(all, { kind: 'note', colors: ['#235347', '#e8456b', '#3b82f6'], count: 7, size: .24, life: 2.4, from: [0, .7, .2], spread: [1.5, .2, .1], drift: [0, .35, 0], wobble: .2 })
  },
  tophat(all) {
    const felt = fluff('#1b2422', .1), band = cloth('#b8344a', .14), g = top(all, .95, -.06, 1.0)
    g.rotation.set(-.06, 0, .08)
    lathe(g, felt, [[.4, .03], [.365, .14], [.355, .34], [.38, .54], [.425, .68], [.42, .72], [.36, .735], [.2, .725], [0, .72]])
    const roll = (x: number) => Math.max(0, Math.abs(x) - .4) ** 2 * 1.5
    const brim = lathe(g, cloth('#171f1d'), [[.35, .03], [.5, .018], [.64, .024], [.71, .045], [.69, .065], [.62, .05], [.36, .055]])
    const bp = brim.geometry.getAttribute('position')
    for (let i = 0; i < bp.count; i++) bp.setY(i, bp.getY(i) + roll(bp.getX(i)))
    brim.geometry.computeVertexNormals()
    cyl(g, band, 0, .15, 0, .371, .378, .14, true, 56)
        slab(g, star(.09, .04), .02, metal('#ffc53d'), 0, .15, .39)
  },
  wizard(all) {
    const robe = cloth('#24406e', .12), thread = paint('#ffd166', 40, .3), gold = metal('#ffd166'), g = top(all, .82, 0, 1.07)
    g.rotation.set(-.08, 0, -.03)
    lathe(g, robe, [[.98, -.02], [.99, .02], [.86, .06], [.56, .09], [.5, .2]])
    tube(g, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return v3(Math.sin(a) * .975, .005, Math.cos(a) * .975) }), .026, gold, true)
    taper(g, robe, [v3(0, .12, 0), v3(0, .5, 0), v3(.02, .86, -.02), v3(.09, 1.16, -.06), v3(.27, 1.36, -.1), v3(.48, 1.34, -.12)], t => .52 * (1 - t) ** .95 + .018 + .018 * Math.sin(t * 17) * Math.sin(t * Math.PI), 48, 56)
    const tip = hang(group(g, .48, 1.34, -.12), { len: .16, stiff: 40 })
    orb(tip, glow('#fff2a8'), 0, -.08, 0, .07)
    ring(g, gold, 0, .22, 0, .505, .035, true)
    for (const [y, r] of [[.31, .49], [.02, .94]] as const) stitch(g, Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2; return v3(Math.sin(a) * r, y + .012, Math.cos(a) * r) }), thread, true, .07, .012)
    for (const [a, y, r, s] of [[0, .45, .435, .1], [-.8, .66, .36, .07], [.7, .38, .46, .065], [2.2, .55, .4, .08]] as const) {
      const at = group(g, Math.sin(a) * r, y, Math.cos(a) * r); at.rotation.set(-.3, a, 0)
      slab(at, star(s, s * .45), .015, gold)
    }
    effect(g, { kind: 'spark', colors: ['#fff2a8', '#a8e6ff', '#ffffff'], count: 16, size: .18, from: [0, .7, 0], spread: [.75, .7, .6] })
  },
  santa(all) {
    const red = cloth('#cf3b3b'), white = fluff('#fdfaf3')
    shell(all, .72, (k) => .07 + .24 * (1 - k * k), red)
    for (let i = 0; i < 44; i++) { const p = onHead(.72, i / 44 * Math.PI * 2, .09); orb(all, white, p.x, p.y, p.z, .11 + (i % 3) * .012) }
    const p = onHead(0, 0, .19), tail = hang(group(all, p.x, p.y, p.z), { rest: [1, .35, .1], len: .85, stiff: 30, weight: .9, max: 1.1 })
    taper(tail, red, [v3(-.1, -.2, 0), v3(.06, .12, .02), v3(.42, .33, .04), v3(.82, .27, .08), v3(1.06, .02, .1), v3(1.14, -.22, .11)], t => .07 + .46 * (1 - t) ** 1.5 + .016 * Math.sin(t * 21) * Math.sin(t * Math.PI), 40, 48)
    orb(tail, white, 1.15, -.3, .11, .17)
    for (let i = 0; i < 40; i++) { const y = 1 - 2 * (i + .5) / 40, r = Math.sqrt(1 - y * y), a = i * 2.4; orb(tail, white, 1.15 + Math.cos(a) * r * .15, -.3 + y * .15, .11 + Math.sin(a) * r * .15, .045) }
  },
  pirate(all) {
    const black = leather('#242b29'), gold = metal('#ffc53d'), bone = paint('#f6f1e4', 30, .2), g = top(all, .84, 0, 1.08)
    g.rotation.set(-.06, 0, .04)
    orb(g, black, 0, .14, 0, .56, .36, .46)
    for (const [z, turn] of [[.4, .38], [-.4, -.38]] as const) {
      const flap = group(g, 0, .14, z); flap.rotation.x = turn
      const shape = outline([[-1.02, -.02], [-.62, .12], [-.3, .42], [0, .5], [.3, .42], [.62, .12], [1.02, -.02], [0, -.1]])
      slab(flap, shape, .05, black)
      tube(flap, [v3(-1.02, -.02, .03), v3(-.62, .12, .03), v3(-.3, .42, .03), v3(0, .5, .03), v3(.3, .42, .03), v3(.62, .12, .03), v3(1.02, -.02, .03)], .022, gold)
    }
    const skull = group(g, 0, .25, .52); skull.rotation.x = .38
    orb(skull, bone, 0, .02, 0, .11, .1, .04)
    for (const s of [-1, 1]) {
      orb(skull, black, s * .045, .025, .04, .026, .03, .012)
      tube(skull, [v3(-.16, s * .08 - .09, 0), v3(.16, -s * .08 - .09, 0)], .024, bone)
    }
  },
  cowboy(all) {
    const hide = leather('#a7683a', .1), dark = leather('#5a3520'), g = top(all, .84, 0, 1.08)
    g.rotation.set(-.08, 0, -.05)
    const curl = (x: number) => Math.max(0, Math.abs(x) - .56) ** 2 * 1.15
    const felt = lathe(g, hide, [[0, .62], [.22, .7], [.4, .66], [.5, .26], [.54, .03], [.68, .005], [.82, 0], [.94, .005], [1.04, .02]])
    const pos = felt.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + curl(pos.getX(i)))
    felt.geometry.computeVertexNormals()
    tube(g, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2, x = Math.sin(a) * 1.04; return v3(x, .02 + curl(x), Math.cos(a) * 1.04) }), .035, dark, true)
    cyl(g, dark, 0, .12, 0, .53, .55, .13, true)
    const thread = paint('#f0d9a8', 20, .25)
    stitch(g, Array.from({ length: 56 }, (_, i) => { const a = i / 56 * Math.PI * 2, x = Math.sin(a) * .93; return v3(x, .035 + curl(x), Math.cos(a) * .93) }), thread, true, .08, .012)
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; orb(g, metal('#e8e8ee'), Math.sin(a) * .555, .12, Math.cos(a) * .555, .02) }
    slab(g, star(.1, .045), .03, metal('#e8e8ee'), 0, .12, .56)
  },
  graduate(all) {
    const black = cloth('#202c29', .1), gold = metal('#ffc53d'), g = top(all, .86, 0, 1.12)
    g.rotation.set(-.04, 0, -.06)
    cyl(g, black, 0, .03, 0, .45, .5, .22)
    slab(g, outline([[0, .82], [.82, 0], [0, -.82], [-.82, 0]]), .05, black, 0, .18, 0).rotation.x = -Math.PI / 2
    orb(g, gold, 0, .23, 0, .06, .035, .06)
    tube(g, [v3(0, .24, 0), v3(.35, .23, .22), v3(.54, .2, .33)], .015, gold)
    const tassel = hang(group(g, .55, .19, .34), { len: .42, stiff: 22, damp: 2.5, max: 1.3 })
    cyl(tassel, gold, 0, -.18, 0, .012, .012, .36)
    cyl(tassel, gold, 0, -.46, 0, .035, .085, .22, false, 12)
    orb(tassel, gold, 0, -.34, 0, .05)
  },
  viking(all) {
    const steel = metal('#aeb9c2'), bronze = metal('#c08a46'), horn = wood('#f3e7c9', .15)
    shell(all, .7, k => .07 + .34 * (1 - k * k) ** .8, steel)
    headRing(all, .7, .08, .06, bronze)
    tube(all, Array.from({ length: 11 }, (_, i) => onHead(Math.abs(i / 10 - .5) * 1.4, i < 5 ? Math.PI : 0, .08 + .35 * (1 - (Math.abs(i / 10 - .5) * 2) ** 2) ** .8)), .04, bronze)
    for (let i = 0; i < 12; i++) { const p = onHead(.7, i / 12 * Math.PI * 2, .13); orb(all, steel, p.x, p.y, p.z, .032) }
    for (const s of [-1, 1]) {
      const path = [v3(s * .44, .94, .22), v3(s * .74, 1.12, .24), v3(s * .94, 1.38, .26), v3(s * .95, 1.66, .28), v3(s * .8, 1.88, .3)]
      taper(all, horn, path, t => .15 * (1 - t) ** .75 + .008, 28, 44)
      const curve = new CatmullRomCurve3(path)
      for (const k of [.06, .15, .24, .33]) {
        const at = curve.getPointAt(k), band = ring(all, k < .1 ? bronze : horn, at.x, at.y, at.z, .15 * (1 - k) ** .75 + .012, k < .1 ? .038 : .008)
        band.quaternion.setFromUnitVectors(v3(0, 0, 1), curve.getTangentAt(k))
      }
    }
  },
  halo(all) {
    const g = live(group(all, 0, 1.55, .05), t => { g.position.y = 1.55 + Math.sin(t * 2) * .05; g.rotation.y = t * .5 })
    ring(g, glow('#ffe27a'), 0, 0, 0, .52, .06, true)
    ring(g, clear('#fff6c0', .35, .9), 0, 0, 0, .52, .13, true)
    effect(g, { kind: 'spark', colors: ['#ffe27a', '#ffffff'], count: 14, size: .17, from: [0, 0, 0], spread: [.65, .12, .65], drift: [0, -.18, 0] })
  },
  propeller(all) {
    const colors = ['#e8456b', '#ffd166', '#3fb6e8', '#4cc27a'].map(c => cloth(c, .12))
    colors.forEach((m, i) => {
        const g = shell(all, .72, (k) => .07 + .3 * (1 - k * k) ** .8, m)
        const pos = g.geometry.getAttribute('position'), from = i * Math.PI / 2
        for (let v = 0; v < pos.count; v++) {
          const k = Math.floor(v / 41) / 16, turn = from + (v % 41) / 40 * Math.PI / 2, p = onHead(k * .72, turn, .07 + .3 * (1 - k * k) ** .8)
          pos.setXYZ(v, p.x, p.y, p.z)
        }
        g.geometry.computeVertexNormals()
    })
    const p = onHead(0, 0, .37)
    cyl(all, metal('#d0d6da'), p.x, p.y + .12, p.z, .03, .03, .24)
    const blades = live(group(all, p.x, p.y + .25, p.z), t => { blades.rotation.y = t * 9 })
    for (const s of [-1, 1]) orb(blades, gloss(s < 0 ? '#e8456b' : '#3fb6e8'), s * .28, 0, 0, .27, .035, .1).rotation.x = s * .3
    orb(blades, gloss('#ffd166'), 0, .02, 0, .07)
  },
  bunny(all) {
    const fur = fluff('#fdfbf7'), pink = cloth('#ffb0c4', .18)
    tube(all, Array.from({ length: 13 }, (_, i) => onHead(Math.abs(i / 12 - .5) * 1.9, i < 6 ? -Math.PI / 2 : Math.PI / 2, .14)), .05, pink)
    for (const s of [-1, 1]) {
      const p = onHead(.3, s * Math.PI / 2, .14), ear = hang(group(all, p.x, p.y, p.z), { rest: [s * .2, 1, 0], len: .55, stiff: 48, weight: .9, damp: 3 })
      ear.rotation.z = -s * .2
      orb(ear, fur, 0, .52, 0, .19, .56, .1)
      orb(ear, pink, 0, .52, .075, .1, .42, .04)
    }
  },
  frog(all) {
    const skin = knit('#63b95b', .1), white = paint('#ffffff', 40, .25), black = gloss('#111a16')
    shell(all, .76, k => .12 + .34 * (1 - k * k), skin)
    headRing(all, .76, .14, .07, knit('#4e9c48'))
    for (const s of [-1, 1]) {
      const eye = perch(all, s * .38, .87, .3, .45)
      eye.scale.setScalar(1.2)
      orb(eye, skin, 0, 0, 0, .24)
      orb(eye, white, 0, .01, .15, .15)
      orb(eye, black, 0, .01, .28, .065, .08, .035)
      orb(eye, white, s * -.02, .045, .31, .02)
      orb(perch(all, s * .38, .72, .58, .14), paint('#ff9fb6', 10, .2), 0, 0, 0, .09, .06, .02)
    }
  },
  mushroom(all) {
    const red = paint('#d8403c', 70, .12, { side: 2 }, 'gloss'), cream = paint('#fff3dd', 20, .2), g = top(all, .82, 0, 1.07)
    g.rotation.set(-.06, 0, .07)
    lathe(g, red, [[.98, 0], [.94, .24], [.72, .52], [.4, .68], [0, .73]])
    lathe(g, cloth('#efe0c2'), [[.98, 0], [.6, .04], [.3, .1]])
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; tube(g, [v3(Math.sin(a) * .34, .08, Math.cos(a) * .34), v3(Math.sin(a) * .66, .025, Math.cos(a) * .66), v3(Math.sin(a) * .96, -.005, Math.cos(a) * .96)], .012, cream) }
    for (const [a, r, y, s] of [[0, .82, .4, .17], [-1.4, .76, .46, .13], [1.25, .8, .42, .14], [.5, .42, .67, .11], [-.6, .5, .63, .1], [2.8, .7, .5, .15]] as const) {
      const spot = group(g, Math.sin(a) * r, y, Math.cos(a) * r); spot.lookAt(spot.position.x * 3 + g.position.x, spot.position.y + 1.8, spot.position.z * 3)
      orb(spot, cream, 0, 0, 0, s, s, .04)
    }
    effect(g, { kind: 'dot', colors: ['#fff3a8', '#c8f7b0'], count: 12, size: .12, life: 3, from: [0, .3, 0], spread: [1.25, .6, 1], drift: [0, .12, 0], wobble: .25 })
  },
}
