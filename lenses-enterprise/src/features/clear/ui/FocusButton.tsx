import { useFocusMode } from '../shell/focusModeContext'
import { Button } from './Button'

export function FocusButton() {
  const { focused, setFocused } = useFocusMode()
  const label = focused ? 'Exit focus' : 'Focus'

  return (
    <Button
      compact
      data-focused={focused ? 'true' : 'false'}
      onClick={() => {
        setFocused(!focused)
      }}
    >
      {label}
    </Button>
  )
}
