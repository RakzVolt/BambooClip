import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, type Variants } from 'motion/react'
import type { Mood } from './panda/moods'
import type { Info, Media, Music, Slide } from './types'
import { CountUp, Icon, Magnet, Roll, burst, copyText, type IconName } from './ui'

type Feel = (mood: Mood, ms?: number) => void
type Note = (text: string, icon?: IconName) => void

export const grab = (url: string) => { const a = document.createElement('a'); a.href = url; a.download = ''; a.click() }
const clock = (t: number) => Number.isFinite(t) ? `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}` : '0:00'
const rise: Variants = { hidden: { opacity: 0, y: 26, filter: 'blur(8px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)' } }

function Caption({ text, note }: { text: string; note: Note }) {
  if (!text) return null
  return <div className="caption">
    <p className="cap">{text.split(/([#@][\p{L}\p{M}\p{N}_.]*[\p{L}\p{M}\p{N}_])/u).map((part, n) => n % 2
      ? <a key={n} className={part[0] === '#' ? 'tag' : 'at'} target="_blank" rel="noreferrer"
          href={`https://www.tiktok.com/${part[0] === '#' ? 'tag/' : '@'}${encodeURIComponent(part.slice(1))}`}>{part}</a>
      : part)}</p>
    <button type="button" className="mini" onClick={async () => note(await copyText(text) ? 'Caption copied' : 'Copy failed', 'copy')}><Icon name="copy" />Copy caption</button>
  </div>
}

// Swipeable gallery for photo posts and Live Photos.
function Gallery({ images }: { images: Slide[] }) {
  const track = useRef<HTMLDivElement>(null)
  const [cur, setCur] = useState(0)
  const go = (n: number) => { const el = track.current; el?.scrollTo({ left: (n + images.length) % images.length * el.clientWidth, behavior: 'smooth' }) }
  useEffect(() => {
    track.current?.querySelectorAll('.slide').forEach((s, n) => { const v = s.querySelector('video'); if (v) n === cur ? v.play().catch(() => {}) : v.pause() })
  }, [cur])
  const file = (m: Slide) => (m.live || m).dl
  return <>
    <div className="slides" ref={track} onScroll={e => setCur(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth) || 0)}>
      {images.map((m, n) => <div className="slide" key={n}>{m.live
        ? <><video muted loop playsInline poster={m.src} src={m.live.src} /><span className="live">LIVE</span></>
        : <img src={m.src} alt={`Slide ${n + 1}`} loading="lazy" />}</div>)}
    </div>
    <div className="nav"><button type="button" className="round" aria-label="Previous" onClick={() => go(cur - 1)}><Icon name="left" /></button><b>{cur + 1} / {images.length}</b><button type="button" className="round" aria-label="Next" onClick={() => go(cur + 1)}><Icon name="right" /></button></div>
    <div className="nav"><button type="button" className="pill spot" onClick={() => grab(file(images[cur]!))}>Save this</button><button type="button" className="pill spot" onClick={() => images.forEach((m, n) => setTimeout(() => grab(file(m)), n * 700))}>Save all ({images.length})</button></div>
  </>
}

function AudioPlayer({ music, art, feel }: { music: Music; art: Media | null; feel: Feel }) {
  const audio = useRef<HTMLAudioElement>(null), canvas = useRef<HTMLCanvasElement>(null), graph = useRef<{ ctx: AudioContext; an: AnalyserNode } | null>(null), frame = useRef(0)
  const [s, set] = useState({ on: false, t: 0, d: 0, loop: false, rate: 1 })
  const patch = (p: Partial<typeof s>) => set(o => ({ ...o, ...p }))
  const draw = () => {
    const c = canvas.current?.getContext('2d'); if (!c) return
    const data = new Uint8Array(64); graph.current?.an.getByteFrequencyData(data)
    c.clearRect(0, 0, 600, 108)
    for (let n = 0; n < 40; n++) {
      const rest = 10 + Math.abs(Math.sin(n * .55) * 30 * Math.sin(n * .17 + .4))
      const h = Math.max(rest, data[n]! / 255 * 104)
      c.fillStyle = `hsl(150 32% ${44 + n * .6}%)`; c.beginPath(); c.roundRect(n * 15 + 3, (108 - h) / 2, 9, h, 5); c.fill()
    }
    if (audio.current && !audio.current.paused) frame.current = requestAnimationFrame(draw)
  }
  useEffect(() => { draw(); return () => { cancelAnimationFrame(frame.current); void graph.current?.ctx.close() } }, [])
  const toggle = () => {
    const a = audio.current
    if (!a) return
    if (!a.paused) return a.pause()
    if (!graph.current) {
      const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 128
      ctx.createMediaElementSource(a).connect(an); an.connect(ctx.destination); graph.current = { ctx, an }
    }
    void graph.current.ctx.resume(); a.play().catch(() => {})
  }
  const rates = [1, 1.25, 1.5, 2, .75]
  return (
    <div className={`audio${s.on ? ' playing' : ''}`}>
      <div className="track"><span className="disc" style={art ? { backgroundImage: `url("${art.src}")` } : undefined} /><b><span>{music.title || 'Original sound'}</span></b></div>
      <canvas ref={canvas} width="600" height="108" />
      <input type="range" aria-label="Seek" min="0" max={s.d || 1} step=".01" value={s.t} style={{ '--p': `${s.t / (s.d || 1) * 100}%` } as CSSProperties} onChange={e => { if (audio.current) audio.current.currentTime = +e.target.value; patch({ t: +e.target.value }) }} />
      <div className="times"><span>{clock(s.t)}</span><span>{clock(s.d)}</span></div>
      <div className="ctrl">
        <button type="button" className="round" aria-label="Loop" aria-pressed={s.loop} onClick={() => patch({ loop: !s.loop })}><Icon name="loop" /></button>
        <motion.button type="button" className="round main" whileTap={{ scale: .85 }} whileHover={{ scale: 1.1 }} aria-label={s.on ? 'Pause' : 'Play'} onClick={toggle}><Icon name={s.on ? 'pause' : 'play'} /></motion.button>
        <button type="button" className="round" aria-label="Speed" onClick={() => { const rate = rates[(rates.indexOf(s.rate) + 1) % rates.length]!; if (audio.current) audio.current.playbackRate = rate; patch({ rate }) }}>{s.rate}×</button>
      </div>
      <audio ref={audio} src={music.src} loop={s.loop} preload="metadata"
        onPlay={() => { patch({ on: true }); draw(); feel('music', 6000) }} onPause={() => patch({ on: false })}
        onLoadedMetadata={e => patch({ d: e.currentTarget.duration })} onTimeUpdate={e => patch({ t: e.currentTarget.currentTime })} />
    </div>
  )
}

export default function Result({ v, feel, note }: { v: Info; feel: Feel; note: Note }) {
  const [pick, setPick] = useState(0)
  const top = useRef<HTMLElement>(null)
  const au = v.author, st = v.stats, name = au.name || au.id || 'TikTok', qs = v.video?.qualities || []
  const low = [...qs].reverse().find(q => !q.hevc) || v.video
  const items: { icon: IconName; label: string; hint: string; dl: string }[] = []
  if (v.video) items.push({ icon: 'hd', label: 'HD video', hint: 'No watermark', dl: v.video.dl }, { icon: 'video', label: 'Video', hint: 'Smaller file', dl: (low ?? v.video).dl })
  if (v.music) items.push({ icon: 'music', label: 'MP3', hint: 'Audio only', dl: v.music.dl })
  useEffect(() => { const t = setTimeout(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 650); return () => clearTimeout(t) }, [])
  return (
    <motion.article ref={top} className="result" variants={{ show: { transition: { staggerChildren: .09 } } }} initial="hidden" animate="show" exit={{ opacity: 0, scale: .95 }}>
      <motion.a variants={rise} className="who" target="_blank" rel="noreferrer" href={`https://www.tiktok.com/@${encodeURIComponent(au.id || '')}`}>
        {au.avatar ? <img className="ava" alt="" src={au.avatar.src} /> : <span className="ava">{[...name][0]}</span>}
        <span><strong>{name}{au.verified && ' ✓'}</strong><small>@{au.id}</small></span>
      </motion.a>
      <div className="split">
        <motion.div variants={rise} className="preview">{v.images.length
          ? <Gallery images={v.images} />
          : v.video && <video className="player" controls playsInline preload="metadata" src={low?.src} poster={v.cover?.src} />}</motion.div>
        <div className="details">
          <motion.div variants={rise} className="stats">{([['heart', st.likes, 'Likes'], ['chat', st.comments, 'Comments'], ['share', st.shares, 'Shares'], ['eye', st.plays, 'Views']] as const).map(([i, n, l]) =>
            <motion.div className={`stat spot s-${i}`} key={l} whileHover={{ y: -6 }}><Icon name={i} /><CountUp to={n} /><small>{l}</small></motion.div>)}</motion.div>
          <motion.div variants={rise}><Caption text={v.desc || ''} note={note} /></motion.div>
          {items.length > 0 && <motion.div variants={rise} className="actions">
            {items.length > 1 && <div className="formats" role="radiogroup" aria-label="Choose format">{items.map((it, n) =>
              <button type="button" role="radio" aria-checked={pick === n} key={it.label} className="format spot" onClick={() => setPick(n)}>
                {pick === n && <motion.i layoutId="pick" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                <Icon name={it.icon} /><b>{it.label}</b><small>{it.hint}</small>
              </button>)}</div>}
            <Magnet><motion.button type="button" className="go" whileTap={{ scale: .96 }} onClick={e => { grab(items[pick]!.dl); burst(e.currentTarget); feel('love'); note('Your download is starting', 'down') }}><Icon name="down" /><Roll text={items.length > 1 ? 'Save file' : `Save ${items[0]!.label}`} /></motion.button></Magnet>
          </motion.div>}
          {v.music && <motion.div variants={rise}><AudioPlayer music={v.music} art={v.music.cover || v.cover} feel={feel} /></motion.div>}
        </div>
      </div>
    </motion.article>
  )
}
