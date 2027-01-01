import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import Deco from '../Deco'

const ideas = ['Good health', 'More time with family', 'A brave new start']
type Lantern = { id: number; text: string; x: number }

/** A wish for the new year, sent up on a paper lantern. Nothing leaves the device. */
export default function Wishes({ year, onRelease }: { year: number; onRelease: () => void }) {
  const key = `ny-wishes-${year}`
  const [wish, setWish] = useState(''), [flying, setFlying] = useState<Lantern[]>([])
  const [sent, setSent] = useState(() => { try { return Number(localStorage.getItem(key)) || 0 } catch { return 0 } })

  function release(e: FormEvent) {
    e.preventDefault()
    const text = wish.trim() || ideas[sent % ideas.length]!
    const id = Date.now()
    setFlying(all => [...all.slice(-3), { id, text, x: 18 + (id % 7) * 9 }])
    setSent(n => { try { localStorage.setItem(key, String(n + 1)) } catch { /* private mode */ } return n + 1 })
    setWish('')
    onRelease()
  }

  return <form className="ny-wish" onSubmit={release}>
    <Deco />
    <h3>Send a wish into {year}</h3>
    <p>Write one, then let its lantern go. It stays on your device.</p>
    <div className="ny-wish-row">
      <input value={wish} onChange={e => setWish(e.target.value)} maxLength={40} placeholder="I wish for…" aria-label="Your wish" />
      <button>Release lantern</button>
    </div>
    <div className="ny-wish-ideas">{ideas.map(i => <button type="button" key={i} onClick={() => setWish(i)}>{i}</button>)}</div>
    <p className="ny-wish-count" role="status">{sent === 0 ? 'No lanterns in the sky yet.' : sent === 1 ? 'One lantern is up there.' : `${sent} lanterns are up there.`}</p>
    {createPortal(flying.map(l => <span key={l.id} className="ny-sky-lantern" style={{ left: `${l.x}%` }} onAnimationEnd={e => { if (e.target === e.currentTarget) setFlying(all => all.filter(f => f.id !== l.id)) }}>
      <i /><b>{l.text}</b>
    </span>), document.body)}
  </form>
}
