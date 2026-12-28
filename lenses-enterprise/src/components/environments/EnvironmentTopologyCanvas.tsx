import { useEffect, useRef, useState } from 'react'
import type { SavedPositions, TopologyEnvironmentCard, TopologyServiceNode } from './environmentTopologyModel'
import { defaultCardPosition, savePositions } from './environmentTopologyModel'

type Props = {
  cards: TopologyEnvironmentCard[]
  positions: SavedPositions
  onPositionsChange: (next: SavedPositions) => void
  selectedEnvId: string | null
  selectedServiceId: string | null
  onSelectEnv: (id: string) => void
  onSelectService: (envId: string, serviceId: string) => void
}

function stateClass(state: string): string {
  const s = state.toLowerCase()
  if (s === 'running' || s === 'ready') return 'le-env-topology__state--ok'
  if (s === 'stopped' || s === 'exited') return 'le-env-topology__state--stopped'
  if (s === 'restarting' || s === 'unhealthy') return 'le-env-topology__state--warn'
  return 'le-env-topology__state--unknown'
}

function ServiceChip({
  node,
  selected,
  onClick,
}: {
  node: TopologyServiceNode
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`le-env-topology__service ${selected ? 'le-env-topology__service--selected' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      title={node.description}
    >
      <span className={`le-env-topology__dot ${stateClass(node.state)}`} aria-hidden />
      <span className="le-env-topology__service-label">{node.label}</span>
      {node.health ? <span className="le-env-topology__health">{node.health}</span> : null}
    </button>
  )
}

export function EnvironmentTopologyCanvas({
  cards,
  positions,
  onPositionsChange,
  selectedEnvId,
  selectedServiceId,
  onSelectEnv,
  onSelectService,
}: Props) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ id: string; startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  )
  const [canvasSize, setCanvasSize] = useState({ w: 960, h: 520 })

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setCanvasSize({ w: Math.max(el.clientWidth, 640), h: Math.max(el.clientHeight, 420) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const positionsRef = useRef(positions)
  positionsRef.current = positions

  const startDrag = (id: string, e: React.PointerEvent) => {
    const pos = positions[id] ?? defaultCardPosition(cards.findIndex((c) => c.id === id))
    dragRef.current = { id, startX: e.clientX, startY: e.clientY, originX: pos.x, originY: pos.y }

    const onPointerMove = (ev: PointerEvent) => {
      const drag = dragRef.current
      if (!drag) return
      const dx = ev.clientX - drag.startX
      const dy = ev.clientY - drag.startY
      const next = {
        ...positionsRef.current,
        [drag.id]: {
          x: Math.max(8, drag.originX + dx),
          y: Math.max(8, drag.originY + dy),
        },
      }
      onPositionsChange(next)
    }

    const onPointerUp = () => {
      if (dragRef.current) {
        savePositions(positionsRef.current)
      }
      dragRef.current = null
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }

    e.currentTarget.setPointerCapture(e.pointerId)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  if (!cards.length) {
    return (
      <div className="le-env-topology le-env-topology--empty">
        <p>No environments to map. Adopted stacks appear after Fleet sync.</p>
      </div>
    )
  }

  return (
    <div className="le-env-topology" ref={canvasRef}>
      <p className="le-env-topology__hint">Drag environment cards to arrange the map. Click a card or service for details.</p>
      <div className="le-env-topology__stage" style={{ minHeight: canvasSize.h }}>
        <svg className="le-env-topology__edges" width={canvasSize.w} height={canvasSize.h} aria-hidden>
          {cards.map((card, index) => {
            const a = positions[card.id] ?? defaultCardPosition(index)
            const b = positions[cards[(index + 1) % cards.length]?.id] ?? defaultCardPosition((index + 1) % cards.length)
            if (cards.length < 2) return null
            return (
              <line
                key={`link-${card.id}`}
                x1={a.x + 140}
                y1={a.y + 90}
                x2={b.x + 140}
                y2={b.y + 20}
                className="le-env-topology__edge"
              />
            )
          })}
        </svg>
        {cards.map((card, index) => {
          const pos = positions[card.id] ?? defaultCardPosition(index)
          const selected = selectedEnvId === card.id
          return (
            <article
              key={card.id}
              className={`le-env-topology__card ${selected ? 'le-env-topology__card--selected' : ''}`}
              style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
              onClick={() => onSelectEnv(card.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectEnv(card.id)
                }
              }}
            >
              <header
                className="le-env-topology__card-head"
                onPointerDown={(e) => startDrag(card.id, e)}
              >
                <div>
                  <h3>{card.title}</h3>
                  <p className="le-env-topology__subtitle">{card.subtitle}</p>
                </div>
                <span className={`le-env-topology__badge ${stateClass(card.state)}`}>{card.state}</span>
              </header>
              <p className="le-env-topology__rollup">
                {card.running}/{card.total} services running
                {card.gatewaySlug ? ` · gateway ${card.gatewaySlug}` : ''}
              </p>
              <div className="le-env-topology__services">
                {card.services.map((svc) => (
                  <ServiceChip
                    key={svc.id}
                    node={svc}
                    selected={selectedServiceId === svc.id}
                    onClick={() => onSelectService(card.id, svc.id)}
                  />
                ))}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
