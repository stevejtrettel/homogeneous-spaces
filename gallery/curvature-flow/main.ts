// Gallery merge of talk/curvature-flow, curvature-flow-3d, 2d-transition, lorentz-flow
// and lorentz-embedding: ONE constant-curvature geometry with k on a slider, drawn
// five ways.
//
//   Riemannian · chart    SpaceForm2(k) in the unified conformal disk; a geodesic
//                         triangle of fixed side lengths, its angle sum read out.
//   Riemannian · surface  the same plane as the quadric of curvature k tangent to the
//                         flat plane at the origin (hyperboloid below, sphere above),
//                         geodesic polar grid and the same triangle on it.
//   Riemannian · space    SpaceForm3(k) in the conformal ball; a geodesic tetrahedron
//                         of fixed edge lengths and a geodesic sphere.
//   Lorentzian · chart    LorentzSpaceForm2(k) in its conformal chart (light cone at
//                         45°); observers at rest, side by side at t = 0.
//   Lorentzian · surface  the Lorentzian quadric tangent to Minkowski plane at the
//                         origin, with the same observers: they drift apart in de
//                         Sitter, stay parallel in Minkowski, meet in anti-de Sitter.
//
// Nothing is approximated: every curve is the geometry's own exp/geodesic at that k.

import * as THREE from 'three';
import { Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SpaceForm2 } from '../../src/geometry/SpaceForm2';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { LorentzSpaceForm2 } from '../../src/geometry/LorentzSpaceForm2';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { SpaceFormBall3 } from '../../src/models/SpaceFormBall3';
import { LorentzSpaceFormDisk } from '../../src/models/LorentzSpaceFormDisk';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial, makePolarGridMaterial } from '../../src/render/materials/gridMaterial';
import { createTalkApp, PALETTE } from '../../talk/_shared/theme';
import {
  addBar, addDock, addStatus, chips, cluster, curvatureInk, fmtK, installHouseStyle, label, lookFromUrl,
  playButton, range, sep,
} from '../_gallery/house';

type Sig = 'riem' | 'lor';
type View = 'chart' | 'surface' | 'space';

const K0 = 1.2; // k runs over [−K0, K0]
const params = new URLSearchParams(location.search);
let sig: Sig = params.get('sig') === 'lor' ? 'lor' : 'riem';
let view: View = (['chart', 'surface', 'space'] as const).find((v) => v === params.get('view')) ?? 'surface';
if (sig === 'lor' && view === 'space') view = 'surface';
let k = Number.isFinite(Number(params.get('k'))) && params.has('k') ? Math.max(-K0, Math.min(K0, Number(params.get('k')))) : -1;
let playing = params.get('play') !== '0';

const LOOK = lookFromUrl();
installHouseStyle(LOOK);

const { app } = createTalkApp({ cameraDistance: 5 });
const ink = (s = 0): THREE.Color => curvatureInk(k, K0, s);
const PAPER = new THREE.Color(0xf7f5f0);
/** A pale wash of the curvature ink, for the flat charts' ground. */
const wash = (): THREE.Color => ink(1).lerp(PAPER, 0.5);
const tubeMat = (): THREE.MeshPhysicalMaterial => new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.3 });
const setGeom = (m: THREE.Mesh, g: THREE.BufferGeometry): void => { m.geometry.dispose(); m.geometry = g; };
/** ShaderMaterials write gl_FragColor straight to the sRGB canvas, so their colours go in as sRGB. */
const srgb = (c: THREE.Color | number): THREE.Color => new THREE.Color(c).convertLinearToSRGB();

function tube(pts: Vector3[], r: number | number[], seg = 10): THREE.BufferGeometry {
  return buildTubeGeometry(pts, Array.isArray(r) ? r : pts.map(() => r), seg);
}
function merged(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list);
  list.forEach((x) => x.dispose());
  return g ?? new THREE.BufferGeometry();
}

// ── shared intrinsic data ───────────────────────────────────────────────────

const TRI_R = 0.92; // circumradius of the triangle
const triVerts = (G: SpaceForm2): Vector3[] =>
  [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3].map((a) => G.polar(TRI_R, a));

function angleSum(G: SpaceForm2, v: Vector3[]): number {
  let s = 0;
  for (let i = 0; i < 3; i++) {
    const a = v[i], b = v[(i + 1) % 3], c = v[(i + 2) % 3];
    const u = G.log(a, b), w = G.log(a, c);
    s += Math.acos(Math.max(-1, Math.min(1, G.metric(a, u, w) / Math.sqrt(G.metric(a, u, u) * G.metric(a, w, w)))));
  }
  return s;
}

/** Observers at rest along the t = 0 slice, at these proper distances from the origin. */
const OBS_X = [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05];
const tauMax = (kk: number): number => Math.min(1.6, kk < 0 ? Math.PI / (2 * Math.sqrt(-kk)) : Infinity);
function observers(G: LorentzSpaceForm2, kk: number, n = 64): Vector3[][] {
  const o = G.origin();
  const eT = new Vector3(0, 1, 0), eX = new Vector3(0, 0, 1);
  const T = tauMax(kk);
  return OBS_X.map((x) => {
    const tr = G.transvection(o, eX, x);
    const pts: Vector3[] = [];
    for (let i = 0; i <= n; i++) pts.push(G.apply(tr, G.exp(o, eT, -T + (2 * T * i) / n)));
    return pts;
  });
}

// ── 1. Riemannian chart: the conformal disk ─────────────────────────────────

const rChart = new THREE.Group();
const rDiskU = {
  uK: { value: 0 }, uDR: { value: 0.4 }, uDTH: { value: (2 * Math.PI) / 12 },
  uBase: { value: new THREE.Color() }, uLine: { value: srgb(PALETTE.slateDark) },
  uSpoke: { value: srgb(PALETTE.slate) }, uBoundary: { value: srgb(PALETTE.ink) },
};
const rDisk = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({
  uniforms: rDiskU, side: THREE.DoubleSide, transparent: true,
  vertexShader: /* glsl */ `varying vec2 vPos; void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uK, uDR, uDTH; uniform vec3 uBase, uLine, uSpoke, uBoundary; varying vec2 vPos;
    void main() {
      float k = uK, rho = length(vPos);
      float rhoMax = (k < 0.0) ? 2.0 / sqrt(-k) : 1e9;
      if (rho > rhoMax + fwidth(rho)) discard;
      float d;
      if (k > 0.0) { float r = sqrt(k); d = (2.0 / r) * atan(r * rho * 0.5); }
      else if (k < 0.0) { float r = sqrt(-k); float x = min(r * rho * 0.5, 0.999999); d = (1.0 / r) * log((1.0 + x) / (1.0 - x)); }
      else d = rho;
      float th = atan(vPos.y, vPos.x);
      vec3 col = uBase;
      { float c = d / uDR; float dd = abs(fract(c - 0.5) - 0.5); float fw = fwidth(c);
        col = mix(col, uLine, (1.0 - smoothstep(0.0, fw * 1.5, dd)) * (1.0 - smoothstep(0.35, 0.8, fw)) * 0.85); }
      { float a = th / uDTH; float w = min(fwidth(a), 0.5); float dd = abs(fract(a - 0.5) - 0.5);
        col = mix(col, uSpoke, (1.0 - smoothstep(0.0, w * 1.2, dd)) * smoothstep(0.0, uDR * 0.6, rho)); }
      float alpha = 1.0;
      if (k < 0.0) { float bd = rhoMax - rho; col = mix(col, uBoundary, 1.0 - smoothstep(0.0, fwidth(rho) * 2.0, abs(bd))); alpha = smoothstep(-fwidth(rho), 0.0, bd); }
      gl_FragColor = vec4(col, alpha);
    }`,
}));
rDisk.position.z = -0.01;
const rChartTri = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat());
rChart.add(rDisk, rChartTri);

function updateRChart(): string {
  const G = new SpaceForm2(k), M = new SpaceFormDisk(G);
  rDiskU.uK.value = k;
  rDiskU.uBase.value.copy(srgb(wash()));
  const v = triVerts(G);
  const pts: Vector3[] = [], radii: number[] = [];
  for (let e = 0; e < 3; e++) {
    const geo = G.geodesic(v[e], v[(e + 1) % 3]);
    for (let i = 0; i < 48; i++) { const p = geo(i / 48); pts.push(M.project(p)); radii.push(0.024 * M.scaleAt(p)); }
  }
  pts.push(M.project(v[0])); radii.push(0.024 * M.scaleAt(v[0]));
  setGeom(rChartTri, tube(pts, radii));
  (rChartTri.material as THREE.MeshPhysicalMaterial).color.copy(ink());
  return triangleNote(G, v);
}

function triangleNote(G: SpaceForm2, v: Vector3[]): string {
  const deg = (angleSum(G, v) * 180) / Math.PI;
  return `the triangle’s angles sum to ${deg.toFixed(1)}°`;
}

// ── 2. Riemannian surface: the tangent quadric ──────────────────────────────

const rSurf = new THREE.Group();
const RHO = 2.6; // footprint radius of the open (hyperbolic / flat) surfaces
const NU = 72, NV = 96;
const rSurfMat = makePolarGridMaterial({
  base: 0xffffff, opacity: 1,
  rings: { spacing: 0.4, color: PALETTE.slateDark, width: 1.4 },
  spokes: { count: 12, color: PALETTE.slateDark, width: 1.1 },
});
rSurfMat.side = THREE.DoubleSide;
rSurfMat.polygonOffset = true; rSurfMat.polygonOffsetFactor = 1; rSurfMat.polygonOffsetUnits = 1;
const rSurfMesh = new THREE.Mesh(new THREE.BufferGeometry(), rSurfMat);
const rSurfTri = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat());
rSurf.add(rSurfMesh, rSurfTri);

/** The point of SpaceForm2(k) (ambient p, B_k(p,p) = 1) on the quadric tangent at the origin. */
const quadricPoint = (p: Vector3, kk: number): Vector3 =>
  new Vector3(p.y, Math.abs(kk) < 1e-9 ? 0 : (p.x - 1) / Math.sqrt(Math.abs(kk)), p.z);

/** Geodesic radius drawn: the open surfaces keep a fixed footprint, the sphere closes up. */
function rMaxOf(kk: number): number {
  if (kk < -1e-9) return Math.asinh(RHO * Math.sqrt(-kk)) / Math.sqrt(-kk);
  if (kk < 1e-9) return RHO;
  const R = 1 / Math.sqrt(kk), Rmin = 1 / Math.sqrt(K0);
  const phi = R >= RHO ? Math.asin(RHO / R) : Math.PI / 2 + (Math.PI / 2) * Math.min(1, (RHO - R) / (RHO - Rmin));
  return R * phi;
}

function updateRSurf(): string {
  const G = new SpaceForm2(k);
  const rMax = rMaxOf(k);
  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const r = (rMax * i) / NU;
    for (let j = 0; j <= NV; j++) {
      const th = (2 * Math.PI * j) / NV;
      const q = quadricPoint(G.polar(r, th), k);
      pos.push(q.x, q.y, q.z);
      par.push(r * Math.cos(th), r * Math.sin(th));
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * (NV + 1) + j, b = a + NV + 1;
    idx.push(a, b, b + 1, a, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  setGeom(rSurfMesh, g);
  rSurfMat.color.copy(ink(0.55));

  const v = triVerts(G);
  const pts: Vector3[] = [];
  for (let e = 0; e < 3; e++) {
    const geo = G.geodesic(v[e], v[(e + 1) % 3]);
    for (let i = 0; i < 48; i++) pts.push(quadricPoint(geo(i / 48), k));
  }
  pts.push(quadricPoint(v[0], k));
  setGeom(rSurfTri, tube(pts, 0.03));
  // keep the figure centred as the bowl rises and the sphere hangs
  rSurfMesh.geometry.computeBoundingBox();
  const bb = rSurfMesh.geometry.boundingBox!;
  rSurf.position.y = -0.5 * (bb.min.y + bb.max.y);
  (rSurfTri.material as THREE.MeshPhysicalMaterial).color.copy(ink());
  return triangleNote(G, v);
}

// ── 3. Riemannian space: the conformal ball ─────────────────────────────────

const rSpace = new THREE.Group();
const DIRS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((d) => {
  const u = new Vector3(d[0], d[1], d[2]).normalize();
  return new Vector4(0, u.x, u.y, u.z);
});
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
const tetMesh = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat());
const vMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 });
const vDots = DIRS.map(() => new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), vMat));
const sphMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uBase: { value: new THREE.Color() }, uLine: { value: srgb(PALETTE.slateDark) }, uN: { value: 9.0 } },
  vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uBase, uLine; uniform float uN; varying vec3 vDir;
    void main() {
      float a = asin(clamp(vDir.y, -1.0, 1.0)) * uN / 3.14159265, b = atan(vDir.z, vDir.x) * uN / 3.14159265;
      float la = abs(fract(a - 0.5) - 0.5), lb = abs(fract(b - 0.5) - 0.5);
      float g = max(1.0 - smoothstep(0.0, fwidth(a) * 1.5, la), 1.0 - smoothstep(0.0, min(fwidth(b), 0.4) * 1.5, lb));
      gl_FragColor = vec4(mix(uBase, uLine, g), 0.14 + 0.45 * g);
    }`,
});
const sphMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 80, 56), sphMat);
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.08, side: THREE.BackSide }));
rSpace.add(tetMesh, sphMesh, ballMesh, ...vDots);

function updateRSpace(): string {
  const G = new SpaceForm3(k), M = new SpaceFormBall3(G);
  const verts = DIRS.map((d) => G.exp(G.origin(), d, 1.0));
  setGeom(tetMesh, merged(EDGES.map(([i, j]) => {
    const geo = G.geodesic(verts[i], verts[j]);
    const pts: Vector3[] = [], radii: number[] = [];
    for (let s = 0; s <= 40; s++) { const p = geo(s / 40); pts.push(M.project(p)); radii.push(0.02 * M.scaleAt(p)); }
    return tube(pts, radii, 8);
  })));
  (tetMesh.material as THREE.MeshPhysicalMaterial).color.copy(ink());
  verts.forEach((v, i) => vDots[i].position.copy(M.project(v)));
  const r0 = 1.35;
  const rho = k > 0 ? (2 / Math.sqrt(k)) * Math.tan((Math.sqrt(k) * r0) / 2) : k < 0 ? (2 / Math.sqrt(-k)) * Math.tanh((Math.sqrt(-k) * r0) / 2) : r0;
  sphMesh.scale.setScalar(rho);
  sphMat.uniforms.uBase.value.copy(srgb(ink(0.6)));
  ballMesh.visible = k < 0;
  if (k < 0) ballMesh.scale.setScalar(2 / Math.sqrt(-k));
  return 'a geodesic tetrahedron and a geodesic sphere, both of fixed size';
}

// ── 4. Lorentzian chart ─────────────────────────────────────────────────────

const lChart = new THREE.Group();
const lU = {
  uK: { value: 0 }, uDR: { value: 0.42 }, uDPHI: { value: 0.6 },
  uBase: { value: new THREE.Color() }, uLine: { value: srgb(PALETTE.slateDark) },
  uSpoke: { value: srgb(PALETTE.slate) }, uCone: { value: srgb(PALETTE.ink) }, uEdge: { value: new THREE.Color() },
};
const lPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({
  uniforms: lU, side: THREE.DoubleSide, transparent: true,
  vertexShader: /* glsl */ `varying vec2 vPos; void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uK, uDR, uDPHI; uniform vec3 uBase, uLine, uSpoke, uCone, uEdge; varying vec2 vPos;
    float atanh1(float x) { x = clamp(x, -0.999999, 0.999999); return 0.5 * log((1.0 + x) / (1.0 - x)); }
    void main() {
      float k = uK, ys = vPos.x, yt = vPos.y;
      float edge = 1e3;
      // the chart's image is bounded by the hyperbola where 1 + p0 = 0: y_t² − y_s² = 4/k (dS), y_s² − y_t² = 4/|k| (AdS)
      if (k > 0.0) edge = 4.0 / k - (yt * yt - ys * ys); else if (k < 0.0) edge = 4.0 / -k - (ys * ys - yt * yt);
      float fe = fwidth(edge);
      if (edge < -fe) discard;
      float m2 = ys * ys - yt * yt; bool spacelike = m2 > 0.0; float m = sqrt(abs(m2));
      float kk = spacelike ? k : -k; float dist;
      if (kk > 0.0) { float r = sqrt(kk); dist = (2.0 / r) * atan(r * m * 0.5); }
      else if (kk < 0.0) { float r = sqrt(-kk); dist = (2.0 / r) * atanh1(r * m * 0.5); }
      else dist = m;
      vec3 col = uBase;
      { float c = dist / uDR; float dd = abs(fract(c - 0.5) - 0.5); float fw = fwidth(c);
        col = mix(col, uLine, (1.0 - smoothstep(0.0, fw * 1.5, dd)) * (1.0 - smoothstep(0.35, 0.8, fw)) * 0.7); }
      { float phi = spacelike ? atanh1(yt / ys) : atanh1(ys / yt); float a = phi / uDPHI; float w = min(fwidth(a), 0.5);
        float dd = abs(fract(a - 0.5) - 0.5); col = mix(col, uSpoke, (1.0 - smoothstep(0.0, w * 1.3, dd)) * smoothstep(0.0, uDR * 0.7, m) * 0.7); }
      { float cone = abs(abs(ys) - abs(yt)); col = mix(col, uCone, 1.0 - smoothstep(0.0, fwidth(ys) * 1.6, cone)); }
      if (k != 0.0) col = mix(col, uEdge, 1.0 - smoothstep(0.0, fe * 2.0, abs(edge)));
      gl_FragColor = vec4(col, smoothstep(-fe, 0.0, edge));
    }`,
}));
lPlane.position.z = -0.01;
const lChartObs = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat());
lChart.add(lPlane, lChartObs);

function updateLChart(): string {
  const G = new LorentzSpaceForm2(k), M = new LorentzSpaceFormDisk(G);
  lU.uK.value = k;
  lU.uBase.value.copy(srgb(wash()));
  lU.uEdge.value.copy(srgb(ink()));
  setGeom(lChartObs, merged(observers(G, k).map((line) => tube(line.map((p) => M.project(p)), 0.022, 8))));
  (lChartObs.material as THREE.MeshPhysicalMaterial).color.copy(ink());
  return observerNote();
}

function observerNote(): string {
  if (k > 0.04) return 'observers at rest side by side drift apart';
  if (k < -0.04) return k <= -Math.pow(Math.PI / 2 / 1.6, 2) ? 'observers at rest side by side fall together and meet' : 'observers at rest side by side fall together';
  return 'observers at rest side by side stay parallel';
}

// ── 5. Lorentzian surface: the tangent quadric ──────────────────────────────

const lSurf = new THREE.Group();
const LBOX = 1.8;
const lSurfMat = makeGridMaterial({
  base: 0xffffff, opacity: 1,
  axes: [
    { along: 'u', spacing: 0.3, color: PALETTE.slate, width: 1.1 },
    { along: 'v', spacing: 0.3, color: PALETTE.slateDark, width: 1.2 },
  ],
});
lSurfMat.side = THREE.DoubleSide;
lSurfMat.polygonOffset = true; lSurfMat.polygonOffsetFactor = 1; lSurfMat.polygonOffsetUnits = 1;
const lSurfMesh = new THREE.Mesh(new THREE.BufferGeometry(), lSurfMat);
const lSurfObs = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat());
const lCone = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.55 }));
lSurf.add(lSurfMesh, lSurfObs, lCone);

/** Split a polyline into the runs that stay inside the drawn box. */
function inBox(pts: Vector3[]): Vector3[][] {
  const out: Vector3[][] = [];
  let cur: Vector3[] = [];
  for (const w of pts) {
    if (Math.abs(w.x) <= LBOX + 1e-6 && Math.abs(w.y) <= LBOX + 1e-6) cur.push(w);
    else { if (cur.length > 1) out.push(cur); cur = []; }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/** Ambient p = (p₀, p₁ time, p₂ space) → world: space x, time up, the bend away from the camera. */
const lPoint = (p: Vector3, kk: number): Vector3 =>
  new Vector3(p.z, p.y, Math.abs(kk) < 1e-9 ? 0 : (p.x - 1) / Math.sqrt(Math.abs(kk)));

/**
 * The quadric B_k(p,p) = 1 inside the box |space|, |time| ≤ LBOX. For dS it is a
 * hyperboloid about the time axis, for AdS one about the space axis; both are swept by
 * an angle around that axis, front arc and (when it fits in the box) back arc.
 */
function lorentzQuadric(kk: number): THREE.BufferGeometry {
  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  const NA = 60, NB = 72;
  const sheet = (fn: (a: number, b: number) => Vector3 | null): void => {
    const base = pos.length / 3;
    const ok: boolean[] = [];
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NB; j++) {
      const v = fn(i / NA, j / NB);
      ok.push(v !== null);
      const w = v ?? new Vector3();
      pos.push(w.x, w.y, w.z);
      par.push(w.x, w.y);
    }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
      const a = i * (NB + 1) + j, b = a + NB + 1;
      if (ok[a] && ok[b] && ok[a + 1] && ok[b + 1]) idx.push(base + a, base + b, base + b + 1, base + a, base + b + 1, base + a + 1);
    }
  };
  if (Math.abs(kk) < 1e-4) {
    sheet((a, b) => new Vector3(-LBOX + 2 * LBOX * b, -LBOX + 2 * LBOX * a, 0));
  } else {
    const R = 1 / Math.sqrt(Math.abs(kk));
    // along: the coordinate along the axis (time for dS, space for AdS); round: the other one
    for (const back of [false, true]) {
      if (back && R > 6) continue;
      sheet((a, b) => {
        const along = -LBOX + 2 * LBOX * a;
        const sigma = Math.hypot(R, along);
        const am = Math.asin(Math.min(1, LBOX / sigma));
        const ang = (back ? Math.PI : 0) + (-am + 2 * am * b);
        const round = sigma * Math.sin(ang);
        if (Math.abs(round) > LBOX + 1e-9) return null;
        const depth = -(R - sigma * Math.cos(ang));
        return kk > 0 ? new Vector3(round, along, depth) : new Vector3(along, round, depth);
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function updateLSurf(): string {
  const G = new LorentzSpaceForm2(k);
  setGeom(lSurfMesh, lorentzQuadric(k));
  lSurfMat.color.copy(ink(0.55));
  setGeom(lSurfObs, merged(observers(G, k).flatMap((line) => inBox(line.map((p) => lPoint(p, k))).map((seg) => tube(seg, 0.026, 8)))));
  (lSurfObs.material as THREE.MeshPhysicalMaterial).color.copy(ink());
  // the light cone at the origin: its two null geodesics
  const nulls = [1, -1].map((s) => {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = -2.4 + (4.8 * i) / 60;
      const p = G.exp(G.origin(), new Vector3(0, 1, s), t);
      const w = lPoint(p, k);
      if (Math.abs(w.x) <= LBOX && Math.abs(w.y) <= LBOX) pts.push(w);
    }
    return tube(pts, 0.008, 6);
  });
  setGeom(lCone, merged(nulls));
  return observerNote();
}

// ── views and camera ────────────────────────────────────────────────────────

const groups: Record<string, THREE.Group> = { 'riem-chart': rChart, 'riem-surface': rSurf, 'riem-space': rSpace, 'lor-chart': lChart, 'lor-surface': lSurf };
Object.values(groups).forEach((g) => { g.visible = false; app.scene.add(g); });
const updaters: Record<string, () => string> = {
  'riem-chart': updateRChart, 'riem-surface': updateRSurf, 'riem-space': updateRSpace, 'lor-chart': updateLChart, 'lor-surface': updateLSurf,
};
const POSES: Record<string, { pos: [number, number, number]; target: [number, number, number]; drift: boolean }> = {
  'riem-chart': { pos: [0, 0, 6.2], target: [0, 0, 0], drift: false },
  'riem-surface': { pos: [3.9, 5.0, 5.2], target: [0, 0, 0], drift: true },
  'riem-space': { pos: [3.6, 2.5, 4.2], target: [0, 0, 0], drift: true },
  'lor-chart': { pos: [0, 0, 6.2], target: [0, 0, 0], drift: false },
  'lor-surface': { pos: [4.0, 2.0, 6.0], target: [0, 0, -0.5], drift: true },
};
const key = (): string => `${sig}-${view}`;

let grabbed = false;
app.controls.addEventListener('start', () => { grabbed = true; app.controls.autoRotate = false; });
app.controls.autoRotateSpeed = 0.5;

function applyView(): void {
  for (const [kk, g] of Object.entries(groups)) g.visible = kk === key();
  const pose = POSES[key()];
  const narrow = window.innerWidth < 760;
  const scale = narrow ? 1.45 : 1;
  app.camera.position.set(pose.pos[0] * scale, pose.pos[1] * scale, pose.pos[2] * scale);
  app.controls.target.set(...pose.target);
  app.controls.enableRotate = pose.drift;
  app.controls.autoRotate = pose.drift && !grabbed;
  app.controls.update();
  viewChips.enable('space', sig === 'riem');
  viewChips.set(view);
  sigChips.set(sig);
  refresh();
}

// ── controls ────────────────────────────────────────────────────────────────

const dock = addDock();
const status = addStatus(dock);
const bar = addBar(dock);
const sigChips = chips<Sig>([{ value: 'riem', label: 'Riemannian' }, { value: 'lor', label: 'Lorentzian' }], sig, (v) => {
  sig = v;
  if (sig === 'lor' && view === 'space') view = 'surface';
  applyView();
});
const viewChips = chips<View>([{ value: 'chart', label: 'Chart' }, { value: 'surface', label: 'Surface' }, { value: 'space', label: '3D space' }], view, (v) => { view = v; applyView(); });
const kRange = range({ min: -K0, max: K0, step: 0.01, value: k }, (v) => { k = v; playing = false; play.set(false); refresh(); });
const kRead = label('', 'g-readout');
const play = playButton(playing, (on) => { playing = on; if (on) phase = Math.asin(Math.max(-1, Math.min(1, k / K0))); });
bar.append(viewChips.el, sep(), cluster(label('k'), kRange, kRead, play.el));

// The signature gets its own switch, top centre: a segmented pill with both halves always visible,
// so it reads as a choice between two kinds of geometry, not as one more view chip.
const sigCss = document.createElement('style');
sigCss.textContent = `
  .cf-sig { position: fixed; left: 50%; top: 22px; transform: translateX(-50%); z-index: 12; display: flex; padding: 3px;
    border-radius: 999px; border: 1px solid var(--g-border, #ddd9d2); background: var(--g-card, rgba(247,245,240,0.86)); backdrop-filter: blur(8px); }
  .cf-sig .g-chip { min-width: 9.5em; font: 500 14px/1 'IBM Plex Sans', 'Helvetica Neue', sans-serif; padding: 8px 16px; text-align: center; }
  @media (max-width: 640px) { .cf-sig { top: 14px; } .cf-sig .g-chip { min-width: 7.5em; font-size: 13px; padding: 7px 12px; } }`;
document.head.appendChild(sigCss);
const sigWrap = document.createElement('div');
sigWrap.className = 'cf-sig';
sigWrap.setAttribute('role', 'radiogroup');
sigWrap.setAttribute('aria-label', 'signature');
sigWrap.append(sigChips.el);
document.body.appendChild(sigWrap);

function spaceName(): string {
  const lor = sig === 'lor', three = view === 'space';
  if (k < -0.02) return lor ? 'anti-de Sitter' : three ? 'hyperbolic space' : 'hyperbolic plane';
  if (k > 0.02) return lor ? 'de Sitter' : three ? 'the 3-sphere' : 'the sphere';
  return lor ? 'Minkowski' : three ? 'Euclidean space' : 'the Euclidean plane';
}

function refresh(): void {
  const note = updaters[key()]();
  kRead.textContent = fmtK(k);
  kRange.value = String(k);
  const name = spaceName();
  status.textContent = `${name.charAt(0).toUpperCase()}${name.slice(1)}: ${note}.`;
}

// ── run ─────────────────────────────────────────────────────────────────────

let phase = Math.asin(Math.max(-1, Math.min(1, k / K0)));
applyView();
window.addEventListener('resize', applyView);
app.addAnimateCallback((_t, dt) => {
  if (!playing) return;
  phase += dt * 0.32;
  k = K0 * Math.sin(phase);
  refresh();
});
app.start();
