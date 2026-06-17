import * as THREE from 'three';
import { App } from '../../src/core/App';
import { S2xTime, type ProductPoint } from '../../src/geometry/ProductR';
import { Stereographic } from '../../src/models/spherical/Stereographic';
import { StackedModel } from '../../src/models/product/StackedModel';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// S² × ℝ_time — the Einstein static universe (2+1): a round S² base
// (stereographic) stacked in a TIMELIKE direction (vertical). Each event is a
// real light cone (time vertical); the spatial part grows away from the
// projection centre, so the cones widen outward. Plus timelike worldlines (red).
const app = new App({ cameraDistance: 5 });
const geom = new S2xTime(1);
const base = geom.base;
const model = new StackedModel(geom, new Stereographic(base), 0.5, 'y'); // time VERTICAL
const mesh = new MeshBackend();

const deg = Math.PI / 180;
type PP = ProductPoint<THREE.Vector3>;
const sph = (lonDeg: number, latDeg: number) => {
  const lon = lonDeg * deg;
  const lat = latDeg * deg;
  const cl = Math.cos(lat);
  return new THREE.Vector3(Math.cos(lon) * cl, Math.sin(lon) * cl, Math.sin(lat));
};
const pt = (lon: number, lat: number, t: number) => new GeoPoint<PP>({ base: sph(lon, lat), h: t });

// Light-cone field over a patch of the sphere (kept north of the projection
// south pole) at three times.
const spots: [number, number][] = [[0, 60], [-40, 40], [40, 40], [-40, 10], [40, 10], [0, 25]];
for (const [lon, lat] of spots) {
  for (const t of [-1, 0, 1]) {
    app.add(mesh.lightcone(pt(lon, lat, t), model, { size: 0.45, vertexRadius: 0.03, opacity: 0.16, segments: 22, color: 0xffe066 }));
  }
}

// Worldlines.
app.add(mesh.geodesic(new Geodesic(geom, pt(0, 45, -1.2).p, pt(0, 45, 1.2).p), model, { color: 0xff5a3c, width: 0.018 }));
app.add(mesh.geodesic(new Geodesic(geom, pt(-25, 30, -1.2).p, pt(25, 35, 1.2).p), model, { color: 0xff5a3c, width: 0.018 }));

app.camera.position.set(3, 1.8, 3.5);
app.controls.target.set(0, 0, 0);
app.controls.update();
app.start();
