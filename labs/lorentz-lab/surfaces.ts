// The Lorentzian lab's catalogue of INTRINSIC surfaces.
//
// Revolution here is about a TIMELIKE axis — the central observer's worldline — and the
// orbit circles are spacelike. For the swept surface to be spacelike (an ordinary
// Riemannian surface sitting inside a spacetime), the meridian must be spacelike too,
// which flips the Riemannian existence condition on its head:
//
//     Riemannian ambient (ε = +1):   r′² ≤ a²      the meridian may not be too steep
//     Lorentzian ambient (ε = −1):   r′² ≥ a²      the meridian may not be too SHALLOW
//
// In Minkowski, where r = b, that reads |b′| ≥ a: the surface must flare outward at least
// as fast as its own arclength. That is a strong condition, and it is why this catalogue
// looks nothing like the Riemannian lab's. A cylinder (b′ = 0) is hopeless; a round sphere
// (b′ = cos ≤ 1 = a) is hopeless. What works are the surfaces that flare: the hyperbolic
// plane, the pseudosphere, a steep enough cone, a collar far enough from its waist.
//
// Curvature changes the arithmetic, though, because r = W⁻¹(b) is not b once k ≠ 0 — and
// the round sphere is the surprise. In de Sitter it embeds exactly when R ≥ ρ = 1/√k, and
// the reason is that de Sitter's own spatial slices ARE round spheres, of radius ρ·cosh τ,
// which ranges over [ρ, ∞). So the sphere that "never fits" fits perfectly as a moment of
// de Sitter time — kept here because it is the best argument in the catalogue that the
// slider is doing something real.

import type { RotationalSurface } from '../../src/geometry/revolution';
import { arclengthSurface } from '../../src/geometry/revolution';

export interface Knob {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
}

export interface SurfaceSpec {
  id: string;
  label: string;
  blurb: string;
  /** Gaussian curvature, when constant (for the caption); null otherwise. */
  K: number | null;
  p1?: Knob;
  p2?: Knob;
  make(p1: number, p2: number): RotationalSurface;
  window(p1: number, p2: number): [number, number];
  logU: boolean;
  /** The surface IS a patch of the upper half-plane in (θ, u), so the domain panel means something. */
  uhpDomain: boolean;
}

const knob = (label: string, min: number, max: number, step: number, value: number): Knob =>
  ({ label, min, max, step, value });

export const SURFACES: SurfaceSpec[] = [
  {
    id: 'hyperbolic',
    label: 'Hyperbolic plane',
    blurb: 'a = 1, b = R·sinh(s/R). In Minkowski this IS the unit hyperboloid — H² itself.',
    K: null, // −1/R²
    p1: knob('Radius R', 0.35, 2.5, 0.01, 1),
    p2: knob('Reach', 0.5, 3.5, 0.05, 2),
    make: (p1, p2) => arclengthSurface((s) => p1 * Math.sinh(s / p1), 0, p2),
    window: (_p1, p2) => [0, p2],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'pseudosphere',
    label: 'Pseudosphere',
    blurb: 'K = −1, a = b = 1/u. Its meridian turns NULL at the rim u⋆ = √(1+k).',
    K: -1,
    p1: knob('Flare reach (log₁₀ u⁻¹)', 0.1, 1.2, 0.02, 0.5),
    make: () => ({ a: (u) => 1 / u, b: (u) => 1 / u, uMin: 0.02, uMax: 8 }),
    window: (p1) => [Math.pow(10, -p1), 8],
    logU: true,
    uhpDomain: true,
  },
  {
    id: 'cone',
    label: 'Spacelike cone',
    blurb: 'K = 0, a = 1, b = μ·s. Spacelike exactly when the slope μ > 1.',
    K: 0,
    p1: knob('Slope μ', 1.02, 4, 0.02, 1.6),
    p2: knob('Slant length', 0.3, 4, 0.05, 2),
    make: (p1, p2) => arclengthSurface((s) => p1 * s, 0, p2),
    window: (_p1, p2) => [0, p2],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'collar',
    label: 'Collar',
    blurb: 'K = −1 about a closed geodesic, a = 1, b = w·cosh u — but only away from the waist.',
    K: -1,
    p1: knob('Waist w', 0.1, 1.6, 0.01, 0.45),
    p2: knob('Half-extent', 0.5, 4, 0.05, 2.5),
    make: (p1, p2) => arclengthSurface((u) => p1 * Math.cosh(u), -p2, p2),
    window: (_p1, p2) => [-p2, p2],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'sphere',
    label: 'Round sphere',
    blurb: 'a = 1, b = R·sin(s/R). Hopeless in Minkowski — but a dS spatial slice when R ≥ 1/√k.',
    K: null,
    p1: knob('Radius R', 0.25, 2, 0.01, 0.8),
    make: (p1) => arclengthSurface((s) => p1 * Math.sin(s / p1), 0, Math.PI * p1),
    window: (p1) => [0, Math.PI * p1],
    logU: false,
    uhpDomain: false,
  },
];

export const surfaceById = (id: string): SurfaceSpec =>
  SURFACES.find((s) => s.id === id) ?? SURFACES[0];

/** The caption's curvature phrase for a surface at its current knobs. */
export function curvatureNote(spec: SurfaceSpec, p1: number): string {
  if (spec.K !== null) return `K = ${spec.K}`;
  if (spec.id === 'hyperbolic') return `K = ${(-1 / (p1 * p1)).toFixed(2)}`;
  if (spec.id === 'sphere') return `K = ${(1 / (p1 * p1)).toFixed(2)}`;
  return 'K varies';
}
