import { SquareTile } from './SquareTile'

export function KnowledgeSquareLanding() {
  return (
    <div className="le-sq-page" style={{ paddingBottom: 0 }}>
      <div className="le-sq-head">
        <div>
          <h1>Knowledge</h1>
          <p>Search, chat, docs, evidence, and workspace context.</p>
        </div>
      </div>
      <div className="le-sq-grid le-sq-grid--depth-2" style={{ marginBottom: '1rem' }}>
        <SquareTile eyebrow="Search" title="⌕" subtitle="plans · docs · source context" to="/search" />
        <SquareTile eyebrow="Chat" title="AI" valueClass="le-sq-cyan" subtitle="grounded Copilot" to="/chat" />
        <SquareTile eyebrow="Docs" title="1.8k" subtitle="reference · tutorials" to="/tutorials" />
        <SquareTile eyebrow="Evidence" title="94%" valueClass="le-sq-green" subtitle="grounded artifacts" to="/knowledge/methodology/evidence" />
      </div>
    </div>
  )
}
