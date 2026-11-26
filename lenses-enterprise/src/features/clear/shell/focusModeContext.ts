import { createContext, useContext, type Context } from 'react'

export type FocusMode = {
  focused: boolean
  setFocused: (next: boolean) => void
}

const idleFocusMode: FocusMode = {
  focused: false,
  setFocused: () => {},
}

export const FocusModeContext: Context<FocusMode> = createContext<FocusMode>(idleFocusMode)

export function useFocusMode(): FocusMode {
  return useContext(FocusModeContext)
}
