import { useEffect, useRef } from 'react'
import { valance, velvet } from './velvet'

/** One drape, painted once. */
export function Drape({ className, seed = 7, w = 520, h = 900, pleat = 58, hem = true }: { className: string; seed?: number; w?: number; h?: number; pleat?: number; hem?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => velvet(canvas.current!, w, h, { seed, pleat, hem }), [])
  return <canvas ref={canvas} className={className} aria-hidden="true" />
}

/** The loops along the top, repainted when their width changes. */
export function Valance({ className }: { className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    let width = 0
    const draw = () => { if (el.clientWidth && el.clientWidth !== width) valance(el, width = el.clientWidth, el.clientHeight) }
    draw()
    const seen = new ResizeObserver(draw)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  return <canvas ref={canvas} className={className} aria-hidden="true" />
}

/** The proscenium around the banner: gold frame, drapes tied back, swag and two lanterns on cords. */
export const Stage = () => <>
  <Drape className="st-side l" seed={3} w={200} h={640} pleat={42} />
  <Drape className="st-side r" seed={11} w={200} h={640} pleat={42} />
  <i className="st-tie l" aria-hidden="true" /><i className="st-tie r" aria-hidden="true" />
  <Valance className="st-top" />
  <i className="st-frame" aria-hidden="true" />
</>
