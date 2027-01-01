// The New Year landscapes. Each is painted once on a 2D canvas, so it costs nothing after that.
export type Mood = 'day' | 'night' | 'dawn'

type G = CanvasRenderingContext2D
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

function fill(g: G, x: number, y: number, w: number, h: number, stops: [number, string][]) {
  const gradient = g.createLinearGradient(0, y, 0, y + h)
  for (const [at, color] of stops) gradient.addColorStop(at, color)
  g.fillStyle = gradient; g.fillRect(x, y, w, h)
}
function glow(g: G, x: number, y: number, r: number, color: string, alpha = 1) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, `rgba(${color},${alpha})`); gradient.addColorStop(1, `rgba(${color},0)`)
  g.fillStyle = gradient; g.fillRect(x - r, y - r, r * 2, r * 2)
}
/** A mountain line made by halving the gap and nudging the middle, again and again. */
function ridge(g: G, rnd: () => number, w: number, base: number, rough: number, floor: number, color: string) {
  let points = [base - rnd() * rough, base - rnd() * rough * 1.6, base - rnd() * rough]
  for (let n = 0, amp = rough * .7; n < 6; n++, amp *= .52) points = points.flatMap((y, i) => i === points.length - 1 ? [y] : [y, (y + points[i + 1]!) / 2 + (rnd() - .5) * amp])
  g.beginPath(); g.moveTo(0, floor)
  points.forEach((y, i) => g.lineTo((i / (points.length - 1)) * w, y))
  g.lineTo(w, floor); g.closePath(); g.fillStyle = color; g.fill()
}
/** Still water: the sky again, darker, broken into short strokes under the light. */
function water(g: G, rnd: () => number, w: number, top: number, h: number, stops: [number, string][], light: string, at: number) {
  fill(g, 0, top, w, h - top, stops)
  for (let y = top + 3, n = 0; y < h; y += 3 + n * .35, n++) {
    const spread = 10 + n * 5
    for (let k = 0; k < 5; k++) {
      const len = 6 + rnd() * (14 + n)
      g.fillStyle = `rgba(${light},${(.55 - n * .025) * rnd() + .08})`
      g.fillRect(at + (rnd() - .5) * spread * 2 - len / 2, y, len, 1.4)
    }
  }
}
function bamboo(g: G, x: number, h: number, height: number, lean: number, color: string) {
  // on a phone the stalks stay low, clear of the writing
  if (g.canvas.clientWidth < 520) { height *= .6; lean *= .5 }
  g.strokeStyle = g.fillStyle = color
  let px = x, py = h
  for (let y = h; y > h - height; y -= 34) {
    const nx = px + lean, ny = y - 32
    g.lineWidth = Math.max(2.5, 8 * (1 - (h - y) / height * .55)); g.lineCap = 'butt'
    g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke()
    if ((h - y) % 68 === 34 || y - 34 <= h - height) {
      const side = lean > 0 ? 1 : -1
      for (const [turn, len] of [[-.5, 34], [.15, 40], [.75, 28]] as const) {
        g.save(); g.translate(nx, ny); g.rotate(turn * side)
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(side * len * .5, -7, side * len, 3); g.quadraticCurveTo(side * len * .45, 4, 0, 0); g.fill()
        g.restore()
      }
    }
    px = nx; py = ny - 2
  }
}

function night(g: G, w: number, h: number, rnd: () => number) {
  const shore = h * .76
  fill(g, 0, 0, w, shore, [[0, '#030817'], [.45, '#0a1736'], [.8, '#1b2a52'], [1, '#4a3a5c']])
  // the milky way, then the stars over it
  g.save(); g.translate(w * .5, h * .2); g.rotate(-.38); g.scale(3.4, 1)
  for (let n = 0; n < 16; n++) glow(g, (rnd() - .5) * w * .35, (rnd() - .5) * 22, 18 + rnd() * 30, '140,160,230', .07)
  g.restore()
  for (let n = 0; n < w * h / 900; n++) {
    const bright = rnd() ** 6
    g.fillStyle = `rgba(${bright > .4 ? '255,236,200' : '215,228,255'},${.25 + rnd() * .5 + bright * .3})`
    g.fillRect(rnd() * w, rnd() ** 1.4 * shore * .9, .7 + bright * 1.8, .7 + bright * 1.8)
  }
  const mx = w * .84, my = h * .16, r = Math.max(14, Math.min(26, w * .035))
  glow(g, mx, my, r * 5, '190,205,255', .28)
  const face = g.createRadialGradient(mx - r * .35, my - r * .35, 0, mx, my, r)
  face.addColorStop(0, '#fffdf2'); face.addColorStop(1, '#d9d5bd')
  g.fillStyle = face; g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill()
  g.fillStyle = '#b9b59e55'
  for (const [dx, dy, s] of [[-.3, -.1, .24], [.25, .3, .18], [.3, -.35, .12], [-.1, .45, .1]] as const) { g.beginPath(); g.arc(mx + dx * r, my + dy * r, s * r, 0, 7); g.fill() }
  ridge(g, rnd, w, shore - h * .07, h * .12, shore, '#16213f')
  glow(g, w * .5, shore, w * .55, '255,170,90', .2)
  // two rows of towers with their windows lit
  for (const [tall, color, lit] of [[h * .2, '#0c1430', .28], [h * .13, '#050a1c', .4]] as const) {
    for (let x = -6; x < w;) {
      const bw = 14 + rnd() * 24, bh = tall * (.35 + rnd() * .75), top = shore - bh
      g.fillStyle = color; g.fillRect(x, top, bw, bh)
      if (rnd() > .82) g.fillRect(x + bw / 2 - 1, top - 10, 2, 10)
      for (let y = top + 4; y < shore - 4; y += 6) for (let k = x + 3; k < x + bw - 4; k += 5) if (rnd() < lit) { g.fillStyle = rnd() > .25 ? '#ffd58a' : '#a8d8ff'; g.globalAlpha = .45 + rnd() * .55; g.fillRect(k, y, 2, 3) }
      g.globalAlpha = 1
      x += bw + 1 + rnd() * 4
    }
  }
  water(g, rnd, w, shore, h, [[0, '#122044'], [1, '#02050f']], '255,200,130', w * .5)
  water(g, rnd, w, shore, h, [[0, '#0000'], [1, '#0000']], '190,205,255', mx)
}

function dawn(g: G, w: number, h: number, rnd: () => number) {
  const shore = h * .78, sx = w * .5, sy = h * .6
  fill(g, 0, 0, w, shore, [[0, '#27406f'], [.35, '#6b6a9c'], [.62, '#f0957a'], [.82, '#ffc277'], [1, '#ffe6b0']])
  for (let n = 0; n < 40; n++) { g.fillStyle = `rgba(255,255,255,${rnd() * .5})`; g.fillRect(rnd() * w, rnd() * h * .2, 1.2, 1.2) }
  glow(g, sx, sy, Math.max(w * .5, h), '255,224,150', .75)
  g.save(); g.translate(sx, sy)
  for (let n = 0; n < 13; n++) {
    const a = -Math.PI + (n + rnd() * .6) * Math.PI / 13, far = Math.max(w, h)
    g.fillStyle = 'rgba(255,238,190,.08)'; g.beginPath(); g.moveTo(0, 0)
    g.lineTo(Math.cos(a) * far, Math.sin(a) * far); g.lineTo(Math.cos(a + .08) * far, Math.sin(a + .08) * far); g.fill()
  }
  g.restore()
  // long thin clouds lit from below
  for (let n = 0; n < 9; n++) {
    const x = rnd() * w, y = h * (.14 + rnd() * .34)
    g.save(); g.translate(x, y); g.scale(5 + rnd() * 3, 1)
    for (let k = 0; k < 5; k++) { glow(g, (rnd() - .5) * 26, rnd() * 3, 7 + rnd() * 9, '255,190,150', .5); glow(g, (rnd() - .5) * 26, -3, 6 + rnd() * 7, '130,110,160', .34) }
    g.restore()
  }
  const r = Math.max(22, Math.min(46, w * .06))
  g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill()
  // nearer ridges are darker and warmer, with mist lying between them
  for (const [base, rough, color] of [[.66, .2, '#b98aa0'], [.7, .15, '#85678d'], [.74, .12, '#544a74'], [.79, .09, '#2b3558']] as const) {
    ridge(g, rnd, w, h * base, h * rough, shore, color)
    fill(g, 0, h * (base - .06), w, h * .1, [[0, '#ffd9b000'], [.7, '#ffd9b059'], [1, '#ffd9b000']])
  }
  g.strokeStyle = '#3a2b45'; g.lineWidth = 1.6; g.lineCap = 'round'
  for (let n = 0; n < 7; n++) {
    const x = w * (.62 + rnd() * .25), y = h * (.3 + rnd() * .14), s = 4 + rnd() * 5
    g.beginPath(); g.moveTo(x - s, y - s * .4); g.quadraticCurveTo(x - s * .4, y - s * .5, x, y); g.quadraticCurveTo(x + s * .4, y - s * .5, x + s, y - s * .4); g.stroke()
  }
  water(g, rnd, w, shore, h, [[0, '#d98f7c'], [.3, '#6d5a7e'], [1, '#141f3d']], '255,232,180', sx)
  for (const [x, tall, lean] of [[14, .72, 3], [40, .48, 4], [w - 16, .66, -3], [w - 46, .42, -5]] as const) bamboo(g, x, h, h * tall, lean, '#0d1a26')
}

function day(g: G, w: number, h: number, rnd: () => number) {
  const shore = h * .8
  fill(g, 0, 0, w, shore, [[0, '#4a0f22'], [.45, '#a02a35'], [.75, '#e8743c'], [1, '#ffc56b']])
  glow(g, w * .5, h * .66, w * .6, '255,210,120', .6)
  // paper lanterns drifting up into the evening
  for (let n = 0; n < 16; n++) {
    const x = rnd() * w, y = h * (.06 + rnd() * .5), s = 3 + rnd() ** 2 * 11
    glow(g, x, y, s * 3.4, '255,180,80', .42)
    g.fillStyle = '#ffd27a'; g.beginPath(); g.moveTo(x - s * .7, y - s); g.quadraticCurveTo(x, y - s * 1.35, x + s * .7, y - s); g.lineTo(x + s * .5, y + s * .8); g.lineTo(x - s * .5, y + s * .8); g.fill()
    g.fillStyle = '#c0442e'; g.fillRect(x - s * .5, y + s * .8, s, s * .2)
  }
  ridge(g, rnd, w, h * .7, h * .14, shore, '#8c2f3c')
  ridge(g, rnd, w, h * .77, h * .1, shore, '#541a30')
  water(g, rnd, w, shore, h, [[0, '#8c3040'], [1, '#22081a']], '255,214,140', w * .5)
  for (const [x, tall, lean] of [[14, .66, 3], [38, .44, 4], [w - 16, .7, -3], [w - 44, .46, -4]] as const) bamboo(g, x, h, h * tall, lean, '#1d0712')
}

export function paint(canvas: HTMLCanvasElement, mood: Mood) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (!w || !h) return
  const ratio = Math.min(devicePixelRatio || 1, 1.5)
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio)
  const g = canvas.getContext('2d')!
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  ;({ day, night, dawn })[mood](g, w, h, seeded(mood === 'night' ? 2027 : mood === 'dawn' ? 101 : 311))
}
