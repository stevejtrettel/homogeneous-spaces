import type { Point } from '../geometry/types';

export interface SurfaceSamples<P> {
  /** Row-major grid of (uSeg+1)·(vSeg+1) canonical points; index = i·(vSeg+1)+j. */
  grid: P[];
  uSeg: number;
  vSeg: number;
}

/**
 * A parametric surface in canonical coordinates: a function (u, v) → point over
 * a rectangular domain. Model-agnostic — a render backend projects the sampled
 * grid and triangulates it. Totally-geodesic planes and product slices are just
 * particular `f`s (see constructions/surfaces.ts); the eventual surface of revolution
 * will be another.
 */
export class GeoSurface<P = Point> {
  f: (u: number, v: number) => P;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;

  constructor(f: (u: number, v: number) => P, uMin = 0, uMax = 1, vMin = 0, vMax = 1) {
    this.f = f;
    this.uMin = uMin;
    this.uMax = uMax;
    this.vMin = vMin;
    this.vMax = vMax;
  }

  sample(uSeg = 24, vSeg = 24): SurfaceSamples<P> {
    const grid: P[] = [];
    for (let i = 0; i <= uSeg; i++) {
      const u = this.uMin + ((this.uMax - this.uMin) * i) / uSeg;
      for (let j = 0; j <= vSeg; j++) {
        const v = this.vMin + ((this.vMax - this.vMin) * j) / vSeg;
        grid.push(this.f(u, v));
      }
    }
    return { grid, uSeg, vSeg };
  }
}
