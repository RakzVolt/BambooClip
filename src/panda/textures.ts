// Every texture is painted on a canvas at start-up, so there are no image files to load.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

const radial = (c: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, string][]) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, color] of stops) g.addColorStop(at, color)
  return g
}

export const iris = () => paint(512, 512, c => {
  c.fillStyle = radial(c, 256, 256, 256, [[0, '#2a1206'], [.45, '#8a4a12'], [.66, '#d98a24'], [.8, '#7a3d0c'], [.9, '#1d0d05'], [1, '#0d0604']])
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 150; i++) {
    const a = i / 150 * Math.PI * 2 + Math.sin(i * 7.3) * .03, inner = 118 + Math.sin(i * 3.1) * 14, outer = 186 + Math.sin(i * 5.7) * 22
    c.strokeStyle = i % 3 ? 'rgba(255,196,92,.38)' : 'rgba(60,24,4,.5)'
    c.lineWidth = 2.4
    c.beginPath()
    c.moveTo(256 + Math.cos(a) * inner, 256 + Math.sin(a) * inner)
    c.lineTo(256 + Math.cos(a + .03) * outer, 256 + Math.sin(a + .03) * outer)
    c.stroke()
  }
  c.fillStyle = radial(c, 256, 256, 138, [[0, '#000'], [.88, '#050204'], [1, 'rgba(5,2,4,0)']])
  c.beginPath(); c.arc(256, 256, 138, 0, Math.PI * 2); c.fill()
  // warm light pooling in the lower half
  c.strokeStyle = 'rgba(255,214,150,.55)'
  c.lineWidth = 16
  c.lineCap = 'round'
  c.beginPath(); c.arc(256, 256, 164, Math.PI * .24, Math.PI * .76); c.stroke()
})

export const blush = () => paint(128, 128, c => {
  c.fillStyle = radial(c, 64, 64, 64, [[0, 'rgba(255,100,140,.82)'], [.55, 'rgba(255,110,150,.4)'], [1, 'rgba(255,120,160,0)']])
  c.fillRect(0, 0, 128, 128)
  c.strokeStyle = 'rgba(232,62,110,.55)'
  c.lineWidth = 4
  c.lineCap = 'round'
  for (const x of [46, 64, 82]) { c.beginPath(); c.moveTo(x + 5, 52); c.lineTo(x - 5, 76); c.stroke() }
})

export const shadow = () => paint(256, 256, c => {
  c.fillStyle = radial(c, 128, 128, 128, [[0, 'rgba(4,2,14,.7)'], [.6, 'rgba(4,2,14,.32)'], [1, 'rgba(4,2,14,0)']])
  c.fillRect(0, 0, 256, 256)
})

export const cloth = () => {
  const t = paint(512, 128, c => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#235347'); g.addColorStop(.5, '#2f6b58'); g.addColorStop(1, '#163832')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 128)
    for (let x = -128; x < 512; x += 7) {
      c.strokeStyle = 'rgba(5,31,32,.22)'
      c.lineWidth = 2
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 128, 128); c.stroke()
      c.strokeStyle = 'rgba(218,241,222,.12)'
      c.beginPath(); c.moveTo(x + 128, 0); c.lineTo(x, 128); c.stroke()
    }
    c.setLineDash([18, 14])
    c.lineWidth = 5
    c.strokeStyle = 'rgba(218,241,222,.9)'
    for (const y of [30, 98]) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke() }
  })
  t.wrapS = RepeatWrapping
  return t
}

export const coin = () => paint(256, 256, c => {
  c.fillStyle = radial(c, 100, 90, 210, [[0, '#fff3b4'], [.45, '#ffc93d'], [1, '#b8740a']])
  c.fillRect(0, 0, 256, 256)
  c.strokeStyle = 'rgba(255,248,200,.9)'
  c.lineWidth = 9
  c.beginPath(); c.arc(128, 128, 104, 0, Math.PI * 2); c.stroke()
  c.strokeStyle = '#754400'
  c.lineWidth = 24
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(128, 62); c.lineTo(128, 160)
  c.moveTo(88, 124); c.lineTo(128, 164); c.lineTo(168, 124)
  c.moveTo(80, 194); c.lineTo(176, 194)
  c.stroke()
})

export const stalk = () => paint(128, 256, c => {
  const g = c.createLinearGradient(0, 0, 128, 0)
  for (const [at, col] of [[0, '#4f9a32'], [.25, '#8fd04c'], [.45, '#c4ee78'], [.7, '#74b93c'], [1, '#4f9a32']] as const) g.addColorStop(at, col)
  c.fillStyle = g
  c.fillRect(0, 0, 128, 256)
  for (let i = 0; i < 70; i++) {
    c.fillStyle = `rgba(${i % 2 ? '40,90,24' : '230,255,170'},.18)`
    c.fillRect((i * 47) % 128, (i * 89) % 256, 2, 18 + (i % 5) * 9)
  }
})

/** Small symbols that float around the head. */
export const glyph = (kind: 'z' | 'note' | 'dot' | 'anger' | 'sweat' | 'swirl') => paint(128, 128, c => {
  c.lineCap = c.lineJoin = 'round'
  c.shadowColor = 'rgba(10,4,40,.5)'
  c.shadowBlur = 8
  c.beginPath()
  if (kind === 'z') {
    c.strokeStyle = '#4f8f74'; c.lineWidth = 15
    c.moveTo(34, 34); c.lineTo(94, 34); c.lineTo(34, 94); c.lineTo(94, 94); c.stroke()
  } else if (kind === 'note') {
    c.strokeStyle = c.fillStyle = '#3f8a6c'; c.lineWidth = 10
    c.moveTo(48, 90); c.lineTo(48, 34); c.lineTo(96, 24); c.lineTo(96, 80); c.stroke()
    for (const [x, y] of [[36, 92], [84, 82]] as const) { c.beginPath(); c.ellipse(x, y, 16, 12, -.3, 0, Math.PI * 2); c.fill() }
  } else if (kind === 'dot') {
    c.fillStyle = '#6fa384'; c.arc(64, 64, 34, 0, Math.PI * 2); c.fill()
  } else if (kind === 'anger') {
    c.strokeStyle = '#ff4d67'; c.lineWidth = 13
    for (const [x, y, sx, sy] of [[48, 48, -1, -1], [80, 48, 1, -1], [48, 80, -1, 1], [80, 80, 1, 1]] as const) {
      c.moveTo(x + 30 * sx, y); c.quadraticCurveTo(x, y, x, y + 30 * sy)
    }
    c.stroke()
  } else if (kind === 'sweat') {
    c.fillStyle = '#63bcff'
    c.moveTo(64, 14); c.bezierCurveTo(80, 46, 96, 62, 96, 82); c.arc(64, 82, 32, 0, Math.PI); c.bezierCurveTo(32, 62, 48, 46, 64, 14); c.fill()
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(50, 82, 7, 13, .3, 0, Math.PI * 2); c.fill()
  } else {
    c.strokeStyle = '#fff'; c.lineWidth = 11
    for (let a = 0; a < Math.PI * 5.4; a += .15) c.lineTo(64 + Math.cos(a) * a * 2.9, 64 + Math.sin(a) * a * 2.9)
    c.stroke()
  }
})
