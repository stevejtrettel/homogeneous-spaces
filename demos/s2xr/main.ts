import * as THREE from 'three';
import { App } from '../../src/core/App';
import { S2xR, type ProductPoint } from '../../src/geometry/ProductR';
import { Stereographic } from '../../src/models/spherical/Stereographic';
import { Mercator } from '../../src/models/spherical/Mercator';
import { StackedModel } from '../../src/models/product/StackedModel';
import { View } from '../../src/render/View';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// S² × R: stack a flat spherical map in the R (vertical) direction.
const app = new App({ cameraDistance: 4 });
const geom = new S2xR(1);
const base = geom.base;
const models = {
  'Stereographic × R': new StackedModel(geom, new Stereographic(base)),
  'Mercator × R': new StackedModel(geom, new Mercator(base)),
};
const view = new View(models['Stereographic × R']);
const mesh = new MeshBackend();

// Author base points on the sphere near the north pole (w > 0, longitude ≈ 0)
// to stay clear of the stereographic singularity and Mercator poles/seam.
const deg = Math.PI / 180;
type PP = ProductPoint<THREE.Vector3>;
const pt = (lonDeg: number, latDeg: number, h: number): GeoPoint<PP> => {
  const lon = lonDeg * deg;
  const lat = latDeg * deg;
  const cl = Math.cos(lat);
  return new GeoPoint<PP>({ base: new THREE.Vector3(Math.cos(lon) * cl, Math.sin(lon) * cl, Math.sin(lat)), h });
};

const drawn: Array<{ rebuild(): void }> = [];
const add = (obj: any, exposeParams = false) => {
  drawn.push(obj);
  app.add(obj, exposeParams ? { params: true } : undefined);
};

const vA = pt(20, 40, -0.7);
const vB = pt(20, 40, 0.9);
add(mesh.geodesic(new Geodesic(geom, vA.p, vB.p), view, { color: 0xffd166, width: 0.035 })); // vertical fibre

const hA = pt(-35, 35, 0.3);
const hB = pt(35, 35, 0.3);
add(mesh.geodesic(new Geodesic(geom, hA.p, hB.p), view, { color: 0x2ecc71, width: 0.035 })); // horizontal (great-circle arc)

const dA = pt(-30, 25, -0.6);
const dB = pt(25, 60, 0.9);
add(mesh.geodesic(new Geodesic(geom, dA.p, dB.p), view, { color: 0x4aa3ff, width: 0.035 }), true); // diagonal

for (const p of [vA, vB, hA, hB, dA, dB]) add(mesh.point(p, view, { color: 0xff5a3c }));
add(mesh.point(pt(0, 45, 0.1), view, { color: 0xffd166 }), true);

function frame(name: keyof typeof models): void {
  if (name === 'Mercator × R') {
    app.camera.position.set(0, 0.9, 3.6);
    app.controls.target.set(0, 0.9, 0);
  } else {
    app.camera.position.set(0, 0, 3.4);
    app.controls.target.set(0, 0, 0);
  }
  app.controls.update();
}
frame('Stereographic × R');

const ui = { model: 'Stereographic × R' as keyof typeof models, fiberScale: 1 };
app.params.gui.add(ui, 'model', Object.keys(models)).name('Model').onChange((name: keyof typeof models) => {
  view.model = models[name];
  frame(name);
});
app.params.gui.add(ui, 'fiberScale', 0.2, 3, 0.05).name('Fibre scale').onChange((s: number) => {
  for (const m of Object.values(models)) m.fiberScale = s;
  for (const d of drawn) d.rebuild();
});

app.start();
