import { Vector4 } from 'three';

/**
 * Lorentzian linear algebra on R^4 with signature (-,+,+,+) — the ambient space
 * of a 3D hyperbolic geometry. A point is a Vector4 (t, x, y, z) with `t`
 * (the .x component) timelike. This is the 4D analogue of math/minkowski.ts.
 */

/** Minkowski inner product, signature (-,+,+,+): the ambient form of de Sitter dS₃. */
export function mink4(a: Vector4, b: Vector4): number {
  return -a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}

/** Bilinear form of signature (-,-,+,+): the ambient form of anti-de Sitter AdS₃. */
export function mink2_4(a: Vector4, b: Vector4): number {
  return -a.x * b.x - a.y * b.y + a.z * b.z + a.w * b.w;
}

// (The 4D Lorentz boost lives in quadric4.ts as `transvection4(mink4, …)`, the
// mixed-signature case of the shared quadric isometry.)
