// The grove behind the page. The drawings stay still, so the browser paints them once; only their wrappers sway.
import { Air, Cane, Defs, Fan } from './grove/art'

const Grove = ({ side }: { side: 'left' | 'right' }) => <svg className={`art grove ${side}`} viewBox="0 0 260 900" preserveAspectRatio={side === 'left' ? 'xMinYMax meet' : 'xMaxYMax meet'}>
  <g transform={side === 'right' ? 'translate(260 0) scale(-1 1)' : undefined}>
    <g className="back"><Cane x={112} base={900} h={600} w={12} lean={2} /><Cane x={160} base={900} h={380} w={9} lean={5} /><Fan x={116} y={420} s={1.3} /><Fan x={170} y={600} s={1.1} /></g>
    <Cane x={26} base={900} h={860} w={24} /><Cane x={70} base={900} h={690} w={16} lean={1.5} />
    <Fan x={32} y={170} s={1.8} /><Fan x={34} y={420} s={1.4} /><Fan x={80} y={290} s={1.5} /><Fan x={84} y={520} s={1.1} /><Fan x={30} y={650} s={1.2} />
  </g>
</svg>

const Vine = ({ side }: { side: 'left' | 'right' }) => <div className={`vine ${side}`}>
  <svg className="art" viewBox="0 0 260 150">
    <path className="twig" d="M-10 6Q90 18 210 52" />
    <Fan x={20} y={26} s={1.15} /><Fan x={74} y={36} s={.95} /><Fan x={132} y={52} s={1.2} /><Fan x={204} y={62} s={.85} />
  </svg>
</div>

export default function Scenery() {
  return <div className="scenery" aria-hidden="true">
    <Defs />
    <Grove side="left" /><Grove side="right" />
    <Vine side="left" /><Vine side="right" />
    <svg className="art ridge" viewBox="0 0 1200 160" preserveAspectRatio="none">
      <path className="far" d="M0 120Q150 30 300 100T620 84T920 70T1200 96V160H0Z" /><path className="mid" d="M0 140Q220 86 430 132T830 120T1200 130V160H0Z" />
    </svg>
    <Air leaves={8} flies={14} />
  </div>
}
