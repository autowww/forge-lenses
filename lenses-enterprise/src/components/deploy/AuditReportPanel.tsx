type AuditReport = {
  ok?: boolean
  schema?: { schema_head?: string; applied?: string[] }
  table_counts?: Record<string, number>
  smoke?: { passed?: number; total?: number; results?: Array<{ url?: string; ok?: boolean }> }
  anomalies?: string[]
}

export function AuditReportPanel({ audit }: { audit: AuditReport | null }) {
  if (!audit) return null
  const tables = audit.table_counts ?? {}
  return (
    <section className="le-card">
      <h3>Audit report</h3>
      <p>
        Schema head: <strong>{audit.schema?.schema_head ?? '—'}</strong>
        {audit.ok ? ' ✓' : ' ✗'}
      </p>
      {audit.smoke ? (
        <p>
          Smoke: {audit.smoke.passed ?? 0}/{audit.smoke.total ?? 0} passed
        </p>
      ) : null}
      {Object.keys(tables).length ? (
        <table className="le-table">
          <thead>
            <tr>
              <th>Table</th>
              <th>Rows</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(tables).map(([name, count]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  )
}
