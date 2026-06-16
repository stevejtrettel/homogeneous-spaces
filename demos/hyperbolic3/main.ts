import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { KleinBall } from '../../src/models/hyperbolic/KleinBall';
import { UpperHalfSpace } from '../../src/models/hyperbolic/UpperHalfSpace';
import { View } from '../../src/render/View';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';
import { plane } from '../../src/geometry/surfaces';

// H³ with three models. A geodesic tetrahedron authored once in canonical
// coordinates, switchable between the Poincaré ball, Klein ball and upper
// half-space.
const app = new App({ cameraDistance: 3.2 });
const geom = new Hyperbolic3(-1);
const models = {
  'Poincaré ball': new PoincareBall(geom),
  'Klein ball': new KleinBall(geom),
  'Upper half-space': new UpperHalfSpace(geom),
};
const view = new View(models['Poincaré ball']);
const mesh = new MeshBackend();

// Tetrahedron vertices authored in ball coordinates (radius 0.66).
const ball = models['Poincaré ball'];
const dirs = [
  new THREE.Vector3(1, 1, 1),
  new THREE.Vector3(1, -1, -1),
  new THREE.Vector3(-1, 1, -1),
  new THREE.Vector3(-1, -1, 1),
].map((d) => d.normalize().multiplyScalar(0.66));
const verts = dirs.map((d) => new GeoPoint(ball.unproject(d)));

// All six edges as geodesics, a point at each vertex.
const palette = [0x4aa3ff, 0x6c5ce7, 0x2ecc71, 0xff7a45, 0xffd166, 0x00d2d3];
let e = 0;
for (let i = 0; i < 4; i++) {
  for (let j = i + 1; j < 4; j++) {
    const opts = { color: palette[e++], width: 0.035 };
    app.add(mesh.geodesic(new Geodesic(geom, verts[i].p, verts[j].p), view, opts), e === 1 ? { params: true } : undefined);
  }
}
verts.forEach((v, i) => app.add(mesh.point(v, view, { color: 0xff5a3c }), i === 0 ? { params: true } : undefined));

// A totally-geodesic plane (point + normal): a spherical cap in the ball, a flat
// disk in Klein, a hemisphere in upper half-space.
const planePt = ball.unproject(new THREE.Vector3(0.1, 0.05, 0.15));
app.add(mesh.surface(plane(geom, planePt, new THREE.Vector4(0.3, 0.2, 1, 0), 1.6), view, { color: 0x00d2d3, opacity: 0.3 }));

// Chrome: boundary sphere (ball / klein) vs. boundary plane (upper half-space).
const boundarySphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 48, 32),
  new THREE.MeshBasicMaterial({ color: 0x3a4a6a, wireframe: true, transparent: true, opacity: 0.12 }),
);
const ground = new THREE.GridHelper(8, 16, 0x33405a, 0x1c2436);
ground.rotation.x = Math.PI / 2; // grid into the z = 0 boundary plane
app.scene.add(boundarySphere, ground);

function frame(name: keyof typeof models): void {
  const isUHP = name === 'Upper half-space';
  boundarySphere.visible = !isUHP;
  ground.visible = isUHP;
  if (isUHP) {
    app.camera.position.set(0, -4.2, 2.6);
    app.controls.target.set(0, 0, 0.9);
  } else {
    app.camera.position.set(1.7, 1.2, 2.2);
    app.controls.target.set(0, 0, 0);
  }
  app.controls.update();
}
frame('Poincaré ball');

const ui = { model: 'Poincaré ball' as keyof typeof models };
app.params.gui.add(ui, 'model', Object.keys(models)).name('Model').onChange((name: keyof typeof models) => {
  view.model = models[name];
  frame(name);
});

app.start();
