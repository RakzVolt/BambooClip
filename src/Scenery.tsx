// A bamboo grove behind the page. It stays still, so the browser paints it only once.
function Stalk({ x, w, h }: { x: number; w: number; h: number }) {
  const nodes: number[] = []
  for (let y = 900 - 130; y > 900 - h; y -= 130) nodes.push(y)
  return <g>
    <rect x={x - w / 2} y={900 - h} width={w} height={h} rx={w / 2} />
    {nodes.map((y, n) => <g key={y}>
      <rect className="node-ring" x={x - w / 2 - 3} y={y} width={w + 6} height="5" rx="2.5" />
      {n % 2 === 0 && <path d={n % 4 ? `M${x} ${y}q-30-4-62-34q34-2 62 34M${x} ${y}q-34 8-58 0q28-18 58 0` : `M${x} ${y}q30-4 62-34q-34-2-62 34M${x} ${y}q34 8 58 0q-28-18-58 0`} />}
    </g>)}
  </g>
}

export default function Scenery() {
  return <div className="scenery" aria-hidden="true">
    <svg className="grove left" viewBox="0 0 220 900" preserveAspectRatio="xMinYMax meet"><Stalk x={30} w={18} h={820} /><Stalk x={84} w={11} h={560} /><Stalk x={6} w={9} h={680} /></svg>
    <svg className="grove right" viewBox="0 0 220 900" preserveAspectRatio="xMaxYMax meet"><Stalk x={188} w={17} h={760} /><Stalk x={140} w={10} h={470} /><Stalk x={214} w={11} h={880} /></svg>
  </div>
}
