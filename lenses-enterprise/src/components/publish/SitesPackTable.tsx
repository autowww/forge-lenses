import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { WorkspaceState } from '../../api/workspace'
import {
  buildSitePortfolioRows,
  formatIndexMtime,
  sortSiteRows,
  type SitePortfolioRow,
  type SiteSortKey,
  type SortDir,
} from '../../lib/sitePortfolio'
import { STUDIO_VIEWER } from '../../nav/studioVisibleCopy'
import '../../styles/studio-shell-v2.css'

type Props = {
  state: WorkspaceState
}

const COLUMNS: { key: SiteSortKey; label: string }[] = [
  { key: 'name', label: 'Site' },
  { key: 'firebase_site_id', label: 'Firebase site' },
  { key: 'html_total', label: 'HTML files' },
  { key: 'coverage', label: 'Coverage' },
  { key: 'mtime', label: 'Freshness' },
  { key: 'roadmapCount', label: 'Roadmaps' },
]

/** Pack §13 — table-first sites with readiness/freshness columns. */
export function SitesPackTable({ state }: Props) {
  const now = useMemo(() => new Date(), [])
  const rows = useMemo(() => buildSitePortfolioRows(state, now), [state, now])
  const [sortKey, setSortKey] = useState<SiteSortKey>('name')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const sorted = useMemo(() => sortSiteRows(rows, sortKey, sortDir), [rows, sortKey, sortDir])

  function toggleSort(key: SiteSortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir(key === 'name' ? 'asc' : 'desc')
    }
  }

  if (rows.length === 0) {
    return (
      <p className="forge-support" data-testid="sites-pack-empty">
        No published sites in the workspace scan.
      </p>
    )
  }

  return (
    <div className="le-pack-sites" data-testid="sites-pack-table">
      <div className="le-table-wrap">
        <table className="le-table le-pack-sites-table">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col">
                  <button type="button" className="le-table-sort" onClick={() => toggleSort(c.key)}>
                    {c.label}
                  </button>
                </th>
              ))}
              <th scope="col">Readiness</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <SiteRow key={r.site.name} row={r} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SiteRow({ row }: { row: SitePortfolioRow }) {
  const readiness = row.coverageGap ? 'Coverage gap' : row.staleIndex ? 'Stale index' : 'Ready'
  const tone = row.coverageGap || row.staleIndex ? 'warn' : 'ok'
  return (
    <tr>
      <td>
        <strong>{row.site.name}</strong>
      </td>
      <td className="le-mono">{row.site.firebase_site_id || '—'}</td>
      <td>{row.site.html_total ?? '—'}</td>
      <td>
        {row.site.html_indexed ?? 0}/{row.site.html_total ?? 0}
      </td>
      <td>{formatIndexMtime(row.site.index_html_mtime)}</td>
      <td>{row.roadmapCount}</td>
      <td className={tone === 'warn' ? 'le-pack-sites-table__warn' : undefined}>{readiness}</td>
      <td>
        <Link className="le-btn le-btn--small le-btn--primary" to={`/websites/browse/${encodeURIComponent(row.site.name)}`}>
          {STUDIO_VIEWER.ctaStaticPreviewInStudio}
        </Link>
      </td>
    </tr>
  )
}
