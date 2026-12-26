import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PandaApi } from './engine'

// three.js is loaded on its own, so the link box is usable before the panda arrives.
export default function PandaStage({ api }: { api: RefObject<PandaApi | null> }) {
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading')

  useEffect(() => {
    let gone = false
    import('./engine')
      .then(({ createPanda }) => {
        if (gone || !host.current) return
        api.current = createPanda(host.current)
        setState('ready')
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
      {state === 'loading' && <span className="paw-loader" aria-hidden="true"><i /><i /><i /></span>}
      {state === 'flat' && <img src="/icon-512.png" alt="" />}
    </div>
  )
}
