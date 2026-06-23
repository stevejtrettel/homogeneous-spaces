// The Schwarzschild OPTICAL FUNNEL across the three constant-curvature spaces —
// the black-hole sibling of the pseudosphere/collar demos.
//
// The optical (Fermat) metric of a Schwarzschild hole, dℓ² = f⁻²dr² + (r²/f)dφ²
// with f = 1−2M/r, is a rotationally-symmetric surface. Embedded as a surface of
// revolution it is the FUNNEL, necking at the photon sphere r = 3M and ending at a
// singular lip where the meridian goes vertical (a² = r_amb'²) and it can embed no
// further. The SAME intrinsic surface is drawn in each ambient geometry — and the
// lip lands in a DIFFERENT place in each, because r_amb = W⁻¹(b) depends on the
// ambient curvature:
//
//   • Euclidean — the whole funnel embeds; the classic lip at r = 9M/4 = 2.25M,
//   • Hyperbolic — the whole funnel embeds, and the throat reaches a touch CLOSER
//     to the horizon (lip ≈ 2.19M),
//   • Spherical — its circles are too big for a sphere, so only a BAND around the
//     neck fits: a higher lip (≈ 2.32M) AND a second red rim cutting it off above.
//
// (A small mass M is used so the neck fits inside the unit sphere — equivalently,
// a large 3-sphere; only ρ_neck·√k matters.)
//
// Switch geometry (E³ / H³ / S³) or pick "Gallery" with the picker.
//
//   npm run talk optical-spaces

import * as THREE from 'three';
import { fitGroup } from '../_shared/layout';
import { Vector3 } from 'three';
import { createTalkApp, FAMILIES, PALETTE, mixHex, RIM_RED, TWO_PI, type RevolutionColors } from '../_shared/theme';
import { ballBoundary } from '../_shared/ballBoundary';
import { Panel } from '../../src/render/Panel';
import { buildRevolution } from '../_shared/revolution';
import { createPicker } from '../_shared/picker';
import { fermiSetup, fermiPoint, fermiCoordFn } from '../../src/constructions';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { Spherical3 } from '../../src/geometry/Spherical3';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { Euclidean2 } from '../../src/geometry/Euclidean2';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { Stereographic3 } from '../../src/models/spherical/Stereographic3';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { SphereModel } from '../../src/models/spherical/SphereModel';
import { tangentFrame } from '../../src/geometry/frames';
import { embeddableDomain, rotationalProfile, type RotationalSurface } from '../../src/geometry/revolution';
import { cylindrical } from '../../src/geometry/capabilities';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';

const M = 0.1; // mass — small so the funnel neck fits inside the unit sphere (≡ a big 3-sphere)
const R_FLOOR = 2.05 * M; // scan from just above the horizon (2M); each geometry finds its OWN
                          // singular lip (E³ at 9M/4=2.25M, H³ lower ≈2.19M, S³ higher ≈2.32M).
const R_MAX = 12 * M; // outer rim of the requested funnel

/** The Schwarzschild optical metric as an intrinsic RotationalSurface. */
function opticalSurface(): RotationalSurface {
  return {
    a: (r) => 1 / (1 - 2 * M / r),
    b: (r) => r / Math.sqrt(1 - 2 * M / r),
    uMin: R_FLOOR,
    uMax: R_MAX,
  };
}

// --- layout (fixed camera) --------------------------------------------------
const CAM = { x: 1.5, y: 0.9, dist: 6.5 };
const SLICE_X = 0.0;
const REV_X = 4.0;
const SLICE_SIZE = 1.7;
const REV_SIZE = 1.9;

interface Cfg {
  id: string;
  label: string;
  colors: RevolutionColors;
  accent: number;
  make: () => { geom: any; model: any };
  orient: [number, number, number];
  boundary: boolean;
  axisRange?: [number, number];
  grid: { parallels: number; meridians: number };
  slice: () => { geom: any; model: any };
  sliceKind: 'plane' | 'disk' | 'sphere';
  sliceScale?: number;
  sliceOrient: [number, number, number];
  sliceDMax: number;
  sliceGrid: number;
}

const CONFIGS: Cfg[] = [
  {
    id: 'hyperbolic', label: 'Hyperbolic',
    colors: FAMILIES.hyperbolic, accent: PALETTE.blue,
    make: () => { const g = new Hyperbolic3(-1); return { geom: g, model: new PoincareBall(g) }; },
    orient: [0, 0, Math.PI / 2], boundary: true, grid: { parallels: 10, meridians: 24 },
    slice: () => { const g = new Hyperbolic2(-1); return { geom: g, model: new PoincareDisk(g) }; },
    sliceKind: 'disk', sliceOrient: [0, 0, 0], sliceDMax: 1.6, sliceGrid: 0.3,
  },
  {
    id: 'euclidean', label: 'Euclidean',
    colors: FAMILIES.euclidean, accent: PALETTE.green,
    make: () => { const g = new Euclidean3(); return { geom: g, model: new EuclideanSpace(g) }; },
    orient: [-Math.PI / 2, 0, 0], boundary: false, grid: { parallels: 9, meridians: 24 },
    slice: () => { const g = new Euclidean2(); return { geom: g, model: new EuclideanPlane(g) }; },
    sliceKind: 'plane', sliceOrient: [0, 0, 0], sliceDMax: 1.6, sliceGrid: 0.2,
  },
  {
    id: 'spherical', label: 'Spherical',
    colors: FAMILIES.spherical, accent: PALETTE.red,
    make: () => { const g = new Spherical3(1); return { geom: g, model: new Stereographic3(g) }; },
    orient: [0, 0, 0], boundary: false, axisRange: [0, TWO_PI], grid: { parallels: 8, meridians: 24 },
    slice: () => { const g = new Spherical2(1); return { geom: g, model: new SphereModel(g) }; },
    sliceKind: 'sphere', sliceScale: 0.67, sliceOrient: [-0.3, -Math.PI / 2, 0], sliceDMax: Math.PI / 2, sliceGrid: Math.PI / 12,
  },
];

const { app, mesh } = createTalkApp({ cameraDistance: CAM.dist });
app.camera.position.set(CAM.x, CAM.y, CAM.dist);
app.controls.target.set(CAM.x, 0, 0);
app.controls.update();

const SINGLE_CAM = { pos: new Vector3(CAM.x, CAM.y, CAM.dist), target: new Vector3(CAM.x, 0, 0) };
const GALLERY_CAM = { pos: new Vector3(1.5, 0.8, 12.5), target: new Vector3(1.5, 0, 0) };
const GALLERY_X = [-2.7, 1.5, 5.7];
function setCamera(pos: THREE.Vector3, target: THREE.Vector3): void {
  app.camera.position.copy(pos);
  app.controls.target.copy(target);
  app.controls.update();
}

/** A small lit ball at a canonical point, parked in a panel. */
function makeBall(panel: Panel<any>, pointP: any, color: number, radius: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1 }));
  panel.add(m);
  m.position.copy(panel.model.project(pointP));
  m.scale.setScalar(radius * panel.model.scaleAt(pointP));
  return m;
}


/** Which part of the optical funnel embeds into `geom`, and its embedded profile. */
function profileData(cfg: Cfg) {
  const { geom, model } = cfg.make();
  const dom = embeddableDomain(opticalSurface(), geom, { samples: 2500 });
  if (!dom) return null;
  const uMin = dom.uMin; // ≈ the singular lip (always a real lower edge)
  const uMax = dom.uMax; // R_MAX for E³/H³ (open top), or the S³ cutoff
  const upperRim = uMax < R_MAX - 1e-3 * R_MAX; // a second real rim (S³) vs an open top (E³/H³)
  const surface = { ...opticalSurface(), uMin, uMax };
  const prof = rotationalProfile(surface, geom, { samples: 1500 });
  const uOf = (s: number): number => uMin + s * (uMax - uMin);
  let maxR = 0;
  for (let i = 0; i <= 24; i++) maxR = Math.max(maxR, prof.r(uOf(i / 24)));
  return {
    geom, model, prof, uOf, uMin, uMax, upperRim, maxR,
    rLip: prof.r(uMin), hLip: prof.h(uMin), // hLip = 0 (the lip sits at the bottom)
    rTop: prof.r(uMax), hTop: prof.h(uMax),
  };
}

type PData = NonNullable<ReturnType<typeof profileData>>;

// ---- one funnel (the surface of revolution) in its ambient geometry --------
function buildFunnel(cfg: Cfg, d: PData, cx: number): { dispose(): void } {
  const { geom, model, prof, uOf, upperRim, maxR, rLip, rTop, hTop } = d;
  const panel = new Panel(geom, model, mesh).orient(...cfg.orient);
  app.scene.add(panel.group);
  if (cfg.boundary) panel.add(ballBoundary());

  const profile = (s: number): { r: number; h: number } => { const u = uOf(s); return { r: prof.r(u), h: prof.h(u) }; };
  const rig = buildRevolution(panel, {
    colors: cfg.colors,
    R: maxR * 1.06,
    hMin: 0,
    hMax: hTop,
    profile,
    axisRange: cfg.axisRange ?? [-0.15, hTop + 0.15],
    grid: cfg.grid,
    uSegments: 240,
    surfaceSegments: 160,
    curveWidth: 0.02,
  });
  rig.setAngle(TWO_PI);
  rig.plane.visible = false;
  if (rig.curve) rig.curve.visible = false;

  // The RED singular lip at the bottom (always), and the RED upper rim where the
  // funnel is cut off (S³ only).
  const cyl = cylindrical<any>(geom);
  const extras: Array<{ dispose(): void }> = [];
  extras.push(panel.curve(new GeoCurve<any>((t: number) => cyl.point(rLip, TWO_PI * t, 0), 0, 1), { color: RIM_RED, width: 0.045 }));
  if (upperRim) extras.push(panel.curve(new GeoCurve<any>((t: number) => cyl.point(rTop, TWO_PI * t, hTop), 0, 1), { color: RIM_RED, width: 0.045 }));

  fitGroup(panel.group, cx, REV_SIZE);
  return {
    dispose(): void {
      rig.axis.dispose(); rig.plane.dispose(); rig.curve?.dispose(); rig.surface?.dispose();
      extras.forEach((e) => (e as any).dispose?.());
      app.scene.remove(panel.group);
    },
  };
}

// ---- the meridian slice in the ambient's 2D totally-geodesic plane ----------
function buildSlice(cfg: Cfg, d: PData): { dispose(): void } {
  const { prof, uOf, upperRim, maxR, rLip, rTop, hTop } = d;
  const s2 = cfg.slice();
  const p0 = s2.geom.origin();
  const [, axisDir] = tangentFrame(s2.geom, p0);
  const setup = fermiSetup(s2.geom, p0, axisDir);
  const slicePanel = new Panel<Vector3>(s2.geom, s2.model, mesh).orient(...cfg.sliceOrient);

  const gridLine = mixHex(cfg.colors.curve, cfg.colors.surface, 0.5);
  let backing: GeoSurface<Vector3>;
  let coord: ((p: Vector3) => [number, number]) | undefined;
  let axisLo: number, axisHi: number;
  if (cfg.sliceKind === 'disk') {
    const RD = 0.985;
    const diskPt = (rho: number, phi: number): Vector3 => s2.model.unproject(new Vector3(rho * Math.cos(phi), rho * Math.sin(phi), 0));
    backing = new GeoSurface<Vector3>(diskPt, 0, RD, Math.PI / 2, 3 * Math.PI / 2);
    coord = fermiCoordFn(s2.geom, p0, axisDir);
    axisLo = -5; axisHi = 5;
  } else if (cfg.sliceKind === 'sphere') {
    backing = new GeoSurface<Vector3>((s, dd) => fermiPoint(s2.geom, p0, setup, s, dd), 0, TWO_PI, 0, Math.PI / 2);
    axisLo = 0; axisHi = TWO_PI;
  } else {
    const dMax = Math.max(cfg.sliceDMax, maxR * 1.05);
    backing = new GeoSurface<Vector3>((s, dd) => fermiPoint(s2.geom, p0, setup, s, dd), -0.4, hTop + 0.4, 0, dMax);
    axisLo = -0.4; axisHi = hTop + 0.4;
  }
  slicePanel.surface(backing, {
    color: cfg.colors.surface, opacity: 1, uSegments: 120, vSegments: 120, coord,
    material: makeGridMaterial({
      base: cfg.colors.surface, opacity: 1,
      axes: [
        { along: 'u', spacing: cfg.sliceGrid, color: gridLine, width: 1.0 },
        { along: 'v', spacing: cfg.sliceGrid, color: gridLine, width: 1.0 },
      ],
    }),
  });
  // The axis (r = 0).
  slicePanel.curve(new GeoCurve<Vector3>((t) => fermiPoint(s2.geom, p0, setup, axisLo + (axisHi - axisLo) * t, 0), 0, 1),
    { color: cfg.colors.axis, width: 0.014 });
  // The generating profile (lip → top), riding in Fermi coordinates.
  slicePanel.curve(new GeoCurve<Vector3>((s) => { const u = uOf(s); return fermiPoint(s2.geom, p0, setup, prof.h(u), prof.r(u)); }, 0, 1, 0.03),
    { color: cfg.colors.curve, width: 0.03 });
  // The red lip (bottom) and, where cut off, the red upper rim.
  makeBall(slicePanel, fermiPoint(s2.geom, p0, setup, 0, rLip), RIM_RED, 0.05);
  if (upperRim) makeBall(slicePanel, fermiPoint(s2.geom, p0, setup, hTop, rTop), RIM_RED, 0.05);

  app.scene.add(slicePanel.group);
  fitGroup(slicePanel.group, SLICE_X, SLICE_SIZE * (cfg.sliceScale ?? 1));
  return {
    dispose(): void {
      app.scene.remove(slicePanel.group);
      slicePanel.group.traverse((o) => { (o as any).geometry?.dispose?.(); (o as any).material?.dispose?.(); });
    },
  };
}

// ---- the live scene --------------------------------------------------------
let scene: { dispose(): void } | null = null;

function build(id: string): void {
  scene?.dispose(); scene = null;
  const cfg = CONFIGS.find((c) => c.id === id)!;
  const d = profileData(cfg);
  if (!d) { scene = { dispose() {} }; return; }
  const slice = buildSlice(cfg, d);
  const funnel = buildFunnel(cfg, d, REV_X);
  scene = { dispose(): void { slice.dispose(); funnel.dispose(); } };
}

function buildGallery(): void {
  scene?.dispose(); scene = null;
  const disposers: Array<() => void> = [];
  CONFIGS.forEach((cfg, i) => {
    const d = profileData(cfg);
    if (!d) return;
    disposers.push(buildFunnel(cfg, d, GALLERY_X[i]).dispose);
  });
  scene = { dispose(): void { disposers.forEach((dispose) => dispose()); } };
}

function rebuild(id: string): void {
  const gallery = id === 'gallery';
  setCamera(gallery ? GALLERY_CAM.pos : SINGLE_CAM.pos, gallery ? GALLERY_CAM.target : SINGLE_CAM.target);
  if (gallery) buildGallery();
  else build(id);
}

const picker = createPicker(
  [
    ...CONFIGS.map((c) => ({ id: c.id, label: c.label, color: c.accent })),
    { id: 'gallery', label: 'Gallery', color: PALETTE.ink },
  ],
  rebuild,
  'euclidean',
);
document.body.appendChild(picker.el);

rebuild('euclidean');
app.start();
