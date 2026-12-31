import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointer } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Slide } from '../types'
import { Icon, burst, type IconName } from '../ui'
import { grab } from './media'
import { makeGif } from './gif'
import LiveClip from './LiveClip'

/** How long the slideshow stays on a photo that does not move. */
const STILL_MS = 3000

/** The deck takes the shape of the photo on top. Very tall or wide ones are held to these limits. */
const shape = (w: number, h: number) => w && h ? Math.min(1.9, Math.max(.52, w / h)) : 0

export default function Carousel({ images, note, onSaved }: { images: Slide[]; note: (t: string, i?: IconName) => void; onSaved: () => void }) {
  const [cur, setCur] = useState(0), [still, setStill] = useState(false), [auto, setAuto] = useState(false)
  const [gif, setGif] = useState<number | null>(null), [menu, setMenu] = useState(false)
  const [ratios, setRatios] = useState<number[]>(() => images.map(m => shape(m.width || 0, m.height || 0)))
  const [seen, setSeen] = useState(true), [broken, setBroken] = useState<number | null>(null)
  const deck = useRef<HTMLDivElement>(null), from = useRef<number | null>(null), cancel = useRef<AbortController | null>(null)
  const pill = useRef<HTMLButtonElement>(null), strip = useRef<HTMLDivElement>(null), glow = useRef<HTMLCanvasElement>(null)
  const n = images.length, now = images[cur]!, ratio = ratios[cur] || .8
  const go = (to: number) => { setCur((to + n) % n); setBroken(null) }
  const moving = !!now.live && !still && seen && broken !== cur && gif === null

  useEffect(() => () => cancel.current?.abort(), [])
  // motion only runs while the deck is on screen
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: .25 })
    io.observe(deck.current!)
    return () => io.disconnect()
  }, [])
  // a still photo moves on by itself; a Live one does so after its motion and rest
  useEffect(() => {
    if (!auto || moving) return
    const t = setTimeout(() => { if (!document.hidden) go(cur + 1) }, STILL_MS)
    return () => clearTimeout(t)
  }, [auto, cur, moving])
  useEffect(() => {
    const row = strip.current, on = row?.querySelector<HTMLElement>('[aria-current=true]')
    if (row && on) row.scrollTo({ left: on.offsetLeft - row.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' })
  }, [cur])

  /** A 24px copy of the photo, stretched behind the card: a soft backdrop without a blur filter. */
  const paint = (img: HTMLImageElement | null | undefined) => {
    const c = glow.current
    if (!c || !img?.complete || !img.naturalWidth) return
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  }
  useEffect(() => { paint(deck.current?.querySelector<HTMLImageElement>('[data-at="0"] img')) }, [cur])
  const measure = (i: number, img: HTMLImageElement) => {
    const r = shape(img.naturalWidth, img.naturalHeight)
    if (r && r !== ratios[i]) setRatios(all => all.map((v, k) => k === i ? r : v))
    if (i === cur) paint(img)
  }

  // the drag is written straight to the page; React only hears about the card it lands on
  const drag = (x: number) => deck.current!.style.setProperty('--drag', `${x}px`)
  const down = (e: ReactPointer) => { if ((e.target as Element).closest('button, .deck-menu, .deck-gif, .deck-strip')) return; from.current = e.clientX; setAuto(false); setMenu(false); e.currentTarget.setPointerCapture(e.pointerId); deck.current!.classList.add('dragging') }
  const up = (e: ReactPointer) => {
    if (from.current === null) return
    const by = e.clientX - from.current
    from.current = null; deck.current!.classList.remove('dragging'); drag(0)
    if (n > 1 && Math.abs(by) > 40) go(cur + (by < 0 ? 1 : -1))
  }

  const save = (url: string, button: Element) => { grab(url); burst(button); onSaved(); setMenu(false) }
  const toGif = async (slides: Slide[], name: string, button: Element) => {
    cancel.current = new AbortController()
    setGif(0); setAuto(false); setMenu(false)
    try {
      const file = await makeGif(slides, setGif, cancel.current.signal)
      const url = URL.createObjectURL(file), a = document.createElement('a')
      a.href = url; a.download = name; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      burst(button); onSaved()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') note((e as Error).message, 'close')
    }
    setGif(null)
  }
  const lives = images.filter(m => m.live).length
  const row = (icon: IconName, title: string, tag: string, run: (button: Element) => void) =>
    <button type="button" onClick={e => run(e.currentTarget)}><Icon name={icon} /><span>{title}</span><em>{tag}</em></button>

  return (
    <div className="deck-wrap">
      <div className="deck" ref={deck} tabIndex={0} role="group" aria-roledescription="carousel" aria-label="Photos in this post" style={{ '--r': ratio } as CSSProperties}
        onKeyDown={e => { if (e.key === 'ArrowLeft') go(cur - 1); else if (e.key === 'ArrowRight') go(cur + 1) }}
        onPointerDown={down} onPointerMove={e => from.current !== null && drag(e.clientX - from.current)} onPointerUp={up} onPointerCancel={up}>
        <canvas className="deck-glow" ref={glow} width={24} height={24} aria-hidden="true" />
        <div className="deck-top">
          {now.live ? <button type="button" ref={pill} className="deck-live" aria-pressed={!still} aria-label={still ? 'Play Live Photo' : 'Pause Live Photo'} onClick={() => { setStill(!still); setBroken(null) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" pathLength="1" /><circle className="arc" cx="12" cy="12" r="9" pathLength="1" /><circle className="core" cx="12" cy="12" r="3.5" /></svg>
            {broken === cur ? 'Motion failed' : 'LIVE'}<span className="deck-secs" />
          </button> : <span />}
          {n > 1 && <span className="deck-count">{cur + 1} / {n}</span>}
        </div>
        <div className="deck-stage">
          {images.map((m, i) => {
            // the shortest way round, so the last card sits just left of the first
            let at = i - cur
            if (n > 2) { if (at > n / 2) at -= n; else if (at < -n / 2) at += n }
            const near = Math.abs(at) <= 2
            return <figure key={i} className="deck-card" aria-hidden={at !== 0} data-at={near ? at : 'far'} style={{ '--at': at, '--far': Math.abs(at), '--own': ratios[i] || .8 } as CSSProperties}
              onClick={() => at && go(i)}>
              {near && <img src={m.src} alt={`Photo ${i + 1} of ${n}`} draggable={false} onLoad={e => measure(i, e.currentTarget)} />}
              {at === 0 && moving && <LiveClip key={m.live!.src} src={m.live!.src} meter={() => pill.current}
                onRest={() => { if (!auto || n < 2) return false; go(cur + 1); return true }} onFail={() => setBroken(i)} />}
            </figure>
          })}
          {n > 1 && <>
            <button type="button" className="deck-arrow prev" aria-label="Previous photo" onClick={() => go(cur - 1)}><Icon name="left" /></button>
            <button type="button" className="deck-arrow next" aria-label="Next photo" onClick={() => go(cur + 1)}><Icon name="right" /></button>
          </>}
        </div>
        <div className="deck-bar">
          {n > 1 ? <>
            <button type="button" className="deck-round" aria-label={auto ? 'Stop slideshow' : 'Play slideshow'} aria-pressed={auto} onClick={() => setAuto(!auto)}><Icon name={auto ? 'pause' : 'play'} /></button>
            <div className="deck-strip" ref={strip}>{images.map((m, i) =>
              <button type="button" key={i} aria-label={`Show photo ${i + 1}`} aria-current={i === cur} className={m.live ? 'live' : undefined} onClick={() => go(i)}>
                <img src={m.src} alt="" loading="lazy" draggable={false} /></button>)}</div>
          </> : null}
          <button type="button" className={n > 1 ? 'deck-round save' : 'deck-save'} aria-label="Save options" aria-expanded={menu} onClick={() => { setMenu(!menu); setAuto(false) }}>
            <Icon name={menu ? 'close' : 'down'} />{n > 1 ? null : 'Save'}</button>
        </div>
        <AnimatePresence>{menu && <motion.div className="deck-menu" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          onKeyDown={e => e.key === 'Escape' && setMenu(false)}>
          {row('photo', now.live ? 'Photo only' : 'This photo', 'JPG', b => save(now.dl, b))}
          {now.live
            ? <>{row('video', 'Live video', 'MP4', b => save(now.live!.dl, b))}
              {row('spark', 'Live motion', 'GIF', b => void toGif([now], `tiktok_live_${cur + 1}.gif`, b.closest('.deck')!))}</>
            : row('spark', 'This photo', 'GIF', b => void toGif([now], `tiktok_photo_${cur + 1}.gif`, b.closest('.deck')!))}
          {n > 1 && <>
            <hr />
            {row('photo', `All ${n} photos`, 'JPG', () => { images.forEach((m, i) => setTimeout(() => grab(m.dl), i * 700)); onSaved(); setMenu(false) })}
            {lives > 1 && row('video', `All ${lives} Live videos`, 'MP4', () => { images.filter(m => m.live).forEach((m, i) => setTimeout(() => grab(m.live!.dl), i * 700)); onSaved(); setMenu(false) })}
            {row('spark', 'Slideshow of all', 'GIF', b => void toGif(images, 'tiktok_slides.gif', b.closest('.deck')!))}
          </>}
        </motion.div>}</AnimatePresence>
        {gif !== null && <div className="q-work deck-gif">
          <div className="q-bar" role="progressbar" aria-label="Making GIF" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(gif * 100)}><i style={{ scale: `${gif} 1` }} /></div>
          <b>{Math.round(gif * 100)}%</b>
          <button type="button" className="mini" onClick={() => cancel.current?.abort()}><Icon name="close" />Cancel</button>
        </div>}
      </div>
    </div>
  )
}
