import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Minkowski2 } from '../../src/geometry/Minkowski2';
import { MinkowskiPlane } from '../../src/models/lorentzian/MinkowskiPlane';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// Minkowski space R^{1,1} in the inertial (conformal) chart: time vertical,
// space horizontal. A clean template for the Lorentzian spaces —
//   yellow  = a uniform field of light cones (each event's null "x", all ±45°),
//   cyan    = light rays (null geodesics, parallel to the cone edges),
//   red     = timelike geodesics (steeper than the cones — they stay "inside"),
//   blue    = spacelike geodesics (shallower — they stay "outside").
// We'll reuse this same look in de Sitter / anti-de Sitter, where the cones
// shrink toward the conformal boundary and the geodesics curve.
const app = new App({ cameraDistance: 6 });
const geom = new Minkowski2();
const model = new MinkowskiPlane(geom);
const mesh = new MeshBackend();

const ev = (t: number, x: number) => new THREE.Vector3(t, x, 1);

// A uniform field of light cones.
const N = 2;
const step = 1.15;
for (let i = -N; i <= N; i++) {
  for (let j = -N; j <= N; j++) {
    app.add(mesh.lightcone(new GeoPoint(ev(i * step, j * step)), model, { armLength: 0.3, dotRadius: 0.035, color: 0xffe066 }));
  }
}

const line = (a: THREE.Vector3, b: THREE.Vector3, color: number) =>
  app.add(mesh.geodesic(new Geodesic(geom, a, b), model, { color, width: 0.024 }));

// Light rays — null geodesics (Δt = ±Δx), parallel to the cone edges.
line(ev(-2.6, -2.6), ev(2.6, 2.6), 0x66ffff);
line(ev(-2.6, 2.6), ev(2.6, -2.6), 0x66ffff);

// Timelike geodesics (|Δt| > |Δx|): steeper than the cones.
line(ev(-2.6, -0.6), ev(2.6, 0.4), 0xff5a3c);
line(ev(-2.6, 1.3), ev(2.6, 0.5), 0xff5a3c);

// Spacelike geodesics (|Δx| > |Δt|): shallower than the cones.
line(ev(-0.6, -2.6), ev(0.5, 2.6), 0x4aa3ff);
line(ev(1.1, -2.6), ev(-0.5, 2.6), 0x4aa3ff);

app.camera.position.set(0, 0, 6);
app.controls.target.set(0, 0, 0);
app.controls.update();
app.start();
