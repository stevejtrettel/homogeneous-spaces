// The pseudosphere across a CONTINUUM of LORENTZIAN curvatures — LorentzSpaceForm3(k).
//
// ONE spacetime — LorentzSpaceForm3(k), constant curvature k — with k sweeping de
// Sitter (k>0) → Minkowski (k=0) → anti-de Sitter (k<0). The SAME intrinsic
// pseudosphere (a=b=1/u, K=−1) is embedded as a spacelike SURFACE OF REVOLUTION about
// the timelike axis, drawn in ONE unified GLOBAL chart: orbit radius s=1/u out, global
// time H=ρ·asinh(p₁/ρ) up (→ proper time as ρ→∞, so it joins the Minkowski/AdS static
// chart continuously at k=0). On the dS side the surface is built REGULARLY across the
// horizon (the meridian integrated in the dS₂ quotient), so instead of necking off it
// CROSSES the horizon ring s=ρ (the gold cylinder) and runs out to de Sitter infinity.
// As k flows the embeddable region morphs (right panel); AdS embeds nothing once k≤−1.
// The hard RIM (meridian turning null) is the red ring.
//
//   npm run talk lorentz-pseudosphere-flow

import * as THREE from 'three';
import { Vector3 } from 'three';
import { LorentzSpaceForm3 } from '../../src/geometry/LorentzSpaceForm3';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES, morphColor as sharedMorphColor, RIM_RED, WHITE } from '../_shared/theme';
import { createDomainView } from '../_shared/domainView';
import { buildRevolutionMesh, fitStage, pseudosphereEmbeds, dsMeridian } from '../_shared/revolutionFlow';
import { fmtK } from '../_shared/ui';

const { app } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(3.5, 1.7, 4.0);
app.controls.target.set(0, 0, 0);
app.controls.update();

const K0 = 1.4; // sweeps within [−K0, K0]; AdS embeds nothing for k ≤ −1
const U_FLOOR = 0.05, U_REQ = 8; // requested pseudosphere window
const S_MAX = 3.2; // clip the flare at orbit radius s = 1/u (it runs to ∞)
const DS_MIN = 0.02; // below this k, use the static embedder (the dS horizon is beyond the clip)
const VSCALE = 1.3; // global-time (vertical) exaggeration
const FIT = 3.2; // on-screen size to normalise the figure to as k sweeps
const N = 260, NV = 64; // profile / revolution resolution

const stage = new THREE.Group();
app.scene.add(stage);

const surfMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 },
    { along: 'v', spacing: (2 * Math.PI) / 24, color: PALETTE.slate, width: 1.3 },
  ],
});
surfMat.side = THREE.DoubleSide;
const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
stage.add(surfMesh);

const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 });
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
stage.add(rimMesh);
const horMat = new THREE.MeshBasicMaterial({ color: PALETTE.yellow, transparent: true, opacity: 0.1, side: THREE.DoubleSide });
const horMesh = new THREE.Mesh(new THREE.BufferGeometry(), horMat); // dS horizon cylinder
stage.add(horMesh);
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

const morphColor = (k: number): THREE.Color => sharedMorphColor(k, K0);

function rebuild(k: number): void {
  const col = morphColor(k);
  const eps = Math.abs(k) < 1e-6;
  const rho = eps ? Infinity : 1 / Math.sqrt(Math.abs(k));
  const Hof = (t: number): number => (eps ? t : rho * Math.asinh(t / rho)); // → p₁ as ρ→∞

  let profile: { s: number; t: number }[] | null = null; // rim first
  let uStar = 1; // rim, for the panel
  const crossing = k > DS_MIN; // dS regime uses the meridian

  if (crossing) {
    profile = dsMeridian(rho, N, S_MAX);
    uStar = Math.sqrt(1 + 1 / (rho * rho)); // = √(1+k)
  } else {
    const G = new LorentzSpaceForm3(k);
    const cyl = G.cylindrical();
    const dom = embeddableDomain(pseudosphere(U_FLOOR, U_REQ), G, { samples: 1500 });
    if (dom) {
      // spacelike meridian (r'²≥a²) AND orbit radius s=1/u ≤ S_MAX (u ≥ 1/S_MAX).
      const drawable = (u: number): boolean => u >= 1 / S_MAX && pseudosphereEmbeds(G, u);
      const uSeed = dom.uMax - 0.1 * (dom.uMax - dom.uMin);
      const bound = (inside: number, outside: number): number => { if (drawable(outside)) return outside; let a = inside, b = outside; for (let it = 0; it < 44; it++) { const m = (a + b) / 2; if (drawable(m)) a = m; else b = m; } return a; };
      const uHi = bound(uSeed, dom.uMax * 1.5), uLo = Math.max(1 / S_MAX, bound(uSeed, dom.uMin * 0.5));
      if (uHi > uLo * 1.001) {
        uStar = uHi;
        const surf = { ...pseudosphere(U_FLOOR, U_REQ), uMin: uLo, uMax: uHi };
        const prof = rotationalProfile(surf, G, { samples: 4000 });
        const lnHi = Math.log(uHi), lnLo = Math.log(uLo);
        profile = [];
        for (let i = 0; i <= N; i++) {
          const u = Math.exp(lnHi + (i / N) * (lnLo - lnHi)); // rim → flare
          const cp = cyl.point(prof.r(u), 0, prof.h(u));
          profile.push({ s: Math.hypot(cp.z, cp.w), t: -cp.y }); // −p₁ ⇒ flare up, matching the dS meridian
        }
      }
    }
  }

  if (!profile) { // nothing embeds
    surfMesh.visible = rimMesh.visible = horMesh.visible = axisMesh.visible = false;
    chart.setGeometry({ domain: null, uWindow: U_WINDOW, color: col.getHex(), rimReal: false, rimAtTop: true });
    label.textContent = `k = ${fmtK(k)}   ·   anti-de Sitter — too curved, nothing embeds`;
    return;
  }
  surfMesh.visible = rimMesh.visible = axisMesh.visible = true;
  const P = profile;
  const ring = (i: number, theta: number): Vector3 => new Vector3(P[i].s * Math.cos(theta), VSCALE * Hof(P[i].t), P[i].s * Math.sin(theta));

  // Revolve the profile.
  buildRevolutionMesh(surfMesh.geometry, P.length, NV, ring, (i, th) => [i / (P.length - 1), th]);
  surfMat.color.copy(col).lerp(WHITE, 0.6);

  // Red rim at the turning circle (profile[0]).
  const rp: Vector3[] = []; const rr: number[] = [];
  for (let j = 0; j <= NV; j++) { rp.push(ring(0, (2 * Math.PI * j) / NV)); rr.push(0.022); }
  rimMesh.geometry.dispose(); rimMesh.geometry = buildTubeGeometry(rp, rr, 10);

  // Vertical extent, timelike axis.
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < P.length; i++) { const y = VSCALE * Hof(P[i].t); if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry([new Vector3(0, yMin - 0.3, 0), new Vector3(0, yMax + 0.3, 0)], [0.008, 0.008], 6);

  // dS horizon cylinder s=ρ (only when the surface actually reaches it).
  horMesh.visible = crossing && rho <= S_MAX;
  if (horMesh.visible) { horMesh.geometry.dispose(); horMesh.geometry = new THREE.CylinderGeometry(rho, rho, yMax - yMin + 0.5, 80, 1, true); horMesh.position.y = (yMin + yMax) / 2; }

  // Normalise scale + centre (measure the whole stage; down-weight the tall axis).
  fitStage(stage, stage, FIT, undefined, 0.16, 0.8);

  chart.setGeometry({ domain: { uMin: U_WINDOW[0], uMax: uStar }, uWindow: U_WINDOW, color: col.getHex(), rimReal: true, rimAtTop: true });
  chart.setSweep(2 * Math.PI);

  const edge = k > 0.04 ? 'de Sitter — crosses the cosmological horizon' : k < -0.04 ? 'anti-de Sitter — flares to the conformal boundary' : 'Minkowski — flares to the light cone';
  label.textContent = `k = ${fmtK(k)}   ·   ${edge}`;
}

app.addAnimateCallback((t) => {
  rebuild(K0 * Math.sin(0.26 * t));
});

app.start();
