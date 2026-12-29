// Twenty things for the neck, in the chest's bind coordinates. The front of the chest is near z 1.
import { effect } from './effects'
import { ribbon, surface } from './form'
import { curved, around_neck, beads, blossom, clear, cloth, cone, cyl, Group, glow, gloss, group, hang, heart, live, metal, neckline, orb, outline, paint, ring, slab, star, tube, v3, leather, wood, fluff, stitch } from './kit'
import type { Swing } from './physics'

/** A charm that really hangs: it swings from the front of the necklace. */
const charm = (all: Group, dip: number, swing: Swing = {}) => {
  const p = neckline(dip, 0)
  return hang(group(all, 0, p.y - .02, p.z + .05), { len: .28, stiff: 26, damp: 2.6, ...swing })
}

export const necks: Record<string, (all: Group) => void> = {
  pearls(all) {
    const pearl = paint('#fdf6ee', 120, .22)
    for (const [dip, n, size] of [[.2, 54, .058], [.42, 62, .05]] as const) beads(all, dip, n, g => orb(g, pearl, 0, 0, 0, size))
    const c = charm(all, .42)
    orb(c, metal('#ffd166'), 0, -.05, 0, .04)
    orb(c, pearl, 0, -.16, .01, .08, .095, .08)
  },
  lei(all) {
    const petals = ['#ff7a9c', '#ffd166', '#fff4f6', '#ff9f6e', '#ffb3c7'].map(c => paint(c, 25, .2)), core = paint('#f08c1a', 40, .2), leaf = paint('#4cae55')
    beads(all, .34, 26, (g, i) => { blossom(g, petals[i % 5]!, core, .09, i); orb(g, leaf, .11, -.05, -.02, .1, .045, .025).rotation.z = -.5 })
  },
  bowtie(all) {
    const silk = paint('#c9364a', 60, .16, { side: 2 }, 'weave'), dark = paint('#9c2338', 40, .12)
    around_neck(all, dark, .1, .045)
    const g = group(all, 0, 1.48, 1.1)
    for (const s of [-1, 1]) {
      const wing = (u: number, w: number, z: number) => {
        const y = w * (.055 + .15 * u ** .75) * (1 - .12 * u ** 6)
        return v3(s * (.02 + u * .37 - .025 * u * u * Math.cos(w * 1.9)), y, z + .055 * Math.sin(u * Math.PI) * (1 - .55 * Math.cos(w * 4.7)) * .9 - .03 * u * u)
      }
      surface(g, silk, 20, 20, (u, v) => wing(u, v * 2 - 1, .03))
      surface(g, dark, 20, 6, (u, v) => wing(u, v * 2 - 1, -.02))
      for (const w of [-1, 1]) tube(g, Array.from({ length: 9 }, (_, i) => wing(i / 8, w, .006)), .027, silk)
      tube(g, Array.from({ length: 9 }, (_, i) => wing(1, i / 4 - 1, .006)), .027, silk)
    }
    orb(g, dark, 0, 0, .03, .08, .095, .075)
  },
  medal(all) {
    const red = cloth('#d8434e', .16), white = cloth('#fff4e6', .2), gold = metal('#ffc53d')
    const g = hang(group(all, 0, 1.66, .55), { len: .7, stiff: 60, max: .5 })
    for (const s of [-1, 1]) {
      const path = [v3(s * .8, 0, -.25), v3(s * .56, -.06, .34), v3(s * .25, -.26, .54), v3(0, -.45, .58)]
      const across = () => v3(-s * .52, .85, 0).normalize()
      ribbon(g, red, path, () => .15, across)
      ribbon(g, white, path.map(p => v3(p.x, p.y, p.z + .006)), () => .045, across)
    }
    ring(g, gold, 0, -.45, .58, .06, .02)
    const m = group(g, 0, -.66, .59)
    cyl(m, gold, 0, 0, 0, .22, .22, .06).rotation.x = Math.PI / 2
    ring(m, gold, 0, 0, 0, .22, .03)
    slab(m, star(.15, .065), .03, paint('#fff0b0', 100, .4), 0, 0, .045)
  },
  chain(all) {
    const gold = metal('#ffc53d')
    beads(all, .4, 44, (g, i) => ring(g, gold, 0, 0, 0, .075, .026).rotation.set(i % 2 ? 1.2 : 0, i % 2 ? .6 : 0, 0))
    const c = charm(all, .4)
    slab(c, star(.2, .12, 8), .05, gold, 0, -.24, 0)
    orb(c, gloss('#3fb6e8', .4), 0, -.24, .06, .08, .08, .04)
    effect(c, { kind: 'spark', colors: ['#fff2a8', '#ffffff'], count: 7, size: .16, from: [0, -.2, .12], spread: [.35, .25, .05], drift: [0, .05, 0] })
  },
  collar(all) {
    const hide = leather('#b8344a', .12), gold = metal('#ffc53d')
    around_neck(all, hide, .16, .085)
    for (const d of [.12, .2]) stitch(all, Array.from({ length: 60 }, (_, i) => neckline(d, i / 60, .085)), paint('#ffd9c0', 20, .3), true, .08, .01)
    beads(all, .16, 22, (g, i) => { if (i) orb(g, gold, 0, 0, .085, .03) })
    const c = charm(all, .16, { len: .24, stiff: 34 })
    ring(c, gold, 0, -.05, .02, .055, .018)
    orb(c, gold, 0, -.21, .02, .14)
    ring(c, gold, 0, -.2, .02, .14, .018, true)
    orb(c, paint('#5a3a12', 10), 0, -.3, .12, .03, .05, .02)
    tube(c, [v3(-.08, -.3, .115), v3(.08, -.3, .115)], .012, paint('#5a3a12', 10))
  },
  tie(all) {
    const silk = gloss('#1f6f8b', .14), stripe = gloss('#ffd166', .2), white = cloth('#fbfaf6', .2)
    around_neck(all, white, .1, .07)
    const g = hang(group(all, 0, 1.55, 1.05), { len: .55, stiff: 55, max: .6 })
    orb(g, silk, 0, -.03, .02, .11, .085, .07)
    slab(g, outline([[-.07, -.08], [.07, -.08], [.17, -.72], [0, -.92], [-.17, -.72]]), .04, silk, 0, 0, .03)
    for (const y of [-.3, -.48, -.66]) tube(g, [v3(-.11, y + .05, .085), v3(.12, y - .05, .085)], .018, stripe)
  },
  bandana(all) {
    const red = cloth('#d9483f', .12), white = paint('#fff4e6', 10, .25)
    around_neck(all, red, .1, .1)
    const g = hang(group(all, 0, 1.56, 1.02), { len: .4, stiff: 70, max: .5 })
    const drape = (u: number, v: number, lift: number) => {
      const s = u * 2 - 1, half = .68 * (1 - v) ** .92 + .015
      return v3(s * half, -v * .72 + s * s * .05, .1 + lift - (s * half) ** 2 * .42 + Math.sin(v * 2.4) * .07 + Math.sin(s * 8 + v * 2) * .028 * v + Math.sin(v * 13) * .012 * (1 - Math.abs(s)))
    }
    surface(g, red, 36, 28, (u, v) => drape(u, v, 0))
    for (const u of [0, 1]) {
      tube(g, Array.from({ length: 12 }, (_, i) => drape(u, i / 11, 0)), .016, red)
      stitch(g, Array.from({ length: 12 }, (_, i) => drape(u ? .93 : .07, i / 12, .012)), white, false, .05, .009)
    }
    for (const [u, v] of [[.25, .14], [.5, .14], [.75, .14], [.38, .33], [.62, .33], [.5, .54], [.5, .74]] as const) { const p = drape(u, v, .012); orb(g, white, p.x, p.y, p.z, .03, .03, .01) }
  },
  shells(all) {
    const cord = paint('#a8794a'), shell = paint('#fbe3cf', 70, .2), pink = paint('#ffb59a', 70, .2)
    around_neck(all, cord, .32, .02)
    beads(all, .32, 20, (g, i) => {
      for (let k = -2; k <= 2; k++) orb(g, i % 2 ? pink : shell, k * .03, -.06 - (2 - Math.abs(k)) * .008, .02, .028, .075, .026).rotation.z = k * .38
      orb(g, shell, 0, 0, .03, .03)
    })
  },
  crystal(all) {
    around_neck(all, paint('#1d2b27'), .34, .02)
    const c = charm(all, .34, { len: .3 }), gem = clear('#7ff5e0', .85, .8)
    ring(c, metal('#e8e8ee'), 0, -.04, 0, .05, .016)
    const g = live(group(c, 0, -.3, .02), t => { g.rotation.y = t * .9 })
    for (const s of [-1, 1]) cone(g, gem, 0, s * .1, 0, .12, .2, 6).rotation.x = s < 0 ? Math.PI : 0
    orb(g, clear('#aefff0', .25, 1), 0, 0, 0, .23)
    effect(c, { kind: 'spark', colors: ['#7ff5e0', '#ffffff', '#a8c8ff'], count: 10, size: .17, from: [0, -.3, .1], spread: [.35, .3, .1] })
  },
  locket(all) {
    const gold = metal('#e8b35a')
    beads(all, .36, 64, g => orb(g, gold, 0, 0, 0, .026))
    const c = charm(all, .36)
    slab(c, heart(.15), .07, gloss('#e5405f', .25), 0, -.2, .02, .035)
    ring(c, gold, 0, -.04, .02, .04, .014)
    effect(c, { kind: 'heart', colors: ['#ff5c7a', '#ffa3b8'], count: 6, size: .15, from: [0, -.2, .15], spread: [.25, .05, .05], drift: [0, .4, 0] })
  },
  dogtag(all) {
    const steel = metal('#c3ccd2')
    beads(all, .34, 70, g => orb(g, steel, 0, 0, 0, .022))
    for (const [x, turn] of [[-.05, -.16], [.09, .14]] as const) {
      const c = charm(all, .34, { len: .32, stiff: 20 }), t = group(c, x, -.24, x > 0 ? .02 : .05)
      t.rotation.z = turn
      slab(t, outline([[-.09, .14], [.09, .14], [.11, .1], [.11, -.14], [.08, -.18], [-.08, -.18], [-.11, -.14], [-.11, .1]]), .025, steel)
      for (const y of [.03, -.03, -.09]) tube(t, [v3(-.06, y, .03), v3(.06, y, .03)], .007, paint('#7b868d'))
    }
  },
  candy(all) {
    const colors = ['#ff6f91', '#ffd166', '#6fd6a5', '#59b8ff', '#ff9f5e'].map(c => gloss(c, .25))
    beads(all, .34, 38, (g, i) => { if (i % 4) orb(g, colors[i % 5]!, 0, 0, 0, .075, .075, .055); else { orb(g, colors[i % 5]!, 0, 0, .01, .1); ring(g, paint('#ffffff', 50, .4), 0, 0, .11, .045, .014) } })
    const c = charm(all, .34)
    cyl(c, paint('#fff4e6', 20, .2), 0, -.14, .02, .018, .018, .22)
    for (let i = 0; i < 3; i++) ring(c, colors[i]!, 0, -.36, .04, .13 - i * .042, .028)
  },
  whistle(all) {
    const cord = paint('#e8456b'), steel = metal('#d5dde2')
    around_neck(all, cord, .28, .028)
    const c = charm(all, .28, { len: .34, stiff: 20 })
    tube(c, [v3(0, 0, 0), v3(0, -.22, .02)], .022, cord)
    const w = group(c, -.03, -.38, .03)
    w.rotation.z = -.12
    slab(w, curved([[0, .12], [.2, .11], [.34, .09], [.35, .015], [.16, .01], [.11, -.05], [.04, -.115], [-.08, -.095], [-.125, 0], [-.08, .095]], 80), .12, steel, 0, 0, 0, .025)
    orb(w, paint('#22302c'), -.01, -.002, .086, .048, .048, .012)
    ring(w, steel, -.01, -.002, .088, .052, .012)
    slab(w, outline([[.075, .092], [.17, .09], [.17, .06], [.075, .062]]), .03, paint('#22302c'), 0, .03, .06)
    ring(w, steel, -.02, .15, 0, .045, .014)
  },
  camera(all) {
    const strap = leather('#4a3421'), body = leather('#2b3835', .12), steel = metal('#c8d1d6')
    for (const s of [-1, 1]) tube(all, [v3(s * .82, 1.66, .3), v3(s * .6, 1.42, .92), v3(s * .28, 1.14, 1.1)], .032, strap)
    const c = hang(group(all, 0, 1.14, 1.1), { len: .2, stiff: 60, max: .5 })
    slab(c, outline([[-.3, -.19], [.3, -.19], [.3, .12], [.12, .12], [.08, .2], [-.08, .2], [-.12, .12], [-.3, .12]]), .18, body, 0, -.06, .02, .03)
    cyl(c, steel, 0, -.09, .16, .14, .14, .1).rotation.x = Math.PI / 2
    cyl(c, clear('#4aa3c8', .9), 0, -.09, .22, .095, .095, .03).rotation.x = Math.PI / 2
    orb(c, paint('#ffffff', 10, .9), -.04, -.05, .25, .022)
    orb(c, gloss('#e8456b', .4), .21, .09, .08, .04)
    const flash = live(group(c, -.2, .07, .14), t => { flash.scale.setScalar(t % 4 < .12 ? 3.2 : 1) })
    orb(flash, glow('#fff6c8'), 0, 0, 0, .035)
  },
  mala(all) {
    const bamboo = wood('#8fce58', .1), knot = paint('#557f2e'), bead = wood('#a8693a')
    beads(all, .38, 30, (g, i) => {
      if (i % 3) orb(g, bead, 0, 0, 0, .068)
      else { cyl(g, bamboo, 0, 0, 0, .065, .065, .17).rotation.z = Math.PI / 2; ring(g, knot, 0, 0, 0, .066, .012).rotation.y = Math.PI / 2 }
    })
    const c = charm(all, .38, { len: .38 })
    orb(c, bead, 0, -.1, 0, .09)
    for (let k = -2; k <= 2; k++) tube(c, [v3(0, -.16, 0), v3(k * .045, -.42, 0)], .018, paint('#d9483f', 10, .15))
  },
  ruff(all) {
    const soft = fluff('#fdfbf7'), shade = fluff('#e8ece8', .12)
    beads(all, .14, 36, (g, i) => { for (let k = 0; k < 3; k++) orb(g, (i + k) % 3 ? soft : shade, Math.sin(i * 3 + k * 2) * .06, Math.cos(i * 2 + k * 4) * .06, k * .05, .11 - k * .012) })
    for (const s of [-1, 1]) { const c = charm(all, .14, { len: .35, stiff: 18 }); tube(c, [v3(s * .08, 0, .1), v3(s * .2, -.3, .14)], .02, shade); orb(c, soft, s * .21, -.38, .14, .12) }
  },
  stars(all) {
    const gold = metal('#ffd166'), lit = gloss('#fff2a8', .6)
    around_neck(all, gold, .3, .018)
    beads(all, .3, 18, (g, i) => slab(g, star(i % 2 ? .065 : .11, i % 2 ? .03 : .05), .025, i % 2 ? gold : lit, 0, 0, .03))
    effect(all, { kind: 'spark', colors: ['#ffd166', '#ffffff'], count: 14, size: .17, from: [0, 1.4, 1.15], spread: [.85, .28, .1], drift: [0, .12, 0] })
  },
  headset(all) {
    const hard = gloss('#2a3a35'), pad = paint('#daf1de', 20, .15), lamp = glow('#6fffd0')
    tube(all, Array.from({ length: 13 }, (_, i) => neckline(0, .14 + i / 12 * .72, .04)), .065, hard)
    for (const s of [-1, 1]) {
      const g = group(all, s * .5, 1.52, .98)
      g.rotation.y = s * .45
      cyl(g, hard, 0, 0, 0, .23, .23, .16).rotation.x = Math.PI / 2
      ring(g, pad, 0, 0, -.08, .19, .06)
      ring(g, lamp, 0, 0, .09, .13, .022)
    }
    effect(all, { kind: 'note', colors: ['#235347', '#e8456b'], count: 5, size: .2, life: 2.4, from: [0, 1.5, 1.2], spread: [.8, .1, .05], drift: [0, .3, .05], wobble: .2 })
  },
}
