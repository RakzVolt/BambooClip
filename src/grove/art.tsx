// The drawings everything else is built from. All colours come from the theme, so they follow light, dark and events.
import { useEffect, useRef, type CSSProperties } from 'react'

const LEAF = 'M0 0C9-6 20-12 36-10C48-8 56-5 68 3C54 2 44 8 29 9C16 10 7 6 0 0Z'
const rnd = (n: number, k: number) => { const v = Math.sin(n * 12.9 + k * 78.2) * 43758.5453; return v - Math.floor(v) }

/** Light and shadow shared by every drawing. They are only black and white, so the theme colours underneath still decide the hue. */
export const Defs = () => <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
  <linearGradient id="sh-cane" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity=".32" /><stop offset=".3" stopColor="#fff" stopOpacity=".42" /><stop offset=".52" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".42" /></linearGradient>
  <linearGradient id="sh-leaf" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".28" /><stop offset=".45" stopColor="#fff" stopOpacity=".26" /><stop offset=".55" stopColor="#000" stopOpacity=".06" /><stop offset="1" stopColor="#000" stopOpacity=".3" /></linearGradient>
  <linearGradient id="sh-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".14" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".34" /></linearGradient>
  <radialGradient id="sh-ball" cx=".38" cy=".3" r=".75"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#0a1a14" stopOpacity=".38" /></radialGradient>
  <radialGradient id="sh-soft" cx=".4" cy=".3" r=".8"><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#24403a" stopOpacity=".24" /></radialGradient>
  <radialGradient id="halo-fur"><stop offset=".86" stopColor="#fbfdf8" /><stop offset="1" stopColor="#fbfdf8" stopOpacity="0" /></radialGradient>
  <radialGradient id="halo-ink"><stop offset=".86" stopColor="#1d2b26" /><stop offset="1" stopColor="#1d2b26" stopOpacity="0" /></radialGradient>
  <radialGradient id="blush"><stop offset="0" stopColor="#ff8fa3" stopOpacity=".75" /><stop offset="1" stopColor="#ff8fa3" stopOpacity="0" /></radialGradient>
</defs></svg>

export const Leaf = ({ x, y, r, s = 1, c = 'a' }: { x: number; y: number; r: number; s?: number; c?: 'a' | 'b' | 'c' }) =>
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <path className={`lf ${c}`} d={LEAF} /><path d={LEAF} fill="url(#sh-leaf)" />
    <path className="rib" d="M2 0Q30-4 64 2" /><path className="vein" d="M12-1q8-5 17-7M24-2q9-4 18-6M38-2q8-3 13-4M14 0q8 4 16 7M30-1q8 3 14 6" />
  </g>

/** A spray of leaves on a twig. */
export const Fan = ({ x, y, flip = false, s = 1 }: { x: number; y: number; flip?: boolean; s?: number }) =>
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <g className="sway">
    <path className="twig" d="M0 0q16-13 36-15M16-9q4-10 14-14" />
    <Leaf x={30} y={-23} r={-58} c="c" s={.7} /><Leaf x={34} y={-15} r={-38} c="b" s={.95} /><Leaf x={15} y={-8} r={-92} c="c" s={.66} />
    <Leaf x={27} y={-12} r={44} c="c" s={.82} /><Leaf x={35} y={-15} r={8} /><Leaf x={22} y={-11} r={22} c="b" s={.72} />
    </g>
  </g>

/** One cane: rounded segments, swollen joints, and the pale bloom under each one. */
export function Cane({ x, base, h, w, lean = 0 }: { x: number; base: number; h: number; w: number; lean?: number }) {
  const parts = Math.max(2, Math.round(h / (w * 6.5))), len = h / parts
  return <g transform={`rotate(${lean} ${x} ${base})`}>
    {Array.from({ length: parts }, (_, n) => {
      const y = base - len * (n + 1), t = w * (1 - n * .035), l = x - t / 2, r = x + t / 2
      // a segment pinches in a little at the middle and flares into its joints
      const body = `M${l - .6} ${y + 3}Q${l + t * .09} ${y + len / 2} ${l - .6} ${y + len}H${r + .6}Q${r - t * .09} ${y + len / 2} ${r + .6} ${y + 3}Z`
      return <g key={n}>
        <path className="cane" d={body} /><path d={body} fill="url(#sh-cane)" />
        <path className="bloom" d={`M${l} ${y + 4}h${t}v${w / 2.6}h${-t}z`} />
        <path className="grain" d={`M${x - t * .18} ${y + len * .22}v${len * .5}M${x + t * .22} ${y + len * .4}v${len * .34}`} />
        <rect className="joint" x={l - 2} y={y - 1} width={t + 4} height={Math.max(3, w / 4.5)} rx={w / 9} /><rect x={l - 2} y={y - 1} width={t + 4} height={Math.max(3, w / 4.5)} rx={w / 9} fill="url(#sh-cane)" />
        <path className="scar" d={`M${l - 1} ${y + Math.max(5, w / 2.8)}q${t / 2 + 1} 3 ${t + 2} 0`} />
      </g>
    })}
  </g>
}

/** A plush shape: a smooth body, a soft halo where the fur catches the light, and gentle shading. */
export const Fur = ({ x, y, rx, ry, c = 'fur' }: { x: number; y: number; rx: number; ry: number; c?: 'fur' | 'ink' }) => <>
  <ellipse cx={x} cy={y} rx={rx * 1.1} ry={ry * 1.1} fill={`url(#halo-${c})`} />
  <ellipse className={c} cx={x} cy={y} rx={rx} ry={ry} />
  <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#sh-soft)" />
</>

/** A small panda head, for peeking over things. */
export const Face = ({ x, y, s = 1, asleep = false }: { x: number; y: number; s?: number; asleep?: boolean }) =>
  <g transform={`translate(${x} ${y}) scale(${s})`}><g className={asleep ? 'doze' : 'peek'}>
    {[-1, 1].map(k => <g key={k} className="ear" style={{ transformOrigin: `${k * 24}px -20px` }}><Fur x={k * 27} y={-23} rx={13.5} ry={13} c="ink" /><ellipse className="ear-in" cx={k * 27} cy={-22} rx="6" ry="6" /></g>)}
    <Fur x={0} y={0} rx={37} ry={31} />
    {[-1, 1].map(k => <g key={k} transform={`scale(${k} 1)`}>
      <path className="ink" d="M7-9C12-17 23-15 26-5C29 5 24 12 16 11C7 10 3-1 7-9Z" />
      {asleep ? <path className="lid" d="M10-1q5 5 11 0" /> : <g className="eye"><circle className="glint" cx="15" cy="-2" r="6" /><circle className="iris" cx="15" cy="-2" r="4.800" /><circle className="pupil" cx="15" cy="-2" r="2.800" /><circle className="glint" cx="16.600" cy="-3.800" r="1.600" /></g>}
      <ellipse cx="25" cy="13" rx="9" ry="6" fill="url(#blush)" />
    </g>)}
    <path className="ink" d="M-6 8Q0 5 6 8Q5 12.500 0 14Q-5 12.500-6 8Z" /><ellipse className="glint" cx="-2" cy="8.500" rx="1.800" ry=".9" /><path className="mouth" d="M0 14v3M-7 17q3.500 3.500 7 0q3.500 3.500 7 0" />
  </g></g>

/** Marks an element while it is on screen; its loops only run then. */
export function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!ref.current) return
    const seen = new IntersectionObserver(([e]) => e!.target.toggleAttribute('data-on', e!.isIntersecting))
    seen.observe(ref.current)
    return () => seen.disconnect()
  }, [])
  return ref
}

/** Leaves drifting down by day, fireflies once it is dark. */
export const Air = ({ leaves = 7, flies = 10 }) => <>
  {Array.from({ length: leaves }, (_, n) => <i key={`l${n}`} className="fall" style={{ left: `${rnd(n, 1) * 96}%`, '--d': `${9 + rnd(n, 2) * 8}s`, '--w': `${-rnd(n, 3) * 16}s`, '--s': .6 + rnd(n, 4) * .7 } as CSSProperties} />)}
  {Array.from({ length: flies }, (_, n) => <i key={`f${n}`} className="fire-fly" style={{ left: `${4 + rnd(n, 5) * 92}%`, top: `${12 + rnd(n, 6) * 76}%`, '--d': `${4 + rnd(n, 7) * 5}s`, '--w': `${-rnd(n, 8) * 8}s` } as CSSProperties} />)}
</>
