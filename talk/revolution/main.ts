// An arbitrary surface of revolution across geometries — a dual view of ONE object.
//
// Same structure as the `pseudosphere` demo, but for an ARBITRARY intrinsic surface
// (a wiggly "vase") and WITHOUT the abstract-domain panel:
//
// LEFT   — the MERIDIAN SLICE drawn in its own 2D model: the totally-geodesic plane
//          that contains the axis, which is E²/H²/S² (slice metric dr²+V(r)²dh²):
//            · E³ → a flat HALF-PLANE,  · H³ → HALF a Poincaré DISK,  · S³ → a HEMISPHERE.
// RIGHT  — the SURFACE OF REVOLUTION: a geodesic axis + a half-plane carrying that same
//          profile, SPUN about the axis.
//
// The surface is one intrinsic RotationalSurface (a(u),b(u)); each geometry realizes it
// differently (the embedder solves r = W⁻¹(b), h' = √(a²−r'²)/V). Switch geometry with
// the picker; both views update together.
//
//   npm run talk revolution

import * as THREE from 'three';
import { fitGroup } from '../_shared/layout';
import { smoothstep as smooth, clamp01 } from '../../src/anim/easing';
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


// ---- THE CURVE: an arbitrary intrinsic surface of revolution ----------------
// Given by a EUCLIDEAN reference profile (r(u), h(u)) — a bulgy, gently-rippled vase —
// converted to its intrinsic metric a(u)²du² + b(u)²dθ²: a = √(r'²+h'²) (meridian
// arc-length), b = r (circumference radius). Swap this one function to change the shape.
function wigglyVase(): RotationalSurface {
  const r = (u: number): number => 0.55 + 0.22 * Math.sin(3 * Math.PI * u) + 0.1 * Math.sin(6 * Math.PI * u);
  const rp = (u: number): number => 0.66 * Math.PI * Math.cos(3 * Math.PI * u) + 0.6 * Math.PI * Math.cos(6 * Math.PI * u);
  const hp = 2.6; // h(u) = -1.3 + 2.6u  ⇒  h'(u) = 2.6
  return { a: (u) => Math.hypot(rp(u), hp), b: r, uMin: 0, uMax: 1 };
}

// --- layout (fixed camera; tune these to taste) -----------------------------
const CAM = { x: 0.4, y: 0.9, dist: 6.3 };
const SLICE_X = -1.55; // left: the meridian-slice panel
const REV_X = 2.3; // right: the revolution panel
const SLICE_SIZE = 1.85; // display half-size of the slice panel
const REV_SIZE = 1.95; // display half-size of the revolution panel

interface Cfg {
  id: string;
  label: string;
  colors: RevolutionColors;
  accent: number;
  make: () => { geom: any; model: any }; // 3D ambient
  orient: [number, number, number]; // 3D panel orientation
  boundary: boolean; // faint ∂H³ sphere (Poincaré ball)
  axisRange?: [number, number]; // explicit axis extent (S³: the whole great circle)
  grid: { parallels: number; meridians: number };
  // The 2D meridian slice (left panel):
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
    sliceKind: 'disk', sliceOrient: [0, 0, 0], sliceDMax: 3.4, sliceGrid: 0.5,
  },
  {
    id: 'euclidean', label: 'Euclidean',
    colors: FAMILIES.euclidean, accent: PALETTE.green,
    make: () => { const g = new Euclidean3(); return { geom: g, model: new EuclideanSpace(g) }; },
    orient: [-Math.PI / 2, 0, 0], boundary: false, grid: { parallels: 9, meridians: 24 },
    slice: () => { const g = new Euclidean2(); return { geom: g, model: new EuclideanPlane(g) }; },
    sliceKind: 'plane', sliceOrient: [0, 0, 0], sliceDMax: 1.6, sliceGrid: 0.3,
  },
  {
    id: 'spherical', label: 'Spherical',
    colors: FAMILIES.spherical, accent: PALETTE.red,
    make: () => { const g = new Spherical3(1); return { geom: g, model: new Stereographic3(g) }; },
    orient: [0, 0, 0], boundary: false, axisRange: [0, TWO_PI], grid: { parallels: 8, meridians: 24 },
    slice: () => { const g = new Spherical2(1); return { geom: g, model: new SphereModel(g) }; },
    sliceKind: 'sphere', sliceScale: 0.85, sliceOrient: [-0.3, -Math.PI / 2, 0], sliceDMax: Math.PI / 2, sliceGrid: Math.PI / 12,
  },
];

const { app, mesh } = createTalkApp({ cameraDistance: CAM.dist });
app.camera.position.set(CAM.x, CAM.y, CAM.dist);
app.controls.target.set(CAM.x, 0, 0);
app.controls.update();


/** A small lit red ball at a canonical point, parked in a panel (reveal-scalable). */
function makeBall(panel: Panel<any>, pointP: any, color: number, radius: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1 }),
  );
  panel.add(m);
  m.position.copy(panel.model.project(pointP));
  const base = radius * panel.model.scaleAt(pointP);
  m.userData.base = base;
  m.scale.setScalar(base);
  return m;
}


interface Scene {
  sliceProfGeo: GeoCurve<Vector3>;
  sliceProfTube: { rebuild(): void };
  sliceBall: THREE.Mesh | null;
  rig: ReturnType<typeof buildRevolution<any>>;
  revBall: THREE.Mesh | null;
  rimGeo: GeoCurve<any> | null;
  rimCircle: { rebuild(): void } | null;
  dispose(): void;
}
let scene: Scene | null = null;

function build(id: string): void {
  scene?.dispose();
  scene = null;

  const cfg = CONFIGS.find((c) => c.id === id)!;
  const { geom, model } = cfg.make();

  // Which part of the surface embeds, and its embedded profile (r(u), h(u)).
  const requested = wigglyVase();
  const dom = embeddableDomain(requested, geom, { samples: 2000 });
  // A real RIM appears only where a part fails to embed (e.g. the widest bulge on a
  // small sphere) — the drawn interval is then strictly inside the requested one.
  const rimReal = !!dom && (dom.uMin > requested.uMin + 1e-4 || dom.uMax < requested.uMax - 1e-4);
  if (!dom) { scene = { dispose() {} } as any; return; }

  const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, geom, { samples: 800 });
  const uOf = (s: number): number => surface.uMin + s * (surface.uMax - surface.uMin); // linear (bounded curve)
  const hLo = prof.h(surface.uMin);
  const hHi = prof.h(surface.uMax);
  // Where to put a rim marker, if any: the embeddable edge that was cut.
  const uRim = dom.uMin > requested.uMin + 1e-4 ? surface.uMin : surface.uMax;
  const Rrim = prof.r(uRim);
  const hRim = prof.h(uRim);
  const cyl3 = cylindrical<any>(geom);

  // === LEFT: the meridian slice, drawn in its own 2D model ===================
  const s2 = cfg.slice();
  const p0 = s2.geom.origin();
  const [, axisDir] = tangentFrame(s2.geom, p0);
  const setup = fermiSetup(s2.geom, p0, axisDir);
  const slicePanel = new Panel<Vector3>(s2.geom, s2.model, mesh).orient(...cfg.sliceOrient);

  const gridLine = mixHex(cfg.colors.curve, cfg.colors.surface, 0.5);
  const Rmax = Math.max(prof.r(surface.uMin), prof.r(surface.uMax), Rrim); // a representative width
  let backing: GeoSurface<Vector3>;
  let coord: ((p: Vector3) => [number, number]) | undefined;
  let axisLo: number;
  let axisHi: number;
  let planeSurf: GeoSurface<any>;
  if (cfg.sliceKind === 'disk') {
    const RD = 0.985;
    const diskPt = (rho: number, phi: number): Vector3 => s2.model.unproject(new Vector3(rho * Math.cos(phi), rho * Math.sin(phi), 0));
    backing = new GeoSurface<Vector3>(diskPt, 0, RD, Math.PI / 2, 3 * Math.PI / 2);
    coord = fermiCoordFn(s2.geom, p0, axisDir);
    planeSurf = new GeoSurface<any>((rho, phi) => { const [h, r] = coord!(diskPt(rho, phi)); return cyl3.point(r, 0, h); }, 0, RD, Math.PI / 2, 3 * Math.PI / 2);
    axisLo = -5; axisHi = 5;
  } else if (cfg.sliceKind === 'sphere') {
    backing = new GeoSurface<Vector3>((s, d) => fermiPoint(s2.geom, p0, setup, s, d), 0, TWO_PI, 0, Math.PI / 2);
    planeSurf = new GeoSurface<any>((s, d) => cyl3.point(d, 0, s), 0, TWO_PI, 0, Math.PI / 2);
    axisLo = 0; axisHi = TWO_PI;
  } else {
    const dMax = Math.max(cfg.sliceDMax, Rmax * 1.15);
    backing = new GeoSurface<Vector3>((s, d) => fermiPoint(s2.geom, p0, setup, s, d), hLo - 0.4, hHi + 0.4, 0, dMax);
    planeSurf = new GeoSurface<any>((s, d) => cyl3.point(d, 0, s), hLo - 0.4, hHi + 0.4, 0, dMax);
    axisLo = hLo - 0.4; axisHi = hHi + 0.4;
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
  slicePanel.curve(new GeoCurve<Vector3>((t) => fermiPoint(s2.geom, p0, setup, axisLo + (axisHi - axisLo) * t, 0), 0, 1),
    { color: cfg.colors.axis, width: 0.014 });

  // The generating profile, traced from one end to the other.
  const sliceProfGeo = new GeoCurve<Vector3>((t) => {
    const u = uOf(t);
    return fermiPoint(s2.geom, p0, setup, prof.h(u), prof.r(u));
  }, 0, 1, 0.03);
  sliceProfGeo.tMax = 1;
  const sliceProfTube = slicePanel.curve(sliceProfGeo, { color: cfg.colors.curve, width: 0.03 });
  const sliceBall = rimReal ? makeBall(slicePanel, fermiPoint(s2.geom, p0, setup, hRim, Rrim), RIM_RED, 0.06) : null;

  app.scene.add(slicePanel.group);
  fitGroup(slicePanel.group, SLICE_X, SLICE_SIZE * (cfg.sliceScale ?? 1));

  // === RIGHT: the surface of revolution ======================================
  const panel = new Panel(geom, model, mesh).orient(...cfg.orient);
  app.scene.add(panel.group);
  if (cfg.boundary) panel.add(ballBoundary());

  const profile = (s: number): { r: number; h: number } => { const u = uOf(s); return { r: prof.r(u), h: prof.h(u) }; };
  const rig = buildRevolution(panel, {
    colors: cfg.colors,
    R: Rmax * 1.1,
    hMin: hLo,
    hMax: hHi,
    profile,
    planeOpacity: 0.14,
    planeSurface: planeSurf,
    planeUSegments: 120,
    planeVSegments: 90,
    surfaceOpacity: 0.9,
    axisRange: cfg.axisRange ?? [axisLo, axisHi],
    grid: cfg.grid,
    uSegments: 200,
    surfaceSegments: 150,
    curveWidth: 0.02,
  });

  const revBall = rimReal ? makeBall(panel, cyl3.point(Rrim, 0, hRim), RIM_RED, 0.05) : null;

  let rimGeo: GeoCurve<any> | null = null;
  let rimCircle: { rebuild(): void } | null = null;
  if (rimReal) {
    rimGeo = new GeoCurve<any>((t: number) => cyl3.point(Rrim, TWO_PI * t, hRim), 0, 1e-3);
    rimCircle = panel.curve(rimGeo, { color: RIM_RED, width: 0.04 });
  }

  rig.setAngle(TWO_PI);
  fitGroup(panel.group, REV_X, REV_SIZE);
  rig.setAngle(1e-3);

  scene = {
    sliceProfGeo, sliceProfTube, sliceBall,
    rig, revBall, rimGeo, rimCircle,
    dispose(): void {
      rig.axis.dispose();
      rig.plane.dispose();
      rig.curve?.dispose();
      rig.surface?.dispose();
      (rimCircle as any)?.dispose?.();
      app.scene.remove(panel.group);
      app.scene.remove(slicePanel.group);
      slicePanel.group.traverse((o) => { (o as any).geometry?.dispose?.(); (o as any).material?.dispose?.(); });
    },
  };
}

const picker = createPicker(
  CONFIGS.map((c) => ({ id: c.id, label: c.label, color: c.accent })),
  build,
  'euclidean',
);
document.body.appendChild(picker.el);

// ---- staged loop -----------------------------------------------------------
const CYCLE = 13;
const T_TRACE0 = 0.08, T_TRACE1 = 0.40;
const T_REVEAL = 0.44;
const T_SWEEP0 = 0.50, T_SWEEP1 = 0.84;

app.addAnimateCallback((t) => {
  if (!scene) return;
  const tau = (t % CYCLE) / CYCLE;

  const traceP = smooth(clamp01((tau - T_TRACE0) / (T_TRACE1 - T_TRACE0)));
  scene.sliceProfGeo.tMax = Math.max(1e-3, traceP);
  scene.sliceProfTube.rebuild();
  if (scene.sliceBall) {
    const reveal = smooth(clamp01((traceP - 0.82) / 0.18));
    scene.sliceBall.scale.setScalar((scene.sliceBall.userData.base as number) * reveal);
  }

  const shown = tau >= T_REVEAL;
  if (scene.rig.curve) scene.rig.curve.visible = shown;
  if (scene.revBall) scene.revBall.visible = shown;

  const sweepP = smooth(clamp01((tau - T_SWEEP0) / (T_SWEEP1 - T_SWEEP0)));
  const theta = sweepP * TWO_PI;
  scene.rig.setAngle(Math.max(1e-3, theta));
  if (scene.rimGeo && scene.rimCircle) {
    scene.rimGeo.tMax = Math.max(1e-3, sweepP);
    scene.rimCircle.rebuild();
  }
});

build('euclidean');
app.start();
