import * as THREE from 'three';
import { App } from '../../src/core/App';
import { DeSitter3 } from '../../src/geometry/DeSitter3';
import { DeSitterFlat3 } from '../../src/models/lorentzian/DeSitterFlat3';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { GeoCurve } from '../../src/primitives/GeoCurve';

// de Sitter dS₃ in flat (inflationary) coordinates, drawn in R³: the flat (x, y)
// plane expands exponentially as conformal time η (vertical) runs toward future
// infinity η → 0⁻. Conformal, so the light cones are round ±45° double cones —
// and they shrink toward future infinity (top).
const app = new App({ cameraDistance: 6 });
const geom = new DeSitter3(1);
const model = new DeSitterFlat3(geom);
const mesh = new MeshBackend();
const at = (x: number, eta: number, y: number) => model.unproject(new THREE.Vector3(x, eta, y));

for (const eta of [-1.5, -1.0, -0.55]) {
  for (const x of [-0.9, 0, 0.9]) {
    for (const y of [-0.9, 0, 0.9]) {
      app.add(mesh.lightcone(new GeoPoint(at(x, eta, y)), model, { size: 0.45, vertexRadius: 0.03, opacity: 0.16, segments: 22, color: 0xffe066 }));
    }
  }
}

// Future infinity η = 0 (a faint horizontal plane the cones approach, at Y = 0).
const inf = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: 0x33405a, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
inf.rotation.x = Math.PI / 2;
app.scene.add(inf);

// A comoving (timelike) worldline rising through the expansion.
const base = at(0, -1.5, 0);
const tdir = geom.nullFrame(base).timelike;
app.add(mesh.curve(new GeoCurve((s) => geom.exp(base, tdir, s), 0, 2.4), model, { color: 0xff5a3c, width: 0.018 }));

app.camera.position.set(4.5, -0.6, 5);
app.controls.target.set(0, -0.7, 0);
app.controls.update();
app.start();
