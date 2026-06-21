// A geodesic and its Fermi coordinate net, side by side in the three constant-
// curvature planes: H² (left), E² (middle), S² (right).
//
// Each panel is the plain object — a disk, a square, a sphere — with a shader
// grid keyed on the Fermi coordinate (s, d) relative to a geodesic: equidistant
// curves (constant d) plus orthogonal geodesics (constant s). The geodesic and a
// couple of equidistants are promoted to bold tubes. No special shapes — the
// surface is always the plain object; only the texture changes.
//
//   npm run talk equidistants

import { Vector3 } from 'three';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { Euclidean2 } from '../../src/geometry/Euclidean2';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { SphereModel } from '../../src/models/spherical/SphereModel';
import { createTalkApp, PALETTE, FAMILIES, mixHex, type RevolutionColors } from '../_shared/theme';
import { Panel, contactShadow } from '../_shared/panel';
import { geodesicSegment, fermiCoordFn, fermiSetup, fermiPoint } from '../_shared/constructions';
import { polarSurface, squareSurface } from '../_shared/coordSurfaces';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { buildCrosshair, pointMarker, type Crosshair } from '../_shared/crosshair';

const { app, mesh } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(0, 0.3, 7);
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 3.7; // wide spread, to fill a wide slide
const SIZE = 1.45; // common display radius for all three objects

interface Lane {
  geom: any;
  model: any;
  colors: RevolutionColors;
  p0: Vector3;
  t0: Vector3;
  sExtent: number; // arc-length extent of the highlighted geodesic / equidistants
  dd: number; // spacing of equidistant curves (constant d)
  ds: number; // spacing of orthogonal geodesics (constant s)
  dExtent: number; // how far the orthogonal-geodesic / d-axis reaches each side
  path: (t: number) => [number, number]; // animated (s, d) of the crosshair point
  x: number;
  rMax?: number; // disk/sphere polar radius (whole object); omit for a square
  square?: number; // square half-size (Euclidean plane)
  orient?: [number, number, number];
  sCross?: number; // crosshair equidistant curve's s-extent (default: sExtent)
  lineScale?: number; // multiply tube widths (raise on H², where scaleAt thins tubes)
  shadow: number;
}

// The orthogonal (constant-s) grid lines: clearly dark, a bit under the equidistants.
const orthoColor = (c: RevolutionColors): number => mixHex(c.surface, c.curve, 0.8);

const crosshairs: { ch: Crosshair; path: (t: number) => [number, number] }[] = [];

function build(lane: Lane): void {
  const panel = new Panel(lane.geom, lane.model, mesh).placeAt(lane.x);
  if (lane.orient) panel.orient(...lane.orient);
  // Normalise every object to the same display radius (disk/sphere render ~1;
  // the square renders to its half-size).
  panel.setScale(SIZE / (lane.square ?? 1));
  const ls = lane.lineScale ?? 1;

  // The plain object (disk / sphere via polar, or a square), with the grid keyed
  // on the Fermi coordinate (s, d): equidistants (constant d) + orthogonals (s).
  const surface = lane.square !== undefined
    ? squareSurface(lane.geom, lane.p0, lane.square)
    : polarSurface(lane.geom, lane.p0, lane.rMax!);
  const grid = makeGridMaterial({
    base: lane.colors.surface,
    opacity: 1,
    axes: [
      { along: 'v', spacing: lane.dd, color: lane.colors.curve, width: 1.5 }, // equidistants (d)
      { along: 'u', spacing: lane.ds, color: orthoColor(lane.colors), width: 1.5 }, // orthogonals (s) — bolder
    ],
  });
  panel.surface(surface, {
    material: grid,
    coord: fermiCoordFn(lane.geom, lane.p0, lane.t0),
    uSegments: 96,
    vSegments: 96,
  });

  // The central geodesic stays, bold in the geometry colour.
  const sMin = -lane.sExtent, sMax = lane.sExtent;
  panel.curve(geodesicSegment(lane.geom, lane.p0, lane.t0, sMin, sMax), { color: lane.colors.axis, width: 0.024 * ls });

  // A coordinate crosshair (slate): an equidistant curve (constant d) + an
  // orthogonal geodesic (constant s) + a point at their intersection, animated.
  // The equidistant curve's reach along the geodesic (s) is bounded by sCross.
  const sCross = lane.sCross ?? lane.sExtent;
  const setup = fermiSetup(lane.geom, lane.p0, lane.t0);
  const ch = buildCrosshair(panel as Panel<Vector3>, {
    pt: (s, d) => fermiPoint(lane.geom, lane.p0, setup, s, d),
    aRange: [-sCross, sCross], // the constant-d (equidistant) curve sweeps s
    bRange: [-lane.dExtent, lane.dExtent], // the constant-s (orthogonal geodesic) sweeps d
    color: PALETTE.slateDark,
    width: 0.018 * ls, // the equidistant (constant-d, sweeps s)
    widthA: 0.024 * ls, // the orthogonal geodesic (constant-s, sweeps d) — slightly bolder
    pointRadius: 0.05 * ls,
  });
  crosshairs.push({ ch, path: lane.path });

  // A small ball at the origin (s = d = 0) on the geodesic.
  pointMarker(panel as Panel<Vector3>, lane.p0, PALETTE.ink, 0.06 * ls);

  app.scene.add(panel.group);
  const sh = contactShadow(lane.shadow);
  sh.position.set(lane.x, -0.18, -0.05);
  app.scene.add(sh);
}

const hyp = new Hyperbolic2(-1);
const euc = new Euclidean2();
const sph = new Spherical2(1);

// H²: the whole disk. E²: a square. S²: the whole sphere. Same plain objects as
// the circles demo — only the grid texture (s, d vs r, θ) differs. Each crosshair
// point traces a Lissajous path in (s, d).
build({ geom: hyp, model: new PoincareDisk(hyp), colors: FAMILIES.hyperbolic, p0: hyp.origin(), t0: new Vector3(0, 0, 1), sExtent: 6, dd: 0.4, ds: 0.5, dExtent: 3.0, sCross: 2.5, lineScale: 1.9, path: (t) => [1.4 * Math.sin(0.55 * t), 1.4 * Math.sin(0.8 * t)], rMax: 6.0, x: -GAP, shadow: 1.0 });
build({ geom: euc, model: new EuclideanPlane(euc), colors: FAMILIES.euclidean, p0: euc.origin(), t0: new Vector3(0, 1, 0), sExtent: 1.3, dd: 0.26, ds: 0.26, dExtent: 1.3, path: (t) => [0.9 * Math.sin(0.6 * t), 0.9 * Math.sin(0.9 * t)], square: 1.3, x: 0, shadow: 1.15 });
build({ geom: sph, model: new SphereModel(sph), colors: FAMILIES.spherical, p0: new Vector3(0, 0, 1), t0: new Vector3(0, 1, 0), sExtent: Math.PI, dd: 0.3, ds: 0.4, dExtent: Math.PI / 2, path: (t) => [2.0 * Math.sin(0.5 * t), 1.0 * Math.sin(0.85 * t)], rMax: Math.PI, x: GAP, shadow: 1.05 });

app.addAnimateCallback((t) => {
  for (const { ch, path } of crosshairs) ch.update(...path(t));
});

app.start();
