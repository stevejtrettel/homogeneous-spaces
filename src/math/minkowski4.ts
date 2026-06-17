import { Vector4, Matrix4 } from 'three';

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

/**
 * Lorentz boost by rapidity `phi` in the timelike–spacelike plane spanned by
 * unit vectors `e0` (timelike, ⟨e0,e0⟩ = -1) and `e1` (spacelike, ⟨e1,e1⟩ = 1,
 * ⟨e0,e1⟩ = 0). Fixes the orthogonal complement. Returned as a Matrix4.
 */
export function boost4(e0: Vector4, e1: Vector4, phi: number): Matrix4 {
  const ch = Math.cosh(phi);
  const sh = Math.sinh(phi);

  const map = (w: Vector4): Vector4 => {
    const a = -mink4(e0, w);
    const b = mink4(e1, w);
    const rest = w.clone().addScaledVector(e0, -a).addScaledVector(e1, -b);
    return rest.addScaledVector(e0, a * ch + b * sh).addScaledVector(e1, a * sh + b * ch);
  };

  const c0 = map(new Vector4(1, 0, 0, 0));
  const c1 = map(new Vector4(0, 1, 0, 0));
  const c2 = map(new Vector4(0, 0, 1, 0));
  const c3 = map(new Vector4(0, 0, 0, 1));
  return new Matrix4().set(
    c0.x, c1.x, c2.x, c3.x,
    c0.y, c1.y, c2.y, c3.y,
    c0.z, c1.z, c2.z, c3.z,
    c0.w, c1.w, c2.w, c3.w,
  );
}
