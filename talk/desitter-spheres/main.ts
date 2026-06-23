// de Sitter as a FAMILY OF SPHERES — the global spatial slicing, in 3D and 2D.
//
// In global coordinates dS_{n} is −dτ² + ρ²cosh²(τ/ρ) dΩ². Each constant-global-time
// slice is a round sphere of radius ρ·cosh(τ/ρ): as τ runs −∞→+∞ it CONTRACTS from
// infinity to the minimal "throat" (radius ρ) at τ=0, then RE-EXPANDS — the de Sitter
// bounce. Shown synchronised:
//
//   LEFT  — dS₃: the spatial slice is a 2-SPHERE, breathing.
//   RIGHT — dS₂: the spatial slice is a CIRCLE. The whole family is the one-sheeted
//           hyperboloid −x₀²+x₁²+x₂²=ρ² (time x₀ up); the current circle (radius
//           ρ·cosh τ at height ρ·sinh τ) is HIGHLIGHTED, sliding down to the throat
//           and back up as τ sweeps.
//
//   npm run talk desitter-spheres

import * as THREE from 'three';
import { Vector3 } from 'three';
import { createTalkApp, PALETTE, FAMILIES, TWO_PI } from '../_shared/theme';
import { fmtK } from '../_shared/ui';
import { buildTubeGeometry } from '../../src/render/mesh/tube';

const RHO = 1;
const T = 1.5; // global-time half-range swept (R up to ρ·cosh T)
const DX = 3.0; // half-separation of the two panels
const HOT = FAMILIES.spherical.curve;   // the live slice (deep red)
const TINT = FAMILIES.spherical.surface; // faint surfaces

const { app } = createTalkApp({ cameraDistance: 12 });
app.camera.position.set(0.4, 3.0, 11.5);
app.controls.target.set(0, 0, 0);
app.controls.update();

const circlePts = (r: number, y: number): Vector3[] =>
  Array.from({ length: 65 }, (_, i) => { const t = (TWO_PI * i) / 64; return new Vector3(r * Math.cos(t), y, r * Math.sin(t)); });

// ════════ LEFT: dS₃ — the breathing 2-sphere ════════════════════════════════
const left = new THREE.Group();
left.position.x = -DX;
app.scene.add(left);

const slice = new THREE.Group(); // scaled each frame by R/ρ
left.add(slice);
slice.add(new THREE.Mesh(new THREE.SphereGeometry(RHO, 64, 40),
  new THREE.MeshPhysicalMaterial({ color: TINT, roughness: 0.45, clearcoat: 0.6, transparent: true, opacity: 0.42, side: THREE.DoubleSide })));
const gridMat = new THREE.LineBasicMaterial({ color: HOT, transparent: true, opacity: 0.6 });
for (let k = 1; k < 8; k++) { const phi = (Math.PI * k) / 8; slice.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePts(RHO * Math.sin(phi), RHO * Math.cos(phi))), gridMat)); }
for (let k = 0; k < 12; k++) { const a = (Math.PI * k) / 12; slice.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 65 }, (_, i) => { const t = (TWO_PI * i) / 64; return new Vector3(RHO * Math.sin(t) * Math.cos(a), RHO * Math.cos(t), RHO * Math.sin(t) * Math.sin(a)); })), gridMat)); }
// throat (minimal) sphere — fixed faint reference
left.add(new THREE.Mesh(new THREE.SphereGeometry(RHO, 40, 26), new THREE.MeshBasicMaterial({ color: PALETTE.slate, wireframe: true, transparent: true, opacity: 0.16 })));

// ════════ RIGHT: dS₂ — the hyperboloid, current circle highlighted ══════════
const right = new THREE.Group();
right.position.x = DX;
app.scene.add(right);

// hyperboloid surface (x₁, x₀, x₂) = (cosh τ̃ cos φ, sinh τ̃, cosh τ̃ sin φ), faint.
const NT = 70, NF = 100;
const pos: number[] = [], idx: number[] = [];
for (let i = 0; i <= NT; i++) { const tt = -T + (2 * T * i) / NT, R = RHO * Math.cosh(tt), y = RHO * Math.sinh(tt); for (let j = 0; j <= NF; j++) { const f = (TWO_PI * j) / NF; pos.push(R * Math.cos(f), y, R * Math.sin(f)); } }
const stride = NF + 1;
for (let i = 0; i < NT; i++) for (let j = 0; j < NF; j++) { const a = i * stride + j, b = (i + 1) * stride + j, c = a + 1, d = b + 1; idx.push(a, b, d, a, d, c); }
const hgeo = new THREE.BufferGeometry();
hgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
hgeo.setIndex(idx); hgeo.computeVertexNormals();
right.add(new THREE.Mesh(hgeo, new THREE.MeshPhysicalMaterial({ color: TINT, roughness: 0.7, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));

// the family of circles (faint), the time axis, and the throat circle.
const famMat = new THREE.LineBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.3 });
for (let k = -6; k <= 6; k++) { const tt = (T * k) / 6; right.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePts(RHO * Math.cosh(tt), RHO * Math.sinh(tt))), famMat)); }
right.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new Vector3(0, -RHO * Math.sinh(T) - 0.3, 0), new Vector3(0, RHO * Math.sinh(T) + 0.3, 0)]), new THREE.LineBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.3 })));
right.add(new THREE.Mesh(buildTubeGeometry(circlePts(RHO, 0), circlePts(RHO, 0).map(() => 0.02), 8), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.4 })));

// the HIGHLIGHTED current circle (rebuilt each frame).
const curMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: HOT, roughness: 0.3, clearcoat: 1 }));
right.add(curMesh);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:5vh;left:50%;transform:translateX(-50%);z-index:10;font:600 14px ui-monospace,monospace;color:#2c2c2c;opacity:.82;text-align:center';
document.body.appendChild(label);

// ---- animate: sweep global time τ; both slices have radius R = ρ·cosh(τ/ρ) --
app.addAnimateCallback((t) => {
  const tau = T * Math.sin(0.45 * t); // bounce: −T → +T → −T
  const R = RHO * Math.cosh(tau / RHO);
  slice.scale.setScalar(R / RHO);
  slice.rotation.y = 0.12 * t;
  const pts = circlePts(R, RHO * Math.sinh(tau / RHO));
  curMesh.geometry.dispose();
  curMesh.geometry = buildTubeGeometry(pts, pts.map(() => 0.045), 10);
  label.innerHTML = `de Sitter spatial slice &nbsp;·&nbsp; 2-sphere (dS₃) and circle (dS₂) &nbsp;·&nbsp; τ = ${fmtK(tau)} &nbsp;·&nbsp; R = cosh τ = ${R.toFixed(2)}ρ` +
    (Math.abs(tau) < 0.06 ? ' &nbsp;← the throat' : '');
});

app.start();
