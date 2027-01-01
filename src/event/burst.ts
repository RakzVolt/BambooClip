// Four firework blooms painted once into pictures. Moving a picture costs the browser next to nothing.
const HUES = ['255,201,77', '255,79,116', '63,240,168', '89,184,255']

function bloom(hue: string, seed: number) {
  let n = seed
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647
  const c = document.createElement('canvas'); c.width = c.height = 220
  const g = c.getContext('2d')!
  g.translate(110, 110); g.lineCap = 'round'
  for (const [count, reach, width] of [[46, 104, 1.8], [28, 66, 1.4], [16, 34, 1.2]] as const) {
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + (rnd() - .5) * .12, far = reach * (.82 + rnd() * .18)
      const x = Math.cos(a) * far, y = Math.sin(a) * far + far * far * .0009
      const line = g.createLinearGradient(0, 0, x, y)
      line.addColorStop(.25, `rgba(${hue},0)`); line.addColorStop(.85, `rgba(${hue},.9)`); line.addColorStop(1, '#fff')
      g.strokeStyle = line; g.lineWidth = width
      g.beginPath(); g.moveTo(Math.cos(a) * far * .25, Math.sin(a) * far * .25); g.quadraticCurveTo(Math.cos(a) * far * .7, Math.sin(a) * far * .68, x, y); g.stroke()
      g.fillStyle = `rgba(${hue},.28)`; g.beginPath(); g.arc(x, y, width * 2.6, 0, 7); g.fill()
      g.fillStyle = `rgb(${hue})`; g.beginPath(); g.arc(x, y, width, 0, 7); g.fill()
    }
  }
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 40)
  core.addColorStop(0, '#ffffffd0'); core.addColorStop(1, `rgba(${hue},0)`)
  g.fillStyle = core; g.fillRect(-40, -40, 80, 80)
  return c
}

/** Puts the pictures where the stylesheet can use them; returns the clean-up. */
export function blooms() {
  const root = document.documentElement, made: string[] = []
  let gone = false
  HUES.forEach((hue, i) => bloom(hue, 97 + i * 31).toBlob(blob => {
    if (!blob || gone) return
    const url = URL.createObjectURL(blob)
    made.push(url); root.style.setProperty(`--burst${i}`, `url("${url}")`)
  }))
  return () => { gone = true; made.forEach(URL.revokeObjectURL); HUES.forEach((_, i) => root.style.removeProperty(`--burst${i}`)) }
}
