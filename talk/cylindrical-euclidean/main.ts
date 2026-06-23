// Cylindrical coordinates in EUCLIDEAN 3-space — the flat cousin of cylindrical-coords.
// A vertical axis, a HORIZONTAL plane (⟂ the axis) carrying concentric circles, and a
// VERTICAL half-plane (containing the axis) carrying straight lines parallel to the axis.
//
// The motion loops: the horizontal plane slides up/down through one full sine period,
// then the half-plane rotates one full turn about the axis, then repeat.
//
//   npm run talk cylindrical-euclidean

import { Vector4 } from 'three';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { cylindrical, axisRotation } from '../../src/geometry/capabilities';
import { createTalkApp, FAMILIES, PALETTE, mixHex, TWO_PI } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';

const { app, mesh } = createTalkApp({ cameraDistance: 4.4 });
app.camera.position.set(2.7, 1.8, 3.3);
app.controls.target.set(0, 0, 0);
app.controls.update();

const geom = new Euclidean3();
const cyl = cylindrical<Vector4>(geom);
const fam = FAMILIES.euclidean;
const faint = mixHex(fam.surface, fam.curve, 0.8);
const O = geom.origin();
const T = new Vector4(0, 0, 1, 0); // the axis direction (h runs along +z in cyl coords)

const R = 1.5; // plane radius (distance from the axis)
const H = 1.3; // vertical half-plane half-height
const AMP = 1.0; // slide amplitude

// cyl.point puts the axis along z; stand it up (z → world y) so the axis is vertical.
const panel = new Panel<Vector4>(geom, new EuclideanSpace(geom), mesh).orient(-Math.PI / 2, 0, 0);
app.scene.add(panel.group);

// The vertical geodesic axis, poking a little past the planes.
panel.curve(new GeoCurve<Vector4>((t) => cyl.point(0, 0, -H - 0.4 + (2 * H + 0.8) * t), 0, 1),
  { color: PALETTE.ink, width: 0.018 });

// HORIZONTAL plane ⟂ the axis: concentric circles (constant r) + faint radial spokes.
const horizShape = new GeoSurface<Vector4>((r, theta) => cyl.point(r, theta, 0), 0, R, 0, TWO_PI);
const horiz = panel.surface(horizShape, {
  color: fam.surface, opacity: 1, uSegments: 48, vSegments: 72,
  material: makeGridMaterial({
    base: fam.surface, opacity: 1,
    axes: [
      { along: 'u', spacing: 0.4, color: fam.curve, width: 1.8 }, // circles (constant r)
      { along: 'v', spacing: TWO_PI / 12, color: faint, width: 1.4 }, // spokes (constant θ)
    ],
  }),
});

// VERTICAL half-plane containing the axis: straight lines parallel to the axis
// (constant r) + faint horizontal rungs (constant h).
const vertShape = new GeoSurface<Vector4>((r, h) => cyl.point(r, 0, h), 0, R, -H, H);
const vert = panel.surface(vertShape, {
  color: fam.surface, opacity: 1, uSegments: 48, vSegments: 48,
  material: makeGridMaterial({
    base: fam.surface, opacity: 1,
    axes: [
      { along: 'u', spacing: 0.4, color: fam.curve, width: 1.8 }, // lines parallel to the axis (constant r)
      { along: 'v', spacing: 0.4, color: faint, width: 1.4 }, // rungs (constant h)
    ],
  }),
});

// ---- the motion loop -------------------------------------------------------
const T_SLIDE = 4.5; // seconds: the horizontal plane slides up/down one sine period
const T_ROT = 5.0; // seconds: the half-plane rotates one full turn
const CYCLE = T_SLIDE + T_ROT;

app.addAnimateCallback((t) => {
  const tau = t % CYCLE;
  let h = 0;
  let theta = 0;
  if (tau < T_SLIDE) {
    h = AMP * Math.sin(TWO_PI * (tau / T_SLIDE)); // one full period: 0 → +AMP → 0 → −AMP → 0
  } else {
    theta = TWO_PI * ((tau - T_SLIDE) / T_ROT); // one full turn
  }
  horiz.setPose(geom.transvection(O, T, h)); // slide along the axis
  vert.setPose(axisRotation(geom, theta)); // rotate about the axis
});

app.start();
