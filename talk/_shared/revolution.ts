// An axis + a half-plane hinged on it, that rotates ("sweeps") about the axis —
// the scaffold for surfaces of revolution. Geometry-agnostic: it uses the
// Revolvable capability (cylindrical coordinates + the spin isometry), so the
// SAME rig gives a straight axis + flat plane in E³, a geodesic axis + hyperbolic
// plane in H³, and a great-circle axis + hemisphere in S³.
//
// Cylindrical coords are (r from axis, θ about axis, h along axis). The half-
// plane is { (r, 0, h) : 0 ≤ r ≤ R }, hinged on the axis (r = 0); rotating it is
// applying `axisRotation(θ)` as the surface's pose.

import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { cylindrical, axisRotation } from '../../src/geometry/capabilities';
import { surfaceOfRevolution } from '../../src/constructions';
import type { SurfaceMesh } from '../../src/render/mesh/SurfaceMesh';
import type { CurveTube } from '../../src/render/mesh/CurveTube';
import type { RevolutionColors } from './theme';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import type { Panel } from '../../src/render/Panel';

const TWO_PI = 2 * Math.PI;

export interface RevolutionOptions {
  /** Per-geometry colour family (axis / plane / curve / surface). */
  colors: RevolutionColors;
  /** Half-plane extent: r ∈ [0, R], h ∈ [hMin, hMax]. */
  R: number;
  hMin: number;
  hMax: number;
  planeOpacity?: number;
  /** Override the default rectangular half-plane with a custom surface — e.g. the
   *  WHOLE meridian slice (full half-plane / half-disk / hemisphere). It is hinged
   *  on the axis and rotated by setAngle exactly like the default plane. */
  planeSurface?: GeoSurface<any>;
  /** Resolution of the plane surface (defaults fall back to uSegments/vSegments). */
  planeUSegments?: number;
  planeVSegments?: number;
  axisWidth?: number;
  /** How far the axis line pokes past the plane, top and bottom. */
  axisOverhang?: number;
  /** Explicit axis-curve range, overriding [hMin-overhang, hMax+overhang] — e.g.
   * draw the whole great-circle axis [0, 2π] while the plane/profile stay local. */
  axisRange?: [number, number];
  uSegments?: number;
  vSegments?: number;
  /** Optional profile curve in the plane, as s ↦ (r, h) over s ∈ [0, 1]. */
  profile?: (s: number) => { r: number; h: number };
  curveWidth?: number;
  /** θ-resolution of the swept surface (segments over a full turn). */
  surfaceSegments?: number;
  surfaceOpacity?: number;
  /** Draw a shader grid (parallels + meridians) on the swept surface. */
  grid?: { parallels?: number; meridians?: number; color?: number; width?: number };
  /** A base isometry applied to the whole figure — e.g. a hyperbolic translation
   * that moves the axis off-centre, so a diameter becomes a circle ⟂ the boundary. */
  isometry?: any;
}

export interface RevolutionRig<P> {
  axis: CurveTube<P>;
  plane: SurfaceMesh<P>;
  /** The profile curve drawn in the plane (if a profile was given). */
  curve?: CurveTube<P>;
  /** The surface of revolution, revealed up to the current sweep angle. */
  surface?: SurfaceMesh<P>;
  /** Rotate the half-plane (+ profile curve) to θ, and reveal the surface up to θ. */
  setAngle(theta: number): void;
}

export function buildRevolution<P>(panel: Panel<P>, opts: RevolutionOptions): RevolutionRig<P> {
  const geom = panel.geom;
  const cyl = cylindrical<P>(geom);
  const over = opts.axisOverhang ?? 0.3;

  // The axis: the line r = 0, running a little past the plane at each end (or the
  // explicit axisRange — e.g. the whole great circle in S³).
  const [aMin, aMax] = opts.axisRange ?? [opts.hMin - over, opts.hMax + over];
  const axisCurve = new GeoCurve<P>((t) => cyl.point(0, 0, aMin + t * (aMax - aMin)), 0, 1);
  const axis = panel.curve(axisCurve, { color: opts.colors.axis, width: opts.axisWidth ?? 0.018 });

  // The half-plane at θ = 0: the custom meridian slice if given, else r ∈ [0, R],
  // h ∈ [hMin, hMax].
  const halfPlane = (opts.planeSurface as GeoSurface<P> | undefined) ?? new GeoSurface<P>(
    (u, v) => cyl.point(u * opts.R, 0, opts.hMin + v * (opts.hMax - opts.hMin)),
    0, 1, 0, 1,
  );
  const plane = panel.surface(halfPlane, {
    color: opts.colors.plane,
    // Clearly visible by default (light planes vanish on a projector). It sorts
    // correctly in front of the OPAQUE swept surface, which writes depth.
    opacity: opts.planeOpacity ?? 0.72,
    uSegments: opts.planeUSegments ?? opts.uSegments ?? 24,
    vSegments: opts.planeVSegments ?? opts.vSegments ?? 24,
  });

  // The profile curve in the plane (θ = 0), s ↦ (r, 0, h), and the surface of
  // revolution it generates — revealed progressively as the plane sweeps.
  let curve: CurveTube<P> | undefined;
  let surface: SurfaceMesh<P> | undefined;
  let swept: GeoSurface<P> | undefined;
  if (opts.profile) {
    const profile = opts.profile;
    const profileCurve = new GeoCurve<P>((t) => {
      const c = profile(t);
      return cyl.point(c.r, 0, c.h);
    }, 0, 1);
    curve = panel.curve(profileCurve, { color: opts.colors.curve, width: opts.curveWidth ?? 0.022 });

    // The full surface of revolution, but with its θ-extent (vMax) collapsed to
    // (almost) nothing; setAngle grows it so the surface fills in behind the plane.
    swept = surfaceOfRevolution(geom, profile);
    const segs = opts.surfaceSegments ?? 96;
    // Opaque by default: it writes depth and reads solid, so the translucent
    // half-plane in front no longer hides it (two overlapping translucent
    // surfaces can't sort correctly — this is the reliable fix).
    const opacity = opts.surfaceOpacity ?? 1;
    swept.vMax = 1e-3;
    const gridLine = opts.grid?.color ?? opts.colors.curve;
    const gridMaterial = opts.grid
      ? makeGridMaterial({
          base: opts.colors.surface,
          opacity,
          axes: [
            // profile s ∈ [0,1] → parallels (circles)
            { along: 'u', spacing: 1 / (opts.grid.parallels ?? 10), color: gridLine, width: opts.grid.width },
            // θ ∈ [0,2π] → meridians
            { along: 'v', spacing: (2 * Math.PI) / (opts.grid.meridians ?? 24), color: gridLine, width: opts.grid.width },
          ],
        })
      : undefined;
    surface = panel.surface(swept, {
      color: opts.colors.surface,
      opacity,
      material: gridMaterial,
      uSegments: opts.uSegments ?? 48,
      vSegments: segs,
    });
  }

  // Optional base isometry g: move the static parts (axis, swept surface) by g;
  // the rotating plane/curve get g ∘ axisRotation(θ).
  const g = opts.isometry;
  if (g) {
    axis.setPose(g);
    if (surface) surface.setPose(g);
  }

  return {
    axis,
    plane,
    curve,
    surface,
    setAngle(theta: number): void {
      const rot = axisRotation(geom, theta);
      const pose = g ? geom.compose(g, rot) : rot;
      plane.setPose(pose);
      if (curve) curve.setPose(pose); // the curve rides the plane
      if (swept && surface) {
        // reveal the surface from 0 up to the sweep angle (capped at a full turn)
        swept.vMax = Math.min(Math.max(theta, 1e-3), TWO_PI);
        surface.rebuild();
      }
    },
  };
}
