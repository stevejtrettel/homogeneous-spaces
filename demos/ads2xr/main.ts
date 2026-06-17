import * as THREE from 'three';
import { App } from '../../src/core/App';
import { AdS2xR, type ProductPoint } from '../../src/geometry/ProductR';
import { AntiDeSitterConformal } from '../../src/models/lorentzian/AntiDeSitterConformal';
import { StackedModel } from '../../src/models/product/StackedModel';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// AdS₂ × ℝ — a Lorentzian base (anti-de Sitter, in the conformal "strip")
// stacked along a SPACELIKE line. The base supplies the time direction
// (vertical, t) and two timelike conformal boundaries at σ = ±π/2; the fibre
// adds a second spatial direction (depth). Red = timelike worldlines (they
// oscillate between the boundaries).
const app = new App({ cameraDistance: 5 });
const geom = new AdS2xR(-1);
const base = geom.base;
const author = new AntiDeSitterConformal(base);
const model = new StackedModel(geom, new AntiDeSitterConformal(base), 1, 'y'); // PRODUCT (fibre) vertical; base AdS₂ lies in the horizontal plane
const mesh = new MeshBackend();

const SIG = Math.PI / 2;
type PP = ProductPoint<THREE.Vector3>;
const pt = (sigma: number, t: number, z: number) =>
  new GeoPoint<PP>({ base: author.unproject(new THREE.Vector3(sigma, t, 0)), h: z });

// Light-cone field over (σ space, t time) × z (fibre space). The cone shape is
// set by the conformal factor, which depends only on σ: round at σ = 0, then
// shrinking AND stretching along the fibre toward the timelike boundaries
// σ = ±π/2 (the fibre stays a fixed flat width while the base contracts).
for (const sigma of [-1.3, -0.7, 0, 0.7, 1.3]) {
  for (const t of [-0.6, 0, 0.6]) {
    for (const z of [-0.9, 0.9]) {
      app.add(mesh.lightcone(pt(sigma, t, z), model, { size: 0.4, vertexRadius: 0.03, opacity: 0.16, segments: 22, color: 0xffe066 }));
    }
  }
}

// The two timelike conformal boundaries σ = ±π/2 (vertical walls, spanning time × fibre).
for (const s of [-SIG, SIG]) {
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.4),
    new THREE.MeshBasicMaterial({ color: 0x3a4a6a, transparent: true, opacity: 0.08, side: THREE.DoubleSide }),
  );
  wall.position.x = s;
  wall.rotation.y = Math.PI / 2; // face along ±X (σ), spanning time × fibre
  app.scene.add(wall);
}

// Worldlines: timelike (oscillating) at fixed fibre, and one drifting in the fibre.
app.add(mesh.geodesic(new Geodesic(geom, pt(-0.5, -0.6, 0).p, pt(0.5, 0.6, 0).p), model, { color: 0xff5a3c, width: 0.018 }));
app.add(mesh.geodesic(new Geodesic(geom, pt(0, -0.7, -0.9).p, pt(0, 0.7, 0.9).p), model, { color: 0xff5a3c, width: 0.018 }));

app.camera.position.set(3, 2.2, 3.5);
app.controls.target.set(0, 0, 0);
app.controls.update();
app.start();
