// Shared engine for the "surface of revolution, flowing in curvature" demos. Extracts
// the substantial, error-prone pieces that were copy-pasted across the flow family:
//   • buildRevolutionMesh — revolve a profile into a (position, param) BufferGeometry
//   • fitStage           — normalise a stage so its surface fills a target size (eased)
//   • pseudosphereEmbeds — the a²−r'² spacelike/range predicate (both signatures)
//   • dsMeridian         — the de Sitter meridian, RK4-integrated across the horizon
// Per-demo staging (projection, colours, axis/rim styling) stays in each demo.

import * as THREE from 'three';
import { Vector3, Box3 } from 'three';
import { isLorentzian } from '../../src/geometry/lorentzian';

const TWO_PI = 2 * Math.PI;

/**
 * Revolve a profile into a swept-surface BufferGeometry. `rows` profile samples (i ∈
 * [0, rows)) × `NV` meridian steps; `ring(i, θ)` gives the world point and `param(i, θ)`
 * the (u, θ)-style attribute used by the grid shader. Sets position + param + index and
 * recomputes normals on `geom` in place.
 */
export function buildRevolutionMesh(
  geom: THREE.BufferGeometry,
  rows: number,
  NV: number,
  ring: (i: number, theta: number) => Vector3,
  param: (i: number, theta: number) => [number, number],
): void {
  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j <= NV; j++) {
      const th = (TWO_PI * j) / NV;
      const y = ring(i, th); pos.push(y.x, y.y, y.z);
      const p = param(i, th); par.push(p[0], p[1]);
    }
  }
  const stride = NV + 1;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < NV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  geom.setIndex(idx); geom.computeVertexNormals();
}

export interface FitState { sc: number; c: Vector3; init: boolean }
export const newFitState = (): FitState => ({ sc: 1, c: new Vector3(), init: false });

/**
 * Scale + centre `stage` so the bounding box of `target` fills `fit`. Measure the surface
 * mesh ALONE (not axis circles / horizon cylinders that bloat for k>0). Pass a `state` to
 * low-pass the scale/centre toward their targets (kills the chaotic flashing when the
 * embeddable domain snaps to its scan grid); omit it to snap. `yWeight` down-weights the
 * vertical extent in the fit (e.g. 0.8 to let tall cusps overflow a little).
 */
export function fitStage(stage: THREE.Object3D, target: THREE.Object3D, fit: number, state?: FitState, ease = 0.16, yWeight = 1): void {
  stage.scale.setScalar(1);
  stage.position.set(0, 0, 0);
  const box = new Box3().setFromObject(target);
  if (box.isEmpty()) return;
  const sz = box.getSize(new Vector3());
  const scT = fit / Math.max(0.4, Math.max(sz.x, sz.y * yWeight, sz.z));
  const cT = box.getCenter(new Vector3());
  if (!state) { stage.scale.setScalar(scT); stage.position.copy(cT).multiplyScalar(-scT); return; }
  if (!state.init) { state.sc = scT; state.c.copy(cT); state.init = true; }
  else { state.sc += (scT - state.sc) * ease; state.c.lerp(cT, ease); }
  stage.scale.setScalar(state.sc);
  stage.position.copy(state.c).multiplyScalar(-state.sc);
}

/** A revolution geometry: its circumradius⁻¹ and (optionally) its declared axis sign. */
interface CircumGeometry { radiusForCircum(b: number): number; axisSign?(): number }

/**
 * Does the pseudosphere (a = b = 1/u) embed as a SPACELIKE surface of revolution at
 * this u? The meridian must be real (finite r) and, by signature, spacelike:
 * ε(a²−r'²) ≥ 0, where ε is the geometry's axis sign — +1 for a spacelike axis
 * (Riemannian, condition r'² ≤ a²), −1 for a timelike axis (Lorentzian, r'² ≥ a²);
 * the two cases meet at the null meridian u⋆ = √(1+k). ε is read from the geometry
 * itself (its `axisSign()`, else −1 for Lorentzian, +1 otherwise) — matching
 * `axisSignOf` in src/geometry/revolution.ts — so it can never disagree with the
 * geometry it is asked about.
 */
export function pseudosphereEmbeds(G: CircumGeometry, u: number): boolean {
  const r = G.radiusForCircum(1 / u);
  if (!Number.isFinite(r)) return false;
  const e = 1e-6 * Math.max(1, u);
  const rp = (G.radiusForCircum(1 / (u + e)) - G.radiusForCircum(1 / (u - e))) / (2 * e);
  const a = 1 / u;
  const eps = G.axisSign?.() ?? (isLorentzian(G) ? -1 : 1);
  return eps * (a * a - rp * rp) >= -1e-9;
}

/**
 * The de Sitter meridian of the pseudosphere, integrated REGULARLY across the
 * cosmological horizon (null coords p = x₁+x₀, q = x₁−x₀; gauge x₀ = 0 at the rim σ⋆),
 * re-projected onto −x₀²+x₁² = ρ²−f². Returns the chart profile {s = orbit radius,
 * t = timelike coord x₀} from rim → flare, for an embedding radius ρ = 1/√k.
 */
export function dsMeridian(rho: number, n = 260, sMax = 3.2): { s: number; t: number }[] {
  const f = (s: number): number => Math.exp(-s);
  const D = (s: number): number => rho * rho - f(s) ** 2, E = (s: number): number => 1 - f(s) ** 2, Dp = (s: number): number => 2 * f(s) ** 2;
  const der = (s: number, _p: number, q: number): [number, number] => { const dd = Math.max(0, Dp(s) ** 2 - 4 * D(s) * E(s)); const pp = (Dp(s) + Math.sqrt(dd)) / (2 * q); return [pp, E(s) / pp]; };
  const sigStar = 0.5 * Math.log(1 + 1 / (rho * rho));
  const sigMin = -Math.log(sMax);
  const x1s = Math.sqrt(Math.max(1e-9, D(sigStar)));
  let p = x1s, q = x1s, sig = sigStar;
  const out: { s: number; t: number }[] = [];
  const step = (sigMin - sigStar) / n;
  for (let i = 0; i <= n; i++) {
    let x0 = (p - q) / 2, x1 = (p + q) / 2;
    const m = -x0 * x0 + x1 * x1, tgt = D(sig);
    if (m > 1e-9) { const sc = Math.sqrt(tgt / m); x0 *= sc; x1 *= sc; }
    out.push({ s: f(sig), t: -x0 }); // −x0 ⇒ flare to the future (up), continuous with k≤0
    const [a1, b1] = der(sig, p, q);
    const [a2, b2] = der(sig + step / 2, p + (step / 2) * a1, q + (step / 2) * b1);
    const [a3, b3] = der(sig + step / 2, p + (step / 2) * a2, q + (step / 2) * b2);
    const [a4, b4] = der(sig + step, p + step * a3, q + step * b3);
    p += (step / 6) * (a1 + 2 * a2 + 2 * a3 + a4); q += (step / 6) * (b1 + 2 * b2 + 2 * b3 + b4); sig += step;
  }
  return out;
}
