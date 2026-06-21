// The extrinsic picture of the constant-curvature LORENTZIAN planes: the WHOLE B_k
// quadric, drawn through the transition.
//
// ONE geometry — LorentzSpaceForm2(k) — embedded in R³ as its quadric
// B_k(p,p)=p₀²+k(−p₁²+p₂²)=1, with k sweeping de Sitter (k>0) → Minkowski (k=0) →
// anti-de Sitter (k<0). The surface is the one-sheeted hyperboloid; its symmetry axis
// is the TIMELIKE direction p₁ for dS and the SPACELIKE direction p₂ for AdS, so as k
// passes through 0 it flattens (the neck radius 1/√|k| → ∞) and the axis turns 90°.
// A fan of TIMELIKE geodesics from one event rides on it: they DIVERGE in dS, run
// STRAIGHT in Minkowski, and REFOCUS in AdS — the curvature, made visible.
//
//   npm run talk lorentz-embedding

import * as THREE from 'three';
import { Vector3, Box3 } from 'three';
import { LorentzSpaceForm2 } from '../../src/geometry/LorentzSpaceForm2';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';

const { app } = createTalkApp({ cameraDistance: 6 });
app.camera.position.set(3.8, 2.4, 4.4);
app.controls.target.set(0, 0, 0);
app.controls.update();

const K0 = 1.2; // curvature sweeps within [−K0, K0]
const L = 1.7; // half-width of the (p₁,p₂) patch of the quadric
const NQ = 72; // quadric grid resolution
const PHI = 0.85; // rapidity half-width of the geodesic fan
const NGEO = 7; // geodesics drawn as tubes
const NT = 80; // samples per geodesic
const FIT = 3.0; // on-screen size to normalise the figure to
const WHITE = new THREE.Color(0xffffff);

// Render an ambient point (p₀,p₁,p₂) → R³: space horizontal, the timelike axis p₁
// vertical, the radial coordinate p₀ in depth. o=(1,0,0)→(0,0,1).
const render = (p: Vector3): Vector3 => new Vector3(p.z, p.y, p.x); // (p₂, p₁, p₀)
const dirOf = (phi: number): Vector3 => new Vector3(0, Math.cosh(phi), Math.sinh(phi)); // timelike unit, rapidity φ

const stage = new THREE.Group();
app.scene.add(stage);

// The morphing quadric (translucent), both p₀ sheets.
const surfMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.euclidean.surface, transparent: true, opacity: 0.4, roughness: 0.55, side: THREE.DoubleSide });
const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
stage.add(surfMesh);
// The hero timelike-geodesic fan.
const geoMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.euclidean.axis, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.3 });
const geoMesh = new THREE.Mesh(new THREE.BufferGeometry(), geoMat);
stage.add(geoMesh);

const dotGeo = new THREE.SphereGeometry(0.05, 20, 14);
const oDot = new THREE.Mesh(dotGeo, new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
const focalDot = new THREE.Mesh(dotGeo, new THREE.MeshPhysicalMaterial({ color: 0xd83b30, roughness: 0.35, clearcoat: 1 }));
stage.add(oDot, focalDot);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75;text-align:center';
document.body.appendChild(label);

const cMink = new THREE.Color(FAMILIES.euclidean.axis);
const cAdS = new THREE.Color(FAMILIES.hyperbolic.axis);
const cdS = new THREE.Color(FAMILIES.spherical.axis);
function morphColor(k: number): THREE.Color {
  const c = cMink.clone();
  return k < 0 ? c.lerp(cAdS, Math.min(1, -k / K0)) : c.lerp(cdS, Math.min(1, k / K0));
}

// The whole quadric p₀ = ±√(1 + k(p₁²−p₂²)) over the (p₁,p₂) patch, clipped where it
// turns vertical (p₀ → 0, the two sheets joining).
function quadricGeom(k: number): THREE.BufferGeometry {
  const pos: number[] = []; const idx: number[] = [];
  let base = 0;
  const stride = NQ + 1;
  for (const sheet of [1, -1]) {
    const vid: number[] = new Array(stride * stride).fill(-1);
    for (let i = 0; i <= NQ; i++) {
      const p1 = -L + (2 * L * i) / NQ;
      for (let j = 0; j <= NQ; j++) {
        const p2 = -L + (2 * L * j) / NQ;
        const arg = 1 + k * (p1 * p1 - p2 * p2);
        if (arg < 0.02) continue; // clip near the equator (vertical fold)
        const p0 = sheet * Math.sqrt(arg);
        const y = render(new Vector3(p0, p1, p2));
        pos.push(y.x, y.y, y.z);
        vid[i * stride + j] = base++;
      }
    }
    for (let i = 0; i < NQ; i++) for (let j = 0; j < NQ; j++) {
      const a = vid[i * stride + j], b = vid[(i + 1) * stride + j], c = vid[i * stride + j + 1], d = vid[(i + 1) * stride + j + 1];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (sheet > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setIndex(idx); geom.computeVertexNormals();
  return geom;
}

const tMax = (k: number): number => (k < -0.02 ? Math.min(Math.PI / Math.sqrt(-k), 3.1) : 1.4);

function rebuild(k: number): void {
  const G = new LorentzSpaceForm2(k);
  const o = G.origin();
  const col = morphColor(k);

  surfMesh.geometry.dispose();
  surfMesh.geometry = quadricGeom(k);
  surfMat.color.copy(col).lerp(WHITE, 0.45);

  // The timelike geodesic fan (τ ∈ [−T, T]) on the quadric.
  const T = tMax(k);
  const geos: THREE.BufferGeometry[] = [];
  for (let n = 0; n < NGEO; n++) {
    const phi = -PHI + (2 * PHI * n) / (NGEO - 1);
    const pts: Vector3[] = []; const rad: number[] = [];
    for (let i = 0; i <= NT; i++) { pts.push(render(G.exp(o, dirOf(phi), -T + (2 * T * i) / NT))); rad.push(0.014); }
    geos.push(buildTubeGeometry(pts, rad, 8));
  }
  geoMesh.geometry.dispose();
  geoMesh.geometry = mergeTubes(geos);
  geos.forEach((x) => x.dispose());
  geoMat.color.copy(col);

  oDot.position.copy(render(o));
  const focal = k < -0.02 && T >= Math.PI / Math.sqrt(-k) - 1e-3;
  focalDot.visible = focal;
  if (focal) focalDot.position.copy(render(G.exp(o, dirOf(0), Math.PI / Math.sqrt(-k))));

  // Normalise: scale + centre so the figure stays framed as k sweeps.
  stage.scale.setScalar(1); stage.position.set(0, 0, 0);
  const box = new Box3().setFromObject(stage);
  const s = FIT / Math.max(0.4, box.getSize(new Vector3()).length());
  stage.scale.setScalar(s);
  stage.position.copy(box.getCenter(new Vector3())).multiplyScalar(-s);

  const name = k > 0.04 ? 'de Sitter — geodesics diverge' : k < -0.04 ? 'anti-de Sitter — geodesics refocus' : 'Minkowski — geodesics run straight';
  label.textContent = `k = ${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}   ·   ${name}`;
}

/** Concatenate tube geometries (position + normal + index) into one BufferGeometry. */
function mergeTubes(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let base = 0;
  for (const geo of list) {
    const p = geo.getAttribute('position'), n = geo.getAttribute('normal'); const ix = geo.getIndex()!;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

app.addAnimateCallback((t) => {
  rebuild(K0 * Math.sin(0.3 * t)); // smooth sweep that dwells at the extremes
});

app.start();
