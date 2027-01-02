// The page's side of the panda: makes the canvas, passes on what the visitor does and
// offers the same controls as the engine itself.
import type { PandaApi } from './engine'
import { readLook, type Look } from './outfit-names'
import type { Call, FromPanda, ToPanda } from './messages'
import skinUrl from './skin.pak?url'

const browser = typeof window !== 'undefined'
const threaded = browser && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype
const startWorker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })

// The page comes first, the panda right behind it. His mesh is asked for at once at low
// priority, so it arrives alongside the page without pushing in front of anything, and the
// worker starts as soon as the first screen has been painted (not after every picture loads).
const fetchSkin = () => fetch(skinUrl, { priority: 'low' } as RequestInit).then(res => {
  if (!res.ok) throw new Error(`skin: ${res.status}`)
  // gzipped inside the file, so it stays small on any host
  return new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
})
let skin: Promise<ArrayBuffer> | null = null
const loadSkin = () => skin ??= fetchSkin()
// The worker is started here too: it downloads, reads and compiles its script on its own
// thread while the page is still being drawn, so it is ready when the canvas is.
let early: Worker | null = null
if (browser) {
  loadSkin().catch(() => { skin = null })
  if (threaded) early = startWorker()
}
const pageFirst = () => new Promise<void>(resolve => {
  requestAnimationFrame(() => setTimeout(resolve))
  setTimeout(resolve, 1200) // a tab in the background gets no animation frames
})

export const LOOK_KEY = 'tikdl-look'
export function savedLook(): Look {
  try { return readLook(localStorage.getItem(LOOK_KEY)) } catch { return readLook(null) }
}

export function mountPanda(host: HTMLElement, done: (ok: boolean) => void): PandaApi {
  const stop = new AbortController()
  const { signal } = stop
  let worker: Worker | null = null, canvas: HTMLCanvasElement, send: (m: ToPanda, transfer?: Transferable[]) => void = () => {}
  const calls: ToPanda[] = []
  let started = false, visible = true, settle: () => void = () => {}
  const ready = new Promise<void>(resolve => { settle = resolve })

  const rect = () => {
    const b = canvas.getBoundingClientRect()
    return { x: b.x, y: b.y, width: b.width, height: b.height }
  }
  let still: ReturnType<typeof setTimeout> | undefined
  const state = () => send({ kind: 'state', rect: rect(), hidden: document.hidden, visible: visible && !still })
  // While the page is scrolling the panda holds its last frame, so the GPU is free for the scroll.
  // One message when it starts and one when it ends, with no layout reads in between.
  const scrolling = () => {
    const first = !still
    clearTimeout(still)
    still = setTimeout(() => { still = undefined; state() }, 140)
    if (first) state()
  }

  const listen = () => {
    const forward = (kind: 'input' | 'page') => (e: Event) => {
      const p = e as PointerEvent
      send({ kind, type: e.type, x: p.clientX ?? 0, y: p.clientY ?? 0, at: p.timeStamp, touch: p.pointerType === 'touch' })
    }
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); state() }, { signal })
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) canvas.addEventListener(type, forward('input'), { signal })
    // a swipe scrolls the page as usual; a finger that rests first is holding the panda
    let held: ReturnType<typeof setTimeout> | undefined, holding = false, from = { x: 0, y: 0 }
    const letGo = () => { clearTimeout(held); holding = false }
    canvas.addEventListener('touchstart', e => {
      const t = e.touches[0]!
      from = { x: t.clientX, y: t.clientY }
      letGo()
      held = setTimeout(() => { holding = true }, 180)
    }, { passive: true, signal })
    canvas.addEventListener('touchmove', e => {
      const t = e.touches[0]!
      if (holding) e.preventDefault()
      else if (Math.hypot(t.clientX - from.x, t.clientY - from.y) > 8) clearTimeout(held)
    }, { passive: false, signal })
    for (const type of ['touchend', 'touchcancel']) canvas.addEventListener(type, letGo, { passive: true, signal })
    canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal })
    for (const type of ['pointerdown', 'pointermove', 'keydown']) addEventListener(type, forward('page'), { passive: true, signal })
    let told = 0
    addEventListener('scroll', e => { if (e.timeStamp - told > 400) { told = e.timeStamp; forward('page')(e) } }, { passive: true, signal })
  }

  async function start(useWorker: boolean) {
    await pageFirst()
    if (signal.aborted) return
    canvas = document.createElement('canvas')
    host.append(canvas)
    // worker and mesh download side by side
    if (useWorker) { worker = early ?? startWorker(); early = null }
    const data = await loadSkin()
    if (signal.aborted) return worker?.terminate()
    const got = (m: FromPanda) => {
      if (m.kind === 'ready') { settle(); done(true) }
      else if (useWorker) {
        // this browser cannot draw from a worker: try again on the page itself
        worker?.terminate()
        worker = null
        canvas.remove()
        start(false).catch(() => done(false))
      } else done(false)
    }
    let surface: HTMLCanvasElement | OffscreenCanvas = canvas
    if (useWorker) {
      worker!.onmessage = e => got(e.data)
      worker!.onerror = () => got({ kind: 'fail' })
      surface = canvas.transferControlToOffscreen()
      send = (m, transfer = []) => worker?.postMessage(m, transfer)
    } else {
      const { runtime } = await import('./runtime')
      send = runtime(got)
    }
    const small = matchMedia('(pointer: coarse)').matches || innerWidth < 700
    send({
      kind: 'init', skin: data.slice(0),
      view: { canvas: surface, rect: rect(), dpr: devicePixelRatio, small, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, weak: (navigator.hardwareConcurrency || 4) <= 4 },
    }, useWorker ? [surface as OffscreenCanvas] : [])
    calls.splice(0).forEach(m => send(m))
    if (!started) {
      started = true
      const sized = new ResizeObserver(state)
      sized.observe(host)
      const seen = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; state() })
      seen.observe(host)
      addEventListener('scroll', scrolling, { passive: true, signal })
      addEventListener('resize', state, { passive: true, signal })
      document.addEventListener('visibilitychange', state, { signal })
      signal.addEventListener('abort', () => { sized.disconnect(); seen.disconnect(); clearTimeout(still) })
    }
    listen()
  }
  start(threaded).catch(() => done(false))

  const call = (name: Call) => (...args: unknown[]) => {
    const m: ToPanda = { kind: 'call', name, args }
    if (canvas && started) send(m)
    else calls.push(m)
  }
  return {
    ready, feel: call('feel'), cycle: call('cycle'), wave: call('wave'), acro: call('acro'), jump: call('jump'), trick: call('trick'), watch: call('watch'), release: call('release'), dress: call('dress'),
    dispose: () => { send({ kind: 'dispose' }); stop.abort(); worker?.terminate(); canvas?.remove() },
  }
}
