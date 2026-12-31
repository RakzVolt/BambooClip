import type { Slide } from '../types'
import type { GifIn } from './gif.worker'

const WIDTH = 480, FPS = 10, LONGEST = 15

const once = (el: HTMLElement, ok: string) => new Promise<void>((resolve, reject) => {
  const late = setTimeout(() => reject(new Error('The file took too long to load.')), 20_000)
  el.addEventListener(ok, () => { clearTimeout(late); resolve() }, { once: true })
  el.addEventListener('error', () => { clearTimeout(late); reject(new Error('The file did not load.')) }, { once: true })
})

/** A GIF of one Live Photo's motion, or of several slides shown one after another. */
export async function makeGif(slides: Slide[], progress: (p: number) => void, signal: AbortSignal): Promise<Blob> {
  const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' })
  const canvas = document.createElement('canvas'), draw = canvas.getContext('2d', { willReadFrequently: true })!
  canvas.width = 0 // a new canvas is 300×150 until told otherwise
  // one frame at a time: the next is captured when the last has been encoded
  const send = (m: GifIn, transfer: Transferable[] = []) => new Promise<{ file?: Blob }>((resolve, reject) => {
    worker.onmessage = e => resolve(e.data)
    worker.onerror = () => reject(new Error('Making the GIF stopped. The device may be out of memory.'))
    worker.postMessage(m, transfer)
  })
  const add = async (source: CanvasImageSource, w: number, h: number, delay: number) => {
    signal.throwIfAborted()
    if (!canvas.width) { canvas.width = Math.min(WIDTH, w); canvas.height = Math.round(canvas.width * h / w) }
    // later slides of another shape are fitted inside the first one's frame
    const k = Math.min(canvas.width / w, canvas.height / h)
    draw.fillStyle = '#000'; draw.fillRect(0, 0, canvas.width, canvas.height)
    draw.drawImage(source, (canvas.width - w * k) / 2, (canvas.height - h * k) / 2, w * k, h * k)
    const frame = draw.getImageData(0, 0, canvas.width, canvas.height).data.buffer
    await send({ frame, width: canvas.width, height: canvas.height, delay }, [frame])
  }
  try {
    const motion = slides.length === 1 ? slides[0]!.live : null
    if (motion) {
      const v = document.createElement('video')
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = motion.src
      await once(v, 'loadeddata')
      const count = Math.max(1, Math.floor(Math.min(v.duration || 1, LONGEST) * FPS))
      for (let n = 0; n < count; n++) {
        const at = n / FPS
        if (Math.abs(v.currentTime - at) > .001) { v.currentTime = at; await once(v, 'seeked') }
        await add(v, v.videoWidth, v.videoHeight, 1000 / FPS)
        progress((n + 1) / count)
      }
    } else {
      for (const [n, slide] of slides.entries()) {
        const img = new Image()
        img.src = slide.src
        await once(img, 'load')
        await add(img, img.naturalWidth, img.naturalHeight, 1200)
        progress((n + 1) / slides.length)
      }
    }
    return (await send({ end: true })).file!
  } finally { worker.terminate() }
}
