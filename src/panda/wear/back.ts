// Twenty things to carry, in the chest's bind coordinates. The panda's back is near z -1.
import { CatmullRomCurve3, PlaneGeometry, type MeshPhongMaterial, type Object3D } from 'three'
import { effect } from './effects'
import { surface } from './form'
import { clear, cloth, cone, curved, cyl, feather, flat, Group, gloss, group, hang, lathe, live, Mesh, metal, orb, outline, paint, put, ring, slab, star, stitch, tube, v3, webbing, type Vector3, leather, wood, straw } from './kit'

const strap = (all: Group, m: MeshPhongMaterial) => {
  const g = group(all), thread = paint('#f4ead2', 20, .3)
  g.userData.strap = true
  for (const s of [-1, 1]) {
    // from the top of the pack, over the shoulder, down the chest, under the arm and back again
    webbing(g, [v3(s * .3, 1.55, -1.1), v3(s * .6, 1.82, -.5), v3(s * .7, 1.8, .2), v3(s * .74, 1.45, .7), v3(s * .82, 1.05, .6), v3(s * 1, .82, .1), v3(s * .8, .72, -.6), v3(s * .35, .72, -1.1)], .16, .085, m, thread)
    ring(g, metal('#c9d0d4'), s * .8, 1.3, .72, .085, .018).rotation.set(-.1, s * .75, 0)
  }
}
const box = (w: number, h: number, r: number) => curved([[-w + r, -h], [w - r, -h], [w, -h + r], [w, h - r], [w - r, h], [-w + r, h], [-w, h - r], [-w, -h + r]], 48)

/** A pair of wings that beat; `shape` is the right-hand one, the left is its mirror. */
function wings(all: Group, speed: number, beat: number, draw: (wing: Group, side: number) => void) {
  for (const s of [-1, 1]) {
    const hinge = group(all, s * .18, 1.5, -1.08)
    live(hinge, t => { hinge.rotation.y = s * (.25 + Math.sin(t * speed) * beat) })
    draw(hinge, s)
  }
}
function membrane(wing: Object3D, s: number, points: [number, number][], film: MeshPhongMaterial, vein: MeshPhongMaterial, z = 0) {
  const edge = new CatmullRomCurve3(points.map(([x, y]) => v3(s * x, y, 0)), true).getPoints(64)
  flat(wing as Group, outline(edge.map(p => [p.x, p.y])), film, 0, 0, z)
  tube(wing, edge, .022, vein, true)
  return edge
}
const veins = (wing: Object3D, edge: Vector3[], vein: MeshPhongMaterial, ks: number[]) => {
  for (const k of ks) tube(wing, [v3(), edge[Math.floor(k * 64)]!.clone().multiplyScalar(.86)], .012, vein)
}
const thruster = (all: Object3D, x: number, y: number, z: number) =>
  effect(all, { kind: 'dot', colors: ['#ffd166', '#ff7a29', '#fff6c8', '#ff4d3d'], count: 22, size: .24, life: .55, from: [x, y, z], spread: [.07, .03, .07], drift: [0, -1.4, -.2], wobble: .05 })

export const backs: Record<string, (all: Group) => void> = {
  backpack(all) {
    const canvas = cloth('#e8804a', .08), dark = cloth('#c65f30', .08), cream = cloth('#ffe9c9', .12), buckle = metal('#ffd166')
    const thread = paint('#fff0d8', 20, .3), zip = metal('#d9dfe3')
    const seam = (w: number, h: number, r: number, y: number, z: number) => stitch(all, [v3(-w + r, y - h, z), v3(w - r, y - h, z), v3(w, y - h + r, z), v3(w, y + h - r, z), v3(w - r, y + h, z), v3(-w + r, y + h, z), v3(-w, y + h - r, z), v3(-w, y - h + r, z)], thread, true, .06, .01)
    seam(.49, .54, .22, 1.1, -1.5); seam(.34, .2, .12, .87, -1.665); seam(.39, .15, .1, 1.53, -1.55)
    stitch(all, [v3(-.34, 1.1, -1.665), v3(0, 1.12, -1.665), v3(.34, 1.1, -1.665)], zip, false, .03, .022)
    const pull = hang(group(all, .34, 1.1, -1.68), { len: .14, stiff: 30 }); slab(pull, outline([[-.025, 0], [.025, 0], [.04, -.13], [-.04, -.13]]), .015, zip)
    slab(all, box(.55, .6, .26), .28, canvas, 0, 1.1, -1.24, .12)
    slab(all, box(.4, .25, .14), .12, dark, 0, .87, -1.54, .07)
    slab(all, box(.45, .2, .12), .08, cream, 0, 1.53, -1.47, .05)
    tube(all, [v3(-.17, 1.75, -1.22), v3(0, 1.93, -1.24), v3(.17, 1.75, -1.22)], .045, dark)
    for (const s of [-1, 1]) orb(all, buckle, s * .22, 1.4, -1.57, .055, .075, .03)
    const c = hang(group(all, .48, 1.2, -1.45), { len: .3, stiff: 18, damp: 2 })
    tube(c, [v3(), v3(.04, -.2, 0)], .012, dark)
    slab(c, star(.12, .055), .04, buckle, .05, -.3, 0)
    strap(all, dark)
  },
  wings(all) {
    const film = clear('#8fe0b4', .78, .3), inner = clear('#ffdc6e', .85, .35), vein = paint('#ffffff', 40, .6)
    wings(all, 3.4, .22, (w, s) => {
      const a = membrane(w, s, [[0, 0], [.55, .95], [1.45, 1.25], [1.95, .9], [1.7, .25], [.9, -.05]], film, vein)
      const b = membrane(w, s, [[0, -.08], [.85, -.2], [1.4, -.65], [1.15, -1.08], [.6, -.9]], inner, vein, -.01)
      veins(w, a, vein, [.2, .34, .5]); veins(w, b, vein, [.3, .5])
    })
    effect(all, { kind: 'spark', colors: ['#fff2a8', '#b8ffd8', '#ffffff'], count: 18, size: .18, from: [0, 1.6, -1.2], spread: [1.8, .9, .2], drift: [0, -.2, 0] })
  },
  cape(all) {
    const red = cloth('#c23a4b', .16), gold = metal('#ffc53d')
    const sheet = new PlaneGeometry(1, 1, 24, 24), pos = sheet.getAttribute('position')
    const rest = Array.from({ length: pos.count }, (_, i) => [pos.getX(i) * 2, .5 - pos.getY(i)] as const)
    const mesh = put(all, new Mesh(sheet, red))
    let last: number | undefined, lag = 0, pull = 0
    live(mesh, (t, dt) => {
      // the hem trails behind when he is lifted or dropped
      const y = mesh.matrixWorld.elements[13]!
      const speed = last === undefined || !dt ? 0 : (y - last) / dt
      last = y
      for (let left = Math.min(dt, .08); left > 0; left -= .016) { pull += ((-speed * .2 - lag) * 40 - pull * 6) * .016; lag += pull * .016 }
      rest.forEach(([u, v], i) => {
        const fold = Math.sin(u * 9) * .07 * v + Math.sin(t * 2.2 + v * 4 + u * 2) * .06 * v, air = Math.max(-.5, Math.min(.7, lag)) * v * v
        pos.setXYZ(i, u * (.78 + .6 * v), 1.72 - v * 1.75 + u * u * .06 + air * .8, -.86 - Math.sin(v * 1.9) * .46 + u * u * (.34 - .1 * v) + fold - Math.abs(air) * .6)
      })
      pos.needsUpdate = true
      sheet.computeVertexNormals()
    })
    mesh.frustumCulled = false
    for (const s of [-1, 1]) {
      tube(all, [v3(s * .78, 1.72, -.5), v3(s * .83, 1.74, .25), v3(s * .55, 1.6, .85), v3(s * .1, 1.5, 1.05)], .05, red)
      orb(all, gold, s * .55, 1.6, .9, .11, .11, .06)
    }
    tube(all, [v3(-.1, 1.5, 1.05), v3(0, 1.44, 1.08), v3(.1, 1.5, 1.05)], .025, gold)
  },
  angel(all) {
    const white = paint('#fbfbf8', 22, .3), cream = paint('#eaf1fb', 22, .28), quill = paint('#d6d9d4', 40, .2)
    wings(all, 2.6, .26, (w, s) => {
      // three rows: long flight feathers behind, shorter and denser ones in front
      for (const [n, reach, len, lift, z, m] of [[13, 1.85, 1.15, .22, 0, white], [12, 1.55, .72, .24, .06, cream], [11, 1.2, .42, .24, .12, white]] as const)
        for (let i = 0; i < n; i++) {
          const k = i / (n - 1), y = lift + Math.sin(k * 2.3) * .62 - k * k * .18
          feather(w, m, quill, len * (.55 + .45 * Math.sin(k * 2.2 + .5)), .25, s * (.12 + k * reach), y, z - i * .002).rotation.z = Math.PI + s * (.12 + k * k * 1.25)
        }
      tube(w, [v3(0, .12, .14), v3(s * .55, .66, .15), v3(s * 1.25, .92, .12), v3(s * 1.95, .64, .04)], .085, white)
    })
    effect(all, { kind: 'dot', colors: ['#ffffff', '#fff2c0'], count: 16, size: .13, life: 3, from: [0, 1.8, -1.2], spread: [1.9, .6, .3], drift: [0, -.35, 0], wobble: .2 })
  },
  bat(all) {
    const skin = cloth('#41364a', .2), bone = paint('#2a2233', 30, .15)
    wings(all, 4.2, .34, (w, s) => {
      const edge = [[0, .1], [.7, .9], [1.5, 1.05], [2.05, .7], [1.75, .45], [1.85, -.05], [1.35, .12], [1.2, -.45], [.75, -.08], [.45, -.55], [.15, -.15]] as [number, number][]
      flat(w, outline(edge.map(([x, y]) => [s * x, y])), skin)
      tube(w, [v3(0, .1, .02), v3(s * .7, .9, .02), v3(s * 1.5, 1.05, .02), v3(s * 2.05, .7, .02)], .045, bone)
      for (const [x, y] of [[1.85, -.05], [1.2, -.45], [.45, -.55]] as const) tube(w, [v3(s * .7, .9, .02), v3(s * x, y, .02)], .024, bone)
      cone(w, bone, s * .72, 1.0, .02, .05, .18, 8)
    })
  },
  dragon(all) {
    const film = cloth('#3f9d68', .2), belly = cloth('#ffcf5c', .22), bone = paint('#24603f', 40, .12)
    wings(all, 2.8, .3, (w, s) => {
      const a = membrane(w, s, [[0, .1], [.5, 1.0], [1.3, 1.45], [2.0, 1.25], [1.65, .85], [1.95, .45], [1.4, .35], [1.45, -.15], [.85, .02], [.55, -.45]], film, bone)
      veins(w, a, bone, [.2, .38, .56, .74])
      membrane(w, s, [[.05, .05], [.45, .55], [.95, .6], [.7, .15], [.35, -.15]], belly, bone, .02)
    })
    for (let i = 0; i < 6; i++) cone(all, paint('#ffcf5c', 50, .2), 0, 1.75 - i * .27, -.98 - Math.sin(i / 5 * 2.4) * .2, .11, .24, 4).rotation.x = -Math.PI / 2 + .5 - i * .18
    thruster(all, 0, .35, -1.3)
  },
  monarch(all) {
    const orange = cloth('#f59222', .3), gold = cloth('#ffc04d', .34), black = paint('#1c1612', 30), white = paint('#ffffff', 20, .6), blue = cloth('#3f9fe0', .3), sky = cloth('#8fd4ff', .4)
    wings(all, 3, .42, (w, s) => {
      for (const [points, fill, core, ks, z] of [
        [[[0, 0], [.4, .95], [1.3, 1.4], [1.95, 1.05], [1.5, .2], [.7, -.05]], orange, gold, [.18, .3, .42, .54, .66], 0],
        [[[0, -.1], [.9, -.15], [1.45, -.6], [1.05, -1.15], [.5, -.95]], blue, sky, [.25, .4, .55, .7], -.03],
      ] as const) {
        const a = membrane(w, s, points.map(p => [p[0], p[1]]), black, black, z)
        const mx = a.reduce((t, p) => t + p.x, 0) / a.length, my = a.reduce((t, p) => t + p.y, 0) / a.length
        for (const face of [-1, 1]) {
          // cells sit inside the black margin, with a paler heart, on both sides of the wing
          for (const [k, m, lift] of [[.8, fill, .008], [.45, core, .014]] as const)
            flat(w as Group, outline(a.map(p => [(mx + (p.x - mx) * k) * (k < .5 ? .85 : 1), (my + (p.y - my) * k) * (k < .5 ? .85 : 1)])), m, 0, 0, z + face * lift)
          for (const k of ks) tube(w, [v3(0, z * 2, z + face * .02), v3(mx * .55, my * .55 + .04, z + face * .022), v3(a[Math.floor(k * 64)]!.x * .97, a[Math.floor(k * 64)]!.y * .97, z + face * .02)], .013, black)
          for (let i = 6; i < 60; i += 3) orb(w, white, mx + (a[i]!.x - mx) * .9, my + (a[i]!.y - my) * .9, z + face * .016, .026, .026, .008)
        }
      }
      orb(w, black, s * .05, .02, 0, .1, .34, .08)
      tube(w, [v3(s * .02, .3, 0), v3(s * .16, .66, 0), v3(s * .3, .8, 0)], .012, black)
      orb(w, black, s * .3, .8, 0, .035)
    })
    effect(all, { kind: 'dot', colors: ['#ffb347', '#7fd0ff'], count: 14, size: .12, from: [0, 1.5, -1.3], spread: [1.7, .9, .2], drift: [0, -.15, 0], wobble: .25 })
  },
  jetpack(all) {
    const red = gloss('#e0483f', .12), steel = metal('#c3ccd2'), dark = paint('#26332f', 30)
    slab(all, box(.3, .42, .1), .2, dark, 0, 1.15, -1.18, .05)
    for (const s of [-1, 1]) {
      cyl(all, red, s * .42, 1.15, -1.35, .25, .25, .85)
      orb(all, red, s * .42, 1.58, -1.35, .25, .2, .25)
      cone(all, steel, s * .42, .62, -1.35, .24, .24).rotation.x = Math.PI
      for (const y of [1.45, .82]) ring(all, steel, s * .42, y, -1.35, .255, .028, true)
      thruster(all, s * .42, .45, -1.35)
    }
    orb(all, gloss('#6fe0ff', .7), 0, 1.35, -1.34, .1, .1, .04)
    strap(all, dark)
  },
  balloons(all) {
    const string = paint('#9aa8a2', 10, .2)
    ;([['#e8456b', -.75, 3.55], ['#ffbd2e', .1, 4.0], ['#3fb6e8', .8, 3.5]] as const).forEach(([color, x, y], i) => {
      const from = v3(x * .2, 1.45, -1.05), to = v3(x * 1.7, y, -.9 - i * .1), span = to.clone().sub(from), len = span.length()
      const g = hang(group(all, from.x, from.y, from.z), { rest: [span.x, span.y, span.z], len, stiff: 7, damp: 1.4, weight: -.7, max: .55 })
      tube(g, [v3(), span.clone().multiplyScalar(.5).add(v3(.07, 0, 0)), span], .012, string)
      const b = group(g, span.x, span.y, span.z), skin = gloss(color, .2)
      orb(b, skin, 0, .34, 0, .34, .42, .34)
      cone(b, skin, 0, -.08, 0, .07, .1, 12)
      orb(b, paint('#ffffff', 10, .8), -.13, .5, .28, .05, .09, .02)
    })
    orb(all, paint('#ffd166'), 0, 1.45, -1.05, .09)
  },
  guitar(all) {
    const g = group(all, 0, 1.2, -1.22)
    g.rotation.z = -.62
    const body = wood('#d98a3d', .1), dark = wood('#5a3216'), steel = metal('#e8e8ee')
    slab(g, curved([[0, -.95], [.55, -.8], [.58, -.38], [.3, -.14], [.42, .18], [.3, .4], [0, .45], [-.3, .4], [-.42, .18], [-.3, -.14], [-.58, -.38], [-.55, -.8]]), .2, body, 0, 0, 0, .05)
    for (let i = 0; i < 12; i++) slab(g, box(.075, .007, .003), .02, steel, 0, .46 + i * .095, -.055)
    slab(g, box(.075, .62, .03), .08, dark, 0, .98, 0)
    slab(g, box(.15, .19, .05), .09, dark, 0, 1.76, 0)
    const hole = group(g, 0, -.15, -.17); ring(hole, dark, 0, 0, 0, .14, .03)
    slab(g, box(.16, .04, .02), .04, dark, 0, -.6, -.17)
    for (const x of [-.045, -.015, .015, .045]) tube(g, [v3(x, -.6, -.2), v3(x, 1.6, -.1)], .006, steel)
    for (const s of [-1, 1]) for (const y of [1.66, 1.8, 1.92]) orb(g, steel, s * .18, y, 0, .04, .03, .03)
    strap(all, paint('#2f5b4a'))
    effect(all, { kind: 'note', colors: ['#235347', '#e8456b', '#3b82f6'], count: 8, size: .25, life: 2.6, from: [.6, 2, -1], spread: [1.2, .3, .2], drift: [0, .4, 0], wobble: .25 })
  },
  surfboard(all) {
    const g = group(all, .1, 1.35, -1.28)
    g.rotation.z = -.3
    const board: [number, number][] = [[0, 1.85], [.38, 1.3], [.52, .3], [.46, -.8], [.22, -1.35], [-.22, -1.35], [-.46, -.8], [-.52, .3], [-.38, 1.3]]
    slab(g, curved(board), .09, wood('#fbf0d4', .15), 0, 0, 0, .04)
    slab(g, box(.085, 1.4, .08), .02, gloss('#1fb0a0', .25), 0, .15, -.1)
    for (const s of [-1, 1]) slab(g, box(.035, 1.0, .03), .02, gloss('#ff7a4d', .25), s * .2, .1, -.1)
    for (const [x, y] of [[0, .95], [0, -.45]] as const) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; orb(g, paint('#ffd166', 30, .3), x + Math.cos(a) * .1, y + Math.sin(a) * .1, -.13, .075, .075, .02) }
    strap(all, paint('#1f6f8b'))
  },
  quiver(all) {
    const g = group(all, .15, 1.25, -1.22)
    g.rotation.z = -.55
    const hide = leather('#8a5a35'), band = metal('#d9a441'), shaft = wood('#c9a06a')
    cyl(g, hide, 0, -.05, 0, .25, .18, 1.15)
    for (const a of [-.5, .5]) stitch(g, [v3(Math.sin(a) * .2, -.55, -Math.cos(a) * .2), v3(Math.sin(a) * .27, .45, -Math.cos(a) * .27)], paint('#f0d9a8', 20, .25), false, .08, .012)
    for (const y of [.5, -.5]) ring(g, band, 0, y, 0, y > 0 ? .255 : .2, .035, true)
    ;['#e8456b', '#3fb6e8', '#ffd166', '#6fd6a5', '#ff9f5e'].forEach((c, i) => {
      const a = hang(group(g, (i - 2) * .08, .5, Math.sin(i * 2) * .1), { rest: [(i - 2) * .12, 1, 0], len: .5, stiff: 120, weight: .3 })
      tube(a, [v3(), v3((i - 2) * .06, .5 + (i % 2) * .08, 0)], .018, shaft)
      for (const s of [-1, 1]) orb(a, paint(c, 20, .2), (i - 2) * .06 + s * .045, .5 + (i % 2) * .08, 0, .045, .15, .015).rotation.z = s * -.3
    })
    strap(all, hide)
  },
  turtle(all) {
    const shell = leather('#4f8f4a', .1), plate = leather('#8cc063', .12), rimm = wood('#e8c56a', .15), g = group(all, 0, 1.1, -1.0)
    const centres = [[0, 0]]
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 2; centres.push([Math.cos(a) * .48, Math.sin(a) * .48]) }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; centres.push([Math.cos(a) * .9, Math.sin(a) * .9]) }
    // height of the dome at (x, y), with each scute raised between its seams
    const dome = (x: number, y: number) => {
      const d = centres.map(([cx, cy]) => Math.hypot(x - cx!, y - cy!)).sort((a, b) => a - b)
      const seam = Math.min(1, (d[1]! - d[0]!) / .13)
      return -.14 - .5 * Math.sqrt(Math.max(0, 1 - x * x - y * y)) - .07 * Math.sin(seam * Math.PI / 2) ** .6 * Math.min(1, (1 - x * x - y * y) * 4)
    }
    const skin = (u: number, v: number) => { const a = -u * Math.PI * 2, r = v; return v3(Math.sin(a) * r * .9, Math.cos(a) * r * .95, dome(Math.sin(a) * r, Math.cos(a) * r)) }
    surface(g, shell, 144, 60, skin, true)
    for (const [i, [cx, cy]] of centres.slice(0, 7).entries()) orb(g, plate, cx! * .9, cy! * .95, dome(cx!, cy!) + .012, i ? .09 : .12, i ? .09 : .12, .02)
    tube(g, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return v3(Math.sin(a) * .92, Math.cos(a) * .97, -.14) }), .1, rimm, true)
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2; tube(g, [v3(Math.sin(a) * .84, Math.cos(a) * .89, -.24), v3(Math.sin(a) * 1.0, Math.cos(a) * 1.05, -.16)], .016, shell) }
    strap(all, paint('#2f5b4a'))
  },
  basket(all) {
    const weave = straw('#c79a5b', .1), dark = wood('#9a7038'), bamboo = wood('#8fce58', .12), leaf = paint('#5fae45', 30, .15), g = group(all, 0, 1.05, -1.42)
    cyl(g, weave, 0, 0, 0, .52, .38, .9, true)
    cyl(g, dark, 0, -.45, 0, .38, .38, .04)
    for (let i = 0; i < 5; i++) ring(g, dark, 0, -.4 + i * .2, 0, .39 + i * .032, .03, true)
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; tube(g, [v3(Math.sin(a) * .39, -.45, Math.cos(a) * .39), v3(Math.sin(a) * .53, .46, Math.cos(a) * .53)], .022, dark) }
    for (const [x, z, h, lean] of [[-.22, 0, 1.25, .18], [.05, -.12, 1.55, -.04], [.26, .08, 1.1, -.22]] as const) {
      const s = hang(group(g, x, -.1, z), { rest: [lean, 1, 0], len: h * .7, stiff: 110, weight: .3, max: .3 })
      tube(s, [v3(), v3(lean * h, h, 0)], .07, bamboo)
      for (const k of [.45, .75]) ring(s, dark, lean * h * k, h * k, 0, .075, .016, true)
      for (const d of [-1, 1]) orb(s, leaf, lean * h + d * .17, h + .02, 0, .2, .06, .025).rotation.z = d * .5
    }
    strap(all, dark)
  },
  parasol(all) {
    const g = hang(group(all, .35, 1.1, -1.1), { rest: [.4, 1, -.15], len: 1.7, stiff: 90, weight: .2, max: .25 })
    const dir = v3(.4, 1, -.15).normalize(), top = group(g, dir.x * 2.3, dir.y * 2.3, dir.z * 2.3)
    top.quaternion.setFromUnitVectors(v3(0, 1, 0), dir)
    tube(g, [v3(0, -.3, 0), v3(dir.x * 2.3, dir.y * 2.3, dir.z * 2.3)], .035, paint('#7a5230'))
    const spin = live(group(top), t => { spin.rotation.y = t * .6 })
    const a = cloth('#ff7a9c', .2), b = cloth('#fff4e6', .25)
    for (let i = 0; i < 10; i++) {
      const wedge = put(spin, new Mesh(new PlaneGeometry(1, 1, 1, 6), i % 2 ? a : b))
      const pos = wedge.geometry.getAttribute('position')
      for (let v = 0; v < pos.count; v++) {
        const u = pos.getX(v) + .5, k = .5 - pos.getY(v), ang = (i + u) / 10 * Math.PI * 2, r = k * 1.05
        pos.setXYZ(v, Math.sin(ang) * r, -k * k * .42, Math.cos(ang) * r)
      }
      wedge.geometry.computeVertexNormals()
      tube(spin, [0, .25, .5, .75, 1].map(k => { const ang = i / 10 * Math.PI * 2; return v3(Math.sin(ang) * k * 1.05, -k * k * .42 + .012, Math.cos(ang) * k * 1.05) }), .013, paint('#b8456a'))
    }
    orb(top, paint('#ffd166', 50, .2), 0, .06, 0, .07)
    effect(all, { kind: 'leaf', colors: ['#ffb3c7', '#ffd5e0'], count: 10, size: .14, life: 3.4, from: [.9, 3.6, -.9], spread: [1.3, .2, .5], drift: [-.15, -.6, 0], wobble: .3 })
  },
  kite(all) {
    const g = hang(group(all, .3, 1.5, -1.05), { rest: [.7, 1, -.2], len: 2.1, stiff: 6, damp: 1.2, weight: -.6, max: .6 })
    const tip = v3(.7, 1, -.2).normalize().multiplyScalar(2.3)
    tube(g, [v3(), tip.clone().multiplyScalar(.55).add(v3(.2, -.1, 0)), tip], .01, paint('#8a9a92', 10, .2))
    const k = group(g, tip.x, tip.y, tip.z)
    live(k, t => { k.rotation.z = -.4 + Math.sin(t * 1.7) * .14 })
    const colors = ['#e8456b', '#ffd166', '#3fb6e8', '#6fd6a5'].map(c => cloth(c, .25))
    ;([[[0, .6], [.42, 0]], [[.42, 0], [0, -.55]], [[0, -.55], [-.42, 0]], [[-.42, 0], [0, .6]]] as const).forEach(([a, b], i) => flat(k, outline([[0, 0], [...a], [...b]]), colors[i]!))
    tube(k, [v3(0, .6, .01), v3(0, -.55, .01)], .012, paint('#7a5230'))
    tube(k, [v3(-.42, 0, .01), v3(.42, 0, .01)], .012, paint('#7a5230'))
    tube(k, [v3(0, -.55, 0), v3(.12, -.85, 0), v3(-.08, -1.1, 0), v3(.08, -1.35, 0)], .009, paint('#8a9a92'))
    for (const [x, y, i] of [[.1, -.82, 0], [-.07, -1.08, 2], [.07, -1.33, 1]] as const) for (const s of [-1, 1]) cone(k, colors[i]!, x + s * .06, y, 0, .05, .11, 8).rotation.z = s * Math.PI / 2
  },
  rocket(all) {
    const white = gloss('#f4f6f8', .15), red = gloss('#e0483f', .15), g = group(all, 0, 1.15, -1.45)
    lathe(g, white, [[.24, -.56], [.31, -.44], [.36, -.15], [.37, .12], [.34, .42], [.3, .56]])
    lathe(g, red, [[.3, .56], [.24, .72], [.16, .88], [.07, 1.02], [0, 1.08]])
    for (const [y, r] of [[.56, .3], [-.44, .312]] as const) ring(g, metal('#c3ccd2'), 0, y, 0, r, .024, true)
    cyl(g, metal('#aab4ba'), 0, -.64, 0, .24, .3, .2, true)
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, f = group(g, Math.sin(a) * .32, -.4, Math.cos(a) * .32); f.rotation.y = a - Math.PI / 2; slab(f, curved([[0, .22], [.2, .02], [.34, -.22], [.37, -.46], [.24, -.36], [.1, -.28], [0, -.2]]), .05, red) }
    const port = group(g, 0, .18, -.345); ring(port, metal('#ffc53d'), 0, 0, 0, .15, .032); orb(port, clear('#8fe3ff', .9, .4), 0, 0, 0, .14, .14, .05)
    thruster(all, 0, .4, -1.45)
    strap(all, paint('#26332f'))
  },
  randoseru(all) {
    const hide = leather('#b32e3c', .12), dark = leather('#8c1f2d'), gold = metal('#ffd166')
    slab(all, box(.6, .62, .12), .42, hide, 0, 1.08, -1.32, .07)
    slab(all, curved([[-.62, .55], [0, .7], [.62, .55], [.6, -.2], [.4, -.42], [-.4, -.42], [-.6, -.2]]), .06, dark, 0, 1.2, -1.66, .03)
    for (const s of [-1, 1]) tube(all, [v3(s * .5, 1.7, -1.72), v3(s * .5, .86, -1.73)], .012, paint('#ffd9c0', 10, .3))
    slab(all, box(.1, .06, .02), .05, gold, 0, .82, -1.73)
    stitch(all, [v3(-.53, 1.68, -1.725), v3(0, 1.82, -1.725), v3(.53, 1.68, -1.725), v3(.52, 1.05, -1.725), v3(.34, .86, -1.725), v3(-.34, .86, -1.725), v3(-.52, 1.05, -1.725)], paint('#ffd9c0', 20, .3), true, .065, .01)
    const c = hang(group(all, -.66, 1.0, -1.4), { len: .28, stiff: 18, damp: 2 })
    orb(c, paint('#fdfbf7', 6, .25), 0, -.22, 0, .15)
    for (const s of [-1, 1]) orb(c, paint('#1c2624'), s * .1, -.1, -.02, .055)
    strap(all, dark)
  },
  fairy(all) {
    const glass = clear('#cfeaff', .5, .35), cork = paint('#b98a55'), g = group(all, 0, 1.15, -1.35)
    orb(g, glass, 0, 0, 0, .45, .5, .4)
    cyl(g, glass, 0, .5, 0, .2, .26, .18)
    cyl(g, cork, 0, .66, 0, .21, .19, .16)
    ring(g, metal('#ffc53d'), 0, .46, 0, .25, .03, true)
    const spark = paint('#fff27a', 20, 1.5)
    for (const [x, y, z, r] of [[-.18, -.12, .3, .045], [.16, .08, .34, .035], [.02, -.26, .33, .03], [-.08, .22, .32, .025], [.24, -.18, .26, .025]] as const) {
      const fly = live(group(g, x, y, z), t => { fly.position.set(x + Math.sin(t * 1.3 + x * 20) * .05, y + Math.sin(t * 1.9 + y * 20) * .06, z) })
      orb(fly, spark, 0, 0, 0, r)
    }
    effect(g, { kind: 'dot', colors: ['#fff27a', '#b8ff8a', '#ffd166'], count: 14, size: .15, life: 2.2, from: [0, -.05, 0], spread: [.28, .3, .24], drift: [0, .06, 0], wobble: .18 })
    effect(all, { kind: 'spark', colors: ['#fff27a', '#ffffff'], count: 16, size: .16, life: 2.6, from: [0, 1.9, -1.2], spread: [1.5, .2, .4], drift: [0, .4, 0], wobble: .25 })
    strap(all, paint('#6b4a2c'))
  },
  swords(all) {
    const wrap = paint('#1d2b27', 20), red = paint('#c23a4b', 30, .2), gold = metal('#d9a441')
    for (const s of [-1, 1]) {
      const g = group(all, 0, 1.25, -1.15 - (s > 0 ? .07 : 0))
      g.rotation.z = s * .7
      cyl(g, wrap, 0, -.2, 0, .085, .085, 1.7, false, 12)
      for (const y of [-.95, .55]) ring(g, gold, 0, y, 0, .09, .03, true)
      cyl(g, gold, 0, .72, 0, .2, .2, .05)
      cyl(g, red, 0, 1.08, 0, .065, .065, .66, false, 12)
      for (let i = 0; i < 5; i++) ring(g, wrap, 0, .84 + i * .12, 0, .068, .014, true)
      orb(g, gold, 0, 1.44, 0, .09)
      const tassel = hang(group(g, 0, 1.46, 0), { len: .35, stiff: 16, damp: 2, max: 1.6 })
      for (const k of [-1, 0, 1]) tube(tassel, [v3(), v3(k * .05, -.34, 0)], .016, red)
    }
    strap(all, wrap)
  },
}
