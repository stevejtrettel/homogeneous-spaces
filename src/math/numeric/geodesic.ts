import { integrate, type ODE } from './ode';

/**
 * Numerically integrated geodesics from a metric tensor — the engine that lets a
 * geometry with NO closed-form exp/log (e.g. the BCV spaces) still answer
 * `exp`/`log`/`distance` uniformly. Everything is derived from `metric(x)`, the
 * n×n metric matrix in chart coordinates `x ∈ Rⁿ`:
 *
 *   - Christoffel symbols Γⁱⱼₖ by finite-differencing the metric,
 *   - the geodesic equation ẍⁱ = −Γⁱⱼₖ ẋʲ ẋᵏ integrated by RK4 (`expNumeric`),
 *   - `logNumeric` by Newton shooting on v ↦ exp(p, v) − q,
 *   - `distanceNumeric` = √(g(p)(v,v)) for v = log(p, q).
 *
 * The metric may be indefinite (Lorentzian) — nothing here assumes positivity.
 */
export type MetricFn = (x: number[]) => number[][];

/** ⟨u, v⟩ under the metric matrix `g`. */
export function quadForm(g: number[][], u: number[], v: number[]): number {
  let s = 0;
  for (let i = 0; i < u.length; i++) for (let j = 0; j < v.length; j++) s += g[i][j] * u[i] * v[j];
  return s;
}

/** Inverse of a small n×n matrix by Gauss–Jordan elimination with partial pivoting. */
export function invertMatrix(m: number[][]): number[][] {
  const n = m.length;
  const a = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[piv][col])) piv = r;
    if (Math.abs(a[piv][col]) < 1e-14) throw new Error('invertMatrix: singular metric');
    [a[col], a[piv]] = [a[piv], a[col]];
    const d = a[col][col];
    for (let j = 0; j < 2 * n; j++) a[col][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r][col];
      for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[col][j];
    }
  }
  return a.map((row) => row.slice(n));
}

/**
 * Christoffel symbols Γⁱⱼₖ at `x` (finite-difference partials of the metric):
 *   Γⁱⱼₖ = ½ gⁱˡ (∂ⱼ gₗₖ + ∂ₖ gₗⱼ − ∂ₗ gⱼₖ).
 * Returned as `G[i][j][k]`.
 */
export function christoffel(metric: MetricFn, x: number[], h = 1e-5): number[][][] {
  const n = x.length;
  const g = metric(x);
  const gi = invertMatrix(g);
  // dg[l] = ∂ₗ g (an n×n matrix), via central differences.
  const dg: number[][][] = [];
  for (let l = 0; l < n; l++) {
    const xp = x.slice(); xp[l] += h;
    const xm = x.slice(); xm[l] -= h;
    const gp = metric(xp);
    const gm = metric(xm);
    dg.push(gp.map((row, i) => row.map((_, j) => (gp[i][j] - gm[i][j]) / (2 * h))));
  }
  const G: number[][][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => new Array(n).fill(0)),
  );
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      for (let k = 0; k < n; k++) {
        let s = 0;
        for (let l = 0; l < n; l++) s += gi[i][l] * (dg[j][l][k] + dg[k][l][j] - dg[l][j][k]);
        G[i][j][k] = 0.5 * s;
      }
  return G;
}

/** The geodesic ODE field on state y = [x (n), ẋ (n)]. */
export function geodesicField(metric: MetricFn, n: number): ODE {
  return (y: number[]) => {
    const x = y.slice(0, n);
    const v = y.slice(n);
    const G = christoffel(metric, x);
    const a = new Array(n).fill(0);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < n; k++) a[i] -= G[i][j][k] * v[j] * v[k];
    return [...v, ...a];
  };
}

/** Exponential map: the geodesic from `x0` with initial velocity `v0`, at parameter `t`. */
export function expNumeric(metric: MetricFn, x0: number[], v0: number[], t = 1, steps = 64): number[] {
  const n = x0.length;
  const y = integrate(geodesicField(metric, n), [...x0, ...v0], t, steps);
  return y.slice(0, n);
}

const sub = (a: number[], b: number[]): number[] => a.map((ai, i) => ai - b[i]);
const norm2 = (a: number[]): number => a.reduce((s, ai) => s + ai * ai, 0);

/**
 * Inverse exponential by Newton shooting: find the initial velocity `v` with
 * exp(p, v, 1) = q. The Jacobian ∂exp/∂v is finite-differenced each iteration.
 */
export function logNumeric(metric: MetricFn, p: number[], q: number[], steps = 64, iters = 50): number[] {
  const n = p.length;
  let v = sub(q, p); // chart-difference initial guess
  const eps = 1e-6;
  for (let it = 0; it < iters; it++) {
    const F = sub(expNumeric(metric, p, v, 1, steps), q);
    if (norm2(F) < 1e-20) break;
    // Jacobian columns: ∂F/∂v_j
    const J: number[][] = [];
    for (let j = 0; j < n; j++) {
      const vp = v.slice(); vp[j] += eps;
      const Fp = sub(expNumeric(metric, p, vp, 1, steps), q);
      J.push(Fp.map((fp, i) => (fp - F[i]) / eps)); // J[j] = column j
    }
    // Solve J·dv = −F. J is stored column-major in `J`; transpose to rows.
    const Jrows: number[][] = Array.from({ length: n }, (_, i) => J.map((col) => col[i]));
    const dv = solveLinear(Jrows, F.map((f) => -f));
    // Damped update for robustness.
    let lambda = 1;
    let best = v;
    let bestErr = norm2(F);
    for (let b = 0; b < 6; b++) {
      const cand = v.map((vi, i) => vi + lambda * dv[i]);
      const err = norm2(sub(expNumeric(metric, p, cand, 1, steps), q));
      if (err < bestErr) { best = cand; bestErr = err; break; }
      lambda *= 0.5;
    }
    v = best;
  }
  return v;
}

/** Solve A·x = b for small A by Gauss–Jordan (reuses invertMatrix for clarity). */
function solveLinear(A: number[][], b: number[]): number[] {
  const Ai = invertMatrix(A);
  return Ai.map((row) => row.reduce((s, aij, j) => s + aij * b[j], 0));
}

/** Geodesic distance magnitude √|g(p)(v,v)| for v = log(p, q). */
export function distanceNumeric(metric: MetricFn, p: number[], q: number[], steps = 64): number {
  const v = logNumeric(metric, p, q, steps);
  return Math.sqrt(Math.abs(quadForm(metric(p), v, v)));
}
