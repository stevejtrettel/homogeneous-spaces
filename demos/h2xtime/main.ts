import * as THREE from 'three';
import { App } from '../../src/core/App';
import { H2xTime, type ProductPoint } from '../../src/geometry/ProductR';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { StackedModel } from '../../src/models/product/StackedModel';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// H² × ℝ_time — the static hyperbolic spacetime: a Riemannian H² base (Poincaré
// disk) stacked in a TIMELIKE direction (vertical). Each event is a real light
// cone (double cone, time vertical); near the disk boundary the spatial part
// shrinks so the cones narrow. Plus timelike worldlines (red). Orbit to look.
const app = new App({ cameraDistance: 4 });
const geom = new H2xTime(-1);
const base = geom.base;
const author = new PoincareDisk(base);
const model = new StackedModel(geom, new PoincareDisk(base), 0.5, 'y'); // time VERTICAL; fibre scale → 45° cones at centre
const mesh = new MeshBackend();

type PP = ProductPoint<THREE.Vector3>;
const pt = (x: number, y: number, t: number) => new GeoPoint<PP>({ base: author.unproject(new THREE.Vector3(x, y, 0)), h: t });

// Light-cone field over the disk at three times.
const disk: [number, number][] = [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]];
for (const [x, y] of disk) {
  for (const t of [-1, 0, 1]) {
    app.add(mesh.lightcone(pt(x, y, t), model, { size: 0.45, vertexRadius: 0.03, opacity: 0.16, segments: 22, color: 0xffe066 }));
  }
}

// The disk boundary × time (a reference cylinder, axis vertical; the spatial "infinity").
const cyl = new THREE.Mesh(
  new THREE.CylinderGeometry(1, 1, 1.5, 64, 1, true),
  new THREE.MeshBasicMaterial({ color: 0x3a4a6a, wireframe: true, transparent: true, opacity: 0.1, side: THREE.DoubleSide }),
);
app.scene.add(cyl);

// Worldlines: a static observer (pure time, straight up) and a moving timelike one.
app.add(mesh.geodesic(new Geodesic(geom, pt(0, 0, -1.4).p, pt(0, 0, 1.4).p), model, { color: 0xff5a3c, width: 0.018 }));
app.add(mesh.geodesic(new Geodesic(geom, pt(-0.4, 0.1, -1.4).p, pt(0.45, 0.1, 1.4).p), model, { color: 0xff5a3c, width: 0.018 }));

app.camera.position.set(2.6, 1.5, 2.6);
app.controls.target.set(0, 0, 0);
app.controls.update();
app.start();
