import type { Geometry } from './types';
import type { LorentzFrame } from './lorentzian';

/**
 * Generic frame construction off the metric — no quadric, no ambient form, no
 * `kind` branching. Everything here is Gram–Schmidt of `geom.frameBasis(p)` under
 * `geom.metric(p,·,·)`, so it works identically for a quadric geometry, a chart
 * geometry (BCV), or a product — the moment a geometry supplies `metric` and
 * `frameBasis` it gets orthonormal frames, light cones, and planes for free.
 */

/** An orthonormal frame: unit vectors with their metric signs (+1 spacelike, −1 timelike). */
export interface OrthoFrame<P> {
  vectors: P[];
  signs: number[];
}

/**
 * Gram–Schmidt the candidate vectors under the (possibly indefinite) inner
 * product `m`, normalizing each to |⟨e,e⟩| = 1 and recording its sign. Skips
 * vectors that come out null (degenerate within the span) and stops at `max`.
 */
function gramSchmidt<P>(m: (a: P, b: P) => number, cands: P[], max: number): OrthoFrame<P> {
  const vectors: P[] = [];
  const signs: number[] = [];
  for (const cand of cands) {
    let v = (cand as any).clone() as P;
    for (let i = 0; i < vectors.length; i++) {
      // Remove the component along the orthonormal e_i: coeff = ⟨v,e_i⟩/⟨e_i,e_i⟩ = ⟨v,e_i⟩·sign.
      (v as any).addScaledVector(vectors[i], -m(v, vectors[i]) * signs[i]);
    }
    const n2 = m(v, v);
    if (Math.abs(n2) > 1e-9) {
      (v as any).multiplyScalar(1 / Math.sqrt(Math.abs(n2)));
      vectors.push(v);
      signs.push(Math.sign(n2));
      if (vectors.length === max) break;
    }
  }
  return { vectors, signs };
}

/** The metric at `p` as a binary inner product. */
function metricAt<P>(geom: Geometry<P, any>, p: P): (a: P, b: P) => number {
  return (a, b) => geom.metric(p, a, b);
}

/** An orthonormal tangent frame at `p` (dim vectors), classified by metric sign. */
export function orthonormalFrame<P>(geom: Geometry<P, any>, p: P): OrthoFrame<P> {
  return gramSchmidt(metricAt(geom, p), geom.frameBasis(p), geom.dim);
}

/** The orthonormal tangent vectors at `p` (all of them, sign-agnostic). */
export function tangentFrame<P>(geom: Geometry<P, any>, p: P): P[] {
  return orthonormalFrame(geom, p).vectors;
}

/**
 * The Lorentzian light-cone frame at `p`: the one timelike unit vector plus the
 * (dim−1) spacelike ones. This is the generic default behind every Lorentzian
 * geometry's `nullFrame` — the render backend pushes these through the chart to
 * draw the cone.
 */
export function nullFrameFromMetric<P>(geom: Geometry<P, any>, p: P): LorentzFrame<P> {
  const { vectors, signs } = orthonormalFrame(geom, p);
  const ti = signs.indexOf(-1);
  if (ti < 0) throw new Error(`nullFrame: no timelike direction at the given point of "${geom.kind}" (metric is definite?)`);
  return {
    timelike: vectors[ti],
    spacelike: vectors.filter((_, i) => signs[i] > 0),
  };
}

/**
 * An orthonormal basis of the tangent 2-plane perpendicular to `normal` at `p`.
 * `normal` may be any ambient direction; its tangential part is projected out and
 * the complement within T_pM is returned. Used by `plane()` to sweep a surface.
 */
export function planeFrame<P>(geom: Geometry<P, any>, p: P, normal: P): [P, P] {
  const m = metricAt(geom, p);
  const { vectors, signs } = orthonormalFrame(geom, p);

  // The tangential part of `normal`, expressed in the orthonormal frame.
  let nt = (vectors[0] as any).clone().multiplyScalar(0) as P;
  for (let i = 0; i < vectors.length; i++) {
    (nt as any).addScaledVector(vectors[i], m(normal, vectors[i]) * signs[i]);
  }
  const ntn = m(nt, nt);
  const sNt = Math.sign(ntn);
  if (Math.abs(ntn) > 1e-12) (nt as any).multiplyScalar(1 / Math.sqrt(Math.abs(ntn)));

  // Project the frame off `nt`, then orthonormalize the remainder to a 2-plane.
  const cands = vectors.map((e) => (e as any).clone().addScaledVector(nt, -m(e, nt) * sNt) as P);
  const { vectors: plane2 } = gramSchmidt(m, cands, 2);
  return [plane2[0], plane2[1]];
}
