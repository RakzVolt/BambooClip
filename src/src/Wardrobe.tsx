import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { EFFECTS, SLOTS, type Look, type Outfit, type Slot } from './panda/outfit-names'
import { Icon, burst } from './ui'

const FACE: Record<Slot, string> = { hat: 'crown', glasses: '', neck: '', top: '', back: '', feet: '' }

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
  const wear = (item?: Outfit) => {
    const next = { ...look }
    if (item) next[tab] = item
    else delete next[tab]
    onWear(next)
  }
  return <AnimatePresence>{open && <motion.div ref={panel} className="closet" role="dialog" aria-label="Wardrobe" tabIndex={-1}
    initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 60 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}>
    <div className="closet-head">
      <h2 aria-label="Wardrobe"><Icon name="shirt" /></h2>
      <button type="button" className="closet-strip" aria-label="Take all off" title="Take all off" onClick={() => onWear({})}><Icon name="trash" /></button>
      <button type="button" className="closet-close" aria-label="Close wardrobe" onClick={onClose}><Icon name="close" /></button>
    </div>
    <div className="closet-tabs" role="tablist">
      {SLOTS.map(s => <button type="button" role="tab" key={s.id} aria-label={s.label} title={s.label} aria-selected={tab === s.id} onClick={() => setTab(s.id)}>
        {tab === s.id && <motion.i layoutId="closet-tab" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
        <img src={`/wear/${s.id}-${FACE[s.id] || s.items.find(([id]) => id !== 'scarf')![0]}.webp`} alt="" width="44" height="44" decoding="async" />{look[s.id] && <b aria-label="wearing one" />}
      </button>)}
    </div>
    <div className="closet-grid" key={tab}>
      <button type="button" aria-pressed={!look[tab]} aria-label="None" title="None" onClick={() => wear()}><span className="bare" /></button>
      {slot.items.map(([id, label], n) => <motion.button type="button" key={id} aria-pressed={look[tab] === id} aria-label={label} title={label} onClick={e => { wear(id); burst(e.currentTarget, 10) }} whileTap={{ scale: .93 }}
        initial={{ opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(n, 9) * .025 }}>
        <img src={`/wear/${tab}-${id}.webp`} alt="" width="96" height="96" loading="lazy" decoding="async" />
        {EFFECTS.has(`${tab}-${id}`) && <i className="fx" title="Has an effect"><Icon name="spark" /></i>}
      </motion.button>)}
    </div>
  </motion.div>}</AnimatePresence>
}
