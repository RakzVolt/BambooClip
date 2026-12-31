// Shape of GET /api/info, as built in backend/src/tiktok.rs.
export interface Media { dl: string; src: string }
export interface Quality extends Media { width: number; height: number; bitrate: number; codec: string; size: number; hevc: boolean }
export interface Video extends Media { width: number; height: number; duration: number | null; qualities: Quality[]; wm?: (Media & { width: number; height: number; size: number }) | null }
export interface Slide extends Media { width?: number; height?: number; live: Media | null }
export interface Music extends Media { title: string; author: string; duration: number | null; original: boolean; cover: Media | null }
export interface Info {
  id: string
  type: 'video' | 'photo'
  url: string
  desc: string
  author: { id: string; name: string; verified: boolean; avatar: Media | null }
  stats: { plays: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null }
  music: Music | null
  cover: Media | null
  video: Video | null
  images: Slide[]
}
export interface ApiFailure { error?: { code?: string; message?: string } }
