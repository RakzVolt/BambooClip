import { useEffect, useRef, useState } from 'react'

/** How long the photo is held between two plays of a Live Photo. */
export const REST_MS = 2000

/**
 * A Live Photo's motion: plays its whole length, rests on the photo, then plays again.
 * The file is fetched in full first, so a slow or dropped stream cannot cut it short.
 */
export default function LiveClip({ src, meter, onRest, onFail }: { src: string; meter: () => HTMLElement | null; onRest: () => boolean; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null), wait = useRef(0)
  const [file, setFile] = useState('')
  const phase = (name: 'move' | 'rest') => meter()?.setAttribute('data-phase', name)
  const length = (text: string) => { const el = meter()?.querySelector('.deck-secs'); if (el) el.textContent = text }
  const play = () => {
    const v = video.current
    if (!v) return
    if (document.hidden) { wait.current = window.setTimeout(play, 500); return }
    v.currentTime = 0
    v.play().catch(() => v.classList.remove('on'))
  }
  useEffect(() => {
    const stop = new AbortController()
    let url = ''
    fetch(src, { signal: stop.signal })
      .then(r => { if (!r.ok) throw new Error(); return r.blob() })
      .then(blob => { if (!stop.signal.aborted) setFile(url = URL.createObjectURL(blob)) })
      .catch(() => { if (!stop.signal.aborted) onFail() })
    return () => { stop.abort(); clearTimeout(wait.current); if (url) URL.revokeObjectURL(url); meter()?.removeAttribute('data-phase'); length('') }
  }, [])
  useEffect(() => { if (file) play() }, [file])
  return <video ref={video} src={file || undefined} muted playsInline preload="auto" onError={() => file && onFail()}
    onLoadedMetadata={e => { const d = e.currentTarget.duration; if (Number.isFinite(d)) length(`${d.toFixed(1)}s`) }}
    onPlaying={e => { e.currentTarget.classList.add('on'); phase('move') }}
    onTimeUpdate={e => { const v = e.currentTarget; if (v.duration) meter()?.style.setProperty('--p', `${v.currentTime / v.duration}`) }}
    onEnded={e => {
      e.currentTarget.classList.remove('on'); phase('rest')
      wait.current = window.setTimeout(() => { if (!onRest()) play() }, REST_MS)
    }} />
}
