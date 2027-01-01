import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, animate, motion, type Variants } from 'motion/react'
import type { Kind } from './fireworks'
import Landscape from './Landscape'
import { Drape, Valance } from './Curtain'
import { edition, now } from './phase'

export const rand = (n: number, k: number) => { const v = Math.sin(n * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v) }
const PAPER = ['#ffd66b', '#fff0b8', '#e8a62c', '#ff6b8a', '#ff5a6e', '#8fd3ff']

export function Confetti({ count }: { count: number }) {
  return <>{Array.from({ length: count }, (_, n) => <i key={n} className="ny-confetti" style={{
    left: `${rand(n, 1) * 100}%`, background: PAPER[n % PAPER.length], width: 5 + rand(n, 2) * 7, height: 9 + rand(n, 3) * 14,
    animationDelay: `${rand(n, 4) * 4}s`, animationDuration: `${3 + rand(n, 5) * 3}s`,
  }} />)}</>
}

/** How long the greeting counts down before the curtain opens: nothing when midnight has just been counted. */
const lead = () => { const late = now() - edition(now()).midnight; return late >= 0 && late < 5_000 ? 0 : 5_000 }

/** The count: a gold medallion on the closed curtain, one number a second. */
export function FinalCountdown({ second, year }: { second: number; year: number }) {
  return <div className="mn mn-count" role="alert" aria-label={`${second}`}>
    <Drape className="mn-half l" seed={5} /><Drape className="mn-half r" seed={23} /><Valance className="mn-top" />
    <i className="mn-spot" />
    <div className="mn-medal" key={second}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="94" className="track" />
        <circle cx="100" cy="100" r="94" className="ring" pathLength="100" />
      </svg>
      <b>{second}</b>
    </div>
    <p>Goodbye, {year - 1}</p>
  </div>
}

const SCENES = ['count', 'burst', 'rewind', 'calendar', 'lanterns', 'wishes', 'months', 'finale'] as const
type Scene = (typeof SCENES)[number]
const LASTS: Record<Scene, number> = { count: 0, burst: 7_000, rewind: 7_500, calendar: 6_000, lanterns: 7_500, wishes: 8_000, months: 7_000, finale: 9_000 }
// rockets go up only where there is no small text for them to cover
const ROCKETS: Partial<Record<Scene, [number, Kind][]>> = {
  burst: [[200, 'ring'], [600, 'willow'], [1300, 'peony'], [2600, 'palm'], [3800, 'ring'], [5200, 'willow']],
  lanterns: [[900, 'peony'], [3600, 'willow']],
  finale: [[200, 'peony'], [700, 'ring'], [1200, 'willow'], [2000, 'palm'], [2800, 'willow'], [3600, 'peony'], [4200, 'ring'], [4500, 'willow'], [4800, 'peony'], [5600, 'palm']],
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const HOPES = ['Health', 'Joy', 'Calm', 'Luck', 'Love', 'Courage', 'Friends', 'Rest', 'Growth', 'Peace', 'Laughter', 'Home']

const pop = { type: 'spring', stiffness: 260, damping: 17 } as const
const row: Variants = { hide: {}, show: { transition: { staggerChildren: .055, delayChildren: .25 } } }
const letter: Variants = { hide: { opacity: 0, y: 60, rotateX: -100, scale: .4 }, show: { opacity: 1, y: 0, rotateX: 0, scale: 1, transition: pop } }

/** Text that arrives one letter at a time, each flipping up into place. */
const Letters = ({ text, className }: { text: string; className: string }) =>
  <motion.span className={className} variants={row} initial="hide" animate="show" aria-label={text}>
    {text.split(' ').map((word, w) => <span key={w} className="mn-word">{[...word].map((c, n) => <motion.u key={n} variants={letter}>{c}</motion.u>)}</span>)}
  </motion.span>

function Tally({ to, label, delay }: { to: number; label: string; delay: number }) {
  const out = useRef<HTMLElement>(null)
  useEffect(() => {
    const run = animate(0, to, { duration: 1.6, delay, ease: 'easeOut', onUpdate: v => { if (out.current) out.current.textContent = Math.round(v).toLocaleString('en-US') } })
    return () => run.stop()
  }, [])
  return <motion.span className="mn-tally" initial={{ opacity: 0, x: -80 }} animate={{ opacity: 1, x: 0 }} transition={{ ...pop, delay }}>
    <b ref={out}>0</b><i>{label}</i>
  </motion.span>
}

/** Two cannons in the bottom corners. */
const Cannons = () => <>{Array.from({ length: 48 }, (_, n) => {
  const side = n % 2 ? 1 : -1, reach = 10 + rand(n, 6) * 55, height = 35 + rand(n, 7) * 55
  return <motion.i key={n} className="mn-shot" style={{ left: side < 0 ? '0%' : '100%', background: PAPER[n % PAPER.length] }}
    initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
    animate={{ x: `${-side * reach}vw`, y: [`0vh`, `${-height}vh`, `${-height + 40}vh`], rotate: side * (360 + rand(n, 8) * 720), opacity: [1, 1, 0] }}
    transition={{ duration: 2.4 + rand(n, 9), delay: rand(n, 10) * .5, ease: 'easeOut', times: [0, .45, 1] }} />
})}</>

function scene(at: Scene, year: number): ReactNode {
  const old = year - 1, days = (Date.UTC(year, 0, 1) - Date.UTC(old, 0, 1)) / 864e5
  const weekday = (y: number, m: number, d: number) => new Date(y, m, d).toLocaleDateString('en-US', { weekday: 'long' })
  if (at === 'burst') return <>
    <motion.i className="mn-flash" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: .9 }} />
    {[0, 1, 2].map(n => <motion.i key={n} className="mn-ring" initial={{ scale: 0, opacity: 1 }} animate={{ scale: 9, opacity: 0 }} transition={{ duration: 1.6, delay: n * .28, ease: 'easeOut' }} />)}
    <Letters className="mn-ribbon" text="Happy New Year" />
    <span className="mn-year">{[...String(year)].map((c, n) => <motion.u key={n}
      initial={{ opacity: 0, x: (n - 1.5) * 260, y: n % 2 ? 420 : -420, rotate: n % 2 ? 220 : -220, scale: 3 }}
      animate={{ opacity: 1, x: 0, y: [null, 0, -18, 0], rotate: 0, scale: 1 }}
      transition={{ ...pop, delay: 1 + n * .18, y: { duration: 1.2, delay: 1 + n * .18 } }}>{c}</motion.u>)}</span>
    <motion.em initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.6 }}>A whole new chapter starts tonight</motion.em>
    <Cannons />
  </>
  if (at === 'rewind') return <>
    <Letters className="mn-title" text={`Goodbye, ${old}`} />
    <span className="mn-reel">{[0, 1].map(k => <motion.span key={k} initial={{ x: k ? '-55%' : '0%' }} animate={{ x: k ? '0%' : '-55%' }} transition={{ duration: 7.5, ease: 'linear' }}>
      {MONTHS.map((m, n) => <b key={m} style={{ rotate: `${(n % 3 - 1) * 4}deg` }}>{m.slice(0, 3)}</b>)}</motion.span>)}</span>
    <span className="mn-tallies">
    <Tally to={days} label="days you made it through" delay={.9} />
    <Tally to={days * 24} label="hours of them" delay={1.9} />
    <Tally to={days * 1440} label="minutes, every one counted" delay={2.9} />
    </span>
  </>
  if (at === 'calendar') return <>
    <motion.span className="mn-cal" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={pop}>
      <span className="mn-page"><b>{year}</b><strong>1</strong><i>January, {weekday(year, 0, 1)}</i></span>
      <motion.span className="mn-page old" initial={{ rotate: 0, y: 0, opacity: 1 }} animate={{ rotate: [0, -3, 3, 38], y: [0, 0, 0, 620], x: [0, 0, 0, 160], opacity: [1, 1, 1, 0] }} transition={{ duration: 2.4, delay: .8, times: [0, .18, .34, 1] }}>
        <b>{old}</b><strong>31</strong><i>December, {weekday(old, 11, 31)}</i></motion.span>
    </motion.span>
    <motion.em initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.8 }}>Day one of {(Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 864e5}</motion.em>
  </>
  if (at === 'lanterns') return <>
    {HOPES.map((h, n) => <motion.span key={h} className="mn-lamp" style={{ left: `${9 + (n % 4) * 22 + rand(n, 2) * 3}%` }}
      initial={{ y: '115vh', rotate: -6 }} animate={{ y: `${14 + (n / 4 | 0) * 18 + rand(n, 3) * 5}vh`, rotate: [-6, 6, -4, 3] }}
      transition={{ y: { duration: 3.2 + rand(n, 4) * 1.6, delay: n * .14, ease: 'easeOut' }, rotate: { duration: 6, delay: n * .14 } }}><b>{h}</b></motion.span>)}
    <Letters className="mn-title" text="Send your hopes up" />
  </>
  if (at === 'wishes') return <>
    <Letters className="mn-title" text="Three wishes for you" />
    <span className="mn-cards">{[['Thank you', `For every small good thing in ${old}.`], ['Be kind', `May ${year} be gentle to you and the people you love.`], ['Be well', 'Good health, calm days and happy surprises.']].map(([title, text], n) =>
      <motion.span key={title} className="mn-card" initial={{ opacity: 0, x: n % 2 ? 500 : -500, rotateY: n % 2 ? -110 : 110, rotate: n % 2 ? 14 : -14 }} animate={{ opacity: 1, x: 0, rotateY: 0, rotate: (n - 1) * 2 }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 1 + n * .9 }}>
        <b>{title}</b><i>{text}</i></motion.span>)}</span>
  </>
  if (at === 'months') return <>
    <Letters className="mn-title" text="Twelve fresh months" />
    <span className="mn-orbit">
      <motion.img src="/favicon-red.svg" alt="" width="120" height="120" initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...pop, delay: .4 }} />
      <motion.span initial={{ rotate: -140 }} animate={{ rotate: 40 }} transition={{ duration: 7, ease: 'easeOut' }}>
        {MONTHS.map((m, n) => <span key={m} style={{ rotate: `${n * 30}deg` }}><motion.b initial={{ opacity: 0, scale: 0, rotate: 140 - n * 30 }} animate={{ opacity: 1, scale: 1, rotate: -40 - n * 30 }}
          transition={{ rotate: { duration: 7, ease: 'easeOut' }, default: { ...pop, delay: .8 + n * .2 } }}>{m.slice(0, 3)}</motion.b></span>)}
      </motion.span>
    </span>
    <motion.em initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.4 }}>Fill them with good things</motion.em>
  </>
  return <>
    <motion.img className="mn-hero" src="/favicon-red.svg" alt="" width="150" height="150" initial={{ y: -500, scale: 2 }} animate={{ y: 0, scale: 1, rotate: [0, -10, 10, -6, 0] }} transition={{ ...pop, rotate: { duration: 1.6, delay: .9 } }} />
    <span className="mn-year">{[...String(year)].map((c, n) => <motion.u key={n} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1, y: [0, -28, 0] }}
      transition={{ ...pop, delay: .5 + n * .12, y: { duration: .9, delay: 1.6 + n * .12, repeat: 4, repeatDelay: .4 } }}>{c}</motion.u>)}</span>
    <Letters className="mn-ribbon" text={`Enjoy your ${year}`} />
    <motion.em initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }}>{now() < edition(now()).morning ? 'The fireworks keep going until 01:00' : `The first day of ${year} is yours`}</motion.em>
    <Cannons />
  </>
}

/** 00:00: the count, then seven scenes on stage. A tap moves to the next one. */
export default function Midnight({ year, onClose, onBoom }: { year: number; onClose: () => void; onBoom: (k: Kind) => void }) {
  const [wait] = useState(lead)
  const [at, setAt] = useState(wait ? 0 : 1), [second, setSecond] = useState(wait / 1000)
  const now_ = SCENES[at]!, done = useRef(onClose)
  done.current = onClose
  const next = () => at < SCENES.length - 1 ? setAt(at + 1) : done.current()
  useEffect(() => {
    const t = now_ === 'count'
      ? [...Array.from({ length: wait / 1000 }, (_, n) => setTimeout(() => setSecond(wait / 1000 - n), n * 1000)), setTimeout(() => setAt(1), wait)]
      : [setTimeout(next, LASTS[now_]), ...(ROCKETS[now_] ?? []).map(([ms, kind]) => setTimeout(() => onBoom(kind), ms))]
    return () => t.forEach(clearTimeout)
  }, [at])

  return <div className={`mn mn-show act-${now_}`} role="dialog" aria-label={`Happy New Year ${year}`} onClick={() => now_ !== 'count' && next()}>
    {now_ === 'count' ? <FinalCountdown second={second} year={year} /> : <>
      <Landscape mood="night" />
      <i className="mn-rays" /><i className="mn-beam l" /><i className="mn-beam r" />
      <Confetti count={26} />
      <AnimatePresence mode="wait">
        <motion.div key={now_} className={`mn-scene ${now_}`} initial={{ opacity: 0, scale: .85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.18 }} transition={{ duration: .45 }}>
          {scene(now_, year)}
        </motion.div>
      </AnimatePresence>
      <Drape className="mn-half l" seed={5} /><Drape className="mn-half r" seed={23} /><Valance className="mn-top" />
      <span className="mn-dots" aria-hidden="true">{SCENES.slice(1).map((s, n) => <i key={s} className={n + 1 < at ? 'done' : n + 1 === at ? 'on' : ''}>
        <u style={{ animationDuration: `${LASTS[s]}ms` }} /></i>)}</span>
    </>}
    <button type="button" className="mn-close" onClick={e => { e.stopPropagation(); onClose() }} aria-label="Close">Close</button>
  </div>
}
