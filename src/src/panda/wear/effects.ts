// Sparkles, flames, hearts and friends: one small cloud of sprites each.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, type Object3D, Points, PointsMaterial, SRGBColorSpace, type Texture } from 'three'
import { live } from './kit'

type Sprite = 'spark' | 'dot' | 'heart' | 'bubble' | 'flake' | 'leaf' | 'note'
const cache = new Map<Sprite, Texture>()

function sprite(kind: Sprite) {
  let t = cache.get(kind)
  if (t) return t
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(64, 64) : Object.assign(document.createElement('canvas'), { width: 64, height: 64 })
  const c = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
  c.translate(32, 32)
  c.fillStyle = c.strokeStyle = '#fff'
  c.lineWidth = 5
  c.lineCap = 'round'
  c.beginPath()
  if (kind === 'spark') {
    c.moveTo(0, -30)
    for (const [x, y] of [[30, 0], [0, 30], [-30, 0], [0, -30]] as const) c.quadraticCurveTo(0, 0, x, y)
    c.fill()
  } else if (kind === 'heart') {
    c.moveTo(0, 24); c.bezierCurveTo(-44, -4, -20, -38, 0, -14); c.bezierCurveTo(20, -38, 44, -4, 0, 24); c.fill()
  } else if (kind === 'bubble') {
    c.arc(0, 0, 25, 0, 7); c.stroke(); c.beginPath(); c.arc(-9, -9, 6, 0, 7); c.fill()
  } else if (kind === 'flake') {
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * -26, Math.sin(a) * -26); c.lineTo(Math.cos(a) * 26, Math.sin(a) * 26) }
    c.stroke()
  } else if (kind === 'leaf') {
    c.ellipse(0, 0, 28, 13, .7, 0, 7); c.fill()
  } else if (kind === 'note') {
    c.ellipse(-8, 16, 13, 10, -.3, 0, 7); c.fill(); c.fillRect(1, -26, 6, 42); c.fillRect(1, -26, 22, 9)
  } else {
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 30)
    g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g; c.arc(0, 0, 30, 0, 7); c.fill()
  }
  t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  cache.set(kind, t)
  return t
}

export interface Cloud {
  kind: Sprite; colors: string[]; count?: number; size?: number; life?: number
  /** where each one is born, around the parent's origin */
  from: [number, number, number]; spread: [number, number, number]
  /** how it moves, per second */
  drift?: [number, number, number]; wobble?: number; gravity?: number
}

export function effect(parent: Object3D, { kind, colors, count = 14, size = .16, life = 1.8, from, spread, drift = [0, .25, 0], wobble = .08, gravity = 0 }: Cloud) {
  const geometry = new BufferGeometry()
  const position = new Float32Array(count * 3), color = new Float32Array(count * 4)
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('color', new BufferAttribute(color, 4))
  const points = new Points(geometry, new PointsMaterial({ map: sprite(kind), size, vertexColors: true, transparent: true, depthWrite: false }))
  points.frustumCulled = false
  // fixed "random" numbers, so a still picture always looks the same
  const rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
  const shades = colors.map(c => new Color(c))
  parent.add(points)
  return live(points, time => {
    for (let i = 0; i < count; i++) {
      const age = ((time / life + i / count + rnd(i, 1) * .3) % 1), t = age * life
      for (let k = 0; k < 3; k++)
        position[i * 3 + k] = from[k]! + (rnd(i, k + 2) - .5) * 2 * spread[k]! + drift[k]! * t + (k === 1 ? -gravity * t * t / 2 : Math.sin(time * 3 + i * 2 + k) * wobble * age)
      const c = shades[i % shades.length]!
      color.set([c.r, c.g, c.b, Math.min(1, Math.sin(age * Math.PI) * 1.6)], i * 4)
    }
    geometry.attributes.position!.needsUpdate = geometry.attributes.color!.needsUpdate = true
  })
}
