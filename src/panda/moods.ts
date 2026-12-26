export type Eye = 'open' | 'half' | 'arc' | 'closed' | 'squeeze'
export type MouthName = 'smile' | 'grin' | 'oh' | 'yawn' | 'wail' | 'flat' | 'frown' | 'smirk' | 'think' | 'angry' | 'dizzy' | 'sleep' | 'small'

export const moods = {
  idle: ['open', 'open', 'smile'], happy: ['arc', 'arc', 'grin'], wink: ['open', 'arc', 'smile'],
  laugh: ['squeeze', 'squeeze', 'grin'], think: ['open', 'open', 'think'], wow: ['open', 'open', 'oh'],
  love: ['open', 'open', 'grin'], cool: ['open', 'open', 'smirk'], shy: ['arc', 'arc', 'small'],
  sus: ['half', 'open', 'flat'], angry: ['open', 'open', 'angry'], sad: ['open', 'open', 'frown'],
  tears: ['open', 'open', 'frown'], cry: ['squeeze', 'squeeze', 'wail'], dizzy: ['open', 'open', 'dizzy'],
  squint: ['squeeze', 'squeeze', 'flat'], music: ['arc', 'arc', 'oh'], hug: ['closed', 'closed', 'smile'], munch: ['arc', 'arc', 'small'], yawn: ['closed', 'closed', 'yawn'], sleep: ['closed', 'closed', 'sleep'],
} satisfies Record<string, [Eye, Eye, MouthName]>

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
