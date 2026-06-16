import * as THREE from 'three';
import { App } from '../../src/core/App';
import { H2xR, type ProductPoint } from '../../src/geometry/ProductR';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { KleinDisk } from '../../src/models/hyperbolic/KleinDisk';
import { UpperHalfPlane } from '../../src/models/hyperbolic/UpperHalfPlane';
import { StackedModel } from '../../src/models/product/StackedModel';
import { View } from '../../src/render/View';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';
import { verticalSlice, horizontalSlice } from '../../src/geometry/surfaces';

// H² × R: stack any flat hyperbolic model in the R (vertical) direction.
const app = new App({ cameraDistance: 3.4 });
const geom = new H2xR(-1);
const base = geom.base;
const models = {
  'Poincaré disk × R': new StackedModel(geom, new PoincareDisk(base)),
  'Klein disk × R': new StackedModel(geom, new KleinDisk(base)),
  'Upper half-plane × R': new StackedModel(geom, new UpperHalfPlane(base)),
};
const view = new View(models['Poincaré disk × R']);
const mesh = new MeshBackend();

// Author base positions in disk coordinates; pair with a height to get a product point.
const author = new PoincareDisk(base);
type PP = ProductPoint<THREE.Vector3>;
const pt = (x: number, y: number, h: number): GeoPoint<PP> =>
  new GeoPoint<PP>({ base: author.unproject(new THREE.Vector3(x, y, 0)), h });

const drawn: Array<{ rebuild(): void }> = [];
const add = (obj: any, exposeParams = false) => {
  drawn.push(obj);
  app.add(obj, exposeParams ? { params: true } : undefined);
};

// Three flavours of geodesic, to show the product structure:
// vertical fibre (same base, Δh), horizontal slice (same h, base geodesic), diagonal (both).
const vA = pt(0.62, 0.0, -0.7);
const vB = pt(0.62, 0.0, 0.9);
add(mesh.geodesic(new Geodesic(geom, vA.p, vB.p), view, { color: 0xffd166, width: 0.035 })); // vertical

const hA = pt(-0.6, -0.1, 0.4);
const hB = pt(0.5, 0.35, 0.4);
add(mesh.geodesic(new Geodesic(geom, hA.p, hB.p), view, { color: 0x2ecc71, width: 0.035 })); // horizontal

const dA = pt(-0.45, 0.45, -0.6);
const dB = pt(0.4, -0.4, 0.95);
add(mesh.geodesic(new Geodesic(geom, dA.p, dB.p), view, { color: 0x4aa3ff, width: 0.035 }), true); // diagonal
const dC = pt(0.1, 0.55, 0.8);
add(mesh.geodesic(new Geodesic(geom, vA.p, dC.p), view, { color: 0x6c5ce7, width: 0.035 })); // diagonal

for (const p of [vA, vB, hA, hB, dA, dB, dC]) add(mesh.point(p, view, { color: 0xff5a3c }));
add(mesh.point(pt(0, 0, 0), view, { color: 0xffd166 }), true);

// The two totally-geodesic surfaces of H²×R: a vertical wall (base geodesic × R)
// and a horizontal floor (a copy of H² at fixed height).
const wall = verticalSlice(geom, author.unproject(new THREE.Vector3(-0.6, -0.2, 0)), author.unproject(new THREE.Vector3(0.6, 0.35, 0)), -1.1, 1.1);
add(mesh.surface(wall, view, { color: 0x00d2d3, opacity: 0.28 }));
const floor = horizontalSlice(geom, base.origin(), 0, 1.1);
add(mesh.surface(floor, view, { color: 0xff7a45, opacity: 0.22 }));

// Chrome: the boundary of the disk × R is a cylinder (shown for the disk-based models).
const cyl = new THREE.Mesh(
  new THREE.CylinderGeometry(1, 1, 4, 64, 1, true),
  new THREE.MeshBasicMaterial({ color: 0x3a4a6a, wireframe: true, transparent: true, opacity: 0.1, side: THREE.DoubleSide }),
);
cyl.rotation.x = Math.PI / 2; // cylinder axis → z (the R direction)
app.scene.add(cyl);

function frame(name: keyof typeof models): void {
  cyl.visible = name !== 'Upper half-plane × R';
  app.controls.target.set(0, 0, 0);
  app.controls.update();
}
frame('Poincaré disk × R');

const ui = { model: 'Poincaré disk × R' as keyof typeof models, fiberScale: 1 };
app.params.gui.add(ui, 'model', Object.keys(models)).name('Model').onChange((name: keyof typeof models) => {
  view.model = models[name];
  frame(name);
});
app.params.gui.add(ui, 'fiberScale', 0.2, 3, 0.05).name('Fibre scale').onChange((s: number) => {
  for (const m of Object.values(models)) m.fiberScale = s;
  for (const d of drawn) d.rebuild();
});

app.start();
