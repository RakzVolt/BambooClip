// Renders the first screen to plain HTML at build time (see scripts/prerender.mjs).
import { renderToString } from 'react-dom/server'
import { MotionConfig } from 'motion/react'
import App from './App'

export const html = renderToString(<MotionConfig reducedMotion="user"><App /></MotionConfig>)
