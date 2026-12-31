import type { Info, Quality } from '../types'

export const grab = (url: string) => { const a = document.createElement('a'); a.href = url; a.download = ''; a.click() }
export const clock = (t: number) => Number.isFinite(t) ? `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}` : '0:00'
export const mb = (bytes: number) => bytes > 0 ? `${(bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0)} MB` : ''
/** A name for a resolution, from the file's real short side. */
export const tier = (w: number, h: number) => { const s = Math.min(w, h); return s ? `${s}p` : '' }
/** What an HD choice comes out as: at least 1080p. */
const hdTier = (short: number) => `${Math.max(short, 1080)}p`

export type Choice = { key: string; label: string; badge: string; detail: string; dl: string | null; src?: string; short: number; hd: boolean }

const facts = (...parts: string[]) => parts.filter(Boolean).join(', ')
const codec = (q: Quality) => q.hevc ? 'HEVC' : 'H.264'

/** The four downloads. `probed` is the measured size of the watermarked file, once known. */
export function choices(video: NonNullable<Info['video']>, probed: { w: number; h: number } | null): Choice[] {
  const qs = video.qualities
  const best = qs[0]
  const std = qs.find(q => !q.hevc && Math.min(q.width, q.height) <= 720) || qs[qs.length - 1]
  const wm = video.wm
  const w = probed?.w || wm?.width || 0, h = probed?.h || wm?.height || 0
  const marked = tier(w, h)
  const side = (x: number, y: number) => Math.min(x, y) || 0
  return [
    { key: 'hd', label: 'HD No Watermark', hd: true, badge: hdTier(best ? side(best.width, best.height) : 0), dl: (best || video).dl, src: (best || video).src,
      short: best ? side(best.width, best.height) : side(video.width || 0, video.height || 0),
      detail: !best ? 'Largest file TikTok offers' : side(best.width, best.height) < 1080 ? facts(`Original ${best.width}×${best.height}, 1080p optional`) : facts(`${best.width}×${best.height}`, codec(best), mb(best.size)) },
    { key: 'sd', label: 'No Watermark', hd: false, badge: std ? tier(std.width, std.height) : '', dl: (std || video).dl, short: 0,
      detail: std ? facts(std === best ? 'Same file as HD, TikTok has only one' : `${std.width}×${std.height}`, codec(std), mb(std.size)) : 'Regular file' },
    { key: 'hdwm', label: 'HD Watermark', hd: true, badge: hdTier(side(w, h)), dl: wm ? wm.dl : null, src: wm?.src, short: side(w, h),
      detail: !wm ? 'TikTok gave no watermarked copy of this video' : !w ? 'With the TikTok logo' : side(w, h) < 1080 ? `Original ${w}×${h}, 1080p optional` : facts(`${w}×${h}`, mb(wm.size)) },
    { key: 'wm', label: 'Watermark', hd: false, badge: marked, dl: wm ? wm.dl : null, short: 0,
      detail: wm ? facts(w ? `${w}×${h}` : 'With the TikTok logo', mb(wm.size)) : 'TikTok gave no watermarked copy of this video' },
  ]
}
