// Global anti-de Sitter space AdS₃ as the iconic AdS/CFT "solid cylinder".
//
// Global coordinates (τ, χ, φ): time τ runs UP the cylinder, each constant-τ
// slice is the hyperbolic plane H² drawn as a Poincaré disk (radius χ → disk
// radius tanh(χ/2)), and the conformal boundary χ→∞ is the timelike CYLINDER
// at radius 1 — the home of the boundary CFT.
//
// The demo shows what makes AdS a "box": a fan of TIMELIKE geodesics leaves the
// central worldline at the bottom, bulges out toward the boundary, and ALL
// refocus on the axis exactly one period later (τ = π) — independent of how hard
// they were thrown. Particles ride them and meet again at the top. NULL geodesics
// (gold), by contrast, actually reach the boundary (in finite global time τ=π/2).
//
//   npm run talk ads-cylinder

import * as THREE from 'three';
import { triangleWave } from '../../src/anim/easing';
import { Vector3 } from 'three';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';
import { buildTubeGeometry } from '../../src/render/mesh/tube';

const { app } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(1.9, 1.15, 4.1);
app.controls.target.set(0, 0, 0);
app.controls.update();

const RADIUS = 1.3; // render radius of the boundary cylinder
const TS = 0.82; // vertical scale: render Y = (τ − π/2)·TS, so τ∈[0,π] is centred
const HALF_H = (Math.PI / 2) * TS; // half-height of the τ∈[0,π] cylinder

const root = new THREE.Group();
app.scene.add(root);

// (τ, χ, φ) → render point in the cylinder (time up; spatial slice a Poincaré disk).
function place(tau: number, chi: number, phi: number): Vector3 {
  const r = Math.tanh(chi / 2) * RADIUS;
  return new Vector3(r * Math.cos(phi), (tau - Math.PI / 2) * TS, r * Math.sin(phi));
}

// A timelike geodesic from the centre (χ=0, τ=0), tilted by rapidity β toward
// spatial angle φ: γ(s) = cos s · O + sin s · v (ρ=1). It bulges to χ=β at τ=π/2
// and refocuses on the axis at τ=π — for ANY β.
function timelikePoint(s: number, beta: number, phi: number): Vector3 {
  const U = Math.cos(s), V = Math.sin(s) * Math.cosh(beta);
  const tau = Math.atan2(V, U);
  const chi = Math.acosh(Math.max(1, Math.hypot(U, V)));
  return place(tau, chi, phi);
}

// A null geodesic from the centre: the straight ambient ray, reaching the
// boundary (χ→∞) at τ=π/2.
function nullPoint(s: number, phi: number): Vector3 {
  const tau = Math.atan2(s, 1);
  const chi = Math.acosh(Math.hypot(1, s));
  return place(tau, chi, phi);
}

function tube(points: Vector3[], radius: number, mat: THREE.Material): THREE.Mesh {
  const geo = buildTubeGeometry(points, points.map(() => radius), 10);
  const m = new THREE.Mesh(geo, mat);
  root.add(m);
  return m;
}

// ── The boundary cylinder (timelike conformal boundary) + spatial-slice disks ──
const bdyBlue = FAMILIES.hyperbolic.surface;
const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(RADIUS, RADIUS, 2 * HALF_H, 64, 1, true),
  new THREE.MeshPhysicalMaterial({ color: bdyBlue, transparent: true, opacity: 0.12, side: THREE.DoubleSide, roughness: 0.4, depthWrite: false }),
);
root.add(wall);

// Boundary rings (top/bottom = the spatial disk edges) + a few meridians, faint.
const ringMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.hyperbolic.axis, roughness: 0.4, clearcoat: 1 });
for (const tau of [0, Math.PI]) {
  const ring: Vector3[] = [];
  for (let i = 0; i <= 96; i++) ring.push(place(tau, 8, (2 * Math.PI * i) / 96)); // χ=8 ≈ boundary
  tube(ring, 0.02, ringMat);
}
const meridianMat = new THREE.LineBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.35 });
for (let k = 0; k < 16; k++) {
  const phi = (2 * Math.PI * k) / 16;
  const g = new THREE.BufferGeometry().setFromPoints([place(0, 8, phi), place(Math.PI, 8, phi)]);
  root.add(new THREE.LineSegments(g, meridianMat));
}
// Faint spatial-slice disks (constant τ): space is a hyperbolic disk.
const diskMat = new THREE.MeshBasicMaterial({ color: bdyBlue, transparent: true, opacity: 0.07, side: THREE.DoubleSide });
for (const tau of [0, Math.PI / 2, Math.PI]) {
  const d = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 64), diskMat);
  d.rotation.x = -Math.PI / 2;
  d.position.y = (tau - Math.PI / 2) * TS;
  root.add(d);
}

// The central worldline (χ=0): the axis.
tube([place(0, 0, 0), place(Math.PI, 0, 0)], 0.012, new THREE.MeshPhysicalMaterial({ color: PALETTE.slate, roughness: 0.4 }));

// ── The refocusing bundle of timelike geodesics ───────────────────────────────
const BETA = 1.8; // how far they bulge (χ_max = β → rdisk ≈ 0.72)
const NARC = 18;
const SEG = 140;
const arcMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.orange, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.3 });
const phis = Array.from({ length: NARC }, (_, k) => (2 * Math.PI * k) / NARC);
for (const phi of phis) {
  const pts: Vector3[] = [];
  for (let i = 0; i <= SEG; i++) pts.push(timelikePoint((Math.PI * i) / SEG, BETA, phi));
  tube(pts, 0.018, arcMat);
}

// A particle riding each geodesic — they fan out and reconverge together.
const particleMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.3, clearcoat: 1 });
const particles = phis.map((phi) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), particleMat);
  m.userData.phi = phi;
  root.add(m);
  return m;
});

// Markers at the two refocus points (axis, τ=0 and τ=π).
const focusMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.red, roughness: 0.3, clearcoat: 1 });
for (const tau of [0, Math.PI]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), focusMat);
  m.position.copy(place(tau, 0, 0));
  root.add(m);
}

// ── Null geodesics: they reach the timelike boundary (gold) ────────────────────
const nullMat = new THREE.MeshPhysicalMaterial({ color: 0xf2b705, roughness: 0.3, clearcoat: 1 });
for (let k = 0; k < 6; k++) {
  const phi = (2 * Math.PI * k) / 6 + 0.17;
  const pts: Vector3[] = [];
  for (let i = 0; i <= 120; i++) { const s = (14 * i) / 120; pts.push(nullPoint(s, phi)); } // → boundary at τ=π/2
  tube(pts, 0.012, nullMat);
}

// ── Animation: particles oscillate (ping-pong) so they meet at top then bottom;
// the whole cylinder turns slowly so its 3D form reads.
app.addAnimateCallback((t, dt) => {
  root.rotation.y += 0.12 * dt;
  const phase = (0.18 * t) % 2;
  const f = triangleWave(phase); // triangle wave 0→1→0
  const s = Math.PI * f;
  for (const p of particles) p.position.copy(timelikePoint(s, BETA, p.userData.phi as number));
});

app.start();
