// The lab's catalogue of INTRINSIC surfaces.
//
// A `RotationalSurface` (src/geometry/revolution.ts) is a metric a(u)²du² + b(u)²dθ²
// and nothing else — no ambient space, no picture. That is the whole point of the lab:
// pick one here, pick an ambient over there, and watch the SAME surface be realised
// differently (or refuse to be realised at all).
//
// Each entry exposes at most two knobs, `p1` and `p2`, so the lab's state stays flat
// and URL-encodable. Their meaning is per-surface; the panel relabels them.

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
  /** One line under the panel — what this surface IS. */
  blurb: string;
  /** Gaussian curvature, when it is constant (for the caption); null otherwise. */
  K: number | null;
  p1?: Knob;
  p2?: Knob;
  make(p1: number, p2: number): RotationalSurface;
  /** The u-interval offered to the embedder; it returns the part that actually fits. */
  window(p1: number, p2: number): [number, number];
  /**
   * Sample u logarithmically. True for surfaces whose interesting range spans orders
   * of magnitude (the pseudosphere's cusp runs to u ~ 10²), where a uniform grid puts
   * every sample in the far tail and none on the rim.
   */
  logU: boolean;
  /**
   * The intrinsic surface IS a piece of the upper half-plane in the (θ, u) coordinates
   * the lab uses, so the abstract-domain panel is meaningful. Only the pseudosphere
   * (a(u) = b(u) = 1/u, literally the UHP metric) qualifies.
   */
  uhpDomain: boolean;
}

const knob = (label: string, min: number, max: number, step: number, value: number): Knob =>
  ({ label, min, max, step, value });

export const SURFACES: SurfaceSpec[] = [
  {
    id: 'pseudosphere',
    label: 'Pseudosphere',
    blurb: 'K = −1, a(u) = b(u) = 1/u — a patch of H² as a cusp.',
    K: -1,
    p1: knob('Cusp reach (log₁₀ u)', 0.7, 2.8, 0.05, 2.6),
    make: () => ({ a: (u) => 1 / u, b: (u) => 1 / u, uMin: 0.05, uMax: 400 }),
    window: (p1) => [0.05, Math.pow(10, p1)],
    logU: true,
    uhpDomain: true,
  },
  {
    id: 'collar',
    label: 'Collar',
    blurb: 'K = −1 about a CLOSED core geodesic: a(u) = 1, b(u) = w·cosh u.',
    K: -1,
    p1: knob('Waist w', 0.1, 1.6, 0.01, 0.5),
    p2: knob('Half-extent', 0.5, 4, 0.05, 2.5),
    make: (p1, p2) => arclengthSurface((u) => p1 * Math.cosh(u), -p2, p2),
    window: (_p1, p2) => [-p2, p2],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'sphere',
    label: 'Round sphere',
    blurb: 'K = 1/R², a(u) = 1, b(u) = R·sin(u/R) — pole to pole.',
    K: null, // depends on R; captioned separately
    p1: knob('Radius R', 0.25, 2, 0.01, 0.8),
    make: (p1) => arclengthSurface((s) => p1 * Math.sin(s / p1), 0, Math.PI * p1),
    window: (p1) => [0, Math.PI * p1],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'cone',
    label: 'Flat cone',
    blurb: 'K = 0 with a cone point: a(u) = 1, b(u) = sin(α)·u.',
    K: 0,
    p1: knob('Half-angle α', 0.05, 1.5, 0.01, Math.PI / 6),
    p2: knob('Slant length', 0.3, 4, 0.05, 1.5),
    make: (p1, p2) => arclengthSurface((s) => Math.sin(p1) * s, 0, p2),
    window: (_p1, p2) => [0, p2],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'cylinder',
    label: 'Flat cylinder',
    blurb: 'K = 0, a(u) = 1, b(u) = const — the flat torus’ tube.',
    K: 0,
    p1: knob('Radius', 0.1, 1.5, 0.01, 0.6),
    p2: knob('Height', 0.3, 4, 0.05, 2),
    make: (p1, p2) => arclengthSurface(() => p1, 0, p2),
    window: (_p1, p2) => [0, p2],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'catenoid',
    label: 'Catenoid',
    blurb: 'The minimal surface: a(u) = cosh(u/c), b(u) = c·cosh(u/c).',
    K: null,
    p1: knob('Waist c', 0.15, 1.2, 0.01, 0.5),
    p2: knob('Half-height', 0.3, 2.5, 0.05, 1),
    make: (p1, p2) => ({
      a: (u) => Math.cosh(u / p1),
      b: (u) => p1 * Math.cosh(u / p1),
      uMin: -p2,
      uMax: p2,
    }),
    window: (_p1, p2) => [-p2, p2],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'vase',
    label: 'Rippled vase',
    blurb: 'An arbitrary shape — no special curvature, just a profile.',
    K: null,
    p1: knob('Bulge', 0, 0.45, 0.005, 0.22),
    p2: knob('Ripples', 0, 6, 1, 2),
    make: (p1, p2) => {
      const HP = 2.6; // h(u) = −1.3 + 2.6u
      const r = (u: number): number => 0.55 + p1 * Math.sin(3 * Math.PI * u) + 0.1 * Math.sin(3 * Math.PI * p2 * u);
      const rp = (u: number): number =>
        3 * Math.PI * p1 * Math.cos(3 * Math.PI * u) + 0.3 * Math.PI * p2 * Math.cos(3 * Math.PI * p2 * u);
      return { a: (u) => Math.hypot(rp(u), HP), b: r, uMin: 0, uMax: 1 };
    },
    window: () => [0, 1],
    logU: false,
    uhpDomain: false,
  },
  {
    id: 'optical',
    label: 'Schwarzschild funnel',
    blurb: 'The optical (Fermat) metric of a black hole: light’s own geometry.',
    K: null,
    p1: knob('Mass M', 0.03, 0.35, 0.005, 0.1),
    p2: knob('Outer reach (×M)', 4, 30, 0.5, 12),
    make: (p1) => ({
      a: (r) => 1 / (1 - (2 * p1) / r),
      b: (r) => r / Math.sqrt(1 - (2 * p1) / r),
      uMin: 2.05 * p1,
      uMax: 12 * p1,
    }),
    // Scan from just above the horizon r = 2M; every ambient finds its own singular lip
    // (E³ at 9M/4, hyperbolic a little lower, spherical a little higher plus a top rim).
    window: (p1, p2) => [2.02 * p1, p2 * p1],
    logU: false,
    uhpDomain: false,
  },
];

export const surfaceById = (id: string): SurfaceSpec =>
  SURFACES.find((s) => s.id === id) ?? SURFACES[0];

/** The caption's curvature phrase for a surface at its current knobs. */
export function curvatureNote(spec: SurfaceSpec, p1: number): string {
  if (spec.K !== null) return `K = ${spec.K}`;
  if (spec.id === 'sphere') return `K = ${(1 / (p1 * p1)).toFixed(2)}`;
  return 'K varies';
}
