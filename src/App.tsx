import { useEffect, useRef, useState, type CSSProperties, type FormEvent, Suspense, lazy } from 'react'
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'motion/react'
import PandaStage from './panda/PandaStage'
import { LOOK_KEY, savedLook } from './panda/client'
import { FIRST_LOOK, type Look } from './panda/outfit-names'
import Wardrobe from './Wardrobe'
import EventGate from './event/EventGate'
import type { PandaApi } from './panda/engine'
import type { Mood } from './panda/moods'
import type { ApiFailure, Info } from './types'
// The result view is only needed after a link is read, so it loads once the page is idle.
const loadResult = () => import('./Result')
const Result = lazy(loadResult)
// only first-time visitors, or a tap on the menu, ever download the tutorial
const Tour = lazy(() => import('./Tour'))
const TOUR_KEY = 'tour-done'
import Scenery from './Scenery'
import Below from './Below'
import Loading from './Loading'
import ThemeSwitch from './ThemeSwitch'
import { Dropdown, Icon, Letters, Magnet, Roll, Rotator, copyText, extractLink, type IconName } from './ui'

// The panda's speech bubble, typed out as its state changes.
function Bubble({ text, tone }: { text: string; tone: string }) {
  const first = useRef(text)
  return <motion.div className={`bubble ${tone}`} key={text} initial={text === first.current ? false : { scale: .6, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', bounce: .55 }}>
    <span aria-live="polite">{text}</span>
  </motion.div>
}

export default function App() {
  const [url, setUrl] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [data, setData] = useState<Info | null>(null)
  const [toast, setToast] = useState<{ text: string; icon: IconName; id: number } | null>(null), [did, setDid] = useState(''), [focus, setFocus] = useState(false), [shake, setShake] = useState(0)
  const pet = useRef<PandaApi | null>(null), input = useRef<HTMLInputElement>(null), timers = useRef<Record<string, number>>({})
  const { scrollYProgress, scrollY } = useScroll(), bar = useSpring(scrollYProgress), moonY = useTransform(scrollY, [0, 600], [0, 90])
  const hasResult = !!data
  const [look, setLook] = useState<Look>(FIRST_LOOK), [closet, setCloset] = useState(false)
  useEffect(() => setLook(savedLook()), [])
  const [tour, setTour] = useState(false)
  useEffect(() => {
    try { if (localStorage.getItem(TOUR_KEY)) return } catch { return }
    // wait for any New Year opening to finish first
    const t = setInterval(() => { if (document.querySelector('.ny-intro:not([hidden]),.ny-hero,.ny-final,.ny-hush,.ny-finale')) return; clearInterval(t); setTour(true) }, 900)
    return () => clearInterval(t)
  }, [])
  const endTour = () => {
    setTour(false)
    try { localStorage.setItem(TOUR_KEY, '1') } catch { /* private mode */ }
    scrollTo({ top: 0, behavior: 'smooth' })
  }
  const wear = (next: Look) => {
    setLook(next)
    pet.current?.dress(next)
    pet.current?.feel('happy', 1600)
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(next)) } catch { /* private mode */ }
  }
  const openCloset = () => {
    setCloset(true)
    // bring the panda to where it can be seen next to the panel
    requestAnimationFrame(() => document.querySelector('.pet-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  useEffect(() => {
    // one pointer listener feeds the hover spotlight on every .spot element
    let next = 0
    const spot = (e: PointerEvent) => {
      // a finger has no hover, and one layout read per frame is enough for a mouse
      if (e.pointerType !== 'mouse' || next) return
      const el = (e.target as Element).closest?.<HTMLElement>('.spot')
      if (el) next = requestAnimationFrame(() => { next = 0; const b = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - b.x + 'px'); el.style.setProperty('--my', e.clientY - b.y + 'px') })
    }
    // decorations stop moving while the page scrolls
    let rest = 0
    const root = document.documentElement
    const moving = () => { if (!rest) root.classList.add('scrolling'); else clearTimeout(rest); rest = window.setTimeout(() => { rest = 0; root.classList.remove('scrolling') }, 160) }
    addEventListener('scroll', moving, { passive: true })
    addEventListener('pointermove', spot, { passive: true })
    return () => { removeEventListener('pointermove', spot); removeEventListener('scroll', moving) }
  }, [])

  const feel = (mood: Mood, ms?: number) => pet.current?.feel(mood, ms)
  const later = (key: string, fn: () => void, ms: number) => { clearTimeout(timers.current[key]); timers.current[key] = window.setTimeout(fn, ms) }
  const note = (text: string, icon: IconName = 'check') => { setToast({ text, icon, id: Date.now() }); later('toast', () => setToast(null), 2400) }
  const flash = (key: string) => { setDid(key); later('did', () => setDid(''), 1600) }
  const fail = (text: string, mood: Mood) => { setMsg(text); setShake(n => n + 1); feel(mood, 5000) }
  const clear = () => { setUrl(''); setData(null); setMsg('') }

  // the panda's eyes follow the text while you type
  useEffect(() => {
    const el = input.current
    if (!focus || !el) return pet.current?.release()
    const b = el.getBoundingClientRect()
    pet.current?.watch(b.x + Math.min(url.length * 9, b.width), b.y + b.height / 2)
  }, [url, focus])

  // start reading a link as soon as it is in the box, so Download answers sooner
  const early = useRef(new Map<string, Promise<Info>>())
  const read = (link: string) => {
    let hit = early.current.get(link)
    if (!hit) {
      hit = fetch('/api/info?url=' + encodeURIComponent(link)).then(async res => {
        const v = await res.json().catch(() => null) as (Info & ApiFailure) | null
        if (!res.ok || !v) throw Error(v?.error?.message || "Couldn't read that link. Try again in a moment.")
        return v
      })
      early.current.set(link, hit)
      // failures are retried; answers are kept briefly because TikTok's media links expire
      hit.then(() => setTimeout(() => early.current.delete(link), 60_000), () => early.current.delete(link))
    }
    return hit
  }
  useEffect(() => {
    const link = url.trim()
    if (!/^https:\/\/([\w-]+\.)?tiktok\.com\/(@[\w.-]+\/(video|photo)\/\d{15,}|(t\/)?[\w-]{8,})/.test(link)) return
    const t = setTimeout(() => { void read(link).catch(() => {}); void loadResult() }, 300)
    return () => clearTimeout(t)
  }, [url])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!url.trim()) { input.current?.focus(); return fail('Paste a TikTok link first.', 'tears') }
    input.current?.blur(); setMsg(''); setData(null); setBusy(true); feel('think', 30000); void loadResult()
    try {
      const v = await read(url.trim())
      setData(v); feel('happy', 4000); pet.current?.wave()
    } catch (err) { fail(err instanceof Error ? err.message : 'Something went wrong. Try again.', 'cry') }
    setBusy(false)
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) return note('Your clipboard is empty', 'paste')
      setUrl(extractLink(text)); setMsg(''); feel('happy'); pet.current?.wave(); flash('paste'); note('Link pasted')
    } catch { input.current?.focus(); fail('Your browser blocked the clipboard. Long-press the field and choose Paste.', 'sad') }
  }
  async function copy() {
    if (!url.trim()) { setShake(n => n + 1); feel('sus', 1600); return note('Nothing to copy yet', 'copy') }
    if (await copyText(url)) { feel('wink', 1400); flash('copy'); note('Link copied') } else note('Copy failed. Select the text and copy it.', 'close')
  }

  const menu: { icon: IconName; label: string }[] = [{ icon: 'shirt', label: 'Wardrobe' }, { icon: 'paw', label: 'Change expression' }, { icon: 'music', label: 'Do a trick' }, { icon: 'bolt', label: 'How to download' }, { icon: 'trash', label: 'Clear the link' }, { icon: 'spark', label: 'Show the tutorial' }]
  const act = (n: number) => [openCloset, () => pet.current?.cycle(), () => pet.current?.trick(), () => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }), () => { clear(); note('Cleared', 'trash') }, () => setTour(true)][n]?.()

  const say = msg ? msg : busy ? 'Hold on, I’m reading that link…' : hasResult ? 'Got it! Pick a quality below.' : url ? 'Looks good. Tap Download.' : 'Hi! Drop a TikTok link in my box.'

  return <>
    <motion.i className="progress" style={{ scaleX: bar }} />
    <Scenery />
    <EventGate pet={pet} />
    <main>
      <header className="top">
        <a className="brand" href="/"><img src="/favicon.svg" alt="" width="42" height="42" /><span>BambooClip</span></a>
        <div className="tools"><ThemeSwitch /><Dropdown label="Options" items={menu} onPick={act} /></div>
      </header>

      <div className="hero">
        <div className="stage">
          <motion.div className="moon" style={{ y: moonY }} initial={false}><i /><i /><i /></motion.div>
          <div className="orbit" aria-hidden="true">
            {([['hd', 'HD'], ['photo', 'Photo'], ['music', 'MP3']] as const).map(([i, l], n) => <motion.span key={l} className={`chip c${n}`} initial={false}><span><Icon name={i} />{l}</span></motion.span>)}
          </div>
          <Bubble text={say} tone={msg ? 'bad' : hasResult ? 'good' : ''} />
          {/* no entrance animation here: the panda is on screen with the very first paint */}
          <div className="pet-wrap">
            <PandaStage api={pet} />
          </div>
          {/* plain HTML and CSS, so it is there and usable while the 3D is still loading */}
          <div className="dock" role="group" aria-label="Play with the panda">
            {([['shirt', 'Wardrobe', openCloset], ['paw', 'Mood', () => pet.current?.cycle()], ['music', 'Trick', () => pet.current?.trick()], ['bolt', 'Jump', () => pet.current?.jump()]] as const).map(([icon, label, run], n) =>
              <button type="button" key={label} onClick={run} style={{ '--i': n } as CSSProperties}><Icon name={icon} /><span>{label}</span></button>)}
          </div>
          <p className="hint">Drag to turn me, or hold and pull me up. Tap my ears, nose, paws or bamboo.</p>
        </div>

        <div className="intro">
          <h1>
            <span className="glitch"><Letters text="Download TikTok" /></span>
            <span className="line2"><Rotator words={['videos', 'photos', 'sounds']} /></span>
          </h1>
          <p className="sub">Free, no watermark, no sign-up. Paste a link and keep the file.</p>

          <motion.form className="box spot" onSubmit={submit} noValidate initial={false}>
            <motion.div key={shake} className={`field${msg ? ' bad' : ''}`} animate={shake ? { x: [0, -12, 10, -7, 4, 0] } : {}} transition={{ duration: .45 }}>
              <Icon name="link" />
              <input ref={input} type="url" value={url} placeholder={focus ? 'https://…' : 'Paste a TikTok link'} aria-label="TikTok link" autoComplete="off" enterKeyHint="go"
                onChange={e => { setUrl(e.target.value); setMsg('') }}
                onPaste={e => { const t = e.clipboardData.getData('text'); const link = extractLink(t); if (link !== t) { e.preventDefault(); setUrl(link); setMsg(''); note('Link pulled from the shared text') } feel('happy') }}
                onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} />
              <AnimatePresence>{url && <motion.button type="button" className="clear" aria-label="Clear" onClick={() => { clear(); input.current?.focus() }} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 90 }}><Icon name="close" /></motion.button>}</AnimatePresence>
            </motion.div>
            <div className="clip">
              {([['paste', 'Paste', paste], ['copy', 'Copy', copy]] as const).map(([key, label, run]) => <motion.button type="button" key={key} className={`tool spot${did === key ? ' done' : ''}`} onClick={run} whileTap={{ scale: .93 }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={did === key ? 'ok' : key} className="ic" initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 120 }}><Icon name={did === key ? 'check' : key} /></motion.span>
                </AnimatePresence>
                {did === key ? (key === 'copy' ? 'Copied' : 'Pasted') : label}
              </motion.button>)}
            </div>
            <Magnet><motion.button className={`go${busy ? ' loading' : ''}`} disabled={busy} whileTap={{ scale: .96 }}>
              <Icon name="down" />{busy ? <span className="wavy" aria-label="Reading link">{[...'Reading link…'].map((c, n) => <span key={n} aria-hidden="true" style={{ '--i': n } as CSSProperties}>{c === ' ' ? '\u00a0' : c}</span>)}</span> : <Roll text="Download" />}
            </motion.button></Magnet>
          </motion.form>
          <AnimatePresence>{msg && <motion.p id="msg" role="alert" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>{msg}</motion.p>}</AnimatePresence>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {busy && <Loading key="sk" />}
        {data && <Suspense key={data.id} fallback={<Loading />}><Result v={data} feel={feel} note={note} /></Suspense>}
      </AnimatePresence>

      <Below onAsk={() => feel('think', 1500)} onTop={() => { scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => pet.current?.wave(), 600) }} />
      <Wardrobe open={closet} look={look} onWear={wear} onClose={() => setCloset(false)} />
    </main>

    {tour && <Suspense fallback={null}><Tour onClose={endTour} /></Suspense>}

    <div className="toasts" aria-live="polite">
      <AnimatePresence mode="popLayout">{toast && <motion.div key={toast.id} className="toast" initial={{ y: 60, scale: .8, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: 'spring', bounce: .45 }}>
        <Icon name={toast.icon} />{toast.text}<i />
      </motion.div>}</AnimatePresence>
    </div>
  </>
}
