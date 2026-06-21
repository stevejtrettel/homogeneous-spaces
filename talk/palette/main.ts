// Palette preview + the canonical talk-demo template.
//
// Run with:  npm run talk palette   (or: npm run dev palette)
//
// It renders every PALETTE hue as the three things talk demos actually draw —
// a point (sphere), a tube (curve), and a translucent surface — on the shared
// warm background, so you can judge the colours in context. Copy this file as
// the starting skeleton for a new talk demo.

import { Vector4 } from 'three';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { createTalkApp, PALETTE, HUES, STYLE } from '../_shared/theme';

// 1. Open a themed app (warm background + light-tuned rig) and a mesh backend.
const { app, mesh } = createTalkApp({ cameraDistance: 6 });

// 2. Pick a geometry + a model (the chart that turns canonical points into the
//    picture). Flat Euclidean space here is just a neutral stage for swatches.
const geom = new Euclidean3();
const model = new EuclideanSpace(geom);
const at = (x: number, y: number, z = 0) => new Vector4(x, y, z, 1);

// 3. Author the scene in canonical coordinates; the model projects it.
const n = HUES.length;
HUES.forEach((hue, i) => {
  const x = (i - (n - 1) / 2) * 1.5;
  const color = PALETTE[hue];

  // a point — a sphere of correct intrinsic size
  app.add(mesh.point(new GeoPoint(at(x, 1.6)), model, { color, radius: 0.32 }));

  // a tube — a curve of constant intrinsic width (a little sine arc)
  const arc = new GeoCurve((t) => at(x, 0.45 + 0.35 * Math.sin(Math.PI * t), 0), 0, 1);
  app.add(mesh.curve(arc, model, { color, width: 0.06 }));

  // a translucent surface — a small sphere
  const r = 0.42;
  const blob = new GeoSurface(
    (u, v) => at(x + r * Math.sin(u) * Math.cos(v), -1.1 + r * Math.cos(u), r * Math.sin(u) * Math.sin(v)),
    0, Math.PI, 0, 2 * Math.PI,
  );
  app.add(mesh.surface(blob, model, { color, opacity: STYLE.surface.opacity, uSegments: 32, vSegments: 48 }));
});

app.start();
