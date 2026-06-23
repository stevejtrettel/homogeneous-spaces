// The Schwarzschild optical FUNNEL across a CONTINUUM of ambient curvatures k.
//
// The optical (Fermat) metric of a black hole, dℓ² = f⁻²dr² + (r²/f)dφ², f=1−2M/r,
// embeds as a surface of revolution. WHERE it can embed depends on the ambient
// curvature, and there is a critical value:
//
//   • k > 0 (sphere)  — only a BAND around the photon-sphere neck fits: a lower lip
//     AND an upper rim (its circles outgrow the sphere),
//   • k = 0 (flat)    — the classic funnel, lip at r = 9M/4, opening to the rim,
//   • k < 0 (hyperbolic) — as k drops, the lip SLIDES DOWN toward the horizon r=2M…
//   • k = −1/(16M²) (= −1 here, since M=1/4) — the lip reaches the horizon: the
//     funnel becomes COMPLETE, an infinite throat. More negative still: complete.
//
// So you need *enough* negative curvature to embed the whole throat — the headline
// of this one-parameter family. (M = 1/4 makes the critical curvature exactly −1.)
//
//   npm run talk optical-flow

import * as THREE from 'three';
import { Vector3 } from 'three';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { projectRevolutionBall } from '../_shared/revolutionBall';
import { embeddableDomain, rotationalProfile, type RotationalSurface, type RevolutionProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES, morphColor as sharedMorphColor, RIM_RED, WHITE, TWO_PI } from '../_shared/theme';
import { fmtK } from '../_shared/ui';
import { buildRevolutionMesh } from '../../src/render/mesh/revolveMesh';

const M = 0.25; // so the critical curvature −1/(16M²) is exactly −1
const R_FLOOR = 2.04 * M; // display floor just above the horizon (2M); the throat is capped here
const R_MAX = 12 * M; // outer rim of the requested funnel
const K0 = 1.6; // k sweeps within [−K0, K_HI]; complete throat for k ≤ −1, lip for k > −1
const K_HI = 0.4; // beyond ~0.5 the neck no longer fits any sphere
const FS = 0.42; // overall display scale (the optical funnel is large)

function opticalSurface(): RotationalSurface {
  return { a: (r) => 1 / (1 - 2 * M / r), b: (r) => r / Math.sqrt(1 - 2 * M / r), uMin: R_FLOOR, uMax: R_MAX };
}

// --- layout (fixed camera) --------------------------------------------------
const DISK_X = -2.3; // left: the coordinate disk (view from above the hole)
const REV_X = 2.3; // right: the funnel
const DISK_R = 1.6; // display radius of the coordinate disk
const DS = DISK_R / R_MAX; // coordinate-r → display scale
const CAM = { x: 0, y: 0.4, dist: 8.6 };
const { app } = createTalkApp({ cameraDistance: CAM.dist });
app.camera.position.set(CAM.x, CAM.y, CAM.dist);
app.controls.target.set(0, 0, 0);
app.controls.update();

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.8';
document.body.appendChild(label);

// ---- colour morph (blue → green → red) -------------------------------------
const morphColor = (k: number): THREE.Color => sharedMorphColor(k, K0, K_HI);

// ---- LEFT: the coordinate disk (view from above the hole) ------------------
// Shows which radii r actually embed at the current curvature: the REALIZED
// annulus [lip, top] (coloured), the black horizon at the centre, and the
// non-embeddable interior (between horizon and lip) left neutral. The annulus
// grows inward toward the horizon as k → more negative.
const disk = new THREE.Group();
disk.position.set(DISK_X, 0, 0);
app.scene.add(disk);
const diskBack = new THREE.Mesh(new THREE.CircleGeometry(DISK_R, 96), new THREE.MeshBasicMaterial({ color: 0xeae6df }));
diskBack.position.z = -0.03; disk.add(diskBack);
const horizonDisk = new THREE.Mesh(new THREE.CircleGeometry(2 * M * DS, 64), new THREE.MeshBasicMaterial({ color: PALETTE.ink }));
horizonDisk.position.z = -0.01; disk.add(horizonDisk);
const realizedMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff }));
realizedMesh.position.z = -0.02; disk.add(realizedMesh);
const lipRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: RIM_RED }));
const rimRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: RIM_RED }));
disk.add(lipRing, rimRing);
function setDiskRegion(uMin: number, uMax: number, lowerRim: boolean, upperRim: boolean, k: number): void {
  realizedMesh.geometry.dispose();
  realizedMesh.geometry = new THREE.RingGeometry(uMin * DS, uMax * DS, 96);
  (realizedMesh.material as THREE.MeshBasicMaterial).color.copy(morphColor(k)).lerp(WHITE, 0.45);
  const w = 0.014 * DISK_R;
  lipRing.visible = lowerRim;
  if (lowerRim) { lipRing.geometry.dispose(); lipRing.geometry = new THREE.RingGeometry(uMin * DS - w, uMin * DS + w, 96); }
  rimRing.visible = upperRim;
  if (upperRim) { rimRing.geometry.dispose(); rimRing.geometry = new THREE.RingGeometry(uMax * DS - w, uMax * DS + w, 96); }
}

// ---- RIGHT: the funnel stage -----------------------------------------------
const NU = 260, NV = 72;
const stage = new THREE.Group();
stage.position.set(REV_X, 0, 0);
stage.rotation.x = -Math.PI / 2; // stand the axis up (render-z → vertical)
app.scene.add(stage);

const surfMat = makeGridMaterial({
  base: FAMILIES.euclidean.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 10, color: PALETTE.slateDark, width: 1.2 },
    { along: 'v', spacing: TWO_PI / 24, color: PALETTE.slate, width: 1.1 },
  ],
});
surfMat.side = THREE.DoubleSide;
const surfMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
stage.add(surfMesh);
const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
stage.add(axisMesh);
const ballMat = (color: number): THREE.Material => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1 });
const lipMesh = new THREE.Mesh(new THREE.BufferGeometry(), ballMat(RIM_RED));   // the singular lip (lower)
const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), ballMat(RIM_RED));   // the upper rim (k>0)
stage.add(lipMesh, rimMesh);
const bMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.06, side: THREE.BackSide }));
stage.add(bMesh);

type Prof = Pick<RevolutionProfile, 'r' | 'h'>;

// Does the funnel embed at radius u in SpaceForm3(k)? (circumradius in range + meridian spacelike)
function embeds(G: SpaceForm3, u: number): boolean {
  const rho = (uu: number): number => uu / Math.sqrt(1 - 2 * M / uu);
  const r = G.radiusForCircum(rho(u));
  if (!Number.isFinite(r)) return false;
  const e = 1e-6 * Math.max(M, u);
  const rp = (G.radiusForCircum(rho(u + e)) - G.radiusForCircum(rho(u - e))) / (2 * e);
  const a = 1 / (1 - 2 * M / u);
  return a * a - rp * rp >= -1e-9;
}
// Bisect the embed/no-embed boundary in [a,b] (embeds(a) ≠ embeds(b)).
function edge(G: SpaceForm3, a: number, b: number): number {
  let lo = a, hi = b; const eLo = embeds(G, lo);
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (embeds(G, m) === eLo) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

interface PData { prof: Prof; uMin: number; uMax: number; rLip: number; rTop: number; hLip: number; hTop: number; lowerRim: boolean; upperRim: boolean; }
function profileData(G3: SpaceForm3): PData | null {
  const dom = embeddableDomain(opticalSurface(), G3, { samples: 2000 });
  if (!dom) return null;
  const du = (R_MAX - R_FLOOR) / 2000;
  const lowerRim = dom.uMin > R_FLOOR + 1.5 * du; // a real lip vs a complete throat (capped at the floor)
  const upperRim = dom.uMax < R_MAX - 1.5 * du;   // a real upper rim (k>0) vs an open top
  // Refine the moving edges so they slide continuously with k.
  const uMin = lowerRim ? edge(G3, dom.uMin - du, dom.uMin + du) : R_FLOOR;
  const uMax = upperRim ? edge(G3, dom.uMax - du, dom.uMax + du) : R_MAX;
  const surface = { ...opticalSurface(), uMin, uMax };
  const raw = rotationalProfile(surface, G3, { samples: 3000 });
  const hMid = raw.h(uMax) / 2; // center the funnel vertically (h(uMin)=0)
  const prof: Prof = { r: raw.r, h: (u: number): number => raw.h(u) - hMid };
  return { prof, uMin, uMax, rLip: raw.r(uMin), rTop: raw.r(uMax), hLip: prof.h(uMin), hTop: prof.h(uMax), lowerRim, upperRim };
}

function circleGeom(place: (r: number, th: number, h: number) => Vector3, r: number, h: number, rad: number): THREE.BufferGeometry {
  const pts: Vector3[] = []; const radii: number[] = [];
  for (let j = 0; j <= NV; j++) { const th = (TWO_PI * j) / NV; pts.push(place(r, th, h)); radii.push(rad); }
  return buildTubeGeometry(pts, radii, 10);
}

function rebuild(k: number): void {
  const G3 = new SpaceForm3(k);
  const cyl = G3.cylindrical();
  const d = profileData(G3);
  const visible = !!d;
  surfMesh.visible = axisMesh.visible = visible;
  realizedMesh.visible = visible;
  if (!d) { lipMesh.visible = rimMesh.visible = bMesh.visible = lipRing.visible = rimRing.visible = false; label.textContent = `k = ${fmtK(k)}  ·  does not embed`; return; }
  const { prof, uMin, uMax, rLip, rTop, hLip, hTop, lowerRim, upperRim } = d;

  setDiskRegion(uMin, uMax, lowerRim, upperRim, k);

  const figScale = (k > 1e-4 ? 1 / Math.sqrt(1 + k) : 1.5 - 0.5 * Math.exp(k)) * FS;
  const place = (r: number, th: number, h: number): Vector3 => projectRevolutionBall(cyl.point(r, th, h), k).multiplyScalar(figScale);

  // The swept funnel surface.
  buildRevolutionMesh(surfMesh.geometry, NU + 1, NV,
    (i, th) => { const u = uMin + (i / NU) * (uMax - uMin); return place(prof.r(u), th, prof.h(u)); },
    (i, th) => [i / NU, th]);
  surfMat.color.copy(morphColor(k)).lerp(WHITE, 0.62);

  // The revolution axis: a full great circle (k>0) or a segment (k≤0).
  let aA: number, aB: number, aN: number;
  if (k > 1e-4) { aA = 0; aB = TWO_PI / Math.sqrt(k); aN = 500; } else { aA = hLip - 0.3; aB = hTop + 0.3; aN = 220; }
  const axPts: Vector3[] = []; const axRad: number[] = []; const axR = 0.014 * figScale;
  for (let i = 0; i <= aN; i++) { const h = aA + ((aB - aA) * i) / aN; axPts.push(place(0, 0, h)); axRad.push(axR); }
  axisMesh.geometry.dispose();
  axisMesh.geometry = buildTubeGeometry(axPts, axRad, 8);

  // The RED singular lip (lower) and, for k>0, the RED upper rim.
  lipMesh.visible = lowerRim;
  if (lowerRim) { lipMesh.geometry.dispose(); lipMesh.geometry = circleGeom(place, rLip, hLip, 0.035 * figScale); }
  rimMesh.visible = upperRim;
  if (upperRim) { rimMesh.geometry.dispose(); rimMesh.geometry = circleGeom(place, rTop, hTop, 0.035 * figScale); }

  bMesh.visible = k < 0;
  if (k < 0) { bMesh.scale.setScalar((2 / Math.sqrt(-k)) * figScale); bMesh.position.set(0, 0, 0); }

  // Complete exactly at the critical curvature K* = −1/(16M²) = −1 (M=1/4). The
  // display floor sits a hair above the horizon, so the lip drops below it slightly
  // before then; label by the true math, not the floor.
  const complete = k <= -1 + 1e-9;
  const status = complete ? 'complete throat → the horizon'
    : lowerRim ? `lip at r = ${(uMin / M).toFixed(2)}M`
      : 'lip just above the horizon';
  const crit = Math.abs(k + 1) < 0.03 ? '  (K* = −1/16M²)' : '';
  label.textContent = `k = ${fmtK(k)}${crit}  ·  ${status}`;
}

app.addAnimateCallback((t) => {
  const s = Math.sin(0.2 * t); // sweep k from −K0 up to K_HI and back, dwelling at the ends
  rebuild(s < 0 ? K0 * s : K_HI * s);
});

app.start();
