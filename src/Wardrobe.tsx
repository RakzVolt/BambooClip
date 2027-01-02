import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { EFFECTS, SLOTS, type Look, type Outfit, type Slot } from './panda/outfit-names'
import { Icon, burst } from './ui'
import './wardrobe.css'

const FACE: Record<Slot, string> = { hat: 'crown', glasses: '', neck: '', top: '', back: '', feet: '' }
const face = (s: (typeof SLOTS)[number]) => `/wear/${s.id}-${FACE[s.id] || s.items.find(([id]) => id !== 'scarf')![0]}.webp`

// Each tile's picture is a render of the real 3D piece (made by scripts/thumbs).
export default function Wardrobe({ open, look, onWear, onClose }: { open: boolean; look: Look; onWear: (next: Look) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Slot>('hat')
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    return () => { removeEventListener('keydown', esc); before?.focus?.({ preventScroll: true }) }
  }, [open])
  const slot = SLOTS.find(s => s.id === tab)!
  const on = slot.items.find(([id]) => id === look[tab])
  const wear = (item?: Outfit) => {
    const next = { ...look }
    if (item) next[tab] = item
    else delete next[tab]
    onWear(next)
  }
  // a whole new outfit: something in about half of the places, never nothing at all
  const surprise = () => {
    const next: Look = {}
    for (const s of SLOTS) if (s.id === 'hat' || Math.random() < .5) next[s.id] = s.items[Math.floor(Math.random() * s.items.length)]![0]
    onWear(next)
  }
  return <AnimatePresence>{open && <motion.div ref={panel} className="closet" role="dialog" aria-label="Wardrobe" tabIndex={-1}
    initial={{ opacity: 0, y: 80, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 80, scale: .96 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}>
    <header className="closet-head">
      <div className="closet-now">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={look[tab] ?? tab + 'none'} initial={{ scale: 0, rotate: -50 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 50 }} transition={{ type: 'spring', stiffness: 340, damping: 18 }}>
            {on ? <img src={`/wear/${tab}-${on[0]}.webp`} alt="" width="96" height="96" /> : <span className="bare" />}
          </motion.span>
        </AnimatePresence>
      </div>
      <h2 aria-label="Wardrobe">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={on?.[1] ?? tab} initial={{ y: 22, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -22, opacity: 0 }}>{on?.[1] ?? slot.label}</motion.span>
        </AnimatePresence>
        <small><Icon name="shirt" />{slot.label}, {slot.items.length}</small>
      </h2>
      <button type="button" className="closet-close" aria-label="Close wardrobe" onClick={onClose}><Icon name="close" /></button>
    </header>
    <div className="closet-tabs" role="tablist">
      {SLOTS.map(s => <button type="button" role="tab" key={s.id} aria-label={s.label} title={s.label} aria-selected={tab === s.id} onClick={() => setTab(s.id)}>
        {tab === s.id && <motion.i layoutId="closet-tab" transition={{ type: 'spring', stiffness: 420, damping: 30 }} />}
        <img src={face(s)} alt="" width="44" height="44" decoding="async" />{look[s.id] && <b aria-label="wearing one" />}
      </button>)}
    </div>
    <div className="closet-grid" key={tab}>
      <button type="button" aria-pressed={!look[tab]} aria-label="None" title="None" onClick={() => wear()}><span className="bare" /></button>
      {slot.items.map(([id, label], n) => <motion.button type="button" key={id} aria-pressed={look[tab] === id} aria-label={label} title={label} onClick={e => { wear(id); burst(e.currentTarget, 10) }} whileTap={{ scale: .9 }}
        initial={{ opacity: 0, y: 24, rotateY: -70 }} animate={{ opacity: 1, y: 0, rotateY: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20, delay: Math.min(n, 11) * .035 }}>
        <img src={`/wear/${tab}-${id}.webp`} alt="" width="96" height="96" loading="lazy" decoding="async" />
        {EFFECTS.has(`${tab}-${id}`) && <i className="fx" title="Has an effect"><Icon name="spark" /></i>}
        {look[tab] === id && <motion.i className="tick" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}><Icon name="check" /></motion.i>}
      </motion.button>)}
    </div>
    <footer className="closet-foot">
      <button type="button" className="closet-surprise" onClick={e => { surprise(); burst(e.currentTarget, 18) }}><Icon name="spark" />Surprise me</button>
      <button type="button" className="closet-strip" aria-label="Take all off" title="Take all off" onClick={() => onWear({})}><Icon name="trash" /></button>
    </footer>
  </motion.div>}</AnimatePresence>
}
