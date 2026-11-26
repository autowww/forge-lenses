/** Format elapsed + ETA for workspace scan splash (seconds). */
export function formatWorkspaceSplashTiming(
  elapsedSec: number,
  scanTimeoutSec: number,
): string {
  const elapsed = `${elapsedSec}s elapsed`
  if (elapsedSec < 5) {
    return `${elapsed} · large workspaces may take a few minutes`
  }
  const remaining = Math.max(0, scanTimeoutSec - elapsedSec)
  if (remaining <= 0) {
    return `${elapsed} · still working — scan timeout is ${scanTimeoutSec}s`
  }
  if (remaining >= 60) {
    const min = Math.ceil(remaining / 60)
    return `${elapsed} · up to ~${min} min left`
  }
  return `${elapsed} · up to ~${remaining}s left`
}

/** Blend staged progress with time-based scan progress (0–100). */
export function splashProgressPercent(
  step: 'init' | 'connect' | 'scan' | 'receive' | 'parse',
  elapsedSec: number,
  scanTimeoutSec: number,
): number {
  const stageBase: Record<typeof step, number> = {
    init: 8,
    connect: 18,
    scan: 22,
    receive: 92,
    parse: 98,
  }
  if (step === 'scan' && scanTimeoutSec > 0) {
    const scanSpan = Math.max(1, scanTimeoutSec - 4)
    const t = Math.min(1, Math.max(0, (elapsedSec - 3) / scanSpan))
    return Math.round(22 + t * 68)
  }
  return stageBase[step]
}
