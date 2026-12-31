import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { PandaApi } from '../panda/engine'
import { fireworks, type Kind } from './fireworks'
import Midnight, { FinalCountdown } from './Midnight'
import { Intro, LastMoments, Finale } from './Scenes'
import { edition, now, type Phase } from './phase'
import './event.css'

const two = (n: number) => String(n).padStart(2, '0')
const words = (y: number) => ({
  day: ['New Year’s Eve', `The last day of ${y - 1}`, 'Until midnight'],
  eve: ['Tonight is the night', 'Stay close, the sky opens at 00:00', `Until ${y}`],
  party: [`Happy New Year ${y}`, 'Fireworks until 01:00', 'The show ends in'],
  morning: [`Hello, ${y}`, 'May your first morning be a bright one', ''],
}) as const

function Countdown({ to, label }: { to: number; label: string }) {
  const [t, setT] = useState(now)
  useEffect(() => { const i = setInterval(() => setT(now()), 250); return () => clearInterval(i) }, [])
  const s = Math.max(0, Math.ceil((to - t) / 1000))
  return <div className="ny-count" role="timer" aria-label={label}>
    <small>{label}</small>
    <div>{[[s / 3600 | 0, 'hours'], [(s / 60 | 0) % 60, 'minutes'], [s % 60, 'seconds']].map(([v, unit]) =>
      <span key={unit as string}><b key={v as number}>{two(v as number)}</b><i>{unit}</i></span>)}</div>
  </div>
}

function Lantern({ side }: { side: 'left' | 'right' }) {
  return <svg className={`ny-lantern ${side}`} viewBox="0 0 60 150" aria-hidden="true">
    <path d="M30 0v34" stroke="#c8962f" strokeWidth="2" />
    <rect x="17" y="32" width="26" height="8" rx="3" fill="#f2c14e" />
    <ellipse cx="30" cy="70" rx="27" ry="32" fill="#c8323c" />
    <path d="M30 38c-22 12-22 52 0 64M30 38c22 12 22 52 0 64M30 38v64" stroke="#f2c14e" strokeWidth="1.6" fill="none" />
    <ellipse cx="30" cy="70" rx="11" ry="17" fill="#ffd66b" opacity=".45" />
    <rect x="17" y="100" width="26" height="8" rx="3" fill="#f2c14e" />
    <path d="M24 108v30M30 108v38M36 108v30" stroke="#f2c14e" strokeWidth="2" strokeLinecap="round" />
  </svg>
}

const Banner = ({ slot, children }: { slot: Element; children: ReactNode }) => createPortal(children, slot)

export default function NewYear({ phase, pet }: { phase: Exclude<Phase, 'off'>; pet: RefObject<PandaApi | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null), show = useRef<ReturnType<typeof fireworks>>(null)
  const [hero, setHero] = useState(false), [quiet, setQuiet] = useState(false)
  const night = phase === 'eve' || phase === 'party'
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // read once: the edition cannot change while its own decorations are up
  const [{ year, midnight: MIDNIGHT, morning: MORNING }] = useState(() => edition(now()))
  const [title, line, label] = words(year)[phase]
  const [slot, setSlot] = useState<Element | null>(null)

  // the banner sits under the header
  useEffect(() => {
    const el = document.createElement('div')
    document.querySelector('.top')?.after(el); setSlot(el)
    return () => el.remove()
  }, [])

  useEffect(() => {
    if (!night || quiet || still) return
    const fx = fireworks(canvas.current!)
    show.current = fx
    let beat = 0
    const big: Kind[] = ['year', 'panda']
    const run = setInterval(() => {
      beat++
      if (phase === 'eve') { if (beat % 20 === 0) fx.launch(); return }
      const t = (now() - MIDNIGHT) / 1000, left = (MORNING - now()) / 1000
      // grand at the start, again every five minutes and for the last minute; gentle in between
      const grand = t < 90 || t % 300 < 25 || left < 60
      if (grand) {
        if (t < 16) return
        if (beat % 28 === 2) fx.launch(big[(beat / 28 | 0) % 2])
        else if (beat % 28 > 9) { fx.launch(); if (beat % 5 === 0) fx.launch() }
      } else if (beat % 7 === 0) fx.launch()
      if (t > 16 && beat % 160 === 80) fx.launch(big[(beat / 160 | 0) % 2])
    }, 400)
    if (phase === 'party') { fx.launch(); fx.launch('willow'); fx.launch('ring') }
    return () => { clearInterval(run); fx.stop(); show.current = null }
  }, [phase, quiet])

  // an opening the first time each part of the day is visited, and a closing when the hour is up
  const [intro, setIntro] = useState(false), [finale, setFinale] = useState(false)
  const before = useRef(phase)
  useEffect(() => {
    if (before.current === 'party' && phase === 'morning') { setHero(false); setFinale(true) }
    before.current = phase
    const key = `ny-intro-${year}-${phase}`
    // at midnight the greeting is the opening
    if (phase === 'party' && now() - MIDNIGHT < 90_000) return
    if (still || new URLSearchParams(location.search).get('event') === 'finale') return
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1') } catch { /* private mode */ }
    setIntro(true)
  }, [phase])

  // the last sixteen seconds
  const [second, setSecond] = useState(0)
  useEffect(() => {
    if (phase !== 'eve') return setSecond(0)
    const i = setInterval(() => { const s = Math.ceil((MIDNIGHT - now()) / 1000); setSecond(s <= 16 && s > 0 ? s : 0) }, 100)
    return () => clearInterval(i)
  }, [phase])

  // the moment itself, also open to replay during the hour
  useEffect(() => {
    if (phase === 'party' && now() - MIDNIGHT < 90_000) setHero(true)
  }, [phase])
  useEffect(() => {
    if (!hero) return
    const cheer = () => { pet.current?.jump(); pet.current?.feel('happy', 2500) }
    cheer()
    const hop = setInterval(cheer, 2600)
    // rockets over the greeting, once the year has turned
    const volley = still ? [] : [1200, 1500, 1900, 2600, 3300, 4200, 5200, 6000, 6300, 6600, 8200, 9600, 10_000, 10_400, 12_500, 13_000, 13_500, 15_000, 15_500, 17_000, 17_200, 17_400, 19_000].map((ms, n) =>
      setTimeout(() => show.current?.launch(n === 10 ? 'panda' : n % 4 === 3 ? 'willow' : n % 3 === 2 ? 'ring' : 'peony'), ms))
    return () => { clearInterval(hop); volley.forEach(clearTimeout) }
  }, [hero])

  return <>
    <div className="ny-sky" aria-hidden="true">
      {night && <><i className="ny-stars" /><i className="ny-moon" />
        <svg className="ny-city" viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 60V38h18V22h16v20h14V12h12v30h22V28h20v18h16V8l8-6 8 6v34h20V24h24v20h14V16h18v28h16V30h22v12h16V10h14v32h20V26h22v14h18V18h16v22h18v20Z" /></svg></>}
      {phase === 'morning' && <i className="ny-rays" />}
    </div>
    {night && !quiet && !still && <canvas ref={canvas} className={`ny-fire${hero ? ' front' : ''}`} aria-hidden="true" />}
    <svg className="ny-garland" viewBox="0 0 400 34" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 4Q50 30 100 6T200 6T300 6T400 4" fill="none" stroke="#c8962f" strokeWidth="1.5" />
      {Array.from({ length: 20 }, (_, n) => <circle key={n} cx={10 + n * 20} cy={[11, 18, 18, 12, 9][n % 5]} r="4" fill={['#ffd66b', '#ff6b8a', '#7ef0c0', '#8fd3ff'][n % 4]} style={{ animationDelay: `${(n % 4) * .4}s` }} />)}
    </svg>
    <div className="ny-hang"><Lantern side="left" /><Lantern side="right" /></div>
    {slot && <Banner slot={slot}>
      <section className={`ny-banner ${phase}`} aria-label={title}>
        <Lantern side="left" /><Lantern side="right" />
        <div className="ny-year" aria-hidden="true">{[...String(year)].map((c, n) => <span key={n} style={{ animationDelay: `${n * .25}s` }}>{c}</span>)}</div>
        <h2>{title}</h2>
        <p>{line}</p>
        {label && <Countdown to={phase === 'party' ? MORNING : MIDNIGHT} label={label} />}
        {night && !still && <div className="ny-actions">
          {phase === 'party' && <button type="button" onClick={() => setHero(true)}>Replay midnight</button>}
          {!quiet && <button type="button" onClick={() => { show.current?.launch('year'); show.current?.launch(); show.current?.launch('willow') }}>Launch fireworks</button>}
          <button type="button" className="ny-quiet" onClick={() => setQuiet(q => !q)}>{quiet ? 'Turn fireworks on' : 'Turn fireworks off'}</button>
        </div>}
      </section>
    </Banner>}
    {intro && !hero && second === 0 && <Intro phase={phase} year={year} onDone={() => setIntro(false)} />}
    {second > 10 && <LastMoments year={year} />}
    {second > 0 && second <= 10 && <FinalCountdown second={second} year={year} />}
    {hero && <Midnight year={year} onClose={() => setHero(false)} />}
    {finale && <Finale year={year} onClose={() => setFinale(false)} />}
  </>
}
