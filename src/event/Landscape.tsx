import { useEffect, useRef } from 'react'
import { paint, type Mood } from './scene'

/** A painted backdrop that fills its parent, redrawn only when the parent changes size. */
export default function Landscape({ mood }: { mood: Mood }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    let size = ''
    const draw = () => { const next = `${el.clientWidth}x${el.clientHeight}`; if (next !== size) { size = next; paint(el, mood) } }
    draw()
    const seen = new ResizeObserver(draw)
    seen.observe(el)
    return () => seen.disconnect()
  }, [mood])
  return <canvas ref={canvas} className="ny-land" aria-hidden="true" />
}
