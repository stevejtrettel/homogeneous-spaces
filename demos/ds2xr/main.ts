import * as THREE from 'three';
import { App } from '../../src/core/App';
import { dS2xR, type ProductPoint } from '../../src/geometry/ProductR';
import { DeSitterConformal } from '../../src/models/lorentzian/DeSitterConformal';
import { StackedModel } from '../../src/models/product/StackedModel';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { Geodesic } from '../../src/primitives/Geodesic';

// dS₂ × ℝ — a Lorentzian base (de Sitter, in the conformal Penrose chart)
// stacked along a SPACELIKE line (the OTHER stacking). The base supplies the
// time direction (vertical, τ); the fibre adds a second spatial direction
// (depth). Each event is a real light cone whose timelike axis comes from the
// base. Red = timelike worldlines. Orbit to look.
const app = new App({ cameraDistance: 5 });
const geom = new dS2xR(1);
const base = geom.base;
const author = new DeSitterConformal(base);
const model = new StackedModel(geom, new DeSitterConformal(base), 1, 'y'); // PRODUCT (fibre) vertical; base dS₂ lies in the horizontal plane
const mesh = new MeshBackend();

type PP = ProductPoint<THREE.Vector3>;
const pt = (theta: number, tau: number, z: number) =>
  new GeoPoint<PP>({ base: author.unproject(new THREE.Vector3(theta, tau, 0)), h: z });

// Light-cone field over (θ space, τ time) × z (fibre space). The cone shape is
// set by the conformal factor, which depends only on τ: round at τ = 0, then
// shrinking AND stretching along the fibre toward the conformal infinities
// τ = ±π/2 (the fibre stays a fixed flat width while the base contracts).
for (const theta of [-0.9, 0, 0.9]) {
  for (const tau of [-1.3, -0.7, 0, 0.7, 1.3]) {
    for (const z of [-0.9, 0.9]) {
      app.add(mesh.lightcone(pt(theta, tau, z), model, { size: 0.4, vertexRadius: 0.03, opacity: 0.16, segments: 22, color: 0xffe066 }));
    }
  }
}

// The past/future conformal infinities τ = ±π/2 (now perpendicular to the depth axis).
for (const s of [-Math.PI / 2, Math.PI / 2]) {
  const inf = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.4),
    new THREE.MeshBasicMaterial({ color: 0x3a4a6a, transparent: true, opacity: 0.08, side: THREE.DoubleSide }),
  );
  inf.position.z = s; // τ → render Z; plane spans X (θ) × Y (fibre)
  app.scene.add(inf);
}

// Worldlines: timelike (base-time) at fixed fibre, and one drifting in the fibre.
app.add(mesh.geodesic(new Geodesic(geom, pt(0, -1.3, 0).p, pt(0, 1.3, 0).p), model, { color: 0xff5a3c, width: 0.018 }));
app.add(mesh.geodesic(new Geodesic(geom, pt(0, -1.3, -0.9).p, pt(0, 1.3, 0.9).p), model, { color: 0xff5a3c, width: 0.018 }));

app.camera.position.set(3.4, 2.4, 3.4);
app.controls.target.set(0, 0, 0);
app.controls.update();
app.start();
