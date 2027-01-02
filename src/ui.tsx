import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react'

// Each icon: soft fill, fixed lines, and the part that moves on hover.
const icons = {
  menu: ['', 'M4 7h16M4 17h10', 'M4 12h16'],
  chev: ['', '', 'M6 9l6 6 6-6'],
  down: ['M4 15h16v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4', 'M12 3v12m-5-5 5 5 5-5'],
  link: ['', 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2', 'M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2'],
  paste: ['M6 5h12a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3M9 4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z', 'M12 10v7m-3-3 3 3 3-3'],
  copy: ['M5 3h9a2 2 0 0 1 2 2v1H10a2 2 0 0 0-2 2v10H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3', 'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z'],
  check: ['M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z', 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z', 'M7.5 12.5l3 3 6-7'],
  close: ['', '', 'M6 6l12 12M18 6 6 18'],
  video: ['M3 7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M3 7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M15 10.5 21 7v10l-6-3.5'],
  hd: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M6 9v6M10 9v6M6 12h4M13.5 9v6H15a3 3 0 0 0 0-6z'],
  photo: ['M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM15.5 7.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4', 'M3.5 17.5 9 12l5 5 2.5-2.5 4 4'],
  music: ['M6 14.5a3.2 3.2 0 1 0 0 6.400 3.2 3.2 0 0 0 0-6.400zM17 12.5a3.2 3.2 0 1 0 0 6.400 3.2 3.2 0 0 0 0-6.400z', 'M6 14.5a3.2 3.2 0 1 0 0 6.400 3.2 3.2 0 0 0 0-6.400zM17 12.5a3.2 3.2 0 1 0 0 6.400 3.2 3.2 0 0 0 0-6.400z', 'M9.2 17.700V6l11-2.500v12.200M9.2 9.500l11-2.500'],
  heart: ['M12 20.500S3 15 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800c0 6.200-9 11.700-9 11.700z', '', 'M12 20.500S3 15 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800c0 6.200-9 11.700-9 11.700z'],
  chat: ['M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M8 10.500h.010M12 10.500h.010M16 10.500h.010'],
  share: ['M14 4l7 7-7 7v-4c-5 0-8.500 1.800-11 6 .500-7 4.500-11.500 11-12z', '', 'M14 4l7 7-7 7v-4c-5 0-8.500 1.800-11 6 .500-7 4.500-11.500 11-12z'],
  eye: ['M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z', 'M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6'],
  play: ['M8 5l11 7-11 7z', '', 'M8 5l11 7-11 7z'], pause: ['', '', 'M8.500 5v14M15.500 5v14'],
  left: ['', '', 'M15 5l-7 7 7 7'], right: ['', '', 'M9 5l7 7-7 7'],
  loop: ['', '', 'M17 3l4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4M21 13v2a2 2 0 0 1-2 2H3'],
  spark: ['M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z', 'M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z', ''],
  shirt: ['M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 3 0 0 1-8 0z', 'M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 3 0 0 1-8 0z', 'M10 13h4'],
  bolt: ['M13 2 4 14h7l-1 8 10-13h-7z', '', 'M13 2 4 14h7l-1 8 10-13h-7z'],
  staff: ['', 'M5 20 19 4M8.2 16.4l1.6 1.4M11.4 12.700l1.600 1.400M14.600 9.100l1.600 1.400M16 7.500c-1-3-3-4-6-4 1 3 3 4 6 4zM17 7c3 0 4.500 1.500 4.500 4-2.500.500-4.500-1-4.500-4z', ''],
  paw: ['M12 11.500c3 0 5.500 3.200 5.500 6 0 2-1.600 2.800-3.200 2.200-1.500-.600-3.100-.600-4.600 0-1.600.600-3.200-.200-3.200-2.200 0-2.800 2.500-6 5.500-6z', 'M12 11.500c3 0 5.500 3.200 5.500 6 0 2-1.600 2.800-3.200 2.200-1.500-.600-3.100-.600-4.600 0-1.600.600-3.200-.200-3.200-2.200 0-2.800 2.500-6 5.500-6z', 'M5 9.500v1M9 4.500v1.500M15 4.500v1.500M19 9.500v1'],
  vol: ['M4 9h4l5-4v14l-5-4H4z', 'M4 9h4l5-4v14l-5-4H4z', 'M16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12'],
  mute: ['M4 9h4l5-4v14l-5-4H4z', 'M4 9h4l5-4v14l-5-4H4z', 'M17 9.500l5 5M22 9.500l-5 5'],
  full: ['', '', 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'],
  pip: ['M12 12h7v5h-7z', 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M12 12h7v5h-7z'],
  camera: ['M3 8h4l2-3h6l2 3h4v11H3z', 'M3 8h4l2-3h6l2 3h4v11H3z', 'M12 10.500a3 3 0 1 0 0 6 3 3 0 1 0 0-6z'],
  back: ['', 'M12 5a8 8 0 1 1-7.400 5', 'M12 2 8.500 5 12 8'],
  fwd: ['', 'M12 5a8 8 0 1 0 7.400 5', 'M12 2l3.500 3L12 8'],
  trash: ['M6.500 8h11l-.800 11a2 2 0 0 1-2 2H9.300a2 2 0 0 1-2-2z', 'M6.500 8l.800 11a2 2 0 0 0 2 2h5.400a2 2 0 0 0 2-2l.800-11M10 11v6M14 11v6', 'M4 6h16M9 6V4.500A1.500 1.500 0 0 1 10.500 3h3A1.500 1.500 0 0 1 15 4.500V6'],
} satisfies Record<string, [string, string, string]>
export type IconName = keyof typeof icons

export function Icon({ name }: { name: IconName }) {
  const [tone, line, move] = icons[name]
  return <svg className={`i i-${name}`} viewBox="0 0 24 24" aria-hidden="true">
    {tone && <path className="tone" d={tone} />}{line && <path d={line} />}{move && <path className="move" d={move} />}
  </svg>
}

export function Dropdown({ items, onPick, label }: { items: { icon: IconName; label: string }[]; onPick: (n: number) => void; label: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const out = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', out)
    return () => document.removeEventListener('pointerdown', out)
  }, [])
  return (
    <div className={`dd${open ? ' open' : ''}`} ref={ref} onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="trigger" aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        <i /><i /><i />
      </button>
      <AnimatePresence>{open && (
        <motion.div className="pop" role="menu" initial={{ opacity: 0, y: -12, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: .95 }} transition={{ type: 'spring', stiffness: 420, damping: 28 }}>
          {items.map((it, n) => (
            <motion.button type="button" role="menuitem" key={it.label} whileTap={{ scale: .96 }} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0, transition: { delay: .05 + n * .05 } }}
              onClick={() => { setOpen(false); onPick(n) }}><Icon name={it.icon} />{it.label}</motion.button>
          ))}
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

// Headline letters that drop in one by one and jump when hovered.
export function Letters({ text, delay = 0 }: { text: string; delay?: number }) {
  let n = 0
  return <span aria-label={text} role="text">{text.split(' ').map((word, w) => <span key={w} aria-hidden="true">{w > 0 && ' '}<span className="word">{[...word].map((c, k) =>
    <motion.span key={k} className="ch" initial={false} animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
      transition={{ type: 'spring', stiffness: 260, damping: 18, delay: delay + n++ * .012 }}><b>{c}</b></motion.span>)}</span></span>)}</span>
}

// Cycles through words, flipping letter by letter, with a freshly drawn underline each time.
export function Rotator({ words }: { words: string[] }) {
  const [n, setN] = useState(0)
  const calm = useReducedMotion()
  useEffect(() => { if (calm) return; const t = setInterval(() => setN(v => (v + 1) % words.length), 2600); return () => clearInterval(t) }, [calm, words.length])
  return <span className="rot-word">
    <span className="sr">{words.join(', ')}</span>
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={words[n]} aria-hidden="true" className="rot-in" exit={{ opacity: 0, y: '-.6em', filter: 'blur(6px)', transition: { duration: .22 } }}>
        {[...words[n]!].map((c, k) => <motion.span key={k} className="ch" initial={{ opacity: 0, y: '.8em', rotateX: -80 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 17, delay: k * .045 }}><b>{c}</b></motion.span>)}
        <svg className="swoosh" viewBox="0 0 200 20" preserveAspectRatio="none"><motion.path d="M4 13C50 4 118 3 196 9" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: .25, duration: .6 }} /></svg>
      </motion.span>
    </AnimatePresence>
  </span>
}

// Words slide up from behind a mask when scrolled into view.
export function Reveal({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null), seen = useInView(ref, { once: true, amount: .6 })
  return <h2 ref={ref} className="reveal" aria-label={text}>{text.split(' ').map((w, n) => <span key={n} aria-hidden="true">{n > 0 && ' '}<span className="mask"><motion.span initial={{ y: '110%', rotate: 8 }} animate={seen ? { y: 0, rotate: 0 } : {}} transition={{ type: 'spring', stiffness: 160, damping: 18, delay: n * .07 }}>{w}</motion.span></span></span>)}</h2>
}

// Button text that rolls over letter by letter on hover.
export const Roll = ({ text }: { text: string }) => <span className="roll" aria-label={text}>{[...text].map((c, n) => <span key={n} aria-hidden="true" style={{ '--i': n } as CSSProperties} data-c={c === ' ' ? '\u00a0' : c}>{c === ' ' ? '\u00a0' : c}</span>)}</span>

export function CountUp({ to }: { to: number | null }) {
  const [v, setV] = useState(0), calm = useReducedMotion()
  const ref = useRef(null), seen = useInView(ref, { once: true })
  useEffect(() => {
    if (to == null || !seen) return
    if (calm) { setV(to); return }
    const a = animate(0, to, { duration: 1.3, ease: [.16, 1, .3, 1], onUpdate: setV })
    return () => a.stop()
  }, [to, seen, calm])
  return <b ref={ref}>{to == null ? '-' : Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(Math.round(v))}</b>
}

// Pulls its child a little toward the pointer.
export function Magnet({ children, strength = .18 }: { children: ReactNode; strength?: number }) {
  const x = useMotionValue(0), y = useMotionValue(0), sx = useSpring(x, { stiffness: 250, damping: 15 }), sy = useSpring(y, { stiffness: 250, damping: 15 })
  return <motion.div className="magnet" style={{ x: sx, y: sy }}
    onPointerMove={e => { if (e.pointerType !== 'mouse') return; const b = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - b.x - b.width / 2) * strength); y.set((e.clientY - b.y - b.height / 2) * strength * 1.6) }}
    onPointerLeave={() => { x.set(0); y.set(0) }}>{children}</motion.div>
}

// A shower of leaves, hearts and paw prints from a point on screen.
export function burst(el: Element | null, count = 26) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2
  const kinds = ['bit leaf-bit', 'bit leaf-bit', 'bit red-bit', 'bit cyan-bit', 'bit gold-bit']
  for (let n = 0; n < count; n++) {
    const s = document.createElement('i'); s.className = kinds[n % kinds.length]!; s.style.left = x + 'px'; s.style.top = y + 'px'; document.body.append(s)
    const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 150, dx = Math.cos(a) * r, dy = Math.sin(a) * r - 70, spin = Math.random() * 720 - 360
    s.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${spin / 2}deg) scale(1)`, opacity: 1, offset: .55 }, { transform: `translate(${dx * 1.15}px,${dy + 130}px) rotate(${spin}deg) scale(.6)`, opacity: 0 }],
      { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.16,.8,.4,1)' }).onfinish = () => s.remove()
  }
}

export function extractLink(text: string) {
  const hit = text.match(/(?:https?:\/\/)?(?:[\w-]+\.)*tiktok\.com\/[^\s"'<>]*/i)
  return hit ? hit[0] : text.trim()
}

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true }
  catch {
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'
    document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok
  }
}
