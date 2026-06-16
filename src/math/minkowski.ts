import { Vector3, Matrix3 } from 'three';

/**
 * Lorentzian (Minkowski) linear algebra on R^3 with signature (-,+,+).
 *
 * A 2D constant-curvature point is stored as a Vector3 whose components are
 * (t, x, y): `t` is the timelike coordinate, `x`/`y` are spacelike. This is the
 * shared "vector on a quadric" representation from the flexibility contract —
 * the same one a future unified ConstantCurvature(k) will use, differing only
 * by the sign of this form.
 */

/** Minkowski inner product ⟨a, b⟩ = -a_t·b_t + a_x·b_x + a_y·b_y. Signature (-,+,+). */
export function mink(a: Vector3, b: Vector3): number {
  return -a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Bilinear form of signature (-,-,+): the ambient form of anti-de Sitter AdS₂. */
export function mink2(a: Vector3, b: Vector3): number {
  return -a.x * b.x - a.y * b.y + a.z * b.z;
}

/** ⟨a, a⟩. Negative for timelike, positive for spacelike. */
export function minkNormSq(a: Vector3): number {
  return mink(a, a);
}

/**
 * Lorentz boost (hyperbolic rotation) by rapidity `phi` in the timelike–
 * spacelike plane spanned by unit vectors `e0` (timelike, ⟨e0,e0⟩ = -1) and
 * `e1` (spacelike, ⟨e1,e1⟩ = 1, ⟨e0,e1⟩ = 0). Fixes the orthogonal complement.
 *
 *   e0 ↦ cosh(phi)·e0 + sinh(phi)·e1
 *   e1 ↦ sinh(phi)·e0 + cosh(phi)·e1
 *
 * Returned as a Matrix3 acting on column vectors (use Vector3.applyMatrix3).
 */
export function boost(e0: Vector3, e1: Vector3, phi: number): Matrix3 {
  const ch = Math.cosh(phi);
  const sh = Math.sinh(phi);

  const map = (w: Vector3): Vector3 => {
    const a = -mink(e0, w); // coefficient along e0
    const b = mink(e1, w);  // coefficient along e1
    // rest = w - a·e0 - b·e1  (the fixed orthogonal complement)
    const rest = w.clone().addScaledVector(e0, -a).addScaledVector(e1, -b);
    const a2 = a * ch + b * sh;
    const b2 = a * sh + b * ch;
    return rest.addScaledVector(e0, a2).addScaledVector(e1, b2);
  };

  // Columns are the images of the standard basis vectors.
  const c0 = map(new Vector3(1, 0, 0));
  const c1 = map(new Vector3(0, 1, 0));
  const c2 = map(new Vector3(0, 0, 1));

  return new Matrix3().set(
    c0.x, c1.x, c2.x,
    c0.y, c1.y, c2.y,
    c0.z, c1.z, c2.z,
  );
}
