import type { CSSProperties } from 'react'
import { Icon, copyText, type IconName } from '../ui'

const TAG = /#[\p{L}\p{M}\p{N}_.]*[\p{L}\p{M}\p{N}_]/gu

/** Splits a post's text into the words and the hashtags. */
export function split(text: string) {
  const tags = [...new Set(text.match(TAG) || [])]
  const words = text.replace(TAG, '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return { words, tags }
}

export default function Caption({ text, note }: { text: string; note: (t: string, i?: IconName) => void }) {
  const { words, tags } = split(text)
  if (!words && !tags.length) return null
  const copy = async (value: string, done: string) => note(await copyText(value) ? done : 'Copy failed', 'copy')
  return (
    <section className="caption" aria-label="Caption">
      <header><h3>Caption</h3>{words && <button type="button" className="mini" onClick={() => copy(words, 'Caption copied')}><Icon name="copy" />Copy caption</button>}</header>
      {words
        ? <p className="cap">{words.split(/(@[\p{L}\p{M}\p{N}_.]*[\p{L}\p{M}\p{N}_])/u).map((part, n) => n % 2
          ? <a key={n} className="at" target="_blank" rel="noreferrer" href={`https://www.tiktok.com/@${encodeURIComponent(part.slice(1))}`}>{part}</a>
          : part)}</p>
        : <p className="cap empty">This post has hashtags only.</p>}
      {tags.length > 0 && <>
        <header><h3>Hashtags</h3><button type="button" className="mini" onClick={() => copy(tags.join(' '), 'Hashtags copied')}><Icon name="copy" />Copy hashtags</button></header>
        <ul>{tags.map((t, n) => <li key={t} style={{ '--i': Math.min(n, 12) } as CSSProperties}>
          <a className="tag" target="_blank" rel="noreferrer" href={`https://www.tiktok.com/tag/${encodeURIComponent(t.slice(1))}`}>{t}</a></li>)}</ul>
      </>}
    </section>
  )
}
