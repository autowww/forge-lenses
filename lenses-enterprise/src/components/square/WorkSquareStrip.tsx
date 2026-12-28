import { SquareTile } from './SquareTile'

export function WorkSquareStrip() {
  return (
    <div className="le-sq-page" style={{ paddingBottom: 0 }}>
      <div className="le-sq-grid le-sq-grid--depth-2" style={{ marginBottom: '1rem' }}>
        <SquareTile eyebrow="Today" title="Focus" to="/today" />
        <SquareTile eyebrow="Boards" title="Active" to="/board" />
        <SquareTile eyebrow="Timeline" title="30d" to="/timeline" />
        <SquareTile eyebrow="Stories" title="Open" to="/plan?tab=story" />
      </div>
    </div>
  )
}
