import { describe, expect, it } from 'vitest'
import { getStudioRouteIdentity } from './studioRouteIdentity'
import type { StudioRouteId } from './studioRouteRegistry'

describe('studioRouteIdentity', () => {
  it('maps sr.publish.environments to publish ribbon mode', () => {
    const identity = getStudioRouteIdentity('sr.publish.environments' as StudioRouteId)
    expect(identity.ribbonMode).toBe('publish')
    expect(identity.packRouteId).toBe('publish.environments')
    expect(identity.pattern).toBe('S')
  })
})
