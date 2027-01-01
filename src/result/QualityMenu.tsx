import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon, Magnet, Roll, burst } from '../ui'
import type { Info } from '../types'
import { choices, grab, type Choice } from './media'
import type { Job, Report } from './upscale.worker'


/** Reads the real dimensions of a video from its header, without playing it. */
function probe(src: string, done: (s: { w: number; h: number }) => void) {
  const v = document.createElement('video')
  const end = () => { v.onloadedmetadata = v.onerror = null; v.removeAttribute('src'); v.load() }
  v.preload = 'metadata'
  v.onloadedmetadata = () => { done({ w: v.videoWidth, h: v.videoHeight }); end() }
  v.onerror = end
  v.src = src
}

export default function QualityMenu({ video, onSaved }: { video: NonNullable<Info['video']>; onSaved: (c: Choice) => void }) {
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(-1)
  const [probed, setProbed] = useState<{ w: number; h: number } | null>(null)
  const box = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), asked = useRef(false)
  const all = choices(video, probed)
  // until a choice is made, take the best file TikTok has
  const quick = all.find(c => c.dl) ?? all[0]!
  const now = all[pick]?.dl ? all[pick]! : quick
  const [work, setWork] = useState<{ p: number } | { why: string } | null>(null)
  const job = useRef<Worker | null>(null)
  // HD files smaller than 1080p can also be enlarged here, which takes as long as the device needs
  const enlarge = now.hd && now.short < 1080
  const stop = () => { job.current?.terminate(); job.current = null; setWork(null) }
  useEffect(() => () => job.current?.terminate(), [])

  const upscale = (button: Element) => {
    if (typeof VideoEncoder === 'undefined') {
      grab(now.dl!)
      return setWork({ why: 'This browser cannot enlarge video, so the original size was saved.' })
    }
    const worker = new Worker(new URL('./upscale.worker.ts', import.meta.url), { type: 'module' })
    job.current = worker
    setWork({ p: 0 })
    worker.onmessage = ({ data }: MessageEvent<Report>) => {
      if (data.kind === 'progress') return setWork({ p: data.p })
      stop()
      if (data.kind === 'fail') return setWork({ why: data.why })
      const url = URL.createObjectURL(data.file), a = document.createElement('a')
      a.href = url; a.download = `tiktok_${data.width}x${data.height}.mp4`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      burst(button); onSaved(now)
    }
    worker.onerror = () => { stop(); setWork({ why: 'Conversion stopped unexpectedly. The device may be out of memory.' }) }
    worker.postMessage({ url: new URL(now.src!, location.href).href, short: 1080 } satisfies Job)
  }
  const busy = !!work && 'p' in work

  useEffect(() => {
    if (!open) return
    if (!asked.current && video.wm) { asked.current = true; probe(video.wm.src, setProbed) }
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', out)
    list.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true })
    return () => document.removeEventListener('pointerdown', out)
  }, [open])

  const shut = () => { setOpen(false); box.current?.querySelector<HTMLElement>('.q-now')?.focus({ preventScroll: true }) }
  const move = (step: number) => {
    const items = [...list.current!.querySelectorAll<HTMLElement>('[role=option]:not([aria-disabled=true])')]
    items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length]?.focus()
  }

  return (
    <div className="quality" ref={box} onKeyDown={e => {
      if (e.key === 'Escape') shut()
      else if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1) }
    }}>
      <button type="button" className="q-now" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="q-badge">{(enlarge ? `${now.short}p` : now.badge) || <Icon name="video" />}</span>
        <span className="q-text"><b>{now.label}</b><small>{now.detail}</small></span>
        <motion.span className="q-chev" animate={{ rotate: open ? 180 : 0 }}><Icon name="chev" /></motion.span>
      </button>
      <AnimatePresence initial={false}>{open && (
        <motion.div className="q-wrap" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 36 }}>
          <div className="q-list" role="listbox" aria-label="Video quality" ref={list}>
            {all.map((c, n) => (
              <motion.button type="button" role="option" key={c.key} aria-selected={c === now || c.key === now.key} aria-disabled={!c.dl}
                initial={{ x: -18, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: .04 * n } }} whileTap={c.dl ? { scale: .97 } : undefined}
                onClick={() => { if (c.dl) { stop(); setPick(n); shut() } }}>
                <span className="q-badge">{c.badge || <Icon name={c.dl ? 'video' : 'close'} />}</span>
                <span className="q-text"><b>{c.label}</b><small>{c.detail}</small></span>
                {c.key === now.key && <Icon name="check" />}
              </motion.button>
            ))}
          </div>
        </motion.div>
      )}</AnimatePresence>
      {busy ? <div className="q-work">
        <div className="q-bar" role="progressbar" aria-label="Making 1080p" aria-valuenow={Math.round(work.p * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ scale: `${work.p} 1` }} /></div>
        <b>{Math.round(work.p * 100)}%</b>
        <button type="button" className="mini" onClick={stop}><Icon name="close" />Cancel</button>
      </div> : <Magnet><motion.button type="button" className="go" whileTap={{ scale: .96 }} onClick={e => { grab(now.dl!); burst(e.currentTarget); onSaved(now) }}>
        <Icon name="down" /><Roll text="Save video" /></motion.button></Magnet>}
      {enlarge && !busy && <button type="button" className="q-up" onClick={e => upscale(e.currentTarget)}><Icon name="hd" />Make a 1080p copy instead (slower)</button>}
      {enlarge && <p className="q-note">{busy ? 'Working on your device. Keep this tab open.' : `Save video gives you TikTok’s own file (${now.short}p) straight away. A 1080p copy has to be rebuilt on your device and adds no new detail.`}</p>}
      {work && 'why' in work && <p className="q-note bad" role="alert">{work.why}</p>}
    </div>
  )
}
