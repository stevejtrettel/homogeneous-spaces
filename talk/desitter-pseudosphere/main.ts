// The pseudosphere in de Sitter space dS₃ — the static patch vs. the whole thing.
//
// The intrinsic pseudosphere (K=-1) embeds in dS₃ as a SPACELIKE surface of revolution
// about the timelike axis (the central observer's worldline). It is a trumpet that
// flares from a narrow turning-circle RIM (deep in the static patch) outward. Two R³
// coordinate maps, both with honest rotation about a vertical axis and a clean horizon:
//
//   • STATIC patch (proper radius out, static time up): the trumpet NECKS OFF to the
//     horizon cylinder and stretches to infinite height — the static observer sees only
//     PART of it, looking infinitely long.
//   • GLOBAL (orbit radius out, global time up): the SAME surface crosses the horizon
//     ring s=ρ and flares to de Sitter infinity. The "wall" was just the static chart.
//
// Colour splits at the horizon: yellow inside the static patch (s<ρ), orange beyond it.
// Closed-form embedding from desitter-pseudosphere-embedding.md (eq 4.2).
//
//   npm run talk desitter-pseudosphere

import * as THREE from 'three';
import { smootherstep as smoother } from '../../src/anim/easing';
import { Vector3, Vector4 } from 'three';
import { DeSitter3 } from '../../src/geometry/DeSitter3';
import { CylinderModel } from '../../src/models/CylinderModel';
import { DeSitterGlobalCylinder } from '../../src/models/lorentzian/DeSitterGlobalCylinder';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { createTalkApp, PALETTE, RIM_RED } from '../_shared/theme';
import { createPicker } from '../_shared/picker';
import { createDomainView } from '../_shared/domainView';
import type { Model } from '../../src/models/types';

const { app } = createTalkApp({ cameraDistance: 5 });

const ds3 = new DeSitter3(1);
const RHO = ds3.rho; // = 1
const SIGMA_STAR = 0.5 * Math.log(2); // the rim (turning circle), u = √2
const SIG_GLOBAL_MIN = -1.5; // how far past the horizon to flare (s = e^{1.5} ≈ 4.5)
const SIG_STATIC_MIN = 0.0004; // how close to the horizon the static funnel necks (smaller ⇒ taller)
const NU = 200, NV = 72;
const SPAN = SIGMA_STAR - SIG_GLOBAL_MIN;
const STATIC_COL = 0xe8c020; // the static patch — a clear, strong yellow
const UHP_WINDOW: [number, number] = [0.12, 2.0]; // u-range shown in the UHP domain card
const uOfSig = (sig: number): number => Math.exp(sig); // orbit radius s=e^{-σ}, so u = 1/s = e^{σ}

const staticModel = new CylinderModel<Vector4>(ds3, 1.6); // proper radius, static time ×1.6 (tall funnel)
const globalModel = new DeSitterGlobalCylinder(ds3, 1.4); // orbit radius, global time ×1.4

// The dS₃ pseudosphere, closed-form spacelike embedding (desitter-pseudosphere-embedding.md eq 4.2).
function gptDS(sigma: number, theta: number): Vector4 {
  const mu = Math.sqrt(Math.max(0, 2 * Math.exp(-2 * sigma) - 1));
  const chi = -Math.atan(mu); // gauge C = 0
  const e = Math.exp(-sigma); // orbit radius s
  return new Vector4(
    (1 / Math.SQRT2) * (Math.sinh(chi) + mu * Math.cosh(chi)),
    (1 / Math.SQRT2) * (Math.cosh(chi) + mu * Math.sinh(chi)),
    e * Math.cos(theta),
    e * Math.sin(theta),
  );
}

const stage = new THREE.Group();
app.scene.add(stage);

const lighten = (c: number, t = 0.5): number => new THREE.Color(c).lerp(new THREE.Color(0xffffff), t).getHex();
function gridMat(base: number): any {
  const m = makeGridMaterial({
    base: lighten(base, 0.3),
    opacity: 1,
    axes: [
      { along: 'u', spacing: 0.12, color: PALETTE.slateDark, width: 1.2 }, // parallels (fixed σ)
      { along: 'v', spacing: (2 * Math.PI) / 24, color: PALETTE.slate, width: 1.1 }, // meridians
    ],
  });
  m.side = THREE.DoubleSide;
  return m;
}

// Two region meshes (split at the horizon σ=0), the horizon cylinder, rim ring, axis.
const staticMesh = new THREE.Mesh(new THREE.BufferGeometry(), gridMat(STATIC_COL)); // s < ρ
stage.add(staticMesh);
const beyondMesh = new THREE.Mesh(new THREE.BufferGeometry(), gridMat(PALETTE.orange)); // s > ρ
stage.add(beyondMesh);
const horMat = new THREE.MeshBasicMaterial({ color: PALETTE.yellow, transparent: true, opacity: 0.1, side: THREE.DoubleSide });
const horMesh = new THREE.Mesh(new THREE.BufferGeometry(), horMat);
stage.add(horMesh);
const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 });
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
stage.add(rimMesh);
const axisMat = new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.35 });
const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), axisMat);
stage.add(axisMesh);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:4vh;left:50%;transform:translateX(-50%);z-index:10;font:500 13px ui-monospace,monospace;color:#2c2c2c;opacity:.7;text-align:center';
document.body.appendChild(label);

let chart: 'static' | 'global' = 'global';
let mode: 'grow' | 'sweep' = 'grow';
let reframe = true;
const sigEnd = (): number => (chart === 'static' ? SIG_STATIC_MIN : SIG_GLOBAL_MIN);
const model = (): Model<Vector4> => (chart === 'static' ? staticModel : globalModel);

// Fill a θ-band of the surface over σ ∈ [sA, sB] into a geometry; report its y-extent.
function fillBand(geom: THREE.BufferGeometry, m: Model<Vector4>, sA: number, sB: number, thetaMax: number): [number, number] {
  const nu = Math.max(6, Math.round((NU * (sB - sA)) / SPAN));
  const pos: number[] = []; const par: number[] = [];
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i <= nu; i++) {
    const s = sA + (i / nu) * (sB - sA);
    for (let j = 0; j <= NV; j++) {
      const th = (thetaMax * j) / NV;
      const y = m.project(gptDS(s, th));
      pos.push(y.x, y.y, y.z); par.push(s, th);
      if (y.y < yMin) yMin = y.y; if (y.y > yMax) yMax = y.y;
    }
  }
  const idx: number[] = [];
  const stride = NV + 1;
  for (let i = 0; i < nu; i++) for (let j = 0; j < NV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  geom.setIndex(idx); geom.computeVertexNormals();
  return [yMin, yMax];
}

// Per FRAME: just the two growing region bands.
function rebuildSurface(sigLo: number, thetaMax: number): void {
  const m = model();
  fillBand(staticMesh.geometry, m, Math.max(sigLo, 1e-3), SIGMA_STAR, thetaMax); // s < ρ band
  beyondMesh.visible = sigLo < -1e-3;
  if (beyondMesh.visible) fillBand(beyondMesh.geometry, m, sigLo, 0, thetaMax); // s > ρ band
}

// Once per CHART: the horizon, rim and axis at FULL extent — they are just THERE, not animated.
function buildStatics(): void {
  const m = model();
  const N = 140; let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i <= N; i++) { const y = m.project(gptDS(sigEnd() + (i / N) * (SIGMA_STAR - sigEnd()), 0)).y; if (y < yMin) yMin = y; if (y > yMax) yMax = y; }

  // The horizon: a vertical cylinder — r = ρπ/2 (static, proper radius) or s = ρ (global, orbit radius).
  const hr = chart === 'static' ? (Math.PI / 2) * RHO : RHO;
  horMesh.geometry.dispose();
  horMesh.geometry = new THREE.CylinderGeometry(hr, hr, yMax - yMin + 0.6, 84, 1, true);
  horMesh.position.y = (yMin + yMax) / 2;

  // The rim (turning circle, the one true edge), red, at σ*.
  const rp: Vector3[] = []; const rr: number[] = [];
  for (let j = 0; j <= NV; j++) { rp.push(m.project(gptDS(SIGMA_STAR, (2 * Math.PI * j) / NV))); rr.push(0.018); }
  rimMesh.geometry.dispose(); rimMesh.geometry = buildTubeGeometry(rp, rr, 10);

  // The central observer's worldline (the axis, r = 0), faint and vertical.
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry([new Vector3(0, yMin - 0.3, 0), new Vector3(0, yMax + 0.3, 0)], [0.008, 0.008], 6);

  setDomain(); // the covered u-band in the UHP card, for this chart
}

function frameCamera(): void {
  const box = new THREE.Box3().setFromObject(stage);
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3());
  const radius = Math.max(0.5, box.getSize(new THREE.Vector3()).length() / 2);
  const dir = new THREE.Vector3(1, 0.4, 1).normalize();
  app.controls.target.copy(c);
  app.camera.position.copy(c).addScaledVector(dir, radius * 2.3);
  app.camera.near = Math.max(0.01, radius * 0.02);
  app.camera.far = radius * 40 + 50;
  app.camera.updateProjectionMatrix();
  app.controls.update();
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const chartPicker = createPicker(
  [{ id: 'static', label: 'Static patch', color: STATIC_COL }, { id: 'global', label: 'Global (crosses horizon)', color: PALETTE.orange }],
  (id) => { chart = id as typeof chart; reframe = true; },
  'global',
);
document.body.appendChild(chartPicker.el);
const modePicker = createPicker(
  [{ id: 'grow', label: 'Grow from rim', color: PALETTE.slateDark }, { id: 'sweep', label: 'Sweep θ', color: PALETTE.slateDark }],
  (id) => { mode = id as typeof mode; },
  'grow',
);
modePicker.el.style.top = '62px'; // tuck below the chart picker
document.body.appendChild(modePicker.el);

// The covered region in the intrinsic UHP, next to the surface (like the pseudosphere
// demo). Rim (turning circle) at the top u=√2; the band runs DOWN: the STATIC patch
// stops at the horizon u=1 (a hard lower edge), GLOBAL runs past it toward dS infinity.
const domView = createDomainView('uhp');
domView.el.style.top = '50%'; domView.el.style.bottom = 'auto'; domView.el.style.transform = 'translateY(-50%)';
domView.el.style.right = 'auto'; domView.el.style.left = '1.5vw'; domView.el.style.width = 'min(24vw, 300px)';
document.body.appendChild(domView.el);
document.body.appendChild(domView.toggleEl);
function setDomain(): void {
  const uMax = uOfSig(SIGMA_STAR); // the rim, u = √2
  if (chart === 'static') {
    domView.setGeometry({ domain: { uMin: uOfSig(SIG_STATIC_MIN), uMax }, uWindow: UHP_WINDOW, color: STATIC_COL, rimReal: true, rimAtTop: true, lowerEdgeReal: true });
  } else {
    domView.setGeometry({ domain: { uMin: uOfSig(SIG_GLOBAL_MIN), uMax }, uWindow: UHP_WINDOW, color: PALETTE.orange, rimReal: true, rimAtTop: true });
  }
  domView.setSweep(2 * Math.PI);
}

const tick = (g: number): void => {
  if (reframe) { buildStatics(); rebuildSurface(sigEnd(), 2 * Math.PI); frameCamera(); reframe = false; } // frame to FULL extent
  if (mode === 'grow') { rebuildSurface(lerp(SIGMA_STAR - 0.02, sigEnd(), g), 2 * Math.PI); label.textContent = 'growing the trumpet from its rim outward'; }
  else { rebuildSurface(sigEnd(), 2 * Math.PI * Math.max(0.002, g)); label.textContent = 'sweeping the meridian around the axis'; }
};

// A grow → HOLD → retract cycle (the long hold lets the static funnel asymptote to the horizon).
const CYCLE = 24;
app.addAnimateCallback((t) => {
  const p = (t % CYCLE) / CYCLE;
  const g = p < 0.4 ? smoother(p / 0.4) : p < 0.72 ? 1 : smoother(Math.max(0, 1 - (p - 0.72) / 0.28));
  tick(g);
});

app.start();
