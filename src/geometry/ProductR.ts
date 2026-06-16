import { Vector3, Matrix3 } from 'three';
import type { Geometry } from './types';
import { Hyperbolic2 } from './Hyperbolic2';
import { Spherical2 } from './Spherical2';
import { Euclidean2 } from './Euclidean2';

/** A point of a product geometry M × R: a base point plus a height. */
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
 * The Riemannian product M × R of any base geometry M with a line.
 *
 * The product metric is ds² = ds²_base + dh², which makes everything reduce to
 * the base operations plus a linear height:
 *   - distance  = √(d_base² + Δh²)            (Pythagorean)
 *   - geodesics = (base geodesic at constant speed, height linear in t) — so a
 *     geodesic may point in ANY direction (horizontal, vertical, or diagonal),
 *     not just within a fibre or the base slice.
 *   - isometries = Isom(M) × translations of R.
 *
 * Because none of this depends on which base is used, the same class gives
 * H²×R, S²×R, E²×R (and later Lorentzian × R) — just wrap a different base.
 */
export class ProductR<B, I> implements Geometry<ProductPoint<B>, ProductIsometry<I>> {
  readonly base: Geometry<B, I>;
  readonly dim: number;
  /** The base curvature (a product is not constant-curvature; this is informational). */
  readonly curvature: number;
  readonly kind: string;

  constructor(base: Geometry<B, I>) {
    this.base = base;
    this.dim = base.dim + 1;
    this.curvature = base.curvature;
    this.kind = `${base.kind}xR`;
  }

  distance(p: ProductPoint<B>, q: ProductPoint<B>): number {
    return Math.hypot(this.base.distance(p.base, q.base), q.h - p.h);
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

  translation(p: ProductPoint<B>, v: ProductPoint<B>, t = 1): ProductIsometry<I> {
    return { base: this.base.translation(p.base, v.base, t), dz: t * v.h };
  }

  apply(g: ProductIsometry<I>, p: ProductPoint<B>): ProductPoint<B> {
    return { base: this.base.apply(g.base, p.base), h: p.h + g.dz };
  }

  compose(g: ProductIsometry<I>, h: ProductIsometry<I>): ProductIsometry<I> {
    return { base: this.base.compose(g.base, h.base), dz: g.dz + h.dz };
  }

  normalize(p: ProductPoint<B>): ProductPoint<B> {
    return { base: this.base.normalize(p.base), h: p.h };
  }
}

/** H²(k) × R. The base is the hyperbolic plane; the fibre is a line. */
export class H2xR extends ProductR<Vector3, Matrix3> {
  declare readonly base: Hyperbolic2;
  constructor(k = -1) {
    super(new Hyperbolic2(k));
  }
}

/** S²(k) × R. The base is the round sphere; the fibre is a line. */
export class S2xR extends ProductR<Vector3, Matrix3> {
  declare readonly base: Spherical2;
  constructor(k = 1) {
    super(new Spherical2(k));
  }
}

/** E² × R (= E³, but kept in product coordinates for uniformity). */
export class E2xR extends ProductR<Vector3, Matrix3> {
  declare readonly base: Euclidean2;
  constructor() {
    super(new Euclidean2());
  }
}
