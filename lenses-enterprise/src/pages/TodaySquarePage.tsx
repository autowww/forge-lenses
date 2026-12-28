import { SquareTile } from '../components/square/SquareTile'
import '../styles/square-ui.css'

export function TodaySquarePage() {
  return (
    <div className="le-sq-page">
      <div className="le-sq-head">
        <div>
          <h1>Today</h1>
          <p>What changed, what is due, what is blocked, and what needs a human decision.</p>
        </div>
      </div>
      <div className="le-sq-grid le-sq-grid--depth-2">
        <SquareTile
          eyebrow="My queue"
          title="09"
          valueClass="le-sq-red"
          subtitle="items in focus queue"
          tag="9 items"
          tagTone="risk"
          to="/plan?tab=today"
        />
        <SquareTile eyebrow="Due today" title="07" subtitle="work items · milestones · reviews" to="/plan?tab=today" />
        <SquareTile eyebrow="Human gates" title="03" valueClass="le-sq-orange" subtitle="decisions waiting" to="/knowledge/methodology/decisions" />
        <SquareTile eyebrow="Changes" title="42" valueClass="le-sq-cyan" subtitle="since yesterday" to="/plan" />
        <SquareTile eyebrow="Board · today" title="3 cols" subtitle="todo · doing · done" to="/board" />
      </div>
    </div>
  )
}
