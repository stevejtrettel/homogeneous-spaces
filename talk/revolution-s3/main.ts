// A surface of revolution in the 3-sphere, drawn in stereographic projection.
// The revolution axis is a great circle — which stereographically is the UNIT
// CIRCLE in the render plane; the half-plane hinged on it is a hemisphere whose
// boundary is that circle. Spinning it around the circle sweeps through all of
// S³, carrying a profile curve into a surface of revolution.
//
//   npm run talk revolution-s3

import { Spherical3 } from '../../src/geometry/Spherical3';
import { Stereographic3 } from '../../src/models/spherical/Stereographic3';
import { createTalkApp, FAMILIES } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { buildRevolution } from '../_shared/revolution';

const { app, mesh } = createTalkApp({ cameraDistance: 4.5 });
app.camera.position.set(2.6, 2.0, 3.0);
app.controls.target.set(0, 0, 0);
app.controls.update();

const geom = new Spherical3(1);
const model = new Stereographic3(geom);

// No orient needed: the axis great circle is already the unit circle in the
// render xy-plane.
const panel = new Panel(geom, model, mesh);
app.scene.add(panel.group);

// Profile in (r, h) = (distance from the axis circle, position around it): a wavy
// segment along a short arc of the circle (NOT all the way around), revolved.
// A wiggly profile kept close to the axis (small r) so its swept image stays
// compact but fun.
const profile = (s: number) => ({ r: 0.3 + 0.13 * Math.sin(3 * Math.PI * s) + 0.05 * Math.sin(6 * Math.PI * s), h: -1.4 + 2.8 * s });

const rig = buildRevolution(panel, {
  colors: FAMILIES.spherical,
  R: 1.45, // hemisphere extent (max distance from the axis ≈ π/2)
  hMin: -1.4,
  hMax: 1.4, // the plane/profile occupy a short arc...
  axisRange: [0, 2 * Math.PI], // ...but the drawn axis is the whole unit circle
  profile,
  grid: { parallels: 7, meridians: 24 },
});

let theta = 0;
app.addAnimateCallback((_t, dt) => {
  theta += dt * 0.5;
  rig.setAngle(theta);
});

app.start();
