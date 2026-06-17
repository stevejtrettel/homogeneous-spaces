import * as THREE from 'three';
import { App } from '../../src/core/App';
import { AntiDeSitter3 } from '../../src/geometry/AntiDeSitter3';
import { AntiDeSitterPoincare3 } from '../../src/models/lorentzian/AntiDeSitterPoincare3';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { GeoCurve } from '../../src/primitives/GeoCurve';

// anti-de Sitter AdS₃ in the Poincaré patch (the holographic chart), drawn in
// R³: boundary space x and time t, with depth z into the bulk. The conformal
// boundary z = 0 (where the dual CFT lives) is the gray plane; the round ±45°
// double light cones shrink toward it.
const app = new App({ cameraDistance: 6 });
const geom = new AntiDeSitter3(-1);
const model = new AntiDeSitterPoincare3(geom);
const mesh = new MeshBackend();
const at = (x: number, t: number, z: number) => model.unproject(new THREE.Vector3(x, t, z));

for (const z of [0.5, 1.0, 1.7]) {
  for (const x of [-1.2, 0, 1.2]) {
    for (const t of [-1.2, 0, 1.2]) {
      app.add(mesh.lightcone(new GeoPoint(at(x, t, z)), model, { size: 0.5, vertexRadius: 0.03, opacity: 0.16, segments: 22, color: 0xffe066 }));
    }
  }
}

// The conformal boundary z = 0 (the AdS boundary), the X–Y plane at Z = 0.
const boundary = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: 0x33405a, transparent: true, opacity: 0.14, side: THREE.DoubleSide }));
app.scene.add(boundary);

// A timelike worldline falling toward the boundary.
const base = at(0, 0, 1.4);
const tdir = geom.nullFrame(base).timelike;
app.add(mesh.curve(new GeoCurve((s) => geom.exp(base, tdir, s), -1.2, 1.2), model, { color: 0xff5a3c, width: 0.018 }));

app.camera.position.set(4.5, 2.5, 5);
app.controls.target.set(0, 0, 1);
app.controls.update();
app.start();
