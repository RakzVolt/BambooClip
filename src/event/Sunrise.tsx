import { useEffect, useRef, type CSSProperties } from 'react'
import Landscape from './Landscape'

// The first sunrise of the year. Two painted sheets with the sun between them; everything that moves
// only slides, turns or fades, which the browser can do without repainting.
const vars = (v: Record<string, string | number>) => v as CSSProperties

const Balloon = () => <svg viewBox="0 0 100 150">
  <path d="M50 4C22 4 6 25 6 49c0 26 24 40 34 56h20c10-16 34-30 34-56C94 25 78 4 50 4Z" fill="#d6283a" />
  <path d="M50 4C36 4 27 25 27 49c0 27 11 41 18 56h10c7-15 18-29 18-56C73 25 64 4 50 4Z" fill="#ffd66b" />
  <path d="M50 4c-6 0-9 21-9 45 0 27 4 41 7 56h4c3-15 7-29 7-56 0-24-3-45-9-45Z" fill="#fff3c4" />
  <path d="M8 58q42 16 84 0l-3 12q-39 15-78 0Z" fill="#4a0a14" />
  <text x="50" y="74" textAnchor="middle" fontSize="13" fontFamily="'Dela Gothic One',sans-serif" fill="#ffe29a">2027</text>
  <path d="M40 105l3 20M60 105l-3 20" stroke="#5a3a1a" strokeWidth="1.5" />
  <circle cx="44" cy="119" r="4" fill="#111" /><circle cx="56" cy="119" r="4" fill="#111" /><circle cx="50" cy="125" r="8" fill="#fff" />
  <ellipse cx="46.5" cy="124" rx="2.4" ry="3" fill="#111" /><ellipse cx="53.5" cy="124" rx="2.4" ry="3" fill="#111" /><circle cx="50" cy="129" r="1.5" fill="#111" />
  <path d="M38 129h24l-3 17H41Z" fill="#9a6a34" /><path d="M39 135h22M40 141h20" stroke="#6f4a20" />
</svg>

export default function Sunrise() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => e!.target.classList.toggle('lit', e!.isIntersecting))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  return <div ref={box} className="sunup" aria-hidden="true">
    <Landscape mood="dawn-sky" />
    <i className="sr-rays" />
    {[0, 1, 2].map(n => <i key={n} className={`sr-cloud c${n}`} />)}
    <i className="sr-sun" />
    <Landscape mood="dawn-land" />
    <i className="sr-shine" />
    <span className="sr-balloon"><Balloon /></span>
    <span className="sr-balloon far"><Balloon /></span>
    <span className="sr-flock">{[0, 1, 2, 3, 4].map(n => <svg key={n} viewBox="0 0 24 10" style={vars({ '--n': n })}><path d="M1 8Q7 0 12 7Q17 0 23 8" /></svg>)}</span>
    {Array.from({ length: 7 }, (_, n) => <i key={n} className="sr-petal" style={vars({ '--x': `${(n * 37) % 100}%`, '--d': `${7 + (n % 5)}s`, '--w': `-${(n * 1.3) % 9}s`, '--c': ['#ffb3c6', '#ffd66b', '#fff3c4', '#ff8aa8'][n % 4]! })} />)}
  </div>
}
