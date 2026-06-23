// A surface of revolution in hyperbolic 3-space, drawn in the Poincaré ball: a
// geodesic axis, a half-plane hinged on it that sweeps around, a profile curve on
// the plane, and the surface it sweeps out — same construction as the Euclidean
// `sweep` demo, now in H³.
//
//   npm run talk revolution-ball

import * as THREE from 'three';
import { Vector4 } from 'three';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { createTalkApp, FAMILIES, PALETTE } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { buildRevolution } from '../_shared/revolution';

const { app, mesh } = createTalkApp({ cameraDistance: 3.4 });
app.camera.position.set(2.1, 1.5, 2.6);
app.controls.target.set(0, 0, 0);
app.controls.update();

const geom = new Hyperbolic3(-1);
const model = new PoincareBall(geom);

// Orient so the geometry's canonical axis (a geodesic through the centre, which
// the Poincaré ball maps to the horizontal render-x diameter) stands vertical.
const panel = new Panel(geom, model, mesh).orient(0, 0, Math.PI / 2);
app.scene.add(panel.group);

// The boundary sphere of the Poincaré ball, faint.
const boundary = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 48),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.07, side: THREE.BackSide }),
);
panel.add(boundary);

// A wiggly profile in (r, h) = (hyperbolic distance from axis, distance along it).
const profile = (s: number) => ({ r: 0.55 + 0.22 * Math.sin(3 * Math.PI * s) + 0.1 * Math.sin(6 * Math.PI * s), h: -1.3 + 2.6 * s });

// A hyperbolic translation perpendicular to the axis: it moves the whole figure
// off-centre, so the axis (a diameter) becomes a circular arc meeting the
// boundary orthogonally — the characteristic hyperbolic look.
const offset = geom.transvection(geom.origin(), new Vector4(0, 0, 1, 0), 0.8);

const rig = buildRevolution(panel, {
  colors: FAMILIES.hyperbolic,
  R: 1.5,
  hMin: -1.4,
  hMax: 1.4,
  axisOverhang: 1.8, // run the axis geodesic well past the surface, toward the boundary
  profile,
  grid: { parallels: 8, meridians: 24 },
  isometry: offset,
});

let theta = 0;
app.addAnimateCallback((_t, dt) => {
  theta += dt * 0.5;
  rig.setAngle(theta);
});

app.start();
