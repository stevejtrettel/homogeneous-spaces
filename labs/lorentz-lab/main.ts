// LORENTZ LAB — spacelike surfaces of revolution in a spacetime, with the curvature on
// one slider: anti-de Sitter ← Minkowski → de Sitter.
//
// The Lorentzian companion to `revolution-lab`. Revolution is about a TIMELIKE axis — the
// worldline of the observer at the centre — so the orbit circles are spacelike and the
// meridian must be spacelike too. That inverts the existence condition:
//
//     Riemannian ambient (ε = +1):   r′² ≤ a²
//     Lorentzian ambient (ε = −1):   r′² ≥ a²      the meridian may not be too shallow
//
// and gives the lab its three headline results, each reachable from the slider:
//
//   k = 0   the hyperbolic plane IS the unit hyperboloid in Minkowski — H², drawn as a
//           surface of revolution, exactly and with no approximation.
//   k > 0   the pseudosphere in de Sitter appears to neck off and stop at the
//           cosmological horizon. It does not. Switch the chart from STATIC to GLOBAL and
//           the same surface sails across s = ρ and runs out to infinity — the wall was
//           the coordinates, not the surface. Contrast the ultrastatic S² × ℝ_t, whose
//           look-alike edge is genuinely an edge.
//   k ≤ −1  anti-de Sitter admits no spacelike surface of revolution of curvature −1 at
//           all. The empty stage is the theorem.
//
// Every configuration is a URL: `#surface=pseudosphere&k=1&chart=static`.
//
//   npm run dev lorentz-lab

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
import { FAMILIES_LIST, familyById, spaceName, embed, horizonCrossing, type ChartId } from './ambients';
import { createMeridianPanel } from './meridian';

// A full reload on hot update: every panel here is built once at module scope, and
// letting Vite re-run the module without tearing the old one down leaves two of
// everything in the scene (see the note atop talk/lorentz-product-flow).
if (import.meta.hot) import.meta.hot.on('vite:beforeUpdate', () => window.location.reload());

// =============================================================================
// State
// =============================================================================

type LabState = {
  surface: string;
  family: string;
  chart: string;
  k: number;
  p1: number;
  p2: number;
  sweep: number;
  rows: number;
  cones: number;
  grid: boolean;
  showSlice: boolean;
  showDomain: boolean;
  showChrome: boolean;
  animate: boolean;
  speed: number;
};

const DEFAULTS: LabState = {
  surface: 'hyperbolic',
  family: 'lorentz',
  chart: 'global',
  k: 0,
  p1: SURFACES[0].p1?.value ?? 0,
  p2: SURFACES[0].p2?.value ?? 0,
  sweep: 1,
  rows: 200,
  cones: 3,
  grid: true,
  showSlice: true,
  showDomain: false,
  showChrome: true,
  animate: false,
  speed: 0.3,
};

const fromHash = hashKeys();
const state = readHash(DEFAULTS);
const pushHash = hashWriter(DEFAULTS);

const NARROW = 760;
const isNarrow = (): boolean => window.innerWidth < NARROW;

// =============================================================================
// Scene
// =============================================================================

const { app } = createTalkApp({ cameraDistance: 8 });
app.camera.position.set(0, 1.1, 8);
app.controls.target.set(0, 0, 0);
app.controls.update();

const caption = createLabel('bottom');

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
const meridian = createMeridianPanel();
inset.stage.add(meridian.group);
const meridianFit = newFitState();

const surfMat = makeGridMaterial({
  base: PALETTE.surface,
  opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: PALETTE.slateDark, width: 1.4 },
    { along: 'v', spacing: TWO_PI / 24, color: PALETTE.slate, width: 1.3 },
  ],
});
surfMat.side = THREE.DoubleSide;
const surf = new THREE.Mesh(new THREE.BufferGeometry(), surfMat);
revStage.add(surf);

const plainMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.surface, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide });
const surfPlain = new THREE.Mesh(surf.geometry, plainMat);
revStage.add(surfPlain);

const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.42 }));
revStage.add(axisMesh);
const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 });
const rimFirstMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
const rimLastMesh = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
revStage.add(rimFirstMesh, rimLastMesh);

// The cosmological horizon (a cylinder) and, when the surface actually gets out, the gold
// ring where it crosses. The ring is the thing worth looking at: it only exists in the
// global chart, and its absence in the static chart is the whole comparison.
const horizonMesh = new THREE.Mesh(
  new THREE.BufferGeometry(),
  new THREE.MeshBasicMaterial({ color: PALETTE.orange, transparent: true, opacity: 0.13, side: THREE.DoubleSide }),
);
const crossingRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.orange, roughness: 0.3, clearcoat: 1 }));
const edgeMesh = new THREE.Mesh(
  new THREE.BufferGeometry(),
  new THREE.MeshBasicMaterial({ color: PALETTE.yellow, transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
);
const boundaryMesh = new THREE.Mesh(
  new THREE.BufferGeometry(),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.09, side: THREE.DoubleSide }),
);
revStage.add(horizonMesh, crossingRing, edgeMesh, boundaryMesh);

// The abstract intrinsic domain (upper half-plane), for the surfaces that have one.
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

const NV = 72;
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
  for (const m of [surf, surfPlain, axisMesh, rimFirstMesh, rimLastMesh, horizonMesh, crossingRing, edgeMesh, boundaryMesh]) m.visible = false;
  meridian.group.visible = false;
  inset.setVisible(false);
};

function rebuild(): void {
  const spec = surfaceById(state.surface);
  const fam = familyById(state.family);
  const chart = (fam.charts ? state.chart : 'global') as ChartId;

  const result = embed({
    family: fam.id, chart, k: state.k, spec,
    p1: state.p1, p2: state.p2, rows: Math.max(24, Math.round(state.rows)),
  });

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
  const color = morphColor(state.k, 1, 1);
  const rows = emb.us.length;
  const frac = Math.max(0.02, Math.min(1, state.sweep));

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

  if (emb.axis) setTube(axisMesh, emb.axis, 0.012);
  else axisMesh.visible = false;

  const circleAt = (radius: number, y: number): Vector3[] => {
    const pts: Vector3[] = [];
    for (let j = 0; j <= NV; j++) {
      const th = ((TWO_PI * j) / NV) * frac;
      pts.push(new Vector3(radius * Math.cos(th), y, radius * Math.sin(th)));
    }
    return pts;
  };
  const rowCircle = (i: number): Vector3[] => {
    const pts: Vector3[] = [];
    for (let j = 0; j <= NV; j++) pts.push(emb.ring(i, ((TWO_PI * j) / NV) * frac));
    return pts;
  };

  rimFirstMesh.visible = emb.rimFirst;
  if (emb.rimFirst) setTube(rimFirstMesh, rowCircle(0), 0.026);
  rimLastMesh.visible = emb.rimLast;
  if (emb.rimLast) setTube(rimLastMesh, rowCircle(rows - 1), 0.026);

  // --- chrome: horizon, real edge, ideal boundary -----------------------------
  const box = new THREE.Box3().setFromObject(surf);
  const yLo = box.isEmpty() ? -1 : box.min.y;
  const yHi = box.isEmpty() ? 1 : box.max.y;
  const openCyl = (mesh: THREE.Mesh, radius: number): void => {
    mesh.geometry.dispose();
    mesh.geometry = new THREE.CylinderGeometry(radius, radius, Math.max(0.4, yHi - yLo + 0.6), 72, 1, true);
    mesh.position.y = 0.5 * (yLo + yHi);
  };
  const ch = emb.chrome;
  horizonMesh.visible = state.showChrome && ch.horizonRadius !== null;
  if (horizonMesh.visible && ch.horizonRadius !== null) openCyl(horizonMesh, ch.horizonRadius);
  edgeMesh.visible = state.showChrome && ch.equatorRadius !== null;
  if (edgeMesh.visible && ch.equatorRadius !== null) openCyl(edgeMesh, ch.equatorRadius);
  boundaryMesh.visible = state.showChrome && ch.boundaryRadius !== null;
  if (boundaryMesh.visible && ch.boundaryRadius !== null) openCyl(boundaryMesh, ch.boundaryRadius);

  const yCross = horizonCrossing(emb);
  crossingRing.visible = state.showChrome && yCross !== null && ch.horizonRadius !== null;
  if (crossingRing.visible && yCross !== null && ch.horizonRadius !== null) {
    setTube(crossingRing, circleAt(ch.horizonRadius, yCross), 0.022);
  }

  // --- the meridian inset -------------------------------------------------------
  inset.setVisible(state.showSlice && chromeVisible);
  meridian.group.visible = state.showSlice;
  if (state.showSlice) {
    meridian.update(emb, { color, grid: state.grid, cones: emb.coneSlope ? Math.round(state.cones) : 0 });
    inset.setTitle(
      !fam.charts ? 'Meridian · ultrastatic'
        : chart === 'static' ? 'Meridian · static chart' : 'Meridian · global chart',
    );
  }

  if (wantDomain) {
    domain.setGeometry({
      domain: emb.domain,
      uWindow: spec.window(state.p1, state.p2),
      color: color.getHex(),
      rimReal: emb.rimFirst || emb.rimLast,
      rimAtTop: true, // Lorentzian: the rim is the turning circle above, the flare below
      lowerEdgeReal: emb.rimLast,
    });
    domain.setSweep(frac * TWO_PI);
  }

  layout();

  const rimText = emb.rimFirst && emb.rimLast
    ? `rims at u = ${emb.domain.uMin.toFixed(3)} and ${emb.domain.uMax.toFixed(3)}`
    : emb.rimU !== null ? `null rim at u = ${emb.rimU.toFixed(3)}`
      : 'no rim';
  caption.textContent =
    `${spec.label} (${curvatureNote(spec, state.p1)})  ·  ${spaceName(fam, state.k)}  ·  k = ${fmtK(state.k)}  ·  ${rimText}`;
  panel.setNote(emb.note || fam.blurb);
}

function layout(): void {
  const fit = isNarrow() ? 2.2 : 3.0;
  fitStage(revStage, surf, fit, revFit, 0.16, 0.85);
  if (state.showSlice) fitStage(meridian.group, meridian.target, 4.0, meridianFit);
}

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
  domainBox.style.width = narrow ? 'min(46vw,220px)' : 'min(24vw,290px)';
  domainBox.style.bottom = narrow ? '8vh' : '2vh';
  domainBox.style.left = narrow ? 'auto' : '1.4vw';
  domainBox.style.right = narrow ? '10px' : 'auto';
  domainBox.style.alignItems = narrow ? 'flex-end' : 'flex-start';
  revFit.init = false;
  meridianFit.init = false;
  caption.style.font = narrow ? '600 11px/1.45 ui-monospace,monospace' : '600 15px/1.4 ui-monospace,monospace';
  caption.style.maxWidth = narrow ? '92vw' : '70vw';
  caption.style.bottom = narrow ? '2.2vh' : '5vh';
  syncPresetRow();
}

// =============================================================================
// Controls
// =============================================================================

interface Preset { id: string; label: string; state: Partial<LabState> }

const PRESETS: Preset[] = [
  { id: '-', label: 'Presets…', state: {} },
  { id: 'hyperboloid', label: 'H² as the Minkowski hyperboloid', state: { surface: 'hyperbolic', family: 'lorentz', k: 0, p1: 1, p2: 2 } },
  { id: 'h2-ds', label: 'H² in de Sitter, crossing the horizon', state: { surface: 'hyperbolic', family: 'lorentz', k: 1, chart: 'global', p1: 1, p2: 2 } },
  { id: 'ds-cross', label: 'Pseudosphere in dS₃ — global: it crosses', state: { surface: 'pseudosphere', family: 'lorentz', k: 1, chart: 'global' } },
  { id: 'ds-static', label: 'Pseudosphere in dS₃ — static: it walls off', state: { surface: 'pseudosphere', family: 'lorentz', k: 1, chart: 'static' } },
  { id: 'ads-none', label: 'AdS₃ at k = −1: nothing embeds', state: { surface: 'pseudosphere', family: 'lorentz', k: -1 } },
  { id: 'ads-ok', label: 'AdS₃, gentler: it just fits', state: { surface: 'pseudosphere', family: 'lorentz', k: -0.4 } },
  { id: 'einstein', label: 'Einstein universe: a REAL edge', state: { surface: 'pseudosphere', family: 'producttime', k: 1 } },
  { id: 'cone', label: 'Spacelike cone in Minkowski', state: { surface: 'cone', family: 'lorentz', k: 0, p1: 1.6, p2: 2 } },
  { id: 'sphere-no', label: 'A round sphere cannot fit in Minkowski', state: { surface: 'sphere', family: 'lorentz', k: 0, p1: 0.8 } },
  { id: 'sphere-ds', label: '…but it IS a de Sitter spatial slice', state: { surface: 'sphere', family: 'lorentz', k: 2, p1: 0.8 } },
  { id: 'collar', label: 'Collar, away from its waist', state: { surface: 'collar', family: 'lorentz', k: 0, p1: 0.45, p2: 2.5 } },
];

const schema: Array<Control<LabState>> = [
  { kind: 'select', key: 'surface', label: 'Surface', options: SURFACES.map((s) => ({ value: s.id, label: s.label })) },
  { kind: 'slider', key: 'p1', label: 'p1', min: 0, max: 1, step: 0.01, when: (s) => surfaceById(s.surface).p1 !== undefined },
  { kind: 'slider', key: 'p2', label: 'p2', min: 0, max: 1, step: 0.01, when: (s) => surfaceById(s.surface).p2 !== undefined },

  { kind: 'section', label: 'Spacetime' },
  { kind: 'select', key: 'family', label: 'Family', options: FAMILIES_LIST.map((f) => ({ value: f.id, label: f.label })) },
  { kind: 'slider', key: 'k', label: 'Curvature k', min: -2, max: 2, step: 0.01 },
  {
    kind: 'segment', key: 'chart', label: 'Chart',
    options: [{ value: 'global', label: 'Global' }, { value: 'static', label: 'Static' }],
    when: (s) => familyById(s.family).charts,
  },
  { kind: 'toggle', key: 'animate', label: 'Sweep k' },
  { kind: 'slider', key: 'speed', label: 'Sweep speed', min: 0.05, max: 1.2, step: 0.05, when: (s) => s.animate },

  { kind: 'section', label: 'View' },
  { kind: 'slider', key: 'sweep', label: 'Sweep θ', min: 0.05, max: 1, step: 0.01, format: (v) => `${Math.round(v * 360)}°` },
  { kind: 'toggle', key: 'showSlice', label: 'Meridian panel' },
  {
    kind: 'slider', key: 'cones', label: 'Light cones', min: 0, max: 8, step: 1,
    // Only where the cone slope is something this lab can state honestly: the static
    // chart (dh/dr = ±1/cs_k(r)) and the ultrastatic product (a true 45°). In the global
    // chart the null directions depend on where you are along the meridian, not just how
    // far out, so the panel marks the horizon instead of guessing at cones.
    when: (s) => s.showSlice && (familyById(s.family).id === 'producttime' || s.chart === 'static'),
  },
  { kind: 'toggle', key: 'showDomain', label: 'Intrinsic domain', when: (s) => surfaceById(s.surface).uhpDomain },
  { kind: 'toggle', key: 'showChrome', label: 'Horizon / boundary' },
  { kind: 'toggle', key: 'grid', label: 'Coordinate grid' },
  { kind: 'slider', key: 'rows', label: 'Resolution', min: 40, max: 480, step: 10 },
];

const panel = createControls<LabState>({
  title: 'Lorentz Lab',
  state,
  schema,
  collapsed: isNarrow(),
  onToggle: () => syncPresetRow(),
  onChange: (key) => {
    if (key === 'surface') syncKnobs();
    if (key === 'k' && state.animate) state.animate = false;
    pushHash(state);
    rebuild();
  },
});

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

const presetRow = document.createElement('div');
presetRow.style.cssText = [
  'position:fixed', 'top:14px', 'left:14px', 'z-index:12',
  'background:rgba(255,255,255,.62)', 'backdrop-filter:blur(10px)', '-webkit-backdrop-filter:blur(10px)',
  'border:1px solid rgba(44,44,44,.07)', 'border-radius:12px', 'padding:7px 9px',
  'font:500 12.5px ui-sans-serif,system-ui,sans-serif', 'color:#2c2c2c',
].join(';');
const presetSel = document.createElement('select');
presetSel.style.cssText = 'font:inherit;color:inherit;border:0;background:transparent;cursor:pointer;max-width:min(46vw,320px)';
for (const p of PRESETS) {
  const o = document.createElement('option');
  o.value = p.id; o.textContent = p.label;
  presetSel.appendChild(o);
}
presetSel.onchange = (): void => {
  const p = PRESETS.find((x) => x.id === presetSel.value);
  if (!p || p.id === '-') return;
  Object.assign(state, DEFAULTS, p.state);
  const spec = surfaceById(state.surface);
  if (p.state.p1 === undefined && spec.p1) state.p1 = spec.p1.value;
  if (p.state.p2 === undefined && spec.p2) state.p2 = spec.p2.value;
  syncKnobs(false);
  pushHash(state);
  rebuild();
};
presetRow.appendChild(presetSel);
for (const ev of ['pointerdown', 'wheel']) presetRow.addEventListener(ev, (e) => e.stopPropagation());
document.body.appendChild(presetRow);

/** On a phone the expanded panel reaches the presets pill, so they take turns. */
function syncPresetRow(): void {
  const hide = chromeVisible && isNarrow() && !panel.isCollapsed();
  presetRow.style.display = chromeVisible && !hide ? '' : 'none';
}

// =============================================================================
// Chrome visibility
// =============================================================================

const chromeDot = document.createElement('button');
chromeDot.title = 'Show / hide the controls (H)';
chromeDot.setAttribute('aria-label', 'Show or hide the controls');
chromeDot.textContent = '●';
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
  caption.style.display = v ? '' : 'none';
  inset.setVisible(v && state.showSlice);
  domainBox.style.display = v && state.showDomain && surfaceById(state.surface).uhpDomain ? 'flex' : 'none';
  chromeDot.style.opacity = v ? '.32' : '.5';
  syncPresetRow();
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
