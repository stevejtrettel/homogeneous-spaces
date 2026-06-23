// The OPTICAL (Fermat) geometry of a Schwarzschild black hole — a two-panel view.
//
// For a static metric the spatial light paths are the geodesics of the OPTICAL
// metric dℓ²_opt = f⁻²dr² + (r²/f)dφ², f = 1 − 2M/r. That metric is a rotationally
// symmetric surface; it embeds in ℝ³ as the FUNNEL of revolution
//     ρ(r) = r/√f,  z(r) = ∫√(f⁻² − ρ'²) dr,
// necking at the PHOTON SPHERE r = 3M (ρ = 3√3 M, the minimal circle) and ending
// where it can no longer embed, r = 9M/4. The horizon r = 2M is infinitely far away
// in optical distance — light freezes approaching it.
//
// LEFT  — the optical PLANE, seen from above: the black-hole disk (horizon), the
//         photon-sphere circle, and a parallel beam of light rays (optical
//         geodesics) bending past the hole — those inside the critical impact
//         parameter b = 3√3 M are captured (the shadow), those outside escape.
// RIGHT — the FUNNEL: the same optical metric as a surface of revolution, with the
//         SAME rays lifted onto it, streaming down toward the photon-sphere neck.
//
//   npm run talk optical

import * as THREE from 'three';
import { fitGroup } from '../_shared/layout';
import { Vector3 } from 'three';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { rotationalProfile } from '../../src/geometry/revolution';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { createTalkApp, PALETTE, FAMILIES, mixHex, RIM_RED, TWO_PI } from '../_shared/theme';

const M = 1;
const HORIZON = 2 * M;
const R_EMBED = 2.27 * M; // 9M/4 = 2.25M is the embeddable edge (z'=0); start just above
const R_MAX = 14 * M; // outer rim of the drawn funnel
const B_CRIT = 3 * Math.sqrt(3) * M; // critical impact parameter ≈ 5.196 M

const RAY = PALETTE.slateDark;          // the geodesics (light rays) — dark grey
const SURF = FAMILIES.euclidean.surface; // Euclidean green funnel
const REALIZED = FAMILIES.euclidean.surface; // the realized (embeddable) region, green

// --- layout -----------------------------------------------------------------
const CAM = { x: 0.2, y: 0.3, dist: 6.2 };
const PLANE_X = -2.0;
const FUNNEL_X = 2.1;
const PANEL_HALF = 1.7;

const { app } = createTalkApp({ cameraDistance: CAM.dist });
app.camera.position.set(CAM.x, CAM.y, CAM.dist);
app.controls.target.set(CAM.x, -0.1, 0);
app.controls.update();

// ---- the optical funnel profile (ρ(r), z(r)) -------------------------------
// The optical metric as a RotationalSurface a²dr²+b²dφ², embedded in E³: the
// engine returns r↦(ρ, z) exactly matching the closed forms above.
const E3 = new Euclidean3();
const optical = {
  a: (r: number): number => 1 / (1 - 2 * M / r),
  b: (r: number): number => r / Math.sqrt(1 - 2 * M / r),
  uMin: R_EMBED,
  uMax: R_MAX,
};
const prof = rotationalProfile(optical, E3, { samples: 6000 });
const zTop = prof.h(R_MAX);
const Rho = (r: number): number => prof.r(r);
const Zof = (r: number): number => prof.h(r) - zTop; // rim at z=0, neck/lip below

// ---- light rays: geodesics of the optical metric (Cartesian, optical.md §5) --
// Optical metric components at (x,y); the spatial radial stretch is A=1/f.
function gMetric(x: number, y: number): [number, number, number] {
  const r = Math.hypot(x, y); const f = 1 - 2 * M / r; const As = 1 / f; const r2 = r * r;
  return [(As * x * x + y * y) / (r2 * f), ((As - 1) * x * y) / (r2 * f), (As * y * y + x * x) / (r2 * f)]; // gxx, gxy, gyy
}
// Geodesic acceleration aⁱ = −Γⁱ_jk vʲvᵏ, with Γ from finite-differenced g.
function accel(x: number, y: number, vx: number, vy: number): [number, number] {
  const e = 1e-5;
  const g = gMetric(x, y); const det = g[0] * g[2] - g[1] * g[1];
  const inv = [g[2] / det, -g[1] / det, g[0] / det];
  const gpx = gMetric(x + e, y), gmx = gMetric(x - e, y), gpy = gMetric(x, y + e), gmy = gMetric(x, y - e);
  const dg = [
    [(gpx[0] - gmx[0]) / (2 * e), (gpx[1] - gmx[1]) / (2 * e), (gpx[2] - gmx[2]) / (2 * e)],
    [(gpy[0] - gmy[0]) / (2 * e), (gpy[1] - gmy[1]) / (2 * e), (gpy[2] - gmy[2]) / (2 * e)],
  ];
  const cmp = (a: number, b: number): number => (a === 0 && b === 0) ? 0 : (a === 1 && b === 1) ? 2 : 1; // xx,xy,yy
  const invc = (i: number, l: number): number => i === 0 ? (l === 0 ? inv[0] : inv[1]) : (l === 0 ? inv[1] : inv[2]);
  const Gamma = (i: number, j: number, k: number): number => {
    let s = 0;
    for (let l = 0; l < 2; l++) s += invc(i, l) * (dg[j][cmp(l, k)] + dg[k][cmp(l, j)] - dg[l][cmp(j, k)]);
    return 0.5 * s;
  };
  const v = [vx, vy]; const a: [number, number] = [0, 0];
  for (let i = 0; i < 2; i++) { let s = 0; for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) s += Gamma(i, j, k) * v[j] * v[k]; a[i] = -s; }
  return a;
}
// Integrate one ray (parallel incoming beam: start on the rim, velocity −x, offset b).
function traceRay(b: number): Vector3[] {
  const x0 = Math.sqrt(Math.max(0, R_MAX * R_MAX - b * b));
  let s = [x0, b, -1, 0];
  const dl = 0.012; const pts: Vector3[] = [new Vector3(x0, b, 0)];
  for (let n = 0; n < 6000; n++) { // run to the natural end: escape past the rim, or plunge to the lip
    const r = Math.hypot(s[0], s[1]);
    if (r < R_EMBED || (r > R_MAX && s[0] < x0 - 1e-6)) break; // captured at the lip, or escaped past the rim
    const f = (st: number[]): number[] => { const a = accel(st[0], st[1], st[2], st[3]); return [st[2], st[3], a[0], a[1]]; };
    const k1 = f(s), k2 = f(s.map((v, i) => v + dl / 2 * k1[i])), k3 = f(s.map((v, i) => v + dl / 2 * k2[i])), k4 = f(s.map((v, i) => v + dl * k3[i]));
    s = s.map((v, i) => v + dl / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    pts.push(new Vector3(s[0], s[1], 0));
  }
  return pts;
}
// Lift a plane point (x,y) onto the funnel: r=√(x²+y²) → (ρ cosφ, ρ sinφ, z).
function lift(p: Vector3): Vector3 {
  const r = Math.hypot(p.x, p.y); const phi = Math.atan2(p.y, p.x);
  return new Vector3(Rho(r) * Math.cos(phi), Rho(r) * Math.sin(phi), Zof(r));
}

// ---- helpers ---------------------------------------------------------------
function ringPoints(radius: number, height: number, n = 96): Vector3[] {
  return Array.from({ length: n + 1 }, (_, i) => { const t = TWO_PI * i / n; return new Vector3(radius * Math.cos(t), radius * Math.sin(t), height); });
}
function tube(pts: Vector3[], radius: number, color: number, seg = 8): THREE.Mesh {
  const geo = buildTubeGeometry(pts, pts.map(() => radius), seg);
  return new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1 }));
}

// The impact parameters of the beam (symmetric); the two ±B_CRIT rays are highlighted.
const BEAM: number[] = [];
for (let b = -10.5; b <= 10.5 + 1e-9; b += 1.5) if (Math.abs(b) > 0.3) BEAM.push(b);

interface RayMesh { plane: THREE.Mesh; funnel: THREE.Mesh; segs: number; nPts: number; }
const rays: RayMesh[] = [];
function addRay(b: number, color: number, radius: number): void {
  const pts = traceRay(b);
  if (pts.length < 3) return;
  const planeMesh = tube(pts, radius, color, 7);
  const funnelMesh = tube(pts.map(lift), radius, color, 7);
  rays.push({ plane: planeMesh, funnel: funnelMesh, segs: 7, nPts: pts.length });
}

// ============================================================================
// LEFT: the optical plane (seen from above) — content in the local xy-plane.
const planeGroup = new THREE.Group();
planeGroup.position.set(PLANE_X, 0, 0);
app.scene.add(planeGroup);

// The REALIZED region (r ≥ 9M/4 — what embeds in Euclidean space): green, out to
// the rim. The non-realizable interior (r < 9M/4) is neutral, with the black
// horizon. A RED ring marks the singular embeddable edge (the lip).
const green = new THREE.Mesh(new THREE.CircleGeometry(R_MAX, 96), new THREE.MeshBasicMaterial({ color: REALIZED }));
green.position.z = -0.03; planeGroup.add(green);
const inner = new THREE.Mesh(new THREE.CircleGeometry(R_EMBED, 80), new THREE.MeshBasicMaterial({ color: 0xeae6df }));
inner.position.z = -0.02; planeGroup.add(inner);
const horizonDisk = new THREE.Mesh(new THREE.CircleGeometry(HORIZON, 64), new THREE.MeshBasicMaterial({ color: PALETTE.ink }));
horizonDisk.position.z = -0.01; planeGroup.add(horizonDisk);
planeGroup.add(tube(ringPoints(R_EMBED, 0.0), 0.05, RIM_RED));             // the singular lip (red border)

// ============================================================================
// RIGHT: the funnel — a vertical surface of revolution (axis → world-up).
const funnelGroup = new THREE.Group();
funnelGroup.position.set(FUNNEL_X, 0, 0);
funnelGroup.rotation.x = -Math.PI / 2; // funnel axis (local z) → vertical
app.scene.add(funnelGroup);

// Surface mesh: revolve (ρ(r), z(r)); sample r clustered toward the steep lip.
const NU = 240, NV = 80;
const fpos: number[] = []; const fpar: number[] = [];
const rOf = (t: number): number => R_EMBED + (R_MAX - R_EMBED) * t * t; // dense near the lip
for (let i = 0; i <= NU; i++) {
  const r = rOf(i / NU); const rho = Rho(r), z = Zof(r);
  for (let j = 0; j <= NV; j++) { const phi = TWO_PI * j / NV; fpos.push(rho * Math.cos(phi), rho * Math.sin(phi), z); fpar.push(i / NU, phi); }
}
const fidx: number[] = []; const fstride = NV + 1;
for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
  const a = i * fstride + j, b = (i + 1) * fstride + j, c = i * fstride + j + 1, d = (i + 1) * fstride + j + 1;
  fidx.push(a, b, d, a, d, c);
}
const fgeo = new THREE.BufferGeometry();
fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
fgeo.setAttribute('param', new THREE.Float32BufferAttribute(fpar, 2));
fgeo.setIndex(fidx); fgeo.computeVertexNormals();
const gridCol = mixHex(FAMILIES.euclidean.curve, SURF, 0.55); // soft green, lighter than the dark-grey rays
const fmat = makeGridMaterial({
  base: SURF, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 10, color: gridCol, width: 0.9 }, // circles of constant r
    { along: 'v', spacing: TWO_PI / 24, color: gridCol, width: 0.9 }, // meridians
  ],
});
fmat.side = THREE.DoubleSide;
funnelGroup.add(new THREE.Mesh(fgeo, fmat));
// The RED singular lip at the bottom (r = 9M/4), where the surface can embed no further.
funnelGroup.add(tube(ringPoints(Rho(R_EMBED), Zof(R_EMBED)), 0.12, RIM_RED, 10));

// ---- build the rays --------------------------------------------------------
for (const b of BEAM) addRay(b, RAY, 0.07);
addRay(B_CRIT, RAY, 0.07);    // the near-critical rays wind dramatically before exiting
addRay(-B_CRIT, RAY, 0.07);
for (const r of rays) { planeGroup.add(r.plane); funnelGroup.add(r.funnel); }

// Fit each panel into its column.
fitGroup(planeGroup, PLANE_X, PANEL_HALF);
fitGroup(funnelGroup, FUNNEL_X, PANEL_HALF, -0.2);

// ---- animate: a wavefront sweeps the beam in (reveal by affine step) --------
const SWEEP_T = 6; // seconds to draw the beam in
const HOLD_T = 5;  // seconds to hold the finished picture before rebooting
const CYCLE = SWEEP_T + HOLD_T;
const maxPts = rays.reduce((m, r) => Math.max(m, r.nPts), 0);
function revealCount(segs: number, nPts: number, front: number): number {
  const shown = Math.max(0, Math.min(nPts, Math.floor(front)) - 1);
  return shown * segs * 6;
}
app.addAnimateCallback((t) => {
  const phase = t % CYCLE;
  const front = (phase < SWEEP_T ? phase / SWEEP_T : 1) * (maxPts + 4); // sweep in, then hold fully drawn
  for (const r of rays) {
    r.plane.geometry.setDrawRange(0, revealCount(r.segs, r.nPts, front));
    r.funnel.geometry.setDrawRange(0, revealCount(r.segs, r.nPts, front));
  }
});

app.start();
