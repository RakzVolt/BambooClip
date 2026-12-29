import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointer } from 'react'
import { motion } from 'motion/react'
import type { Slide } from '../types'
import { Icon, burst, type IconName } from '../ui'
import { grab } from './media'
import { makeGif } from './gif'

/** A deck of cards in depth. Only transforms and opacity move, so it stays smooth on a phone. */
export default function Carousel({ images, note, onSaved }: { images: Slide[]; note: (t: string, i?: IconName) => void; onSaved: () => void }) {
  const [cur, setCur] = useState(0), [still, setStill] = useState(false), [auto, setAuto] = useState(false)
  const [gif, setGif] = useState<number | null>(null)
  const deck = useRef<HTMLDivElement>(null), thumbs = useRef<HTMLDivElement>(null), from = useRef<number | null>(null), cancel = useRef<AbortController | null>(null)
  const n = images.length, now = images[cur]!
  const go = (to: number) => setCur((to + n) % n)

  useEffect(() => () => cancel.current?.abort(), [])
  useEffect(() => {
    const strip = thumbs.current, on = strip?.children[cur] as HTMLElement | undefined
    if (strip && on) strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' })
  }, [cur])
  useEffect(() => {
    if (!auto) return
    const t = setTimeout(() => { if (!document.hidden) go(cur + 1) }, 3200)
    return () => clearTimeout(t)
  }, [auto, cur])

  // the drag is written straight to the page; React only hears about the card it lands on
  const drag = (x: number) => deck.current!.style.setProperty('--drag', `${x}px`)
  const down = (e: ReactPointer) => { from.current = e.clientX; setAuto(false); e.currentTarget.setPointerCapture(e.pointerId); deck.current!.classList.add('dragging') }
  const up = (e: ReactPointer) => {
    if (from.current === null) return
    const by = e.clientX - from.current
    from.current = null; deck.current!.classList.remove('dragging'); drag(0)
    if (Math.abs(by) > 40) go(cur + (by < 0 ? 1 : -1))
  }

  const toGif = async (slides: Slide[], button: Element) => {
    cancel.current = new AbortController()
    setGif(0); setAuto(false)
    try {
      const file = await makeGif(slides, setGif, cancel.current.signal)
      const url = URL.createObjectURL(file), a = document.createElement('a')
      a.href = url; a.download = slides.length > 1 ? 'tiktok_slides.gif' : `tiktok_live_${cur + 1}.gif`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      burst(button); onSaved()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') note((e as Error).message, 'close')
    }
    setGif(null)
  }
  const lives = images.filter(m => m.live).length

  return (
    <div className="deck-wrap">
      <div className="deck" ref={deck} tabIndex={0} role="group" aria-roledescription="carousel" aria-label="Photos in this post"
        onKeyDown={e => { if (e.key === 'ArrowLeft') go(cur - 1); else if (e.key === 'ArrowRight') go(cur + 1) }}
        onPointerDown={down} onPointerMove={e => from.current !== null && drag(e.clientX - from.current)} onPointerUp={up} onPointerCancel={up}>
        {images.map((m, i) => {
          // the shortest way round, so the last card sits just left of the first
          let at = i - cur
          if (n > 2) { if (at > n / 2) at -= n; else if (at < -n / 2) at += n }
          const near = Math.abs(at) <= 2
          return <figure key={i} className="deck-card" aria-hidden={at !== 0} data-at={near ? at : 'far'} style={{ '--at': at, '--far': Math.abs(at) } as CSSProperties}
            onClick={() => at && go(i)}>
            {near && <img src={m.src} alt={`Photo ${i + 1} of ${n}`} draggable={false} />}
            {at === 0 && m.live && !still && <video key={m.live.src} src={m.live.src} autoPlay muted loop playsInline onPlaying={e => e.currentTarget.classList.add('on')} />}
          </figure>
        })}
        {now.live && <button type="button" className="deck-live" aria-pressed={!still} onPointerDown={e => e.stopPropagation()} onClick={() => setStill(!still)}><i />LIVE</button>}
        <span className="deck-count">{cur + 1} / {n}</span>
      </div>
      {n > 1 && <>
        <div className="deck-nav">
          <button type="button" className="round" aria-label="Previous photo" onClick={() => go(cur - 1)}><Icon name="left" /></button>
          <div className="deck-thumbs" ref={thumbs}>{images.map((m, i) =>
            <button type="button" key={i} aria-label={`Show photo ${i + 1}`} aria-current={i === cur} onClick={() => go(i)}>
              <img src={m.src} alt="" loading="lazy" decoding="async" />{m.live && <b />}
              {i === cur && <motion.i layoutId="thumb" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            </button>)}</div>
          <button type="button" className="round" aria-label="Next photo" onClick={() => go(cur + 1)}><Icon name="right" /></button>
        </div>
        <button type="button" className={`deck-auto${auto ? ' on' : ''}`} aria-pressed={auto} onClick={() => setAuto(!auto)}>
          <Icon name={auto ? 'pause' : 'play'} />Slideshow{auto && <i key={cur} />}</button>
      </>}
      {gif !== null ? <div className="q-work">
        <div className="q-bar" role="progressbar" aria-label="Making GIF" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(gif * 100)}><i style={{ scale: `${gif} 1` }} /></div>
        <b>{Math.round(gif * 100)}%</b>
        <button type="button" className="mini" onClick={() => cancel.current?.abort()}><Icon name="close" />Cancel</button>
      </div> : <div className="deck-save">
        <button type="button" className="main" onClick={e => { grab(now.dl); burst(e.currentTarget); onSaved() }}><Icon name="down" />Save photo</button>
        {now.live && <>
          <button type="button" onClick={e => { grab(now.live!.dl); burst(e.currentTarget); onSaved() }}><Icon name="video" />Save Live video</button>
          <button type="button" onClick={e => void toGif([now], e.currentTarget)}><Icon name="spark" />Live to GIF</button>
        </>}
        {n > 1 && <>
          <button type="button" onClick={() => { images.forEach((m, i) => setTimeout(() => grab(m.dl), i * 700)); onSaved() }}><Icon name="photo" />All photos ({n})</button>
          {lives > 1 && <button type="button" onClick={() => { images.filter(m => m.live).forEach((m, i) => setTimeout(() => grab(m.live!.dl), i * 700)); onSaved() }}><Icon name="video" />All Live videos ({lives})</button>}
          <button type="button" onClick={e => void toGif(images, e.currentTarget)}><Icon name="spark" />GIF slideshow</button>
        </>}
      </div>}
    </div>
  )
}
