import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { STUDIO_VOCAB } from '../../nav/studioVisibleCopy'

export type ChatPackContextPanelProps = {
  workspaceRoot?: string
  provider?: string
  model?: string
}

/** Pack §8 context column — page/repo/files, model grounding (collapsible at narrow widths). */
export function ChatPackContextPanel({ workspaceRoot, provider, model }: ChatPackContextPanelProps) {
  return (
    <aside className="le-chat-pack__context" aria-label="Conversation context">
      <h2 className="le-chat-pack__context-title">Context</h2>
      <dl className="le-chat-pack__meta">
        <div>
          <dt>Workspace</dt>
          <dd className="le-mono">{workspaceRoot || '—'}</dd>
        </div>
        <div>
          <dt>Provider</dt>
          <dd>{provider || '—'}</dd>
        </div>
        <div>
          <dt>Model</dt>
          <dd className="le-mono">{model || 'default'}</dd>
        </div>
      </dl>
      <p className="forge-support">Grounded answers cite allowlisted workspace markdown. Review before acting on proposals.</p>
      <nav className="le-chat-pack__context-links" aria-label="Related routes">
        <Link to="/settings/llm">AI Setup</Link>
        <Link to="/knowledge/methodology/evidence">{STUDIO_VOCAB.methodologyEvidenceRegistry}</Link>
        <Link to="/search">{STUDIO_VOCAB.search}</Link>
      </nav>
    </aside>
  )
}

export type ChatPackLayoutProps = {
  threads: ReactNode
  conversation: ReactNode
  context: ReactNode
}

/** Three-region Copilot page layout (pack §8). */
export function ChatPackLayout({ threads, conversation, context }: ChatPackLayoutProps) {
  return (
    <div className="le-chat-pack" data-testid="chat-pack-layout">
      <div className="le-chat-pack__threads">{threads}</div>
      <div className="le-chat-pack__conversation">{conversation}</div>
      <div className="le-chat-pack__context-wrap">{context}</div>
    </div>
  )
}
