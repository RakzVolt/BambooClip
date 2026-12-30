import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion } from 'motion/react'
import type { Media, Music } from '../types'
import { Icon, burst } from '../ui'
import { clock, grab } from './media'

type Sound = 'original' | 'slowed' | 'sped' | 'bass'
const SOUNDS: [Sound, string, number][] = [['original', 'Original', 1], ['slowed', 'Slowed', .85], ['sped', 'Sped up', 1.2], ['bass', 'Bass boost', 1]]
type Graph = { ctx: AudioContext; an: AnalyserNode; bass: BiquadFilterNode }

export default function AudioPlayer({ music, art, onPlay, onSaved }: { music: Music; art: Media | null; onPlay: () => void; onSaved: () => void }) {
  const audio = useRef<HTMLAudioElement>(null), canvas = useRef<HTMLCanvasElement>(null), graph = useRef<Graph | null>(null), frame = useRef(0)
  const seekEl = useRef<HTMLInputElement>(null), now = useRef<HTMLSpanElement>(null)
  const [s, set] = useState({ on: false, d: 0, loop: false, sound: 'original' as Sound, vol: 1, a: null as number | null, b: null as number | null })
  const patch = (p: Partial<typeof s>) => set(o => ({ ...o, ...p }))
  const ab = useRef({ a: s.a, b: s.b }); ab.current = { a: s.a, b: s.b }

  const draw = () => {
    const el = canvas.current, c = el?.getContext('2d'); if (!c) return
    const data = new Uint8Array(64); graph.current?.an.getByteFrequencyData(data)
    c.clearRect(0, 0, 600, 108)
    for (let n = 0; n < 40; n++) {
      const rest = 10 + Math.abs(Math.sin(n * .55) * 30 * Math.sin(n * .17 + .4))
      const h = Math.max(rest, data[n]! / 255 * 104)
      c.fillStyle = `hsl(150 32% ${44 + n * .6}%)`; c.beginPath(); c.roundRect(n * 15 + 3, (108 - h) / 2, 9, h, 5); c.fill()
    }
    cancelAnimationFrame(frame.current)
    if (audio.current && !audio.current.paused) frame.current = requestAnimationFrame(draw)
  }
  const paint = () => {
    const a = audio.current, el = seekEl.current
    if (!a || !el) return
    const { a: from, b: to } = ab.current
    if (from != null && to != null && a.currentTime >= to) a.currentTime = from
    el.value = `${a.currentTime}`; el.style.setProperty('--p', `${a.currentTime / (a.duration || 1) * 100}%`)
    if (now.current) now.current.textContent = clock(a.currentTime)
  }
  useEffect(() => {
    draw()
    // phones throw away the picture of a canvas that sits in a hidden tab, so paint it again on sight
    const seen = new IntersectionObserver(([e]) => { if (e?.isIntersecting) draw() })
    seen.observe(canvas.current!)
    return () => { seen.disconnect(); cancelAnimationFrame(frame.current); void graph.current?.ctx.close() }
  }, [])

  const wire = () => {
    if (graph.current || !audio.current) return
    const ctx = new AudioContext(), an = ctx.createAnalyser(), bass = ctx.createBiquadFilter()
    an.fftSize = 128; bass.type = 'lowshelf'; bass.frequency.value = 180; bass.gain.value = s.sound === 'bass' ? 11 : 0
    ctx.createMediaElementSource(audio.current).connect(bass).connect(an).connect(ctx.destination)
    graph.current = { ctx, an, bass }
  }
  const toggle = () => {
    const a = audio.current!
    if (!a.paused) return a.pause()
    wire(); void graph.current!.ctx.resume(); a.play().catch(() => {})
  }
  const sound = (kind: Sound, rate: number) => {
    const a = audio.current!
    // slowed and sped up keep the pitch change, which is how those edits sound
    a.preservesPitch = false; a.playbackRate = a.defaultPlaybackRate = rate
    if (graph.current) graph.current.bass.gain.value = kind === 'bass' ? 11 : 0
    patch({ sound: kind })
  }
  const loopAB = () => {
    const t = audio.current!.currentTime
    if (s.a == null) patch({ a: t })
    else if (s.b == null && t > s.a + .5) patch({ b: t })
    else patch({ a: null, b: null })
  }
  const jump = (by: number) => { const a = audio.current!; a.currentTime = Math.min(Math.max(a.currentTime + by, 0), a.duration || 0); paint() }
  const pc = (t: number | null) => `${(t ?? 0) / (s.d || 1) * 100}%`

  return (
    <section className={`audio${s.on ? ' playing' : ''}`} aria-label="Sound">
      <div className="track">
        <span className="disc" style={art ? { backgroundImage: `url("${art.src}")` } : undefined} />
        <div><b><span>{music.title || 'Original sound'}</span></b><small>{music.author || 'TikTok'}</small></div>
      </div>
      <canvas ref={canvas} width="600" height="108" onClick={toggle} />
      <div className="a-seek">
        <input ref={seekEl} type="range" aria-label="Seek" min="0" max={s.d || 1} step=".01" defaultValue="0" onChange={e => { audio.current!.currentTime = +e.target.value; paint() }} />
        {s.a != null && <span className="a-mark" style={{ left: pc(s.a), width: s.b != null ? `calc(${pc(s.b)} - ${pc(s.a)})` : '3px' }} />}
      </div>
      <div className="times"><span ref={now}>0:00</span><span>{clock(s.d)}</span></div>
      <div className="ctrl">
        <button type="button" className="round" aria-label="Loop" aria-pressed={s.loop} onClick={() => patch({ loop: !s.loop })}><Icon name="loop" /></button>
        <button type="button" className="round" aria-label="Back 10 seconds" onClick={() => jump(-10)}><Icon name="back" /></button>
        <motion.button type="button" className="round main" whileTap={{ scale: .85 }} aria-label={s.on ? 'Pause' : 'Play'} onClick={toggle}><Icon name={s.on ? 'pause' : 'play'} /></motion.button>
        <button type="button" className="round" aria-label="Forward 10 seconds" onClick={() => jump(10)}><Icon name="fwd" /></button>
        <button type="button" className="round" aria-label={s.a == null ? 'Repeat a part: mark the start' : s.b == null ? 'Mark the end of the part' : 'Stop repeating the part'} aria-pressed={s.a != null} onClick={loopAB}>{s.a == null ? 'A-B' : s.b == null ? 'B?' : 'A-B'}</button>
      </div>
      <div className="a-sounds" role="radiogroup" aria-label="Sound style">{SOUNDS.map(([k, label, rate]) =>
        <button type="button" role="radio" aria-checked={s.sound === k} key={k} onClick={() => sound(k, rate)}>
          {s.sound === k && <motion.i layoutId="sound" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}{label}</button>)}</div>
      <label className="a-vol"><Icon name={s.vol ? 'vol' : 'mute'} />
        <input type="range" aria-label="Volume" min="0" max="1" step=".05" value={s.vol} style={{ '--p': `${s.vol * 100}%` } as CSSProperties} onChange={e => { audio.current!.volume = +e.target.value; patch({ vol: +e.target.value }) }} /></label>
      <motion.button type="button" className="a-save" whileTap={{ scale: .96 }} onClick={e => { grab(music.dl); burst(e.currentTarget); onSaved() }}><Icon name="down" />Save MP3</motion.button>
      {s.sound !== 'original' && <small className="a-note">The effect is for listening here. The saved MP3 is the original.</small>}
      <audio ref={audio} src={music.src} loop={s.loop} preload="metadata"
        onPlay={() => { patch({ on: true }); draw(); onPlay() }} onPause={() => patch({ on: false })}
        onLoadedMetadata={e => patch({ d: e.currentTarget.duration })} onTimeUpdate={paint} />
    </section>
  )
}
