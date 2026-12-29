import type { PandaApi } from './engine'
import type { View } from './view'

export type Call = Exclude<keyof PandaApi, 'ready' | 'dispose'>
export type ToPanda =
  | { kind: 'init'; skin: ArrayBuffer; view: Omit<View, 'input' | 'page' | 'hidden' | 'visible'> }
  | { kind: 'input' | 'page'; type: string; x: number; y: number; at: number; touch: boolean }
  | { kind: 'state'; rect: View['rect']; hidden: boolean; visible: boolean }
  | { kind: 'call'; name: Call; args: unknown[] }
  | { kind: 'dispose' }
export type FromPanda = { kind: 'ready' } | { kind: 'fail' }
