// Geodesic circles, side by side in the three constant-curvature planes: H²
// (left), E² (middle), S² (right).
//
// Each panel is a geodesic-POLAR surface (param = (r, θ)) carrying a shader
// metric grid: concentric geodesic circles (constant r) plus faint radial spokes
// (constant θ). A couple of circles and rays are promoted to bold tubes. The
// same polar surface is a Poincaré disk, a Euclidean disk, and a spherical cap.
//
//   npm run talk circles

import { Vector3 } from 'three';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { Euclidean2 } from '../../src/geometry/Euclidean2';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { SphereModel } from '../../src/models/spherical/SphereModel';
import { tangentFrame } from '../../src/geometry/frames';
import { createTalkApp, PALETTE, FAMILIES, mixHex, type RevolutionColors } from '../_shared/theme';
import { Panel, contactShadow } from '../_shared/panel';
import { polarPoint } from '../_shared/constructions';
import { polarSurface, squareSurface } from '../_shared/coordSurfaces';
import { makeGridMaterial, makePolarGridMaterial } from '../_shared/gridMaterial';
import { buildCrosshair, pointMarker, type Crosshair } from '../_shared/crosshair';

const { app, mesh } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(0, 0.3, 7);
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 3.7; // wide spread, to fill a wide slide
const SIZE = 1.45; // common display radius for all three objects
const SPOKES = 12; // radial spokes (faint)

// The radial-spoke colour: a bit lighter than the circles, but still clearly dark.
const spoke = (c: RevolutionColors): number => mixHex(c.surface, c.curve, 0.8);

const crosshairs: { ch: Crosshair; path: (t: number) => [number, number] }[] = [];

interface Lane {
  geom: any;
  model: any;
  colors: RevolutionColors;
  center: Vector3;
  rMax: number;
  dr: number;
  rRay: number; // length of the crosshair's radial ray (a-range)
  path: (t: number) => [number, number]; // animated (r, θ) of the crosshair point
  x: number;
  orient?: [number, number, number];
  /** Render as a square patch of this half-size (the Euclidean plane), not a disk. */
  square?: number;
  lineScale?: number; // multiply tube widths (raise on H², where scaleAt thins tubes)
  shadow: number;
}

function build(lane: Lane): void {
  const panel = new Panel(lane.geom, lane.model, mesh).placeAt(lane.x);
  if (lane.orient) panel.orient(...lane.orient);
  // Normalise every object to the same display radius (disk/sphere render ~1;
  // the square renders to its half-size).
  panel.setScale(SIZE / (lane.square ?? 1));
  const ls = lane.lineScale ?? 1;

  // The WHOLE object as one grid-shaded surface: the full Poincaré disk, the full
  // sphere (geodesic-polar) — or a SQUARE patch for the Euclidean plane. The grid
  // is circles (constant r) + faint radial spokes (constant θ) either way. No
  // separate backing; the object is opaque.
  if (lane.square !== undefined) {
    const grid = makePolarGridMaterial({
      base: lane.colors.surface,
      opacity: 1,
      rings: { spacing: lane.dr, color: lane.colors.curve, width: 1.6 },
      spokes: { count: SPOKES, color: spoke(lane.colors), width: 1.5 },
    });
    panel.surface(squareSurface(lane.geom, lane.center, lane.square), { material: grid, uSegments: 96, vSegments: 96 });
  } else {
    const grid = makeGridMaterial({
      base: lane.colors.surface,
      opacity: 1,
      axes: [
        { along: 'u', spacing: lane.dr, color: lane.colors.curve, width: 1.6 }, // circles
        { along: 'v', spacing: (2 * Math.PI) / SPOKES, color: spoke(lane.colors), width: 1.5 }, // spokes
      ],
    });
    panel.surface(polarSurface(lane.geom, lane.center, lane.rMax), { material: grid, uSegments: 64, vSegments: 128 });
  }

  // A coordinate crosshair (slate): a circle (constant r) + a radial ray
  // (constant θ) + a point at their intersection, animated to trace (r, θ).
  const [e1, e2] = tangentFrame(lane.geom, lane.center);
  const ch = buildCrosshair(panel as Panel<Vector3>, {
    pt: (r, theta) => polarPoint(lane.geom, lane.center, e1, e2, r, theta),
    aRange: [0, lane.rRay], // the ray (constant θ) sweeps r
    bRange: [0, 2 * Math.PI], // the circle (constant r) sweeps θ
    color: PALETTE.slateDark,
    width: 0.018 * ls,
    pointRadius: 0.05 * ls,
  });
  crosshairs.push({ ch, path: lane.path });

  // A small ball at the origin (r = 0) of the coordinate system.
  pointMarker(panel as Panel<Vector3>, lane.center, PALETTE.ink, 0.06 * ls);

  app.scene.add(panel.group);
  const sh = contactShadow(lane.shadow);
  sh.position.set(lane.x, -0.18, -0.05);
  app.scene.add(sh);
}

const hyp = new Hyperbolic2(-1);
const euc = new Euclidean2();
const sph = new Spherical2(1);

// H²: the whole Poincaré disk. E²: a square. S²: the whole sphere. The crosshair
// point orbits: the ray rotates (θ = ½t) while the circle pulses (r oscillates).
build({ geom: hyp, model: new PoincareDisk(hyp), colors: FAMILIES.hyperbolic, center: hyp.origin(), rMax: 6.0, dr: 0.5, rRay: 3.0, lineScale: 1.9, path: (t) => [1.3 + 0.8 * Math.sin(0.8 * t), 0.5 * t], x: -GAP, shadow: 1.0 });
build({ geom: euc, model: new EuclideanPlane(euc), colors: FAMILIES.euclidean, center: euc.origin(), rMax: 1.3, dr: 0.3, rRay: 1.3, path: (t) => [0.6 + 0.4 * Math.sin(0.8 * t), 0.5 * t], x: 0, square: 1.3, shadow: 1.1 });
// North pole faces the camera (no orient), so the latitudes read as concentric
// circles like the disk and plane.
build({ geom: sph, model: new SphereModel(sph), colors: FAMILIES.spherical, center: sph.origin(), rMax: Math.PI, dr: 0.4, rRay: 1.6, path: (t) => [1.0 + 0.5 * Math.sin(0.8 * t), 0.5 * t], x: GAP, shadow: 1.05 });

app.addAnimateCallback((t) => {
  for (const { ch, path } of crosshairs) ch.update(...path(t));
});

app.start();
