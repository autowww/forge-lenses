export function pickStudioShell(input: {
  clear: boolean
  ribbon: boolean
  square: boolean
  minimal: boolean
}): 'clear' | 'v3' | 'v2' | 'legacy' {
  if (input.minimal) return 'legacy'
  if (input.clear) return 'clear'
  if (input.ribbon && input.square) return 'v3'
  if (input.ribbon) return 'v2'
  return 'legacy'
}
