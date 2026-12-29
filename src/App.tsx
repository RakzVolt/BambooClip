import { useEffect, useRef, useState, type CSSProperties, type FormEvent, Suspense, lazy } from 'react'
import { AnimatePresence, motion, useScroll, useSpring, useTransform, type Variants } from 'motion/react'
import PandaStage from './panda/PandaStage'
import { LOOK_KEY, savedLook } from './panda/client'
import { FIRST_LOOK, type Look } from './panda/outfit-names'
import Wardrobe from './Wardrobe'
import type { PandaApi } from './panda/engine'
import type { Mood } from './panda/moods'
import type { ApiFailure, Info } from './types'
// The result view is only needed after a link is read, so it loads once the page is idle.
const loadResult = () => import('./Result')
const Result = lazy(loadResult)
import Scenery from './Scenery'
import ThemeSwitch from './ThemeSwitch'
import { Dropdown, Icon, Letters, Magnet, Reveal, Roll, Rotator, burst, copyText, extractLink, type IconName } from './ui'

const rise: Variants = { hidden: { opacity: 0, y: 30 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 130, damping: 17 } } }
const steps: [IconName, string, string][] = [
  ['link', 'Copy the link', 'Open the video in TikTok, tap Share, then tap Copy link.'],
  ['paste', 'Paste it here', 'Tap the Paste button, then Download.'],
  ['down', 'Save the file', 'Watch the preview, pick a quality and save it.'],
]
const kinds: [IconName, string, string][] = [
  ['hd', 'Video', 'MP4 without the watermark, in HD when TikTok has it.'],
  ['photo', 'Photo slides', 'Swipe through a photo post. Save one picture or all of them, Live Photos included.'],
  ['music', 'Sound', 'Keep the audio as an MP3 and preview it before you save.'],
]
const faq: [string, string][] = [
  ['Does it cost anything?', 'No. It is free and you don’t need an account.'],
  ['Where does the file go?', 'To your browser’s Downloads folder. On iPhone, look in the Files app.'],
  ['Why won’t my link work?', 'The post may be private or deleted. Check that it still opens, then copy the link again from TikTok’s Share menu.'],
  ['Can I use the videos anywhere?', 'The video still belongs to the person who made it. Ask them before you post it again.'],
]

// The panda's speech bubble, typed out as its state changes.
function Bubble({ text, tone }: { text: string; tone: string }) {
  const first = useRef(text)
  return <motion.div className={`bubble ${tone}`} key={text} initial={text === first.current ? false : { scale: .6, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', bounce: .55 }}>
    <span aria-live="polite">{text}</span>
  </motion.div>
}

function Faq({ q, a, open, toggle }: { q: string; a: string; open: boolean; toggle: () => void }) {
  return <motion.div className={`faq spot${open ? ' open' : ''}`} variants={rise}>
    <button type="button" aria-expanded={open} onClick={toggle}><span>{q}</span><i className="plus" /></button>
    <AnimatePresence initial={false}>{open && <motion.div className="answer" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
      <motion.p initial={{ y: -10, filter: 'blur(6px)' }} animate={{ y: 0, filter: 'blur(0px)' }}>{a}</motion.p>
    </motion.div>}</AnimatePresence>
  </motion.div>
}

export default function App() {
  const [url, setUrl] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [data, setData] = useState<Info | null>(null)
  const [toast, setToast] = useState<{ text: string; icon: IconName; id: number } | null>(null), [did, setDid] = useState(''), [focus, setFocus] = useState(false), [asked, setAsked] = useState(0), [shake, setShake] = useState(0)
  const pet = useRef<PandaApi | null>(null), input = useRef<HTMLInputElement>(null), timers = useRef<Record<string, number>>({})
  const { scrollYProgress, scrollY } = useScroll(), bar = useSpring(scrollYProgress), moonY = useTransform(scrollY, [0, 600], [0, 90])
  const hasResult = !!data
  const [look, setLook] = useState<Look>(FIRST_LOOK), [closet, setCloset] = useState(false)
  useEffect(() => setLook(savedLook()), [])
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

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!url.trim()) { input.current?.focus(); return fail('Paste a TikTok link first.', 'tears') }
    input.current?.blur(); setMsg(''); setData(null); setBusy(true); feel('think', 30000); void loadResult()
    try {
      const res = await fetch('/api/info?url=' + encodeURIComponent(url.trim()))
      const v = await res.json().catch(() => null) as (Info & ApiFailure) | null
      if (!res.ok || !v) throw Error(v?.error?.message || "Couldn't read that link. Try again in a moment.")
      setData(v); feel('happy', 4000); pet.current?.jump(); pet.current?.wave(); burst(document.getElementById('face'), 34)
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

  const menu: { icon: IconName; label: string }[] = [{ icon: 'shirt', label: 'Wardrobe' }, { icon: 'paw', label: 'Change expression' }, { icon: 'music', label: 'Do a trick' }, { icon: 'bolt', label: 'How to download' }, { icon: 'trash', label: 'Clear the link' }]
  const act = (n: number) => [openCloset, () => pet.current?.cycle(), () => pet.current?.trick(), () => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }), () => { clear(); note('Cleared', 'trash') }][n]?.()

  const say = msg ? msg : busy ? 'Hold on, I’m reading that link…' : hasResult ? 'Got it! Pick a quality below.' : url ? 'Looks good. Tap Download.' : 'Hi! Drop a TikTok link in my box.'

  return <>
    <motion.i className="progress" style={{ scaleX: bar }} />
    <Scenery />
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
        {busy && <motion.div key="sk" className="result skeleton" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .96 }}>
          <div className="stalk-load" aria-hidden="true">{Array.from({ length: 8 }, (_, n) => <i key={n} style={{ '--i': n } as CSSProperties} />)}</div>
          {[52, 320, 18, 18, 76].map((h, n) => <div key={n} className="sk" style={{ height: h }} />)}
        </motion.div>}
        {data && <Suspense key={data.id} fallback={null}><Result v={data} feel={feel} note={note} /></Suspense>}
      </AnimatePresence>

      <section id="how">
        <Reveal text="How to download" />
        <motion.ol className="steps" initial="hidden" whileInView="show" viewport={{ once: true, amount: .2 }} variants={{ show: { transition: { staggerChildren: .22 } } }}>
          <motion.i className="stem" aria-hidden="true" variants={{ hidden: { '--grow': 0 }, show: { '--grow': 1, transition: { duration: 1.2, ease: 'easeInOut' } } }} />
          {steps.map(([i, t, d], n) => <motion.li key={t} variants={rise}>
            <span className="node">{n + 1}</span>
            <div className="card spot"><span className="badge-ic"><Icon name={i} /></span><div><h3>{t}</h3><p>{d}</p></div></div>
          </motion.li>)}
        </motion.ol>
      </section>

      <section>
        <Reveal text="What you can save" />
        <motion.div className="kinds" initial="hidden" whileInView="show" viewport={{ once: true, amount: .2 }} variants={{ show: { transition: { staggerChildren: .14 } } }}>
          {kinds.map(([i, t, d], n) => <motion.article key={t} className={`kind spot k${n}`} variants={rise} whileHover={{ y: -8 }}
            onPointerMove={e => { if (e.pointerType !== 'mouse') return; const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--rx', ((e.clientY - b.y) / b.height - .5) * -9 + 'deg'); e.currentTarget.style.setProperty('--ry', ((e.clientX - b.x) / b.width - .5) * 9 + 'deg') }}
            onPointerLeave={e => { e.currentTarget.style.setProperty('--rx', '0deg'); e.currentTarget.style.setProperty('--ry', '0deg') }}>
            <div className="tilt"><span className="big-ic"><Icon name={i} /></span><h3>{t}</h3><p>{d}</p></div>
          </motion.article>)}
        </motion.div>
      </section>

      <section>
        <Reveal text="Questions people ask" />
        <motion.div className="faqs" initial="hidden" whileInView="show" viewport={{ once: true, amount: .2 }} variants={{ show: { transition: { staggerChildren: .09 } } }}>
          {faq.map(([q, a], n) => <Faq key={q} q={q} a={a} open={asked === n} toggle={() => { setAsked(asked === n ? -1 : n); feel('think', 1500) }} />)}
        </motion.div>
      </section>

      <footer>
        <motion.img src="/favicon.svg" alt="" width="96" height="96" initial={{ y: 70 }} whileInView={{ y: 14 }} viewport={{ once: true }} transition={{ type: 'spring', bounce: .6 }} />
        <div>
          <p>Only save videos you made or have permission to use.</p>
          <button type="button" onClick={() => { scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => pet.current?.wave(), 600) }}>Back to the top</button>
        </div>
      </footer>
      <Wardrobe open={closet} look={look} onWear={wear} onClose={() => setCloset(false)} />
    </main>

    <div className="toasts" aria-live="polite">
      <AnimatePresence mode="popLayout">{toast && <motion.div key={toast.id} className="toast" initial={{ y: 60, scale: .8, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: 'spring', bounce: .45 }}>
        <Icon name={toast.icon} />{toast.text}<i />
      </motion.div>}</AnimatePresence>
    </div>
  </>
}
