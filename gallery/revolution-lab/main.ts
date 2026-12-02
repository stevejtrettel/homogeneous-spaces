// Gallery build of labs/revolution-lab: one intrinsic surface of revolution, one
// Riemannian ambient (SpaceForm3(k) or SpaceForm2(k) × ℝ) with the curvature on a
// slider. The embedding is found by src/geometry/revolution.ts or the page says why
// not. The lab's own modules (surfaces, ambients, slice) are reused unchanged; only
// the chrome is new: a two-row pill dock, the meridian and domain insets
// as site cards, OKLCH curvature inks. State lives in the URL hash, as in the lab.

import * as THREE from 'three';
import { Vector3 } from 'three';
import { createTalkApp, BACKGROUND, PALETTE, RIM_RED, TWO_PI } from '../../talk/_shared/theme';
import { createDomainView } from '../../talk/_shared/domainView';
import { fitStage, newFitState } from '../../talk/_shared/layout';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { buildRevolutionMesh } from '../../src/render/mesh/revolveMesh';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { readHash, hashWriter, hashKeys } from '../../labs/_shared/state';
import { SURFACES, surfaceById, curvatureNote } from '../../labs/revolution-lab/surfaces';
import { FAMILIES_LIST, familyById, spaceName, embed } from '../../labs/revolution-lab/ambients';
import { createSlicePanel, type SliceChart } from '../../labs/revolution-lab/slice';
import {
  addBar, addDock, addStatus, chips, cluster, curvatureInk, driftUntilGrabbed, fmtK, installHouseStyle, label,
  lookFromUrl, playButton, range, select, sep,
} from '../_gallery/house';
import { createInset } from '../_gallery/inset';

// ── state ───────────────────────────────────────────────────────────────────

type LabState = {
  surface: string; family: string; k: number; p1: number; p2: number;
  sweep: number; rows: number; chart: string; animate: boolean;
};
const DEFAULTS: LabState = {
  surface: 'collar', family: 'spaceform', k: 1,
  p1: surfaceById('collar').p1?.value ?? 0, p2: surfaceById('collar').p2?.value ?? 0,
  sweep: 1, rows: 220, chart: 'fermi', animate: false,
};
const fromHash = hashKeys();
const state = readHash(DEFAULTS);
const pushHash = hashWriter(DEFAULTS);
{
  const spec = surfaceById(state.surface);
  if (!fromHash.has('p1') && spec.p1) state.p1 = spec.p1.value;
  if (!fromHash.has('p2') && spec.p2) state.p2 = spec.p2.value;
}

const K_MAX = 2; // the slider runs H ← E → S over k ∈ [−2, 2]
const NARROW = 760;
const isNarrow = (): boolean => window.innerWidth < NARROW;

// ── page ────────────────────────────────────────────────────────────────────

const LOOK = lookFromUrl();
installHouseStyle(LOOK);

const { app } = createTalkApp({ cameraDistance: 8 });
app.camera.position.set(0, 2.6, 7.6);
app.controls.target.set(0, 0, 0);
app.controls.update();
driftUntilGrabbed(app.controls, 0.5);

const revStage = new THREE.Group();
app.scene.add(revStage);
const revFit = newFitState();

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

const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 });
const rimLo = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
const rimHi = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
const ballMesh = new THREE.Mesh(
  new THREE.SphereGeometry(1, 48, 32),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.07, side: THREE.BackSide }),
);
const cylMesh = new THREE.Mesh(
  new THREE.BufferGeometry(),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.09, side: THREE.DoubleSide }),
);
revStage.add(axisMesh, rimLo, rimHi, ballMesh, cylMesh);

// The meridian, in its own small viewport (it does not swing when you orbit).
const inset = createInset({ css: '', width: 270, height: 220, background: BACKGROUND, title: 'Meridian', cameraDistance: 9 });
const slice = createSlicePanel();
inset.stage.add(slice.group);
const sliceFit = newFitState();
const chartChips = chips<SliceChart>(
  [{ value: 'fermi', label: 'Fermi' }, { value: 'conformal', label: 'Conformal' }, { value: 'embedded', label: 'Embedded' }],
  state.chart as SliceChart,
  (v) => { state.chart = v; commit(); },
);
inset.slot.appendChild(chartChips.el);

// The intrinsic domain, for the one surface that is literally a patch of the UHP.
const domain = createDomainView('uhp', { width: 300, height: 300 });
const domainCard = document.createElement('div');
domainCard.className = 'g-inset g-card';
const domainHead = document.createElement('div');
domainHead.className = 'g-inset-head';
domainHead.textContent = 'Intrinsic domain, upper half-plane';
domain.el.style.cssText = 'position:static;width:100%;pointer-events:none;padding:0 8px 6px;box-sizing:border-box';
domainCard.append(domainHead, domain.el);
document.body.appendChild(domainCard);

// ── controls: two pill bars and a status line, stacked bottom-centre ────────

const dock = addDock();
const status = addStatus(dock);
const upper = addBar(dock, true);
const bar = addBar(dock);

interface Preset { id: string; label: string; state: Partial<LabState> }
const PRESETS: Preset[] = [
  { id: '-', label: 'Examples', state: {} },
  { id: 'pseudo-h3', label: 'Pseudosphere in H³: all of it', state: { surface: 'pseudosphere', family: 'spaceform', k: -1 } },
  { id: 'tractricoid', label: 'Pseudosphere in E³: rim at u = 1', state: { surface: 'pseudosphere', family: 'spaceform', k: 0 } },
  { id: 'pseudo-s3', label: 'Pseudosphere in S³: rim at u = √2', state: { surface: 'pseudosphere', family: 'spaceform', k: 1, p1: 2.2 } },
  { id: 'collar', label: 'Collar in H³', state: { surface: 'collar', family: 'spaceform', k: -1, p1: 0.5, p2: 2.5 } },
  { id: 'collar-s3', label: 'Collar in S³: two rims', state: { surface: 'collar', family: 'spaceform', k: 1, p1: 0.5, p2: 2.5 } },
  { id: 'bowl', label: 'Meridian as an embedded bowl', state: { surface: 'collar', family: 'spaceform', k: -0.4, chart: 'embedded', p1: 0.5, p2: 1.6 } },
  { id: 'funnel', label: 'Black-hole optical funnel in E³', state: { surface: 'optical', family: 'spaceform', k: 0, p1: 0.1, p2: 12 } },
  { id: 'funnel-hyp', label: 'Optical funnel, hyperbolic', state: { surface: 'optical', family: 'spaceform', k: -1, p1: 0.25, p2: 12 } },
  { id: 'prod', label: 'Pseudosphere in H² × ℝ', state: { surface: 'pseudosphere', family: 'product', k: -1 } },
  { id: 'sphere-no', label: 'A sphere too big for S³', state: { surface: 'sphere', family: 'spaceform', k: 2, p1: 1.4 } },
  { id: 'vase', label: 'Rippled vase, sweeping k', state: { surface: 'vase', family: 'spaceform', k: 0, animate: true } },
];
const presetSel = select(PRESETS.map((p) => ({ value: p.id, label: p.label })), '-', (id) => {
  const p = PRESETS.find((x) => x.id === id);
  presetSel.value = '-';
  if (!p || p.id === '-') return;
  Object.assign(state, DEFAULTS, p.state);
  const spec = surfaceById(state.surface);
  if (p.state.p1 === undefined && spec.p1) state.p1 = spec.p1.value;
  if (p.state.p2 === undefined && spec.p2) state.p2 = spec.p2.value;
  syncControls();
  commit();
});

// the two per-surface knobs
const knobLabel = [label(''), label('')];
const knobRange = [0, 1].map((i) => range({ min: 0, max: 1, step: 0.01, value: 0, short: true }, (v) => {
  if (i === 0) state.p1 = v; else state.p2 = v;
  commit();
}));
const knobWrap = [0, 1].map((i) => {
  return cluster(knobLabel[i], knobRange[i]);
});
const knobSep = sep();
upper.append(presetSel, sep(), knobWrap[0], knobSep, knobWrap[1]);

const surfaceSel = select(SURFACES.map((s) => ({ value: s.id, label: s.label })), state.surface, (v) => {
  state.surface = v;
  const spec = surfaceById(v);
  if (spec.p1) state.p1 = spec.p1.value;
  if (spec.p2) state.p2 = spec.p2.value;
  syncControls();
  commit();
});
const familyChips = chips(
  FAMILIES_LIST.map((f) => ({ value: f.id, label: f.id === 'spaceform' ? 'M³(k)' : 'M²(k) × ℝ' })),
  familyById(state.family).id,
  (v) => { state.family = v; syncControls(); commit(); },
);
familyChips.el.title = 'Space form M³(k), or the product M²(k) × ℝ';
const kRange = range({ min: -K_MAX, max: K_MAX, step: 0.01, value: state.k }, (v) => {
  state.k = v;
  if (state.animate) { state.animate = false; play.set(false); }
  commit();
});
const kRead = label('', 'g-readout');
const play = playButton(state.animate, (on) => { state.animate = on; if (on) phase = Math.asin(Math.max(-1, Math.min(1, state.k / K_MAX))); commit(); });
bar.append(surfaceSel, sep(), familyChips.el, sep(), cluster(label('k'), kRange, kRead, play.el));

function syncControls(): void {
  const spec = surfaceById(state.surface);
  surfaceSel.value = spec.id;
  familyChips.set(familyById(state.family).id);
  kRange.value = String(state.k);
  play.set(state.animate);
  chartChips.set(state.chart as SliceChart);
  const knobs = [spec.p1, spec.p2];
  for (let i = 0; i < 2; i++) {
    const kb = knobs[i];
    knobWrap[i].style.display = kb ? 'inline-flex' : 'none';
    if (!kb) continue;
    knobLabel[i].textContent = kb.label;
    Object.assign(knobRange[i], { min: String(kb.min), max: String(kb.max), step: String(kb.step) });
    knobRange[i].value = String(i === 0 ? state.p1 : state.p2);
  }
  knobSep.style.display = spec.p1 && spec.p2 ? '' : 'none';
}

// ── build ───────────────────────────────────────────────────────────────────

const NV = 72;
const num = (x: number): string => x.toFixed(3).replace('-', '−');

const setTube = (mesh: THREE.Mesh, pts: Vector3[], radius: number): void => {
  mesh.geometry.dispose();
  if (pts.length < 2) { mesh.geometry = new THREE.BufferGeometry(); mesh.visible = false; return; }
  mesh.visible = true;
  mesh.geometry = buildTubeGeometry(pts, pts.map(() => radius), 12);
};

function rebuild(): void {
  const spec = surfaceById(state.surface);
  const fam = familyById(state.family);
  kRead.textContent = `${fmtK(state.k)}`;
  const result = embed({ family: fam.id, k: state.k, spec, p1: state.p1, p2: state.p2, rows: Math.max(24, Math.round(state.rows)) });
  const wantDomain = spec.uhpDomain;
  const spaceform = fam.id === 'spaceform';
  chartChips.el.style.display = spaceform ? '' : 'none';
  const where = `${spec.label.toLowerCase()} (${curvatureNote(spec, state.p1).replace('-', '−')}) in ${spaceName(fam, state.k)}`;

  if (!result.emb) {
    for (const m of [surf, axisMesh, rimLo, rimHi, ballMesh, cylMesh]) m.visible = false;
    slice.group.visible = false;
    inset.setVisible(false);
    domainCard.style.display = wantDomain && !isNarrow() ? '' : 'none';
    if (wantDomain) domain.setGeometry({ domain: null, uWindow: spec.window(state.p1, state.p2), color: PALETTE.slate, rimReal: false });
    const R = state.p1;
    status.textContent = spec.id === 'sphere' && state.k * R * R > 1
      ? `No ${where}: its equator, of radius ${R.toFixed(2)}, is wider than any circle about an axis here (at most 1/√k = ${(1 / Math.sqrt(state.k)).toFixed(2)}).`
      : `No ${where}: ${result.reason}.`;
    return;
  }

  const emb = result.emb;
  const ink = curvatureInk(state.k, 1);
  const rows = emb.us.length;
  const frac = Math.max(0.02, Math.min(1, state.sweep));

  buildRevolutionMesh(surf.geometry, rows, NV, (i, th) => emb.ring(i, th * frac), (i, th) => [i / (rows - 1), th * frac]);
  surf.visible = true;
  surfMat.color.copy(curvatureInk(state.k, 1, 0.45));

  if (emb.axis) setTube(axisMesh, emb.axis, 0.014);
  else axisMesh.visible = false;
  const circle = (i: number): Vector3[] => {
    const pts: Vector3[] = [];
    for (let j = 0; j <= NV; j++) pts.push(emb.ring(i, ((TWO_PI * j) / NV) * frac));
    return pts;
  };
  rimLo.visible = emb.rimFirst;
  if (emb.rimFirst) setTube(rimLo, circle(0), 0.026);
  rimHi.visible = emb.rimLast;
  if (emb.rimLast) setTube(rimHi, circle(rows - 1), 0.026);

  const box = new THREE.Box3().setFromObject(surf);
  const yLo = box.isEmpty() ? -1 : box.min.y;
  const yHi = box.isEmpty() ? 1 : box.max.y;
  const ch = emb.chrome;
  ballMesh.visible = ch.boundarySphere !== null;
  if (ch.boundarySphere) {
    ballMesh.scale.setScalar(ch.boundarySphere.radius);
    ballMesh.position.copy(ch.boundarySphere.center);
  }
  cylMesh.visible = ch.boundaryCylinder !== null;
  if (ch.boundaryCylinder) {
    cylMesh.geometry.dispose();
    cylMesh.geometry = new THREE.CylinderGeometry(ch.boundaryCylinder.radius, ch.boundaryCylinder.radius, Math.max(0.4, yHi - yLo + 0.6), 72, 1, true);
    cylMesh.position.y = 0.5 * (yLo + yHi);
  }

  // meridian inset
  inset.setVisible(true);
  slice.group.visible = true;
  const embedded = emb.meridianKind === 'bowl' && state.chart === 'embedded';
  slice.group.rotation.x = embedded ? -1.0 : 0;
  slice.update(emb, { color: ink, chart: state.chart as SliceChart, grid: true });
  inset.setTitle(emb.meridianKind !== 'bowl' ? 'Meridian, flat and isometric' : 'Meridian');

  domainCard.style.display = wantDomain && !isNarrow() ? '' : 'none';
  if (wantDomain) {
    domain.setGeometry({ domain: emb.domain, uWindow: spec.window(state.p1, state.p2), color: ink.getHex(), rimReal: emb.rimFirst || emb.rimLast });
    domain.setSweep(frac * TWO_PI);
  }

  layout();
  const rimText = emb.rimFirst && emb.rimLast
    ? `rims at u\u00a0=\u00a0${num(emb.domain.uMin)} and ${num(emb.domain.uMax)}`
    : emb.rimU !== null ? `rim at u\u00a0=\u00a0${num(emb.rimU)}` : 'the whole surface embeds';
  const W = where.charAt(0).toUpperCase() + where.slice(1);
  status.textContent = `${W}: ${rimText}.`;
}

function layout(): void {
  fitStage(revStage, surf, isNarrow() ? 1.9 : 3.1, revFit, 0.16, 0.8);
  fitStage(slice.group, slice.target, 4.0, sliceFit);
}

function relayout(): void {
  const narrow = isNarrow();
  const iw = narrow ? Math.min(168, window.innerWidth * 0.42) : 280;
  const ih = narrow ? 136 : 220;
  inset.setLayout({ css: narrow ? 'right:12px;top:16px' : 'right:28px;top:24px', width: iw, height: ih });
  domainCard.style.cssText = 'right:28px;top:300px;width:220px';
  revFit.init = false;
  sliceFit.init = false;
  // centre the stage a little left of the insets on a wide screen
  app.controls.target.set(narrow ? 0.25 : 0.35, narrow ? 0.45 : -0.15, 0);
}

let rebuildQueued = false;
function commit(): void {
  pushHash(state);
  if (rebuildQueued) return;
  rebuildQueued = true;
  requestAnimationFrame(() => { rebuildQueued = false; rebuild(); });
}

// ── run ─────────────────────────────────────────────────────────────────────

syncControls();
relayout();
window.addEventListener('resize', () => { relayout(); rebuild(); });
rebuild();

let phase = 0;
app.addAnimateCallback((_t, dt) => {
  inset.render();
  if (!state.animate) return;
  phase += dt * 0.3;
  state.k = K_MAX * Math.sin(phase);
  kRange.value = String(state.k);
  pushHash(state);
  rebuild();
});
app.start();
