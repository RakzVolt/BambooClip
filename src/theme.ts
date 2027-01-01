export type Theme = 'light' | 'dark'

const KEY = 'tikdl-theme'
// the build also renders the page without a browser
const system = typeof matchMedia === 'undefined' ? { matches: false, addEventListener() {}, removeEventListener() {} } : matchMedia('(prefers-color-scheme: dark)')

function saved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch { return null }
}

export function applyTheme(theme: Theme, remember = false) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', document.documentElement.dataset.event ? '#4a0610' : theme === 'dark' ? '#051f20' : '#daf1de')
  if (remember) try { localStorage.setItem(KEY, theme) } catch { /* private mode */ }
}

export const currentTheme = (): Theme => saved() ?? (system.matches ? 'dark' : 'light')

export function followSystem(change: (t: Theme) => void) {
  const listen = () => { if (!saved()) change(currentTheme()) }
  system.addEventListener('change', listen)
  return () => system.removeEventListener('change', listen)
}
