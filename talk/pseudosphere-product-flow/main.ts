// The pseudosphere across a CONTINUUM of PRODUCT curvatures — SpaceForm²(k) × R.
//
// ONE product geometry — SpaceForm²(k) × R, the base curvature k a real parameter —
// through ONE chart: the unified conformal disk SpaceFormDisk stacked along the
// vertical R fibre. As k sweeps H²×R → E³ → S²×R (blue → green → red) the SAME
// pseudosphere (intrinsic (du²+dθ²)/u²) morphs, the embeddable band sliding.
//
// Because the revolution axis is ALWAYS the vertical fibre, the ordinary stacked
// projection sends it to the disk centre with no inflation — NO pole tricks needed
// (contrast pseudosphere-flow in SpaceForm3, where the axis is a great circle). The
// right panel is the surface's fundamental domain in H², its band morphing in step.
//
//   npm run talk pseudosphere-product-flow

import * as THREE from 'three';
import { Vector3 } from 'three';
import { SpaceForm2xR } from '../../src/geometry/ProductR';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { StackedModel } from '../../src/models/product/StackedModel';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';
import { createDomainView } from '../_shared/domainView';

const { app } = createTalkApp({ cameraDistance: 6 });
app.camera.position.set(0, 0, 6.6);
app.controls.target.set(-0.8, 0, 0);
app.controls.update();

const K0 = 2.0; // sweep within [−K0, K_HI]
const K_HI = 2.0; // full ±2 range
const U_FLOOR = 0.08; // wide-end cap (keeps the flared rim in view)
const U_REQ = 22; // up the cusp (a straight funnel here — the axis never wraps, so a thin spike; no need to chase u→∞)
const U_WINDOW: [number, number] = [U_FLOOR, U_REQ];
const NU = 240; // surface resolution along the (log-spaced) profile
const NV = 64; // …and around
const FIBER = 1.0; // the R fibre, rendered isometrically (height = h)
const WHITE = new THREE.Color(0xffffff);

// Stand the figure in view and shift it left so the curving cusp clears the chart.
const stage = new THREE.Group();
stage.position.set(-0.8, -1.3, 0);
app.scene.add(stage);

// The morphing surface: one mesh + grid material, geometry/colour updated each frame.
const surfMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface,
  opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 }, // parallels
    { along: 'v', spacing: (2 * Math.PI) / 24, color: PALETTE.slate, width: 1.3 }, // meridians
  ],
});
surfMat.side = THREE.DoubleSide;
const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
stage.add(surfMesh);

// Vertical axis tube, red rim circle, ideal-boundary cylinder (k<0).
const axisMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 });
const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), axisMat);
stage.add(axisMesh);
const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xd83b30, roughness: 0.35, clearcoat: 1 });
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
stage.add(rimMesh);
const bMat = new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.06, side: THREE.BackSide });
const bMesh = new THREE.Mesh(new THREE.BufferGeometry(), bMat);
stage.add(bMesh);

// Right panel: the fundamental domain, embeddable band morphing.
const chart = createDomainView('uhp');
chart.el.style.top = 'auto';
chart.el.style.bottom = '4vh';
chart.el.style.right = '2.5vw';
chart.el.style.transform = 'none';
chart.el.style.width = 'min(25vw, 310px)';
document.body.appendChild(chart.el);
document.body.appendChild(chart.toggleEl);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75';
document.body.appendChild(label);

const cEuc = new THREE.Color(FAMILIES.euclidean.axis);
const cHyp = new THREE.Color(FAMILIES.hyperbolic.axis);
const cSph = new THREE.Color(FAMILIES.spherical.axis);
function morphColor(k: number): THREE.Color {
  const c = cEuc.clone();
  return k < 0 ? c.lerp(cHyp, Math.min(1, -k / K0)) : c.lerp(cSph, Math.min(1, k / K_HI));
}

// Does the pseudosphere (a=b=1/u) embed at this u? circumradius in range AND the
// meridian stays spacelike (r'² ≤ a²). Used to refine the rim continuously in k.
function embeds(G: SpaceForm2xR, u: number): boolean {
  const r = G.radiusForCircum(1 / u);
  if (!Number.isFinite(r)) return false;
  const e = 1e-6 * Math.max(1, u);
  const rp = (G.radiusForCircum(1 / (u + e)) - G.radiusForCircum(1 / (u - e))) / (2 * e);
  return 1 / (u * u) - rp * rp >= -1e-9; // a = 1/u, V ≡ 1
}

let lastChartK = NaN;

function rebuild(k: number): void {
  const G = new SpaceForm2xR(k);
  const model = new StackedModel(G, new SpaceFormDisk(G.base), FIBER, 'y'); // vertical fibre
  const cyl = G.cylindrical();

  const requested = pseudosphere(U_FLOOR, U_REQ);
  const dom = embeddableDomain(requested, G, { samples: 1500 });
  const accent = morphColor(k).getHex();

  if (Number.isNaN(lastChartK) || Math.abs(k - lastChartK) > 0.015) {
    chart.setGeometry({ domain: dom, uWindow: U_WINDOW, color: accent, rimReal: !!dom && dom.uMin > U_FLOOR * 1.5 });
    chart.setSweep(2 * Math.PI);
    lastChartK = k;
  }
  if (!dom) { surfMesh.visible = axisMesh.visible = rimMesh.visible = bMesh.visible = false; return; }
  surfMesh.visible = axisMesh.visible = true;

  // Refine the rim to a continuous uMin (embeddableDomain snaps to its samples).
  let uMin = dom.uMin;
  const rimReal = uMin > U_FLOOR * 1.5;
  if (rimReal) {
    const du = (U_REQ - U_FLOOR) / 1500;
    let lo = uMin - du, hi = uMin;
    if (!embeds(G, lo) && embeds(G, hi)) {
      for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (embeds(G, m)) hi = m; else lo = m; }
      uMin = hi;
    }
  }
  const surface = { ...requested, uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, G, { samples: 3000 });
  const lnLo = Math.log(surface.uMin), lnHi = Math.log(surface.uMax);

  // FRAMING (not a projection trick — the chart is the ordinary stacked disk): the
  // hyperbolic disk pushes the rim out toward the ideal boundary, so normalise by the
  // widest parallel (u=uMin) so the figure keeps a constant render size as k sweeps,
  // and recentre it vertically. The projection itself is untouched.
  const hLo = prof.h(surface.uMin), hHi = prof.h(surface.uMax);
  const wp = model.project(cyl.point(prof.r(surface.uMin), 0, hLo));
  const fit = 1.0 / (Math.hypot(wp.x, wp.z) || 1);
  const place = (r: number, th: number, h: number): Vector3 => model.project(cyl.point(r, th, h)).multiplyScalar(fit);
  stage.position.set(-0.8, (-fit * FIBER * (hLo + hHi)) / 2, 0); // centre the figure vertically

  // Swept surface, log-spaced in u (dense at the rim, sparse up the cusp).
  const pos: number[] = [];
  const par: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const fu = i / NU;
    const u = Math.exp(lnLo + fu * (lnHi - lnLo));
    const r = prof.r(u), h = prof.h(u);
    for (let j = 0; j <= NV; j++) {
      const th = (2 * Math.PI * j) / NV;
      const y = place(r, th, h);
      pos.push(y.x, y.y, y.z);
      par.push(fu, th);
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
  surfMat.color.copy(morphColor(k)).lerp(WHITE, 0.62);

  // The vertical axis (the R fibre, r = 0), spanning the surface a little past each end.
  const aA = hLo - 0.4, aB = hHi + 0.4, aN = 80;
  const axPts: Vector3[] = []; const axRad: number[] = [];
  for (let i = 0; i <= aN; i++) { axPts.push(place(0, 0, aA + ((aB - aA) * i) / aN)); axRad.push(0.014); }
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry(axPts, axRad, 8);

  // Red rim circle (the hard embedding edge), at the widest parallel u = uMin.
  rimMesh.visible = rimReal;
  if (rimReal) {
    const rRim = prof.r(surface.uMin);
    const pts: Vector3[] = []; const radii: number[] = [];
    for (let j = 0; j <= NV; j++) { pts.push(place(rRim, (2 * Math.PI * j) / NV, hLo)); radii.push(0.026); }
    rimMesh.geometry.dispose();
    rimMesh.geometry = buildTubeGeometry(pts, radii, 10);
  }

  // The ideal-boundary cylinder ∂H² × R for k < 0 (the disk boundary, stacked).
  bMesh.visible = k < 0;
  if (k < 0) {
    const R = 2 / Math.sqrt(-k); // SpaceFormDisk boundary radius
    bMesh.geometry.dispose();
    bMesh.geometry = new THREE.CylinderGeometry(R, R, (hHi - hLo + 1) * FIBER, 64, 1, true);
    bMesh.position.set(0, ((hLo + hHi) / 2) * FIBER, 0);
  }

  label.textContent = `k = ${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`;
}

app.addAnimateCallback((t) => {
  const s = Math.sin(0.28 * t);
  rebuild(s < 0 ? K0 * s : K_HI * s);
});

app.start();
