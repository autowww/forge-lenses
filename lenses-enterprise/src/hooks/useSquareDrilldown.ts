import { useCallback, useState } from 'react'

export type DrillDepth = 1 | 2 | 3

export type SquareDrilldownState = {
  depth: DrillDepth
  path: string[]
  selectedTileId: string | null
}

export function useSquareDrilldown() {
  const [state, setState] = useState<SquareDrilldownState>({
    depth: 1,
    path: [],
    selectedTileId: null,
  })

  const drillInto = useCallback((title: string, id: string) => {
    setState({ depth: 2, path: [title], selectedTileId: id })
  }, [])

  const drillDeeper = useCallback((title: string, id: string) => {
    setState((prev) => ({
      depth: 3,
      path: [...prev.path, title],
      selectedTileId: id,
    }))
  }, [])

  const back = useCallback(() => {
    setState((prev) => {
      if (prev.depth === 3) {
        return { ...prev, depth: 2, path: prev.path.slice(0, -1) }
      }
      if (prev.depth === 2) {
        return { depth: 1, path: [], selectedTileId: null }
      }
      return prev
    })
  }, [])

  const reset = useCallback(() => {
    setState({ depth: 1, path: [], selectedTileId: null })
  }, [])

  return { state, drillInto, drillDeeper, back, reset }
}
