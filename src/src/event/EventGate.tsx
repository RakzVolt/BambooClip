import { Suspense, lazy, useEffect, useState, type RefObject } from 'react'
import { savedLook } from '../panda/client'
import type { PandaApi } from '../panda/engine'
import { now, phaseAt, type Phase } from './phase'

// the decorations are only downloaded while the event is on
const NewYear = lazy(() => import('./NewYear'))

export default function EventGate({ pet }: { pet: RefObject<PandaApi | null> }) {
  const [phase, setPhase] = useState<Phase>('off')

  useEffect(() => {
    const check = () => setPhase(phaseAt(now()))
    check()
    const t = setInterval(check, 500)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (phase === 'off') return
    document.documentElement.dataset.event = phase
    // a party hat for the panda, without touching the look the visitor saved
    let tries = 0
    const dress = setInterval(() => {
      if (!pet.current && ++tries < 60) return
      pet.current?.dress({ ...savedLook(), hat: 'party' })
      clearInterval(dress)
    }, 500)
    return () => {
      clearInterval(dress)
      delete document.documentElement.dataset.event
      pet.current?.dress(savedLook())
    }
  }, [phase])

  return phase === 'off' ? null : <Suspense fallback={null}><NewYear phase={phase} pet={pet} /></Suspense>
}
