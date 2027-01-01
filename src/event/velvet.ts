// Red velvet and light strings, drawn from numbers so every bulb sits exactly on its wire.

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** Hanging velvet: uneven pleats, each lit on its crest and dark in its valley. */
export function velvet(canvas: HTMLCanvasElement, w: number, h: number, { pleat = 54, seed = 7, hem = true } = {}) {
  canvas.width = w; canvas.height = h
  const g = canvas.getContext('2d')!, rnd = seeded(seed)
  g.fillStyle = '#6d0715'; g.fillRect(0, 0, w, h)
  for (let x = -pleat * .3; x < w;) {
    const wide = pleat * (.7 + rnd() * .65)
    const fold = g.createLinearGradient(x, 0, x + wide, 0)
    fold.addColorStop(0, '#23010a'); fold.addColorStop(.22, '#5d0512'); fold.addColorStop(.44, '#b3142a'); fold.addColorStop(.52, '#e03a4a'); fold.addColorStop(.62, '#a80f26'); fold.addColorStop(.85, '#4b030e'); fold.addColorStop(1, '#23010a')
    g.fillStyle = fold; g.fillRect(x, 0, wide + 1, h)
    x += wide
  }
  const shade = g.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, '#000000b0'); shade.addColorStop(.16, '#00000010'); shade.addColorStop(.55, '#ff6a4a14'); shade.addColorStop(1, '#00000085')
  g.fillStyle = shade; g.fillRect(0, 0, w, h)
  if (!hem) return
  const band = Math.max(5, h * .012), top = h - band * 4.2
  const gold = g.createLinearGradient(0, top, 0, top + band)
  gold.addColorStop(0, '#fff0b8'); gold.addColorStop(.45, '#e2ab3f'); gold.addColorStop(1, '#8a5c12')
  g.fillStyle = gold; g.fillRect(0, top, w, band)
  for (let x = 1; x < w; x += 5) {
    g.fillStyle = x % 10 < 5 ? '#f6cd68' : '#b98525'
    g.fillRect(x, top + band, 3, band * (2.2 + rnd() * .8))
  }
}

/** The swag across the top of a stage: drooping loops of cloth with a gold fringe. */
export function valance(canvas: HTMLCanvasElement, w: number, h: number) {
  const ratio = Math.min(devicePixelRatio || 1, 1.5)
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio)
  const g = canvas.getContext('2d')!
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  const loops = Math.max(2, Math.round(w / 190)), span = w / loops, mid = h * .5, sag = h * .82
  const edge = (i: number) => { g.beginPath(); g.moveTo(i * span, 0); g.lineTo(i * span, mid * .55); g.quadraticCurveTo((i + .5) * span, sag * 1.25, (i + 1) * span, mid * .55); g.lineTo((i + 1) * span, 0); g.closePath() }
  for (let i = 0; i < loops; i++) {
    edge(i)
    const cloth = g.createLinearGradient(0, 0, 0, sag)
    cloth.addColorStop(0, '#3d020c'); cloth.addColorStop(.5, '#a30f25'); cloth.addColorStop(1, '#5a0411')
    g.fillStyle = cloth; g.fill()
    g.save(); g.clip()
    // creases follow the droop of the loop
    for (let k = 1; k <= 4; k++) {
      g.beginPath(); g.moveTo(i * span, k * 3); g.quadraticCurveTo((i + .5) * span, sag * 1.25 * (k / 5) + 6, (i + 1) * span, k * 3)
      g.lineWidth = 5; g.strokeStyle = k % 2 ? '#e23c4c66' : '#1d000766'; g.stroke()
    }
    g.restore()
    const droop = () => { g.beginPath(); g.moveTo(i * span, mid * .55); g.quadraticCurveTo((i + .5) * span, sag * 1.25, (i + 1) * span, mid * .55) }
    g.setLineDash([2, 3]); g.lineWidth = h * .14; g.strokeStyle = '#d9a23a'; g.translate(0, h * .06); droop(); g.stroke(); g.translate(0, -h * .06)
    g.setLineDash([]); g.lineWidth = 3; g.strokeStyle = '#ffe39a'; droop(); g.stroke()
  }
  for (let i = 0; i <= loops; i++) {
    const x = i * span, y = mid * .55
    const knob = g.createRadialGradient(x - 2, y - 2, 0, x, y, 8)
    knob.addColorStop(0, '#fff3c4'); knob.addColorStop(1, '#a8741c')
    g.fillStyle = knob; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill()
    g.strokeStyle = '#e2ab3f'; g.lineWidth = 1.5
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + k * 1.8, y + h * .42); g.stroke() }
  }
}

const url = (w: number, h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`

/** One length of string lights as a tile: the wire is a curve and each bulb is placed on it. */
function strand(w: number, sag: number, r: number) {
  const h = Math.ceil(sag + r * 5), at = (t: number) => [t * w, 2 + 4 * sag * t * (1 - t)] as const
  const bulbs = [.125, .375, .625, .875].map(at), colors = ['#ffcc3d', '#ff4f66', '#ff9f43', '#ffcc3d']
  let base = `<path d='M0 2Q${w / 2} ${2 + sag * 2} ${w} 2' fill='none' stroke='#8a6420' stroke-width='1.6'/>`
  const glow = ['', '']
  bulbs.forEach(([x, y], i) => {
    const cy = y + r * 1.9
    base += `<rect x='${x - r * .55}' y='${y - 1}' width='${r * 1.1}' height='${r}' rx='1' fill='#8a6420'/><ellipse cx='${x}' cy='${cy}' rx='${r}' ry='${r * 1.3}' fill='${colors[i]}'/><ellipse cx='${x - r * .3}' cy='${cy - r * .4}' rx='${r * .25}' ry='${r * .4}' fill='#fff' opacity='.8'/>`
    glow[i % 2] += `<circle cx='${x}' cy='${cy}' r='${r * 2.3}' fill='${colors[i]}' opacity='.38'/><ellipse cx='${x}' cy='${cy}' rx='${r * .6}' ry='${r * .8}' fill='#fff' opacity='.75'/>`
  })
  return { w, h, base: url(w, h, base), a: url(w, h, glow[0]!), b: url(w, h, glow[1]!) }
}

export function strings() {
  const root = document.documentElement.style, page = strand(150, 17, 4.6), card = strand(88, 8, 2.9)
  const vars: [string, string][] = [['--str', page.base], ['--str-a', page.a], ['--str-b', page.b], ['--mini', card.base], ['--mini-a', card.a], ['--mini-b', card.b]]
  vars.forEach(([k, v]) => root.setProperty(k, v))
  return () => vars.forEach(([k]) => root.removeProperty(k))
}
