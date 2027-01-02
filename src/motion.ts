// Every line of text makes an entrance the first time it is scrolled to, including text that appears later.
import { useEffect } from 'react'

const TEXT = 'main h3, main p, main figcaption, footer strong, .toys button, .top .brand span, .r-tabs, .who strong, .who small'

export function useTextMotion() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const seen = new IntersectionObserver(entries => {
      let order = 0
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const el = e.target as HTMLElement
        seen.unobserve(el)
        el.style.setProperty('--rv', `${Math.min(order++, 8) * 70}ms`)
        el.classList.add('rv-in')
        // tidy up, so hover effects and later changes behave as usual
        el.addEventListener('animationend', () => el.classList.remove('rv', 'rv-in'), { once: true })
      }
    }, { rootMargin: '0px 0px -6% 0px' })
    const done = new WeakSet<Element>()
    const look = () => {
      for (const el of document.querySelectorAll(TEXT)) {
        // the bubble and error line have their own motion
        if (done.has(el) || el.closest('.bubble, .closet') || el.id === 'msg') continue
        done.add(el)
        el.classList.add('rv')
        seen.observe(el)
      }
    }
    look()
    let queued = 0
    const added = new MutationObserver(() => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; look() }) })
    added.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true })
    return () => { seen.disconnect(); added.disconnect(); cancelAnimationFrame(queued) }
  }, [])
}
