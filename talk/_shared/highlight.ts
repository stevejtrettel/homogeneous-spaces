// A stateless time → reveal-progress helper, derived from the timeline clock —
// for "grow out from the source" animations.

/**
 * A 0→1 reveal that grows over `grow` seconds, holds full for `hold` seconds,
 * then snaps back and repeats.
 */
export function growPhase(time: number, grow: number, hold = 0): number {
  const period = grow + hold;
  const t = ((time % period) + period) % period;
  return t >= grow ? 1 : t / grow;
}
