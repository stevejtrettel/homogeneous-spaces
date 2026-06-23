// The pseudosphere across the three constant-curvature LORENTZIAN 3-spaces — the
// Lorentzian sibling of the `pseudosphere` demo (tabs + gallery).
//
// The SAME intrinsic pseudosphere (a=b=1/u, K=−1) is embedded as a spacelike
// SURFACE OF REVOLUTION about the TIMELIKE axis in each spacetime, drawn in one
// unified global chart (orbit radius s=1/u out, global time H=ρ·asinh(p₁/ρ) up):
//
//   • de Sitter (k>0)      — built regularly across the cosmological horizon
//     (the gold cylinder s=ρ): it CROSSES the horizon and runs to dS infinity,
//   • Minkowski (k=0)      — flares up to the light cone,
//   • anti–de Sitter (k<0) — flares to the conformal boundary (needs |k|<1: a unit
//     AdS, same curvature as the surface, embeds nothing — so a gentler one is used).
//
// The hard RIM (where the meridian turns null) is the red ring.
//
//   npm run talk lorentz-pseudosphere

import * as THREE from 'three';
import { Vector3, Box3 } from 'three';
import { LorentzSpaceForm3 } from '../../src/geometry/LorentzSpaceForm3';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { dsMeridian } from '../_shared/revolutionFlow';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES, RIM_RED, WHITE, type RevolutionColors } from '../_shared/theme';
import { fmtK } from '../_shared/ui';
import { createPicker } from '../_shared/picker';
import { createDomainView } from '../_shared/domainView';

const U_FLOOR = 0.05, U_REQ = 8; // requested pseudosphere window
const S_MAX = 3.2; // clip the flare at orbit radius s = 1/u (it runs to ∞)
const DS_MIN = 0.02; // above this k, use the de Sitter cross-horizon meridian
const VSCALE = 1.3; // global-time (vertical) exaggeration
const N = 260, NV = 64; // profile / revolution resolution
const U_WINDOW: [number, number] = [0.04, 5];

interface Cfg { id: string; label: string; k: number; accent: number; colors: RevolutionColors; edge: string; }
const CONFIGS: Cfg[] = [
  { id: 'desitter', label: 'de Sitter', k: 1.0, accent: PALETTE.red, colors: FAMILIES.spherical, edge: 'crosses the cosmological horizon' },
  { id: 'minkowski', label: 'Minkowski', k: 0.0, accent: PALETTE.green, colors: FAMILIES.euclidean, edge: 'flares to the light cone' },
  { id: 'antidesitter', label: 'anti–de Sitter', k: -0.25, accent: PALETTE.blue, colors: FAMILIES.hyperbolic, edge: 'flares to the conformal boundary' },
];

// --- layout -----------------------------------------------------------------
const SINGLE_CAM = { pos: new Vector3(3.4, 1.7, 4.2), target: new Vector3(0, 0.1, 0) };
const GALLERY_CAM = { pos: new Vector3(0, 1.2, 12.5), target: new Vector3(0, 0.2, 0) };
const GALLERY_X = [-3.5, 0, 3.5];
const SINGLE_HALF = 1.9, GALLERY_HALF = 1.5;

const { app } = createTalkApp({ cameraDistance: 5 });
function setCamera(c: { pos: Vector3; target: Vector3 }): void {
  app.camera.position.copy(c.pos); app.controls.target.copy(c.target); app.controls.update();
}
setCamera(SINGLE_CAM);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:5vh;left:50%;transform:translateX(-50%);z-index:10;font:600 14px ui-monospace,monospace;color:#2c2c2c;opacity:.78;text-align:center';
document.body.appendChild(label);

const chart = createDomainView('uhp');
chart.el.style.top = 'auto'; chart.el.style.bottom = '4vh'; chart.el.style.right = '2.5vw';
chart.el.style.transform = 'none'; chart.el.style.width = 'min(25vw, 310px)';
document.body.appendChild(chart.el);
document.body.appendChild(chart.toggleEl);

interface Profile { P: { s: number; t: number }[]; uStar: number; crossing: boolean; rho: number; eps: boolean; }
function makeProfile(k: number): Profile | null {
  const eps = Math.abs(k) < 1e-6;
  const rho = eps ? Infinity : 1 / Math.sqrt(Math.abs(k));
  const crossing = k > DS_MIN;
  if (crossing) return { P: dsMeridian(rho, N, S_MAX), uStar: Math.sqrt(1 + 1 / (rho * rho)), crossing, rho, eps };

  const G = new LorentzSpaceForm3(k);
  const cyl = G.cylindrical();
  const dom = embeddableDomain(pseudosphere(U_FLOOR, U_REQ), G, { samples: 1500 });
  if (!dom) return null;
  const drawable = (u: number): boolean => {
    if (u < 1 / S_MAX) return false;
    const a = 1 / u, r = G.radiusForCircum(a);
    if (!Number.isFinite(r)) return false;
    const e = 1e-6 * Math.max(1, u);
    const rp = (G.radiusForCircum(1 / (u + e)) - G.radiusForCircum(1 / (u - e))) / (2 * e);
    return rp * rp - a * a >= -1e-9;
  };
  const uSeed = dom.uMax - 0.1 * (dom.uMax - dom.uMin);
  const bound = (inside: number, outside: number): number => { if (drawable(outside)) return outside; let a = inside, b = outside; for (let it = 0; it < 44; it++) { const m = (a + b) / 2; if (drawable(m)) a = m; else b = m; } return a; };
  const uHi = bound(uSeed, dom.uMax * 1.5), uLo = Math.max(1 / S_MAX, bound(uSeed, dom.uMin * 0.5));
  if (uHi <= uLo * 1.001) return null;
  const surf = { ...pseudosphere(U_FLOOR, U_REQ), uMin: uLo, uMax: uHi };
  const prof = rotationalProfile(surf, G, { samples: 4000 });
  const lnHi = Math.log(uHi), lnLo = Math.log(uLo);
  const P: { s: number; t: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const u = Math.exp(lnHi + (i / N) * (lnLo - lnHi)); // rim → flare
    const cp = cyl.point(prof.r(u), 0, prof.h(u));
    P.push({ s: Math.hypot(cp.z, cp.w), t: -cp.y });
  }
  return { P, uStar: uHi, crossing, rho, eps };
}

/** Build the embedded pseudosphere for curvature `k` into a fresh group, fit at (cx, 0). */
function buildFigure(cfg: Cfg, cx: number, half: number): { group: THREE.Group; dispose(): void } | null {
  const data = makeProfile(cfg.k);
  if (!data) return null;
  const { P, crossing, rho, eps } = data;
  const Hof = (t: number): number => (eps ? t : rho * Math.asinh(t / rho));
  const ring = (i: number, theta: number): Vector3 => new Vector3(P[i].s * Math.cos(theta), VSCALE * Hof(P[i].t), P[i].s * Math.sin(theta));

  const group = new THREE.Group();
  const surfMat = makeGridMaterial({
    base: cfg.colors.surface, opacity: 1,
    axes: [
      { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 },
      { along: 'v', spacing: (2 * Math.PI) / 24, color: PALETTE.slate, width: 1.3 },
    ],
  });
  surfMat.side = THREE.DoubleSide;
  surfMat.color.copy(new THREE.Color(cfg.colors.surface)).lerp(WHITE, 0.6);
  const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
  group.add(surfMesh);

  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  for (let i = 0; i < P.length; i++) for (let j = 0; j <= NV; j++) { const y = ring(i, (2 * Math.PI * j) / NV); pos.push(y.x, y.y, y.z); par.push(i / (P.length - 1), (2 * Math.PI * j) / NV); }
  const stride = NV + 1;
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < NV; j++) { const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1; idx.push(a, b, d, a, d, c); }
  surfMesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  surfMesh.geometry.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  surfMesh.geometry.setIndex(idx); surfMesh.geometry.computeVertexNormals();

  // Red rim at the turning circle (profile[0]).
  const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 }));
  const rp: Vector3[] = [], rr: number[] = [];
  for (let j = 0; j <= NV; j++) { rp.push(ring(0, (2 * Math.PI * j) / NV)); rr.push(0.022); }
  rimMesh.geometry = buildTubeGeometry(rp, rr, 10);
  group.add(rimMesh);

  // Timelike axis.
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < P.length; i++) { const y = VSCALE * Hof(P[i].t); if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  const axisMesh = new THREE.Mesh(buildTubeGeometry([new Vector3(0, yMin - 0.3, 0), new Vector3(0, yMax + 0.3, 0)], [0.008, 0.008], 6),
    new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.3 }));
  group.add(axisMesh);

  // de Sitter horizon cylinder s = ρ (only when the surface reaches it).
  if (crossing && rho <= S_MAX) {
    const horMesh = new THREE.Mesh(new THREE.CylinderGeometry(rho, rho, yMax - yMin + 0.5, 80, 1, true),
      new THREE.MeshBasicMaterial({ color: PALETTE.yellow, transparent: true, opacity: 0.1, side: THREE.DoubleSide }));
    horMesh.position.y = (yMin + yMax) / 2;
    group.add(horMesh);
  }

  app.scene.add(group);
  // Fit + centre at (cx, 0), weighting height so the tall figure frames well.
  const box = new Box3().setFromObject(group);
  const sz = box.getSize(new Vector3());
  const sc = half / Math.max(0.4, Math.max(sz.x, sz.z, sz.y * 0.62) / 2);
  group.scale.setScalar(sc);
  const c = box.getCenter(new Vector3());
  group.position.set(cx - c.x * sc, -c.y * sc, -c.z * sc);

  return {
    group,
    dispose(): void {
      group.traverse((o) => { (o as any).geometry?.dispose?.(); (o as any).material?.dispose?.(); });
      app.scene.remove(group);
    },
  };
}

// ---- the live scene --------------------------------------------------------
let scene: { dispose(): void } | null = null;

function build(id: string): void {
  scene?.dispose(); scene = null;
  const cfg = CONFIGS.find((c) => c.id === id)!;
  const data = makeProfile(cfg.k);
  const fig = buildFigure(cfg, 0, SINGLE_HALF);
  if (!fig || !data) {
    chart.setGeometry({ domain: null, uWindow: U_WINDOW, color: cfg.accent, rimReal: false, rimAtTop: true });
    label.textContent = `${cfg.label}  (k = ${fmtK(cfg.k)})  ·  nothing embeds`;
    scene = { dispose() {} };
    return;
  }
  chart.setGeometry({ domain: { uMin: U_WINDOW[0], uMax: data.uStar }, uWindow: U_WINDOW, color: cfg.accent, rimReal: true, rimAtTop: true });
  chart.setSweep(2 * Math.PI);
  label.textContent = `${cfg.label}  (k = ${fmtK(cfg.k)})  ·  ${cfg.edge}`;
  scene = { dispose: fig.dispose };
}

function buildGallery(): void {
  scene?.dispose(); scene = null;
  const figs = CONFIGS.map((cfg, i) => buildFigure(cfg, GALLERY_X[i], GALLERY_HALF)).filter(Boolean) as { dispose(): void }[];
  label.textContent = 'de Sitter  ·  Minkowski  ·  anti–de Sitter';
  scene = { dispose(): void { figs.forEach((f) => f.dispose()); } };
}

function rebuild(id: string): void {
  const gallery = id === 'gallery';
  chart.el.style.display = gallery ? 'none' : '';
  chart.toggleEl.style.display = gallery ? 'none' : '';
  setCamera(gallery ? GALLERY_CAM : SINGLE_CAM);
  if (gallery) buildGallery(); else build(id);
}

const picker = createPicker(
  [
    ...CONFIGS.map((c) => ({ id: c.id, label: c.label, color: c.accent })),
    { id: 'gallery', label: 'Gallery', color: PALETTE.ink },
  ],
  rebuild,
  'minkowski',
);
document.body.appendChild(picker.el);

rebuild('minkowski');
app.start();
