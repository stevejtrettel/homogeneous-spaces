import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { KleinDisk } from '../../src/models/hyperbolic/KleinDisk';
import { UpperHalfPlane } from '../../src/models/hyperbolic/UpperHalfPlane';
import { View } from '../../src/render/View';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// One geometry, three models, one shared (reactive) view. Switching the view's
// model rebuilds every mesh at once through the dependency DAG.
const app = new App({ cameraDistance: 3.0 });
const geom = new Hyperbolic2(-1);
const models = {
  'Poincaré disk': new PoincareDisk(geom),
  'Klein disk': new KleinDisk(geom),
  'Upper half-plane': new UpperHalfPlane(geom),
};
const view = new View(models['Poincaré disk']);
const mesh = new MeshBackend();

// The scene is authored ONCE in canonical (model-independent) coordinates.
// We pick nice values in the Poincaré disk purely as a convenient chart.
const authorChart = models['Poincaré disk'];
const at = (x: number, y: number) => new GeoPoint(authorChart.unproject(new THREE.Vector3(x, y, 0)));

const center = at(0, 0);
const N = 6;
const R = 0.72;
const ring: GeoPoint[] = [];
for (let i = 0; i < N; i++) {
  const a = (i / N) * Math.PI * 2;
  ring.push(at(R * Math.cos(a), R * Math.sin(a)));
}

// Geodesics (hexagon edges + spokes) and points — all driven by the shared view.
for (let i = 0; i < N; i++) {
  app.add(mesh.geodesic(new Geodesic(geom, ring[i].p, ring[(i + 1) % N].p), view, { color: 0x4aa3ff }));
  app.add(mesh.geodesic(new Geodesic(geom, center.p, ring[i].p), view, { color: 0x6c5ce7 }));
}
app.add(mesh.point(center, view, { color: 0xffd166 }), { params: true });
for (const pt of ring) app.add(mesh.point(pt, view, { color: 0xff5a3c }));
app.add(
  mesh.geodesic(new Geodesic(geom, ring[0].p, ring[3].p), view, { color: 0x2ecc71, width: 0.05 }),
  { params: true },
);

// --- Per-model chrome: disk boundary vs. real-axis horizon, plus framing. ---
const diskChrome = new THREE.Group();
diskChrome.add(new THREE.Mesh(
  new THREE.TorusGeometry(1, 0.006, 12, 200),
  new THREE.MeshBasicMaterial({ color: 0x33405a }),
));
const backdrop = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.MeshBasicMaterial({ color: 0x0e1320 }));
backdrop.position.z = -0.02;
diskChrome.add(backdrop);

const uhpChrome = new THREE.Group();
uhpChrome.add(new THREE.Mesh(
  new THREE.BoxGeometry(40, 0.012, 0.012),
  new THREE.MeshBasicMaterial({ color: 0x33405a }),
));
app.scene.add(diskChrome, uhpChrome);

function frame(name: keyof typeof models): void {
  const isUHP = name === 'Upper half-plane';
  diskChrome.visible = !isUHP;
  uhpChrome.visible = isUHP;
  const target = isUHP ? new THREE.Vector3(0, 1.1, 0) : new THREE.Vector3(0, 0, 0);
  app.camera.position.set(target.x, target.y, isUHP ? 3.8 : 3.0);
  app.controls.target.copy(target);
  app.controls.update();
}
frame('Poincaré disk');

// Model switcher.
const ui = { model: 'Poincaré disk' as keyof typeof models };
app.params.gui.add(ui, 'model', Object.keys(models)).name('Model').onChange((name: keyof typeof models) => {
  view.model = models[name]; // reactive: cascades rebuild to every mesh
  frame(name);
});

app.start();
