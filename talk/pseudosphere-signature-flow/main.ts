// The pseudosphere across BOTH signatures at once — the Riemannian and Lorentzian
// surfaces of revolution side by side, fed by ONE fundamental domain.
//
// The pseudosphere is one intrinsic surface (ds² = (du²+dθ²)/u², a patch of H²). For
// ambient curvature k its meridian turns NULL at the shared rim u⋆ = √(1+k), and that
// single line splits the upper-half-plane domain in two:
//
//   ABOVE u⋆ → embeds in the RIEMANNIAN space form SpaceForm3(k)        (purple)
//   BELOW u⋆ → embeds in the LORENTZIAN space form LorentzSpaceForm3(k) (yellow)
//
// LEFT   — the LORENTZIAN surface of revolution about the timelike axis, in the unified
//          global chart (de Sitter crosses the cosmological horizon → gold cylinder;
//          Minkowski flares to the light cone; AdS flares to the conformal boundary).
//          For k ≤ −1 nothing embeds — the panel is empty, and that is the theorem.
// CENTER — the two-coloured fundamental domain (UHP), split at the red null rim u⋆.
// RIGHT  — the RIEMANNIAN surface of revolution in the revolution-pole conformal ball
//          (hyperbolic bowl k<0 → Euclidean pseudosphere k=0 → spherical cap k>0).
//
// One k sweeps everything in lockstep.
//
//   npm run talk pseudosphere-signature-flow

import * as THREE from 'three';
import { Vector3, Vector4 } from 'three';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { LorentzSpaceForm3 } from '../../src/geometry/LorentzSpaceForm3';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { projectRevolutionBall } from '../_shared/revolutionBall';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES, RIM_RED, WHITE, TWO_PI } from '../_shared/theme';
import { createSplitDomainView } from '../_shared/splitDomainView';
import { buildRevolutionMesh, fitStage, newFitState, pseudosphereEmbeds, dsMeridian } from '../_shared/revolutionFlow';
import { fmtK, createLabel } from '../_shared/ui';

const K0 = 2.0; // k sweeps within [−K0, K0]; the Lorentzian side empties at k ≤ −1
const PURPLE = PALETTE.purple; // Riemannian
const YELLOW = PALETTE.yellow; // Lorentzian

const FIT = 2.5; // on-screen size each flow is normalised to as k sweeps

// Per-surface placement. fitStage centres each surface's bounding box at its pivot
// origin, so these offsets translate the (already-centred) surfaces independently —
// nudge them freely (or drag them live; see below) to frame each one beside the strip.
const RIEM_OFFSET = new Vector3(3.0, 0, 0); // RIGHT: Riemannian
const LOR_OFFSET = new Vector3(-3.0, 0, 0); // LEFT: Lorentzian

const { app } = createTalkApp({ cameraDistance: 11 });
app.camera.position.set(0, 0.6, 11);
app.controls.target.set(0, 0, 0);
app.controls.update();

// ---- CENTER: the two-coloured fundamental domain ----------------------------
const DOMAIN_WINDOW: [number, number] = [0.05, 60];
const split = createSplitDomainView({ width: 240, height: 820 });
split.el.style.cssText = [
  'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
  'height:92vh', 'z-index:9', 'pointer-events:none', 'display:flex', 'align-items:center',
].join(';');
const splitSvg = split.el.querySelector('svg');
if (splitSvg) { splitSvg.style.height = '92vh'; splitSvg.style.width = 'auto'; splitSvg.removeAttribute('width'); }
document.body.appendChild(split.el);

const label = createLabel('bottom');

// =============================================================================
// RIGHT: the RIEMANNIAN surface of revolution (revolution-pole conformal ball).
// =============================================================================
const R_OFFSET = new Vector4(0, 0, -1, 0);
const R_D0 = 1.0;
const R_FLOOR = 0.35, R_REQ = 400;
const RNU = 320, RNV = 64;
const riemFit = newFitState();

const riemPivot = new THREE.Group();
riemPivot.position.copy(RIEM_OFFSET);
app.scene.add(riemPivot);
const riemStage = new THREE.Group();
riemStage.rotation.z = Math.PI / 2; // stand the cusp up
riemPivot.add(riemStage);

const riemSurfMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 },
    { along: 'v', spacing: TWO_PI / 24, color: PALETTE.slate, width: 1.3 },
  ],
});
riemSurfMat.side = THREE.DoubleSide;
const riemSurf = new THREE.Mesh(new THREE.BufferGeometry(), riemSurfMat);
riemStage.add(riemSurf);
const riemAxis = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
riemStage.add(riemAxis);
const riemRim = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 }));
riemStage.add(riemRim);
const riemBall = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.06, side: THREE.BackSide }));
riemStage.add(riemBall);

function rebuildRiemannian(k: number): void {
  const G3 = new SpaceForm3(k);
  const cyl = G3.cylindrical();

  const requested = pseudosphere(R_FLOOR, R_REQ);
  const dom = embeddableDomain(requested, G3, { samples: 1500 });
  const rimReal = !!dom && dom.uMin > R_FLOOR * 1.5;

  if (!dom) {
    riemSurf.visible = riemAxis.visible = riemRim.visible = riemBall.visible = false;
    return;
  }
  riemSurf.visible = riemAxis.visible = true;

  // Refine the rim so it (and the chart band) move continuously with k.
  let uMin = dom.uMin;
  if (rimReal) {
    const du = (R_REQ - R_FLOOR) / 1500;
    let lo = uMin - du, hi = uMin;
    if (!pseudosphereEmbeds(G3, lo) && pseudosphereEmbeds(G3, hi)) {
      for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (pseudosphereEmbeds(G3, m)) hi = m; else lo = m; }
      uMin = hi;
    }
  }

  const surface = { ...requested, uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, G3, { samples: 5000 });
  const lnLo = Math.log(surface.uMin), lnHi = Math.log(surface.uMax);
  const uOf = (s: number): number => Math.exp(lnLo + s * (lnHi - lnLo));
  const dLess = Math.log(surface.uMin);

  const offset = G3.transvection(G3.origin(), R_OFFSET, R_D0);
  const A0 = projectRevolutionBall(G3.apply(offset, G3.origin()), k);
  const figScale = k > 1e-4 ? 1 / Math.sqrt(1 + k) : 1.5 - 0.5 * Math.exp(k);
  const place = (r: number, th: number, hh: number): Vector3 =>
    k > 1e-4
      ? projectRevolutionBall(cyl.point(r, th, hh), k).multiplyScalar(figScale)
      : projectRevolutionBall(G3.apply(offset, cyl.point(r, th, hh)), k).sub(A0).multiplyScalar(figScale);

  buildRevolutionMesh(riemSurf.geometry, RNU + 1, RNV,
    (i, th) => { const u = uOf(i / RNU); return place(prof.r(u), th, prof.h(u) + dLess); },
    (i, th) => [i / RNU, th]);
  riemSurfMat.color.set(PURPLE).lerp(WHITE, 0.58);

  // The revolution axis: a full circle for k>0, a segment for k≤0.
  const cuspH = prof.h(surface.uMax) + dLess;
  let aA: number, aB: number, aN: number;
  if (k > 1e-4) { aA = 0; aB = TWO_PI / Math.sqrt(k); aN = 500; } else { aA = -1.0; aB = cuspH + 0.6; aN = 200; }
  const axPts: Vector3[] = []; const axRad: number[] = []; const axR = 0.016 * figScale;
  for (let i = 0; i <= aN; i++) { const hh = aA + ((aB - aA) * i) / aN; axPts.push(place(0, 0, hh)); axRad.push(axR); }
  riemAxis.geometry.dispose();
  riemAxis.geometry = buildTubeGeometry(axPts, axRad, 8);

  riemRim.visible = rimReal;
  if (rimReal) {
    const rRim = prof.r(surface.uMin);
    const pts: Vector3[] = []; const radii: number[] = []; const rimR = 0.03 * figScale;
    for (let j = 0; j <= RNV; j++) { const th = (TWO_PI * j) / RNV; pts.push(place(rRim, th, dLess)); radii.push(rimR); }
    riemRim.geometry.dispose();
    riemRim.geometry = buildTubeGeometry(pts, radii, 10);
  }

  riemBall.visible = k < 0;
  if (k < 0) { riemBall.scale.setScalar((2 / Math.sqrt(-k)) * figScale); riemBall.position.copy(A0).multiplyScalar(-figScale); }

  fitStage(riemStage, riemSurf, FIT, riemFit);
}

// =============================================================================
// LEFT: the LORENTZIAN surface of revolution (unified global chart).
// =============================================================================
const L_FLOOR = 0.05, L_REQ = 8;
const L_SMAX = 3.2; // clip the flare at orbit radius s = 1/u (runs to ∞)
const L_DSMIN = 0.02; // above this k, use the dS₂ meridian (crosses the horizon)
const L_VSCALE = 1.3; // vertical (global-time) exaggeration
const LN = 260, LNV = 64;
const lorFit = newFitState();

const lorPivot = new THREE.Group();
lorPivot.position.copy(LOR_OFFSET);
lorPivot.rotation.x = Math.PI; // flip the Lorentzian picture upside down (up ↔ down on screen)
app.scene.add(lorPivot);
const lorStage = new THREE.Group();
lorPivot.add(lorStage);

const lorSurfMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 },
    { along: 'v', spacing: TWO_PI / 24, color: PALETTE.slate, width: 1.3 },
  ],
});
lorSurfMat.side = THREE.DoubleSide;
const lorSurf = new THREE.Mesh(new THREE.BufferGeometry(), lorSurfMat);
lorStage.add(lorSurf);
const lorRim = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 }));
lorStage.add(lorRim);
const lorHor = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.orange, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
lorStage.add(lorHor); // dS cosmological-horizon cylinder
const lorAxis = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.3 }));
lorStage.add(lorAxis);

function rebuildLorentzian(k: number): void {
  const eps = Math.abs(k) < 1e-6;
  const rho = eps ? Infinity : 1 / Math.sqrt(Math.abs(k));
  const Hof = (t: number): number => (eps ? t : rho * Math.asinh(t / rho));

  let profile: { s: number; t: number }[] | null = null;
  const crossing = k > L_DSMIN; // dS regime uses the horizon-crossing meridian

  if (crossing) {
    profile = dsMeridian(rho, LN, L_SMAX);
  } else {
    const G = new LorentzSpaceForm3(k);
    const cyl = G.cylindrical();
    const dom = embeddableDomain(pseudosphere(L_FLOOR, L_REQ), G, { samples: 1500 });
    if (dom) {
      // spacelike meridian AND orbit radius s = 1/u ≤ S_MAX (u ≥ 1/S_MAX).
      const drawable = (u: number): boolean => u >= 1 / L_SMAX && pseudosphereEmbeds(G, u);
      const uSeed = dom.uMax - 0.1 * (dom.uMax - dom.uMin);
      const bound = (inside: number, outside: number): number => { if (drawable(outside)) return outside; let a = inside, b = outside; for (let it = 0; it < 44; it++) { const m = (a + b) / 2; if (drawable(m)) a = m; else b = m; } return a; };
      const uHi = bound(uSeed, dom.uMax * 1.5), uLo = Math.max(1 / L_SMAX, bound(uSeed, dom.uMin * 0.5));
      if (uHi > uLo * 1.001) {
        const surf = { ...pseudosphere(L_FLOOR, L_REQ), uMin: uLo, uMax: uHi };
        const prof = rotationalProfile(surf, G, { samples: 4000 });
        const lnHi = Math.log(uHi), lnLo = Math.log(uLo);
        profile = [];
        for (let i = 0; i <= LN; i++) {
          const u = Math.exp(lnHi + (i / LN) * (lnLo - lnHi)); // rim → flare
          const cp = cyl.point(prof.r(u), 0, prof.h(u));
          profile.push({ s: Math.hypot(cp.z, cp.w), t: -cp.y }); // −p₁ ⇒ flare up, matching dS
        }
      }
    }
  }

  if (!profile) { // nothing embeds (AdS, k ≤ −1) — the empty side, on purpose
    lorSurf.visible = lorRim.visible = lorHor.visible = lorAxis.visible = false;
    return;
  }
  lorSurf.visible = lorRim.visible = lorAxis.visible = true;
  const P = profile;
  const ring = (i: number, theta: number): Vector3 => new Vector3(P[i].s * Math.cos(theta), L_VSCALE * Hof(P[i].t), P[i].s * Math.sin(theta));

  buildRevolutionMesh(lorSurf.geometry, P.length, LNV, ring, (i, th) => [i / (P.length - 1), th]);
  lorSurfMat.color.set(YELLOW).lerp(WHITE, 0.5);

  // Red rim at the turning circle (profile[0]).
  const rp: Vector3[] = []; const rr: number[] = [];
  for (let j = 0; j <= LNV; j++) { rp.push(ring(0, (TWO_PI * j) / LNV)); rr.push(0.022); }
  lorRim.geometry.dispose(); lorRim.geometry = buildTubeGeometry(rp, rr, 10);

  // Vertical extent → timelike axis + dS horizon cylinder.
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < P.length; i++) { const y = L_VSCALE * Hof(P[i].t); if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  lorAxis.geometry.dispose();
  lorAxis.geometry = buildTubeGeometry([new Vector3(0, yMin - 0.3, 0), new Vector3(0, yMax + 0.3, 0)], [0.008, 0.008], 6);

  lorHor.visible = crossing && rho <= L_SMAX;
  if (lorHor.visible) { lorHor.geometry.dispose(); lorHor.geometry = new THREE.CylinderGeometry(rho, rho, yMax - yMin + 0.5, 80, 1, true); lorHor.position.y = (yMin + yMax) / 2; }

  fitStage(lorStage, lorSurf, FIT, lorFit);
}

// =============================================================================
// One k drives all three panels.
// =============================================================================
function rebuild(k: number): void {
  rebuildRiemannian(k);
  rebuildLorentzian(k);

  const uStar = k > -1 ? Math.sqrt(1 + k) : null;
  split.setGeometry({ uStar, uWindow: DOMAIN_WINDOW, riemColor: PURPLE, lorColor: YELLOW });

  const edge = k <= -1 ? 'anti–de Sitter — too curved, nothing embeds Lorentzian'
    : k < -0.04 ? 'hyperbolic ∥ anti–de Sitter'
      : k > 0.04 ? 'spherical ∥ de Sitter'
        : 'Euclidean ∥ Minkowski';
  label.textContent = `k = ${fmtK(k)}   ·   u⋆ = √(1+k)   ·   ${edge}`;
}

// ---- click-and-drag to reposition each surface live -------------------------
// Click a surface to grab it (orbit controls pause), drag in the screen-facing plane,
// release to drop. The new world offset is logged so you can paste it into
// RIEM_OFFSET / LOR_OFFSET above. (fitStage keeps each surface centred on its pivot, so
// dragging the pivot just reframes it.)
const canvas = app.renderer.domElement;
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hitPt = new Vector3();
const pickList: { mesh: THREE.Mesh; pivot: THREE.Group; tag: string }[] = [
  { mesh: riemSurf, pivot: riemPivot, tag: 'RIEM_OFFSET' },
  { mesh: lorSurf, pivot: lorPivot, tag: 'LOR_OFFSET' },
];
let drag: { pivot: THREE.Group; tag: string; plane: THREE.Plane; grabToPivot: Vector3 } | null = null;

const setNdc = (e: PointerEvent): void => {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
};

// Capture phase + stopImmediatePropagation so OrbitControls (bubble-phase, same canvas)
// never starts a rotate gesture when the click lands on a surface.
canvas.addEventListener('pointerdown', (e) => {
  setNdc(e);
  raycaster.setFromCamera(ndc, app.camera);
  const meshes = pickList.filter((p) => p.mesh.visible).map((p) => p.mesh);
  const hits = raycaster.intersectObjects(meshes, false);
  if (!hits.length) return; // empty space → let OrbitControls orbit
  const picked = pickList.find((p) => p.mesh === hits[0].object);
  if (!picked) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  const camDir = app.camera.getWorldDirection(new Vector3());
  const pivotWorld = picked.pivot.getWorldPosition(new Vector3());
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, pivotWorld);
  raycaster.ray.intersectPlane(plane, hitPt);
  drag = { pivot: picked.pivot, tag: picked.tag, plane, grabToPivot: pivotWorld.clone().sub(hitPt) };
  canvas.style.cursor = 'grabbing';
}, true);

window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  setNdc(e);
  raycaster.setFromCamera(ndc, app.camera);
  if (raycaster.ray.intersectPlane(drag.plane, hitPt)) drag.pivot.position.copy(hitPt).add(drag.grabToPivot);
}, true);

const endDrag = (): void => {
  if (!drag) return;
  drag = null;
  canvas.style.cursor = '';
};
window.addEventListener('pointerup', endDrag, true);
window.addEventListener('pointercancel', endDrag, true);

app.addAnimateCallback((t) => {
  rebuild(K0 * Math.sin(0.26 * t));
});

app.start();
