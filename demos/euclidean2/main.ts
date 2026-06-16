import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Euclidean2 } from '../../src/geometry/Euclidean2';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// The flat k = 0 baseline: straight geodesics, uniform point size (scaleAt = 1).
const app = new App({ cameraDistance: 4.2 });
const geom = new Euclidean2();
const model = new EuclideanPlane(geom);
const mesh = new MeshBackend();

const at = (x: number, y: number) => new GeoPoint(new THREE.Vector3(x, y, 1));

// A square with its diagonals, plus a couple of parallel geodesics.
const square = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
for (let i = 0; i < 4; i++) {
  app.add(mesh.geodesic(new Geodesic(geom, square[i].p, square[(i + 1) % 4].p), model, { color: 0x4aa3ff, width: 0.03 }));
}
app.add(mesh.geodesic(new Geodesic(geom, square[0].p, square[2].p), model, { color: 0x6c5ce7, width: 0.03 }), { params: true });
app.add(mesh.geodesic(new Geodesic(geom, square[1].p, square[3].p), model, { color: 0x6c5ce7, width: 0.03 }));
app.add(mesh.geodesic(new Geodesic(geom, at(-1.6, 1.5).p, at(1.6, 1.5).p), model, { color: 0x2ecc71, width: 0.03 }));
app.add(mesh.geodesic(new Geodesic(geom, at(-1.6, -1.5).p, at(1.6, -1.5).p), model, { color: 0x2ecc71, width: 0.03 }));

for (const pt of square) app.add(mesh.point(pt, model, { color: 0xff5a3c, radius: 0.1 }));
app.add(mesh.point(at(0, 0), model, { color: 0xffd166, radius: 0.1 }), { params: true });

app.start();
