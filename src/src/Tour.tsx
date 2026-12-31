import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, type IconName } from './ui'
import './tour.css'

type Step = { at?: string; icon: IconName; title: string; text: string }
const STEPS: Step[] = [
  { icon: 'paw', title: 'Welcome to BambooClip', text: 'A one-minute walk through saving a TikTok. Your panda will point the way.' },
  { at: '.box .field', icon: 'link', title: 'Your link goes here', text: 'In TikTok, tap Share and then Copy link. This box takes it.' },
  { at: '.box .clip', icon: 'paste', title: 'One tap to paste', text: 'Paste pulls the link from your clipboard. Copy takes it back out.' },
  { at: '.box .go', icon: 'down', title: 'Press Download', text: 'The post appears below with a preview. Nothing is saved until you choose.' },
  { icon: 'hd', title: 'Pick what to keep', text: 'Video in HD, with or without the watermark. Photo posts save as pictures or Live videos, and the sound saves as MP3.' },
  { at: '.dock', icon: 'shirt', title: 'Play with your panda', text: 'Dress it up, change its mood or ask for a trick.' },
  { at: '.top .tools', icon: 'menu', title: 'Settings live here', text: 'Switch light and dark, or open the menu to watch this tour again.' },
]

type Box = { x: number; y: number; w: number; h: number }

export default function Tour({ onClose }: { onClose: () => void }) {
  const [n, setN] = useState(0), [box, setBox] = useState<Box | null>(null), [cardH, setCardH] = useState(260)
  const card = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null)
  const step = STEPS[n]!, last = n === STEPS.length - 1

  useEffect(() => {
    const el = step.at ? document.querySelector(step.at) : null
    if (el) {
      // place the target and the card together in the middle of the screen
      const b = el.getBoundingClientRect(), need = b.height + (card.current?.offsetHeight || cardH) + 40
      scrollBy({ top: b.top - Math.max(14, (innerHeight - need) / 2), behavior: 'smooth' })
    }
    const measure = () => {
      const b = el?.getBoundingClientRect()
      setBox(old => {
        if (!b) return null
        const v = { x: b.x - 8, y: b.y - 8, w: b.width + 16, h: b.height + 16 }
        return old && Math.abs(old.x - v.x) < 1 && Math.abs(old.y - v.y) < 1 && old.w === v.w && old.h === v.h ? old : v
      })
      if (card.current) setCardH(card.current.offsetHeight)
    }
    measure()
    const t = setInterval(measure, 80)
    next.current?.focus({ preventScroll: true })
    return () => clearInterval(t)
  }, [n])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setN(v => Math.min(v + 1, STEPS.length - 1))
      if (e.key === 'ArrowLeft') setN(v => Math.max(v - 1, 0))
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  // under the target if there is room, else over it, else along the bottom edge
  const W = Math.min(360, innerWidth - 24)
  let top = (innerHeight - cardH) / 2, left = (innerWidth - W) / 2, side = 'none'
  if (box) {
    left = Math.max(12, Math.min(innerWidth - W - 12, box.x + box.w / 2 - W / 2))
    if (box.y + box.h + cardH + 34 < innerHeight) { top = box.y + box.h + 22; side = 'below' }
    else if (box.y - cardH - 34 > 0) { top = box.y - cardH - 22; side = 'above' }
    else top = innerHeight - cardH - 12
  }

  return createPortal(<div className="tour" role="dialog" aria-modal="true" aria-label="Tutorial">
    <i className={`tour-hole${box ? '' : ' none'}`} style={box ? { left: box.x, top: box.y, width: box.w, height: box.h } : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 }} />
    <div className={`tour-card ${side}`} ref={card} style={{ top, left, width: W, ['--arrow' as string]: `${box ? Math.max(28, Math.min(W - 28, box.x + box.w / 2 - left)) : 0}px` }}>
      <div className="tour-body" key={n}>
        <div className="tour-head">
          {n === 0 || last ? <img src="/favicon.svg" alt="" width="64" height="64" /> : <span className="tour-ic"><Icon name={step.icon} /></span>}
          <small>{n + 1} of {STEPS.length}</small>
        </div>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
      </div>
      <div className="tour-bar" aria-hidden="true">{STEPS.map((s, i) => <i key={s.title} className={i <= n ? 'lit' : ''} />)}</div>
      <div className="tour-actions">
        <button type="button" className="skip" onClick={onClose}>{last ? 'Close' : 'Skip'}</button>
        {n > 0 && <button type="button" onClick={() => setN(n - 1)}>Back</button>}
        <button type="button" className="next" ref={next} onClick={() => last ? onClose() : setN(n + 1)}>{n === 0 ? 'Show me' : last ? 'Start saving' : 'Next'}</button>
      </div>
    </div>
  </div>, document.body)
}
