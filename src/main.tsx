import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import '@fontsource-variable/outfit'
import '@fontsource/dela-gothic-one/latin-400.css'
import '@fontsource/righteous/latin-400.css'
import '@fontsource/fredoka/latin-500.css'
import '@fontsource/fredoka/latin-600.css'
import '@fontsource/caveat/latin-700.css'
import '@fontsource/chakra-petch/latin-600.css'
import '@fontsource/chakra-petch/latin-700.css'
import './base.css'
import './fx.css'
import './fonts.css'
import './sections.css'
import './grove/grove.css'
import App from './App'
import { applyTheme, currentTheme } from './theme'

applyTheme(currentTheme())
// let the picture that came with the page reach the screen before React starts working
let started = false
function start() {
  if (started) return
  started = true
  createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><App /></MotionConfig>)
}
requestAnimationFrame(() => setTimeout(start))
setTimeout(start, 300) // background tabs get no animation frames
