import { useEffect, useState, type CSSProperties } from 'react'
import Landscape from './Landscape'
import { edition, now } from './phase'

export const rand = (n: number, k: number) => { const v = Math.sin(n * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v) }
const PAPER = ['#ffd66b', '#fff0b8', '#e8a62c', '#ff6b8a', '#7ef0c0', '#8fd3ff']

export function Confetti({ count }: { count: number }) {
  return <>{Array.from({ length: count }, (_, n) => <i key={n} className="ny-confetti" style={{
    left: `${rand(n, 1) * 100}%`, background: PAPER[n % PAPER.length], width: 5 + rand(n, 2) * 7, height: 9 + rand(n, 3) * 14,
    animationDelay: `${rand(n, 4) * 4}s`, animationDuration: `${3 + rand(n, 5) * 3}s`,
  }} />)}</>
}

/** A year whose changed digits roll from the old one to the new one. */
function Odometer({ year, turned }: { year: number; turned: boolean }) {
  const old = String(year - 1)
  return <b aria-hidden="true" className={turned ? 'go-roll' : ''}>{[...String(year)].map((c, n) =>
    <u key={n} className={c === old[n] ? '' : 'roll'} style={{ animationDelay: `${n * .1}s` }}>
      {c === old[n] ? c : <s style={{ transitionDelay: `${(3 - n) * .12}s` }}><i>{old[n]}</i><i>{c}</i></s>}
    </u>)}</b>
}

/** The last ten seconds: a huge number inside a ring that empties once a second. */
export function FinalCountdown({ second, year }: { second: number; year: number }) {
  return <div className="ny-final" role="alert" aria-label={`${second}`} style={{ '--heat': (11 - second) / 10 } as CSSProperties}>
    <Landscape mood="night" /><i className="ny-heat" />
    <div key={second}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="92" className="track" />
        <circle cx="100" cy="100" r="92" className="ring" pathLength="100" />
        {Array.from({ length: 60 }, (_, n) => <path key={n} d="M100 1v5" transform={`rotate(${n * 6} 100 100)`} />)}
      </svg>
      <b>{second}</b><i className="wave" /><i className="wave late" />
      {Array.from({ length: 14 }, (_, n) => <i key={n} className="ny-spark" style={{ '--a': `${n * 25.7 + second * 13}deg` } as CSSProperties} />)}
    </div>
    <p>Goodbye, {year - 1}</p>
    <ol aria-hidden="true">{Array.from({ length: 10 }, (_, n) => <li key={n} className={n < 11 - second ? 'lit' : ''} />)}</ol>
  </div>
}

/** 00:00. A burst, the year rolls over, the wish, then the curtain closes on the site. */
export default function Midnight({ year, onClose }: { year: number; onClose: () => void }) {
  // replays long after midnight look the same as the real thing
  const [turned, setTurned] = useState(false), [act, setAct] = useState<'greet' | 'wish' | 'end'>('greet')
  useEffect(() => {
    const t = [
      setTimeout(() => setTurned(true), Math.max(500, edition(now()).midnight + 900 - now())),
      setTimeout(() => setAct('wish'), 9_000),
      setTimeout(() => setAct('end'), 17_000),
      setTimeout(onClose, 22_000),
    ]
    return () => t.forEach(clearTimeout)
  }, [])

  return <button type="button" className={`ny-hero act-${act}${turned ? ' turned' : ''}`} onClick={onClose} aria-label={`Happy New Year ${year}. Tap to close`}>
    <Landscape mood="night" />
    <svg className="ny-rockets" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {[12, 30, 70, 88].map((x, n) => <path key={x} pathLength="100" style={{ animationDelay: `${n * .18}s` }} d={`M${50 + (x - 50) * .4} 104Q${x} 70 ${x} ${16 + (n % 2) * 14}`} />)}
    </svg>
    {turned && <><i className="ny-flash" />{[0, 1, 2, 3].map(n => <i key={n} className="ny-shock" style={{ animationDelay: `${n * .24}s` }} />)}<Confetti count={46} /></>}
    {act === 'greet' && <span className="ny-stage">
      <small aria-hidden="true">{[...'Happy New Year'].map((c, n) => <u key={n} style={{ animationDelay: `${.5 + n * .06}s` }}>{c === ' ' ? '\u00a0' : c}</u>)}</small>
      <Odometer year={year} turned={turned} />
      <svg viewBox="0 0 300 24" aria-hidden="true"><path pathLength="100" d="M4 14C60 2 110 22 150 12S250 2 296 12" /></svg>
      <em>A whole new chapter starts now</em>
    </span>}
    {act === 'wish' && <span className="ny-wishes">
      {[`Thank you, ${year - 1}, for every small good thing.`, `May ${year} be kind to you and the people you love.`, 'Good health, calm days and happy surprises.'].map((w, n) =>
        <span key={w} style={{ animationDelay: `${n * 2.5}s` }}>{w}</span>)}
    </span>}
    {act === 'end' && <span className="ny-stage ny-end">
      <img src="/favicon.svg" alt="" width="120" height="120" />
      <small>Enjoy your {year}</small>
      <em>{now() < edition(now()).morning ? 'The fireworks keep going until 01:00' : `The first day of ${year} is yours`}</em>
    </span>}
  </button>
}
