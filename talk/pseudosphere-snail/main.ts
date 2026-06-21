// The S³ pseudosphere, drawn from the wide end UP THE CUSP — the coiling snail.
//
// One fixed 3-sphere SpaceForm3(K). The pseudosphere's profile runs far up the cusp
// (u → U_MAX, hundreds). We reveal the SURFACE OF REVOLUTION progressively in u,
// starting at the wide RIM (u = uMin) and extending toward the cusp: because the
// revolution axis is a great CIRCLE, the lengthening funnel wraps around it and spirals
// "inside itself" — a snail shell. Drawn through the revolution-pole projection (see
// _shared/revolutionBall.ts) so the wrapping coil stays compact instead of ballooning.
//
//   npm run talk pseudosphere-snail

import * as THREE from 'three';
import { Vector3 } from 'three';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { projectRevolutionBall } from '../_shared/revolutionBall';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';

const { app } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(1.5, 0.95, 2.3);
app.controls.target.set(0, -0.1, 0);
app.controls.update();

// K=2 keeps the wide RIM safely off the revolution-projection pole (the rim's θ=±π/2
// points approach it as k grows — d = 1/√k − 1/√(1+k) shrinks — and would inflate). So
// we earn the multiple coils by running FAR up the cusp instead of by raising k.
const K = 2.0;
const U_FLOOR = 0.3;
const U_MAX = 2000; // VERY far up the cusp (h ~ ln u) → ~1.7 wraps into the coil
const NU = 520; // samples along the (log-spaced) profile — high, to resolve the tight coil
const NV = 56; // …around the revolution
const RED = 0xd83b30;
const figScale = 1 / Math.sqrt(1 + K); // overall size (matches pseudosphere-flow's spherical branch)

// Stand the axis (great circle) up and tilt into a three-quarter view.
const stage = new THREE.Group();
stage.rotation.z = Math.PI / 2;
app.scene.add(stage);

// Precompute the geometry ONCE (k is fixed): the embedded pseudosphere profile.
const G = new SpaceForm3(K);
const cyl = G.cylindrical();
const requested = pseudosphere(U_FLOOR, U_MAX);
const dom = embeddableDomain(requested, G, { samples: 2000 })!;
const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
const prof = rotationalProfile(surface, G, { samples: 8000 });
const dLess = Math.log(surface.uMin); // retreat: rim at ĥ = ln(uMin)
const lnLo = Math.log(surface.uMin), lnHi = Math.log(surface.uMax);
const place = (r: number, th: number, hh: number): Vector3 =>
  projectRevolutionBall(cyl.point(r, th, hh), K).multiplyScalar(figScale);

// The coiling surface (grid material) and the advancing tip ring.
const surfMat = makeGridMaterial({
  base: FAMILIES.spherical.surface,
  opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 12, color: PALETTE.slateDark, width: 1.3 }, // parallels
    { along: 'v', spacing: (2 * Math.PI) / 24, color: PALETTE.slate, width: 1.2 }, // meridians
  ],
});
surfMat.side = THREE.DoubleSide;
const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
stage.add(surfMesh);

// The advancing tip — a SMALL, THIN dark ring on the thin end spiralling inward, just
// to keep it legible as it tucks inside.
const tipMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 });
const tipMesh = new THREE.Mesh(new THREE.BufferGeometry(), tipMat);
stage.add(tipMesh);

// A bold RED ring on the big flared end (u = uMin) — where the parameterization stops.
// The wide rim is fixed (k is fixed), so this is drawn once.
const rimMat = new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.35, clearcoat: 1 });
const rimPts: Vector3[] = []; const rimRad: number[] = [];
{ const rR = prof.r(surface.uMin), hR = prof.h(surface.uMin) + dLess;
  for (let j = 0; j <= NV; j++) { rimPts.push(place(rR, (2 * Math.PI * j) / NV, hR)); rimRad.push(0.026); } }
const rimMesh = new THREE.Mesh(buildTubeGeometry(rimPts, rimRad, 12), rimMat);
stage.add(rimMesh);

// The revolution axis — the whole great circle, faint, for reference.
const axisMat = new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.22 });
const axisPts: Vector3[] = []; const axisRad: number[] = [];
const period = (2 * Math.PI) / Math.sqrt(K);
for (let i = 0; i <= 240; i++) { axisPts.push(place(0, 0, (period * i) / 240)); axisRad.push(0.008); }
const axisMesh = new THREE.Mesh(buildTubeGeometry(axisPts, axisRad, 8), axisMat);
axisMesh.visible = false; // TMP: rotation axis hidden
stage.add(axisMesh);

const WHITE = new THREE.Color(0xffffff);
surfMat.color.copy(new THREE.Color(FAMILIES.spherical.surface)).lerp(WHITE, 0.25);

const smoother = (x: number): number => x * x * x * (x * (x * 6 - 15) + 10);

// Reveal the surface for u ∈ [uMin, uVis], where uVis = exp(lerp(lnLo, lnHi, frac)).
function reveal(frac: number): void {
  const f = Math.max(0.02, Math.min(1, frac));
  const lnVis = lnLo + f * (lnHi - lnLo);

  const pos: number[] = [];
  const par: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const fu = i / NU;
    const u = Math.exp(lnLo + fu * (lnVis - lnLo));
    const r = prof.r(u), hh = prof.h(u) + dLess;
    for (let j = 0; j <= NV; j++) {
      const th = (2 * Math.PI * j) / NV;
      const y = place(r, th, hh);
      pos.push(y.x, y.y, y.z);
      par.push(fu * f, th); // grid spacing fixed in absolute u so lines don't crawl as it grows
    }
  }
  const idx: number[] = [];
  const stride = NV + 1;
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = surfMesh.geometry;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx);
  g.computeVertexNormals();

  // The advancing tip: a small, thin ring at u = uVis (the thin end spiralling inward).
  const uVis = Math.exp(lnVis);
  const tPts: Vector3[] = []; const tRad: number[] = [];
  const rTip = prof.r(uVis), hTip = prof.h(uVis) + dLess;
  for (let j = 0; j <= NV; j++) { tPts.push(place(rTip, (2 * Math.PI * j) / NV, hTip)); tRad.push(0.009); }
  tipMesh.geometry.dispose();
  tipMesh.geometry = buildTubeGeometry(tPts, tRad, 10);
}

const CYCLE = 18; // seconds for a full grow-and-retract
app.addAnimateCallback((t) => {
  const p = (t / CYCLE) % 1; // 0..1 sawtooth
  const tri = p < 0.5 ? p * 2 : 2 - 2 * p; // ping-pong 0..1..0
  reveal(smoother(tri));
});

app.start();
