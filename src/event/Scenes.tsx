import { useEffect } from 'react'
import { Confetti } from './Midnight'
import Sunrise from './Sunrise'
import { Drape, Valance } from './Curtain'
import type { Phase } from './phase'

/** The opening: a red velvet curtain with the year on it, then it is drawn aside. */
export function Intro({ phase, year, onDone }: { phase: Phase; year: number; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 4_100); return () => clearTimeout(t) }, [])
  const [big, small] = {
    off: ['', ''],
    day: [`${year} is almost here`, `Today is the last day of ${year - 1}`],
    eve: ['Tonight we count down', 'Stay with us until 00:00'],
    party: [`Happy New Year ${year}`, 'You made it. The sky is still lit'],
    morning: [`Happy New Year ${year}`, 'Welcome to the first day'],
  }[phase]
  return <button type="button" className="ny-curtain" onClick={onDone} aria-label={`${big}. Tap to skip`}>
    <i className="glow" />
    <Drape className="half l" seed={5} />
    <Drape className="half r" seed={23} />
    <Valance className="top" />
    <span className="crest">
      <i className="medal"><img src="/favicon-red.svg" alt="" width="120" height="120" /></i>
      <b>{big}</b>
      <em>{small}</em>
    </span>
  </button>
}

/** Sixteen to eleven seconds: the room goes quiet before the count. */
export function LastMoments({ year }: { year: number }) {
  return <div className="ny-hush" role="status">
    <span>The last moments of {year - 1}</span>
    <span>Make a wish</span>
  </div>
}

/** 01:00: the show says goodnight. */
export function Finale({ year, onClose }: { year: number; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 12_000); return () => clearTimeout(t) }, [])
  return <button type="button" className="ny-finale" onClick={onClose} aria-label="The show is over. Tap to close">
    <Sunrise /><Confetti count={26} />
    <Drape className="edge l" seed={5} w={300} /><Drape className="edge r" seed={23} w={300} /><Valance className="top" />
    <span className="ny-stage ny-end">
      <img src="/favicon-red.svg" alt="" width="120" height="120" />
      <small>That’s a wrap</small>
      <em>Now comes the first sunrise of {year}</em>
      <em>The fireworks return on 31 December {year}</em>
    </span>
  </button>
}
