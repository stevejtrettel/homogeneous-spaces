// The dS pseudosphere CROSSING the cosmological horizon — the global chart, swept
// across de Sitter curvature.
//
// In the static chart (lorentz-pseudosphere-flow) the dS pseudosphere necks off to the
// horizon: the static observer never sees it cross. Here the SAME surface is built as
// an ambient embedding that is REGULAR across the horizon (the meridian integrated in
// the dS₂ quotient, not via static time), and drawn in the global cylinder chart —
// orbit radius s out, global time τ=asinh(x₀/ρ) up. The trumpet flares from its rim
// (deep in the static patch), crosses the horizon ring s=ρ, and runs out to de Sitter
// infinity. BLUE inside the static patch (s<ρ), ORANGE beyond it. k sweeps the dS
// curvature; the horizon radius ρ=1/√k shrinks as k grows.
//
//   npm run talk desitter-horizon-flow

import * as THREE from 'three';
import { Vector3, Box3 } from 'three';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../_shared/gridMaterial';
import { createTalkApp, PALETTE } from '../_shared/theme';

const { app } = createTalkApp({ cameraDistance: 5.5 });
app.camera.position.set(3.6, 1.7, 4.0);
app.controls.target.set(0, 0.1, 0);
app.controls.update();

const K_LO = 0.3, K_HI = 2.0; // dS curvature sweeps within [K_LO, K_HI]
const S_MAX = 3.4; // clip the flare at orbit radius s = S_MAX (it runs to ∞)
const VSCALE = 1.5; // global-time (vertical) exaggeration
const FIT = 3.4; // on-screen size to normalise to as ρ changes
const NSIG = 360, NV = 64;
const WHITE = new THREE.Color(0xffffff);

const stage = new THREE.Group();
app.scene.add(stage);

const lighten = (c: number, t: number): number => new THREE.Color(c).lerp(WHITE, t).getHex();
function gridMat(base: number): any {
  const m = makeGridMaterial({ base, opacity: 1, axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.3 },
    { along: 'v', spacing: (2 * Math.PI) / 24, color: PALETTE.slate, width: 1.2 },
  ] });
  m.side = THREE.DoubleSide;
  return m;
}
const insideMesh = new THREE.Mesh(new THREE.BufferGeometry(), gridMat(lighten(PALETTE.blue, 0.5))); // s < ρ
const beyondMesh = new THREE.Mesh(new THREE.BufferGeometry(), gridMat(lighten(PALETTE.orange, 0.45))); // s > ρ
stage.add(insideMesh, beyondMesh);

const horMat = new THREE.MeshBasicMaterial({ color: PALETTE.yellow, transparent: true, opacity: 0.1, side: THREE.DoubleSide });
const horMesh = new THREE.Mesh(new THREE.BufferGeometry(), horMat);
stage.add(horMesh);
const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xd83b30, roughness: 0.35, clearcoat: 1 });
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
stage.add(rimMesh);
const axisMat = new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.3 });
const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), axisMat);
stage.add(axisMesh);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:5vh;left:50%;transform:translateX(-50%);z-index:10;font:600 14px ui-monospace,monospace;color:#2c2c2c;opacity:.78;text-align:center';
document.body.appendChild(label);

// The dS₂ meridian c⊥=(x₀,x₁) of the pseudosphere, integrated regularly across the
// horizon (null coords p=x₁+x₀, q=x₁−x₀; gauge x₀=0 at the rim σ⋆). Returns samples of
// (σ, x₀, x₁) from σ⋆ down to σ_min, re-projected onto the dS₂ constraint −x₀²+x₁²=ρ²−f².
function meridian(rho: number, sigMin: number): { sig: number[]; x0: number[]; x1: number[] } {
  const f = (s: number): number => Math.exp(-s);
  const D = (s: number): number => rho * rho - f(s) ** 2;
  const E = (s: number): number => 1 - f(s) ** 2;
  const Dp = (s: number): number => 2 * f(s) ** 2;
  const der = (s: number, _p: number, q: number): [number, number] => {
    const dd = Math.max(0, Dp(s) ** 2 - 4 * D(s) * E(s));
    const pp = (Dp(s) + Math.sqrt(dd)) / (2 * q);
    return [pp, E(s) / pp];
  };
  const sigStar = 0.5 * Math.log(1 + 1 / (rho * rho)); // μ=0
  const x1s = Math.sqrt(Math.max(1e-9, D(sigStar)));
  let p = x1s, q = x1s, sig = sigStar;
  const out = { sig: [] as number[], x0: [] as number[], x1: [] as number[] };
  const N = NSIG, step = (sigMin - sigStar) / N;
  for (let i = 0; i <= N; i++) {
    let x0 = (p - q) / 2, x1 = (p + q) / 2;
    const m = -x0 * x0 + x1 * x1, tgt = D(sig); // re-project onto −x0²+x1² = ρ²−f²
    if (m > 1e-9) { const sc = Math.sqrt(tgt / m); x0 *= sc; x1 *= sc; }
    out.sig.push(sig); out.x0.push(x0); out.x1.push(x1);
    const [a1, b1] = der(sig, p, q);
    const [a2, b2] = der(sig + step / 2, p + (step / 2) * a1, q + (step / 2) * b1);
    const [a3, b3] = der(sig + step / 2, p + (step / 2) * a2, q + (step / 2) * b2);
    const [a4, b4] = der(sig + step, p + step * a3, q + step * b3);
    p += (step / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    q += (step / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
    sig += step;
  }
  return out;
}

function rebuild(k: number): void {
  const rho = 1 / Math.sqrt(k);
  const sigMin = -Math.log(S_MAX); // s = e^{−σ} = S_MAX
  const mer = meridian(rho, sigMin);
  // Global cylinder chart: render = (x₂, vScale·τ, x₃), orbit radius s=f, global time
  // τ=asinh(x₀/ρ). The flare runs to the FUTURE (up); the rim sits at τ=0.
  const height = (i: number): number => -VSCALE * Math.asinh(mer.x0[i] / rho);
  const render = (i: number, theta: number): Vector3 => {
    const s = Math.exp(-mer.sig[i]);
    return new Vector3(s * Math.cos(theta), height(i), s * Math.sin(theta));
  };

  // Two region meshes split at the horizon s=ρ (σ = −ln ρ).
  const build = (mesh: THREE.Mesh, iA: number, iB: number): void => {
    const pos: number[] = []; const par: number[] = [];
    for (let i = iA; i <= iB; i++) for (let j = 0; j <= NV; j++) {
      const y = render(i, (2 * Math.PI * j) / NV);
      pos.push(y.x, y.y, y.z); par.push((i - iA) / Math.max(1, iB - iA), (2 * Math.PI * j) / NV);
    }
    const idx: number[] = [], stride = NV + 1, rows = iB - iA;
    for (let i = 0; i < rows; i++) for (let j = 0; j < NV; j++) {
      const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
      idx.push(a, b, d, a, d, c);
    }
    mesh.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
    g.setIndex(idx); g.computeVertexNormals();
    mesh.geometry = g;
  };
  // mer.sig descends from σ⋆; the horizon σ_h = −ln ρ. Find the split index.
  let split = mer.sig.length - 1;
  for (let i = 0; i < mer.sig.length; i++) if (Math.exp(-mer.sig[i]) >= rho) { split = i; break; }
  build(insideMesh, 0, split);
  build(beyondMesh, split, mer.sig.length - 1);

  // Horizon cylinder s=ρ, spanning the surface's vertical range.
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < mer.sig.length; i++) { const y = height(i); if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  horMesh.geometry.dispose();
  horMesh.geometry = new THREE.CylinderGeometry(rho, rho, yMax - yMin + 0.5, 80, 1, true);
  horMesh.position.y = (yMin + yMax) / 2;

  // Red rim at σ⋆ (the turning circle).
  const rp: Vector3[] = []; const rr: number[] = [];
  for (let j = 0; j <= NV; j++) { rp.push(render(0, (2 * Math.PI * j) / NV)); rr.push(0.02); }
  rimMesh.geometry.dispose(); rimMesh.geometry = buildTubeGeometry(rp, rr, 10);

  // Central worldline (s=0): a vertical segment.
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry([new Vector3(0, yMin - 0.3, 0), new Vector3(0, yMax + 0.3, 0)], [0.008, 0.008], 6);

  // Normalise scale + centre as ρ (and the figure size) changes.
  stage.scale.setScalar(1); stage.position.set(0, 0, 0);
  const box = new Box3().setFromObject(stage);
  const sc = FIT / Math.max(0.4, box.getSize(new Vector3()).length());
  stage.scale.setScalar(sc);
  stage.position.copy(box.getCenter(new Vector3())).multiplyScalar(-sc);

  label.textContent = `k = +${k.toFixed(2)}   ·   de Sitter — the surface crosses the horizon (s = ρ = ${rho.toFixed(2)})`;
}

app.addAnimateCallback((t) => {
  const s = 0.5 + 0.5 * Math.sin(0.26 * t); // 0..1
  rebuild(K_LO + (K_HI - K_LO) * s);
});

app.start();
