import { useRef } from 'react'
import { motion, useInView } from 'motion/react'
import type { Info } from '../types'
import { CountUp, Icon } from '../ui'

/** Views up top, then each reaction with its share of those views. */
export default function Stats({ stats }: { stats: Info['stats'] }) {
  const ref = useRef<HTMLDListElement>(null), seen = useInView(ref, { once: true, amount: .4 })
  const rows = [['heart', 'Likes', stats.likes], ['chat', 'Comments', stats.comments], ['share', 'Shares', stats.shares], ['paw', 'Saves', stats.saves]] as const
  const top = Math.max(...rows.map(r => r[2] || 0), 1)
  return (
    <section className="numbers" aria-label="Post numbers">
      <p className="n-views"><Icon name="eye" /><CountUp to={stats.plays} /><span>views</span></p>
      <dl ref={ref}>{rows.map(([icon, label, n], i) => {
        const share = stats.plays && n != null ? n / stats.plays * 100 : null
        return <div key={label}>
          <dt><Icon name={icon} />{label}</dt>
          <dd><CountUp to={n} />{share != null && <small>{share >= 10 ? share.toFixed(0) : share.toFixed(share >= 1 ? 1 : 2)}%</small>}</dd>
          {/* square root keeps the small rows visible beside likes */}
          <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: seen ? Math.sqrt((n || 0) / top) : 0 }} transition={{ duration: .8, delay: i * .08, ease: [.16, 1, .3, 1] }} />
        </div>
      })}</dl>
      <small className="n-help">Percent of viewers who did each one.</small>
    </section>
  )
}
