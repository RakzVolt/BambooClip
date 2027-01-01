import { useEffect } from 'react'
import { strings } from './velvet'
import { Drape } from './Curtain'

/** Everything that dresses the page outside the banner. */
export default function Decor() {
  useEffect(strings, [])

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
        else if (frames / (t - from) * 1000 < 42) { if (++slow >= 3) root.dataset.lite = '' }
        else slow = 0
      }
      raf = requestAnimationFrame(count)
    }
    let every = 0
    const wait = setTimeout(() => { every = window.setInterval(sample, 2500) }, 8000)
    return () => { clearTimeout(wait); clearInterval(every); cancelAnimationFrame(raf); delete root.dataset.lite }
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
    // one slow tick swaps which bulbs shine: nothing has to be drawn in between
    const beat = setInterval(() => {
      if (document.hidden || document.documentElement.classList.contains('scrolling')) return
      document.querySelectorAll('.deco.lit,.ny-garland').forEach(el => el.classList.toggle('tick'))
    }, 900)
    return () => { clearInterval(again); clearInterval(beat); watch.disconnect() }
  }, [])

  return <>
    <div className="ny-garland" aria-hidden="true"><i /><i /></div>
    <div className="ny-wings" aria-hidden="true">
      <Drape className="wing l" seed={9} w={220} h={900} pleat={46} />
      <Drape className="wing r" seed={31} w={220} h={900} pleat={46} />
      {Array.from({ length: 4 }, (_, n) => <span key={n} className="ny-lamp"><i /></span>)}
    </div>
  </>
}
