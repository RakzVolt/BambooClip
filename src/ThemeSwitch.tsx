import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { applyTheme, currentTheme, followSystem, type Theme } from './theme'

export default function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>(currentTheme)
  useEffect(() => followSystem(t => { applyTheme(t); setTheme(t) }), [])
  const dark = theme === 'dark', first = useRef(theme)
  const flip = () => { const next: Theme = dark ? 'light' : 'dark'; applyTheme(next, true); setTheme(next) }

  return <motion.button type="button" className="theme" onClick={flip} whileTap={{ scale: .9 }} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
    <motion.svg viewBox="0 0 24 24" aria-hidden="true" key={theme} initial={theme === first.current ? false : { rotate: -90, scale: .4 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', bounce: .5 }}>
      {dark
        ? <path d="M20 14.6A8.5 8.5 0 0 1 9.4 4 8.5 8.5 0 1 0 20 14.6Z" />
        : <><circle cx="12" cy="12" r="4.2" /><path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" /></>}
    </motion.svg>
  </motion.button>
}
