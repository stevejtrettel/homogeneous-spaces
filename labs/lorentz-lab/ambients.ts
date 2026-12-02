// The Lorentzian lab's SPACETIMES, and the act of embedding one intrinsic surface as a
// spacelike surface of revolution about a timelike axis.
//
//   lorentz      LorentzSpaceForm3(k)   AdS₃ ← Mink³ → dS₃    irreducible, lapse V = cs_k
//   producttime  SpaceForm2(k) × ℝ_t    H²×ℝ_t ← Mink³ → S²×ℝ_t   ultrastatic, V ≡ 1
//
// The two exist to be contrasted. Both, for k > 0, show a surface flaring out to an edge
// and stopping — and the edges mean opposite things:
//
//   · in dS₃ the edge is the COSMOLOGICAL HORIZON, where the static chart's lapse
//     V = cos(r/ρ) vanishes. Nothing happens to the surface there; the chart simply runs
//     out of coordinates. Integrate the meridian in the dS₂ quotient instead
//     (`deSitterMeridian`) and the surface sails across and on out to infinity.
//   · in S² × ℝ_t the lapse is ≡ 1, so there is no horizon anywhere. The edge is where
//     the orbit circles outgrow the largest circle the base sphere HAS. That edge is
//     real, and no change of chart will get you past it.
//
// The `chart` control is what makes that visible: STATIC shows you the wall, GLOBAL shows
// you it was never there.

import { Vector3 } from 'three';
import { LorentzSpaceForm3 } from '../../src/geometry/LorentzSpaceForm3';
import { csk } from '../../src/math/curvatureTrig';
import { SpaceForm2xTime } from '../../src/geometry/ProductR';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { StackedModel } from '../../src/models/product/StackedModel';
import {
  embeddableDomain, rotationalProfile, deSitterDomain, deSitterMeridian,
} from '../../src/geometry/revolution';
import type { RotationalSurface } from '../../src/geometry/revolution';
import type { SurfaceSpec } from './surfaces';

export type FamilyId = 'lorentz' | 'producttime';
export type ChartId = 'global' | 'static';

export interface FamilySpec {
  id: FamilyId;
  label: string;
  /** How the spacetime reads at k < 0, k = 0, k > 0. */
  names: [string, string, string];
  blurb: string;
  /** Does this family offer the global/static chart choice? */
  charts: boolean;
}

export const FAMILIES_LIST: FamilySpec[] = [
  {
    id: 'lorentz', label: 'Lorentz form M³₁(k)',
    names: ['anti–de Sitter AdS₃', 'Minkowski ℝ²·¹', 'de Sitter dS₃'],
    blurb: 'Revolution about a timelike worldline. The lapse V = cs_k(r) vanishes at the dS horizon.',
    charts: true,
  },
  {
    id: 'producttime', label: 'Ultrastatic M²(k) × ℝ_t',
    names: ['H² × ℝ_t', 'Minkowski ℝ²·¹', 'S² × ℝ_t (Einstein)'],
    blurb: 'Lapse V ≡ 1: no horizon anywhere, so every edge here is a real edge.',
    charts: false,
  },
];

export const familyById = (id: string): FamilySpec =>
  FAMILIES_LIST.find((f) => f.id === id) ?? FAMILIES_LIST[0];

export interface Chrome {
  /** The de Sitter cosmological horizon, orbit radius s = ρ. */
  horizonRadius: number | null;
  /** The largest circle the base has (S² × ℝ_t): a real edge, not a horizon. */
  equatorRadius: number | null;
  /** The ideal boundary ∂H² × ℝ_t. */
  boundaryRadius: number | null;
}

export interface Embedding {
  /** Intrinsic parameter at each mesh row. */
  us: number[];
  /** Row i, meridian angle θ → the point in RENDER space (time vertical). */
  ring(i: number, theta: number): Vector3;
  /**
   * The meridian in the chart's own 2D coordinates: x = radius out from the axis,
   * y = the timelike coordinate. Always flat — a Lorentzian meridian plane drawn as a
   * curved surface would misrepresent its cones.
   */
  meridian: Array<{ x: number; y: number }>;
  /** The slope dy/dx of the future light cone at meridian x, or null if not drawn. */
  coneSlope: ((x: number) => number) | null;
  axis: Vector3[] | null;
  domain: { uMin: number; uMax: number };
  /** Is the FIRST / LAST mesh row a genuine (null) rim? Row order, not u order. */
  rimFirst: boolean;
  rimLast: boolean;
  rimU: number | null;
  chrome: Chrome;
  note: string;
}

const TWO_PI = 2 * Math.PI;
const S_MAX = 3.4; // clip the flare, which runs to infinite orbit radius
// …and clip the height too. In the static chart of de Sitter the lapse V = cs_k(r) → 0 at
// the horizon, so proper static time runs away: the pseudosphere at k = 1 reaches y ≈ 66
// and at k = 0.4, y ≈ 136, before the horizon is anywhere near. That divergence is the
// physics — the static observer never sees the surface get there — but a 136-unit spike
// framed into 3 units is a hairline. So the drawn window is bounded and the cut end is
// reported as a clip, never as a rim.
const Y_MAX = 4.5;
const V_SCALE = 1.25; // vertical exaggeration of the timelike coordinate
const NO_CHROME = (): Chrome => ({ horizonRadius: null, equatorRadius: null, boundaryRadius: null });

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
  chart: ChartId;
  k: number;
  spec: SurfaceSpec;
  p1: number;
  p2: number;
  rows: number;
}

/** The global chart can cross the de Sitter horizon; the static chart, by construction, cannot. */
export const canCross = (r: { family: FamilyId; chart: ChartId; k: number }): boolean =>
  r.family === 'lorentz' && r.chart === 'global' && r.k > 0.02;

export function embed(req: EmbedRequest): { emb: Embedding } | { emb: null; reason: string } {
  const { family, k, spec, p1, p2, rows } = req;
  const [wLo, wHi] = spec.window(p1, p2);
  const base = spec.make(p1, p2);
  return family === 'lorentz'
    ? embedLorentz(k, req.chart, base, wLo, wHi, rows, spec.logU)
    : embedProductTime(k, base, wLo, wHi, rows, spec.logU);
}

/**
 * Put every meridian in the same gauge: the NARROWEST circle at time 0, and the surface
 * flaring to the FUTURE. Without this the branches disagree — `rotationalProfile` pins
 * h = 0 at its integration start (whichever end that happens to be), while
 * `deSitterMeridian` pins x₀ = 0 at the turning circle — and the picture flips when you
 * cross k = 0 or switch chart, as though the geometry had changed. It has not.
 *
 * Both moves are isometries of the spacetimes involved, so nothing is being faked: the
 * shift is a time translation (a Killing field of the static charts and of Minkowski and
 * AdS globally), and the flip is time reflection, which all of these admit. For the
 * de Sitter crossing branch, whose gauge already puts the turning circle at x₀ = 0 with
 * the flare to the future, this is a no-op.
 *
 * Applied twice: once before the frame clip, so the clip's |y| bound is measured from a
 * meaningful origin, and once after, so the invariant holds on exactly the rows that get
 * drawn. Clipping can drop the row that carried the extreme, and an invariant that is only
 * true of rows nobody sees is no invariant at all.
 */
function normalizeMeridian(mer: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  if (mer.length < 2) return mer;
  let iMin = 0, iMax = 0;
  for (let i = 1; i < mer.length; i++) {
    if (mer[i].x < mer[iMin].x) iMin = i;
    if (mer[i].x > mer[iMax].x) iMax = i;
  }
  const y0 = mer[iMin].y;
  const flip = mer[iMax].y - y0 < 0 ? -1 : 1;
  return mer.map((m) => ({ x: m.x, y: flip * (m.y - y0) }));
}

/** Turn a meridian in (radius, time) into the swept surface, the axis and the framing. */
function sweep(mer: Array<{ x: number; y: number }>): { ring: Embedding['ring']; axis: Vector3[] } {
  let yLo = Infinity, yHi = -Infinity;
  for (const m of mer) { yLo = Math.min(yLo, m.y); yHi = Math.max(yHi, m.y); }
  return {
    ring: (i, th) => new Vector3(mer[i].x * Math.cos(th), mer[i].y, mer[i].x * Math.sin(th)),
    axis: [new Vector3(0, yLo - 0.3, 0), new Vector3(0, yHi + 0.3, 0)],
  };
}

/**
 * Keep the longest run of consecutive rows inside the drawn window. Consecutive, not just
 * "all rows that fit": a meridian can leave the window and come back, and stitching the
 * two pieces into one mesh would draw a face across the gap.
 */
function clip(
  us: number[], mer: Array<{ x: number; y: number }>, rimFirst: boolean, rimLast: boolean,
): { us: number[]; mer: Array<{ x: number; y: number }>; rimFirst: boolean; rimLast: boolean } | null {
  const ok = (i: number): boolean => mer[i].x <= S_MAX && Math.abs(mer[i].y) <= Y_MAX;
  let bestLo = -1, bestHi = -1, curLo = -1;
  for (let i = 0; i < mer.length; i++) {
    if (ok(i)) {
      if (curLo < 0) curLo = i;
      if (bestLo < 0 || i - curLo > bestHi - bestLo) { bestLo = curLo; bestHi = i; }
    } else {
      curLo = -1;
    }
  }
  if (bestLo < 0 || bestHi - bestLo < 3) return null;
  const keep: number[] = [];
  for (let i = bestLo; i <= bestHi; i++) keep.push(i);
  return {
    us: keep.map((i) => us[i]),
    mer: keep.map((i) => mer[i]),
    // A rim only survives if its own row did; otherwise this end is a clip, not an edge.
    rimFirst: rimFirst && bestLo === 0,
    rimLast: rimLast && bestHi === mer.length - 1,
  };
}

// =============================================================================
// LorentzSpaceForm3(k) — AdS₃ ← Minkowski ← dS₃
// =============================================================================
// Two charts of the meridian, and which one is honest depends on the sign of k:
//
//   STATIC   x = proper radius r, y = static time h. The chart of the observer sitting on
//            the axis. For k ≤ 0 that observer sees the whole spacetime; for k > 0 it
//            covers only the static patch, and the lapse V = cs_k(r) → 0 at r = ρπ/2.
//   GLOBAL   x = orbit radius sn_k(r) — the circumference radius, which is just b(u) —
//            and y a time that does not stop at a horizon. For k > 0 that is the
//            de Sitter global time, integrated in the dS₂ quotient. For k ≤ 0 there is no
//            horizon to cross, so the static time already IS global and is used as is.
//
// What this deliberately does NOT do is reach the global chart for k > 0 by converting a
// static profile — computing x₀ = cs_k(r)·sn_{−k}(h) from the static time h. That
// composition is a divergence inside an exponential: h runs away at the horizon and
// sn_{−k} is a sinh, and it overflows to ~10¹⁷ by k = 0.2. The quotient integrator gets
// the same answer, smoothly, and keeps going past the wall.
const K_DS = 1e-3; // above this, de Sitter's global chart needs the quotient integrator

function embedLorentz(
  k: number, chart: ChartId, base: RotationalSurface,
  wLo: number, wHi: number, rows: number, logU: boolean,
): { emb: Embedding } | { emb: null; reason: string } {
  const rho = Math.abs(k) < 1e-9 ? Infinity : 1 / Math.sqrt(Math.abs(k));
  const crossing = chart === 'global' && k > K_DS;
  const tol = (wHi - wLo) * 1e-3;

  let us: number[];
  let mer: Array<{ x: number; y: number }>;
  let rimFirst = false, rimLast = false;
  let note = '';
  let coneSlope: ((x: number) => number) | null = null;
  let horizonRadius: number | null = null;

  if (crossing) {
    const dom = deSitterDomain({ ...base, uMin: wLo, uMax: wHi }, rho, { samples: 1200 });
    if (!dom || dom.uMax - dom.uMin < tol) {
      return { emb: null, reason: 'no spacelike surface of revolution fits in this de Sitter' };
    }
    // Start from the turning circle — the null rim — because that is where the gauge
    // x₀ = 0 pins the integration down. Whichever end of the domain is a genuine rim.
    const startAtMax = dom.uMax < wHi - tol;
    const uRim = startAtMax ? dom.uMax : dom.uMin;
    const uEnd = startAtMax ? dom.uMin : dom.uMax;
    const P = deSitterMeridian({ ...base, uMin: wLo, uMax: wHi }, rho, uRim, uEnd, Math.max(rows - 1, 200));
    us = P.map((p) => p.u);
    mer = P.map((p) => ({ x: p.s, y: V_SCALE * rho * Math.asinh(p.t / rho) }));
    rimFirst = startAtMax || dom.uMin > wLo + tol;
    horizonRadius = rho <= S_MAX ? rho : null;
    note = 'global chart, integrated in the dS₂ quotient — regular ACROSS the horizon';
  } else {
    const G = new LorentzSpaceForm3(k);
    const dom = embeddableDomain({ ...base, uMin: wLo, uMax: wHi }, G, { samples: 1200 });
    if (!dom || dom.uMax - dom.uMin < tol) {
      return {
        emb: null,
        reason: k <= -1
          ? 'too curved: an anti-de Sitter this tight admits no spacelike surface of revolution'
          : 'the meridian would be timelike — a spacelike surface needs r′² ≥ a²',
      };
    }
    const prof = rotationalProfile({ ...base, uMin: dom.uMin, uMax: dom.uMax }, G, { samples: 3000 });
    us = sampleUs(dom.uMin, dom.uMax, rows, logU);
    if (chart === 'static') {
      mer = us.map((u) => ({ x: prof.r(u), y: V_SCALE * prof.h(u) }));
      // Meridian metric dr² − cs_k(r)²dh², so the cone opens at dh/dr = ±1/cs_k(r):
      // steep near the axis, and flattening to nothing at the de Sitter horizon.
      coneSlope = (x: number) => V_SCALE / Math.max(1e-4, csk(k, x));
      horizonRadius = k > K_DS ? (Math.PI * rho) / 2 : null;
      note = k > K_DS
        ? 'static chart — the lapse vanishes at r = ρπ/2, so it never gets there'
        : 'no horizon here: the static chart is already the whole spacetime';
    } else {
      // Global chart at k ≤ 0. The radial coordinate is the ORBIT radius sn_k(r) = b(u),
      // so it lines up with the de Sitter side of the slider; time is the static time,
      // which is global here because there is no horizon.
      mer = us.map((u) => ({ x: base.b(u), y: V_SCALE * prof.h(u) }));
      // In (b, h) the metric is db²/cs_k² − cs_k²dh², so dh/db = ±1/cs_k² — and by the
      // identity cs_k² + k·sn_k² = 1 that is just 1/(1 − k b²).
      coneSlope = (x: number) => V_SCALE / Math.max(1e-4, 1 - k * x * x);
      note = 'no horizon here: the static chart is already the whole spacetime';
    }
    rimFirst = dom.uMin > wLo + tol;
    rimLast = dom.uMax < wHi - tol;
  }

  const c = clip(us, normalizeMeridian(mer), rimFirst, rimLast);
  if (!c) return { emb: null, reason: 'nothing embeds within the frame' };
  c.mer = normalizeMeridian(c.mer);
  const { ring, axis } = sweep(c.mer);

  return {
    emb: {
      us: c.us,
      ring,
      meridian: c.mer,
      coneSlope,
      axis,
      domain: { uMin: Math.min(...c.us), uMax: Math.max(...c.us) },
      rimFirst: c.rimFirst,
      rimLast: c.rimLast,
      rimU: c.rimFirst ? c.us[0] : c.rimLast ? c.us[c.us.length - 1] : null,
      chrome: { ...NO_CHROME(), horizonRadius },
      note,
    },
  };
}

// =============================================================================
// SpaceForm2(k) × ℝ_time — the ultrastatic spacetime
// =============================================================================
function embedProductTime(
  k: number, base: RotationalSurface, wLo: number, wHi: number, rows: number, logU: boolean,
): { emb: Embedding } | { emb: null; reason: string } {
  const G = new SpaceForm2xTime(k);
  const model = new StackedModel(G, new SpaceFormDisk(G.base), 1, 'y');
  const cyl = G.cylindrical();
  const dom = embeddableDomain({ ...base, uMin: wLo, uMax: wHi }, G, { samples: 1200 });
  if (!dom || dom.uMax - dom.uMin < (wHi - wLo) * 1e-3) {
    return { emb: null, reason: 'the meridian would be timelike — a spacelike surface needs r′² ≥ a²' };
  }
  const tol = (wHi - wLo) * 1e-3;
  const prof = rotationalProfile({ ...base, uMin: dom.uMin, uMax: dom.uMax }, G, { samples: 3000 });
  const us = sampleUs(dom.uMin, dom.uMax, rows, logU);
  const hMid = 0.5 * (prof.h(dom.uMin) + prof.h(dom.uMax));

  // The base is a disk chart; the fibre is vertical time. Take the render radius straight
  // from the projected point so the picture matches the surface exactly.
  const radiusAt = (u: number): number => {
    const p = model.project(cyl.point(prof.r(u), 0, prof.h(u) - hMid));
    return Math.hypot(p.x, p.z);
  };
  const mer = normalizeMeridian(us.map((u) => ({ x: radiusAt(u), y: V_SCALE * (prof.h(u) - hMid) })));
  const { ring, axis } = sweep(mer);

  return {
    emb: {
      us,
      ring,
      meridian: mer,
      // Ultrastatic: the meridian metric really is −dh² + dr², so the cones really are 45°.
      coneSlope: () => V_SCALE,
      axis,
      domain: { uMin: dom.uMin, uMax: dom.uMax },
      rimFirst: dom.uMin > wLo + tol,
      rimLast: dom.uMax < wHi - tol,
      rimU: dom.uMin > wLo + tol ? dom.uMin : dom.uMax < wHi - tol ? dom.uMax : null,
      chrome: {
        ...NO_CHROME(),
        equatorRadius: k > 1e-4 ? 2 / Math.sqrt(k) : null,
        boundaryRadius: k < -1e-4 ? 2 / Math.sqrt(-k) : null,
      },
      note: k > 1e-4 ? 'the base equator is a REAL edge — no chart gets past it' : '',
    },
  };
}

/** The name of the spacetime at this curvature, for the caption. */
export function spaceName(fam: FamilySpec, k: number): string {
  return k < -0.02 ? fam.names[0] : k > 0.02 ? fam.names[2] : fam.names[1];
}

/** The circle where the surface crosses the horizon, if it does — drawn as a gold ring. */
export function horizonCrossing(emb: Embedding): number | null {
  const r = emb.chrome.horizonRadius;
  if (r === null) return null;
  for (let i = 1; i < emb.meridian.length; i++) {
    const a = emb.meridian[i - 1].x, b = emb.meridian[i].x;
    if ((a - r) * (b - r) <= 0 && a !== b) return emb.meridian[i - 1].y + ((r - a) / (b - a)) * (emb.meridian[i].y - emb.meridian[i - 1].y);
  }
  return null;
}

export { TWO_PI, S_MAX };
