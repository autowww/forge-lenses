import { useWorkspace } from '../../context/WorkspaceContext'

export function SquareScopeLine() {
  const { state } = useWorkspace()
  const projects = state?.children?.filter((c) => c.is_git !== false).length ?? 0
  const sites = state?.websites?.length ?? 0

  return (
    <div className="le-sq-scope" aria-label="Workspace scope">
      <span className="le-sq-pill">Portfolio · All</span>
      <span className="le-sq-pill">
        {state?.resolved_at ? 'Updated recently' : 'Scan pending'}
      </span>
      <span>{projects} projects · {sites} sites</span>
      <span style={{ marginLeft: 'auto' }}>⌘K Command</span>
    </div>
  )
}
