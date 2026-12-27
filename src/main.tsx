import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/bricolage-grotesque'
import './base.css'
import './fx.css'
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
