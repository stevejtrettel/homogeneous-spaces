// The pseudosphere embedded in anti–de Sitter space AdS₃, drawn in the global
// "stack of hyperbolic planes" chart, with its intrinsic UHP domain on the left.
//
// AdS₃ (radius ρ) in global coords (τ, χ, φ): time τ up, each constant-τ slice is
// the hyperbolic plane H² (a Poincaré disk, radius fraction a = tanh(χ/2)), the
// conformal boundary at χ→∞ being the timelike cylinder. The intrinsic pseudosphere
// (a=b=1/u, K=−1) embeds as a SPACELIKE surface of revolution about the central
// timelike worldline. Its meridian is, in closed form,
//
//     χ(u) = asinh(1/(uρ)),   τ′(u) = √(ρ²(1−u²)−1) / (u²ρ²+1),
//
// real only for u ≤ u★ = √(1−1/ρ²) (the turning-circle RIM). From the rim it flares
// OUT and UP to the conformal boundary. A unit AdS (ρ=1, same curvature as the
// surface) embeds nothing, so a gentler ρ=2 (k=−¼) is used.
//
// LEFT  — the intrinsic UHP domain: the covered band, rim at the top (u=u★), running
//         down toward the boundary (u→0).
// RIGHT — the AdS₃ cylinder with the surface of revolution swept out.
//
//   npm run talk ads-pseudosphere

import * as THREE from 'three';
import { smoothstep as smooth, triangleWave } from '../../src/anim/easing';
import { Vector3 } from 'three';
import { createTalkApp, PALETTE, FAMILIES, mixHex, RIM_RED, TWO_PI } from '../_shared/theme';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { createDomainView } from '../_shared/domainView';

const RHO = 2; // AdS radius (k = −1/ρ² = −¼); the pseudosphere embeds up to u★ = √(1−1/ρ²)
const BLUE = FAMILIES.hyperbolic.axis;
const bdyBlue = FAMILIES.hyperbolic.surface;
const RADIUS = 1.3; // render radius of the boundary cylinder
const NU = 220, NV = 120;

// ---- the closed-form AdS pseudosphere meridian (rim → boundary) ------------
const uStar = Math.sqrt(1 - 1 / (RHO * RHO));
const uMin = 0.026; // near the conformal boundary (a = tanh(χ/2) ≈ 0.95)
const chiOf = (u: number): number => Math.asinh(1 / (u * RHO));
const tauP = (u: number): number => { const d = RHO * RHO * (1 - u * u) - 1; return d <= 0 ? 0 : Math.sqrt(d) / (u * u * RHO * RHO + 1); };
// Sample the meridian from the rim (i=0, u=u★, τ=0) outward to the boundary.
const chiArr: number[] = [], tauArr: number[] = [], uArr: number[] = [];
{
  let tau = 0; let prev = tauP(uStar);
  const du = (uStar - uMin) / NU;
  for (let i = 0; i <= NU; i++) {
    const u = uStar - i * du;
    if (i > 0) { const tp = tauP(u); tau += 0.5 * (prev + tp) * du; prev = tp; }
    uArr.push(u); chiArr.push(chiOf(u)); tauArr.push(tau);
  }
}
const TAU_MAX = tauArr[NU];
const TAU_C = TAU_MAX / 2, TS = 1.7; // vertical (time) scale & render-centre
const TAU_LO = -0.12, TAU_HI = TAU_MAX + 0.12;

const { app } = createTalkApp({ cameraDistance: 6.5 });

// ---- RIGHT: the AdS₃ cylinder (stack of H² disks) --------------------------
const cyl = new THREE.Group();
app.scene.add(cyl);
const Y = (tau: number): number => (tau - TAU_C) * TS;
const aOf = (chi: number): number => Math.tanh(chi / 2);
const place = (tau: number, chi: number, phi: number): Vector3 => {
  const r = aOf(chi) * RADIUS;
  return new Vector3(r * Math.cos(phi), Y(tau), r * Math.sin(phi));
};

// The conformal-boundary cylinder + its top/bottom rings + the central worldline.
const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(RADIUS, RADIUS, (TAU_HI - TAU_LO) * TS, 64, 1, true),
  new THREE.MeshPhysicalMaterial({ color: bdyBlue, transparent: true, opacity: 0.1, side: THREE.DoubleSide, roughness: 0.4, depthWrite: false }),
);
wall.position.y = Y((TAU_LO + TAU_HI) / 2);
cyl.add(wall);
function tube(points: Vector3[], radius: number, color: number, opacity = 1): THREE.Mesh {
  const m = new THREE.Mesh(buildTubeGeometry(points, points.map(() => radius), 12),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 1, transparent: opacity < 1, opacity }));
  cyl.add(m); return m;
}
const ringMat = (): Vector3[] => Array.from({ length: 97 }, (_, i) => place(0, 8, (TWO_PI * i) / 96));
for (const tau of [TAU_LO, TAU_HI]) tube(ringMat().map((p) => new Vector3(p.x, Y(tau), p.z)), 0.014, BLUE, 0.8);
tube([place(TAU_LO, 0, 0), place(TAU_HI, 0, 0)], 0.011, PALETTE.slate, 0.8); // central worldline (axis)

// The surface of revolution (θ-major, so a drawRange sweep reveals it).
const pos: number[] = [], par: number[] = [];
for (let j = 0; j <= NV; j++) {
  const theta = (TWO_PI * j) / NV;
  for (let i = 0; i <= NU; i++) { const p = place(tauArr[i], chiArr[i], theta); pos.push(p.x, p.y, p.z); par.push(i / NU, theta); }
}
const idx: number[] = []; const stride = NU + 1;
for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1; idx.push(a, c, d, a, d, b); }
const surfGeo = new THREE.BufferGeometry();
surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
surfGeo.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
surfGeo.setIndex(idx); surfGeo.computeVertexNormals();
const surfMat = makeGridMaterial({
  base: bdyBlue, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: FAMILIES.hyperbolic.curve, width: 1.3 }, // parallels (fixed u)
    { along: 'v', spacing: TWO_PI / 24, color: mixHex(FAMILIES.hyperbolic.curve, bdyBlue, 0.4), width: 1.3 }, // meridians
  ],
});
surfMat.side = THREE.DoubleSide;
const surf = new THREE.Mesh(surfGeo, surfMat);
cyl.add(surf);
const INDICES_PER_SLICE = NU * 6;

// The red turning-circle RIM (the meridian's edge, at u★) and the bold generator.
tube(Array.from({ length: NV + 1 }, (_, j) => place(tauArr[0], chiArr[0], (TWO_PI * j) / NV)), 0.02, RIM_RED);
const genMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.hyperbolic.curve, roughness: 0.3, clearcoat: 1 });
const gen = new THREE.Mesh(new THREE.BufferGeometry(), genMat); cyl.add(gen);
function setGenerator(theta: number): void {
  const pts = Array.from({ length: NU + 1 }, (_, i) => place(tauArr[i], chiArr[i], theta));
  gen.geometry.dispose(); gen.geometry = buildTubeGeometry(pts, pts.map(() => 0.02), 12);
}

// ---- frame the camera on the cylinder --------------------------------------
{
  const box = new THREE.Box3().setFromObject(cyl);
  const c = box.getCenter(new THREE.Vector3());
  const radius = Math.max(0.6, box.getSize(new THREE.Vector3()).length() / 2);
  app.controls.target.copy(c);
  app.camera.position.copy(c).add(new THREE.Vector3(0.2, 0.5, 1).normalize().multiplyScalar(radius * 2.3));
  app.camera.updateProjectionMatrix(); app.controls.update();
}

// ---- LEFT: the intrinsic UHP domain (covered band) -------------------------
const domView = createDomainView('uhp');
domView.el.style.top = '50%'; domView.el.style.bottom = 'auto'; domView.el.style.transform = 'translateY(-50%)';
domView.el.style.right = 'auto'; domView.el.style.left = '1.5vw'; domView.el.style.width = 'min(24vw, 300px)';
document.body.appendChild(domView.el);
document.body.appendChild(domView.toggleEl);
domView.setGeometry({ domain: { uMin, uMax: uStar }, uWindow: [0.02, 1.2], color: BLUE, rimReal: true, rimAtTop: true });
domView.setSweep(TWO_PI);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:4vh;left:50%;transform:translateX(-50%);z-index:10;font:500 13px ui-monospace,monospace;color:#2c2c2c;opacity:.72;text-align:center';
label.textContent = 'the pseudosphere in AdS₃ — a spacelike trumpet from its rim (u = √3/2) out to the conformal boundary';
document.body.appendChild(label);

// ---- animate: rotate the cylinder + sweep the surface around the axis -------
const CYCLE = 15;
app.addAnimateCallback((t, dt) => {
  cyl.rotation.y += 0.1 * dt;
  const tau = (t % CYCLE) / CYCLE;
  const phase = 2 * tau; const f = triangleWave(phase);
  const theta = Math.max(1e-3, smooth(f) * TWO_PI);
  surfGeo.setDrawRange(0, Math.floor((theta / TWO_PI) * NV) * INDICES_PER_SLICE);
  setGenerator(theta);
  domView.setSweep(theta);
});

app.start();
