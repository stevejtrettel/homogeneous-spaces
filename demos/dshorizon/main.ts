import * as THREE from 'three';
import { Vector3, Vector4, Matrix3 } from 'three';
import { App } from '../../src/core/App';
import { DeSitter3 } from '../../src/geometry/DeSitter3';
import { S2xTime, type ProductPoint } from '../../src/geometry/ProductR';
import { CylinderModel } from '../../src/models/CylinderModel';
import { DeSitterGlobalCylinder } from '../../src/models/lorentzian/DeSitterGlobalCylinder';
import type { Model, Domain } from '../../src/models/types';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';

// The SAME intrinsic pseudosphere strip (a=b=1/u, K=-1) realized as a spacelike
// surface of revolution, in three charts — showing that dS₃'s "horizon edge" is a
// COORDINATE artifact (it crosses), while S²×ℝ_time's equator edge is REAL (it stops):
//   1. dS₃ static chart  — necks off to the cosmological horizon (static time → ∞).
//   2. dS₃ global chart   — crosses the horizon ring and flares to de Sitter infinity.
//   3. S²×ℝ_time          — terminates at the base equator (orbit radius = 1) at finite time,
//                            because the base sphere is genuinely compact.
const app = new App({ cameraDistance: 3.5 });
const mesh = new MeshBackend();
const ds3 = new DeSitter3(1);
const s2t = new S2xTime(1);
const SIGMA_STAR = 0.5 * Math.log(2); // rim (u=√2)

// --- dS₃ pseudosphere, closed-form global embedding (desitter-pseudosphere-embedding.md eq 4.2)
function gptDS(sigma: number, theta: number): Vector4 {
  const mu = Math.sqrt(Math.max(0, 2 * Math.exp(-2 * sigma) - 1));
  const chi = -Math.atan(mu);
  const e = Math.exp(-sigma);
  return new Vector4(
    (1 / Math.SQRT2) * (Math.sinh(chi) + mu * Math.cosh(chi)),
    (1 / Math.SQRT2) * (Math.cosh(chi) + mu * Math.sinh(chi)),
    e * Math.cos(theta),
    e * Math.sin(theta),
  );
}

// --- S²×ℝ_time pseudosphere, explicit embedding (desitter-pseudosphere-embedding.md §7.3)
//   base = (sin r cosθ, sin r sinθ, cos r) on S²,  r = arcsin(e^{-σ}),  time h(σ).
function makeProductH(sigmaLo: number): (s: number) => number {
  const N = 2000;
  const hp = (s: number) => { const f = Math.exp(-s); return Math.sqrt(Math.max(0, (f * f) / (1 - f * f) - 1)); };
  const us = Array.from({ length: N + 1 }, (_, i) => sigmaLo + ((SIGMA_STAR - sigmaLo) * i) / N);
  const hs = new Array(N + 1);
  hs[N] = 0; // h = 0 at the rim, increasing toward the equator
  for (let i = N - 1; i >= 0; i--) hs[i] = hs[i + 1] + 0.5 * (hp(us[i]) + hp(us[i + 1])) * (us[i + 1] - us[i]);
  return (sg) => {
    if (sg <= us[0]) return hs[0];
    if (sg >= us[N]) return hs[N];
    const t = ((sg - sigmaLo) / (SIGMA_STAR - sigmaLo)) * N;
    const i = Math.min(N - 1, Math.floor(t));
    return hs[i] * (1 - (t - i)) + hs[i + 1] * (t - i);
  };
}
const PROD_LO = 0.01;
const hProd = makeProductH(PROD_LO);
function gptProd(sigma: number, theta: number): ProductPoint<Vector3> {
  const r = Math.asin(Math.min(1, Math.exp(-sigma)));
  return { base: new Vector3(Math.sin(r) * Math.cos(theta), Math.sin(r) * Math.sin(theta), Math.cos(r)), h: hProd(sigma) };
}

/** Orthographic chart for S²×ℝ_time: drop the polar axis, time vertical. Radius = orbit radius = sin r ≤ 1. */
class S2TimeOrtho implements Model<ProductPoint<Vector3>> {
  readonly name = 'S²×R orthographic';
  readonly renderDim = 3 as const;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry = s2t as any;
  vScale: number;
  constructor(vScale = 1) { this.vScale = vScale; }
  project(p: ProductPoint<Vector3>): Vector3 { return new Vector3(p.base.x, this.vScale * p.h, p.base.y); }
  unproject(): ProductPoint<Vector3> { return { base: new Vector3(0, 0, 1), h: 0 }; }
  scaleAt(): number { return 1; }
  jacobianAt(): Matrix3 { return new Matrix3(); }
}

const faint = new THREE.MeshBasicMaterial({ color: 0x6bb0ff, transparent: true, opacity: 0.1, side: THREE.DoubleSide });
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
function ring(radius: number, y: number): THREE.Object3D {
  const g = new THREE.TorusGeometry(radius, 0.012, 12, 96);
  const m = new THREE.Mesh(g, ringMat); m.rotation.x = Math.PI / 2; m.position.y = y;
  (m as any).dispose = () => g.dispose();
  return m;
}
function cylinder(radius: number, y0: number, y1: number): THREE.Object3D {
  const g = new THREE.CylinderGeometry(radius, radius, Math.max(1e-3, Math.abs(y1 - y0)), 80, 1, true);
  const m = new THREE.Mesh(g, faint); m.position.y = (y0 + y1) / 2;
  (m as any).dispose = () => g.dispose();
  return m;
}

const views: Record<string, () => THREE.Object3D[]> = {
  'dS₃ — static chart (necks to horizon)': () => {
    const model = new CylinderModel(ds3, 0.5);
    const surf = new GeoSurface<Vector4>(gptDS, 0.005, SIGMA_STAR, 0, 2 * Math.PI);
    const prof = new GeoCurve<Vector4>((t) => gptDS(0.005 + t * (SIGMA_STAR - 0.005), 0), 0, 1);
    const yTop = model.project(gptDS(0.005, 0)).y, yBot = model.project(gptDS(SIGMA_STAR, 0)).y;
    return [mesh.surface(surf, model, { color: 0x4aa3ff, opacity: 0.6, uSegments: 200, vSegments: 96 }),
            mesh.curve(prof, model, { color: 0xffd166, width: 0.02 }), cylinder(Math.PI / 2, yTop, yBot)];
  },
  'dS₃ — global chart (crosses horizon)': () => {
    const model = new DeSitterGlobalCylinder(ds3, 1);
    const surf = new GeoSurface<Vector4>(gptDS, -1.8, SIGMA_STAR, 0, 2 * Math.PI);
    const prof = new GeoCurve<Vector4>((t) => gptDS(-1.8 + t * (SIGMA_STAR + 1.8), 0), 0, 1);
    return [mesh.surface(surf, model, { color: 0x4aa3ff, opacity: 0.6, uSegments: 220, vSegments: 96 }),
            mesh.curve(prof, model, { color: 0xffd166, width: 0.02 }), ring(1, model.project(gptDS(0, 0)).y)];
  },
  'S²×ℝ_time — REAL edge (stops at equator)': () => {
    const model = new S2TimeOrtho(1);
    const surf = new GeoSurface<ProductPoint<Vector3>>(gptProd, PROD_LO, SIGMA_STAR, 0, 2 * Math.PI);
    const prof = new GeoCurve<ProductPoint<Vector3>>((t) => gptProd(PROD_LO + t * (SIGMA_STAR - PROD_LO), 0), 0, 1);
    return [mesh.surface(surf, model, { color: 0xff7a45, opacity: 0.6, uSegments: 200, vSegments: 96 }),
            mesh.curve(prof, model, { color: 0xffd166, width: 0.02 }), ring(1, model.project(gptProd(PROD_LO, 0)).y)];
  },
};

const info = document.createElement('div');
info.style.cssText =
  'position:fixed;left:12px;bottom:12px;font:13px/1.45 ui-monospace,monospace;color:#cdd6e4;background:rgba(11,14,20,.72);padding:9px 11px;border-radius:6px;pointer-events:none;white-space:pre;max-width:46ch';
document.body.appendChild(info);
const notes: Record<string, string> = {
  'dS₃ — static chart (necks to horizon)': 'radial r=arcsin(s)≤π/2, vertical = static time h.\nThe surface necks off to the horizon cylinder r=π/2 (h→∞): the chart cannot continue. COORDINATE edge.',
  'dS₃ — global chart (crosses horizon)': 'radial = orbit radius s (unbounded), vertical = global time τ.\nSame surface crosses the horizon ring s=1 and flares to ℐ⁺. The "edge" was just the chart.',
  'S²×ℝ_time — REAL edge (stops at equator)': 'radial = orbit radius sin r ≤ 1 (compact base!), vertical = time.\nThe surface genuinely TERMINATES at the equator ring (s=1) at finite time. REAL edge — no continuation.',
};

let current = new THREE.Group();
app.scene.add(current);
function build(name: string): void {
  current.children.slice().forEach((c) => (c as any).dispose?.());
  app.scene.remove(current);
  current = new THREE.Group();
  app.scene.add(current);
  for (const o of views[name]()) current.add(o);
  info.textContent = `${name}\n${notes[name]}`;
  frameCamera();
}
function frameCamera(): void {
  const box = new THREE.Box3().setFromObject(current);
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3());
  const radius = Math.max(0.4, box.getSize(new THREE.Vector3()).length() / 2);
  app.controls.target.copy(c);
  app.camera.position.copy(c).addScaledVector(new THREE.Vector3(1, 0.5, 1).normalize(), radius * 2.4);
  app.camera.near = Math.max(0.01, radius * 0.02);
  app.camera.far = radius * 40 + 50;
  app.camera.updateProjectionMatrix();
  app.controls.update();
}

const ui = { view: 'dS₃ — global chart (crosses horizon)' };
app.params.gui.add(ui, 'view', Object.keys(views)).name('View').onChange(build);
build(ui.view);
app.start();
