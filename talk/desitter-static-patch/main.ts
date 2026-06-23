// The de Sitter STATIC PATCH, drawn on the dS₂ hyperboloid.
//
// dS₂ is the one-sheeted hyperboloid −x₀²+x₁²+x₂²=ρ² in Minkowski³ (time x₀ up).
// A single static observer follows the worldline x₂=0, x₁>0 (the +x₁ branch of the
// hyperbola through the throat). The region that observer can both signal and be
// signalled by — the STATIC PATCH — is the wedge
//
//     x₁ > |x₀|         (i.e. φ ∈ (−φ★, φ★),  cos φ★ = |tanh τ|)
//
// a half-circle at the throat. Its boundary is the observer's two cosmological
// HORIZONS — the null GENERATORS (straight rulings) x₁ = ±x₀, x₂ = ±ρ — crossing at
// the bifurcation points (0,0,±ρ). The angular width φ★ shrinks with time, but the
// circle radius cosh τ grows to match, so the horizons stay a fixed distance ρ off
// (in x₂) and run PARALLEL to the worldline: the observer races toward them for all
// time but never crosses — that is what makes them horizons.
//
//   npm run talk desitter-static-patch

import * as THREE from 'three';
import { Vector3 } from 'three';
import { createTalkApp, PALETTE, RIM_RED, TWO_PI } from '../_shared/theme';
import { buildTubeGeometry } from '../../src/render/mesh/tube';

const RHO = 1;
const T = 1.5; // global-time half-extent shown (τ ∈ [−T, T])
const PATCH = 0xe8c020; // clear yellow — the observer's patch (matches desitter-pseudosphere)
const SMAX = Math.sinh(T);

// dS₂ point at global time τ and angle φ, rendered with time x₀ vertical:
//   (x₀,x₁,x₂) = (ρ sinh τ, ρ cosh τ cos φ, ρ cosh τ sin φ),  render = (x₁, x₀, x₂).
function pt(tau: number, phi: number): Vector3 {
  const R = RHO * Math.cosh(tau);
  return new Vector3(R * Math.cos(phi), RHO * Math.sinh(tau), R * Math.sin(phi));
}
// Static-patch angular half-width at time τ: cos φ★ = |tanh τ|.
const phiStar = (tau: number): number => Math.acos(Math.min(1, Math.abs(Math.tanh(tau))));

const { app } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(4.6, 2.0, 3.7);
app.controls.target.set(0.7, 0, 0);
app.controls.update();

const fig = new THREE.Group(); // everything lives here, so the whole figure can slowly turn
app.scene.add(fig);

const NT = 90, NP = 140;

/** A patch of the hyperboloid for τ∈[−T,T], φ∈[phiLo(τ), phiHi(τ)]. */
function surface(phiLo: (t: number) => number, phiHi: (t: number) => number, material: THREE.Material): THREE.Mesh {
  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NT; i++) {
    const tau = -T + (2 * T * i) / NT;
    const lo = phiLo(tau), hi = phiHi(tau);
    for (let j = 0; j <= NP; j++) {
      const phi = lo + ((hi - lo) * j) / NP;
      const p = pt(tau, phi);
      pos.push(p.x, p.y, p.z); par.push((tau + T) / (2 * T), phi);
    }
  }
  const stride = NP + 1;
  for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

// The rest of the hyperboloid (outside both horizons + the antipodal patch): faint.
const restMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.surface, roughness: 0.9, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
fig.add(surface((t) => phiStar(t), (t) => TWO_PI - phiStar(t), restMat));

// The STATIC PATCH (the wedge), a clean lit surface — its coordinate grid is drawn
// separately below (the STATIC coordinates, not the ambient embedding lines).
const patchMat = new THREE.MeshPhysicalMaterial({ color: PATCH, roughness: 0.5, clearcoat: 0.4, side: THREE.DoubleSide });
fig.add(surface((t) => -phiStar(t), (t) => phiStar(t), patchMat));

// helper: a tube through canonical points (x₀,x₁,x₂) → render (x₁,x₀,x₂).
function tube(samples: Array<[number, number, number]>, radius: number, color: number, opacity = 1): THREE.Mesh {
  const pts = samples.map(([x0, x1, x2]) => new Vector3(x1, x0, x2));
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1, transparent: opacity < 1, opacity });
  return new THREE.Mesh(buildTubeGeometry(pts, pts.map(() => radius), 12), m);
}

// The two cosmological HORIZONS: the four null generators x₁=±x₀, x₂=±ρ (red),
// crossing at the bifurcation points (0,0,±ρ).
const NR = 80;
for (const e1 of [1, -1]) for (const e2 of [1, -1]) {
  const samples: Array<[number, number, number]> = [];
  for (let i = 0; i <= NR; i++) { const s = -SMAX + (2 * SMAX * i) / NR; samples.push([s, e1 * s, e2 * RHO]); }
  fig.add(tube(samples, 0.02, RIM_RED));
}

// The static observer's worldline (φ=0) and, faint, the antipodal observer (φ=π).
const worldline = (sign: number): Array<[number, number, number]> =>
  Array.from({ length: NR + 1 }, (_, i) => { const tau = -T + (2 * T * i) / NR; return [RHO * Math.sinh(tau), sign * RHO * Math.cosh(tau), 0] as [number, number, number]; });
fig.add(tube(worldline(1), 0.022, PALETTE.ink));
fig.add(tube(worldline(-1), 0.014, PALETTE.slate, 0.5));

// The STATIC-PATCH coordinate grid (t, r) on the embedding
//   (x₀,x₁,x₂) = (√(ρ²−r²) sinh(t/ρ), √(ρ²−r²) cosh(t/ρ), r):
//   • constant r — the static observers' worldlines (timelike), fanning from the
//     centre (r=0) out toward the horizons,
//   • constant t — the observer's instantaneous space (spacelike), arching from one
//     bifurcation point to the other.
const GRID = PALETTE.accent;
const sOf = (r: number): number => Math.sqrt(Math.max(0, RHO * RHO - r * r));
const embC = (t: number, r: number): [number, number, number] => { const s = sOf(r); return [s * Math.sinh(t / RHO), s * Math.cosh(t / RHO), r]; };
const NG = 90;
for (const r of [-0.8, -0.55, -0.3, 0.3, 0.55, 0.8]) { // constant-r worldlines, clipped at the global-time rim
  const tm = RHO * Math.asinh(SMAX / Math.max(1e-3, sOf(r)));
  const s: Array<[number, number, number]> = [];
  for (let i = 0; i <= NG; i++) s.push(embC(-tm + (2 * tm * i) / NG, r));
  fig.add(tube(s, 0.008, GRID, 0.9));
}
for (let m = -3; m <= 3; m++) { // constant-t space slices (m·0.47 keeps them inside the rim)
  const t = m * 0.47;
  const s: Array<[number, number, number]> = [];
  for (let i = 0; i <= NG; i++) s.push(embC(t, -RHO + 0.02 + ((2 * RHO - 0.04) * i) / NG));
  fig.add(tube(s, 0.008, GRID, 0.9));
}

// The bifurcation points (0,0,±ρ) where the future & past horizons meet.
for (const e of [1, -1]) {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.3, clearcoat: 1 }));
  b.position.set(0, 0, e * RHO);
  fig.add(b);
}

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:5vh;left:50%;transform:translateX(-50%);z-index:10;font:600 14px ui-monospace,monospace;color:#2c2c2c;opacity:.8;text-align:center;max-width:80vw';
label.innerHTML = 'de Sitter dS₂ — the <b>static patch</b> (yellow): one observer\'s wedge, bounded by the cosmological <b style="color:#d83b30">horizons</b> (null rulings x₁=±x₀). The horizons run parallel to the worldline — it races toward them forever, never crossing.';
document.body.appendChild(label);

// Slowly turn the whole figure about the time (vertical) axis — a turntable.
app.addAnimateCallback((t) => { fig.rotation.y = 0.18 * t; });

app.start();
