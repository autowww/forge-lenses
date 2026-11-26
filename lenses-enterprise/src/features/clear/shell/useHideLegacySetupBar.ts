import { useEffect } from 'react'

export const LEGACY_SETUP_BAR_ID = 'lenses-setup-wizards'

/**
 * The server prepends a "Setup wizards" bar to the Studio page for the old shells.
 * It sits above the application, so it would cover the top of the sidebar and take the
 * first tab stop ahead of the skip link. In the clear shell Setup is under Settings, so the
 * bar is hidden while this shell is mounted and shown again when it unmounts.
 */
export function useHideLegacySetupBar(): void {
  useEffect(() => {
    const bar = document.getElementById(LEGACY_SETUP_BAR_ID)
    if (!bar || bar.hidden) return
    bar.hidden = true
    return () => {
      bar.hidden = false
    }
  }, [])
}
