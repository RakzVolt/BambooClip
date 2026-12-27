export type MouthName = 'smile' | 'grin' | 'oh' | 'yawn' | 'wail' | 'flat' | 'frown' | 'smirk' | 'think' | 'angry' | 'dizzy' | 'sleep' | 'small'

/** Real eyelids: where the upper and lower edges sit (radians) and how far the upper one slants. */
export const eyes = {
  open: { up: .82, low: -.85, tilt: 0 },
  wide: { up: 1.12, low: -1.1, tilt: 0 },
  soft: { up: .42, low: -.5, tilt: -.06 },
  smile: { up: .6, low: -.02, tilt: 0 },
  laugh: { up: .2, low: -.06, tilt: -.05 },
  half: { up: .18, low: -.72, tilt: .05 },
  closed: { up: -.24, low: -.24, tilt: -.06 },
  tight: { up: -.1, low: -.1, tilt: .16 },
  angry: { up: .34, low: -.5, tilt: .4 },
  sad: { up: .44, low: -.7, tilt: -.34 },
}
export type Eye = keyof typeof eyes

/** [inner, outer] lift of each brow and how far the ridge stands out. */
export const brows = {
  rest: { l: [0, 0], r: [0, 0], ridge: .028 },
  glad: { l: [.035, .02], r: [.035, .02], ridge: .04 },
  up: { l: [.11, .085], r: [.11, .085], ridge: .06 },
  ask: { l: [.12, .08], r: [-.02, 0], ridge: .06 },
  frown: { l: [-.12, .055], r: [-.12, .055], ridge: .085 },
  grief: { l: [.12, -.075], r: [.12, -.075], ridge: .075 },
  pinch: { l: [-.06, -.02], r: [-.06, -.02], ridge: .07 },
  calm: { l: [-.015, -.03], r: [-.015, -.03], ridge: .022 },
} satisfies Record<string, { l: [number, number]; r: [number, number]; ridge: number }>

export interface Look {
  eyes: [Eye, Eye]; mouth: MouthName; brow: keyof typeof brows
  /** Ears: positive folds them back and down. */
  ears: number
  /** Lean of the upper body, forward is positive. */
  lean: number
}
const look = (l: Eye, r: Eye, mouth: MouthName, brow: keyof typeof brows, ears = 0, lean = 0): Look => ({ eyes: [l, r], mouth, brow, ears, lean })

export const moods = {
  idle: look('open', 'open', 'smile', 'rest'), happy: look('smile', 'smile', 'grin', 'glad', -.08),
  wink: look('open', 'closed', 'smile', 'glad'), laugh: look('laugh', 'laugh', 'grin', 'glad', -.1, -.07),
  think: look('open', 'half', 'think', 'ask'), wow: look('wide', 'wide', 'oh', 'up', -.18, -.08),
  love: look('soft', 'soft', 'grin', 'glad', .1), cool: look('open', 'open', 'smirk', 'calm'),
  shy: look('soft', 'soft', 'small', 'grief', .4, .08), sus: look('half', 'half', 'flat', 'ask'),
  angry: look('angry', 'angry', 'angry', 'frown', .75, .12), sad: look('sad', 'sad', 'frown', 'grief', .6, .13),
  tears: look('sad', 'sad', 'frown', 'grief', .65, .14), cry: look('tight', 'tight', 'wail', 'grief', .7, -.05),
  dizzy: look('half', 'half', 'dizzy', 'ask', .3), squint: look('tight', 'tight', 'flat', 'pinch', .2),
  music: look('closed', 'closed', 'oh', 'glad'), hug: look('closed', 'closed', 'smile', 'calm', .1, .05),
  munch: look('smile', 'smile', 'small', 'glad'), yawn: look('closed', 'closed', 'yawn', 'up', .35, -.1),
  sleep: look('closed', 'closed', 'sleep', 'calm', .45, .1),
} satisfies Record<string, Look>

export type Mood = keyof typeof moods

export interface MouthShape { x: (u: number) => number; top: (u: number) => number; bottom: (u: number) => number }

const round = (u: number) => Math.sqrt(Math.max(0, 1 - u * u))
const line = (w: number, y: (u: number) => number, shift = 0): MouthShape => ({ x: u => shift + w * u, top: y, bottom: y })
const hole = (w: number, top: (u: number) => number, bottom: (u: number) => number): MouthShape => ({ x: u => w * u, top, bottom })

/** Mouths are drawn in head space; u runs from the left corner (-1) to the right (1). */
export const mouths: Record<MouthName, MouthShape> = {
  smile: line(.22, u => -.43 - .065 * Math.sin(Math.PI * Math.abs(u))),
  small: line(.11, u => -.45 - .045 * (1 - u * u)),
  flat: line(.13, () => -.47),
  frown: line(.16, u => -.52 + .075 * (1 - u * u)),
  angry: line(.19, u => -.52 + .07 * (1 - u * u)),
  think: line(.13, u => -.47 + .035 * u, .03),
  smirk: line(.2, u => -.47 + .04 * u * u + .035 * u),
  dizzy: line(.19, u => -.47 + .028 * Math.sin(u * Math.PI * 3)),
  sleep: line(.075, u => -.45 - .03 * (1 - u * u)),
  grin: hole(.21, u => -.425 - .02 * (1 - u * u), u => -.425 - .22 * round(u)),
  oh: hole(.095, u => -.5 + .08 * round(u), u => -.5 - .085 * round(u)),
  yawn: hole(.14, u => -.53 + .115 * round(u), u => -.53 - .145 * round(u)),
  wail: hole(.21, u => -.55 + .13 * round(u), u => -.55 - .025 * Math.cos(u * Math.PI * 2) * round(u)),
}
