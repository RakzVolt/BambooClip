import { edition, now } from './phase'
// A 2D-canvas fireworks show. Every spark is a small pre-drawn glow stamped along its path,
// and the loop stops completely while the sky is empty.
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: number; size: number; drag: number; g: number; trail: boolean; twinkle: boolean; tx?: number; ty?: number }
type Rocket = { x: number; y: number; vx: number; vy: number; fuse: number; kind: Kind; hue: number }
export type Kind = 'peony' | 'ring' | 'willow' | 'palm' | 'panda' | 'year'

// gold, rose, jade, ice, white, amber, violet
const HUES = ['#ffc94d', '#ff4f74', '#ff4d5e', '#59b8ff', '#eef4ff', '#ff8a2a', '#b98cff']
const GOLD = 0, WHITE = 4
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const any = () => Math.random() * HUES.length | 0

function stamp(color: string) {
  const c = document.createElement('canvas'); c.width = c.height = 32
  const g = c.getContext('2d')!, fade = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  fade.addColorStop(0, '#fff'); fade.addColorStop(.18, color); fade.addColorStop(.45, color + '55'); fade.addColorStop(1, color + '00')
  g.fillStyle = fade; g.fillRect(0, 0, 32, 32)
  return c
}
// where the sparks of a written shape end up, as points around 0,0
function shape(draw: (c: CanvasRenderingContext2D) => void, step: number) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 120
  const g = c.getContext('2d', { willReadFrequently: true })!
  draw(g)
  const data = g.getImageData(0, 0, 240, 120).data, out: [number, number][] = []
  for (let y = 0; y < 120; y += step) for (let x = 0; x < 240; x += step) if (data[(y * 240 + x) * 4 + 3]! > 128) out.push([x - 120, y - 60])
  return out
}
const written = () => shape(g => { g.font = "96px 'Dela Gothic One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(edition(now()).year), 120, 62, 230) }, 7)
const panda = () => shape(g => {
  const dot = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
  g.lineWidth = 5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(120, 66, 44, 0, 7); g.stroke()
  dot(82, 28, 17); dot(158, 28, 17); dot(103, 58, 12); dot(137, 58, 12); dot(120, 80, 7)
}, 7)

/** Draws into whatever size the canvas has on the page, so it works for a banner or the whole screen. */
export function fireworks(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!, stamps = HUES.map(stamp)
  const small = Math.min(innerWidth, innerHeight) < 700, weak = (navigator.hardwareConcurrency || 4) <= 4
  const CAP = small || weak ? 260 : 380, share = small || weak ? .5 : .65
  let sparks: Spark[] = [], rockets: Rocket[] = [], w = 0, h = 0, k = 1, raf = 0, last = 0, quietFor = 0, seen = true

  // sparks are soft, so a canvas smaller than the screen looks the same and costs far less
  const resize = () => {
    w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight
    const scale = Math.min(1, Math.sqrt((document.documentElement.dataset.lite === undefined ? 420_000 : 180_000) / (w * h)))
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    k = Math.max(.55, Math.min(1, Math.min(w, h) / 700))
  }
  resize()
  const sized = new ResizeObserver(resize), shown = new IntersectionObserver(([e]) => { seen = e!.isIntersecting })
  sized.observe(canvas); shown.observe(canvas)

  const add = (s: Spark) => { if (sparks.length < CAP) sparks.push(s) }
  const spark = (x: number, y: number, vx: number, vy: number, life: number, hue: number, size: number, more?: Partial<Spark>) =>
    add({ x, y, vx, vy, life, max: life, hue, size, drag: .955, g: 70, trail: true, twinkle: false, ...more })

  function explode(x: number, y: number, kind: Kind, hue: number) {
    spark(x, y, 0, 0, .28, hue, 240 * k, { trail: false, g: 0 }) // the flash that lights the smoke
    if (kind === 'year' || kind === 'panda') {
      const points = kind === 'year' ? written() : panda(), k = Math.min(1.7, (w * .9) / 240)
      for (const [px, py] of points) spark(x, y, 0, 0, 3.4, kind === 'year' ? GOLD : WHITE, 9, { trail: false, twinkle: true, tx: x + px * k, ty: y + py * k })
      return
    }
    const speed = rand(170, small ? 250 : 340) * k, second = any()
    if (kind === 'palm') {
      for (let arm = 0; arm < 9; arm++) {
        const a = arm / 9 * Math.PI * 2 + rand(-.15, .15)
        for (let i = 1; i <= 5 * share + 2; i++) spark(x, y, Math.cos(a) * speed * i / 7, Math.sin(a) * speed * i / 7, rand(1.3, 1.7), GOLD, 7 + i * .5, { g: 90 })
      }
      return
    }
    const willow = kind === 'willow', count = Math.round((willow ? 110 : 140) * share)
    for (let i = 0; i < count; i++) {
      // spread over a sphere and seen from the front, so the middle is as full as the edge
      const a = i / count * Math.PI * 2 + rand(-.08, .08), depth = kind === 'ring' ? 1 : Math.sqrt(1 - rand(-1, 1) ** 2), v = speed * depth * rand(.94, 1.04)
      spark(x, y, Math.cos(a) * v, Math.sin(a) * v, willow ? rand(2.2, 3.1) : rand(1.1, 1.8), willow ? GOLD : i % 4 ? hue : second, willow ? 7 : 10,
        willow ? { drag: .982, g: 62, twinkle: true } : undefined)
    }
    if (kind === 'peony') for (let i = 0; i < 30 * share; i++) {
      const a = i / (30 * share) * Math.PI * 2
      spark(x, y, Math.cos(a) * speed * .4, Math.sin(a) * speed * .4, rand(.8, 1.1), WHITE, 8, { twinkle: true, g: 45 })
    }
  }

  function frame(t: number) {
    raf = requestAnimationFrame(frame)
    if (t - last < 32) return
    // hold still while the page scrolls or the canvas is out of view
    if (!seen || document.documentElement.classList.contains('scrolling')) { last = t; return }
    const dt = Math.min((t - last) / 1000, .05); last = t
    // fade what is there rather than clearing it, which leaves the trails
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'
    rockets = rockets.filter(r => {
      r.fuse -= dt; r.vy += 160 * dt; r.x += r.vx * dt; r.y += r.vy * dt
      ctx.globalAlpha = 1; ctx.drawImage(stamps[GOLD]!, r.x - 7, r.y - 7, 14, 14)
      if (Math.random() < .7) spark(r.x, r.y + 4, rand(-18, 18), rand(10, 50), rand(.2, .5), GOLD, 5, { trail: false })
      if (r.fuse > 0) return true
      explode(r.x, r.y, r.kind, r.hue); return false
    })
    sparks = sparks.filter(s => {
      s.life -= dt
      if (s.life <= 0) return false
      const ox = s.x, oy = s.y, age = s.life / s.max
      if (s.tx !== undefined) { s.x += (s.tx - s.x) * Math.min(1, dt * 6); s.y += (s.ty! - s.y) * Math.min(1, dt * 6); if (s.life < 1) s.ty! += 30 * dt }
      else { s.vx *= s.drag; s.vy = s.vy * s.drag + s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt }
      if (s.size > 100) { ctx.globalAlpha = age * .35; ctx.drawImage(stamps[s.hue]!, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size); return true }
      const alpha = Math.min(1, age * 1.7) * (s.twinkle && age < .55 ? (Math.random() > .45 ? 1 : .15) : 1)
      ctx.globalAlpha = alpha
      if (s.trail) { ctx.strokeStyle = HUES[s.hue]!; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(s.x, s.y); ctx.stroke() }
      ctx.drawImage(stamps[s.hue]!, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size)
      return true
    })
    ctx.globalAlpha = 1
    // let the trails fade out, then stop drawing altogether
    quietFor = sparks.length || rockets.length ? 0 : quietFor + dt
    if (quietFor > .8) { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, w, h) }
  }

  return {
    launch(kind: Kind = (['peony', 'peony', 'ring', 'willow', 'palm'] as const)[Math.random() * 5 | 0]!) {
      const lite = document.documentElement.dataset.lite !== undefined
      if (lite && canvas.width * canvas.height > 190_000) resize()
      if (document.hidden || !seen || rockets.length > (lite ? 1 : 4)) return
      const big = kind === 'year' || kind === 'panda'
      const x = big ? w / 2 : rand(w * .14, w * .86), to = big ? h * .3 : rand(h * .12, h * .45), fuse = rand(.8, 1.15)
      // thrown so that gravity has slowed it at exactly the right height
      rockets.push({ x, y: h, vx: rand(-22, 22), vy: (to - h - 80 * fuse * fuse) / fuse, fuse, kind, hue: any() })
      if (!raf) { quietFor = 0; last = performance.now(); raf = requestAnimationFrame(frame) }
    },
    stop() { cancelAnimationFrame(raf); raf = 0; sized.disconnect(); shown.disconnect() },
  }
}
