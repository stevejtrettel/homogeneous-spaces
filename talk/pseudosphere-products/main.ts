// The pseudosphere across the PRODUCT geometries M² × R.
//
// LEFT  — the pseudosphere (intrinsic metric (du²+dθ²)/u², a patch of H²) built as a
//         SURFACE OF REVOLUTION about the VERTICAL fibre of M² × R: a straight axis
//         (the R direction), a rotating half-plane carrying the tractrix profile, and
//         the funnel it sweeps out. Only the part that embeds is drawn. The base M²
//         flows H² → E² → S² (blue → green → red); the fibre R is always the axis, so
//         this is the ordinary stacked chart — no projection tricks needed.
// RIGHT — the same surface's fundamental domain in the upper half-plane of H².
//
//   npm run talk pseudosphere-products

import * as THREE from 'three';
import { createTalkApp, FAMILIES, PALETTE, type RevolutionColors } from '../_shared/theme';
import { Panel } from '../_shared/panel';
import { buildRevolution } from '../_shared/revolution';
import { createPicker } from '../_shared/picker';
import { createDomainView } from '../_shared/domainView';
import { H2xR, E2xR, S2xR } from '../../src/geometry/ProductR';
import { StackedModel } from '../../src/models/product/StackedModel';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { Stereographic } from '../../src/models/spherical/Stereographic';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { cylindrical } from '../../src/geometry/surfaces';
import { GeoCurve } from '../../src/primitives/GeoCurve';

const TWO_PI = 2 * Math.PI;
const RED = 0xd83b30; // the hard-edge / rim colour
// Ask for the surface over a wide u-window. The low floor only bites in H²×R (which
// embeds the whole pseudosphere), pushing its flared end out toward ∂H²; E³/S²×R keep
// their own real rims (u=1, u=√2), well above this floor.
const U_FLOOR = 0.02;
const U_REQ = 120; // …FAR up the cusp toward u → ∞ (it embeds the whole way — not a cutoff)
const U_WINDOW: [number, number] = [U_FLOOR, U_REQ];
const FILL = 2.5; // camera distance as a multiple of the scene radius
const PAN_FRAC = 0.65; // sideways shift (× radius) that pushes the 3D left of the chart

interface Cfg {
  id: string;
  label: string;
  colors: RevolutionColors;
  accent: number;
  make: () => { geom: any; model: any };
  grid: { parallels: number; meridians: number };
}

// Blue (negative curvature) → green (flat) → red (positive), per the product colour rule.
const CONFIGS: Cfg[] = [
  {
    id: 'h2xr', label: 'H² × R',
    colors: FAMILIES.hyperbolic, accent: PALETTE.blue,
    make: () => { const g = new H2xR(-1); return { geom: g, model: new StackedModel(g, new PoincareDisk(g.base), 1, 'y') }; },
    grid: { parallels: 10, meridians: 24 },
  },
  {
    id: 'e3', label: 'E³ = E² × R',
    colors: FAMILIES.euclidean, accent: PALETTE.green,
    make: () => { const g = new E2xR(); return { geom: g, model: new StackedModel(g, new EuclideanPlane(g.base), 1, 'y') }; },
    grid: { parallels: 9, meridians: 24 },
  },
  {
    id: 's2xr', label: 'S² × R',
    colors: FAMILIES.spherical, accent: PALETTE.red,
    make: () => { const g = new S2xR(1); return { geom: g, model: new StackedModel(g, new Stereographic(g.base), 1, 'y') }; },
    grid: { parallels: 8, meridians: 24 },
  },
];

const { app, mesh } = createTalkApp({ cameraDistance: 4 });
const strip = createDomainView('uhp');
document.body.appendChild(strip.el);

/** Pan the view sideways (along the camera's right axis) so the 3D sits left of the strip. */
function panViewRight(k: number): void {
  const fwd = new THREE.Vector3().subVectors(app.controls.target, app.camera.position).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, app.camera.up).normalize();
  app.camera.position.addScaledVector(right, k);
  app.controls.target.addScaledVector(right, k);
  app.controls.update();
}

/** Frame the camera to a group's bounding box, then shift it left to clear the strip. */
function frameLeft(group: THREE.Object3D): void {
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(0.4, box.getSize(new THREE.Vector3()).length() / 2);
  const dir = new THREE.Vector3(1, 0.4, 1).normalize();
  app.controls.target.copy(center);
  app.camera.position.copy(center).addScaledVector(dir, radius * FILL);
  app.camera.near = Math.max(0.01, radius * 0.02);
  app.camera.far = radius * 40 + 50;
  app.camera.updateProjectionMatrix();
  app.controls.update();
  panViewRight(radius * PAN_FRAC);
}

let rig: any = null;
let rimCircle: any = null;
let rimGeo: GeoCurve<any> | null = null; // the rim arc, grown in step with the sweep
let teardown: (() => void) | null = null;
let theta = 0;

function build(id: string): void {
  teardown?.();
  teardown = null; rig = null; theta = 0;

  const cfg = CONFIGS.find((c) => c.id === id)!;
  const { geom, model } = cfg.make();

  // Which part of the pseudosphere embeds into this product geometry.
  const requested = pseudosphere(U_FLOOR, U_REQ);
  const dom = embeddableDomain(requested, geom, { samples: 2000 });
  const rimReal = !!dom && dom.uMin > U_FLOOR * 1.5; // a real rim, vs our requested floor

  strip.setGeometry({ domain: dom, uWindow: U_WINDOW, color: cfg.accent, rimReal });

  if (!dom) { teardown = (): void => {}; return; }

  // The embedded profile (r(u), h(u)), sampled LOG-SPACED in u (dense at the rim,
  // sparse up the straight cusp): u = exp(lerp(ln uMin, ln uMax, s)).
  const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
  const prof = rotationalProfile(surface, geom, { samples: 800 });
  const lnLo = Math.log(surface.uMin);
  const lnHi = Math.log(surface.uMax);
  const uOf = (s: number): number => Math.exp(lnLo + s * (lnHi - lnLo));
  const profile = (s: number): { r: number; h: number } => { const u = uOf(s); return { r: prof.r(u), h: prof.h(u) }; };
  const Rmax = prof.r(surface.uMin); // widest parallel (the rim)
  const hLo = prof.h(surface.uMin);
  const hHi = prof.h(surface.uMax);

  const panel = new Panel(geom, model, mesh);
  app.scene.add(panel.group);

  rig = buildRevolution(panel, {
    colors: cfg.colors,
    R: Rmax * 1.06,
    hMin: hLo,
    hMax: hLo + Math.min(hHi - hLo, 3.5), // the half-plane covers the rim region; the funnel runs on past it
    profile,
    planeOpacity: 0.14,
    surfaceOpacity: 0.9,
    axisRange: [hLo - 0.4, hHi + 0.4],
    grid: cfg.grid,
    uSegments: 220,
    surfaceSegments: 150,
    curveWidth: 0.02,
  });

  // A bold red circle on the surface at a hard rim (the edge beyond which it does not
  // embed): the widest parallel, u = uMin. None when the whole thing embeds (H²×R).
  // Drawn over [0, tMax]; the sweep grows tMax so the rim arc rides the leading edge.
  if (rimReal) {
    const cyl = cylindrical(geom);
    const rRim = prof.r(surface.uMin);
    const hRim = prof.h(surface.uMin);
    rimGeo = new GeoCurve<any>((t: number) => cyl.point(rRim, TWO_PI * t, hRim), 0, 1e-3);
    rimCircle = panel.curve(rimGeo, { color: RED, width: 0.04 });
  }

  // Reveal the whole surface to frame the camera to it, then collapse for the sweep.
  rig.setAngle(TWO_PI);
  frameLeft(panel.group);
  rig.setAngle(1e-3);
  theta = 0;

  teardown = (): void => {
    rig?.axis?.dispose?.();
    rig?.plane?.dispose?.();
    rig?.curve?.dispose?.();
    rig?.surface?.dispose?.();
    rimCircle?.dispose?.();
    rimCircle = null; rimGeo = null;
    app.scene.remove(panel.group);
  };
}

const picker = createPicker(
  CONFIGS.map((c) => ({ id: c.id, label: c.label, color: c.accent })),
  build,
  'e3',
);
document.body.appendChild(picker.el);
document.body.appendChild(strip.toggleEl);

const SWEEP_RATE = 0.5;
app.addAnimateCallback((_t, dt) => {
  if (!rig) return;
  theta += dt * SWEEP_RATE;
  rig.setAngle(theta); // the surface reveal is capped at one turn inside the rig
  strip.setSweep(Math.min(theta, TWO_PI));
  if (rimGeo && rimCircle) { // grow the red rim arc in step with the surface edge
    rimGeo.tMax = Math.max(1e-3, Math.min(1, theta / TWO_PI));
    rimCircle.rebuild();
  }
});

build('e3');
app.start();
