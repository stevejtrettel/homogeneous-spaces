import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';
import { plane } from '../../src/geometry/surfaces';

// The flat 3D baseline: a cube drawn from straight geodesics with uniform-size
// vertices (scaleAt = 1).
const app = new App({ cameraDistance: 5 });
const geom = new Euclidean3();
const model = new EuclideanSpace(geom);
const mesh = new MeshBackend();

const at = (x: number, y: number, z: number) => new GeoPoint(new THREE.Vector4(x, y, z, 1));
const corners = [
  at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1),
  at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1),
];
const edges: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0], // bottom
  [4, 5], [5, 6], [6, 7], [7, 4], // top
  [0, 4], [1, 5], [2, 6], [3, 7], // verticals
];
edges.forEach(([a, b], i) => {
  app.add(
    mesh.geodesic(new Geodesic(geom, corners[a].p, corners[b].p), model, { color: 0x4aa3ff, width: 0.03 }),
    i === 0 ? { params: true } : undefined,
  );
});
corners.forEach((c, i) => app.add(mesh.point(c, model, { color: 0xff5a3c, radius: 0.09 }), i === 0 ? { params: true } : undefined));

// A flat plane (point + normal) slicing through the cube.
app.add(mesh.surface(plane(geom, new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0.25, 1, 0.1, 0), 1.7), model, { color: 0x00d2d3, opacity: 0.25 }));

app.camera.position.set(3, 2.4, 4);
app.controls.update();
app.start();
