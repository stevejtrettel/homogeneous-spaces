// Building a cylindrical coordinate system in hyperbolic 3-space (Poincaré ball).
// One vertical geodesic axis, a single horizontal plane (⟂ the axis, polar grid)
// and a single vertical plane (containing the axis, equidistant/Fermi grid). After
// ~5 s, OPAQUE copies populate — planes slid up/down the axis and planes rotated
// about it — dividing space into the cylindrical coordinate grid.
//
//   npm run talk cylindrical-coords

import * as THREE from 'three';
import { Vector4 } from 'three';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { cylindrical, axisRotation } from '../../src/geometry/capabilities';
import { createTalkApp, FAMILIES, PALETTE, mixHex } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';

const { app, mesh } = createTalkApp({ cameraDistance: 4.4 });
app.camera.position.set(2.4, 1.7, 3.0);
app.controls.target.set(0, 0, 0);
app.controls.update();

const geom = new Hyperbolic3(-1);
const cyl = cylindrical(geom);
const fam = FAMILIES.hyperbolic;
const faint = mixHex(fam.surface, fam.curve, 0.8);
const O = geom.origin();
const T = new Vector4(0, 1, 0, 0); // axis direction
const N0 = new Vector4(0, 0, 1, 0); // ⟂ the axis
const R = 2.6;

// Fermi coords (s along axis, d ⟂) from the ambient form, to paint the FULL
// plane-disk with the equidistant grid (see hyperbolic-planes demo).
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
function fermiCoord(P: Vector4): [number, number] {
  const m = (a: Vector4, b: Vector4): number => geom.metric(O, a, b);
  return [Math.atanh(clamp(m(P, T) / -m(P, O), -0.999999, 0.999999)), Math.asinh(m(P, N0))];
}

const panel = new Panel(geom, new PoincareBall(geom), mesh).orient(0, 0, Math.PI / 2);
app.scene.add(panel.group);
panel.add(new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 48),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.07, side: THREE.BackSide }),
));
panel.curve(new GeoCurve<Vector4>((t) => cyl.point(0, 0, -R + 2 * R * t), 0, 1), { color: PALETTE.ink, width: 0.02 });

// The two coordinate-plane shapes + their (opaque) grids.
const horizontalShape = new GeoSurface<Vector4>((r, theta) => cyl.point(r, theta, 0), 0, R, 0, 2 * Math.PI);
const verticalShape = new GeoSurface<Vector4>((rho, phi) => {
  const dir = T.clone().multiplyScalar(Math.cos(phi)).add(N0.clone().multiplyScalar(Math.sin(phi)));
  return geom.exp(O, dir.multiplyScalar(rho));
}, 0, R, 0, 2 * Math.PI);
const polarGrid = makeGridMaterial({
  base: fam.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 0.5, color: fam.curve, width: 1.6 }, // circles
    { along: 'v', spacing: (2 * Math.PI) / 12, color: faint, width: 1.5 }, // spokes
  ],
});
const fermiGrid = makeGridMaterial({
  base: fam.surface, opacity: 1,
  axes: [
    { along: 'v', spacing: 0.5, color: fam.curve, width: 1.6 }, // equidistants
    { along: 'u', spacing: 0.5, color: faint, width: 1.5 }, // orthogonal geodesics
  ],
});

function plane(shape: GeoSurface<Vector4>, material: THREE.Material, pose: any, coord?: (p: any) => [number, number]) {
  const m = panel.surface(shape, { material, opacity: 1, color: fam.surface, uSegments: 40, vSegments: 56, coord });
  m.setPose(pose);
  m.visible = false;
  return m;
}

// Height-slid copies of the horizontal plane (constant-h coordinate surfaces).
const heights = Array.from({ length: 11 }, (_, k) => (k - 5) * 0.42);
const horizontals = heights.map((h) => plane(horizontalShape, polarGrid, geom.transvection(O, T, h)));
// Angle-rotated copies of the vertical plane (constant-θ coordinate surfaces).
const angles = Array.from({ length: 10 }, (_, k) => (k * Math.PI) / 10);
const verticals = angles.map((a) => plane(verticalShape, fermiGrid, axisRotation(geom, a), fermiCoord));

// Where a horizontal plane (height h) crosses a vertical plane (angle a) the two
// surfaces intersect in a radial geodesic — a full diameter of the horizontal disk
// at that height, in the vertical plane's direction. A physical tube there marks
// the seam; it shows only once BOTH its parent planes are present.
const spokes = heights.map((h) =>
  angles.map((a) => {
    const tube = panel.curve(
      new GeoCurve<Vector4>((t) => {
        const r = -R + 2 * R * t; // sweep the whole diameter
        return cyl.point(Math.abs(r), r < 0 ? a + Math.PI : a, h);
      }, 0, 1),
      { color: PALETTE.ink, width: 0.011 },
    );
    tube.visible = false;
    return tube;
  }),
);

// The single starting pair (centre height, θ = 0).
horizontals[5].visible = true;
verticals[0].visible = true;

// Reveal order after the pause: outward in height, increasing in angle, interleaved.
const order: THREE.Object3D[] = [];
for (let i = 1; i <= 5; i++) {
  if (horizontals[5 + i]) order.push(horizontals[5 + i]);
  if (horizontals[5 - i]) order.push(horizontals[5 - i]);
  if (verticals[i]) order.push(verticals[i]);
  if (verticals[verticals.length - i]) order.push(verticals[verticals.length - i]);
}

const WAIT = 5;
const STEP = 0.2; // reveal one copy every STEP seconds
app.addAnimateCallback((t) => {
  if (t >= WAIT) {
    const n = Math.floor((t - WAIT) / STEP);
    for (let i = 0; i < Math.min(n, order.length); i++) order[i].visible = true;
  }
  // A spoke is live exactly when both planes it sits between are present.
  for (let i = 0; i < heights.length; i++) {
    for (let j = 0; j < angles.length; j++) {
      spokes[i][j].visible = horizontals[i].visible && verticals[j].visible;
    }
  }
});

app.start();
