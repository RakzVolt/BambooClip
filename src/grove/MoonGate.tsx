// The garden the panda stands in: a round moon gate with mountains, a pagoda, a pond and bamboo behind it.
import { Cane, Fan, Leaf, useOnScreen } from './art'

// Whatever moves lives in its own layer, so the big drawing underneath is painted only once.
export default function MoonGate() {
  const ref = useOnScreen<HTMLDivElement>()
  return <div ref={ref} className="gate-wrap">
  <svg className="art gate-art" viewBox="0 0 400 400" aria-hidden="true">
    <defs>
      <clipPath id="gate-hole"><circle cx="200" cy="200" r="178" /></clipPath>
      <linearGradient id="gate-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="sky-a" /><stop offset="1" className="sky-b" /></linearGradient>
      <radialGradient id="gate-glow"><stop offset="0" className="glow-a" /><stop offset="1" className="glow-b" /></radialGradient>
    </defs>
    <g clipPath="url(#gate-hole)">
      <rect width="400" height="400" fill="url(#gate-sky)" />
      <circle cx="286" cy="104" r="86" fill="url(#gate-glow)" /><circle className="orb" cx="286" cy="104" r="30" /><circle cx="286" cy="104" r="30" fill="url(#sh-ball)" opacity=".45" />
      <g className="night">
        <circle className="crater" cx="277" cy="97" r="7" /><circle className="crater" cx="296" cy="112" r="5" />
        {[[70, 80], [120, 52], [170, 96], [222, 50], [340, 160], [52, 150], [150, 130], [330, 66]].map(([x, y], n) => <circle key={n} className="star" cx={x} cy={y} r={n % 3 ? 1.6 : 2.6} />)}
      </g>
      {[['far', 'M0 262L30 224L44 212L56 188Q64 178 72 188L84 214L96 222L120 246L140 214L168 166Q177 154 186 166L206 206L222 214L252 262L276 236L298 212Q306 203 314 212L340 248L360 258L400 300V400H0Z'],
      ].map(([c, d]) => <g key={c}><path className={c} d={d} /><path d={d} fill="url(#sh-haze)" /></g>)}
      <path className="snow" d="M152 192L168 166Q177 154 186 166L203 199L192 192L186 204L178 190L170 203L164 189Z M46 207L56 188Q64 178 72 188L82 209L73 204L68 214L61 202L54 212Z" />
      <path className="gully" d="M177 166q-8 34-30 60M181 176q6 26 28 46M64 186q-6 24-24 40M306 210q-4 28-26 46" />
      <ellipse className="mist" cx="110" cy="262" rx="150" ry="15" /><ellipse className="mist" cx="330" cy="280" rx="130" ry="12" />
      <path className="mid" d="M0 292Q70 232 140 284T290 278T400 262V400H0Z" /><path d="M0 292Q70 232 140 284T290 278T400 262V400H0Z" fill="url(#sh-haze)" />
      {[[176, 286, 1], [192, 290, .75], [262, 282, .9], [278, 278, 1.15], [292, 282, .7], [230, 288, .6]].map(([x, y, s]) =>
        <path key={x} className="pine" transform={`translate(${x} ${y}) scale(${s})`} d="M0-34L8-20H4L11-9H6L14 2H2V8H-2V2H-14L-6-9H-11L-4-20H-8Z" />)}
      <g className="pagoda" transform="translate(96 196)">
        {[0, 1, 2].map(n => { const w = 24 + n * 8, y = n * 26; return <g key={n}>
          <rect className="wall" x={-w * .55} y={y + 11} width={w * 1.1} height="16" /><rect x={-w * .55} y={y + 11} width={w * 1.1} height="16" fill="url(#sh-cane)" />
          <path className="post" d={`M${-w * .42} ${y + 12}v15M${w * .42} ${y + 12}v15`} /><path className="win" d={`M-4.5 ${y + 26}v-7a4.5 4.5 0 0 1 9 0v7z`} />
          <path className="roof" d={`M${-w - 6} ${y + 9}Q${-w * .5} ${y + 9} 0 ${y - 7}Q${w * .5} ${y + 9} ${w + 6} ${y + 9}Q${w} ${y + 15} ${w * .6} ${y + 13}Q0 ${y + 11} ${-w * .6} ${y + 13}Q${-w} ${y + 15} ${-w - 6} ${y + 9}Z`} />
          <path className="tile" d={`M0 ${y - 5}v17M${-w * .3} ${y + 3}l${-w * .16} 9M${w * .3} ${y + 3}l${w * .16} 9M${-w * .58} ${y + 8}l${-w * .16} 4M${w * .58} ${y + 8}l${w * .16} 4`} />
        </g> })}
        <path className="roof" d="M-1.6-6v-16h3.2v16z" /><circle className="win" cx="0" cy="-23" r="3.6" /><rect className="step" x="-30" y="79" width="60" height="7" rx="2" />
      </g>
      <path className="near" d="M0 318Q90 286 190 318T400 306V400H0Z" /><path d="M0 318Q90 286 190 318T400 306V400H0Z" fill="url(#sh-haze)" opacity=".5" />
      <g transform="translate(0 -28)">
      <ellipse className="bank" cx="200" cy="362" rx="158" ry="34" /><ellipse className="pond" cx="200" cy="362" rx="150" ry="30" /><ellipse cx="200" cy="362" rx="150" ry="30" fill="url(#sh-haze)" />
      <ellipse className="reflect" cx="262" cy="350" rx="22" ry="3" /><ellipse className="reflect" cx="266" cy="359" rx="15" ry="2.4" /><ellipse className="reflect" cx="260" cy="368" rx="9" ry="2" />
      <path className="ripple" d="M92 356h40M246 374h52M150 378h30M118 370h18M196 346h26" />
      {[[122, 366, 24], [270, 362, 19], [146, 381, 14]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) scale(1 .38)`}>
        <path className="pad" d={`M0 0L${r! * .9} ${-r! * .42}A${r} ${r} 0 1 1 ${r! * .9} ${r! * .42}Z`} /><path className="vein" d={`M0 0L${-r!} 0M0 0L${-r! * .6} ${-r! * .75}M0 0L${-r! * .6} ${r! * .75}M0 0L${r! * .2} ${-r!}M0 0L${r! * .2} ${r}`} /></g>)}
      <g className="lotus" transform="translate(276 358)">{[-68, 68, -38, 38, 0].map(a => <path key={a} transform={`rotate(${a})`} d="M0 2C-9-6-7-19 0-26C7-19 9-6 0 2Z" />)}<circle cy="-4" r="4" /></g>
      </g>
      <Cane x={44} base={372} h={290} w={13} lean={-3} /><Cane x={68} base={380} h={214} w={9} lean={2} /><Cane x={358} base={374} h={270} w={13} lean={3} /><Cane x={334} base={384} h={170} w={8} lean={-2} />
      <Fan x={45} y={130} s={1.15} /><Fan x={41} y={214} flip s={.9} /><Fan x={70} y={196} s={.8} /><Fan x={356} y={152} flip s={1.15} /><Fan x={362} y={244} s={.85} /><Fan x={333} y={232} flip s={.75} />
      {[['M18 374q4-24 26-26l14-13q22-6 32 14q18 4 16 25q-44 15-88 0Z', 40, -40], ['M306 382q3-20 22-23l13-15q24-8 32 10q20 2 19 25q-43 17-86 3Z', -42, -46]].map(([d, x, y]) => <g key={d} transform={`translate(${x} ${y})`}><path className="rock" d={d as string} /><path d={d as string} fill="url(#sh-ball)" /></g>)}
      <path className="crack" d="M98 296l-8 16l6 10M299 298l10 14l-4 12" /><path className="moss" d="M84 307q12-14 28-10q8-2 14 6q-22-6-42 4ZM286 312q10-16 30-14q9 0 13 8q-22-7-43 6Z" />
      {[68, 100, 128, 272, 306, 334].map((x, n) => <g key={x} transform={`translate(${x} ${346 + (n % 2) * 8})`}><Leaf x={0} y={0} r={-112} s={.5} /><Leaf x={0} y={0} r={-86} s={.65} c="b" /><Leaf x={0} y={0} r={-58} s={.48} /></g>)}
    </g>
    <circle cx="200" cy="200" r="168" fill="none" stroke="#000" strokeOpacity=".16" strokeWidth="20" />
    <circle className="frame" cx="200" cy="200" r="186" />
    <circle className="brick" cx="200" cy="200" r="186" />
    <circle className="frame-line" cx="200" cy="200" r="178" /><circle className="frame-line" cx="200" cy="200" r="194" />
    <circle className="studs" cx="200" cy="200" r="186" />
  </svg>
  <svg className="art gate-art layer clouds" viewBox="0 0 400 400" aria-hidden="true">
    {[[92, 122, 1], [232, 158, .8], [330, 70, .6]].map(([x, y, s]) => <g key={x} className="cloud" transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="34" ry="9" /><ellipse cx="-8" cy="-7" rx="17" ry="11" /><ellipse cx="12" cy="-5" rx="14" ry="9" /></g>)}
  </svg>
  <svg className="art gate-art layer flock" viewBox="0 0 400 400" aria-hidden="true">
    <path className="birds" d="M112 112q7-7 13 0q6-7 13 0M148 94q5-5 9 0q4-5 9 0M96 136q4-4 7 0q3-4 7 0" />
  </svg>
  {[[168, 336, 1, 'a'], [232, 354, -1, 'b']].map(([x, y, k, n]) => <svg key={n} className={`art gate-art layer koi-swim ${n}`} viewBox="0 0 400 400" aria-hidden="true">
    <g className="koi" transform={`translate(${x} ${y}) scale(${k} 1)`}><path d="M-14 0Q-4-8 10-4Q16 0 10 4Q-4 8-14 0L-22-6Q-19 0-22 6Z" /><path className="spot" d="M-2-4q7 0 6 5q-6 1-6-5z" /><circle cx="10" cy="-1" r="1.200" fill="#16211f" /></g>
  </svg>)}
  <svg className="art gate-art layer crown sway-tl" viewBox="0 0 400 400" aria-hidden="true"><Fan x={62} y={74} s={1.3} /><Fan x={76} y={64} flip s={.9} /></svg>
  <svg className="art gate-art layer crown sway-br" viewBox="0 0 400 400" aria-hidden="true"><Fan x={338} y={326} flip s={1.25} /><Fan x={322} y={340} s={.9} /></svg>
  </div>
}
