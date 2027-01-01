import { useEffect } from 'react'
import { Confetti } from './Midnight'
import Landscape from './Landscape'
import type { Phase } from './phase'

/** The opening: two doors part and the night (or day) is announced. */
export function Intro({ phase, year, onDone }: { phase: Phase; year: number; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 4_200); return () => clearTimeout(t) }, [])
  const [big, small] = {
    off: ['', ''],
    day: [`${year} is almost here`, `Today is the last day of ${year - 1}`],
    eve: ['Tonight we count down', 'Stay with us until 00:00'],
    party: [`Happy New Year ${year}`, 'You made it. The sky is still lit'],
    morning: [`Good morning, ${year}`, 'The first sunrise of the year'],
  }[phase]
  return <button type="button" className={`ny-intro ${phase}`} onClick={onDone} aria-label={`${big}. Tap to skip`}>
    <i className="door left" /><i className="door right" />
    <span>
      <i className="seal">{String(year).slice(2)}</i>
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
    <Landscape mood="night" /><Confetti count={26} />
    <span className="ny-stage ny-end">
      <img src="/favicon.svg" alt="" width="120" height="120" />
      <small>That’s a wrap</small>
      <em>The first hour of {year} is done</em>
      <em>See you again on 31 December {year}</em>
    </span>
  </button>
}
