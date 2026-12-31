import { useEffect, useState } from 'react'
import { motion } from 'motion/react'

const Bone = ({ c }: { c: string }) => <i className={`bone ${c}`} />

/** A skeleton in the shape of the result, shown while the link is being read. */
export default function Loading() {
  const [slow, setSlow] = useState(false)
  useEffect(() => { const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t) }, [])
  return <motion.div className="result load" role="status" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .97 }}>
    <p className="load-say"><i />{slow ? 'TikTok is slow to answer, still trying' : 'Fetching your post'}</p>
    <div className="load-who" aria-hidden="true"><Bone c="ava-b" /><span><Bone c="l1" /><Bone c="l2" /></span></div>
    <div className="load-tabs" aria-hidden="true"><Bone c="tab" /><Bone c="tab" /><Bone c="tab" /></div>
    <div className="load-split" aria-hidden="true">
      <div>
        <div className="load-video"><Bone c="fill" /><span className="load-play" /><div><Bone c="seek" /><span><Bone c="dot" /><Bone c="dot" /><Bone c="dot" /><Bone c="dot end" /></span></div></div>
        <Bone c="pick" /><Bone c="save" />
      </div>
      <div className="load-side"><Bone c="disc" /><Bone c="l1" /><Bone c="l2" /><Bone c="wave" /><Bone c="save" /></div>
      <div className="load-side"><div className="load-stats"><Bone c="stat" /><Bone c="stat" /><Bone c="stat" /><Bone c="stat" /></div><Bone c="l1" /><Bone c="full" /><Bone c="full" /><Bone c="l2" /></div>
    </div>
  </motion.div>
}
