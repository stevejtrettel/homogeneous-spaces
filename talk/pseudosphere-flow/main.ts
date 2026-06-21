// The pseudosphere across a CONTINUUM of ambient curvatures — a triple view.
//
// The pseudosphere is one intrinsic surface (ds² = (du²+dθ²)/u², a patch of H²).
// As the ambient curvature k flows hyperbolic → Euclidean → spherical (SpaceForm(k),
// continuous in k), all three panels morph together:
//
// LEFT (tall)  — the abstract intrinsic DOMAIN in the upper half-plane: the
//                embeddable band slides up/down the strip as the rim moves with k.
// MIDDLE       — the 2D MERIDIAN SLICE, SpaceForm2(k) drawn as its quadric embedding
//                (cs_k/sn_k, analytic through k=0): a hyperboloid bowl (k<0) → a flat
//                plane (k=0) → a sphere dome (k>0), with the profile curve on it.
// RIGHT        — the SURFACE OF REVOLUTION in SpaceForm3(k), drawn in the unified
//                conformal / revolution-pole ball, morphing in lockstep.
//
//   npm run talk pseudosphere-flow

import * as THREE from 'three';
import { Vector3, Vector4 } from 'three';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { SpaceForm2 } from '../../src/geometry/SpaceForm2';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { snk, csk } from '../../src/math/curvatureTrig';
import { tangentFrame } from '../../src/geometry/frames';
import { fermiSetup, fermiPoint } from '../_shared/constructions';
import { projectRevolutionBall } from '../_shared/revolutionBall';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';
import { createDomainView } from '../_shared/domainView';

const RED = 0xd83b30;
const K0 = 2.0; // k sweeps within [−K0, K_HI]
const K_HI = 2.0;
const U_FLOOR = 0.35;
const U_REQ = 400; // FAR up the cusp (grows like ln u) — spherical wraps fully, no top edge
const U_WINDOW: [number, number] = [U_FLOOR, U_REQ];
const TWO_PI = 2 * Math.PI;
const WHITE = new THREE.Color(0xffffff);

// How to draw the middle meridian slice:
//   'transition' — geodesic-polar embedding about the origin (2d-transition style): a
//                  bowl (k<0) → plane (k=0) → dome (k>0). Circle circumferences are
//                  exact (2π·sn_k); the radial direction is stretched for k<0 (Hilbert
//                  — no isometric H² surface of revolution). The meridian rides on it.
//   'fermi'   — FLAT Fermi coordinates: x = r (perp distance), y = h (along axis).
//               Axis straight, cusp always narrows toward it — but a static rectangle.
//   'disk'    — a conformal chart (SpaceFormDisk): Poincaré disk / plane / stereographic.
//   'quadric' — the quadric EMBEDDING: hyperboloid bowl → plane → sphere dome.
// Flip this to switch; all renderers are kept below. Typed `string` so the literal
// doesn't narrow and trip the comparisons.
const SLICE_MODE: string = 'transition';

// --- layout (fixed camera; tune to taste) -----------------------------------
const CAM = { x: 2.65, y: 0.5, dist: 8.6 }; // same distance as before (no zoom-out)…
const SLICE_X = 0.3; // middle column (the morphing quadric slice)
const REV_X = 5.5; // right column (the surface of revolution) — …just a wider gap from the slice
const SLICE_SIZE = 1.5; // display half-size of the slice (the column half-height it may fill)
// ('transition') FIXED world radius of the unit-curvature sphere. With a fixed
// intrinsic→world scale a curvature-k sphere appears 1/√k as big (its true radius),
// so spheres shrink as curvature grows; bowls/plane fill the column (clamped to SLICE_SIZE).
const SLICE_UNIT_R = 0.95;
// ('transition') let the bowl (k<0) reach past the column by this factor, so it
// extends far enough to carry the meridian (the radial direction stretches there).
const SLICE_HYP_EXTEND = 1.0; // ('transition') how far past the meridian the bowl is drawn (1 = curve reaches the edge)
const SLICE_HYP_SHRINK = 0.3; // ('transition') gently scale the big k<0 bowls down (0 = off), smooth from k=0
const SLICE_RCAP = 1.5; // how far out (perp) the slice is drawn
const SLICE_HSPAN = 1.7; // how far up the cusp the slice is drawn (in h) — short enough to sit on the bowl

const { app } = createTalkApp({ cameraDistance: CAM.dist });
app.camera.position.set(CAM.x, CAM.y, CAM.dist);
app.controls.target.set(CAM.x, 0, 0);
app.controls.update();

// ---- LEFT: the abstract domain, a tall strip up the left edge ---------------
const chart = createDomainView('uhp', { width: 260, height: 900 });
chart.el.style.cssText = [
  'position:fixed', 'left:0.6vw', 'top:0', 'height:100vh', 'z-index:9',
  'pointer-events:none', 'display:flex', 'align-items:center',
].join(';');
const chartSvg = chart.el.querySelector('svg');
if (chartSvg) { chartSvg.style.height = '95vh'; chartSvg.style.width = 'auto'; chartSvg.removeAttribute('width'); }
document.body.appendChild(chart.el);
document.body.appendChild(chart.toggleEl);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75';
document.body.appendChild(label);
const fmt = (k: number): string => `${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`;

// ---- colour morph (blue → green → red) --------------------------------------
const cEuc = new THREE.Color(FAMILIES.euclidean.axis);
const cHyp = new THREE.Color(FAMILIES.hyperbolic.axis);
const cSph = new THREE.Color(FAMILIES.spherical.axis);
function morphColor(k: number): THREE.Color {
  const c = cEuc.clone();
  return k < 0 ? c.lerp(cHyp, Math.min(1, -k / K0)) : c.lerp(cSph, Math.min(1, k / K_HI));
}

// ---- MIDDLE: the morphing quadric slice -------------------------------------
// Oriented so the k=0 plane stands vertical facing the camera, axis vertical; the
// bowl (k<0) recedes, the dome (k>0) bulges toward us. The extra tilt gives form.
const sliceStage = new THREE.Group();
sliceStage.position.set(SLICE_X, 0, 0);
// 'fermi'/'disk' are flat (face the camera); 'quadric'/'transition' are tilted to
// show the bowl/dome.
if (SLICE_MODE === 'quadric') sliceStage.rotation.set(-Math.PI / 2 + 0.32, 0, 0);
else if (SLICE_MODE === 'transition') sliceStage.rotation.set(-0.5, 0, 0);
app.scene.add(sliceStage);

const sliceMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 0.4, color: PALETTE.slateDark, width: 1.2 }, // constant h
    { along: 'v', spacing: 0.4, color: PALETTE.slate, width: 1.1 }, // constant r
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
const sliceBallMat = new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.3, clearcoat: 1 });
const sliceBall = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), sliceBallMat);
sliceStage.add(sliceBall);

const SU = 40, SV = 28; // slice surface resolution (h × r)

type Prof = { r: (u: number) => number; h: (u: number) => number };

// --- 'quadric' renderer: the morphing hyperboloid / plane / sphere -----------
function rebuildSliceQuadric(k: number, prof: Prof, uMin: number, uMax: number, rimReal: boolean): void {
  const G = new SpaceForm2(k);
  const p0 = G.origin();
  const [, axisDir] = tangentFrame(G, p0);
  const setup = fermiSetup(G, p0, axisDir);
  // Quadric embedding (HyperboloidModel, up=0): render (x,y,z) = (p₁, p₀−1, p₂).
  // Held ~constant in apparent size: scale by 1/extent, where extent grows with |k|.
  const extent = Math.max(snk(k, SLICE_RCAP), Math.abs(csk(k, SLICE_HSPAN) - 1), 0.6);
  const sc = SLICE_SIZE / extent;
  const emb = (p: Vector3): Vector3 => new Vector3(p.y * sc, (p.x - 1) * sc, p.z * sc);

  const hLo = prof.h(uMin);
  const hHi = Math.min(prof.h(uMax), hLo + SLICE_HSPAN); // cap how far up the cusp the slice runs

  // The half-region surface (r ∈ [0, RCAP], h ∈ [hLo, hHi]). Hoist the per-row
  // transvection (the foot + transported normal) out of the inner r-loop.
  const pos: number[] = []; const par: number[] = [];
  for (let i = 0; i <= SU; i++) {
    const h = hLo + ((hHi - hLo) * i) / SU;
    const iso = G.transvection(p0, setup.dir, h);
    const g = G.apply(iso, p0);
    const qs = G.apply(iso, setup.q0);
    const n = G.log(g, qs); const nlen = Math.sqrt(Math.abs(G.metric(g, n, n)));
    const normal = nlen > 1e-12 ? n.multiplyScalar(1 / nlen) : n;
    for (let j = 0; j <= SV; j++) {
      const r = (SLICE_RCAP * j) / SV;
      const y = emb(G.exp(g, normal.clone().multiplyScalar(r)));
      pos.push(y.x, y.y, y.z); par.push(h, r);
    }
  }
  const idx: number[] = []; const stride = SV + 1;
  for (let i = 0; i < SU; i++) for (let j = 0; j < SV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  const sg = sliceMesh.geometry;
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  sg.setIndex(idx); sg.computeVertexNormals();
  sliceMat.color.copy(morphColor(k)).lerp(WHITE, 0.6);

  // The profile curve on the slice (the part within the drawn region), traced via Fermi.
  const lnLo = Math.log(uMin), lnHi = Math.log(uMax);
  const ppts: Vector3[] = []; const prad: number[] = [];
  for (let i = 0; i <= 200; i++) {
    const u = Math.exp(lnLo + (i / 200) * (lnHi - lnLo));
    if (prof.h(u) > hHi) break;
    ppts.push(emb(fermiPoint(G, p0, setup, prof.h(u), prof.r(u)))); prad.push(0.03 * sc);
  }
  sliceProfMesh.geometry.dispose();
  sliceProfMesh.geometry = ppts.length > 1 ? buildTubeGeometry(ppts, prad, 10) : new THREE.BufferGeometry();
  sliceProfMat.color.copy(morphColor(k));

  // The axis (r = 0) geodesic.
  const apts: Vector3[] = []; const arad: number[] = [];
  for (let i = 0; i <= 80; i++) { const h = hLo - 0.3 + ((hHi - hLo + 0.6) * i) / 80; apts.push(emb(fermiPoint(G, p0, setup, h, 0))); arad.push(0.016 * sc); }
  sliceAxisMesh.geometry.dispose();
  sliceAxisMesh.geometry = buildTubeGeometry(apts, arad, 8);

  // The red rim ball where the curve stops (only where there is a real rim).
  sliceBall.visible = rimReal;
  if (rimReal) {
    const Rmax = prof.r(uMin);
    sliceBall.position.copy(emb(fermiPoint(G, p0, setup, hLo, Rmax)));
    sliceBall.scale.setScalar(0.06 * sc);
  }
}

// --- 'disk' renderer: a single FLAT conformal chart (Poincaré / plane / stereo) ---
function rebuildSliceDisk(k: number, prof: Prof, uMin: number, uMax: number, rimReal: boolean): void {
  const G = new SpaceForm2(k);
  const model = new SpaceFormDisk(G);
  const p0 = G.origin();
  const [, axisDir] = tangentFrame(G, p0);
  const setup = fermiSetup(G, p0, axisDir);
  const proj = (p: Vector3): Vector3 => model.project(p); // flat (x, y, 0)

  const hLo = prof.h(uMin);
  let rCap = SLICE_RCAP;
  let hHi = Math.min(prof.h(uMax), hLo + SLICE_HSPAN);
  // Stereographic projection diverges at the antipode (geodesic distance π/√k from
  // the origin) for k>0. Shrink the DRAWN region (backing + axis) so its far corners
  // stay safely inside that — otherwise a vertex shoots to infinity and the fit
  // collapses. (The profile itself lives in the static patch, well clear of this.)
  if (k > 1e-4) {
    const dSafe = 0.85 * Math.PI / Math.sqrt(k);
    for (let it = 0; it < 5; it++) {
      let dmax = 0;
      for (const [h, r] of [[hHi, rCap], [hLo, rCap], [hHi, 0]] as [number, number][]) {
        dmax = Math.max(dmax, G.distance(p0, fermiPoint(G, p0, setup, h, r)));
      }
      if (dmax <= dSafe) break;
      const f = dSafe / dmax;
      rCap *= f; hHi = hLo + (hHi - hLo) * f;
    }
  }
  const aLo = hLo - 0.3;
  const aHi = k > 1e-4 ? Math.min(hHi + 0.3, hLo + (hHi - hLo) + 0.15) : hHi + 0.3;

  // Per-frame centre + scale (smooth in k ⇒ no jitter): fit the region's bbox.
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (let i = 0; i <= 12; i++) {
    const h = hLo - 0.2 + ((hHi - hLo + 0.4) * i) / 12;
    for (const r of [0, rCap]) {
      const y = proj(fermiPoint(G, p0, setup, h, r));
      minx = Math.min(minx, y.x); maxx = Math.max(maxx, y.x); miny = Math.min(miny, y.y); maxy = Math.max(maxy, y.y);
    }
  }
  const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
  const half = Math.max((maxx - minx) / 2, (maxy - miny) / 2, 1e-3);
  const sc = SLICE_SIZE / half;
  const emb = (p: Vector3): Vector3 => { const y = proj(p); return new Vector3((y.x - cx) * sc, (y.y - cy) * sc, 0); };

  const pos: number[] = []; const par: number[] = [];
  for (let i = 0; i <= SU; i++) {
    const h = hLo + ((hHi - hLo) * i) / SU;
    const iso = G.transvection(p0, setup.dir, h);
    const g = G.apply(iso, p0);
    const qs = G.apply(iso, setup.q0);
    const n = G.log(g, qs); const nlen = Math.sqrt(Math.abs(G.metric(g, n, n)));
    const normal = nlen > 1e-12 ? n.multiplyScalar(1 / nlen) : n;
    for (let j = 0; j <= SV; j++) {
      const r = (rCap * j) / SV;
      const y = emb(G.exp(g, normal.clone().multiplyScalar(r)));
      pos.push(y.x, y.y, y.z); par.push(h, r);
    }
  }
  const idx: number[] = []; const stride = SV + 1;
  for (let i = 0; i < SU; i++) for (let j = 0; j < SV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  const sg = sliceMesh.geometry;
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  sg.setIndex(idx); sg.computeVertexNormals();
  sliceMat.color.copy(morphColor(k)).lerp(WHITE, 0.6);

  const lnLo = Math.log(uMin), lnHi = Math.log(uMax);
  const ppts: Vector3[] = []; const prad: number[] = [];
  for (let i = 0; i <= 200; i++) {
    const u = Math.exp(lnLo + (i / 200) * (lnHi - lnLo));
    if (prof.h(u) > hHi) break;
    ppts.push(emb(fermiPoint(G, p0, setup, prof.h(u), prof.r(u)))); prad.push(0.028);
  }
  sliceProfMesh.geometry.dispose();
  sliceProfMesh.geometry = ppts.length > 1 ? buildTubeGeometry(ppts, prad, 10) : new THREE.BufferGeometry();
  sliceProfMat.color.copy(morphColor(k));

  const apts: Vector3[] = []; const arad: number[] = [];
  for (let i = 0; i <= 80; i++) { const h = aLo + ((aHi - aLo) * i) / 80; apts.push(emb(fermiPoint(G, p0, setup, h, 0))); arad.push(0.015); }
  sliceAxisMesh.geometry.dispose();
  sliceAxisMesh.geometry = buildTubeGeometry(apts, arad, 8);

  sliceBall.visible = rimReal;
  if (rimReal) {
    sliceBall.position.copy(emb(fermiPoint(G, p0, setup, hLo, prof.r(uMin))));
    sliceBall.scale.setScalar(0.055);
  }
}

// --- 'fermi' renderer: flat Fermi coordinates (x = r, y = h), axis straight ------
// No projection at all — just the intrinsic (perpendicular distance, along-axis)
// coordinates, so the cusp always narrows toward the straight axis. The geometry's
// k shows through the embedded profile (r(u), h(u)) and the rim, not the chart.
function rebuildSliceFermi(k: number, prof: Prof, uMin: number, uMax: number, rimReal: boolean): void {
  const hLo = prof.h(uMin);
  const hHi = Math.min(prof.h(uMax), hLo + SLICE_HSPAN);
  const Rmax = prof.r(uMin);
  const rCap = Math.max(SLICE_RCAP, Rmax * 1.05); // backing covers the profile's widest

  const cx = rCap / 2, cy = (hLo + hHi) / 2;
  const sc = SLICE_SIZE / Math.max(rCap / 2, (hHi - hLo) / 2, 1e-3);
  const emb = (r: number, h: number): Vector3 => new Vector3((r - cx) * sc, (h - cy) * sc, 0);

  const pos: number[] = []; const par: number[] = [];
  for (let i = 0; i <= SU; i++) {
    const h = hLo + ((hHi - hLo) * i) / SU;
    for (let j = 0; j <= SV; j++) {
      const r = (rCap * j) / SV; const y = emb(r, h);
      pos.push(y.x, y.y, y.z); par.push(h, r);
    }
  }
  const idx: number[] = []; const stride = SV + 1;
  for (let i = 0; i < SU; i++) for (let j = 0; j < SV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  const sg = sliceMesh.geometry;
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  sg.setIndex(idx); sg.computeVertexNormals();
  sliceMat.color.copy(morphColor(k)).lerp(WHITE, 0.6);

  const lnLo = Math.log(uMin), lnHi = Math.log(uMax);
  const ppts: Vector3[] = []; const prad: number[] = [];
  for (let i = 0; i <= 200; i++) {
    const u = Math.exp(lnLo + (i / 200) * (lnHi - lnLo));
    if (prof.h(u) > hHi) break;
    ppts.push(emb(prof.r(u), prof.h(u))); prad.push(0.028);
  }
  sliceProfMesh.geometry.dispose();
  sliceProfMesh.geometry = ppts.length > 1 ? buildTubeGeometry(ppts, prad, 10) : new THREE.BufferGeometry();
  sliceProfMat.color.copy(morphColor(k));

  const apts: Vector3[] = []; const arad: number[] = [];
  for (let i = 0; i <= 60; i++) { const h = hLo - 0.3 + ((hHi - hLo + 0.6) * i) / 60; apts.push(emb(0, h)); arad.push(0.015); }
  sliceAxisMesh.geometry.dispose();
  sliceAxisMesh.geometry = buildTubeGeometry(apts, arad, 8);

  sliceBall.visible = rimReal;
  if (rimReal) { sliceBall.position.copy(emb(Rmax, hLo)); sliceBall.scale.setScalar(0.055); }
}

// --- 'transition' renderer: geodesic-polar embedding (2d-transition style) -------
// Radius ρ = sn_k(s), height z = ∫√|1−cs_k²| (closed form below) at geodesic distance s.
function heightK(k: number, s: number): number {
  if (Math.abs(k) < 1e-9) return 0;
  if (k > 0) { const w = Math.sqrt(k); return (1 - Math.cos(w * s)) / w; }
  const w = Math.sqrt(-k); return (Math.cosh(w * s) - 1) / w;
}

let transSMax = 0; // smoothed bowl extent (persists across frames)
function rebuildSliceTransition(k: number, prof: Prof, uMin: number, uMax: number, rimReal: boolean): void {
  const G = new SpaceForm2(k);
  const p0 = G.origin();
  const [, axisDir] = tangentFrame(G, p0);
  const setup = fermiSetup(G, p0, axisDir);
  const lnLo = Math.log(uMin), lnHi = Math.log(uMax);

  const hLo = prof.h(uMin);
  const hHi = Math.min(prof.h(uMax), hLo + SLICE_HSPAN);
  const merP = (u: number): Vector3 => fermiPoint(G, p0, setup, prof.h(u), prof.r(u));

  // ONE intrinsic→world scale (a curvature-k sphere is then 1/√k as big — true size),
  // with a gentle SHRINK of the big hyperbolic bowls (smooth, =1 at k=0).
  const sc = SLICE_UNIT_R * (1 - SLICE_HYP_SHRINK * Math.max(0, Math.min(1, -k)));

  // How far the meridian reaches (geodesic distance from the apex) — taken from the two
  // ENDPOINTS (flare at uMin, cusp at hHi), which are smooth in k. A sampled max stepped
  // as the argmax jumped and sinh amplified it into the jerkiness.
  const sMaxNeed = Math.max(G.distance(p0, merP(uMin)), hHi);
  let sMaxTarget = Math.max(0.3, sMaxNeed * SLICE_HYP_EXTEND);
  if (k > 1e-4) sMaxTarget = Math.min(sMaxTarget, 0.985 * Math.PI / Math.sqrt(k)); // cap k>0 at the pole
  // Temporal smoothing: embeddableDomain snaps uMin/uMax to its scan grid, so the extent
  // (and thus the cosh/sinh vertical centering) steps; easing it kills the jerk in BOTH
  // the surface and the curve riding on it.
  transSMax = transSMax > 0 ? transSMax + (sMaxTarget - transSMax) * 0.18 : sMaxTarget;
  const sMax = transSMax;
  const height = heightK(k, sMax);
  const emb = (s: number, phi: number): Vector3 =>
    new Vector3(snk(k, s) * Math.cos(phi) * sc, (heightK(k, s) - height * 0.5) * sc, snk(k, s) * Math.sin(phi) * sc);
  const embP = (P: Vector3): Vector3 => emb(G.distance(p0, P), Math.atan2(P.z, P.y)); // geodesic-polar of a point

  // The whole surface (a bowl / plane / dome), polar param (s, φ).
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

  // The pseudosphere meridian, riding on the surface.
  const ppts: Vector3[] = []; const prad: number[] = [];
  const hCap = hHi + 0.8; // generous u-cap; the real limit is the bowl rim (sMax)
  for (let i = 0; i <= 260; i++) {
    const u = Math.exp(lnLo + (i / 260) * (lnHi - lnLo));
    if (prof.h(u) > hCap) break;
    const P = merP(u);
    if (G.distance(p0, P) > sMax) continue; // clip to the bowl rim → the curve runs to the edge
    ppts.push(embP(P)); prad.push(0.03);
  }
  sliceProfMesh.geometry.dispose();
  sliceProfMesh.geometry = ppts.length > 1 ? buildTubeGeometry(ppts, prad, 10) : new THREE.BufferGeometry();
  sliceProfMat.color.copy(morphColor(k));

  // The axis geodesic through the origin (a full meridian line of the surface).
  const apts: Vector3[] = []; const arad: number[] = [];
  const aLo = hLo - 0.3, aHi = sMax; // stop at the bowl rim, don't poke past it
  for (let i = 0; i <= 80; i++) {
    const h = aLo + ((aHi - aLo) * i) / 80;
    apts.push(embP(G.exp(p0, axisDir.clone().multiplyScalar(h)))); arad.push(0.016);
  }
  sliceAxisMesh.geometry.dispose();
  sliceAxisMesh.geometry = buildTubeGeometry(apts, arad, 8);

  sliceBall.visible = rimReal;
  if (rimReal) { sliceBall.position.copy(embP(merP(uMin))); sliceBall.scale.setScalar(0.06); }
}

const rebuildSlice = SLICE_MODE === 'transition' ? rebuildSliceTransition
  : SLICE_MODE === 'fermi' ? rebuildSliceFermi
    : SLICE_MODE === 'disk' ? rebuildSliceDisk : rebuildSliceQuadric;

// ---- RIGHT: the surface of revolution (conformal / revolution-pole ball) -----
// Pushed off the ball centre so the axis curves (circle k>0 / line k=0 / arc k<0),
// standing the long cusp up. Largely the original pseudosphere-flow projection.
const OFFSET = new Vector4(0, 0, -1, 0);
const D0 = 1.0;
const NU = 320, NV = 64;
const revStage = new THREE.Group();
revStage.position.set(REV_X, -0.4, 0);
revStage.rotation.z = Math.PI / 2; // stand the cusp up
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
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.35, clearcoat: 1 }));
revStage.add(rimMesh);
const bMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.06, side: THREE.BackSide }));
revStage.add(bMesh);

// Does the pseudosphere embed at this u? (circumradius in range + meridian spacelike)
function embeds(G: SpaceForm3, u: number): boolean {
  const r = G.radiusForCircum(1 / u);
  if (!Number.isFinite(r)) return false;
  const e = 1e-6 * Math.max(1, u);
  const rp = (G.radiusForCircum(1 / (u + e)) - G.radiusForCircum(1 / (u - e))) / (2 * e);
  const a = 1 / u;
  return a * a - rp * rp >= -1e-9;
}

function rebuild(k: number): void {
  const G3 = new SpaceForm3(k);
  const cyl = G3.cylindrical();
  const accent = morphColor(k).getHex();

  const requested = pseudosphere(U_FLOOR, U_REQ);
  const dom = embeddableDomain(requested, G3, { samples: 1500 });
  const rimReal = !!dom && dom.uMin > U_FLOOR * 1.5;

  if (!dom) {
    chart.setGeometry({ domain: null, uWindow: U_WINDOW, color: accent, rimReal: false });
    surfMesh.visible = axisMesh.visible = rimMesh.visible = bMesh.visible = false;
    sliceMesh.visible = sliceProfMesh.visible = sliceAxisMesh.visible = sliceBall.visible = false;
    label.textContent = `k = ${fmt(k)}  ·  does not embed`;
    return;
  }
  surfMesh.visible = axisMesh.visible = true;
  sliceMesh.visible = sliceProfMesh.visible = sliceAxisMesh.visible = true;

  // Refine the rim so it (and the chart band) move continuously with k.
  let uMin = dom.uMin;
  if (rimReal) {
    const du = (U_REQ - U_FLOOR) / 1500;
    let lo = uMin - du, hi = uMin;
    if (!embeds(G3, lo) && embeds(G3, hi)) {
      for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (embeds(G3, m)) hi = m; else lo = m; }
      uMin = hi;
    }
  }

  chart.setGeometry({ domain: { uMin, uMax: dom.uMax }, uWindow: U_WINDOW, color: accent, rimReal });
  chart.setSweep(TWO_PI);

  const surface = { ...requested, uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, G3, { samples: 5000 });
  const lnLo = Math.log(surface.uMin), lnHi = Math.log(surface.uMax);
  const uOf = (s: number): number => Math.exp(lnLo + s * (lnHi - lnLo));
  const dLess = Math.log(surface.uMin); // retreat: rim sits at ĥ = ln(uMin)

  const offset = G3.transvection(G3.origin(), OFFSET, D0);
  const A0 = projectRevolutionBall(G3.apply(offset, G3.origin()), k);
  const figScale = k > 1e-4 ? 1 / Math.sqrt(1 + k) : 1.5 - 0.5 * Math.exp(k);
  const place = (r: number, th: number, hh: number): Vector3 =>
    k > 1e-4
      ? projectRevolutionBall(cyl.point(r, th, hh), k).multiplyScalar(figScale)
      : projectRevolutionBall(G3.apply(offset, cyl.point(r, th, hh)), k).sub(A0).multiplyScalar(figScale);

  // The swept surface (log-spaced in u).
  const pos: number[] = []; const par: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const fu = i / NU; const u = uOf(fu);
    const r = prof.r(u), hh = prof.h(u) + dLess;
    for (let j = 0; j <= NV; j++) {
      const th = (TWO_PI * j) / NV; const y = place(r, th, hh);
      pos.push(y.x, y.y, y.z); par.push(fu, th);
    }
  }
  const idx: number[] = []; const stride = NV + 1;
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = surfMesh.geometry;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx); g.computeVertexNormals();
  surfMat.color.copy(morphColor(k)).lerp(WHITE, 0.62);

  // The revolution axis: a full circle for k>0, a segment for k≤0.
  const cuspH = prof.h(surface.uMax) + dLess;
  let aA: number, aB: number, aN: number;
  if (k > 1e-4) { aA = 0; aB = TWO_PI / Math.sqrt(k); aN = 500; } else { aA = -1.0; aB = cuspH + 0.6; aN = 200; }
  const axPts: Vector3[] = []; const axRad: number[] = []; const axR = 0.016 * figScale;
  for (let i = 0; i <= aN; i++) { const hh = aA + ((aB - aA) * i) / aN; axPts.push(place(0, 0, hh)); axRad.push(axR); }
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry(axPts, axRad, 8);

  // Red rim circle (the hard embedding edge), only where it is real.
  rimMesh.visible = rimReal;
  if (rimReal) {
    const rRim = prof.r(surface.uMin);
    const pts: Vector3[] = []; const radii: number[] = []; const rimR = 0.03 * figScale;
    for (let j = 0; j <= NV; j++) { const th = (TWO_PI * j) / NV; pts.push(place(rRim, th, dLess)); radii.push(rimR); }
    rimMesh.geometry.dispose();
    rimMesh.geometry = buildTubeGeometry(pts, radii, 10);
  }

  bMesh.visible = k < 0;
  if (k < 0) { bMesh.scale.setScalar((2 / Math.sqrt(-k)) * figScale); bMesh.position.copy(A0).multiplyScalar(-figScale); }

  // The middle slice (uses the same profile).
  rebuildSlice(k, prof, surface.uMin, surface.uMax, rimReal);

  label.textContent = `k = ${fmt(k)}`;
}

app.addAnimateCallback((t) => {
  const s = Math.sin(0.28 * t); // sweep k from −K0 up to K_HI and back, dwelling at the ends
  rebuild(s < 0 ? K0 * s : K_HI * s);
});

app.start();
