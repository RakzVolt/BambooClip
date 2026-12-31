// Turns captured frames into a GIF away from the page, so nothing stutters while it works.
import { GIFEncoder, applyPalette, quantize } from 'gifenc'

export type GifIn = { frame: ArrayBuffer; width: number; height: number; delay: number } | { end: true }

const gif = GIFEncoder()
onmessage = ({ data }: MessageEvent<GifIn>) => {
  if ('end' in data) {
    gif.finish()
    return postMessage({ file: new Blob([gif.bytes()], { type: 'image/gif' }) })
  }
  const pixels = new Uint8ClampedArray(data.frame), palette = quantize(pixels, 256)
  gif.writeFrame(applyPalette(pixels, palette), data.width, data.height, { palette, delay: data.delay })
  postMessage({ done: true })
}
