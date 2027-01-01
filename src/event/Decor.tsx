import { useEffect } from 'react'
import { blooms } from './burst'

const COLORS = ['#ffd66b', '#ff6b8a', '#7ef0c0', '#8fd3ff']

// two half-strings that take turns to shine; only their opacity moves
const Garland = ({ half }: { half: 0 | 1 }) => <svg className={`ny-garland g${half}`} viewBox="0 0 400 34" preserveAspectRatio="none" aria-hidden="true">
  {half === 0 && <path d="M0 4Q50 30 100 6T200 6T300 6T400 4" fill="none" stroke="#c8962f" strokeWidth="1.5" />}
  {Array.from({ length: 10 }, (_, i) => { const n = i * 2 + half; return <circle key={n} cx={10 + n * 20} cy={[11, 18, 18, 12, 9][n % 5]} r="3.8" fill={COLORS[(n + i) % 4]} /> })}
</svg>

/** Everything that dresses the page outside the banner. */
export default function Decor({ quiet }: { quiet: boolean }) {
  useEffect(blooms, [])

  // watch the frame rate; a device that struggles gets the quieter dressing
  useEffect(() => {
    const root = document.documentElement
    let raf = 0, slow = 0
    const sample = () => {
      if (root.dataset.lite !== undefined || document.hidden || root.classList.contains('scrolling')) return
      let frames = 0, from = 0
      const count = (t: number) => {
        from ||= t
        if (t - from < 1500) { frames++; raf = requestAnimationFrame(count) }
        else if (frames / (t - from) * 1000 < 42) { if (++slow >= 2) root.dataset.lite = '' }
        else slow = 0
      }
      raf = requestAnimationFrame(count)
    }
    const every = setInterval(sample, 2500)
    return () => { clearInterval(every); cancelAnimationFrame(raf); delete root.dataset.lite }
  }, [])

  // a card's trimming only moves while the card is on screen
  useEffect(() => {
    const watch = new IntersectionObserver(all => all.forEach(e => e.target.classList.toggle('lit', e.isIntersecting)))
    const found = new WeakSet<Element>()
    const look = () => document.querySelectorAll('.deco').forEach(el => {
      if (found.has(el)) return
      found.add(el); watch.observe(el)
    })
    look()
    const again = setInterval(look, 1200) // cards appear later, for example with a result
    return () => { clearInterval(again); watch.disconnect() }
  }, [])

  return <>
    <Garland half={0} /><Garland half={1} />
    {!quiet && <div className="ny-blooms" aria-hidden="true">{Array.from({ length: 6 }, (_, n) => <i key={n} />)}</div>}
    <div className="ny-sides" aria-hidden="true">{Array.from({ length: 6 }, (_, n) => <span key={n} className="ny-lamp"><i /></span>)}</div>
  </>
}
