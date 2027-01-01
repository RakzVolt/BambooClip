// Rebuilds a video at a bigger size on the visitor's own device. Frames are enlarged and
// sharpened on the GPU, encoded with the device's video encoder, and the sound is copied over.
import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, getFirstEncodableVideoCodec, type VideoSample } from 'mediabunny'

export type Job = { url: string; short: number }
export type Report = { kind: 'progress'; p: number } | { kind: 'done'; file: Blob; width: number; height: number } | { kind: 'fail'; why: string }
const say = (m: Report) => postMessage(m)

const VERTEX = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`
// contrast-adaptive sharpening: strong on soft edges, gentle where there is already contrast
const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D img; uniform vec2 px; in vec2 uv; out vec4 color;
void main() {
  vec3 c = texture(img, uv).rgb;
  vec3 n = texture(img, uv - vec2(0., px.y)).rgb, s = texture(img, uv + vec2(0., px.y)).rgb;
  vec3 w = texture(img, uv - vec2(px.x, 0.)).rgb, e = texture(img, uv + vec2(px.x, 0.)).rgb;
  vec3 lo = min(c, min(min(n, s), min(w, e))), hi = max(c, max(max(n, s), max(w, e)));
  vec3 amount = sqrt(clamp(min(lo, 1. - hi) / max(hi, .001), 0., 1.)) * -.17;
  color = vec4(clamp((c + (n + s + w + e) * amount) / (1. + 4. * amount), 0., 1.), 1.);
}`

function sharpener(sw: number, sh: number, width: number, height: number) {
  const flat = new OffscreenCanvas(sw, sh), draw = flat.getContext('2d')!
  const out = new OffscreenCanvas(width, height), gl = out.getContext('webgl2', { antialias: false, alpha: false })
  if (!gl) throw new Error('This browser cannot process video on the GPU.')
  const program = gl.createProgram()!
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, code); gl.compileShader(shader); gl.attachShader(program, shader)
  }
  gl.linkProgram(program); gl.useProgram(program)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.uniform2f(gl.getUniformLocation(program, 'px'), 1 / sw, 1 / sh)
  return (sample: VideoSample) => {
    sample.draw(draw, 0, 0, sw, sh) // applies the file's rotation
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flat)
    gl.viewport(0, 0, width, height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return out
  }
}

async function run({ url, short }: Job) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('The video could not be fetched.')
  const source = await res.blob()
  const input = new Input({ source: new BlobSource(source), formats: ALL_FORMATS })
  const track = await input.getPrimaryVideoTrack()
  if (!track) throw new Error('This file has no video.')
  const sw = await track.getDisplayWidth(), sh = await track.getDisplayHeight()
  // already big enough: hand back the file untouched rather than encode it again
  if (Math.min(sw, sh) >= short) return say({ kind: 'done', file: source, width: sw, height: sh })
  const scale = short / Math.min(sw, sh)
  const width = Math.round(sw * scale / 2) * 2, height = Math.round(sh * scale / 2) * 2
  const bitrate = 8_000_000
  const codec = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width, height, bitrate })
  if (!codec) throw new Error(`This device cannot encode ${width}×${height} video. Try a newer browser.`)
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const conversion = await Conversion.init({
    input, output,
    video: { codec, bitrate, forceTranscode: true, hardwareAcceleration: 'prefer-hardware', process: sharpener(sw, sh, width, height), processedWidth: width, processedHeight: height },
  })
  if (!conversion.isValid) throw new Error('This video cannot be converted on this device.')
  let shown = 0
  conversion.onProgress = p => { if (p - shown >= .01) say({ kind: 'progress', p: (shown = p) }) }
  await conversion.execute()
  say({ kind: 'done', file: new Blob([output.target.buffer!], { type: 'video/mp4' }), width, height })
}

onmessage = (e: MessageEvent<Job>) => { run(e.data).catch(err => say({ kind: 'fail', why: err instanceof Error ? err.message : 'Conversion failed.' })) }
