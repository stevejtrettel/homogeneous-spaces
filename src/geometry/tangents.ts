import { Vector3, Vector4 } from 'three';

/**
 * Tangent-space helpers for the canonical representations.
 *
 * A quadric geometry stores points in the ambient space (R³ for 2D, R⁴ for 3D)
 * on a level set ⟨x,x⟩ = const of a bilinear form. The tangent space at `p` is
 * the form-orthogonal complement of `p`; `tangentSpanFromQuadric` returns the
 * ambient standard basis projected into it (a rank-`dim` spanning set of `dim+1`
 * vectors — Gram–Schmidt downstream drops the dependent one). This is the
 * `frameBasis` of every quadric geometry; chart geometries supply their
 * coordinate directions directly.
 */
export type Form = (a: any, b: any) => number;

function standardBasis(is4: boolean): (Vector3 | Vector4)[] {
  return is4
    ? [new Vector4(1, 0, 0, 0), new Vector4(0, 1, 0, 0), new Vector4(0, 0, 1, 0), new Vector4(0, 0, 0, 1)]
    : [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
}

/** The ambient standard basis projected onto the tangent space at `p` (normal = `p` under `form`). */
export function tangentSpanFromQuadric<P>(form: Form, p: P): P[] {
  const is4 = 'w' in (p as any);
  const fpp = form(p, p);
  return standardBasis(is4).map((b) => b.clone().addScaledVector(p as any, -form(b, p) / fpp)) as unknown as P[];
}
