import { edition, now } from './phase'
// A small 2D-canvas fireworks show. Capped at 30 frames a second and a fixed number of sparks.
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; drag: number; g: number; tx?: number; ty?: number }
type Rocket = { x: number; y: number; to: number; vy: number; kind: Kind; color: string }
export type Kind = 'peony' | 'ring' | 'willow' | 'panda' | 'year'

const COLORS = ['#ffd66b', '#ff6b8a', '#7ef0c0', '#8fd3ff', '#daf1de', '#ffa14f', '#c9a6ff']
const pick = <T,>(list: T[]) => list[Math.random() * list.length | 0]!
const rand = (a: number, b: number) => a + Math.random() * (b - a)

// where the sparks of a written shape end up, as points around 0,0
function shape(draw: (c: CanvasRenderingContext2D) => void, step: number) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 120
  const g = c.getContext('2d', { willReadFrequently: true })!
  draw(g)
  const data = g.getImageData(0, 0, 240, 120).data, out: [number, number][] = []
  for (let y = 0; y < 120; y += step) for (let x = 0; x < 240; x += step) if (data[(y * 240 + x) * 4 + 3]! > 128) out.push([x - 120, y - 60])
  return out
}
const written = () => shape(g => { g.font = "96px 'Dela Gothic One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(edition(now()).year), 120, 62, 230) }, 6)
const panda = () => shape(g => {
  const dot = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
  g.lineWidth = 5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(120, 66, 44, 0, 7); g.stroke()
  dot(82, 28, 17); dot(158, 28, 17); dot(103, 58, 12); dot(137, 58, 12); dot(120, 80, 7)
}, 6)

export function fireworks(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const small = Math.min(innerWidth, innerHeight) < 700, CAP = small ? 220 : 360
  let sparks: Spark[] = [], rockets: Rocket[] = [], w = 0, h = 0, raf = 0, last = 0, dirty = false

  const resize = () => { const r = 1; w = innerWidth; h = innerHeight; canvas.width = w * r; canvas.height = h * r; ctx.setTransform(r, 0, 0, r, 0, 0) }
  resize(); addEventListener('resize', resize)

  const add = (s: Spark) => { if (sparks.length < CAP) sparks.push(s) }
  function explode(x: number, y: number, kind: Kind, color: string) {
    add({ x, y, vx: 0, vy: 0, life: .25, max: .25, color: '#ffffff', size: small ? 26 : 38, drag: 1, g: 0 })
    if (kind === 'year' || kind === 'panda') {
      const points = kind === 'year' ? written() : panda(), k = Math.min(1.7, (w * .9) / 240)
      for (const [px, py] of points) add({ x, y, vx: 0, vy: 0, life: 3.4, max: 3.4, color: kind === 'year' ? '#ffd66b' : '#f4fff6', size: 2.4, drag: 1, g: 0, tx: x + px * k, ty: y + py * k })
      return
    }
    const count = kind === 'willow' ? (small ? 36 : 56) : (small ? 40 : 64), speed = rand(150, small ? 230 : 320), second = pick(COLORS)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-.05, .05), v = kind === 'ring' ? speed : speed * Math.sqrt(Math.random())
      const willow = kind === 'willow'
      add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: willow ? rand(2, 2.8) : rand(1, 1.7),
        color: willow ? '#ffd66b' : i % 3 ? color : second, size: willow ? 1.8 : 2.4, drag: willow ? .985 : .955, g: willow ? 55 : 70 })
      const s = sparks[sparks.length - 1]!; s.life = s.max
    }
    // a small bright heart inside most bursts
    if (kind === 'peony') for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      add({ x, y, vx: Math.cos(a) * speed * .42, vy: Math.sin(a) * speed * .42, life: .9, max: .9, color: '#fff6cf', size: 2, drag: .955, g: 40 })
    }
  }

  function frame(t: number) {
    raf = requestAnimationFrame(frame)
    if (t - last < 32) return
    const dt = Math.min((t - last) / 1000, .05); last = t
    // nothing in the air: don't repaint a full screen canvas for no reason
    if (!rockets.length && !sparks.length) { if (dirty) { ctx.clearRect(0, 0, w, h); dirty = false } return }
    if (document.documentElement.classList.contains('scrolling')) return
    dirty = true
    // fade what is there rather than clearing it, which leaves the trails
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    rockets = rockets.filter(r => {
      r.y -= r.vy * dt
      ctx.fillStyle = r.color; ctx.fillRect(r.x - 1.5, r.y, 3, 10)
      if (r.y > r.to) return true
      explode(r.x, r.y, r.kind, r.color); return false
    })
    sparks = sparks.filter(s => {
      s.life -= dt
      if (s.life <= 0) return false
      if (s.tx !== undefined) { s.x += (s.tx - s.x) * Math.min(1, dt * 6); s.y += (s.ty! - s.y) * Math.min(1, dt * 6); if (s.life < 1) s.ty! += 30 * dt }
      else { s.vx *= s.drag; s.vy = s.vy * s.drag + s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt }
      ctx.globalAlpha = Math.min(1, (s.life / s.max) * 1.6); ctx.fillStyle = s.color
      if (s.size > 10) for (let n = 1; n <= 4; n++) { ctx.globalAlpha = (s.life / s.max) * .12; ctx.beginPath(); ctx.arc(s.x, s.y, s.size * n / 3, 0, 7); ctx.fill() }
      else ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size)
      return true
    })
    ctx.globalAlpha = 1
  }
  raf = requestAnimationFrame(frame)

  return {
    launch(kind: Kind = pick<Kind>(['peony', 'peony', 'ring', 'willow'])) {
      if (document.hidden || rockets.length > 9) return
      const big = kind === 'year' || kind === 'panda'
      const to = big ? h * .3 : rand(h * .1, h * .45)
      rockets.push({ x: big ? w / 2 : rand(w * .12, w * .88), y: h, to, vy: (h - to) / rand(.7, 1), kind, color: pick(COLORS) })
    },
    stop() { cancelAnimationFrame(raf); removeEventListener('resize', resize) },
  }
}
