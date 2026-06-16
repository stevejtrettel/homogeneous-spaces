import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Spherical3 } from '../../src/geometry/Spherical3';
import { Stereographic3 } from '../../src/models/spherical/Stereographic3';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';
import { plane } from '../../src/geometry/surfaces';

// S³ rendered into R³ by stereographic projection: a geodesic tetrahedron whose
// edges (great circles of the 3-sphere) project to circular arcs.
const app = new App({ cameraDistance: 4 });
const geom = new Spherical3(1);
const model = new Stereographic3(geom);
const mesh = new MeshBackend();

// Author near the north pole (w > 0) by unprojecting a small R³ tetrahedron.
const dirs = [
  new THREE.Vector3(1, 1, 1),
  new THREE.Vector3(1, -1, -1),
  new THREE.Vector3(-1, 1, -1),
  new THREE.Vector3(-1, -1, 1),
].map((d) => d.normalize().multiplyScalar(0.9));
const verts = dirs.map((d) => new GeoPoint(model.unproject(d)));

const palette = [0x4aa3ff, 0x6c5ce7, 0x2ecc71, 0xff7a45, 0xffd166, 0x00d2d3];
let e = 0;
for (let i = 0; i < 4; i++) {
  for (let j = i + 1; j < 4; j++) {
    app.add(
      mesh.geodesic(new Geodesic(geom, verts[i].p, verts[j].p), model, { color: palette[e++], width: 0.035 }),
      e === 1 ? { params: true } : undefined,
    );
  }
}
verts.forEach((v, i) => app.add(mesh.point(v, model, { color: 0xff5a3c }), i === 0 ? { params: true } : undefined));

// A totally-geodesic 2-sphere (great S²) through the north-pole region.
const planePt = model.unproject(new THREE.Vector3(0, 0, 0));
app.add(mesh.surface(plane(geom, planePt, new THREE.Vector4(0, 0.3, 1, 0.3), 1.5), model, { color: 0x00d2d3, opacity: 0.28 }));

app.camera.position.set(2.2, 1.6, 2.6);
app.controls.update();
app.start();
