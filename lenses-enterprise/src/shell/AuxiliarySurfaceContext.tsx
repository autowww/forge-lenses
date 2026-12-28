import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { lensesAuxDrawersEnabled } from '../util/lensesStudioFlags'

export type AuxiliarySurface =
  | { type: 'none' }
  | { type: 'copilot' }
  | { type: 'details' }
  | { type: 'evidence' }

type AuxContextValue = {
  surface: AuxiliarySurface
  openCopilot: () => void
  openEvidence: () => void
  close: () => void
  toggleCopilot: () => void
}

const AuxContext = createContext<AuxContextValue | null>(null)

export function useAuxiliarySurface(): AuxContextValue {
  const ctx = useContext(AuxContext)
  if (!ctx) {
    return {
      surface: { type: 'none' },
      openCopilot: () => {},
      openEvidence: () => {},
      close: () => {},
      toggleCopilot: () => {},
    }
  }
  return ctx
}

export function AuxiliarySurfaceProvider({ children }: { children: ReactNode }) {
  const [surface, setSurface] = useState<AuxiliarySurface>({ type: 'none' })

  const openCopilot = useCallback(() => {
    if (!lensesAuxDrawersEnabled()) return
    setSurface({ type: 'copilot' })
  }, [])

  const openEvidence = useCallback(() => {
    if (!lensesAuxDrawersEnabled()) return
    setSurface({ type: 'evidence' })
  }, [])

  const close = useCallback(() => setSurface({ type: 'none' }), [])

  const toggleCopilot = useCallback(() => {
    if (!lensesAuxDrawersEnabled()) return
    setSurface((s) => (s.type === 'copilot' ? { type: 'none' } : { type: 'copilot' }))
  }, [])

  const value = useMemo(
    () => ({ surface, openCopilot, openEvidence, close, toggleCopilot }),
    [surface, openCopilot, openEvidence, close, toggleCopilot],
  )

  return <AuxContext.Provider value={value}>{children}</AuxContext.Provider>
}
