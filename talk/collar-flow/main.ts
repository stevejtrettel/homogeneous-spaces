// The COLLAR across a CONTINUUM of ambient curvatures k — a triple view, the
// sibling of pseudosphere-flow.
//
// The collar is one intrinsic surface: the hyperbolic cylinder H²/⟨z↦λz⟩, with
// a(u)=1, b(u)=waist·cosh(u) (K=−1), built around a CORE GEODESIC at its waist.
// As the ambient curvature k flows (SpaceForm(k), continuous through k=0), all
// three panels morph together:
//
// LEFT   — the abstract intrinsic DOMAIN (Poincaré disk / UHP): the fundamental
//          domain of z↦λz, with the red rims sliding in from the ideal boundary as
//          k rises past −1 (for k ≤ −1 the whole collar embeds: no rim).
// MIDDLE — the 2D MERIDIAN SLICE, SpaceForm2(k) as a geodesic-polar bowl (k<0) →
//          plane (k=0) → dome (k>0), with the collar's symmetric profile riding on
//          it, dipping to the waist (the core geodesic) and flaring to two rims.
// RIGHT  — the SURFACE OF REVOLUTION in SpaceForm3(k), in the revolution-pole ball,
//          centered on the waist: a core-geodesic waist circle + two rim circles.
//
//   npm run talk collar-flow

import * as THREE from 'three';
import { Vector3 } from 'three';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { SpaceForm2 } from '../../src/geometry/SpaceForm2';
import { snk } from '../../src/math/curvatureTrig';
import { tangentFrame } from '../../src/geometry/frames';
import { fermiSetup, fermiPoint } from '../../src/constructions';
import { projectRevolutionBall } from '../_shared/revolutionBall';
import { collar } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile, type RevolutionProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES, morphColor as sharedMorphColor, RIM_RED, WHITE, TWO_PI } from '../_shared/theme';
import { createCollarDomainView } from '../_shared/collarDomainView';
import { fmtK } from '../_shared/ui';
import { buildRevolutionMesh } from '../../src/render/mesh/revolveMesh';

const CORE = PALETTE.accent; // the core-geodesic (waist) highlight
const WAIST = 0.5; // b(u) = WAIST·cosh(u); core geodesic length L = 2π·WAIST = π
const U_REQ = 4.0; // request the collar this far up the flare both ways…
const U_FLARE = 3.0; // …and display the fully-embedded (k ≤ −1) collar out to here
const K0 = 1.5; // k sweeps within [−K0, K_HI]; full embed at k ≤ −1, rims for k > −1
const K_HI = 2.0;

// --- layout (fixed camera) --------------------------------------------------
const CAM = { x: 2.0, y: 0.4, dist: 8.0 };
const SLICE_X = 0.0; // middle column (the morphing bowl/plane/dome slice)
const REV_X = 4.6; // right column (the surface of revolution)
const SLICE_UNIT_R = 0.95; // fixed intrinsic→world scale (a curvature-k sphere is then 1/√k as big)
const SLICE_HYP_SHRINK = 0.3; // gently scale the big k<0 bowls down (smooth, =1 at k=0)
const SLICE_SMAX = 1.4; // FIXED bowl extent (geodesic radius) — keeps the k<0 hyperboloid small

const { app } = createTalkApp({ cameraDistance: CAM.dist });
app.camera.position.set(CAM.x, CAM.y, CAM.dist);
app.controls.target.set(CAM.x, 0, 0);
app.controls.update();

// ---- LEFT: the abstract collar domain --------------------------------------
const strip = createCollarDomainView('disk', { width: 340, height: 340 });
strip.el.style.cssText = [
  'position:fixed', 'left:1vw', 'top:50%', 'transform:translateY(-50%)',
  'width:min(25vw,340px)', 'z-index:9', 'pointer-events:none',
].join(';');
document.body.appendChild(strip.el);
document.body.appendChild(strip.toggleEl);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75';
document.body.appendChild(label);

// ---- colour morph (blue → green → red) -------------------------------------
const morphColor = (k: number): THREE.Color => sharedMorphColor(k, K0, K_HI);

// ---- MIDDLE: the morphing geodesic-polar slice ------------------------------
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
const sliceAxisMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
sliceStage.add(sliceAxisMesh);
const ballMat = (color: number): THREE.Material => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1 });
const sliceRim1 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), ballMat(RIM_RED));
const sliceRim2 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), ballMat(RIM_RED));
const sliceCore = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), ballMat(CORE));
sliceStage.add(sliceRim1, sliceRim2, sliceCore);

const ST = 36, PT = 56; // bowl resolution (geodesic radius × angle)

type Prof = Pick<RevolutionProfile, 'r' | 'h'>;

// Height of the geodesic-polar embedding at geodesic distance s (z = ∫√|1−cs_k²|).
function heightK(k: number, s: number): number {
  if (Math.abs(k) < 1e-9) return 0;
  if (k > 0) { const w = Math.sqrt(k); return (1 - Math.cos(w * s)) / w; }
  const w = Math.sqrt(-k); return (Math.cosh(w * s) - 1) / w;
}

let transSMax = 0; // smoothed bowl extent (persists across frames → no jerk)
function rebuildSlice(k: number, prof: Prof, uMin: number, uMax: number, rimReal: boolean): void {
  const G = new SpaceForm2(k);
  const p0 = G.origin();
  const [, axisDir] = tangentFrame(G, p0);
  const setup = fermiSetup(G, p0, axisDir);
  const merP = (u: number): Vector3 => fermiPoint(G, p0, setup, prof.h(u), prof.r(u));

  const sc = SLICE_UNIT_R * (1 - SLICE_HYP_SHRINK * Math.max(0, Math.min(1, -k)));
  // FIXED bowl extent (geodesic radius), independent of how far the surface flares —
  // so the k<0 hyperboloid stays a small fixed size instead of ballooning with the
  // (in H³, infinite) flare. The meridian and rims are clipped to it below.
  let sMaxTarget = SLICE_SMAX;
  if (k > 1e-4) sMaxTarget = Math.min(sMaxTarget, 0.985 * Math.PI / Math.sqrt(k)); // cap k>0 at the pole
  transSMax = transSMax > 0 ? transSMax + (sMaxTarget - transSMax) * 0.18 : sMaxTarget;
  const sMax = transSMax;
  const height = heightK(k, sMax);
  const emb = (s: number, phi: number): Vector3 =>
    new Vector3(snk(k, s) * Math.cos(phi) * sc, (heightK(k, s) - height * 0.5) * sc, snk(k, s) * Math.sin(phi) * sc);
  const embP = (P: Vector3): Vector3 => emb(G.distance(p0, P), Math.atan2(P.z, P.y));

  // The bowl / plane / dome (polar param s, φ).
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

  // The collar meridian, riding on the surface (linear in u; symmetric about the waist).
  const ppts: Vector3[] = []; const prad: number[] = [];
  for (let i = 0; i <= 260; i++) {
    const u = uMin + ((uMax - uMin) * i) / 260;
    const P = merP(u);
    if (G.distance(p0, P) > sMax) continue; // clip to the bowl rim
    ppts.push(embP(P)); prad.push(0.03);
  }
  sliceProfMesh.geometry.dispose();
  sliceProfMesh.geometry = ppts.length > 1 ? buildTubeGeometry(ppts, prad, 10) : new THREE.BufferGeometry();
  sliceProfMat.color.copy(morphColor(k));

  // The rotation-axis geodesic through the origin (symmetric about the waist).
  const apts: Vector3[] = []; const arad: number[] = [];
  for (let i = 0; i <= 120; i++) {
    const h = -sMax + (2 * sMax * i) / 120;
    apts.push(embP(G.exp(p0, axisDir.clone().multiplyScalar(h)))); arad.push(0.016);
  }
  sliceAxisMesh.geometry.dispose();
  sliceAxisMesh.geometry = buildTubeGeometry(apts, arad, 8);

  // The waist marker (core geodesic) and the two rims — shown only where they fall
  // within the (fixed) bowl; a far-flung rim is simply clipped with the meridian.
  sliceCore.position.copy(embP(merP(0))); sliceCore.scale.setScalar(0.06);
  const p1 = merP(uMin), p2 = merP(uMax);
  sliceRim1.visible = rimReal && G.distance(p0, p1) <= sMax;
  sliceRim2.visible = rimReal && G.distance(p0, p2) <= sMax;
  if (sliceRim1.visible) { sliceRim1.position.copy(embP(p1)); sliceRim1.scale.setScalar(0.06); }
  if (sliceRim2.visible) { sliceRim2.position.copy(embP(p2)); sliceRim2.scale.setScalar(0.06); }
}

// ---- RIGHT: the surface of revolution (revolution-pole ball) ----------------
const NU = 240, NV = 64;
const revStage = new THREE.Group();
revStage.position.set(REV_X, 0, 0);
revStage.rotation.x = -Math.PI / 2; // stand the axis up (render-z → vertical)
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
const rim1Mesh = new THREE.Mesh(new THREE.BufferGeometry(), ballMat(RIM_RED));
const rim2Mesh = new THREE.Mesh(new THREE.BufferGeometry(), ballMat(RIM_RED));
const coreMesh = new THREE.Mesh(new THREE.BufferGeometry(), ballMat(CORE));
revStage.add(rim1Mesh, rim2Mesh, coreMesh);
const bMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.06, side: THREE.BackSide }));
revStage.add(bMesh);

// Does the collar embed at this u in SpaceForm3(k)? (circumradius in range + meridian spacelike)
function embeds(G: SpaceForm3, u: number): boolean {
  const b = (uu: number): number => WAIST * Math.cosh(uu);
  const r = G.radiusForCircum(b(u));
  if (!Number.isFinite(r)) return false;
  const e = 1e-6 * Math.max(1, Math.abs(u));
  const rp = (G.radiusForCircum(b(u + e)) - G.radiusForCircum(b(u - e))) / (2 * e);
  return 1 - rp * rp >= -1e-9;
}

// The symmetric embeddable band + centered profile of the collar in SpaceForm3(k).
function profileData(G3: SpaceForm3): { prof: Prof; uMin: number; uMax: number; Rrim: number; rWaist: number; hHi: number; rimReal: boolean } | null {
  const requested = collar(WAIST, U_REQ);
  const dom = embeddableDomain(requested, G3, { samples: 1500 });
  if (!dom) return null;
  const rimReal = dom.uMax < U_REQ - 0.05;
  let uMax: number;
  if (rimReal) {
    // Refine the rim by bisection so it moves continuously with k (the scan grid steps it).
    const du = (2 * U_REQ) / 1500;
    let lo = dom.uMax, hi = dom.uMax + du;
    if (embeds(G3, lo) && !embeds(G3, hi)) {
      for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (embeds(G3, m)) lo = m; else hi = m; }
    }
    uMax = lo;
  } else {
    uMax = Math.min(dom.uMax, U_FLARE); // k ≤ −1: the whole collar embeds; just cap the display
  }
  const uMin = -uMax; // symmetric about the core geodesic
  const surface = { ...requested, uMin, uMax };
  const raw = rotationalProfile(surface, G3, { samples: 3000 });
  const hWaist0 = raw.h(0);
  const prof: Prof = { r: raw.r, h: (u: number): number => raw.h(u) - hWaist0 }; // center the waist at h = 0
  return { prof, uMin, uMax, Rrim: raw.r(uMin), rWaist: raw.r(0), hHi: prof.h(uMax), rimReal };
}

function circleGeom(place: (r: number, th: number, h: number) => Vector3, r: number, h: number, rad: number): THREE.BufferGeometry {
  const pts: Vector3[] = []; const radii: number[] = [];
  for (let j = 0; j <= NV; j++) { const th = (TWO_PI * j) / NV; pts.push(place(r, th, h)); radii.push(rad); }
  return buildTubeGeometry(pts, radii, 10);
}

function rebuild(k: number): void {
  const G3 = new SpaceForm3(k);
  const cyl = G3.cylindrical();
  const accent = morphColor(k).getHex();

  const d = profileData(G3);
  if (!d) {
    strip.setGeometry({ uRim: U_FLARE, period: TWO_PI * WAIST, color: accent, rimReal: false, coreColor: CORE });
    surfMesh.visible = axisMesh.visible = coreMesh.visible = bMesh.visible = false;
    rim1Mesh.visible = rim2Mesh.visible = false;
    sliceMesh.visible = sliceProfMesh.visible = sliceAxisMesh.visible = sliceCore.visible = sliceRim1.visible = sliceRim2.visible = false;
    label.textContent = `k = ${fmtK(k)}  ·  does not embed`;
    return;
  }
  surfMesh.visible = axisMesh.visible = coreMesh.visible = true;
  sliceMesh.visible = sliceProfMesh.visible = sliceAxisMesh.visible = sliceCore.visible = true;
  const { prof, uMin, uMax, Rrim, rWaist, hHi, rimReal } = d;

  strip.setGeometry({ uRim: uMax, period: TWO_PI * WAIST, color: accent, rimReal, coreColor: CORE });
  strip.setSweep(TWO_PI);

  const figScale = k > 1e-4 ? 1 / Math.sqrt(1 + k) : 1.5 - 0.5 * Math.exp(k);
  const place = (r: number, th: number, h: number): Vector3 =>
    projectRevolutionBall(cyl.point(r, th, h), k).multiplyScalar(figScale);

  // The swept surface (linear in u).
  buildRevolutionMesh(surfMesh.geometry, NU + 1, NV,
    (i, th) => { const u = uMin + (i / NU) * (uMax - uMin); return place(prof.r(u), th, prof.h(u)); },
    (i, th) => [i / NU, th]);
  surfMat.color.copy(morphColor(k)).lerp(WHITE, 0.62);

  // The revolution axis: a full great circle for k>0, a segment for k≤0.
  let aA: number, aB: number, aN: number;
  if (k > 1e-4) { aA = 0; aB = TWO_PI / Math.sqrt(k); aN = 500; } else { aA = -(hHi + 0.6); aB = hHi + 0.6; aN = 200; }
  const axPts: Vector3[] = []; const axRad: number[] = []; const axR = 0.016 * figScale;
  for (let i = 0; i <= aN; i++) { const h = aA + ((aB - aA) * i) / aN; axPts.push(place(0, 0, h)); axRad.push(axR); }
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry(axPts, axRad, 8);

  // The core-geodesic WAIST circle (accent) and the two RED rim circles (none if whole-embed).
  coreMesh.geometry.dispose();
  coreMesh.geometry = circleGeom(place, rWaist, 0, 0.03 * figScale);
  rim1Mesh.visible = rim2Mesh.visible = rimReal;
  if (rimReal) {
    rim1Mesh.geometry.dispose(); rim1Mesh.geometry = circleGeom(place, Rrim, hHi, 0.03 * figScale);
    rim2Mesh.geometry.dispose(); rim2Mesh.geometry = circleGeom(place, Rrim, -hHi, 0.03 * figScale);
  }

  bMesh.visible = k < 0;
  if (k < 0) { bMesh.scale.setScalar((2 / Math.sqrt(-k)) * figScale); bMesh.position.set(0, 0, 0); }

  rebuildSlice(k, prof, uMin, uMax, rimReal);
  label.textContent = `k = ${fmtK(k)}`;
}

app.addAnimateCallback((t) => {
  const s = Math.sin(0.28 * t); // sweep k from −K0 up to K_HI and back, dwelling at the ends
  rebuild(s < 0 ? K0 * s : K_HI * s);
});

app.start();
