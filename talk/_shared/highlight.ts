// Reusable time → animation-state helpers, all stateless (derive everything from
// the timeline clock): which family member is highlighted, and how far a
// "growing" reveal has progressed. Highlight helpers work on anything with a
// reactive `color` (CurveTube, SurfaceMesh, PointMesh).

import type { ColorRepresentation } from 'three';

/** Anything whose colour can be set reactively (the mesh recolours itself). */
export interface Recolorable {
  color: ColorRepresentation;
}

/**
 * Which index is highlighted at `time` (seconds), dwelling `dwell` seconds on
 * each of `count` items before advancing, looping. Returns -1 if `count` is 0.
 */
export function cycleIndex(time: number, count: number, dwell: number): number {
  if (count <= 0) return -1;
  return Math.floor(time / dwell) % count;
}

/**
 * Like cycleIndex but bounces back at the ends (0,1,…,count-1,…,1,0,…) so the
 * highlight sweeps along the family and back — "moving along" rather than jumping.
 */
export function pingPongIndex(time: number, count: number, dwell: number): number {
  if (count <= 1) return count - 1;
  const period = (count - 1) * 2;
  const phase = Math.floor(time / dwell) % period;
  return phase < count ? phase : period - phase;
}

/** Colour item `k` with `highlight`, the rest with `base`. `k = -1` ⇒ none. */
export function applyHighlight(
  items: Recolorable[],
  base: ColorRepresentation,
  k: number,
  highlight: ColorRepresentation,
): void {
  items.forEach((m, i) => { m.color = i === k ? highlight : base; });
}

/** Colour the items at `indices` with `highlight`, the rest with `base`. */
export function applyHighlightSet(
  items: Recolorable[],
  base: ColorRepresentation,
  indices: number[],
  highlight: ColorRepresentation,
): void {
  const set = new Set(indices);
  items.forEach((m, i) => { m.color = set.has(i) ? highlight : base; });
}

/**
 * A 0→1 reveal that grows over `grow` seconds, holds full for `hold` seconds,
 * then snaps back and repeats — for "grow out from the source" animations.
 */
export function growPhase(time: number, grow: number, hold = 0): number {
  const period = grow + hold;
  const t = ((time % period) + period) % period;
  return t >= grow ? 1 : t / grow;
}
