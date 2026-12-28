// The page's side of the panda: makes the canvas, passes on what the visitor does and
// offers the same controls as the engine itself.
import type { PandaApi } from './engine'
import { readLook, type Look } from './outfit-names'
import type { Call, FromPanda, ToPanda } from './messages'
import skinUrl from './skin.pak?url'

const browser = typeof window !== 'undefined'
const threaded = browser && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype
const startWorker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
const loadSkin = () => fetch(skinUrl).then(res => {
  if (!res.ok) throw new Error(`skin: ${res.status}`)
  // gzipped inside the file, so it stays small on any host
  return new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
})

// both start the moment this file runs, alongside the rest of the app
let spare = threaded ? startWorker() : null
let skin = browser ? loadSkin() : null
skin?.catch(() => {})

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
  const state = () => send({ kind: 'state', rect: rect(), hidden: document.hidden, visible })

  const listen = () => {
    const forward = (kind: 'input' | 'page') => (e: Event) => {
      const p = e as PointerEvent
      send({ kind, type: e.type, x: p.clientX ?? 0, y: p.clientY ?? 0, at: p.timeStamp })
    }
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); state() }, { signal })
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) canvas.addEventListener(type, forward('input'), { signal })
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'scroll']) addEventListener(type, forward('page'), { passive: true, signal })
  }

  async function start(useWorker: boolean) {
    canvas = document.createElement('canvas')
    host.append(canvas)
    const [data] = await Promise.all([skin ??= loadSkin()])
    if (signal.aborted) return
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
      worker = spare ?? startWorker()
      spare = null
      worker.onmessage = e => got(e.data)
      worker.onerror = () => got({ kind: 'fail' })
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
      addEventListener('scroll', state, { passive: true, signal })
      addEventListener('resize', state, { passive: true, signal })
      document.addEventListener('visibilitychange', state, { signal })
      signal.addEventListener('abort', () => { sized.disconnect(); seen.disconnect() })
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
    ready, feel: call('feel'), cycle: call('cycle'), wave: call('wave'), jump: call('jump'), trick: call('trick'), watch: call('watch'), release: call('release'), dress: call('dress'),
    dispose: () => { send({ kind: 'dispose' }); stop.abort(); worker?.terminate(); canvas?.remove() },
  }
}
