import type { ReactNode } from 'react'
import { DocsHealthSummaryProvider } from '../context/DocsHealthSummaryContext'
import { OverviewTelemetryProvider } from '../context/OverviewTelemetryContext'
import { useSurfaceFlags } from '../features/useSurfaceFlags'

export function ConditionalOverviewTelemetry({ children }: { children: ReactNode }) {
  const { isEnabled } = useSurfaceFlags()
  if (!isEnabled('home_dashboard')) return <>{children}</>
  return <OverviewTelemetryProvider>{children}</OverviewTelemetryProvider>
}

export function ConditionalDocsHealthSummary({ children }: { children: ReactNode }) {
  const { isEnabled } = useSurfaceFlags()
  if (!isEnabled('home_dashboard') && !isEnabled('project_docs_health')) {
    return <>{children}</>
  }
  return <DocsHealthSummaryProvider>{children}</DocsHealthSummaryProvider>
}