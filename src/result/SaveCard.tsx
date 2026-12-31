import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { Icon } from '../ui'
import type { Choice } from './media'

/** Confirms that a save was handed to the browser. The browser shows the real progress. */
export default function SaveCard({ choice, cover, onClose }: { choice?: Choice; cover?: string; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 6000); return () => clearTimeout(t) }, [])
  return createPortal(<motion.div className="save-card" role="status" initial={{ y: 140, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 140, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
    <div className="save-art" aria-hidden="true">
      <span className="save-file">{cover && <img src={cover} alt="" />}<Icon name="down" /></span>
      <i /><i /><i /><i /><i /><i />
    </div>
    <div className="save-text">
      <b>Sent to your downloads</b>
      <small>{choice ? `${choice.label}. ${choice.detail}` : 'Your browser shows the progress from here.'}</small>
    </div>
    <button type="button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
    <span className="save-timer" aria-hidden="true" />
  </motion.div>, document.body)
}
