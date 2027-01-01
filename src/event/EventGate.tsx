import { currentTheme } from '../theme'
import { Suspense, lazy, useEffect, useState, type RefObject } from 'react'
import { savedLook } from '../panda/client'
import type { PandaApi } from '../panda/engine'
import { now, phaseAt, type Phase } from './phase'

// the decorations are only downloaded while the event is on
const NewYear = lazy(() => import('./NewYear'))

const tint = (c: string) => document.querySelector('meta[name=theme-color]')?.setAttribute('content', c)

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
    // the browser bar turns red too, and goes back with the theme colour afterwards
    tint('#4a0610')
    // a party hat for the panda, without touching the look the visitor saved
    let tries = 0
    const dress = setInterval(() => {
      if (!pet.current && ++tries < 60) return
      const look = savedLook()
      // the everyday scarf is green; for the holiday a gold medal takes its place
      pet.current?.dress({ ...look, hat: 'party', neck: look.neck === 'scarf' ? 'medal' : look.neck })
      clearInterval(dress)
    }, 500)
    return () => {
      clearInterval(dress)
      delete document.documentElement.dataset.event
      tint(currentTheme() === 'dark' ? '#051f20' : '#daf1de')
      pet.current?.dress(savedLook())
    }
  }, [phase])

  return phase === 'off' ? null : <Suspense fallback={null}><NewYear phase={phase} pet={pet} /></Suspense>
}
