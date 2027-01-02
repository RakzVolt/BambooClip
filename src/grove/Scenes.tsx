// The drawings between and inside the sections.
import { motion } from 'motion/react'
import { Air, Cane, Face, Fan, Fur, useOnScreen } from './art'

/** A strip of hills with bamboo and a panda peeking over, above a section. */
export function Ridge({ flip = false }) {
  const ref = useOnScreen<HTMLDivElement>()
  return <div ref={ref} className={`ridge-band${flip ? ' flip' : ''}`} aria-hidden="true">
    <svg className="art" viewBox="0 0 800 130" preserveAspectRatio="xMidYMax slice">
      <path className="far" d="M0 100Q90 40 180 82T380 70T590 60T800 84V130H0Z" /><path d="M0 100Q90 40 180 82T380 70T590 60T800 84V130H0Z" fill="url(#sh-haze)" />
      <Cane x={238} base={122} h={104} w={9} lean={-4} /><Cane x={256} base={124} h={78} w={7} lean={3} /><Cane x={552} base={122} h={110} w={9} lean={4} /><Cane x={534} base={124} h={70} w={6} lean={-3} />
      <Fan x={237} y={36} flip s={.8} /><Fan x={258} y={62} s={.6} /><Fan x={556} y={30} s={.8} /><Fan x={532} y={66} flip s={.6} />
      <motion.g initial={{ y: 60 }} whileInView={{ y: 0 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 90, damping: 11, delay: .2 }}><Face x={400} y={98} /></motion.g>
      <path className="near" d="M0 118Q120 88 250 112T400 106T560 114T800 102V130H0Z" />
      <path d="M0 118Q120 88 250 112T400 106T560 114T800 102V130H0Z" fill="url(#sh-haze)" opacity=".6" />
      {[370, 430].map(x => <g key={x}><Fur x={x} y={109} rx={13} ry={10} c="ink" /><path className="toe" d={`M${x - 5} 112v5M${x} 113v5M${x + 5} 112v5`} /></g>)}
      {[60, 140, 318, 486, 640, 730].map((x, n) => <path key={x} className="tuft" d={`M${x} ${122 + n % 2 * 5}q-3-14-9-19q9 3 11 14q0-15 4-23q3 11 0 22q5-12 12-14q-7 8-9 21Z`} />)}
    </svg>
  </div>
}

/** A sprig that draws itself under a heading. */
export const Sprig = () => <svg className="art sprig" viewBox="0 0 220 26" aria-hidden="true">
  <motion.path className="twig" d="M4 16Q60 4 112 14T212 10" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.1 }} />
  {[[40, 10, -38], [78, 10, 34], [126, 15, -34], [166, 14, 30], [208, 10, -20]].map(([x, y, r], n) =>
    <motion.path key={n} className="lf a" d="M0 0C6-6 17-7 28 0C17 5 7 5 0 0Z" style={{ x, y, rotate: r, originX: 0, originY: .5 }} initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', delay: .35 + n * .14 }} />)}
</svg>

/** Evening by the pond: the closing picture of the page. */
export function FootScene() {
  const ref = useOnScreen<HTMLDivElement>()
  return <div ref={ref} className="foot-scene" aria-hidden="true">
    <svg className="art" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice">
      <path className="far" d="M0 220L110 104q10-12 20 0L232 200L330 130q10-11 20 0L470 226L600 96q11-13 22 0L800 240V300H0Z" />
      <path d="M0 220L110 104q10-12 20 0L232 200L330 130q10-11 20 0L470 226L600 96q11-13 22 0L800 240V300H0Z" fill="url(#sh-haze)" />
      <path className="snow" d="M92 123L110 104q10-12 20 0l19 18l-14-4l-8 12l-9-13l-9 11ZM582 115l18-19q11-13 22 0l19 19l-15-5l-8 13l-10-14l-9 11ZM315 145l15-15q10-11 20 0l16 15l-13-4l-7 10l-8-11l-8 9Z" />
      <path className="mid" d="M0 240Q130 180 270 232T540 228T800 214V300H0Z" /><path d="M0 240Q130 180 270 232T540 228T800 214V300H0Z" fill="url(#sh-haze)" opacity=".5" />
      <ellipse className="pond" cx="400" cy="286" rx="330" ry="34" /><path className="ripple" d="M180 280h70M520 292h96M330 296h44M600 276h40" />
      {[[60, 270, 13, -4], [92, 210, 9, 3], [128, 140, 7, -2], [740, 276, 13, 4], [706, 200, 9, -3], [672, 136, 7, 2]].map(([x, h, w, l]) => <Cane key={x} x={x!} base={300} h={h!} w={w!} lean={l} />)}
      <Fan x={62} y={62} s={1.4} /><Fan x={66} y={160} flip /><Fan x={96} y={126} s={1.1} /><Fan x={736} y={56} flip s={1.4} /><Fan x={732} y={170} /><Fan x={702} y={136} flip s={1.1} />
      {/* a panda asleep on a rock */}
      <path className="rock" d="M140 300q6-44 60-42q30-18 70 2q40 8 38 40Z" /><path d="M140 300q6-44 60-42q30-18 70 2q40 8 38 40Z" fill="url(#sh-ball)" />
      <Fur x={230} y={247} rx={46} ry={25} /><Fur x={263} y={258} rx={21} ry={12} c="ink" /><Fur x={213} y={263} rx={19} ry={10} c="ink" />
      <Face x={188} y={240} s={.82} asleep />
      <g className="snooze"><text x="212" y="196">z</text><text x="228" y="178">z</text><text x="246" y="158">z</text></g>
    </svg>
    {[14, 82].map((x, n) => <span key={x} className="lamp" style={{ left: `${x}%`, animationDelay: `${-n * 1.7}s` }}>
      <svg className="art" viewBox="0 0 40 90"><path className="twig" d="M20 0v26" /><rect className="cap" x="11" y="24" width="18" height="6" rx="2" /><ellipse className="paper" cx="20" cy="47" rx="17" ry="19" /><path className="ribs" d="M20 28v38M10 32q-8 15 0 30M30 32q8 15 0 30" /><rect className="cap" x="11" y="64" width="18" height="6" rx="2" /><path className="twig" d="M20 70v14M16 72v9M24 72v9" /></svg>
    </span>)}
    <Air leaves={4} flies={9} />
  </div>
}
