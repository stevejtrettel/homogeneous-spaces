// The collar across geometries — the OTHER constant-curvature −1 surface of
// revolution. Where the pseudosphere is a one-rim funnel running to a cusp, the
// collar is built symmetrically around a CORE GEODESIC: it is the hyperbolic
// cylinder H²/⟨z ↦ λz⟩, whose waist (the axis of the translation) is itself a
// closed geodesic of length L = 2π·waist. Intrinsically a(u)=1, b(u)=waist·cosh(u),
// so K = −1 and the waist circle (u = 0, b′ = 0) is geodesic.
//
// LEFT   — the abstract intrinsic DOMAIN in a model of H²: the core geodesic, the
//          symmetric embeddable band around it, and the fundamental period that
//          glues into the closed waist geodesic. Geometry-independent shape; the
//          rims turn red where the surface is cut off.
// MIDDLE — the MERIDIAN SLICE in its own 2D model (E²/H²/S² in Fermi coordinates
//          about the axis): the generating profile dips to the waist and flares to
//          the two rims. A BLUE/accent ball marks the waist (the core geodesic);
//          RED balls mark the two rims (none in H³, which embeds the whole collar).
// RIGHT  — the SURFACE OF REVOLUTION: the profile spun about the axis. The core
//          geodesic sweeps into an accent WAIST CIRCLE; the rims into two RED rims.
//
// Switch geometry (E³ / H³ / S³) or pick "Gallery" with the picker.
//
//   npm run talk collar

import * as THREE from 'three';
import { fitGroup } from '../_shared/layout';
import { smoothstep as smooth, clamp01 } from '../../src/anim/easing';
import { Vector3 } from 'three';
import { createTalkApp, FAMILIES, PALETTE, mixHex, RIM_RED, TWO_PI, type RevolutionColors } from '../_shared/theme';
import { ballBoundary } from '../_shared/ballBoundary';
import { Panel } from '../../src/render/Panel';
import { buildRevolution } from '../_shared/revolution';
import { createPicker } from '../_shared/picker';
import { createCollarDomainView } from '../_shared/collarDomainView';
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
import { collar } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { cylindrical } from '../../src/geometry/capabilities';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';

const CORE = PALETTE.accent; // the core-geodesic (waist) highlight
const WAIST = 0.5; // b(u) = WAIST·cosh(u); core geodesic length L = 2π·WAIST = π
const U_REQ = 4.0; // request the collar this far up the flare both ways…
const U_FLARE = 3.3; // …and display the fully-embedded (H³) collar out to here (≈∂H³)

// --- layout (fixed camera) --------------------------------------------------
const CAM = { x: 1.5, y: 0.9, dist: 6.5 };
const SLICE_X = 0.0;
const REV_X = 4.0;
const SLICE_SIZE = 1.8;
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
    sliceKind: 'disk', sliceOrient: [0, 0, 0], sliceDMax: 3.4, sliceGrid: 0.5,
  },
  {
    id: 'euclidean', label: 'Euclidean',
    colors: FAMILIES.euclidean, accent: PALETTE.green,
    make: () => { const g = new Euclidean3(); return { geom: g, model: new EuclideanSpace(g) }; },
    orient: [-Math.PI / 2, 0, 0], boundary: false, grid: { parallels: 9, meridians: 24 },
    slice: () => { const g = new Euclidean2(); return { geom: g, model: new EuclideanPlane(g) }; },
    sliceKind: 'plane', sliceOrient: [0, 0, 0], sliceDMax: 2.2, sliceGrid: 0.3,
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

// The abstract domain (H²/⟨z↦λz⟩), as a card on the left.
const strip = createCollarDomainView('disk', { width: 360, height: 360 });
strip.el.style.cssText = [
  'position:fixed', 'left:1vw', 'top:50%', 'transform:translateY(-50%)',
  'width:min(27vw,360px)', 'z-index:9', 'pointer-events:none',
].join(';');
document.body.appendChild(strip.el);


/** A small lit ball at a canonical point, parked in a panel; carries its base scale. */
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


/** Which symmetric band of the collar embeds into `geom`, plus its profile. */
function profileData(cfg: Cfg) {
  const { geom, model } = cfg.make();
  const requested = collar(WAIST, U_REQ);
  const dom = embeddableDomain(requested, geom, { samples: 2000 });
  if (!dom) return null;
  const rimReal = dom.uMax < U_REQ - 0.05; // cut off by a real rim (E³, S³) vs full embed (H³)
  // E³/S³ stop at their rim; the fully-embedded H³ collar never stops — it flares
  // on toward ∂H³ both ways, so show it out to U_FLARE.
  const uMax = rimReal ? dom.uMax : Math.min(dom.uMax, U_FLARE);
  const uMin = rimReal ? dom.uMin : Math.max(dom.uMin, -U_FLARE);
  const surface = { ...requested, uMin, uMax };
  // Center the collar on its core geodesic: shift h so the waist (u = 0) sits at
  // h = 0 (else the surface starts at the bottom rim and hangs off to one side).
  const raw = rotationalProfile(surface, geom, { samples: 800 });
  const hWaist0 = raw.h(0);
  const prof = { r: raw.r, h: (u: number): number => raw.h(u) - hWaist0, uMin, uMax };
  const uOf = (s: number): number => uMin + s * (uMax - uMin); // s∈[0,1] linearly over the band
  const sWaist = -uMin / (uMax - uMin); // where u = 0 (the core geodesic)
  return {
    geom, model, prof, uOf, sWaist, rimReal, uMin, uMax,
    Rrim: prof.r(uMin),       // rim radius (== prof.r(uMax) by symmetry)
    rWaist: prof.r(0),        // waist (minimal) radius — the core geodesic circle
    hLo: prof.h(uMin),        // = −hHi (symmetric about the centered waist)
    hHi: prof.h(uMax),
    hWaist: 0,                // the waist is now at h = 0
  };
}

// ---- the live scene (rebuilt on each picker change) -------------------------
interface Scene {
  dispose(): void;
  tick?(t: number): void;
}
let scene: Scene | null = null;

function build(id: string): void {
  scene?.dispose();
  scene = null;

  const cfg = CONFIGS.find((c) => c.id === id)!;
  const d = profileData(cfg);
  if (!d) { scene = { dispose() {} }; return; }
  const { geom, model, prof, uOf, sWaist, rimReal, Rrim, rWaist, hLo, hHi, hWaist } = d;

  strip.setGeometry({ uRim: d.uMax, period: TWO_PI * WAIST, color: cfg.accent, rimReal, coreColor: CORE });

  const cyl3 = cylindrical<any>(geom);

  // === MIDDLE: the meridian slice, drawn in its own 2D model =================
  const s2 = cfg.slice();
  const p0 = s2.geom.origin();
  const [, axisDir] = tangentFrame(s2.geom, p0);
  const setup = fermiSetup(s2.geom, p0, axisDir);
  const slicePanel = new Panel<Vector3>(s2.geom, s2.model, mesh).orient(...cfg.sliceOrient);

  const gridLine = mixHex(cfg.colors.curve, cfg.colors.surface, 0.5);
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
    backing = new GeoSurface<Vector3>((s, dd) => fermiPoint(s2.geom, p0, setup, s, dd), 0, TWO_PI, 0, Math.PI / 2);
    planeSurf = new GeoSurface<any>((s, dd) => cyl3.point(dd, 0, s), 0, TWO_PI, 0, Math.PI / 2);
    axisLo = 0; axisHi = TWO_PI;
  } else {
    const dMax = Math.max(cfg.sliceDMax, Rrim * 1.05);
    backing = new GeoSurface<Vector3>((s, dd) => fermiPoint(s2.geom, p0, setup, s, dd), hLo - 0.4, hHi + 0.4, 0, dMax);
    planeSurf = new GeoSurface<any>((s, dd) => cyl3.point(dd, 0, s), hLo - 0.4, hHi + 0.4, 0, dMax);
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
  // The axis (r = 0): the central geodesic.
  slicePanel.curve(new GeoCurve<Vector3>((t) => fermiPoint(s2.geom, p0, setup, axisLo + (axisHi - axisLo) * t, 0), 0, 1),
    { color: cfg.colors.axis, width: 0.014 });

  // The generating profile, drawn over s∈[0,1] (u: uMin→uMax). Traced symmetrically
  // outward from the waist (s = sWaist) by moving tMin/tMax.
  const sliceProfGeo = new GeoCurve<Vector3>((s) => {
    const u = uOf(s);
    return fermiPoint(s2.geom, p0, setup, prof.h(u), prof.r(u));
  }, 0, 1, 0.03);
  const sliceProfTube = slicePanel.curve(sliceProfGeo, { color: cfg.colors.curve, width: 0.03 });
  // The waist (core geodesic) marker — accent — and the two rims — red (none in H³).
  const sliceWaist = makeBall(slicePanel, fermiPoint(s2.geom, p0, setup, hWaist, rWaist), CORE, 0.055);
  const sliceRims = rimReal
    ? [fermiPoint(s2.geom, p0, setup, hLo, Rrim), fermiPoint(s2.geom, p0, setup, hHi, Rrim)].map((pp) => makeBall(slicePanel, pp, RIM_RED, 0.055))
    : [];

  app.scene.add(slicePanel.group);
  fitGroup(slicePanel.group, SLICE_X, SLICE_SIZE * (cfg.sliceScale ?? 1));

  // === RIGHT: the surface of revolution ======================================
  const panel = new Panel(geom, model, mesh).orient(...cfg.orient);
  app.scene.add(panel.group);
  if (cfg.boundary) panel.add(ballBoundary());

  const profile = (s: number): { r: number; h: number } => { const u = uOf(s); return { r: prof.r(u), h: prof.h(u) }; };
  const rig = buildRevolution(panel, {
    colors: cfg.colors,
    R: Rrim * 1.06,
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
    uSegments: 220,
    surfaceSegments: 150,
    curveWidth: 0.02,
  });

  // The core-geodesic WAIST circle (accent) and the two RED rim circles (none in H³),
  // all grown with the sweep.
  const cyl = cylindrical<any>(geom);
  const coreGeo = new GeoCurve<any>((t: number) => cyl.point(rWaist, TWO_PI * t, hWaist), 0, 1e-3);
  const coreCircle = panel.curve(coreGeo, { color: CORE, width: 0.03 });
  const rimGeos: GeoCurve<any>[] = [];
  const rimCircles: Array<{ rebuild(): void }> = [];
  if (rimReal) for (const h of [hLo, hHi]) {
    const g = new GeoCurve<any>((t: number) => cyl.point(Rrim, TWO_PI * t, h), 0, 1e-3);
    rimGeos.push(g);
    rimCircles.push(panel.curve(g, { color: RIM_RED, width: 0.04 }));
  }

  rig.setAngle(TWO_PI);
  fitGroup(panel.group, REV_X, REV_SIZE);
  rig.setAngle(1e-3);

  const tick = (t: number): void => {
    const tau = (t % CYCLE) / CYCLE;

    // Trace the profile outward from the waist; reveal the waist marker, then the rims.
    const traceP = smooth(clamp01((tau - T_TRACE0) / (T_TRACE1 - T_TRACE0)));
    sliceProfGeo.tMin = sWaist * (1 - traceP);
    sliceProfGeo.tMax = sWaist + (1 - sWaist) * traceP;
    sliceProfTube.rebuild();
    sliceWaist.scale.setScalar((sliceWaist.userData.base as number) * smooth(clamp01(traceP / 0.2)));
    for (const b of sliceRims) b.scale.setScalar((b.userData.base as number) * smooth(clamp01((traceP - 0.82) / 0.18)));

    // Reveal the same curve in the 3D plane after the trace.
    const shown = tau >= T_REVEAL;
    if (rig.curve) rig.curve.visible = shown;
    coreCircle.visible = shown; // the core geodesic appears with the curve…

    // Revolve: sweep the surface; grow the core + rim circles; fill the domain band.
    const sweepP = smooth(clamp01((tau - T_SWEEP0) / (T_SWEEP1 - T_SWEEP0)));
    const theta = sweepP * TWO_PI;
    rig.setAngle(Math.max(1e-3, theta));
    strip.setSweep(theta);
    coreGeo.tMax = Math.max(1e-3, sweepP);
    coreCircle.rebuild();
    for (let i = 0; i < rimGeos.length; i++) { rimGeos[i].tMax = Math.max(1e-3, sweepP); rimCircles[i].rebuild(); }
  };

  scene = {
    tick,
    dispose(): void {
      rig.axis.dispose();
      rig.plane.dispose();
      rig.curve?.dispose();
      rig.surface?.dispose();
      (coreCircle as any).dispose?.();
      rimCircles.forEach((c) => (c as any).dispose?.());
      app.scene.remove(panel.group);
      app.scene.remove(slicePanel.group);
      slicePanel.group.traverse((o) => { (o as any).geometry?.dispose?.(); (o as any).material?.dispose?.(); });
    },
  };
}

// ---- the gallery: the three FINAL collars, side by side ====================
function buildGallery(): void {
  scene?.dispose();
  scene = null;

  const disposers: Array<() => void> = [];
  CONFIGS.forEach((cfg, i) => {
    const d = profileData(cfg);
    if (!d) return;
    const { geom, model, prof, uOf, rimReal, Rrim, rWaist, hLo, hHi, hWaist } = d;

    const panel = new Panel(geom, model, mesh).orient(...cfg.orient);
    app.scene.add(panel.group);
    if (cfg.boundary) panel.add(ballBoundary());

    const profile = (s: number): { r: number; h: number } => { const u = uOf(s); return { r: prof.r(u), h: prof.h(u) }; };
    const rig = buildRevolution(panel, {
      colors: cfg.colors,
      R: Rrim * 1.06,
      hMin: hLo,
      hMax: hHi,
      profile,
      axisRange: cfg.axisRange ?? [hLo - 0.4, hHi + 0.4],
      grid: cfg.grid,
      uSegments: 220,
      surfaceSegments: 150,
      curveWidth: 0.02,
    });
    rig.setAngle(TWO_PI);
    rig.plane.visible = false;
    if (rig.curve) rig.curve.visible = false;

    // The core-geodesic waist circle (accent) + the two rims (red, E³/S³ only).
    const cyl = cylindrical<any>(geom);
    const extras: Array<{ dispose(): void }> = [];
    extras.push(panel.curve(new GeoCurve<any>((t: number) => cyl.point(rWaist, TWO_PI * t, hWaist), 0, 1), { color: CORE, width: 0.03 }));
    if (rimReal) for (const h of [hLo, hHi]) {
      extras.push(panel.curve(new GeoCurve<any>((t: number) => cyl.point(Rrim, TWO_PI * t, h), 0, 1), { color: RIM_RED, width: 0.04 }));
    }

    fitGroup(panel.group, GALLERY_X[i], REV_SIZE);
    disposers.push((): void => {
      rig.axis.dispose();
      rig.plane.dispose();
      rig.curve?.dispose();
      rig.surface?.dispose();
      extras.forEach((e) => (e as any).dispose?.());
      app.scene.remove(panel.group);
    });
  });

  scene = { dispose(): void { disposers.forEach((dispose) => dispose()); } };
}

/** Dispatch a picker choice: a single geometry (close, animated) or the gallery. */
function rebuild(id: string): void {
  const gallery = id === 'gallery';
  strip.el.style.display = gallery ? 'none' : '';
  strip.toggleEl.style.display = gallery ? 'none' : '';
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
document.body.appendChild(strip.toggleEl);

// ---- staged loop -----------------------------------------------------------
// τ ∈ [0,1): hold · trace the profile out from the waist · reveal in 3D · revolve · hold.
const CYCLE = 13;
const T_TRACE0 = 0.08, T_TRACE1 = 0.40;
const T_REVEAL = 0.44;
const T_SWEEP0 = 0.50, T_SWEEP1 = 0.84;

app.addAnimateCallback((t) => { scene?.tick?.(t); });

rebuild('euclidean');
app.start();
