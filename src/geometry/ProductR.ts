import { Vector3, Matrix3 } from 'three';
import type { Geometry } from './types';
import type { Lorentzian, LorentzFrame } from './lorentzian';
import { Hyperbolic2 } from './Hyperbolic2';
import { Spherical2 } from './Spherical2';
import { Euclidean2 } from './Euclidean2';
import { SpaceForm2 } from './SpaceForm2';
import { Minkowski2 } from './Minkowski2';
import { DeSitter2 } from './DeSitter2';
import { AntiDeSitter2 } from './AntiDeSitter2';
import { nullFrameFromMetric } from './frames';
import type { Symmetric, RevolutionMetric, Cylindrical, PolarBase } from './capabilities';

/** A Lorentzian factor that also exposes its signed squared interval. */
type LorentzianBase<B> = Lorentzian<B> & { intervalSq(p: B, q: B): number };

/** A point of a product geometry M × R: a base point plus a fibre coordinate. */
export interface ProductPoint<B> {
  base: B;
  h: number;
}

/** An isometry of M × R: a base isometry plus a translation along R. */
export interface ProductIsometry<I> {
  base: I;
  dz: number;
}

/**
 * The shared structure of a product M × R, independent of the fibre's metric
 * sign: geodesics split (a base geodesic at constant speed, the fibre linear in
 * the parameter) and isometries are Isom(M) × translations of R. Only the
 * `distance` (and, for Lorentzian fibres, the causal structure) depends on the
 * sign, so subclasses just supply `distance`.
 */
abstract class ProductBase<B, I>
  implements Geometry<ProductPoint<B>, ProductIsometry<I>>, Symmetric<ProductPoint<B>, ProductIsometry<I>>
{
  readonly base: Geometry<B, I>;
  readonly dim: number;
  readonly curvature: number;
  readonly kind: string;
  /** Metric sign of the fibre direction: +1 spacelike fibre, −1 timelike fibre. */
  protected readonly fibreSign: number = 1;

  constructor(base: Geometry<B, I>, kind: string) {
    this.base = base;
    this.dim = base.dim + 1;
    this.curvature = base.curvature;
    this.kind = kind;
  }

  abstract distance(p: ProductPoint<B>, q: ProductPoint<B>): number;

  origin(): ProductPoint<B> {
    return { base: this.base.origin(), h: 0 };
  }

  metric(p: ProductPoint<B>, u: ProductPoint<B>, v: ProductPoint<B>): number {
    return this.base.metric(p.base, u.base, v.base) + this.fibreSign * u.h * v.h;
  }

  frameBasis(p: ProductPoint<B>): ProductPoint<B>[] {
    const baseFrame = this.base.frameBasis(p.base);
    const zero = (baseFrame[0] as any).clone().multiplyScalar(0) as B;
    const lifted = baseFrame.map((b) => ({ base: b, h: 0 }));
    return [...lifted, { base: zero, h: 1 }];
  }

  exp(p: ProductPoint<B>, v: ProductPoint<B>, t = 1): ProductPoint<B> {
    return { base: this.base.exp(p.base, v.base, t), h: p.h + t * v.h };
  }

  log(p: ProductPoint<B>, q: ProductPoint<B>): ProductPoint<B> {
    return { base: this.base.log(p.base, q.base), h: q.h - p.h };
  }

  geodesic(p: ProductPoint<B>, q: ProductPoint<B>): (t: number) => ProductPoint<B> {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): ProductIsometry<I> {
    return { base: this.base.identity(), dz: 0 };
  }

  transvection(p: ProductPoint<B>, v: ProductPoint<B>, t = 1): ProductIsometry<I> {
    const base = this.base as unknown as Symmetric<B, I>;
    return { base: base.transvection(p.base, v.base, t), dz: t * v.h };
  }

  originMap(p: ProductPoint<B>): ProductIsometry<I> {
    return { base: this.base.originMap(p.base), dz: p.h };
  }

  apply(g: ProductIsometry<I>, p: ProductPoint<B>): ProductPoint<B> {
    return { base: this.base.apply(g.base, p.base), h: p.h + g.dz };
  }

  compose(g: ProductIsometry<I>, h: ProductIsometry<I>): ProductIsometry<I> {
    return { base: this.base.compose(g.base, h.base), dz: g.dz + h.dz };
  }

  inverse(g: ProductIsometry<I>): ProductIsometry<I> {
    return { base: this.base.inverse(g.base), dz: -g.dz };
  }

  normalize(p: ProductPoint<B>): ProductPoint<B> {
    return { base: this.base.normalize(p.base), h: p.h };
  }
}

/**
 * The Riemannian product M × R (positive-definite fibre): metric
 * ds² = ds²_base + dh². Distance is Pythagorean.
 */
export class ProductR<B, I>
  extends ProductBase<B, I>
  implements RevolutionMetric<ProductPoint<B>, ProductIsometry<I>>
{
  constructor(base: Geometry<B, I>) {
    super(base, `${base.kind}xR`);
  }

  distance(p: ProductPoint<B>, q: ProductPoint<B>): number {
    return Math.hypot(this.base.distance(p.base, q.base), q.h - p.h);
  }

  private get polarBase(): PolarBase<B, I> {
    return this.base as unknown as PolarBase<B, I>;
  }

  // Revolvable: revolve about a vertical fibre — base polar coordinates × height.
  cylindrical(): Cylindrical<ProductPoint<B>> {
    const base = this.polarBase;
    return { point: (r, theta, h) => ({ base: base.polar(r, theta), h }) };
  }

  axisRotation(angle: number): ProductIsometry<I> {
    return { base: this.polarBase.rotateAboutOrigin(angle), dz: 0 };
  }

  // RevolutionMetric: the base supplies W(r); the fibre is flat ℝ, so V ≡ 1.
  circumRadius(r: number): number {
    return this.polarBase.circumRadius(r);
  }

  axialStretch(_r: number): number {
    return 1;
  }

  radiusForCircum(b: number): number {
    return this.polarBase.radiusForCircum(b);
  }
}

/**
 * The Lorentzian product M × R with a TIMELIKE fibre: metric
 * ds² = ds²_base − dt², a static spacetime over a Riemannian base (S²×ℝ is the
 * Einstein static universe, H²×ℝ the static hyperbolic spacetime, E²×ℝ flat 2+1
 * Minkowski). The fibre coordinate is time; a point's light cone has the fibre
 * direction timelike and the base tangent plane spacelike.
 */
export class LorentzProductR<B, I>
  extends ProductBase<B, I>
  implements Lorentzian<ProductPoint<B>>, RevolutionMetric<ProductPoint<B>, ProductIsometry<I>>
{
  protected readonly fibreSign = -1;

  constructor(base: Geometry<B, I>) {
    super(base, `${base.kind}xTime`);
  }

  /** Lorentzian interval magnitude √|d_base² − Δt²|. */
  distance(p: ProductPoint<B>, q: ProductPoint<B>): number {
    const db = this.base.distance(p.base, q.base);
    const dt = q.h - p.h;
    return Math.sqrt(Math.abs(db * db - dt * dt));
  }

  /** Light-cone frame: the fibre direction is timelike, the base tangent plane spacelike. */
  nullFrame(p: ProductPoint<B>): LorentzFrame<ProductPoint<B>> {
    return nullFrameFromMetric(this, p);
  }

  private get polarBase(): PolarBase<B, I> {
    return this.base as unknown as PolarBase<B, I>;
  }

  // Revolvable / RevolutionMetric: revolve about the TIMELIKE fibre — base polar
  // coordinates × time. The base supplies W(r); the fibre is flat (V ≡ 1) and timelike
  // (axisSign −1), so the embedder gets the ultrastatic existence condition r'² ≥ a².
  cylindrical(): Cylindrical<ProductPoint<B>> {
    const base = this.polarBase;
    return { point: (r, theta, h) => ({ base: base.polar(r, theta), h }) };
  }

  axisRotation(angle: number): ProductIsometry<I> {
    return { base: this.polarBase.rotateAboutOrigin(angle), dz: 0 };
  }

  circumRadius(r: number): number {
    return this.polarBase.circumRadius(r);
  }

  axialStretch(_r: number): number {
    return 1;
  }

  radiusForCircum(b: number): number {
    return this.polarBase.radiusForCircum(b);
  }

  axisSign(): number {
    return -1; // the revolution axis (the fibre) is timelike
  }
}

// Riemannian products M² × R.
/** H²(k) × R. */
export class H2xR extends ProductR<Vector3, Matrix3> {
  declare readonly base: Hyperbolic2;
  constructor(k = -1) {
    super(new Hyperbolic2(k));
  }
}

/** S²(k) × R. */
export class S2xR extends ProductR<Vector3, Matrix3> {
  declare readonly base: Spherical2;
  constructor(k = 1) {
    super(new Spherical2(k));
  }
}

/** E² × R (= E³, in product coordinates). */
export class E2xR extends ProductR<Vector3, Matrix3> {
  declare readonly base: Euclidean2;
  constructor() {
    super(new Euclidean2());
  }
}

/**
 * SpaceForm²(k) × R — the continuous-curvature product, with k a real parameter
 * throughout (k<0 → H²×R, k=0 → E³, k>0 → S²×R, all the same code). Because the
 * base SpaceForm2 is `PolarBase`, the product is a `RevolutionMetric` for free:
 * surfaces of revolution about the vertical fibre work at every k. The revolution
 * axis is ALWAYS the (vertical) fibre, so the ordinary stacked chart projects it
 * to the disk centre with no inflation — no pole tricks needed (unlike SpaceForm3).
 */
export class SpaceForm2xR extends ProductR<Vector3, Matrix3> {
  declare readonly base: SpaceForm2;
  constructor(k = 0) {
    super(new SpaceForm2(k));
  }
}

// Lorentzian products M² × R_time (static spacetimes).
/** H²(k) × ℝ_time — the static hyperbolic spacetime. */
export class H2xTime extends LorentzProductR<Vector3, Matrix3> {
  declare readonly base: Hyperbolic2;
  constructor(k = -1) {
    super(new Hyperbolic2(k));
  }
}

/** S²(k) × ℝ_time — the Einstein static universe (2+1). */
export class S2xTime extends LorentzProductR<Vector3, Matrix3> {
  declare readonly base: Spherical2;
  constructor(k = 1) {
    super(new Spherical2(k));
  }
}

/** E² × ℝ_time — flat 2+1 Minkowski, in product coordinates. */
export class E2xTime extends LorentzProductR<Vector3, Matrix3> {
  declare readonly base: Euclidean2;
  constructor() {
    super(new Euclidean2());
  }
}

/**
 * SpaceForm²(k) × ℝ_time — the continuous-curvature static spacetime, with k a real
 * parameter throughout (k>0 → S²×ℝ_t, the Einstein static universe; k=0 → E²×ℝ_t =
 * Mink³; k<0 → H²×ℝ_t). Ultrastatic (lapse V≡1, no Killing horizon), so a spacelike
 * surface of revolution about the timelike fibre that reaches a base edge TERMINATES
 * there (a real boundary) — unlike dS₃, whose cosmological horizon is a coordinate edge.
 * Coincides with LorentzSpaceForm3(0) = Mink³ at k=0 but is otherwise reducible.
 */
export class SpaceForm2xTime extends LorentzProductR<Vector3, Matrix3> {
  declare readonly base: SpaceForm2;
  constructor(k = 0) {
    super(new SpaceForm2(k));
  }
}

/**
 * The Lorentzian product M × R with a SPACELIKE fibre over a LORENTZIAN base:
 * metric ds² = ds²_base + dz², where ds²_base is itself indefinite. The total
 * space is Lorentzian (the base supplies the time direction). This is the OTHER
 * stacking: dS₂×ℝ, AdS₂×ℝ, R^{1,1}×ℝ — distinct from the irreducible dS₃/AdS₃.
 * A point's light cone is the base cone (timelike + base spacelike) widened by
 * the new spacelike fibre.
 */
export class LorentzBaseProductR<B, I> extends ProductBase<B, I> implements Lorentzian<ProductPoint<B>> {
  constructor(base: Geometry<B, I> & LorentzianBase<B>) {
    super(base, `${base.kind}xR`);
  }

  /** Lorentzian interval magnitude √|interval_base² + Δz²|. */
  distance(p: ProductPoint<B>, q: ProductPoint<B>): number {
    const bSq = (this.base as unknown as LorentzianBase<B>).intervalSq(p.base, q.base);
    const dz = q.h - p.h;
    return Math.sqrt(Math.abs(bSq + dz * dz));
  }

  /** Light-cone frame: the base's timelike/spacelike frame, plus the fibre as an extra spacelike direction. */
  nullFrame(p: ProductPoint<B>): LorentzFrame<ProductPoint<B>> {
    return nullFrameFromMetric(this, p);
  }
}

/** R^{1,1} × R — flat 2+1 Minkowski over a Minkowski base (≅ E²×ℝ_time). */
export class M2xR extends LorentzBaseProductR<Vector3, Matrix3> {
  declare readonly base: Minkowski2;
  constructor() {
    super(new Minkowski2());
  }
}

/** dS₂(k) × R — de Sitter 2 stacked along a spacelike line. */
export class dS2xR extends LorentzBaseProductR<Vector3, Matrix3> {
  declare readonly base: DeSitter2;
  constructor(k = 1) {
    super(new DeSitter2(k));
  }
}

/** AdS₂(k) × R — anti-de Sitter 2 stacked along a spacelike line. */
export class AdS2xR extends LorentzBaseProductR<Vector3, Matrix3> {
  declare readonly base: AntiDeSitter2;
  constructor(k = -1) {
    super(new AntiDeSitter2(k));
  }
}
