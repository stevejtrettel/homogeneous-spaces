import { expect } from 'vitest';
import type { Vector3, Vector4 } from 'three';

type V = Vector3 | Vector4;

/** Components of a Vector3 or Vector4 as a plain array. */
export function arr(v: V): number[] {
  const out = [v.x, v.y, v.z];
  if ('w' in v) out.push((v as Vector4).w);
  return out;
}

export function near(a: number, b: number, eps = 1e-9): void {
  expect(Math.abs(a - b), `${a} ≈ ${b}`).toBeLessThan(eps);
}

export function vnear(a: V, b: V, eps = 1e-9): void {
  const xa = arr(a);
  const xb = arr(b);
  expect(xa.length).toBe(xb.length);
  for (let i = 0; i < xa.length; i++) near(xa[i], xb[i], eps);
}
