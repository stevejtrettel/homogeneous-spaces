/**
 * A tiny fixed-step RK4 integrator over Rⁿ (vectors as plain number[]). The
 * engine for numerically integrated geodesics in geometries that have no
 * closed-form exp (the BCV spaces). Autonomous systems only — `f(y)` not
 * `f(t, y)` — which is all the geodesic equation needs.
 */
export type ODE = (y: number[]) => number[];

const add = (a: number[], b: number[], s = 1): number[] => a.map((ai, i) => ai + s * b[i]);

/** One classical RK4 step of size `h`. */
export function rk4Step(f: ODE, y: number[], h: number): number[] {
  const k1 = f(y);
  const k2 = f(add(y, k1, h / 2));
  const k3 = f(add(y, k2, h / 2));
  const k4 = f(add(y, k3, h));
  return y.map((yi, i) => yi + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

/** Integrate `y' = f(y)` from `y0` over parameter length `T` in `steps` RK4 steps. */
export function integrate(f: ODE, y0: number[], T: number, steps = 64): number[] {
  const h = T / steps;
  let y = y0.slice();
  for (let s = 0; s < steps; s++) y = rk4Step(f, y, h);
  return y;
}
