// Everything the 3D engine needs from the page. The engine never touches the DOM, so the
// same code runs inside a Web Worker or, on older browsers, on the page itself.
export interface Rect { x: number; y: number; width: number; height: number }
export interface View {
  canvas: HTMLCanvasElement | OffscreenCanvas
  /** pointer events on the canvas, and `resize` */
  input: EventTarget
  /** pointer, key and scroll events anywhere on the page */
  page: EventTarget
  rect: Rect
  dpr: number
  small: boolean
  calm: boolean
  /** few processor cores: draw a little less */
  weak: boolean
  hidden: boolean
  visible: boolean
}
