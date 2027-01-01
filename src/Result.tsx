import Deco from './Deco'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import type { Mood } from './panda/moods'
import type { Info } from './types'
import { Icon, type IconName } from './ui'
import AudioPlayer from './result/AudioPlayer'
import Carousel from './result/Carousel'
import Caption from './result/Caption'
import QualityMenu from './result/QualityMenu'
import Stats from './result/Stats'
import VideoPlayer from './result/VideoPlayer'
import SaveCard from './result/SaveCard'
import type { Choice } from './result/media'
import './result/result.css'

type Feel = (mood: Mood, ms?: number) => void
type Note = (text: string, icon?: IconName) => void

// only transform and opacity, so the entrance never repaints while you scroll
const rise: Variants = { hidden: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0 } }

export default function Result({ v, feel, note }: { v: Info; feel: Feel; note: Note }) {
  const top = useRef<HTMLElement>(null)
  const [view, setView] = useState<'media' | 'sound' | 'info'>('media')
  const au = v.author, name = au.name || au.id || 'TikTok', qs = v.video?.qualities || []
  const low = [...qs].reverse().find(q => !q.hevc) || v.video
  const [save, setSave] = useState<{ id: number; choice?: Choice } | null>(null)
  const saved = (choice?: Choice) => { feel('love'); setSave({ id: Date.now(), choice }) }
  useEffect(() => { const t = setTimeout(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 650); return () => clearTimeout(t) }, [])
  return (
    <motion.article ref={top} className="result" variants={{ show: { transition: { staggerChildren: .09 } } }} initial="hidden" animate="show" exit={{ opacity: 0, scale: .95 }}>
      <Deco />
      <motion.a variants={rise} className="who" target="_blank" rel="noreferrer" href={`https://www.tiktok.com/@${encodeURIComponent(au.id || '')}`}>
        {au.avatar ? <img className="ava" alt="" src={au.avatar.src} /> : <span className="ava">{[...name][0]}</span>}
        <span><strong>{name}{au.verified && ' ✓'}</strong><small>@{au.id}</small></span>
      </motion.a>
      <nav className="r-tabs" aria-label="Result sections">{([['media', v.images.length ? 'photo' : 'video', v.images.length ? 'Photos' : 'Video'], ...(v.music ? [['sound', 'music', 'Sound'] as const] : []), ['info', 'eye', 'Details']] as const).map(([id, icon, label]) =>
        <button type="button" key={id} aria-pressed={view === id} onClick={() => setView(id)}>
          {view === id && <motion.i layoutId="r-tab" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}<Icon name={icon} />{label}</button>)}</nav>
      <div className="split" data-view={view}>
        <motion.div variants={rise} className="preview">
          {v.images.length ? <Carousel images={v.images} note={note} onSaved={saved} /> : v.video && low && <>
            <VideoPlayer src={low.src} poster={v.cover?.src} note={note} />
            <QualityMenu video={v.video} onSaved={saved} />
          </>}
        </motion.div>
        {v.music && <motion.div variants={rise} className="sound">
          <AudioPlayer music={v.music} art={v.music.cover || v.cover} onPlay={() => feel('music', 6000)} onSaved={saved} />
        </motion.div>}
        <div className="details">
          <motion.div variants={rise}><Stats stats={v.stats} /></motion.div>
          <motion.div variants={rise}><Caption text={v.desc || ''} note={note} /></motion.div>
        </div>
      </div>
      <AnimatePresence>{save && <SaveCard key={save.id} choice={save.choice} cover={v.cover?.src} onClose={() => setSave(null)} />}</AnimatePresence>
    </motion.article>
  )
}
