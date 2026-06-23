// A vertical axis and a half-plane rotating around it, in Euclidean space (E³).
//
// The scaffold for a surface of revolution: a single half-plane hinged on the
// axis sweeps around it. Next steps build on this — draw a profile curve in the
// plane, then sweep it into a surface.
//
//   npm run talk sweep

import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { createTalkApp, FAMILIES } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { buildRevolution } from '../_shared/revolution';

const { app, mesh } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(3.4, 2.2, 3.6);
app.controls.target.set(0, 0, 0);
app.controls.update();

const geom = new Euclidean3();
const model = new EuclideanSpace(geom);

// Orient so the geometry's canonical axis (its z) stands vertical in the scene.
const panel = new Panel(geom, model, mesh).orient(-Math.PI / 2, 0, 0);
app.scene.add(panel.group);

// A profile curve in the plane, s ↦ (r, h): a vase that bulges in the middle.
// Swap this for any (r, h) curve.
const profile = (s: number) => ({ r: 0.55 + 0.2 * Math.sin(3 * Math.PI * s) + 0.09 * Math.sin(6 * Math.PI * s), h: -1.2 + 2.4 * s });

const rig = buildRevolution(panel, {
  colors: FAMILIES.euclidean, // green axis, neutral plane, dark-green curve, light surface
  R: 1.3,
  hMin: -1.2,
  hMax: 1.2,
  profile,
  grid: { parallels: 8, meridians: 24 }, // shader grid: parallels (circles) + meridians
});

const ui = { rotate: true, rate: 0.6 };
app.params.gui.add(ui, 'rotate').name('rotate');
app.params.gui.add(ui, 'rate', 0, 2.5, 0.05).name('rate');

let theta = 0;
app.addAnimateCallback((_t, dt) => {
  if (ui.rotate) theta += dt * ui.rate;
  rig.setAngle(theta);
});

app.start();
