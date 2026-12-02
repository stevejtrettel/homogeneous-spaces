// REVOLUTION LAB — one intrinsic surface, any Riemannian homogeneous space, everything
// a control.
//
// The talk demos each freeze one row of this table and play it as a film. The lab is
// the table: pick the intrinsic surface (left), pick the ambient family and its
// curvature (top), and watch the embedding be found — or fail, which is just as often
// the interesting answer.
//
//   surface:  pseudosphere · collar · round sphere · cone · cylinder · catenoid ·
//             rippled vase · Schwarzschild optical funnel
//   ambient:  SpaceForm3(k) (H³ ← E³ → S³) · SpaceForm2(k) × ℝ (H²×ℝ ← E³ → S²×ℝ)
//   k:        one continuous slider through hyperbolic → flat → spherical
//
// The Lorentzian ambients (dS₃ / Mink³ / AdS₃ and the ultrastatic products) are a
// separate lab: a timelike axis inverts the existence condition to r′² ≥ a², and the
// picture then needs light cones, horizons, and the distinction between a coordinate
// edge and a real one — a different vocabulary, not another dropdown entry.
//
// Three panels, each toggleable: the abstract intrinsic DOMAIN (when the surface is a
// patch of the upper half-plane), the MERIDIAN cross-section, and the SWEPT SURFACE.
//
// Every configuration is a URL. `#surface=collar&family=product&k=0.62` reopens exactly
// this picture, so a lab state can be linked, bookmarked, or iframed into a page.
//
//   npm run dev revolution-lab

import * as THREE from 'three';
import { Vector3 } from 'three';
import { createTalkApp, BACKGROUND, PALETTE, RIM_RED, WHITE, morphColor, TWO_PI } from '../../talk/_shared/theme';
import { createDomainView } from '../../talk/_shared/domainView';
import { fitStage, newFitState } from '../../talk/_shared/layout';
import { createLabel, fmtK } from '../../talk/_shared/ui';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { buildRevolutionMesh } from '../../src/render/mesh/revolveMesh';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { createControls, type Control } from '../_shared/controls';
import { createInset } from '../_shared/inset';
import { readHash, hashWriter, hashKeys } from '../_shared/state';
import { SURFACES, surfaceById, curvatureNote } from './surfaces';
import { FAMILIES_LIST, familyById, spaceName, embed } from './ambients';
import { createSlicePanel, type SliceChart } from './slice';

// A full reload on hot update. Every panel here is built once at module scope and held
// in closures; letting Vite re-run the module without tearing the old one down is what
// leaves two of every mesh in the scene (see the note atop talk/lorentz-product-flow).
if (import.meta.hot) import.meta.hot.on('vite:beforeUpdate', () => window.location.reload());

// =============================================================================
// State
// =============================================================================

type LabState = {
  surface: string;
  family: string;
  k: number;
  p1: number;
  p2: number;
  /** Fraction of a full turn actually swept (1 = closed surface). */
  sweep: number;
  rows: number;
  grid: boolean;
  showSlice: boolean;
  showDomain: boolean;
  showChrome: boolean;
  sliceChart: string;
  animate: boolean;
  speed: number;
};

const DEFAULTS: LabState = {
  surface: 'pseudosphere',
  family: 'spaceform',
  k: -1,
  p1: SURFACES[0].p1?.value ?? 0,
  p2: SURFACES[0].p2?.value ?? 0,
  sweep: 1,
  rows: 220,
  grid: true,
  showSlice: true,
  showDomain: false,
  showChrome: true,
  sliceChart: 'fermi',
  animate: false,
  speed: 0.3,
};

// `DEFAULTS.p1/p2` belong to the DEFAULT surface. A link that names another surface but
// no knobs must get that surface's own defaults, so remember which keys the hash named.
const fromHash = hashKeys();
const state = readHash(DEFAULTS);
const pushHash = hashWriter(DEFAULTS);

// =============================================================================
// Scene
// =============================================================================

// A phone is not a lecture screen: the control panel must not be the page. Below this
// width the panel opens collapsed (a pill you tap), the inset shrinks, and the domain
// card is allowed a bigger share of the viewport.
const NARROW = 760;
const isNarrow = (): boolean => window.innerWidth < NARROW;

const { app } = createTalkApp({ cameraDistance: 8 });
app.camera.position.set(0, 0.9, 8);
app.controls.target.set(0, 0, 0);
app.controls.update();

const caption = createLabel('bottom');

// The swept surface owns the whole stage. The meridian used to sit beside it in the
// same scene, which meant it competed for room AND swung around whenever you orbited
// the surface — so it lives in its own inset viewport now (see labs/_shared/inset.ts).
const revStage = new THREE.Group();
app.scene.add(revStage);
const revFit = newFitState();

const inset = createInset({
  place: 'left:14px;top:62px',
  width: 264,
  height: 232,
  background: BACKGROUND,
  title: 'Meridian',
  cameraDistance: 9,
});
const slice = createSlicePanel();
inset.stage.add(slice.group);
const sliceFit = newFitState();

const surfMat = makeGridMaterial({
  base: PALETTE.surface,
  opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 }, // parallels
    { along: 'v', spacing: TWO_PI / 24, color: PALETTE.slate, width: 1.3 }, // meridians
  ],
});
surfMat.side = THREE.DoubleSide;
const surf = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
revStage.add(surf);

const plainMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.surface, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide });
const surfPlain = new THREE.Mesh(surf.geometry, plainMat);
revStage.add(surfPlain);

const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
revStage.add(axisMesh);
const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 });
const rimLoMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
const rimHiMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
revStage.add(rimLoMesh, rimHiMesh);

const ballMesh = new THREE.Mesh(
  new THREE.SphereGeometry(1, 48, 32),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.07, side: THREE.BackSide }),
);
revStage.add(ballMesh);
const cylMesh = new THREE.Mesh(
  new THREE.BufferGeometry(),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.09, side: THREE.DoubleSide }),
);
revStage.add(cylMesh);

// The abstract intrinsic domain (upper half-plane), for the surfaces that have one.
// Card and its UHP/Disk toggle share one bottom-left column, so the toggle sits with
// the chart it drives instead of at its own fixed corner (where the panel covers it).
const domain = createDomainView('uhp', { width: 300, height: 380 });
const domainBox = document.createElement('div');
domainBox.style.cssText = [
  'position:fixed', 'left:1.4vw', 'bottom:2vh', 'width:min(24vw,290px)', 'z-index:9',
  'display:flex', 'flex-direction:column', 'align-items:flex-start', 'gap:7px',
].join(';');
domain.el.style.cssText = 'position:static;width:100%;pointer-events:none';
domain.toggleEl.style.position = 'static';
domain.toggleEl.style.top = 'auto';
domain.toggleEl.style.right = 'auto';
domainBox.append(domain.toggleEl, domain.el);
for (const ev of ['pointerdown', 'wheel']) domainBox.addEventListener(ev, (e) => e.stopPropagation());
document.body.appendChild(domainBox);

const NV = 72; // meridian resolution of the swept mesh

// All the UI, behind one switch — for a clean screenshot, a projector, or just to see
// the surface. Toggled with `H` or the corner dot; the dot survives so there is always
// a way back (a keyboard shortcut alone is a trap on a phone).
let chromeVisible = true;

// =============================================================================
// Build
// =============================================================================

const setTube = (mesh: THREE.Mesh, pts: Vector3[], radius: number): void => {
  mesh.geometry.dispose();
  if (pts.length < 2) { mesh.geometry = new THREE.BufferGeometry(); mesh.visible = false; return; }
  mesh.visible = true;
  mesh.geometry = buildTubeGeometry(pts, pts.map(() => radius), 12);
};

const hideAll = (): void => {
  for (const m of [surf, surfPlain, axisMesh, rimLoMesh, rimHiMesh, ballMesh, cylMesh]) m.visible = false;
  slice.group.visible = false;
  inset.setVisible(false);
};

function rebuild(): void {
  const spec = surfaceById(state.surface);
  const fam = familyById(state.family);

  const result = embed({
    family: fam.id, k: state.k, spec, p1: state.p1, p2: state.p2,
    rows: Math.max(24, Math.round(state.rows)),
  });

  // The domain panel is only meaningful for a surface that IS a patch of the UHP.
  const wantDomain = state.showDomain && spec.uhpDomain;
  domainBox.style.display = wantDomain && chromeVisible ? 'flex' : 'none';

  if (!result.emb) {
    hideAll();
    if (wantDomain) domain.setGeometry({ domain: null, uWindow: spec.window(state.p1, state.p2), color: PALETTE.slate, rimReal: false });
    caption.textContent = `k = ${fmtK(state.k)}  ·  ${spaceName(fam, state.k)}  ·  ${result.reason}`;
    panel.setNote(result.reason);
    return;
  }

  const emb = result.emb;
  const color = morphColor(state.k, 1, 1); // k = ±1 reaches the full family hue
  const rows = emb.us.length;
  const frac = Math.max(0.02, Math.min(1, state.sweep));

  // --- the swept surface ------------------------------------------------------
  buildRevolutionMesh(
    surf.geometry, rows, NV,
    (i, th) => emb.ring(i, th * frac),
    (i, th) => [i / (rows - 1), th * frac],
  );
  surf.visible = state.grid;
  surfPlain.visible = !state.grid;
  surfPlain.geometry = surf.geometry;
  surfMat.color.copy(color).lerp(WHITE, 0.34);
  plainMat.color.copy(color).lerp(WHITE, 0.2);

  // --- axis and rims ----------------------------------------------------------
  if (emb.axis) setTube(axisMesh, emb.axis, 0.014);
  else axisMesh.visible = false;

  const circle = (i: number): Vector3[] => {
    const pts: Vector3[] = [];
    for (let j = 0; j <= NV; j++) pts.push(emb.ring(i, ((TWO_PI * j) / NV) * frac));
    return pts;
  };
  rimLoMesh.visible = emb.rimFirst;
  if (emb.rimFirst) setTube(rimLoMesh, circle(0), 0.026);
  rimHiMesh.visible = emb.rimLast;
  if (emb.rimLast) setTube(rimHiMesh, circle(rows - 1), 0.026);

  // --- ambient chrome (ideal boundary, horizon) -------------------------------
  const box = new THREE.Box3().setFromObject(surf);
  const yLo = box.isEmpty() ? -1 : box.min.y;
  const yHi = box.isEmpty() ? 1 : box.max.y;
  const ch = emb.chrome;

  ballMesh.visible = state.showChrome && ch.boundarySphere !== null;
  if (ballMesh.visible && ch.boundarySphere) {
    ballMesh.scale.setScalar(ch.boundarySphere.radius);
    ballMesh.position.copy(ch.boundarySphere.center);
  }

  const openCyl = (mesh: THREE.Mesh, radius: number): void => {
    mesh.geometry.dispose();
    mesh.geometry = new THREE.CylinderGeometry(radius, radius, Math.max(0.4, yHi - yLo + 0.6), 72, 1, true);
    mesh.position.y = 0.5 * (yLo + yHi);
  };
  cylMesh.visible = state.showChrome && ch.boundaryCylinder !== null;
  if (cylMesh.visible && ch.boundaryCylinder) openCyl(cylMesh, ch.boundaryCylinder.radius);

  // --- the meridian panel ------------------------------------------------------
  inset.setVisible(state.showSlice && chromeVisible);
  slice.group.visible = state.showSlice;
  if (state.showSlice) {
    // The polar bowl is built with its axis of symmetry along +Y (a horizontal disk at
    // k = 0), so it needs tipping toward the camera to read as a surface rather than a
    // line. The flat meridian is already drawn in the screen-facing XY plane.
    const embedded = emb.meridianKind === 'bowl' && state.sliceChart === 'embedded';
    slice.group.rotation.x = embedded ? -1.0 : 0;
    slice.update(emb, {
      color,
      chart: state.sliceChart as SliceChart,
      grid: state.grid,
    });
    const chartName = emb.meridianKind !== 'bowl' ? 'Fermi (isometric)'
      : state.sliceChart === 'embedded' ? 'embedded bowl'
        : state.sliceChart === 'conformal' ? 'conformal' : 'Fermi';
    inset.setTitle(`Meridian · ${chartName}`);
  }

  // --- the intrinsic domain -----------------------------------------------------
  if (wantDomain) {
    domain.setGeometry({
      domain: emb.domain,
      uWindow: spec.window(state.p1, state.p2),
      color: color.getHex(),
      rimReal: emb.rimFirst || emb.rimLast,
    });
    domain.setSweep(frac * TWO_PI);
  }

  // --- framing ------------------------------------------------------------------
  layout();

  const rimText = emb.rimFirst && emb.rimLast
    ? `rims at u = ${emb.domain.uMin.toFixed(3)} and ${emb.domain.uMax.toFixed(3)}`
    : emb.rimU !== null ? `rim at u = ${emb.rimU.toFixed(3)}`
      : 'embeds entire';
  caption.textContent =
    `${spec.label} (${curvatureNote(spec, state.p1)})  ·  ${spaceName(fam, state.k)}  ·  k = ${fmtK(state.k)}  ·  ${rimText}`;
  panel.setNote(emb.note || fam.blurb);
}

/**
 * Frame both views to a fixed on-screen size, so all 32 combinations look alike. On a
 * phone the figure is drawn smaller: the viewport is tall and narrow, and the inset and
 * caption take real estate that a laptop has to spare.
 */
function layout(): void {
  const fit = isNarrow() ? 2.2 : 3.0;
  fitStage(revStage, surf, fit, revFit, 0.16, 0.8); // let a long cusp overflow a little
  if (state.showSlice) fitStage(slice.group, slice.target, 4.0, sliceFit);
}

/** Re-place the chrome for the current viewport. Called on load and on every resize. */
function relayout(): void {
  const narrow = isNarrow();
  inset.setLayout(
    narrow
      ? { place: 'left:10px;bottom:8vh', width: Math.min(190, window.innerWidth - 24), height: 170 }
      : { place: 'left:14px;top:62px', width: 264, height: 232 },
  );
  panel.setLayout({
    width: narrow ? 'min(250px,80vw)' : 'min(268px,86vw)',
    maxHeight: narrow ? 'min(62vh, calc(100vh - 28px))' : 'calc(100vh - 28px)',
  });
  syncPresetRow();
  domainBox.style.width = narrow ? 'min(46vw,220px)' : 'min(24vw,290px)';
  domainBox.style.bottom = narrow ? '8vh' : '2vh';
  domainBox.style.left = narrow ? 'auto' : '1.4vw';
  domainBox.style.right = narrow ? '10px' : 'auto';
  domainBox.style.alignItems = narrow ? 'flex-end' : 'flex-start';
  // The stage is framed differently on a phone; re-fit at the new size.
  revFit.init = false;
  sliceFit.init = false;
  caption.style.font = narrow
    ? '600 11px/1.45 ui-monospace,monospace'
    : '600 15px/1.4 ui-monospace,monospace';
  caption.style.maxWidth = narrow ? '92vw' : '70vw';
  caption.style.bottom = narrow ? '2.2vh' : '5vh';
}

// =============================================================================
// Controls
// =============================================================================

interface Preset { id: string; label: string; state: Partial<LabState> }

const PRESETS: Preset[] = [
  { id: '-', label: 'Presets…', state: {} },
  { id: 'tractricoid', label: 'Tractricoid in E³', state: { surface: 'pseudosphere', family: 'spaceform', k: 0 } },
  { id: 'pseudo-h3', label: 'Pseudosphere in H³ (all of it)', state: { surface: 'pseudosphere', family: 'spaceform', k: -1 } },
  { id: 'bowl', label: 'Meridian as an embedded bowl', state: { surface: 'collar', family: 'spaceform', k: -0.4, sliceChart: 'embedded', p1: 0.5, p2: 1.6 } },
  { id: 'pseudo-s3', label: 'Pseudosphere in S³ (coiling)', state: { surface: 'pseudosphere', family: 'spaceform', k: 1, p1: 2.2 } },
  { id: 'collar', label: 'Collar in H³', state: { surface: 'collar', family: 'spaceform', k: -1, p1: 0.5, p2: 2.5 } },
  { id: 'collar-s3', label: 'Collar in S³ (two rims)', state: { surface: 'collar', family: 'spaceform', k: 1, p1: 0.5, p2: 2.5 } },
  { id: 'funnel', label: 'Black-hole funnel in E³', state: { surface: 'optical', family: 'spaceform', k: 0, p1: 0.1, p2: 12 } },
  { id: 'funnel-hyp', label: 'Black-hole funnel, hyperbolic', state: { surface: 'optical', family: 'spaceform', k: -1, p1: 0.25, p2: 12 } },
  { id: 'prod', label: 'Pseudosphere in H² × ℝ', state: { surface: 'pseudosphere', family: 'product', k: -1 } },
  { id: 'vase', label: 'Rippled vase across curvature', state: { surface: 'vase', family: 'spaceform', k: 0, animate: true } },
];

const ui = { preset: '-' };

const schema: Array<Control<LabState>> = [
  { kind: 'select', key: 'surface', label: 'Surface', options: SURFACES.map((s) => ({ value: s.id, label: s.label })) },
  {
    kind: 'slider', key: 'p1', label: 'p1', min: 0, max: 1, step: 0.01,
    when: (s) => surfaceById(s.surface).p1 !== undefined,
  },
  {
    kind: 'slider', key: 'p2', label: 'p2', min: 0, max: 1, step: 0.01,
    when: (s) => surfaceById(s.surface).p2 !== undefined,
  },

  { kind: 'section', label: 'Ambient space' },
  { kind: 'select', key: 'family', label: 'Family', options: FAMILIES_LIST.map((f) => ({ value: f.id, label: f.label })) },
  { kind: 'slider', key: 'k', label: 'Curvature k', min: -2, max: 2, step: 0.01 },
  { kind: 'toggle', key: 'animate', label: 'Sweep k' },
  { kind: 'slider', key: 'speed', label: 'Sweep speed', min: 0.05, max: 1.2, step: 0.05, when: (s) => s.animate },

  { kind: 'section', label: 'View' },
  { kind: 'slider', key: 'sweep', label: 'Sweep θ', min: 0.05, max: 1, step: 0.01, format: (v) => `${Math.round(v * 360)}°` },
  { kind: 'toggle', key: 'showSlice', label: 'Meridian panel' },
  {
    kind: 'segment', key: 'sliceChart', label: 'Meridian chart',
    options: [
      { value: 'fermi', label: 'Fermi' },
      { value: 'conformal', label: 'Conformal' },
      { value: 'embedded', label: 'Embedded' },
    ],
    // Only the space-form meridian is a curved 2D geometry with a real choice of chart;
    // the product family's meridian is flat, where Fermi is already isometric.
    when: (s) => s.showSlice && familyById(s.family).id === 'spaceform',
  },
  { kind: 'toggle', key: 'showDomain', label: 'Intrinsic domain', when: (s) => surfaceById(s.surface).uhpDomain },
  { kind: 'toggle', key: 'showChrome', label: 'Boundary / horizon' },
  { kind: 'toggle', key: 'grid', label: 'Coordinate grid' },
  { kind: 'slider', key: 'rows', label: 'Resolution', min: 40, max: 480, step: 10 },
];

const panel = createControls<LabState>({
  title: 'Revolution Lab',
  state,
  schema,
  // On a phone an open panel IS the page, so the lab opens as a pill you tap.
  collapsed: isNarrow(),
  onToggle: () => syncPresetRow(),
  onChange: (key) => {
    if (key === 'surface') syncKnobs();
    if (key === 'k' && state.animate) state.animate = false; // dragging k takes over
    pushHash(state);
    rebuild();
  },
});

/**
 * Re-point the two generic knobs at the active surface's own parameters. `reset` gives
 * them that surface's default values; without it the current values are kept (and
 * clamped into the new range by `retuneSlider`).
 */
function syncKnobs(reset = true): void {
  const spec = surfaceById(state.surface);
  const knobs = [spec.p1, spec.p2] as const;
  const keys = ['p1', 'p2'] as const;
  for (let i = 0; i < 2; i++) {
    const knob = knobs[i];
    if (!knob) continue;
    if (reset) state[keys[i]] = knob.value;
    panel.retuneSlider(keys[i], knob);
  }
  panel.refresh();
}

// A preset dropdown above the panel: one click to a known-good picture.
const presetRow = document.createElement('div');
presetRow.style.cssText = [
  'position:fixed', 'top:14px', 'left:14px', 'z-index:12',
  'background:rgba(255,255,255,.62)', 'backdrop-filter:blur(10px)', '-webkit-backdrop-filter:blur(10px)',
  'border:1px solid rgba(44,44,44,.07)', 'border-radius:12px', 'padding:7px 9px',
  'font:500 12.5px ui-sans-serif,system-ui,sans-serif', 'color:#2c2c2c',
].join(';');
const presetSel = document.createElement('select');
presetSel.style.cssText = 'font:inherit;color:inherit;border:0;background:transparent;cursor:pointer;max-width:min(46vw,300px)';
for (const p of PRESETS) {
  const o = document.createElement('option');
  o.value = p.id; o.textContent = p.label;
  presetSel.appendChild(o);
}
presetSel.onchange = (): void => {
  const p = PRESETS.find((x) => x.id === presetSel.value);
  if (!p || p.id === '-') return;
  ui.preset = p.id;
  Object.assign(state, DEFAULTS, p.state);
  // A preset that names a surface but no knobs means "that surface, as it comes".
  const spec = surfaceById(state.surface);
  if (p.state.p1 === undefined && spec.p1) state.p1 = spec.p1.value;
  if (p.state.p2 === undefined && spec.p2) state.p2 = spec.p2.value;
  syncKnobs(false);
  pushHash(state);
  rebuild();
};
presetRow.appendChild(presetSel);

/**
 * On a phone the expanded panel is wide enough to reach the presets pill and sit on top
 * of it. The presets are a shortcut, not a necessity, so they stand down while the panel
 * is open — on a wide screen both fit and both stay.
 */
function syncPresetRow(): void {
  const hide = chromeVisible && isNarrow() && !panel.isCollapsed();
  presetRow.style.display = chromeVisible && !hide ? '' : 'none';
}
for (const ev of ['pointerdown', 'wheel']) presetRow.addEventListener(ev, (e) => e.stopPropagation());
document.body.appendChild(presetRow);

// =============================================================================
// Chrome visibility
// =============================================================================

const chromeDot = document.createElement('button');
chromeDot.title = 'Show / hide the controls (H)';
chromeDot.setAttribute('aria-label', 'Show or hide the controls');
chromeDot.textContent = '\u25cf';
chromeDot.style.cssText = [
  'position:fixed', 'right:12px', 'bottom:12px', 'z-index:13',
  'width:30px', 'height:30px', 'padding:0', 'border-radius:50%', 'cursor:pointer',
  'border:1px solid rgba(44,44,44,.10)', 'background:rgba(255,255,255,.6)',
  'backdrop-filter:blur(8px)', '-webkit-backdrop-filter:blur(8px)',
  'font:600 9px/1 ui-sans-serif,system-ui,sans-serif', 'color:#2c2c2c',
  'opacity:.32', 'transition:opacity .18s',
].join(';');
chromeDot.onmouseenter = (): void => { chromeDot.style.opacity = '1'; };
chromeDot.onmouseleave = (): void => { chromeDot.style.opacity = chromeVisible ? '.32' : '.5'; };
for (const ev of ['pointerdown', 'wheel']) chromeDot.addEventListener(ev, (e) => e.stopPropagation());
document.body.appendChild(chromeDot);

function setChrome(v: boolean): void {
  chromeVisible = v;
  panel.setVisible(v);
  syncPresetRow();
  caption.style.display = v ? '' : 'none';
  inset.setVisible(v && state.showSlice);
  domainBox.style.display = v && state.showDomain && surfaceById(state.surface).uhpDomain ? 'flex' : 'none';
  chromeDot.style.opacity = v ? '.32' : '.5';
}
chromeDot.onclick = (): void => setChrome(!chromeVisible);
window.addEventListener('keydown', (e) => {
  if (e.key !== 'h' && e.key !== 'H') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const el = document.activeElement;
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) return;
  setChrome(!chromeVisible);
});

// =============================================================================
// Run
// =============================================================================

// Honour knobs the link actually named; otherwise take the surface's own defaults.
{
  const spec = surfaceById(state.surface);
  if (!fromHash.has('p1') && spec.p1) state.p1 = spec.p1.value;
  if (!fromHash.has('p2') && spec.p2) state.p2 = spec.p2.value;
}
relayout();
window.addEventListener('resize', relayout);
syncKnobs(false);
rebuild();

let phase = 0;
app.addAnimateCallback((_t, dt) => {
  inset.render();
  if (!state.animate) return;
  phase += dt * state.speed;
  state.k = 2 * Math.sin(phase);
  panel.refresh();
  pushHash(state);
  rebuild();
});

app.start();
