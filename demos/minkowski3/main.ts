import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Minkowski3 } from '../../src/geometry/Minkowski3';
import { MinkowskiInertial3 } from '../../src/models/lorentzian/MinkowskiInertial3';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// Minkowski R^{2,1} in the inertial chart, drawn in R³: time vertical, space
// horizontal. Each event is a real ±45° double light cone (yellow). Plus a
// timelike worldline (red) and a light ray (cyan). Orbit to look around.
const app = new App({ cameraDistance: 7 });
const geom = new Minkowski3();
const model = new MinkowskiInertial3(geom);
const mesh = new MeshBackend();
const at = (x: number, t: number, y: number) => model.unproject(new THREE.Vector3(x, t, y));

// A lattice of light cones.
for (const x of [-1.6, 0, 1.6]) {
  for (const y of [-1.6, 0, 1.6]) {
    for (const t of [-1.6, 0, 1.6]) {
      app.add(mesh.lightcone(new GeoPoint(at(x, t, y)), model, { size: 0.55, vertexRadius: 0.03, opacity: 0.14, segments: 22, color: 0xffe066 }));
    }
  }
}

// Worldlines.
app.add(mesh.geodesic(new Geodesic(geom, at(-1.0, -2.4, 0.6), at(0.8, 2.4, -0.4)), model, { color: 0xff5a3c, width: 0.02 })); // timelike
app.add(mesh.geodesic(new Geodesic(geom, at(-2.4, -2.4, 0), at(2.4, 2.4, 0)), model, { color: 0x66ffff, width: 0.02 })); // null ray

app.camera.position.set(5, 3.5, 6);
app.controls.target.set(0, 0, 0);
app.controls.update();
app.start();
