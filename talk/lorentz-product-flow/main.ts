// ⚠️ BROKEN / KNOWN ISSUE (revisit): in the live demo EVERYTHING renders DOUBLED — two
// bowls, two equator cylinders, two of every reference. Headless screenshots of the
// production build show a single correct copy, so it is NOT the geometry/embedding
// (which is verified) nor the removed light cone — likely a scene/render duplication
// (e.g. HMR re-running the module-level `stage`/mesh setup and adding a second copy to
// app.scene without disposing, or a stereo/viewport artifact). The MATH is fine
// (SpaceForm2xTime + RevolutionMetric are tested); this is a rendering bug to chase
// down. Until then treat this demo as not display-ready.
//
// The pseudosphere across the static-spacetime PRODUCTS SpaceForm²(k) × ℝ_time.
//
// ONE spacetime — SpaceForm²(k) × ℝ_time, a Riemannian constant-curvature base crossed
// with a TIMELIKE line — with k sweeping S²×ℝ_t (Einstein static universe, k>0) →
// E²×ℝ_t = Mink³ (k=0) → H²×ℝ_t (k<0). The pseudosphere is a spacelike SURFACE OF
// REVOLUTION about the timelike axis. These are ULTRASTATIC (lapse V≡1, no Killing
// horizon), so the edge is REAL: in S²×ℝ_t the surface flares into the base EQUATOR
// (the largest circle the compact sphere has, the gold cylinder) and STOPS — the foil
// to dS₃, whose look-alike edge was a passable coordinate horizon it crossed. At k=0 it
// flares to the light cone; for k<0 to the H² boundary, vanishing once k ≤ −1.
//
//   npm run talk lorentz-product-flow

import * as THREE from 'three';
import { Vector3, Box3 } from 'three';
import { SpaceForm2xTime } from '../../src/geometry/ProductR';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';
import { createDomainView } from '../_shared/domainView';

const { app } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(3.5, 1.7, 4.0);
app.controls.target.set(0, 0, 0);
app.controls.update();

const K0 = 1.4; // sweeps within [−K0, K0]; H²×ℝ_t embeds nothing once k ≤ −1
const U_FLOOR = 0.05, U_REQ = 8;
const S_MAX = 3.0; // clip the flare at orbit radius s = 1/u (Mink/H² run to ∞)
const VSCALE = 1.0; // time (vertical) exaggeration
const FIT = 3.2; const N = 240, NV = 64;
const WHITE = new THREE.Color(0xffffff);

const stage = new THREE.Group();
app.scene.add(stage);

const surfMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [{ along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 }, { along: 'v', spacing: (2 * Math.PI) / 24, color: PALETTE.slate, width: 1.3 }],
});
surfMat.side = THREE.DoubleSide;
const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
stage.add(surfMesh);
const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xd83b30, roughness: 0.35, clearcoat: 1 });
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
stage.add(rimMesh);
const eqMat = new THREE.MeshBasicMaterial({ color: PALETTE.yellow, transparent: true, opacity: 0.12, side: THREE.DoubleSide }); // base equator (S²)
const eqMesh = new THREE.Mesh(new THREE.BufferGeometry(), eqMat);
stage.add(eqMesh);
const axisMat = new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.3 });
const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), axisMat);
stage.add(axisMesh);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:5vh;left:50%;transform:translateX(-50%);z-index:10;font:600 14px ui-monospace,monospace;color:#2c2c2c;opacity:.78;text-align:center';
document.body.appendChild(label);

const U_WINDOW: [number, number] = [0.04, 5];
const chart = createDomainView('uhp');
chart.el.style.top = 'auto'; chart.el.style.bottom = '4vh'; chart.el.style.right = '2.5vw';
chart.el.style.transform = 'none'; chart.el.style.width = 'min(25vw, 310px)';
document.body.appendChild(chart.el);
document.body.appendChild(chart.toggleEl);

const cMink = new THREE.Color(FAMILIES.euclidean.axis);
const cH = new THREE.Color(FAMILIES.hyperbolic.axis);
const cS = new THREE.Color(FAMILIES.spherical.axis);
function morphColor(k: number): THREE.Color { const c = cMink.clone(); return k < 0 ? c.lerp(cH, Math.min(1, -k / K0)) : c.lerp(cS, Math.min(1, k / K0)); }

function rebuild(k: number): void {
  const col = morphColor(k);
  const G = new SpaceForm2xTime(k);
  const cyl = G.cylindrical();
  const dom = embeddableDomain(pseudosphere(U_FLOOR, U_REQ), G, { samples: 1500 });

  if (!dom) {
    surfMesh.visible = rimMesh.visible = eqMesh.visible = axisMesh.visible = false;
    chart.setGeometry({ domain: null, uWindow: U_WINDOW, color: col.getHex(), rimReal: false, rimAtTop: true });
    label.textContent = `k = ${fmt(k)}   ·   H²×ℝ_time — too curved, nothing embeds`;
    return;
  }
  surfMesh.visible = rimMesh.visible = axisMesh.visible = true;

  // spacelike meridian (r'²≥a²) AND orbit radius s=1/u ≤ S_MAX. The lower edge is the
  // base EQUATOR for k>0 (a real wall) or the S_MAX clip for k≤0 (toward the light cone /
  // boundary at ∞). embeddableDomain gives the TRUE intrinsic strip; we clip only for render.
  const drawable = (u: number): boolean => {
    if (u < 1 / S_MAX) return false;
    const a = 1 / u, r = G.radiusForCircum(a);
    if (!Number.isFinite(r)) return false;
    const e = 1e-6 * Math.max(1, u);
    const rp = (G.radiusForCircum(1 / (u + e)) - G.radiusForCircum(1 / (u - e))) / (2 * e);
    return rp * rp - a * a >= -1e-9;
  };
  const bound = (inside: number, outside: number): number => { if (drawable(outside)) return outside; let a = inside, b = outside; for (let it = 0; it < 44; it++) { const m = (a + b) / 2; if (drawable(m)) a = m; else b = m; } return a; };
  const uSeed = dom.uMax - 0.1 * (dom.uMax - dom.uMin);
  const uHi = bound(uSeed, dom.uMax * 1.5); // the rim (turning circle)
  const uLo = bound(uSeed, 0.9 / S_MAX); // the equator (k>0) or the S_MAX render clip
  const surf = { ...pseudosphere(U_FLOOR, U_REQ), uMin: uLo, uMax: uHi };
  const prof = rotationalProfile(surf, G, { samples: 4000 });
  const lnHi = Math.log(uHi), lnLo = Math.log(uLo);

  // Profile {s = orbit radius 1/u, h = time}, rim → flare.
  const P: { s: number; h: number }[] = [];
  for (let i = 0; i <= N; i++) { const u = Math.exp(lnHi + (i / N) * (lnLo - lnHi)); P.push({ s: 1 / u, h: -cyl.point(prof.r(u), 0, prof.h(u)).h }); }
  const ring = (i: number, theta: number): Vector3 => new Vector3(P[i].s * Math.cos(theta), VSCALE * P[i].h, P[i].s * Math.sin(theta));

  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  for (let i = 0; i < P.length; i++) for (let j = 0; j <= NV; j++) { const y = ring(i, (2 * Math.PI * j) / NV); pos.push(y.x, y.y, y.z); par.push(i / (P.length - 1), (2 * Math.PI * j) / NV); }
  const stride = NV + 1;
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < NV; j++) { const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1; idx.push(a, b, d, a, d, c); }
  const g = surfMesh.geometry;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx); g.computeVertexNormals();
  surfMat.color.copy(col).lerp(WHITE, 0.6);

  const rp: Vector3[] = []; const rr: number[] = [];
  for (let j = 0; j <= NV; j++) { rp.push(ring(0, (2 * Math.PI * j) / NV)); rr.push(0.022); }
  rimMesh.geometry.dispose(); rimMesh.geometry = buildTubeGeometry(rp, rr, 10);

  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < P.length; i++) { const y = VSCALE * P[i].h; if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry([new Vector3(0, yMin - 0.3, 0), new Vector3(0, yMax + 0.3, 0)], [0.008, 0.008], 6);

  // The base EQUATOR wall (S², k>0): the locus s=ρ=1/√k (the largest circle the compact
  // sphere has) at ALL times — a TALL vertical cylinder the surface flares into and stops at.
  const rho = k > 1e-4 ? 1 / Math.sqrt(k) : Infinity;
  eqMesh.visible = k > 1e-4 && rho <= S_MAX * 1.05;
  if (eqMesh.visible) { eqMesh.geometry.dispose(); eqMesh.geometry = new THREE.CylinderGeometry(rho, rho, (yMax - yMin) + 6, 96, 1, true); eqMesh.position.y = (yMin + yMax) / 2; }

  // Domain panel: the strip. For k>0 the lower edge (equator) is real (red); else it fades to u→0.
  const lowerReal = k > 1e-4;
  chart.setGeometry({ domain: { uMin: lowerReal ? dom.uMin : U_WINDOW[0], uMax: dom.uMax }, uWindow: U_WINDOW, color: col.getHex(), rimReal: true, rimAtTop: true, lowerEdgeReal: lowerReal });
  chart.setSweep(2 * Math.PI);

  // Frame to the SURFACE only (not the tall equator wall / cone, which extend past the view).
  stage.scale.setScalar(1); stage.position.set(0, 0, 0);
  const box = new Box3().expandByObject(surfMesh).expandByObject(rimMesh).expandByObject(axisMesh);
  const sz = box.getSize(new Vector3());
  const sc = FIT / Math.max(0.4, Math.max(sz.x, sz.z, sz.y * 0.8));
  stage.scale.setScalar(sc);
  stage.position.copy(box.getCenter(new Vector3())).multiplyScalar(-sc);

  const edge = k > 0.04 ? 'S²×ℝ_time — terminates at the base equator (a REAL edge)' : k < -0.04 ? 'H²×ℝ_time — flares to the conformal boundary' : 'Minkowski — flares to the light cone';
  label.textContent = `k = ${fmt(k)}   ·   ${edge}`;
}

const fmt = (k: number): string => `${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`;

app.addAnimateCallback((t) => { rebuild(K0 * Math.sin(0.26 * t)); });
app.start();
