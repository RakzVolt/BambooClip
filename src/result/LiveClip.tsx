import { useEffect, useRef } from 'react'

export const STILL_MS = 3000

/** A Live Photo's motion: plays through once, rests on the photo for three seconds, then plays again. */
export default function LiveClip({ src, meter, onRest, onFail }: { src: string; meter: () => HTMLElement | null; onRest: () => boolean; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null), wait = useRef(0)
  const phase = (name: 'move' | 'rest') => meter()?.setAttribute('data-phase', name)
  const play = () => {
    const v = video.current
    if (!v) return
    if (document.hidden) { wait.current = window.setTimeout(play, 500); return }
    v.currentTime = 0
    v.play().catch(() => v.classList.remove('on'))
  }
  useEffect(() => { play(); return () => { clearTimeout(wait.current); meter()?.removeAttribute('data-phase') } }, [])
  return <video ref={video} src={src} muted playsInline preload="auto" onError={onFail}
    onPlaying={e => { e.currentTarget.classList.add('on'); phase('move') }}
    onTimeUpdate={e => { const v = e.currentTarget; if (v.duration) meter()?.style.setProperty('--p', `${v.currentTime / v.duration}`) }}
    onEnded={e => {
      e.currentTarget.classList.remove('on'); phase('rest')
      wait.current = window.setTimeout(() => { if (!onRest()) play() }, STILL_MS)
    }} />
}
