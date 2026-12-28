import { useCallback, useEffect, useState } from 'react'
import '../styles/studio-reload-banner.css'
import { getStudioBuildTime, getStudioVersion } from '../util/studioBuildInfo'
import { hardReloadStudio, isHardReloadShortcut } from '../util/studioHardReload'

type RemoteMeta = {
  studioVersion?: string
  studioBuildTime?: string
}

/**
 * Ctrl/Cmd+Shift+R hard reload + banner when a newer bundle is on disk than this tab loaded.
 */
export function StudioBundleWatcher() {
  const localBuildTime = getStudioBuildTime()
  const localVersion = getStudioVersion()
  const [remote, setRemote] = useState<RemoteMeta | null>(null)

  const reload = useCallback(() => {
    if (window.lensesElectron?.reloadHard) {
      void window.lensesElectron.reloadHard()
      return
    }
    hardReloadStudio()
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!isHardReloadShortcut(e)) return
      e.preventDefault()
      e.stopPropagation()
      reload()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [reload])

  useEffect(() => {
    let cancelled = false

    async function poll() {
      try {
        const r = await fetch(`/studio/studio-build-meta.json?_=${Date.now()}`, {
          cache: 'no-store',
        })
        if (!r.ok) return
        const body = (await r.json()) as RemoteMeta
        if (cancelled) return
        if (
          body.studioBuildTime &&
          body.studioBuildTime !== localBuildTime
        ) {
          setRemote(body)
        }
      } catch {
        /* offline or server down */
      }
    }

    void poll()
    const onFocus = () => void poll()
    window.addEventListener('focus', onFocus)
    const id = window.setInterval(poll, 30_000)
    return () => {
      cancelled = true
      window.removeEventListener('focus', onFocus)
      window.clearInterval(id)
    }
  }, [localBuildTime])

  if (!remote?.studioBuildTime) return null

  const label = remote.studioVersion && remote.studioVersion !== localVersion
    ? `Studio ${remote.studioVersion} is available`
    : 'A newer Studio build is available'

  return (
    <div className="le-studio-reload-banner" role="status">
      <span>{label} — reload to pick up UI changes.</span>
      <button type="button" className="le-studio-reload-banner__btn" onClick={reload}>
        Reload now
      </button>
      <button
        type="button"
        className="le-studio-reload-banner__dismiss"
        onClick={() => setRemote(null)}
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  )
}
