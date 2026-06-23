// Tiny scalar easing helpers shared across the talk demos (each was copy-pasted
// into many `main.ts` files). Pure functions, no three.js.

/** Clamp to [0, 1]. */
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** Smoothstep: 3x² − 2x³. C¹, flat at 0 and 1. (Caller clamps if needed.) */
export const smoothstep = (x: number): number => x * x * (3 - 2 * x);

/** Smootherstep (Perlin): 6x⁵ − 15x⁴ + 10x³. C², flatter at the ends. */
export const smootherstep = (x: number): number => x * x * x * (x * (x * 6 - 15) + 10);

/** Triangle wave on a doubled phase p ∈ [0, 2]: rises 0→1 on [0,1], falls 1→0 on [1,2]. */
export const triangleWave = (p: number): number => (p < 1 ? p : 2 - p);
