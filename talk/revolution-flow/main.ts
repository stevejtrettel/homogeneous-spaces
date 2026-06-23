// An arbitrary surface of revolution across a CONTINUUM of curvatures — dual view.
//
// Same as `pseudosphere-flow` but for an ARBITRARY intrinsic surface (a wiggly "vase")
// and WITHOUT the abstract-domain panel. As k flows hyperbolic → Euclidean → spherical
// (SpaceForm(k)), both panels morph together:
//
// LEFT   — the 2D MERIDIAN SLICE: SpaceForm2(k) as a geodesic-polar embedding (a bowl
//          k<0 → plane k=0 → dome k>0), with the profile curve riding on it.
// RIGHT  — the SURFACE OF REVOLUTION in SpaceForm3(k), in the unified conformal /
//          revolution-pole ball, morphing in lockstep.
//
//   npm run talk revolution-flow

import * as THREE from 'three';
import { Vector3 } from 'three';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { SpaceForm2 } from '../../src/geometry/SpaceForm2';
import { snk } from '../../src/math/curvatureTrig';
import { tangentFrame } from '../../src/geometry/frames';
import { fermiSetup, fermiPoint } from '../../src/constructions';
import { RevolutionBall3, revolutionBallFrameScale } from '../../src/models/RevolutionBall3';
import { embeddableDomain, rotationalProfile, type RotationalSurface } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES, morphColor as sharedMorphColor, RIM_RED, WHITE, TWO_PI } from '../_shared/theme';
import { buildRevolutionMesh } from '../../src/render/mesh/revolveMesh';

const K0 = 2.0, K_HI = 2.0; // k sweeps within [−K0, K_HI]

// ---- THE CURVE: an arbitrary intrinsic surface of revolution (a wiggly vase) -----
// From a Euclidean reference profile (r,h): a = √(r'²+h'²), b = r. Swap to change shape.
function wigglyVase(): RotationalSurface {
  const r = (u: number): number => 0.55 + 0.22 * Math.sin(3 * Math.PI * u) + 0.1 * Math.sin(6 * Math.PI * u);
  const rp = (u: number): number => 0.66 * Math.PI * Math.cos(3 * Math.PI * u) + 0.6 * Math.PI * Math.cos(6 * Math.PI * u);
  const hp = 2.6;
  return { a: (u) => Math.hypot(rp(u), hp), b: r, uMin: 0, uMax: 1 };
}

// --- layout (fixed camera; tune to taste) -----------------------------------
const CAM = { x: 1.4, y: 0.4, dist: 7.2 };
const SLICE_X = -1.6; // left: the morphing slice
const REV_X = 2.5; // right: the surface of revolution
const SLICE_UNIT_R = 0.95; // world radius of the unit-curvature sphere (fixed intrinsic→world scale)
const SLICE_HYP_SHRINK = 0.3; // gently scale the big k<0 bowls down (smooth, =1 at k=0)
const SLICE_BOWL_MAXR = 1.6; // hard cap on the k<0 bowl's world radius, so it can't reach the revolution panel
const SLICE_HSPAN = 3.0; // how much of the curve the slice draws (in h) — big enough for the whole vase

const { app } = createTalkApp({ cameraDistance: CAM.dist });
app.camera.position.set(CAM.x, CAM.y, CAM.dist);
app.controls.target.set(CAM.x, 0, 0);
app.controls.update();

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75';
document.body.appendChild(label);
const fmt = (k: number): string => `${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}  ·  k`;

// ---- colour morph (blue → green → red) --------------------------------------
const morphColor = (k: number): THREE.Color => sharedMorphColor(k, K0, K_HI);

// ---- MIDDLE/LEFT: the morphing geodesic-polar slice -------------------------
const sliceStage = new THREE.Group();
sliceStage.position.set(SLICE_X, 0, 0);
sliceStage.rotation.set(-0.5, 0, 0); // tilt to show the bowl/dome
app.scene.add(sliceStage);

const sliceMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 0.4, color: PALETTE.slateDark, width: 1.2 },
    { along: 'v', spacing: 0.4, color: PALETTE.slate, width: 1.1 },
  ],
});
sliceMat.side = THREE.DoubleSide;
const sliceMesh = new THREE.Mesh(new THREE.BufferGeometry(), sliceMat);
sliceStage.add(sliceMesh);
const sliceProfMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.euclidean.curve, roughness: 0.35, clearcoat: 1 });
const sliceProfMesh = new THREE.Mesh(new THREE.BufferGeometry(), sliceProfMat);
sliceStage.add(sliceProfMesh);
const sliceAxisMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 });
const sliceAxisMesh = new THREE.Mesh(new THREE.BufferGeometry(), sliceAxisMat);
sliceStage.add(sliceAxisMesh);
const sliceBall = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.3, clearcoat: 1 }));
sliceStage.add(sliceBall);

type Prof = { r: (u: number) => number; h: (u: number) => number };

// Geodesic-polar profile height: z = ∫√|1−cs_k²| (closed form), with ρ = sn_k(s).
function heightK(k: number, s: number): number {
  if (Math.abs(k) < 1e-9) return 0;
  if (k > 0) { const w = Math.sqrt(k); return (1 - Math.cos(w * s)) / w; }
  const w = Math.sqrt(-k); return (Math.cosh(w * s) - 1) / w;
}

let transSMax = 0; // smoothed bowl extent (persists across frames)
function rebuildSlice(k: number, prof: Prof, uMin: number, uMax: number, rimReal: boolean): void {
  const G = new SpaceForm2(k);
  const p0 = G.origin();
  const [, axisDir] = tangentFrame(G, p0);
  const setup = fermiSetup(G, p0, axisDir);
  const uAt = (s: number): number => uMin + s * (uMax - uMin); // LINEAR (bounded curve)

  const hLo = prof.h(uMin);
  const hHi = Math.min(prof.h(uMax), hLo + SLICE_HSPAN);
  const merP = (u: number): Vector3 => fermiPoint(G, p0, setup, prof.h(u), prof.r(u));

  const sc = SLICE_UNIT_R * (1 - SLICE_HYP_SHRINK * Math.max(0, Math.min(1, -k)));

  // Extent the meridian reaches (smooth in k): the two endpoints.
  const sMaxNeed = Math.max(G.distance(p0, merP(uMin)), G.distance(p0, merP(uMax)), hHi);
  let sMaxTarget = Math.max(0.3, sMaxNeed * 1.04);
  if (k > 1e-4) sMaxTarget = Math.min(sMaxTarget, 0.985 * Math.PI / Math.sqrt(k)); // cap k>0 at the pole
  if (k < -1e-4) { // cap the bowl's WORLD radius (snk·sc ≤ MAXR) so it can't reach the revolution panel
    const w = Math.sqrt(-k);
    sMaxTarget = Math.min(sMaxTarget, Math.asinh((SLICE_BOWL_MAXR / sc) * w) / w);
  }
  transSMax = transSMax > 0 ? transSMax + (sMaxTarget - transSMax) * 0.18 : sMaxTarget; // ease (kills snap jerk)
  const sMax = transSMax;
  const height = heightK(k, sMax);
  const emb = (s: number, phi: number): Vector3 =>
    new Vector3(snk(k, s) * Math.cos(phi) * sc, (heightK(k, s) - height * 0.5) * sc, snk(k, s) * Math.sin(phi) * sc);
  const embP = (P: Vector3): Vector3 => emb(G.distance(p0, P), Math.atan2(P.z, P.y));

  // The whole surface (bowl / plane / dome).
  const ST = 36, PT = 56;
  const pos: number[] = []; const par: number[] = [];
  for (let i = 0; i <= ST; i++) {
    const s = (sMax * i) / ST;
    for (let j = 0; j <= PT; j++) { const phi = (TWO_PI * j) / PT; const y = emb(s, phi); pos.push(y.x, y.y, y.z); par.push(s, phi); }
  }
  const idx: number[] = []; const stride = PT + 1;
  for (let i = 0; i < ST; i++) for (let j = 0; j < PT; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  const sg = sliceMesh.geometry;
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  sg.setIndex(idx); sg.computeVertexNormals();
  sliceMat.color.copy(morphColor(k)).lerp(WHITE, 0.6);

  // The generating curve, riding on the surface, clipped to the rim.
  const ppts: Vector3[] = []; const prad: number[] = [];
  for (let i = 0; i <= 260; i++) {
    const P = merP(uAt(i / 260));
    if (G.distance(p0, P) > sMax) continue;
    ppts.push(embP(P)); prad.push(0.03);
  }
  sliceProfMesh.geometry.dispose();
  sliceProfMesh.geometry = ppts.length > 1 ? buildTubeGeometry(ppts, prad, 10) : new THREE.BufferGeometry();
  sliceProfMat.color.copy(morphColor(k));

  // The axis geodesic through the origin (stops at the rim).
  const apts: Vector3[] = []; const arad: number[] = [];
  const aLo = -Math.min(sMax, 0.5), aHi = sMax;
  for (let i = 0; i <= 80; i++) {
    const h = aLo + ((aHi - aLo) * i) / 80;
    apts.push(embP(G.exp(p0, axisDir.clone().multiplyScalar(h)))); arad.push(0.016);
  }
  sliceAxisMesh.geometry.dispose();
  sliceAxisMesh.geometry = buildTubeGeometry(apts, arad, 8);

  sliceBall.visible = rimReal;
  if (rimReal) { sliceBall.position.copy(embP(merP(uMax))); sliceBall.scale.setScalar(0.06); }
}

// ---- RIGHT: the surface of revolution (conformal / revolution-pole ball) -----
const NU = 200, NV = 64;
const revStage = new THREE.Group();
revStage.position.set(REV_X, 0, 0);
revStage.rotation.z = Math.PI / 2; // stand the curve up
app.scene.add(revStage);

const surfMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 },
    { along: 'v', spacing: TWO_PI / 24, color: PALETTE.slate, width: 1.3 },
  ],
});
surfMat.side = THREE.DoubleSide;
const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
revStage.add(surfMesh);
const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
revStage.add(axisMesh);
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 }));
revStage.add(rimMesh);
const bMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.06, side: THREE.BackSide }));
revStage.add(bMesh);

function rebuild(k: number): void {
  const G3 = new SpaceForm3(k);
  const cyl = G3.cylindrical();
  const ball = new RevolutionBall3(G3);

  const requested = wigglyVase();
  const dom = embeddableDomain(requested, G3, { samples: 1500 });
  const rimReal = !!dom && (dom.uMin > requested.uMin + 1e-4 || dom.uMax < requested.uMax - 1e-4);

  if (!dom) {
    surfMesh.visible = axisMesh.visible = rimMesh.visible = bMesh.visible = false;
    sliceMesh.visible = sliceProfMesh.visible = sliceAxisMesh.visible = sliceBall.visible = false;
    label.textContent = `${fmt(k)}  ·  does not embed`;
    return;
  }
  surfMesh.visible = axisMesh.visible = true;
  sliceMesh.visible = sliceProfMesh.visible = sliceAxisMesh.visible = true;

  const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, G3, { samples: 3000 });
  const uOf = (s: number): number => surface.uMin + s * (surface.uMax - surface.uMin); // LINEAR
  const hLo = prof.h(surface.uMin), hHi = prof.h(surface.uMax);
  const hMid = (hLo + hHi) / 2; // centre the (bounded) curve vertically — no ln(uMin) retreat
  const uRim = dom.uMin > requested.uMin + 1e-4 ? surface.uMin : surface.uMax;

  const figScale = revolutionBallFrameScale(k);
  const place = (r: number, th: number, hh: number): Vector3 =>
    ball.project(cyl.point(r, th, hh - hMid)).multiplyScalar(figScale);

  // The swept surface.
  buildRevolutionMesh(surfMesh.geometry, NU + 1, NV,
    (i, th) => { const u = uOf(i / NU); return place(prof.r(u), th, prof.h(u)); },
    (i, th) => [i / NU, th]);
  surfMat.color.copy(morphColor(k)).lerp(WHITE, 0.62);

  // The revolution axis: a full circle for k>0, a segment spanning the curve for k≤0.
  let aA: number, aB: number, aN: number;
  if (k > 1e-4) { aA = 0; aB = TWO_PI / Math.sqrt(k); aN = 500; } else { aA = hLo - hMid - 0.5; aB = hHi - hMid + 0.5; aN = 200; }
  const axPts: Vector3[] = []; const axRad: number[] = []; const axR = 0.016 * figScale;
  for (let i = 0; i <= aN; i++) { const hh = (k > 1e-4 ? aA + ((aB - aA) * i) / aN : hMid + (aA + ((aB - aA) * i) / aN)); axPts.push(place(0, 0, hh)); axRad.push(axR); }
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry(axPts, axRad, 8);

  // Red rim circle, only where a part fails to embed.
  rimMesh.visible = rimReal;
  if (rimReal) {
    const rRim = prof.r(uRim), hRim = prof.h(uRim);
    const pts: Vector3[] = []; const radii: number[] = []; const rimR = 0.03 * figScale;
    for (let j = 0; j <= NV; j++) { const th = (TWO_PI * j) / NV; pts.push(place(rRim, th, hRim)); radii.push(rimR); }
    rimMesh.geometry.dispose();
    rimMesh.geometry = buildTubeGeometry(pts, radii, 10);
  }

  bMesh.visible = k < 0;
  if (k < 0) bMesh.scale.setScalar((2 / Math.sqrt(-k)) * figScale);

  rebuildSlice(k, prof, surface.uMin, surface.uMax, rimReal);
  label.textContent = fmt(k);
}

app.addAnimateCallback((t) => {
  const s = Math.sin(0.28 * t);
  rebuild(s < 0 ? K0 * s : K_HI * s);
});

app.start();
