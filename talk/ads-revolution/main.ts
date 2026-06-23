// A surface of revolution in anti-de Sitter space AdS₃, with its meridian cross
// section — the same two-panel style as the other surface-of-revolution demos.
//
// Revolution is about the central TIMELIKE worldline (the cylinder's axis): a
// profile (r, h) in the meridian half-plane is swept through the spatial angle φ.
// The orbit circles are spacelike, so a SPACELIKE profile gives a Riemannian
// "cap" bulging out toward the timelike conformal boundary.
//
// LEFT  — the VERTICAL CROSS SECTION through the axis: a totally-geodesic AdS₂
//         (the static patch), drawn as the "strip" with two timelike boundaries,
//         time vertical, axis down the middle. Its backing carries the AdS₂ NULL
//         GRID (light cones, which widen toward the boundary); the cap's
//         generating curve (+ its mirror) sits flatter than the cones ⇒ spacelike.
// RIGHT — the AdS₃ cylinder with the cap swept out, inside the boundary cylinder.
//
//   npm run talk ads-revolution

import * as THREE from 'three';
import { smoothstep as smooth, triangleWave } from '../../src/anim/easing';
import { Vector3 } from 'three';
import { createTalkApp, PALETTE, FAMILIES, mixHex, TWO_PI } from '../_shared/theme';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { buildTubeGeometry } from '../../src/render/mesh/tube';

const { app } = createTalkApp({ cameraDistance: 6.6 });
app.camera.position.set(-0.2, 0.9, 6.6);
app.controls.target.set(-0.35, 0, 0);
app.controls.update();

const RADIUS = 1.2; // render radius of the boundary (both panels share it)
const TS = 1.0; // vertical (time) scale
const TAU_C = 0.29; // render-centre time
const R_MAX = 1.8; // χ-reach of the cap
const TAU_LO = -0.7, TAU_HI = 1.3; // drawn time range
const SLICE_X = -1.7, REV_X = 1.35;

const bdyBlue = FAMILIES.hyperbolic.surface;
const Y = (tau: number): number => (tau - TAU_C) * TS;
const aOf = (chi: number): number => Math.tanh(chi / 2); // render-radius fraction

// The SPACELIKE profile, in meridian coords (χ = radius, τ = time). A goofy
// wiggle, kept spacelike by decaying the ripple outward so |dh/dr| < sech r
// stays satisfied (worst ratio ≈ 0.88) even as the cone tightens with r.
function profile(s: number): { r: number; h: number } {
  const r = R_MAX * s;
  return { r, h: 0.26 * Math.tanh(r) + 0.11 * Math.sin(5 * r) / Math.cosh(0.7 * r) };
}

function tubeInto(group: THREE.Group, points: Vector3[], radius: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(buildTubeGeometry(points, points.map(() => radius), 12), mat);
  group.add(m);
  return m;
}

// ════════════════════════════════════════════════════════════════════════════
// RIGHT: the AdS₃ cylinder with the swept cap.
// ════════════════════════════════════════════════════════════════════════════
const cyl = new THREE.Group();
cyl.position.x = REV_X;
app.scene.add(cyl);

// (τ, χ, φ) → render: time up, spatial slice a Poincaré disk.
function place(tau: number, chi: number, phi: number): Vector3 {
  const r = aOf(chi) * RADIUS;
  return new Vector3(r * Math.cos(phi), Y(tau), r * Math.sin(phi));
}

const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(RADIUS, RADIUS, (TAU_HI - TAU_LO) * TS, 64, 1, true),
  new THREE.MeshPhysicalMaterial({ color: bdyBlue, transparent: true, opacity: 0.1, side: THREE.DoubleSide, roughness: 0.4, depthWrite: false }),
);
wall.position.y = Y((TAU_LO + TAU_HI) / 2);
cyl.add(wall);

const ringMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.hyperbolic.axis, roughness: 0.4, clearcoat: 1 });
for (const tau of [TAU_LO, TAU_HI]) {
  const ring: Vector3[] = [];
  for (let i = 0; i <= 96; i++) ring.push(place(tau, 8, (TWO_PI * i) / 96));
  tubeInto(cyl, ring, 0.016, ringMat);
}
const meridianMat = new THREE.LineBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.28 });
for (let k = 0; k < 16; k++) {
  const phi = (TWO_PI * k) / 16;
  cyl.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([place(TAU_LO, 8, phi), place(TAU_HI, 8, phi)]), meridianMat));
}
tubeInto(cyl, [place(TAU_LO, 0, 0), place(TAU_HI, 0, 0)], 0.011, new THREE.MeshPhysicalMaterial({ color: PALETTE.slate, roughness: 0.4 }));

// The cap: surface of revolution of the spacelike profile (θ-major, for reveal).
const NU = 64, NV = 120;
const cPos: number[] = [], cParam: number[] = [];
for (let j = 0; j <= NV; j++) {
  const theta = (TWO_PI * j) / NV;
  for (let i = 0; i <= NU; i++) {
    const s = i / NU; const { r, h } = profile(s);
    const p = place(h, r, theta);
    cPos.push(p.x, p.y, p.z); cParam.push(s, theta);
  }
}
const cIdx: number[] = []; const stride = NU + 1;
for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
  const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1; cIdx.push(a, c, d, a, d, b);
}
const capGeo = new THREE.BufferGeometry();
capGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
capGeo.setAttribute('param', new THREE.Float32BufferAttribute(cParam, 2));
capGeo.setIndex(cIdx); capGeo.computeVertexNormals();
const capMat = makeGridMaterial({
  base: bdyBlue, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 8, color: FAMILIES.hyperbolic.curve, width: 1.3 },
    { along: 'v', spacing: TWO_PI / 24, color: mixHex(FAMILIES.hyperbolic.curve, bdyBlue, 0.4), width: 1.3 },
  ],
});
const cap = new THREE.Mesh(capGeo, capMat);
cap.material.side = THREE.DoubleSide;
cyl.add(cap);
const INDICES_PER_SLICE = NU * 6;

// The generating meridian, bold, riding the leading edge of the sweep.
const genMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.hyperbolic.curve, roughness: 0.3, clearcoat: 1 });
const gen = tubeInto(cyl, [place(0, 0, 0), place(0, 0, 0)], 0.022, genMat);
function setGenerator(theta: number): void {
  const pts: Vector3[] = [];
  for (let i = 0; i <= NU; i++) { const { r, h } = profile(i / NU); pts.push(place(h, r, theta)); }
  gen.geometry.dispose();
  gen.geometry = buildTubeGeometry(pts, pts.map(() => 0.022), 12);
}

// ════════════════════════════════════════════════════════════════════════════
// LEFT: the meridian cross section — AdS₂, the "strip".
// ════════════════════════════════════════════════════════════════════════════
const slice = new THREE.Group();
slice.position.x = SLICE_X;
app.scene.add(slice);

// The meridian HALF-plane: the axis (a = 0) is the inner edge (toward the
// cylinder, on the right); it runs out to the single timelike conformal boundary
// (a = 1) on the left. a = tanh(χ/2) is the render-radius fraction, drawn leftward.
const sPt = (a: number, tau: number): Vector3 => new Vector3(-a * RADIUS, Y(tau), 0);

// Backing, shaded with the AdS₂ null grid (the light cones, widening toward the
// boundary). Null coordinates u = τ ∓ gd(χ), gd(χ) = 2·atan(a).
const A = 0.93; // stop just shy of the conformal boundary (a = 1)
const MU = 64, MV = 80;
const bPos: number[] = [], bParam: number[] = [];
for (let i = 0; i <= MU; i++) {
  const a = (A * i) / MU; // 0 (axis) → A (near boundary)
  const g = 2 * Math.atan(a);
  for (let j = 0; j <= MV; j++) {
    const tau = TAU_LO + ((TAU_HI - TAU_LO) * j) / MV;
    const p = sPt(a, tau); bPos.push(p.x, p.y, -0.02);
    bParam.push(tau - g, tau + g);
  }
}
const bIdx: number[] = []; const bStride = MV + 1;
for (let i = 0; i < MU; i++) for (let j = 0; j < MV; j++) {
  const a = i * bStride + j, b = a + 1, c = a + bStride, d = c + 1; bIdx.push(a, c, d, a, d, b);
}
const backGeo = new THREE.BufferGeometry();
backGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
backGeo.setAttribute('param', new THREE.Float32BufferAttribute(bParam, 2));
backGeo.setIndex(bIdx); backGeo.computeVertexNormals();
const nullLine = mixHex(PALETTE.slate, 0xeceee9, 0.25);
slice.add(new THREE.Mesh(backGeo, makeGridMaterial({
  base: 0xeef0ec, opacity: 1,
  axes: [
    { along: 'u', spacing: 0.38, color: nullLine, width: 1.0 },
    { along: 'v', spacing: 0.38, color: nullLine, width: 1.0 },
  ],
})));

// The single timelike conformal boundary (a = 1, outer edge) and the axis
// (a = 0, inner edge — toward the cylinder).
tubeInto(slice, [sPt(1, TAU_LO), sPt(1, TAU_HI)], 0.016, new THREE.MeshPhysicalMaterial({ color: FAMILIES.hyperbolic.axis, roughness: 0.35, clearcoat: 1 }));
tubeInto(slice, [sPt(0, TAU_LO), sPt(0, TAU_HI)], 0.011, new THREE.MeshPhysicalMaterial({ color: PALETTE.slate, roughness: 0.4 }));

// The cap's generating curve, from the apex on the axis out toward the boundary.
const capCurve: Vector3[] = [];
for (let i = 0; i <= NU; i++) { const { r, h } = profile(i / NU); capCurve.push(sPt(aOf(r), h)); }
const capLine = tubeInto(slice, capCurve, 0.026, new THREE.MeshPhysicalMaterial({ color: FAMILIES.hyperbolic.curve, roughness: 0.3, clearcoat: 1 }));
capLine.position.z = 0.01;

// ════════════════════════════════════════════════════════════════════════════
const CYCLE = 15;
app.addAnimateCallback((t, dt) => {
  cyl.rotation.y += 0.1 * dt;
  const tau = (t % CYCLE) / CYCLE;
  const phase = 2 * tau; const f = triangleWave(phase);
  const theta = Math.max(1e-3, smooth(f) * TWO_PI);
  capGeo.setDrawRange(0, Math.floor((theta / TWO_PI) * NV) * INDICES_PER_SLICE);
  setGenerator(theta);
});

app.start();
