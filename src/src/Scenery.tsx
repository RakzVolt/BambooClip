// Night bamboo grove behind the page: stalks, drifting leaves and fireflies.
const rand = (n: number, k: number) => { const v = Math.sin(n * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v) }

function Stalk({ x, w, h, delay }: { x: number; w: number; h: number; delay: number }) {
  const nodes: number[] = []
  for (let y = 900 - 130; y > 900 - h; y -= 130) nodes.push(y)
  return <g className="sway" style={{ transformOrigin: `${x}px 900px`, animationDelay: `${delay}s` }}>
    <rect x={x - w / 2} y={900 - h} width={w} height={h} rx={w / 2} />
    {nodes.map((y, n) => <g key={y}>
      <rect className="node-ring" x={x - w / 2 - 3} y={y} width={w + 6} height="5" rx="2.5" />
      {n % 2 === 0 && <path d={n % 4 ? `M${x} ${y}q-30-4-62-34q34-2 62 34M${x} ${y}q-34 8-58 0q28-18 58 0` : `M${x} ${y}q30-4 62-34q-34-2-62 34M${x} ${y}q34 8 58 0q-28-18-58 0`} />}
    </g>)}
  </g>
}

export default function Scenery() {
  return <div className="scenery" aria-hidden="true">
    <svg className="grove left" viewBox="0 0 220 900" preserveAspectRatio="xMinYMax meet"><Stalk x={30} w={18} h={820} delay={0} /><Stalk x={84} w={11} h={560} delay={-3} /><Stalk x={6} w={9} h={680} delay={-5} /></svg>
    <svg className="grove right" viewBox="0 0 220 900" preserveAspectRatio="xMaxYMax meet"><Stalk x={188} w={17} h={760} delay={-2} /><Stalk x={140} w={10} h={470} delay={-6} /><Stalk x={214} w={11} h={880} delay={-4} /></svg>
    {Array.from({ length: 9 }, (_, n) => <i key={'l' + n} className="drift" style={{ left: `${rand(n, 1) * 100}%`, width: 10 + rand(n, 2) * 12, animationDuration: `${11 + rand(n, 3) * 12}s`, animationDelay: `-${rand(n, 4) * 20}s` }} />)}
    {Array.from({ length: 22 }, (_, n) => <b key={'f' + n} className="fly" style={{ left: `${rand(n, 5) * 100}%`, top: `${rand(n, 6) * 100}%`, animationDuration: `${3 + rand(n, 7) * 5}s`, animationDelay: `-${rand(n, 8) * 6}s` }} />)}
  </div>
}
