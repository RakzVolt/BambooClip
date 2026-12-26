import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PandaApi } from './engine'

// three.js is loaded on its own, so the link box is usable before the panda arrives.
export default function PandaStage({ api }: { api: RefObject<PandaApi | null> }) {
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading')

  useEffect(() => {
    let gone = false
    const start = () => import('./engine')
      .then(({ createPanda }) => {
        if (gone || !host.current) return
        api.current = createPanda(host.current)
        setState('ready')
      })
      .catch(() => setState('flat'))
    const timer = window.setTimeout(start, 250)
    return () => {
      gone = true
      clearTimeout(timer)
      api.current?.dispose()
      api.current = null
    }
  }, [api])

  return (
    <div id="face" ref={host} className={`pet ${state}`} role="img" aria-label="3D panda mascot holding bamboo">
      {state !== 'ready' && <img src="/icon-192.png" alt="" width="192" height="192" />}
    </div>
  )
}
