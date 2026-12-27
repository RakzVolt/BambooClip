import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PandaApi } from './engine'
import skinUrl from './skin.pak?url'

// The model code and its mesh are requested the moment this file runs (index.html also
// preloads both). The picture only covers the time until the first live frame.
const parts = Promise.all([
  import('./engine'),
  fetch(skinUrl).then(res => {
    if (!res.ok) throw new Error(`skin: ${res.status}`)
    // gzipped inside the file, so it stays small on any host
    return new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }),
])
parts.catch(() => {})

export default function PandaStage({ api }: { api: RefObject<PandaApi | null> }) {
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading')

  useEffect(() => {
    let gone = false
    parts
      .then(([{ createPanda }, skin]) => {
        if (gone || !host.current) return
        api.current = createPanda(host.current, skin)
        return api.current.ready.then(() => { if (!gone) setState('ready') })
      })
      .catch(() => setState('flat'))
    return () => {
      gone = true
      api.current?.dispose()
      api.current = null
    }
  }, [api])

  return (
    <div id="face" ref={host} className={`pet ${state}`} role="img" aria-label="3D panda mascot holding bamboo">
      {state === 'flat'
        // only when the phone cannot draw 3D at all
        ? <img src="/panda.webp" alt="" width="640" height="640" />
        : <div className="pet-sk" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>}
    </div>
  )
}
