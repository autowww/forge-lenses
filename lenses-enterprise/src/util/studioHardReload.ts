/** Bypass browser cache when loading a fresh Studio bundle after `npm run build`. */

export function hardReloadStudio(): void {
  const { pathname, search, hash } = window.location
  const sp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  sp.delete('_studio_reload')
  sp.set('_studio_reload', String(Date.now()))
  const qs = sp.toString()
  window.location.replace(`${pathname}${qs ? `?${qs}` : ''}${hash}`)
}

export function isHardReloadShortcut(e: KeyboardEvent): boolean {
  const key = e.key.toLowerCase()
  return (e.ctrlKey || e.metaKey) && e.shiftKey && key === 'r'
}
