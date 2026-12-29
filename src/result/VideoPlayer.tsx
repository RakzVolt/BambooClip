import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointer } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon, type IconName } from '../ui'
import { clock } from './media'

const RATES = [.5, .75, 1, 1.25, 1.5, 2]

export default function VideoPlayer({ src, poster, note }: { src: string; poster?: string; note: (t: string, i?: IconName) => void }) {
  const box = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), bar = useRef<HTMLDivElement>(null), time = useRef<HTMLSpanElement>(null), glow = useRef<HTMLCanvasElement>(null)
  const [s, set] = useState({ on: false, d: 0, muted: false, vol: 1, rate: 1, loop: true, fill: false, turn: 0, started: false, waiting: false, bad: false, menu: false, idle: false })
  const patch = (p: Partial<typeof s>) => set(o => ({ ...o, ...p }))
  const [flash, setFlash] = useState<{ id: number; icon: IconName; text: string; side: 'l' | 'c' | 'r' } | null>(null)
  const hide = useRef(0), tap = useRef({ t: 0, x: 0, timer: 0 }), seeking = useRef(false), count = useRef(0)
  const say = (icon: IconName, text = '', side: 'l' | 'c' | 'r' = 'c') => setFlash({ id: ++count.current, icon, text, side })

  // The bar and clock are written straight to the page, so playback never re-renders React.
  const paint = () => {
    const v = video.current, b = bar.current
    if (!v || !b) return
    const d = v.duration || 1
    b.style.setProperty('--p', `${v.currentTime / d}`)
    b.style.setProperty('--b', `${v.buffered.length ? v.buffered.end(v.buffered.length - 1) / d : 0}`)
    b.setAttribute('aria-valuenow', `${Math.round(v.currentTime)}`)
    if (time.current) time.current.textContent = `${clock(v.currentTime)} / ${clock(v.duration)}`
  }
  const wake = () => {
    patch({ idle: false }); clearTimeout(hide.current)
    hide.current = window.setTimeout(() => { if (video.current && !video.current.paused && !seeking.current) patch({ idle: true, menu: false }) }, 2400)
  }
  const toggle = () => { const v = video.current!; if (v.paused) { v.play().catch(() => {}); say('play') } else { v.pause(); say('pause') } wake() }
  const jump = (by: number) => { const v = video.current!; v.currentTime = Math.min(Math.max(v.currentTime + by, 0), v.duration || 0); paint(); say(by < 0 ? 'back' : 'fwd', `${by > 0 ? '+' : ''}${by}s`, by < 0 ? 'l' : 'r'); wake() }
  const volume = (vol: number) => { const v = video.current!; v.volume = Math.min(Math.max(vol, 0), 1); v.muted = v.volume === 0 }
  const full = () => {
    const el = box.current!, v = video.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => v.webkitEnterFullscreen?.())
    else v.webkitEnterFullscreen?.()
  }
  const pip = async () => {
    try { document.pictureInPictureElement ? await document.exitPictureInPicture() : await video.current!.requestPictureInPicture() }
    catch { note('Picture in picture is not available here', 'close') }
  }
  const shot = () => {
    const v = video.current!
    if (!v.videoWidth) return note('Play the video first', 'camera')
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight
    c.getContext('2d')!.drawImage(v, 0, 0)
    c.toBlob(b => {
      if (!b) return note('Could not save this frame', 'close')
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `frame-${Math.round(v.currentTime * 10) / 10}s.png`; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('camera', 'Frame saved')
    }, 'image/png')
  }

  // One tap plays or pauses, two taps on a side jump ten seconds.
  const press = (e: ReactPointer) => {
    const r = box.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, t = performance.now()
    clearTimeout(tap.current.timer)
    if (t - tap.current.t < 280 && Math.abs(x - tap.current.x) < .25 && (x < .38 || x > .62)) { jump(x < .5 ? -10 : 10); tap.current.t = t; return }
    tap.current = { t, x, timer: window.setTimeout(() => { if (e.pointerType !== 'mouse' && s.idle) wake(); else toggle() }, x < .38 || x > .62 ? 230 : 0) }
  }
  const seek = (e: ReactPointer) => {
    const r = bar.current!.getBoundingClientRect(), v = video.current!
    if (v.duration) { v.currentTime = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * v.duration; paint() }
  }
  const keys = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return
    const v = video.current!, k = e.key.toLowerCase()
    const run: Record<string, () => void> = {
      ' ': toggle, k: toggle, arrowleft: () => jump(-5), arrowright: () => jump(5), j: () => jump(-10), l: () => jump(10),
      arrowup: () => volume(v.volume + .1), arrowdown: () => volume(v.volume - .1), m: () => { v.muted = !v.muted }, f: full,
    }
    if (run[k] && !(k === ' ' && (e.target as HTMLElement).tagName === 'BUTTON')) { e.preventDefault(); run[k]!() }
  }

  // Soft colour behind the picture, sampled twice a second and only while it plays on screen.
  useEffect(() => {
    const t = setInterval(() => {
      const v = video.current, c = glow.current
      if (!v || v.paused || !c || document.hidden) return
      const r = c.getBoundingClientRect()
      if (r.bottom > 0 && r.top < innerHeight) c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    }, 500)
    return () => { clearInterval(t); clearTimeout(hide.current); clearTimeout(tap.current.timer) }
  }, [])

  const btn = (icon: IconName, label: string, act: () => void, on?: boolean) =>
    <motion.button type="button" className="v-btn" aria-label={label} title={label} aria-pressed={on} whileTap={{ scale: .82 }} onClick={() => { act(); wake() }}><Icon name={icon} /></motion.button>

  return (
    <div className={`vp${s.on ? ' on' : ''}${s.idle ? ' idle' : ''}`} ref={box} tabIndex={0} role="group" aria-label="Video player" onKeyDown={keys} onPointerMove={e => e.pointerType === 'mouse' && wake()}>
      <canvas ref={glow} className="v-glow" width="9" height="16" aria-hidden="true" />
      <div className="v-stage" onPointerUp={press}>
        <video ref={video} src={src} poster={poster} playsInline preload="metadata" loop={s.loop} data-turn={s.turn}
          style={{ objectFit: s.fill ? 'cover' : 'contain', rotate: `${s.turn}deg`, scale: s.turn % 180 ? '.75' : '1' }}
          onPlay={() => { patch({ on: true, started: true, bad: false }); wake() }} onPause={() => patch({ on: false, idle: false })}
          onWaiting={() => patch({ waiting: true })} onPlaying={() => patch({ waiting: false })} onCanPlay={() => patch({ waiting: false })}
          onTimeUpdate={paint} onProgress={paint} onSeeked={paint} onError={() => patch({ bad: true, waiting: false })}
          onLoadedMetadata={e => { patch({ d: e.currentTarget.duration }); paint() }}
          onVolumeChange={e => patch({ muted: e.currentTarget.muted, vol: e.currentTarget.volume })} />
        <AnimatePresence>{!s.on && !s.bad && <motion.span className="v-big" initial={{ scale: .4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.6, opacity: 0 }}><Icon name="play" /></motion.span>}</AnimatePresence>
        {s.waiting && s.on && <span className="v-spin" aria-label="Loading" />}
        {s.bad && <p className="v-bad">This preview did not load. Saving the file still works.</p>}
        {flash && <motion.span key={flash.id} className={`v-flash ${flash.side}`} initial={{ opacity: 1, scale: .6 }} animate={{ opacity: 0, scale: 1.25 }} transition={{ duration: .65, ease: 'easeOut' }} aria-hidden="true"><Icon name={flash.icon} />{flash.text && <b>{flash.text}</b>}</motion.span>}
      </div>
      <div className="v-ui">
        <div className="v-bar" ref={bar} role="slider" tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(s.d) || 0} aria-valuenow={0}
          onPointerDown={e => { seeking.current = true; e.currentTarget.setPointerCapture(e.pointerId); seek(e); wake() }}
          onPointerMove={e => seeking.current && seek(e)} onPointerUp={() => { seeking.current = false; wake() }} onPointerCancel={() => { seeking.current = false }}>
          <i className="buf" /><i className="fill" /><i className="dot" />
        </div>
        <div className="v-row">
          {btn(s.on ? 'pause' : 'play', s.on ? 'Pause' : 'Play', toggle)}
          {btn('back', 'Back 10 seconds', () => jump(-10))}
          {btn('fwd', 'Forward 10 seconds', () => jump(10))}
          <span className="v-time" ref={time}>0:00 / 0:00</span>
          <span className="v-gap" />
          {btn(s.muted ? 'mute' : 'vol', s.muted ? 'Unmute' : 'Mute', () => { video.current!.muted = !s.muted })}
          <input className="v-vol" type="range" aria-label="Volume" min="0" max="1" step=".05" value={s.muted ? 0 : s.vol} onChange={e => volume(+e.target.value)} />
          {btn('menu', 'More options', () => patch({ menu: !s.menu }), s.menu)}
          {btn('full', 'Full screen', full)}
        </div>
      </div>
      <AnimatePresence>{s.menu && (
        <motion.div className="v-menu" initial={{ opacity: 0, y: 14, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: .96 }}>
          <div className="v-rates" role="group" aria-label="Playback speed">{RATES.map(r =>
            <button type="button" key={r} aria-pressed={s.rate === r} onClick={() => { video.current!.playbackRate = video.current!.defaultPlaybackRate = r; patch({ rate: r }); wake() }}>{r}×</button>)}</div>
          <button type="button" aria-pressed={s.loop} onClick={() => patch({ loop: !s.loop })}><Icon name="loop" />Loop</button>
          <button type="button" aria-pressed={s.fill} onClick={() => patch({ fill: !s.fill })}><Icon name="full" />Fill frame</button>
          <button type="button" onClick={() => patch({ turn: (s.turn + 90) % 360 })}><Icon name="fwd" />Rotate</button>
          <button type="button" onClick={shot}><Icon name="camera" />Save frame</button>
          {document.pictureInPictureEnabled && <button type="button" onClick={pip}><Icon name="pip" />Mini player</button>}
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}
