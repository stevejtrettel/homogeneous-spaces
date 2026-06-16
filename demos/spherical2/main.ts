import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { SphereModel } from '../../src/models/spherical/SphereModel';
import { Stereographic } from '../../src/models/spherical/Stereographic';
import { Mercator } from '../../src/models/spherical/Mercator';
import { View } from '../../src/render/View';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// One sphere, three models: the round globe (3D) plus two flat maps. The scene
// is authored in canonical sphere coordinates and switched via a shared View.
const app = new App({ cameraDistance: 3.0 });
const geom = new Spherical2(1); // unit sphere, ρ = 1
const models = {
  'Sphere (3D)': new SphereModel(geom),
  Stereographic: new Stereographic(geom),
  Mercator: new Mercator(geom),
};
const view = new View(models['Sphere (3D)']);
const mesh = new MeshBackend();

// Author in the northern hemisphere, near longitude 0, to stay clear of the
// stereographic south-pole singularity and the Mercator ±π seam / poles.
const deg = Math.PI / 180;
const sph = (lonDeg: number, latDeg: number) => {
  const lon = lonDeg * deg;
  const lat = latDeg * deg;
  const cl = Math.cos(lat);
  return new GeoPoint(new THREE.Vector3(Math.cos(lon) * cl, Math.sin(lon) * cl, Math.sin(lat)));
};

const A = sph(-38, 32);
const B = sph(38, 32);
const C = sph(0, 68);
const tri = [A, B, C];

// Great-circle edges of the spherical triangle + a point at each vertex.
for (let i = 0; i < 3; i++) {
  app.add(mesh.geodesic(new Geodesic(geom, tri[i].p, tri[(i + 1) % 3].p), view, { color: 0x4aa3ff }));
}
app.add(mesh.point(A, view, { color: 0xff5a3c }), { params: true });
app.add(mesh.point(B, view, { color: 0xff5a3c }));
app.add(mesh.point(C, view, { color: 0xffd166 }));

// A geodesic from the (near) north pole down to A, exposed for tweaking.
const nearPole = sph(0, 86);
app.add(mesh.point(nearPole, view, { color: 0x2ecc71 }));
app.add(mesh.geodesic(new Geodesic(geom, nearPole.p, A.p), view, { color: 0x2ecc71, width: 0.04 }), { params: true });

// Reference globe surface (only shown in the 3D model).
const globe = new THREE.Mesh(
  new THREE.SphereGeometry(geom.rho * 0.985, 96, 64),
  new THREE.MeshPhysicalMaterial({ color: 0x16243f, roughness: 0.9, metalness: 0 }),
);
app.scene.add(globe);

function frame(name: keyof typeof models): void {
  const is3D = name === 'Sphere (3D)';
  globe.visible = is3D;
  if (is3D) {
    app.camera.position.set(0, -1.3, 2.7);
    app.controls.target.set(0, 0, 0.2);
  } else if (name === 'Mercator') {
    app.camera.position.set(0, 0.9, 3.4);
    app.controls.target.set(0, 0.9, 0);
  } else {
    app.camera.position.set(0, 0, 3.0);
    app.controls.target.set(0, 0, 0);
  }
  app.controls.update();
}
frame('Sphere (3D)');

const ui = { model: 'Sphere (3D)' as keyof typeof models };
app.params.gui.add(ui, 'model', Object.keys(models)).name('Model').onChange((name: keyof typeof models) => {
  view.model = models[name];
  frame(name);
});

app.start();
