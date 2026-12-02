// The lab's AMBIENT SPACES, and the single act of embedding one intrinsic surface
// into one of them.
//
// Two one-parameter families, both continuous in the curvature k (nothing here branches
// on "hyperbolic vs spherical" — that is what `SpaceForm*(k)` buys):
//
//   spaceform  SpaceForm3(k)      H³ ← E³ → S³      axis a geodesic
//   product    SpaceForm2(k) × ℝ  H²×ℝ ← E³ → S²×ℝ  axis the vertical fibre
//
// Both are RIEMANNIAN. The Lorentzian cousins — LorentzSpaceForm3(k) (AdS₃ ← Mink³ → dS₃)
// and the ultrastatic SpaceForm2(k) × ℝ_t — get their own lab, because they need their
// own vocabulary: a timelike axis, a spacelike-meridian condition r′² ≥ a² pointing the
// other way, light cones, cosmological horizons, and the distinction between a coordinate
// edge and a real one. Bolting that onto this panel made both halves worse.
//
// Each family returns an `Embedding`: the rows of the swept mesh in RENDER space, the same
// meridian in the family's own 2D meridian plane (for the slice panel), the axis, the hard
// rims, and whatever chrome the space needs (the ideal boundary). Framing — the on-screen
// size — is deliberately NOT done here; `main.ts` fits the finished mesh, so both families
// are framed by one rule rather than two hand-tuned constants.

import { Vector3, Vector4 } from 'three';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { SpaceForm2xR } from '../../src/geometry/ProductR';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { StackedModel } from '../../src/models/product/StackedModel';
import { RevolutionBall3, revolutionBallFrameScale } from '../../src/models/RevolutionBall3';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import type { RotationalSurface } from '../../src/geometry/revolution';
import type { SurfaceSpec } from './surfaces';

export type FamilyId = 'spaceform' | 'product';

export interface FamilySpec {
  id: FamilyId;
  label: string;
  /** How the space reads at k < 0, k = 0, k > 0. */
  names: [string, string, string];
  blurb: string;
}

export const FAMILIES_LIST: FamilySpec[] = [
  {
    id: 'spaceform', label: 'Space form M³(k)',
    names: ['hyperbolic H³', 'Euclidean E³', 'spherical S³'],
    blurb: 'Revolution about a geodesic. Drawn in the revolution-pole conformal ball.',
  },
  {
    id: 'product', label: 'Product M²(k) × ℝ',
    names: ['H² × ℝ', 'E³', 'S² × ℝ'],
    blurb: 'Revolution about the vertical fibre; the axial stretch V ≡ 1.',
  },
];

export const familyById = (id: string): FamilySpec =>
  FAMILIES_LIST.find((f) => f.id === id) ?? FAMILIES_LIST[0];

/** How the meridian (slice) panel should draw this family's cross-section. */
export type MeridianKind =
  | 'bowl' // geodesic-polar embedding of SpaceForm2(k): bowl → plane → dome
  | 'flat'; // a literal flat half-plane (the meridian metric really is dr² + dh²)

export interface Chrome {
  /** The ideal boundary ∂H³ as a sphere in the conformal ball (k < 0 only). */
  boundarySphere: { radius: number; center: Vector3 } | null;
  /** The ideal boundary ∂H² × ℝ as a cylinder (the product family, k < 0). */
  boundaryCylinder: { radius: number } | null;
}

export interface Embedding {
  /** Intrinsic parameter at each mesh row. */
  us: number[];
  /** Row i, meridian angle θ → the point in RENDER space. */
  ring(i: number, theta: number): Vector3;
  /** The same meridian in the family's own cross-section coordinates. */
  meridian: Array<{ x: number; y: number }>;
  meridianKind: MeridianKind;
  /** Curvature of the 2D meridian slice (only meaningful for 'bowl'). */
  sliceK: number;
  /** The revolution axis, already in render space (null if it should not be drawn). */
  axis: Vector3[] | null;
  /** The embeddable sub-interval actually drawn. */
  domain: { uMin: number; uMax: number };
  /**
   * Is the FIRST / LAST mesh row a genuine embedding edge (vs the requested window
   * simply running out)? Row order, not u order — both happen to ascend in u here, but
   * the flags mean "this end of the mesh", which is what the renderer needs.
   */
  rimFirst: boolean;
  rimLast: boolean;
  /** The intrinsic u at the hard rim, for the caption (null when there is none). */
  rimU: number | null;
  chrome: Chrome;
  /** Extra caption, when the family has something to say about this k. */
  note: string;
}

const TWO_PI = 2 * Math.PI;
const NO_CHROME = (): Chrome => ({ boundarySphere: null, boundaryCylinder: null });

/** Sample `rows` values across [lo, hi], logarithmically when asked (and legal). */
function sampleUs(lo: number, hi: number, rows: number, log: boolean): number[] {
  const useLog = log && lo > 0 && hi > 0;
  const a = useLog ? Math.log(lo) : lo;
  const b = useLog ? Math.log(hi) : hi;
  const us = new Array<number>(rows);
  for (let i = 0; i < rows; i++) {
    const t = a + ((b - a) * i) / (rows - 1);
    us[i] = useLog ? Math.exp(t) : t;
  }
  return us;
}

export interface EmbedRequest {
  family: FamilyId;
  k: number;
  spec: SurfaceSpec;
  p1: number;
  p2: number;
  /** Mesh rows along the profile. */
  rows: number;
}

/**
 * Embed the requested surface, or return null with a reason. `null` is a RESULT, not a
 * failure: "this sphere's circles are too big for that one" is the kind of thing the lab
 * exists to show, and the empty stage is how it shows it.
 */
export function embed(req: EmbedRequest): { emb: Embedding } | { emb: null; reason: string } {
  const { family, k, spec, p1, p2, rows } = req;
  const [wLo, wHi] = spec.window(p1, p2);
  const base = spec.make(p1, p2);

  switch (family) {
    case 'spaceform': return embedSpaceForm(k, base, wLo, wHi, rows, spec.logU);
    case 'product': return embedProduct(k, base, wLo, wHi, rows, spec.logU);
  }
}

/** The shared first move: which part of [wLo, wHi] fits, and are the ends hard rims? */
function fit(
  surface: RotationalSurface,
  geom: any,
  wLo: number,
  wHi: number,
): { uMin: number; uMax: number; rimFirst: boolean; rimLast: boolean } | null {
  const requested = { ...surface, uMin: wLo, uMax: wHi };
  const dom = embeddableDomain(requested, geom, { samples: 1200 });
  if (!dom || dom.uMax - dom.uMin < (wHi - wLo) * 1e-3) return null;
  const tol = (wHi - wLo) * 1e-3;
  return {
    uMin: dom.uMin,
    uMax: dom.uMax,
    rimFirst: dom.uMin > wLo + tol,
    rimLast: dom.uMax < wHi - tol,
  };
}

// =============================================================================
// SpaceForm3(k) — revolution about a geodesic, in the revolution-pole ball.
// =============================================================================
// The axis is a GEODESIC, which for k > 0 is a great CIRCLE: a long profile wraps all
// the way around it. `RevolutionBall3` projects from the pole in the revolution
// direction (off the axis) so the wrapping stays compact instead of ballooning.
const BALL_OFFSET = new Vector4(0, 0, -1, 0);

function embedSpaceForm(
  k: number, base: RotationalSurface, wLo: number, wHi: number, rows: number, logU: boolean,
): { emb: Embedding } | { emb: null; reason: string } {
  const G = new SpaceForm3(k);
  const cyl = G.cylindrical();
  const ball = new RevolutionBall3(G);
  const f = fit(base, G, wLo, wHi);
  if (!f) return { emb: null, reason: 'nothing embeds here' };

  const prof = rotationalProfile({ ...base, uMin: f.uMin, uMax: f.uMax }, G, { samples: 3000 });
  const us = sampleUs(f.uMin, f.uMax, rows, logU);
  // Centre the profile on the axis origin: h is a position ALONG the axis, and in a
  // conformal ball the figure's rendered size depends on where along it sits.
  const hMid = 0.5 * (prof.h(f.uMin) + prof.h(f.uMax));

  const figScale = revolutionBallFrameScale(k);
  const offset = G.transvection(G.origin(), BALL_OFFSET, 1.0);
  const A0 = ball.project(G.apply(offset, G.origin()));
  // `cylindrical` puts the along-axis coordinate in p₁, which the ball sends to render
  // X — so the figure comes out lying on its side. Stand it up (x, y) → (−y, x) so the
  // revolution axis is vertical, matching every other family and the meridian panel.
  const up = (v: Vector3): Vector3 => new Vector3(-v.y, v.x, v.z);
  const place = (r: number, th: number, h: number): Vector3 =>
    up(k > 1e-4
      ? ball.project(cyl.point(r, th, h - hMid)).multiplyScalar(figScale)
      : ball.project(G.apply(offset, cyl.point(r, th, h - hMid))).sub(A0).multiplyScalar(figScale));

  // The axis: a full great circle for k > 0, a segment spanning the profile otherwise.
  const axis: Vector3[] = [];
  if (k > 1e-4) {
    const span = TWO_PI / Math.sqrt(k);
    for (let i = 0; i <= 400; i++) axis.push(place(0, 0, hMid + (span * i) / 400 - span / 2));
  } else {
    const lo = prof.h(f.uMin) - 0.5, hi = prof.h(f.uMax) + 0.5;
    for (let i = 0; i <= 160; i++) axis.push(place(0, 0, lo + ((hi - lo) * i) / 160));
  }

  return {
    emb: {
      us,
      ring: (i, th) => place(prof.r(us[i]), th, prof.h(us[i])),
      meridian: us.map((u) => ({ x: prof.r(u), y: prof.h(u) - hMid })),
      meridianKind: 'bowl',
      sliceK: k,
      axis,
      domain: { uMin: f.uMin, uMax: f.uMax },
      rimFirst: f.rimFirst,
      rimLast: f.rimLast,
      rimU: f.rimFirst ? f.uMin : f.rimLast ? f.uMax : null,
      chrome: {
        ...NO_CHROME(),
        boundarySphere: k < -1e-4
          ? { radius: (2 / Math.sqrt(-k)) * figScale, center: up(A0.clone().multiplyScalar(-figScale)) }
          : null,
      },
      note: '',
    },
  };
}

// =============================================================================
// SpaceForm2(k) × ℝ — revolution about the vertical fibre.
// =============================================================================
// The axis is the fibre, so the stacked chart sends it straight down the middle: no
// pole tricks. V ≡ 1, so the meridian half-plane is genuinely FLAT (dr² + dh²) — the
// slice panel draws it as a plain half-plane, and that is not a simplification.
function embedProduct(
  k: number, base: RotationalSurface, wLo: number, wHi: number, rows: number, logU: boolean,
): { emb: Embedding } | { emb: null; reason: string } {
  const G = new SpaceForm2xR(k);
  const model = new StackedModel(G, new SpaceFormDisk(G.base), 1, 'y');
  const cyl = G.cylindrical();
  const f = fit(base, G, wLo, wHi);
  if (!f) return { emb: null, reason: 'nothing embeds here' };

  const prof = rotationalProfile({ ...base, uMin: f.uMin, uMax: f.uMax }, G, { samples: 3000 });
  const us = sampleUs(f.uMin, f.uMax, rows, logU);
  const hMid = 0.5 * (prof.h(f.uMin) + prof.h(f.uMax));
  const place = (r: number, th: number, h: number): Vector3 => model.project(cyl.point(r, th, h - hMid));

  const axis: Vector3[] = [];
  const lo = prof.h(f.uMin) - 0.4, hi = prof.h(f.uMax) + 0.4;
  for (let i = 0; i <= 80; i++) axis.push(place(0, 0, lo + ((hi - lo) * i) / 80));

  return {
    emb: {
      us,
      ring: (i, th) => place(prof.r(us[i]), th, prof.h(us[i])),
      meridian: us.map((u) => ({ x: prof.r(u), y: prof.h(u) - hMid })),
      meridianKind: 'flat',
      sliceK: k,
      axis,
      domain: { uMin: f.uMin, uMax: f.uMax },
      rimFirst: f.rimFirst,
      rimLast: f.rimLast,
      rimU: f.rimFirst ? f.uMin : f.rimLast ? f.uMax : null,
      chrome: { ...NO_CHROME(), boundaryCylinder: k < -1e-4 ? { radius: 2 / Math.sqrt(-k) } : null },
      note: '',
    },
  };
}

/** The name of the space at this curvature, for the caption. */
export function spaceName(fam: FamilySpec, k: number): string {
  return k < -0.02 ? fam.names[0] : k > 0.02 ? fam.names[2] : fam.names[1];
}
