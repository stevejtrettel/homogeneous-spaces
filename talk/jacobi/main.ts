// A thin spray of geodesics from a point, side by side in the three
// constant-curvature planes: H² (left), E² (middle), S² (right).
//
// The geodesics grow outward from the source together, then reset. How the thin
// bundle spreads is the geodesic-deviation (Jacobi) picture: it fans linearly in
// the plane, faster in the Poincaré disk, and spreads then reconverges on the
// sphere.
//
//   npm run talk jacobi

import { Vector3 } from 'three';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { Euclidean2 } from '../../src/geometry/Euclidean2';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { SphereModel } from '../../src/models/spherical/SphereModel';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { createTalkApp, PALETTE } from '../_shared/theme';
import { Panel, mountPanel, globeStage, diskStage, squareStage } from '../../src/render/Panel';
import { geodesicSpray, type GeodesicRay } from '../../src/constructions';
import { growPhase } from '../_shared/highlight';

const { app, mesh } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(0, 0.3, 7);
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 2.7;
const COUNT = 11; // rays in the spray
const HALF = (24 * Math.PI) / 180; // half-angle of the fan
const RAY_WIDTH = 0.018;
const SEGMENTS = 80;

const rays: GeodesicRay[] = [];
const tubes: { rebuild(): void }[] = [];

// Each geometry: a source point p0 and a fan direction t0. The spray fans
// upward; the source is marked with a dark dot.
function addSpray(
  panel: Panel<Vector3>, color: number, p0: Vector3, t0: Vector3, length: number,
  stage: import('three').Object3D, shadowRadius: number,
): void {
  for (const ray of geodesicSpray(panel.geom, p0, t0, HALF, COUNT, length)) {
    rays.push(ray);
    tubes.push(panel.curve(ray, { color, width: RAY_WIDTH, segments: SEGMENTS }));
  }
  panel.point(new GeoPoint(p0), { color: PALETTE.ink, radius: 0.05 });
  mountPanel(app.scene, panel, { stage, shadowRadius });
}

// H² — Poincaré disk, blue. Source OFFSET below centre, so the geodesics fan up
// as curved hyperbolic arcs (the central one, through the centre, stays straight).
const hyp = new Hyperbolic2(-1);
const hModel = new PoincareDisk(hyp);
const hP0 = hModel.unproject(new Vector3(0, -0.5, 0));
addSpray(
  new Panel(hyp, hModel, mesh).placeAt(-GAP),
  PALETTE.blue, hP0, hyp.log(hP0, hyp.origin()), 2.6,
  diskStage(1.0, PALETTE.surface, PALETTE.slate), 1.0,
);

// E² — plane, green. Straight rays fanning up from a source near the bottom.
const euc = new Euclidean2();
addSpray(
  new Panel(euc, new EuclideanPlane(euc), mesh).placeAt(0),
  PALETTE.green, new Vector3(0, -0.7, 1), new Vector3(0, 1, 0), 1.8,
  squareStage(2.2, PALETTE.surface, PALETTE.slate), 1.15,
);

// S² — globe, red. Great-circle rays from a lower-front source, fanning up over
// the globe; they spread then begin to reconverge toward the antipode.
const sph = new Spherical2(1);
const sP0 = new Vector3(0, -0.6, 0.8);
addSpray(
  new Panel(sph, new SphereModel(sph), mesh).placeAt(GAP),
  PALETTE.red, sP0, sph.log(sP0, new Vector3(0, 0.6, 0.8)), 2.2,
  globeStage(0.97, PALETTE.surface), 1.05,
);

// Animation: the whole spray grows out from the source, holds, then resets.
const ui = { grow: true, growTime: 2.5, hold: 0.7 };
app.params.gui.add(ui, 'grow').name('grow out');
app.params.gui.add(ui, 'growTime', 0.5, 5, 0.1).name('grow time (s)');
app.params.gui.add(ui, 'hold', 0, 2, 0.1).name('hold (s)');

let lastF = -1;
app.addAnimateCallback((time) => {
  const f = ui.grow ? growPhase(time, ui.growTime, ui.hold) : 1;
  if (f === lastF) return;
  lastF = f;
  for (const ray of rays) ray.extent = ray.length * f;
  for (const tube of tubes) tube.rebuild();
});

app.start();
