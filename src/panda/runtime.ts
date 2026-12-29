// Runs the engine from plain messages. Used by the worker, and directly as the fallback.
import { createPanda, type PandaApi } from './engine'
import type { View } from './view'
import type { FromPanda, ToPanda } from './messages'

export function runtime(send: (m: FromPanda) => void) {
  let view: View | null = null, api: PandaApi | null = null
  const queue: Extract<ToPanda, { kind: 'call' }>[] = []
  const event = (type: string, more: object) => Object.assign(new Event(type), more)
  const run = (m: Extract<ToPanda, { kind: 'call' }>) => (api![m.name] as (...a: unknown[]) => void)(...m.args)

  return (m: ToPanda) => {
    if (m.kind === 'init') {
      try {
        view = { ...m.view, input: new EventTarget(), page: new EventTarget(), hidden: false, visible: true }
        api = createPanda(view, m.skin)
        queue.splice(0).forEach(run)
        api.ready.then(() => send({ kind: 'ready' }), () => send({ kind: 'fail' }))
      } catch (e) { console.error(e); send({ kind: 'fail' }) }
    } else if (m.kind === 'call') {
      if (api) run(m)
      else queue.push(m)
    } else if (!view) {
      return
    } else if (m.kind === 'state') {
      view.rect = m.rect
      view.hidden = m.hidden
      view.visible = m.visible
      view.input.dispatchEvent(new Event('resize'))
    } else if (m.kind === 'dispose') {
      api?.dispose()
      api = null
    } else {
      view[m.kind].dispatchEvent(event(m.type, { clientX: m.x, clientY: m.y, at: m.at, touch: m.touch }))
    }
  }
}
