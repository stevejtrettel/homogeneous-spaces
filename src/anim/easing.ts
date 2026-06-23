/**
 * Easing functions (each maps [0,1] → [0,1]) and time-shaping wrappers that turn
 * the timeline's elapsed seconds into a normalized progress value.
 */

export type Easing = (t: number) => number;

export const linear: Easing = (t) => t;
export const smoothstep: Easing = (t) => t * t * (3 - 2 * t);
export const smootherstep: Easing = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const sineInOut: Easing = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
export const easeIn: Easing = (t) => t * t;
export const easeOut: Easing = (t) => 1 - (1 - t) * (1 - t);

/** Clamp to [0, 1]. */
export const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));

/** Triangle wave on a doubled phase p ∈ [0, 2]: rises 0→1 on [0,1], falls 1→0 on [1,2]. */
export const triangleWave = (p: number): number => (p < 1 ? p : 2 - p);

/** Repeat: map elapsed time to a 0→1 ramp every `period` seconds. */
export function loop(period: number, ease: Easing = linear): (time: number) => number {
  return (time) => ease(((time % period) + period) % period / period);
}

/** Back-and-forth: a 0→1→0 triangle wave with the given full `period`. */
export function pingpong(period: number, ease: Easing = sineInOut): (time: number) => number {
  return (time) => {
    const x = (((time % period) + period) % period) / period; // 0..1
    return ease(x < 0.5 ? x * 2 : 2 - x * 2);
  };
}

/** Numeric keyframes: interpolate values at the given times (clamped at the ends). */
export function keyframes(kfs: Array<{ t: number; v: number }>, ease: Easing = linear): (time: number) => number {
  const sorted = [...kfs].sort((a, b) => a.t - b.t);
  return (time) => {
    if (time <= sorted[0].t) return sorted[0].v;
    const last = sorted[sorted.length - 1];
    if (time >= last.t) return last.v;
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (time >= a.t && time <= b.t) {
        const u = ease((time - a.t) / (b.t - a.t));
        return a.v + (b.v - a.v) * u;
      }
    }
    return last.v;
  };
}
