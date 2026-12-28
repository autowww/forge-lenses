import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ShipPage } from './ShipPage'

vi.mock('./EnvironmentsPage', () => ({
  EnvironmentsPage: () => <p>environments-marker</p>,
}))

vi.mock('./DeliveryPipelinePage', () => ({
  DeliveryPipelinePage: () => <p>pipeline-marker</p>,
}))

vi.mock('./FlowScriptPage', () => ({
  FlowScriptPage: () => <p>flows-marker</p>,
}))

function LocationReadout() {
  const { pathname, search } = useLocation()
  return <p>{`${pathname}${search}`}</p>
}

function renderShip(path: string, pattern: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path={pattern}
          element={
            <>
              <LocationReadout />
              <ShipPage />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ShipPage path', () => {
  it('the path parameter chooses the panel', () => {
    renderShip('/ship/pipeline', 'ship/:panel')
    expect(screen.getByText('pipeline-marker')).toBeTruthy()
  })

  it('a panel button navigates to the path form and keeps the query', () => {
    renderShip('/ship/environments?project=alpha', 'ship/:panel')
    fireEvent.click(screen.getByRole('button', { name: 'Flows' }))
    expect(screen.getByText('/ship/flows?project=alpha')).toBeTruthy()
    expect(screen.getByText('flows-marker')).toBeTruthy()
  })

  it('without a path parameter the query form still works', () => {
    renderShip('/ship?panel=flows', 'ship')
    expect(screen.getByText('flows-marker')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Pipeline' }))
    expect(screen.getByText('/ship?panel=pipeline')).toBeTruthy()
    expect(screen.getByText('pipeline-marker')).toBeTruthy()
  })
})
