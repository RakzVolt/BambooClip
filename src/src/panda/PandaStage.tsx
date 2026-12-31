import { useEffect, useRef, useState, type RefObject } from 'react'
import { mountPanda, savedLook } from './client'
import type { PandaApi } from './engine'

export default function PandaStage({ api }: { api: RefObject<PandaApi | null> }) {
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading')

  useEffect(() => {
    if (!host.current) return
    const panda = mountPanda(host.current, ok => setState(ok ? 'ready' : 'flat'))
    panda.dress(savedLook())
    api.current = panda
    return () => {
      panda.dispose()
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
