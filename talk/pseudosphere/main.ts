// The pseudosphere across geometries — a triple view of ONE object.
//
// LEFT (tall) — the abstract intrinsic DOMAIN (metric (du²+dθ²)/u², a patch of H²)
//          in the upper half-plane / Poincaré disk: geometry-INDEPENDENT, showing
//          the embeddable band and the rim. Runs up the left edge; fills in step
//          with the sweep.
// MIDDLE  — the MERIDIAN SLICE drawn in its own 2D model: the totally-geodesic
//          plane that contains the axis, which is E²/H²/S² (the slice metric is
//          dr²+V(r)²dh² = flat / cosh / cos). So the generating curve is traced in:
//            · E³ → a flat HALF-PLANE (with a light grid),
//            · H³ → HALF a Poincaré DISK, axis a central diameter,
//            · S³ → a HEMISPHERE, axis the bounding great circle.
//          A RED BALL marks the rim where the curve stops — except H³, whose whole
//          pseudosphere embeds (no rim, no ball).
// RIGHT   — the SURFACE OF REVOLUTION: a geodesic axis + a half-plane carrying that
//          same profile, SPUN about the axis. The red dot sweeps into the RED RIM.
//
// Switch geometry (E³ / H³ / S³) with the picker; all three views update together.
//
//   npm run talk pseudosphere

import * as THREE from 'three';
import { fitGroup } from '../_shared/layout';
import { smoothstep as smooth, clamp01 } from '../../src/anim/easing';
import { Vector3 } from 'three';
import { createTalkApp, FAMILIES, PALETTE, mixHex, RIM_RED, TWO_PI, type RevolutionColors } from '../_shared/theme';
import { ballBoundary } from '../_shared/ballBoundary';
import { Panel } from '../../src/render/Panel';
import { buildRevolution } from '../_shared/revolution';
import { createPicker } from '../_shared/picker';
import { createDomainView } from '../_shared/domainView';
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
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { cylindrical } from '../../src/geometry/capabilities';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';

const U_FLOOR = 0.02; // request the surface from far below any real rim…
const U_REQ = 50; // …FAR up the cusp toward u → ∞ (shows much more of the funnel)
const U_WINDOW: [number, number] = [U_FLOOR, U_REQ];

// --- layout (fixed camera; tune these to taste) -----------------------------
// Three columns: domain (left, SVG) · slice (middle) · revolution (right). The
// camera is close enough that each 3D panel nearly fills its third of the screen.
const CAM = { x: 1.5, y: 0.9, dist: 6.5 }; // look slightly left-of-centre, clearing the domain strip
const SLICE_X = 0.0; // x of the meridian-slice panel (middle third)
const REV_X = 4.0; // x of the revolution panel (right third)
const SLICE_SIZE = 1.8; // display half-size of the slice panel
const REV_SIZE = 1.9; // display half-size of the revolution panel

interface Cfg {
  id: string;
  label: string;
  long: string;
  colors: RevolutionColors;
  accent: number;
  make: () => { geom: any; model: any }; // 3D ambient
  orient: [number, number, number]; // 3D panel orientation
  boundary: boolean; // faint ∂H³ sphere (Poincaré ball)
  axisRange?: [number, number]; // explicit axis extent (S³: the whole great circle)
  grid: { parallels: number; meridians: number };
  // The 2D meridian slice (left/middle panel):
  slice: () => { geom: any; model: any };
  sliceKind: 'plane' | 'disk' | 'sphere'; // how the slice region is drawn
  sliceScale?: number; // shrink/grow this slice relative to SLICE_SIZE (default 1)
  sliceOrient: [number, number, number];
  sliceDMax: number; // (plane) how far out (perp) the half-plane reaches
  sliceGrid: number; // Fermi grid spacing (in r and h)
}

const CONFIGS: Cfg[] = [
  {
    id: 'hyperbolic', label: 'Hyperbolic', long: 'Hyperbolic  H³',
    colors: FAMILIES.hyperbolic, accent: PALETTE.blue,
    make: () => { const g = new Hyperbolic3(-1); return { geom: g, model: new PoincareBall(g) }; },
    orient: [0, 0, Math.PI / 2], boundary: true, grid: { parallels: 10, meridians: 24 },
    slice: () => { const g = new Hyperbolic2(-1); return { geom: g, model: new PoincareDisk(g) }; },
    sliceKind: 'disk', sliceOrient: [0, 0, 0], sliceDMax: 3.4, sliceGrid: 0.5,
  },
  {
    id: 'euclidean', label: 'Euclidean', long: 'Euclidean  E³',
    colors: FAMILIES.euclidean, accent: PALETTE.green,
    make: () => { const g = new Euclidean3(); return { geom: g, model: new EuclideanSpace(g) }; },
    orient: [-Math.PI / 2, 0, 0], boundary: false, grid: { parallels: 9, meridians: 24 },
    slice: () => { const g = new Euclidean2(); return { geom: g, model: new EuclideanPlane(g) }; },
    sliceKind: 'plane', sliceOrient: [0, 0, 0], sliceDMax: 3.0, sliceGrid: 0.3,
  },
  {
    id: 'spherical', label: 'Spherical', long: 'Spherical  S³',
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

// The two camera framings: the close triple-view (one geometry) and the pulled-
// back gallery (all three final surfaces in a row).
const SINGLE_CAM = { pos: new Vector3(CAM.x, CAM.y, CAM.dist), target: new Vector3(CAM.x, 0, 0) };
const GALLERY_CAM = { pos: new Vector3(1.5, 0.8, 12.5), target: new Vector3(1.5, 0, 0) };
const GALLERY_X = [-2.7, 1.5, 5.7]; // three columns, centred on the camera target
function setCamera(pos: THREE.Vector3, target: THREE.Vector3): void {
  app.camera.position.copy(pos);
  app.controls.target.copy(target);
  app.controls.update();
}

// The abstract domain, as a tall strip running up the LEFT edge.
const strip = createDomainView('uhp', { width: 260, height: 900 });
strip.el.style.cssText = [
  'position:fixed', 'left:0.6vw', 'top:0', 'height:100vh', 'z-index:9',
  'pointer-events:none', 'display:flex', 'align-items:center',
].join(';');
const svgEl = strip.el.querySelector('svg');
if (svgEl) { svgEl.style.height = '95vh'; svgEl.style.width = 'auto'; svgEl.removeAttribute('width'); }
document.body.appendChild(strip.el);


/** A small lit red ball at a canonical point, parked in a panel. Carries its base
 *  (display) scale in userData so a reveal animation can scale it 0→1. */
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

/** Scale a group to fit a 2·targetHalf box (by its larger screen dimension) and
 *  recentre it at world x = `cx` (y, z centred). */

// ---- the live scene (rebuilt on each picker change) -------------------------
// Either the animated triple-view of one geometry (`tick` drives it) or the
// static gallery of all three final surfaces (no `tick`).
interface Scene {
  dispose(): void;
  tick?(t: number): void;
}
let scene: Scene | null = null;

function build(id: string): void {
  scene?.dispose();
  scene = null;

  const cfg = CONFIGS.find((c) => c.id === id)!;
  const { geom, model } = cfg.make();

  // Which part of the pseudosphere embeds, and its embedded profile (r(u), h(u)).
  const requested = pseudosphere(U_FLOOR, U_REQ);
  const dom = embeddableDomain(requested, geom, { samples: 2000 });
  const rimReal = !!dom && dom.uMin > U_FLOOR * 1.5; // a real rim (E³, S³) vs whole-embed (H³)
  strip.setGeometry({ domain: dom, uWindow: U_WINDOW, color: cfg.accent, rimReal });
  if (!dom) { scene = { dispose() {} } as any; return; }

  const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, geom, { samples: 800 });
  const lnLo = Math.log(surface.uMin);
  const lnHi = Math.log(surface.uMax);
  const uOf = (s: number): number => Math.exp(lnLo + s * (lnHi - lnLo)); // s=0 → rim/cusp, s=1 → tail
  const Rmax = prof.r(surface.uMin); // widest parallel — the rim
  const hLo = prof.h(surface.uMin);
  const hHi = prof.h(surface.uMax);
  const cyl3 = cylindrical<any>(geom); // 3D cylindrical coords (also feeds the rotating plane)

  // === MIDDLE: the meridian slice, drawn in its own 2D model =================
  // The slice metric dr² + V(r)² dh² IS E²/H²/S² in Fermi coordinates about the
  // axis geodesic (r = perpendicular distance, h = arc length along the axis).
  const s2 = cfg.slice();
  const p0 = s2.geom.origin();
  const [, axisDir] = tangentFrame(s2.geom, p0); // e2: the axis (vertical) direction
  const setup = fermiSetup(s2.geom, p0, axisDir);
  const slicePanel = new Panel<Vector3>(s2.geom, s2.model, mesh).orient(...cfg.sliceOrient);

  // The slice itself — drawn as the FULL natural region of its 2D model:
  //   plane  → a wide half-plane (Fermi rectangle, exactly Cartesian),
  //   disk   → the WHOLE half of the Poincaré disk (Fermi grid painted via `coord`),
  //   sphere → a full hemisphere (Fermi rectangle = the whole dome).
  const gridLine = mixHex(cfg.colors.curve, cfg.colors.surface, 0.5);
  let backing: GeoSurface<Vector3>;
  let coord: ((p: Vector3) => [number, number]) | undefined;
  let axisLo: number;
  let axisHi: number;
  // The SAME region mapped into 3D (Fermi (h,r) → cyl.point(r,0,h)): the WHOLE
  // meridian half-plane / half-disk / hemisphere that the rotating plane sweeps.
  let planeSurf: GeoSurface<any>;
  if (cfg.sliceKind === 'disk') {
    const RD = 0.985; // fill the half-disk ~to the ideal boundary
    // The half on the curve's side: the Fermi normal (d>0) points along −e1, so the
    // profile lives in the −x half of the disk (φ ∈ [π/2, 3π/2]).
    const diskPt = (rho: number, phi: number): Vector3 => s2.model.unproject(new Vector3(rho * Math.cos(phi), rho * Math.sin(phi), 0));
    backing = new GeoSurface<Vector3>(diskPt, 0, RD, Math.PI / 2, 3 * Math.PI / 2);
    coord = fermiCoordFn(s2.geom, p0, axisDir); // paint the Fermi grid on the plain half-disk
    planeSurf = new GeoSurface<any>((rho, phi) => { const [h, r] = coord!(diskPt(rho, phi)); return cyl3.point(r, 0, h); }, 0, RD, Math.PI / 2, 3 * Math.PI / 2);
    axisLo = -5; axisHi = 5; // the full vertical diameter (the axis)
  } else if (cfg.sliceKind === 'sphere') {
    backing = new GeoSurface<Vector3>((s, d) => fermiPoint(s2.geom, p0, setup, s, d), 0, TWO_PI, 0, Math.PI / 2);
    planeSurf = new GeoSurface<any>((s, d) => cyl3.point(d, 0, s), 0, TWO_PI, 0, Math.PI / 2);
    axisLo = 0; axisHi = TWO_PI; // the whole great circle
  } else {
    const dMax = Math.max(cfg.sliceDMax, Rmax * 1.05);
    backing = new GeoSurface<Vector3>((s, d) => fermiPoint(s2.geom, p0, setup, s, d), hLo - 0.4, hHi + 0.4, 0, dMax);
    planeSurf = new GeoSurface<any>((s, d) => cyl3.point(d, 0, s), hLo - 0.4, hHi + 0.4, 0, dMax);
    axisLo = hLo - 0.4; axisHi = hHi + 0.4;
  }
  slicePanel.surface(backing, {
    color: cfg.colors.surface, opacity: 1, uSegments: 120, vSegments: 120, coord,
    material: makeGridMaterial({
      base: cfg.colors.surface, opacity: 1,
      axes: [
        { along: 'u', spacing: cfg.sliceGrid, color: gridLine, width: 1.0 }, // constant h: orthogonal geodesics
        { along: 'v', spacing: cfg.sliceGrid, color: gridLine, width: 1.0 }, // constant r: equidistant curves
      ],
    }),
  });
  // The axis (r = 0): the central geodesic.
  slicePanel.curve(new GeoCurve<Vector3>((t) => fermiPoint(s2.geom, p0, setup, axisLo + (axisHi - axisLo) * t, 0), 0, 1),
    { color: cfg.colors.axis, width: 0.014 });

  // The generating profile, traced from the thin tail (t=0) down to the cusp (t=1).
  const sliceProfGeo = new GeoCurve<Vector3>((t) => {
    const u = uOf(1 - t);
    return fermiPoint(s2.geom, p0, setup, prof.h(u), prof.r(u));
  }, 0, 1, 0.03);
  sliceProfGeo.tMax = 1; // full extent for framing; the animation resets it
  const sliceProfTube = slicePanel.curve(sliceProfGeo, { color: cfg.colors.curve, width: 0.03 });
  // The red ball where it stops — only where there is a real rim (none in H³).
  const sliceBall = rimReal ? makeBall(slicePanel, fermiPoint(s2.geom, p0, setup, hLo, Rmax), RIM_RED, 0.06) : null;

  app.scene.add(slicePanel.group);
  fitGroup(slicePanel.group, SLICE_X, SLICE_SIZE * (cfg.sliceScale ?? 1));

  // === RIGHT: the surface of revolution ======================================
  const panel = new Panel(geom, model, mesh).orient(...cfg.orient);
  app.scene.add(panel.group);
  if (cfg.boundary) panel.add(ballBoundary());

  const profile = (s: number): { r: number; h: number } => { const u = uOf(s); return { r: prof.r(u), h: prof.h(u) }; };
  const rig = buildRevolution(panel, {
    colors: cfg.colors,
    R: Rmax * 1.06,
    hMin: hLo,
    hMax: hLo + Math.min(hHi - hLo, 3.2),
    profile,
    planeOpacity: 0.14,
    planeSurface: planeSurf, // the WHOLE meridian slice, not a small rectangle
    planeUSegments: 120,
    planeVSegments: 90,
    surfaceOpacity: 0.9,
    axisRange: cfg.axisRange ?? [axisLo, axisHi],
    grid: cfg.grid,
    uSegments: 220,
    surfaceSegments: 150,
    curveWidth: 0.02,
  });

  // The red dot on the profile at the rim, in the 3D plane (none in H³).
  const revBall = rimReal ? makeBall(panel, cylindrical<any>(geom).point(Rmax, 0, hLo), RIM_RED, 0.05) : null;

  // The growing red rim circle (none in H³).
  let rimGeo: GeoCurve<any> | null = null;
  let rimCircle: { rebuild(): void } | null = null;
  if (rimReal) {
    const cyl = cylindrical<any>(geom);
    rimGeo = new GeoCurve<any>((t: number) => cyl.point(Rmax, TWO_PI * t, hLo), 0, 1e-3);
    rimCircle = panel.curve(rimGeo, { color: RIM_RED, width: 0.04 });
  }

  rig.setAngle(TWO_PI); // full sweep, to frame the camera to the whole funnel…
  fitGroup(panel.group, REV_X, REV_SIZE);
  rig.setAngle(1e-3); // …then collapse for the staged reveal.

  // The staged per-frame animation for this geometry's triple-view.
  // τ ∈ [0,1): hold · trace the profile in the slice · reveal it in 3D · revolve · hold.
  const tick = (t: number): void => {
    const tau = (t % CYCLE) / CYCLE;

    // Trace the profile in the slice (tail → cusp); reveal the red ball as it lands.
    const traceP = smooth(clamp01((tau - T_TRACE0) / (T_TRACE1 - T_TRACE0)));
    sliceProfGeo.tMax = Math.max(1e-3, traceP);
    sliceProfTube.rebuild();
    if (sliceBall) {
      const reveal = smooth(clamp01((traceP - 0.82) / 0.18));
      sliceBall.scale.setScalar((sliceBall.userData.base as number) * reveal);
    }

    // Reveal the same curve (and its red dot) in the 3D plane after the trace.
    const shown = tau >= T_REVEAL;
    if (rig.curve) rig.curve.visible = shown;
    if (revBall) revBall.visible = shown;

    // Revolve: sweep the surface + grow the red rim; fill the abstract domain.
    const sweepP = smooth(clamp01((tau - T_SWEEP0) / (T_SWEEP1 - T_SWEEP0)));
    const theta = sweepP * TWO_PI;
    rig.setAngle(Math.max(1e-3, theta));
    strip.setSweep(theta);
    if (rimGeo && rimCircle) {
      rimGeo.tMax = Math.max(1e-3, sweepP);
      rimCircle.rebuild();
    }
  };

  scene = {
    tick,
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

// ---- the gallery: the three FINAL surfaces, side by side ===================
// Just the swept surfaces of revolution (E³ / H³ / S³), fully revolved — no
// slice, no domain strip, no rotating plane, no rim/balls, no animation.

/** Solve which part of the pseudosphere embeds in `cfg`'s geometry, and its
 *  embedded profile — the data both `build` and the gallery need. */
function profileData(cfg: Cfg) {
  const { geom, model } = cfg.make();
  const requested = pseudosphere(U_FLOOR, U_REQ);
  const dom = embeddableDomain(requested, geom, { samples: 2000 });
  if (!dom) return null;
  const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, geom, { samples: 800 });
  const lnLo = Math.log(surface.uMin);
  const lnHi = Math.log(surface.uMax);
  const uOf = (s: number): number => Math.exp(lnLo + s * (lnHi - lnLo));
  return {
    geom, model, prof, uOf,
    Rmax: prof.r(surface.uMin),
    hLo: prof.h(surface.uMin),
    hHi: prof.h(surface.uMax),
    rimReal: dom.uMin > U_FLOOR * 1.5, // a real cut-off rim (E³, S³) vs whole-embed (H³)
  };
}

function buildGallery(): void {
  scene?.dispose();
  scene = null;

  const disposers: Array<() => void> = [];
  CONFIGS.forEach((cfg, i) => {
    const d = profileData(cfg);
    if (!d) return;
    const { geom, model, prof, uOf, Rmax, hLo, hHi } = d;

    const panel = new Panel(geom, model, mesh).orient(...cfg.orient);
    app.scene.add(panel.group);
    if (cfg.boundary) panel.add(ballBoundary());

    const profile = (s: number): { r: number; h: number } => { const u = uOf(s); return { r: prof.r(u), h: prof.h(u) }; };
    const hMax = hLo + Math.min(hHi - hLo, 3.2);
    const rig = buildRevolution(panel, {
      colors: cfg.colors,
      R: Rmax * 1.06,
      hMin: hLo,
      hMax,
      profile,
      axisRange: cfg.axisRange ?? [hLo - 0.4, hMax + 0.4],
      grid: cfg.grid,
      uSegments: 220,
      surfaceSegments: 150,
      curveWidth: 0.02,
    });
    rig.setAngle(TWO_PI);          // the FINAL, fully-revolved surface
    rig.plane.visible = false;     // no rotating slice plane
    if (rig.curve) rig.curve.visible = false; // no generating-curve tube

    // The red rim where the surface is cut off (E³, S³ only — H³ embeds wholly).
    let rim: { dispose(): void } | null = null;
    if (d.rimReal) {
      const cyl = cylindrical<any>(geom);
      const rimGeo = new GeoCurve<any>((t: number) => cyl.point(Rmax, TWO_PI * t, hLo), 0, 1);
      rim = panel.curve(rimGeo, { color: RIM_RED, width: 0.04 });
    }

    fitGroup(panel.group, GALLERY_X[i], REV_SIZE);
    disposers.push((): void => {
      rig.axis.dispose();
      rig.plane.dispose();
      rig.curve?.dispose();
      rig.surface?.dispose();
      (rim as any)?.dispose?.();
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
// τ ∈ [0,1): hold · trace the profile in the slice · reveal it in 3D · revolve · hold.
const CYCLE = 13; // seconds per loop
const T_TRACE0 = 0.08, T_TRACE1 = 0.40; // trace the slice profile
const T_REVEAL = 0.44; // reveal the same curve in the 3D plane
const T_SWEEP0 = 0.50, T_SWEEP1 = 0.84; // revolve

app.addAnimateCallback((t) => { scene?.tick?.(t); });

rebuild('euclidean');
app.start();
