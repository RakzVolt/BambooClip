// The panda lives on its own thread: building, compiling and drawing never stall the page.
import { runtime } from './runtime'
import type { ToPanda } from './messages'

const handle = runtime(m => postMessage(m))
onmessage = (e: MessageEvent<ToPanda>) => handle(e.data)
