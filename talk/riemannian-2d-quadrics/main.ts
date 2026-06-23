// The three 2D Riemannian geometries as their quadrics, each with a polar
// coordinate grid: H² as the HYPERBOLOID (in R³), E² as a flat sheet, S² as the
// sphere. Distinguished axis vertical, viewed 3/4 from above. Static grid +
// origin ball, no moving crosshair. (A Lorentzian version may come later.)
//
//   npm run talk riemannian-2d-quadrics

import { Vector3 } from 'three';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { Euclidean2 } from '../../src/geometry/Euclidean2';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { HyperboloidModel } from '../../src/models/HyperboloidModel';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { SphereModel } from '../../src/models/spherical/SphereModel';
import { createTalkApp, FAMILIES, mixHex, type RevolutionColors } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { polarSurface, squareSurface } from '../../src/constructions';
import { makeGridMaterial, makePolarGridMaterial } from '../../src/render/materials/gridMaterial';

const { app, mesh } = createTalkApp({ cameraDistance: 8 });
app.camera.position.set(0, 3.4, 7.5); // 3/4 view from above, to read the 3D quadrics
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 3.7;
const SIZE = 1.45;
const SPOKES = 12;

const spoke = (c: RevolutionColors): number => mixHex(c.surface, c.curve, 0.8);

interface Lane {
  geom: any;
  model: any;
  colors: RevolutionColors;
  center: Vector3;
  rMax: number;
  dr: number;
  x: number;
  yOffset?: number; // shift the panel vertically (e.g. to centre the hyperboloid bowl)
  orient?: [number, number, number];
  square?: number; // square half-size (Euclidean plane)
  nativeR?: number; // display radius before scaling (default: square ?? 1)
}

function build(lane: Lane): void {
  const panel = new Panel(lane.geom, lane.model, mesh).placeAt(lane.x, lane.yOffset ?? 0);
  if (lane.orient) panel.orient(...lane.orient);
  panel.setScale(SIZE / (lane.nativeR ?? lane.square ?? 1));

  // The polar grid: circles (constant r) + radial spokes (constant θ).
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
    panel.surface(polarSurface(lane.geom, lane.center, lane.rMax), { material: grid, uSegments: 96, vSegments: 128 });
  }

  app.scene.add(panel.group);
}

const hyp = new Hyperbolic2(-1);
const euc = new Euclidean2();
const sph = new Spherical2(1);

// H²: the upward hyperboloid bowl (timelike axis up). Display radius = sinh(rMax);
// the ×0.72 makes it render a bit larger than the others, and yOffset centres it.
const hRMax = 2.0;
const hNativeR = Math.sinh(hRMax) * 0.72;
const hYOffset = -(SIZE / hNativeR) * (1 + Math.cosh(hRMax)) / 2;
build({ geom: hyp, model: new HyperboloidModel(hyp, 0), colors: FAMILIES.hyperbolic, center: hyp.origin(), rMax: hRMax, dr: 0.4, nativeR: hNativeR, yOffset: hYOffset, x: -GAP });
build({ geom: euc, model: new EuclideanPlane(euc), colors: FAMILIES.euclidean, center: euc.origin(), rMax: 1.3, dr: 0.3, square: 1.3, x: 0 });
build({ geom: sph, model: new SphereModel(sph), colors: FAMILIES.spherical, center: sph.origin(), rMax: Math.PI, dr: 0.4, orient: [-Math.PI / 2, 0, 0], x: GAP });

app.start();
