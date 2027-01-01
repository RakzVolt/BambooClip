import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { PandaApi } from '../panda/engine'
import { fireworks, type Kind } from './fireworks'
import Midnight, { FinalCountdown } from './Midnight'
import { Intro, LastMoments, Finale } from './Scenes'
import { edition, now, type Phase } from './phase'
import Landscape from './Landscape'
import Decor from './Decor'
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

const Lamps = () => <>{['l', 'r'].map(side => <span key={side} className={`ny-lamp ${side}`} aria-hidden="true"><i /></span>)}</>

const Banner = ({ slot, children }: { slot: Element; children: ReactNode }) => createPortal(children, slot)

export default function NewYear({ phase, pet }: { phase: Exclude<Phase, 'off'>; pet: RefObject<PandaApi | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null), show = useRef<ReturnType<typeof fireworks>>(null)
  const front = useRef<HTMLCanvasElement>(null), big_ = useRef<ReturnType<typeof fireworks>>(null)
  const [hero, setHero] = useState(false), [quiet, setQuiet] = useState(false)
  const mood = phase === 'eve' || phase === 'party' ? 'night' : phase === 'day' ? 'day' : 'dawn'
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

  // the fireworks in the banner run all through the event
  const sky = !still && !quiet && !!slot && !hero
  useEffect(() => {
    if (!sky) return
    const fx = fireworks(canvas.current!)
    show.current = fx
    let beat = 0
    const big: Kind[] = ['year', 'panda']
    const run = setInterval(() => {
      beat++
      if (phase !== 'party') { if (beat % (phase === 'eve' ? 6 : 4) === 0) fx.launch(); return }
      const t = (now() - MIDNIGHT) / 1000, left = (MORNING - now()) / 1000
      // grand at the start, again every five minutes and for the last minute; gentle in between
      const grand = t < 90 || t % 300 < 25 || left < 60
      if (beat % (grand ? 2 : 4) === 0) fx.launch()
      if (beat % (grand ? 24 : 90) === 12) fx.launch(big[(beat / 24 | 0) % 2])
    }, 500)
    const first = setTimeout(() => { fx.launch('ring'); fx.launch('willow') }, 300)
    return () => { clearInterval(run); clearTimeout(first); fx.stop(); show.current = null }
  }, [sky, phase])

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
    const hop = setInterval(cheer, 4000)
    // rockets over the greeting, once the year has turned
    const fx = still ? null : fireworks(front.current!)
    big_.current = fx
    const volley = !fx ? [] : [1200, 1500, 1900, 2600, 3300, 4200, 5200, 6000, 6300, 6600, 8200, 9600, 10_000, 10_400, 12_500, 13_000, 13_500, 15_000, 15_500, 17_000, 17_200, 17_400, 19_000].map((ms, n) =>
      setTimeout(() => fx.launch(n === 10 ? 'panda' : n % 4 === 3 ? 'willow' : n % 5 === 4 ? 'palm' : n % 3 === 2 ? 'ring' : 'peony'), ms))
    return () => { clearInterval(hop); volley.forEach(clearTimeout); fx?.stop(); big_.current = null }
  }, [hero])

  return <>
    {hero && !still && <canvas ref={front} className="ny-fire front" aria-hidden="true" />}
    <Decor quiet={quiet || still} />
    {slot && <Banner slot={slot}>
      <section className={`ny-banner ${phase}`} aria-label={title}>
        <Landscape mood={mood} />
        {sky && <canvas ref={canvas} className="ny-sky" aria-hidden="true" />}
        <Lamps />
        <div className="ny-front">
          <div className="ny-year" aria-hidden="true">{[...String(year)].map((c, n) => <span key={n} style={{ animationDelay: `${.2 + n * .12}s` }}>{c}</span>)}</div>
          <h2>{title}</h2>
          <p>{line}</p>
          {label && <Countdown to={phase === 'party' ? MORNING : MIDNIGHT} label={label} />}
          {!still && <div className="ny-actions">
            {(phase === 'party' || phase === 'morning') && <button type="button" onClick={() => setHero(true)}>{phase === 'party' ? 'Replay midnight' : 'Watch midnight again'}</button>}
            {!quiet && <button type="button" onClick={() => { show.current?.launch('year'); show.current?.launch('willow'); show.current?.launch('ring') }}>Launch fireworks</button>}
            <button type="button" className="ny-quiet" onClick={() => setQuiet(q => !q)}>{quiet ? 'Turn fireworks on' : 'Turn fireworks off'}</button>
          </div>}
        </div>
      </section>
    </Banner>}
    {intro && !hero && second === 0 && <Intro phase={phase} year={year} onDone={() => setIntro(false)} />}
    {second > 10 && <LastMoments year={year} />}
    {second > 0 && second <= 10 && <FinalCountdown second={second} year={year} />}
    {hero && <Midnight year={year} onClose={() => setHero(false)} />}
    {finale && <Finale year={year} onClose={() => setFinale(false)} />}
  </>
}
