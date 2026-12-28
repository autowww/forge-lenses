import { useEffect } from 'react'
import { SquareTile } from '../square/SquareTile'
import type { SquareDrilldownState } from '../../hooks/useSquareDrilldown'

type Props = {
  open: boolean
  state: SquareDrilldownState
  onBack: () => void
  onReset: () => void
  onDrillDeeper: (title: string, id: string) => void
}

export function SquareDrilldownOverlay({ open, state, onBack, onReset, onDrillDeeper }: Props) {
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onReset()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onReset])

  if (!open || state.depth < 2) return null

  const title = state.path[state.path.length - 1] ?? 'Detail'
  const pathLabel = state.path.join(' / ')

  return (
    <div className={`le-sq-detail${open ? ' le-sq-detail--open' : ''}`} role="dialog" aria-modal="true">
      <div className="le-sq-detail__top">
        <button type="button" className="le-sq-detail__back le-section-tab" onClick={onBack} aria-label="Back">
          ←
        </button>
        <strong>Forge Studio</strong>
        <span className="le-sq-detail__path">{pathLabel}</span>
        <span className="le-app-bar__live" style={{ marginLeft: 'auto' }}>● LIVE</span>
      </div>
      <div className="le-sq-detail__body">
        <div className="le-sq-head">
          <div>
            <span className="le-sq-tile__ey">LEVEL {state.depth} · FOCUSED WORKSPACE</span>
            <h1>{title}</h1>
            <p>
              {state.depth === 2
                ? 'Fewer tiles, more room for operational content.'
                : 'Working level — task-focused surfaces with actions.'}
            </p>
          </div>
          {state.depth === 2 ? (
            <button type="button" className="le-section-tab le-section-tab--active" onClick={() => onDrillDeeper('Working view', 'working')}>
              Open working view →
            </button>
          ) : null}
        </div>
        {state.depth === 2 ? (
          <div className="le-sq-grid le-sq-grid--depth-2">
            <SquareTile
              eyebrow="State & trend"
              title="84%"
              valueClass="le-sq-green"
              subtitle="Current health · stable trend"
              barPct={84}
              barColor="var(--sq-green)"
              onClick={() => onDrillDeeper('State & trend', 'state')}
            />
            <SquareTile
              eyebrow="Changes & evidence"
              title="07"
              valueClass="le-sq-orange"
              subtitle="meaningful changes since last review"
              onClick={() => onDrillDeeper('Changes & evidence', 'changes')}
            />
            <SquareTile
              eyebrow="Actions & workflow"
              title="04"
              valueClass="le-sq-cyan"
              subtitle="next best operational actions"
              onClick={() => onDrillDeeper('Actions & workflow', 'actions')}
            />
          </div>
        ) : (
          <div className="le-sq-grid le-sq-grid--depth-3">
            <SquareTile
              eyebrow="Primary working surface"
              title={title}
              subtitle="Richer visualization, status history, and evidence lineage for this context."
            />
            <SquareTile
              eyebrow="Decision / action"
              title="Next"
              valueClass="le-sq-orange"
              subtitle="Inspect evidence, open board, approve, or ask AI about this context."
            />
          </div>
        )}
      </div>
    </div>
  )
}
