// New Year, every year, on the visitor's own clock. Nothing here runs outside 31 Dec and 1 Jan.
export type Phase = 'off' | 'day' | 'eve' | 'party' | 'morning'

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s).getTime()

/** The celebration nearest to `t`: `year` is the year being welcomed. */
export function edition(t: number) {
  const d = new Date(t), year = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear()
  return { year, day: at(year - 1, 12, 31), eve: at(year - 1, 12, 31, 18), midnight: at(year, 1, 1), morning: at(year, 1, 1, 1), end: at(year, 1, 2) }
}

export const phaseAt = (t: number): Phase => {
  const e = edition(t)
  return t < e.day || t >= e.end ? 'off' : t < e.eve ? 'day' : t < e.midnight ? 'eve' : t < e.morning ? 'party' : 'morning'
}

// ?event=day|eve|countdown|party|finale|morning|after lets any of it be seen ahead of time
const next = edition(Date.now())
const PREVIEW: Record<string, number> = {
  day: next.day + 36e5 * 10, eve: next.day + 36e5 * 21, countdown: next.midnight - 16_000,
  party: next.midnight + 1_000, finale: next.morning - 6_000, morning: next.morning + 36e5 * 7, after: next.end + 1_000,
}
const wanted = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('event')
const shift = wanted && wanted in PREVIEW ? PREVIEW[wanted]! - Date.now() : 0

export const now = () => Date.now() + shift
