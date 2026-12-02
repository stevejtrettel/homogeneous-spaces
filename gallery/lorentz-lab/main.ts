// Gallery build of labs/lorentz-lab: spacelike surfaces of revolution about a
// timelike axis, in anti-de Sitter ← Minkowski → de Sitter (or the ultrastatic
// M²(k) × ℝ_t), curvature on one slider, with the static/global chart switch for
// de Sitter. The lab's modules (surfaces, ambients, meridian) are reused unchanged;
// the chrome is the house style. State lives in the URL hash, as in the lab.

import * as THREE from 'three';
import { Vector3 } from 'three';
import { createTalkApp, BACKGROUND, PALETTE, RIM_RED, TWO_PI } from '../../talk/_shared/theme';
import { createDomainView } from '../../talk/_shared/domainView';
import { fitStage, newFitState } from '../../talk/_shared/layout';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { buildRevolutionMesh } from '../../src/render/mesh/revolveMesh';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { readHash, hashWriter, hashKeys } from '../../labs/_shared/state';
import { SURFACES, surfaceById, curvatureNote } from '../../labs/lorentz-lab/surfaces';
import { FAMILIES_LIST, familyById, spaceName, embed, horizonCrossing, type ChartId } from '../../labs/lorentz-lab/ambients';
import { createMeridianPanel } from '../../labs/lorentz-lab/meridian';
import {
  addBar, addDock, addStatus, chips, cluster, curvatureInk, driftUntilGrabbed, fmtK, installHouseStyle, label,
  lookFromUrl, oklchColor, playButton, range, select, sep,
} from '../_gallery/house';
import { createInset } from '../_gallery/inset';

// ── state ───────────────────────────────────────────────────────────────────

type LabState = {
  surface: string; family: string; chart: string; k: number; p1: number; p2: number;
  sweep: number; rows: number; cones: number; animate: boolean;
};
const DEFAULTS: LabState = {
  surface: 'pseudosphere', family: 'lorentz', chart: 'global', k: 1,
  p1: surfaceById('pseudosphere').p1?.value ?? 0, p2: surfaceById('pseudosphere').p2?.value ?? 0,
  sweep: 1, rows: 200, cones: 3, animate: false,
};
const fromHash = hashKeys();
const state = readHash(DEFAULTS);
const pushHash = hashWriter(DEFAULTS);
{
  const spec = surfaceById(state.surface);
  if (!fromHash.has('p1') && spec.p1) state.p1 = spec.p1.value;
  if (!fromHash.has('p2') && spec.p2) state.p2 = spec.p2.value;
}

const K_MAX = 2;
const NARROW = 760;
const isNarrow = (): boolean => window.innerWidth < NARROW;

// ── page ────────────────────────────────────────────────────────────────────

const LOOK = lookFromUrl();
installHouseStyle(LOOK);

const { app } = createTalkApp({ cameraDistance: 8 });
app.camera.position.set(0, 2.4, 7.6);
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

const axisMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.42 }));
const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.35, clearcoat: 1 });
const rimFirst = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
const rimLast = new THREE.Mesh(new THREE.BufferGeometry(), rimMat);
// horizon in amber, the real S² × ℝ_t edge in ochre, the ideal boundary in grey
const AMBER = oklchColor(0.7, 0.16, 62);
const horizonMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.14, side: THREE.DoubleSide }));
const crossingRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: oklchColor(0.66, 0.17, 58), roughness: 0.3, clearcoat: 1 }));
const edgeMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: oklchColor(0.74, 0.14, 85), transparent: true, opacity: 0.18, side: THREE.DoubleSide }));
const boundaryMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.09, side: THREE.DoubleSide }));
revStage.add(axisMesh, rimFirst, rimLast, horizonMesh, crossingRing, edgeMesh, boundaryMesh);

const inset = createInset({ css: '', width: 270, height: 230, background: BACKGROUND, title: 'Meridian', cameraDistance: 9 });
const meridian = createMeridianPanel();
inset.stage.add(meridian.group);
const meridianFit = newFitState();

const domain = createDomainView('uhp', { width: 300, height: 300 });
const domainCard = document.createElement('div');
domainCard.className = 'g-inset g-card';
const domainHead = document.createElement('div');
domainHead.className = 'g-inset-head';
domainHead.textContent = 'Intrinsic domain, upper half-plane';
domain.el.style.cssText = 'position:static;width:100%;pointer-events:none;padding:0 8px 6px;box-sizing:border-box';
domainCard.append(domainHead, domain.el);
document.body.appendChild(domainCard);

// ── controls ────────────────────────────────────────────────────────────────

const dock = addDock();
const status = addStatus(dock);
const upper = addBar(dock, true);
const bar = addBar(dock);

interface Preset { id: string; label: string; state: Partial<LabState> }
const PRESETS: Preset[] = [
  { id: '-', label: 'Examples', state: {} },
  { id: 'ds-cross', label: 'Pseudosphere in dS₃, global: it crosses', state: { surface: 'pseudosphere', family: 'lorentz', k: 1, chart: 'global' } },
  { id: 'ds-static', label: 'Pseudosphere in dS₃, static: it walls off', state: { surface: 'pseudosphere', family: 'lorentz', k: 1, chart: 'static' } },
  { id: 'hyperboloid', label: 'H² as the Minkowski hyperboloid', state: { surface: 'hyperbolic', family: 'lorentz', k: 0, p1: 1, p2: 2 } },
  { id: 'h2-ds', label: 'H² in de Sitter, across the horizon', state: { surface: 'hyperbolic', family: 'lorentz', k: 1, chart: 'global', p1: 1, p2: 2 } },
  { id: 'ads-none', label: 'AdS₃ at k = −1: nothing embeds', state: { surface: 'pseudosphere', family: 'lorentz', k: -1 } },
  { id: 'ads-ok', label: 'AdS₃, gentler: it just fits', state: { surface: 'pseudosphere', family: 'lorentz', k: -0.4 } },
  { id: 'einstein', label: 'Einstein universe: a real edge', state: { surface: 'pseudosphere', family: 'producttime', k: 1 } },
  { id: 'cone', label: 'Spacelike cone in Minkowski', state: { surface: 'cone', family: 'lorentz', k: 0, p1: 1.6, p2: 2 } },
  { id: 'sphere-no', label: 'A round sphere cannot fit in Minkowski', state: { surface: 'sphere', family: 'lorentz', k: 0, p1: 0.8 } },
  { id: 'sphere-ds', label: '…but it is a de Sitter spatial slice', state: { surface: 'sphere', family: 'lorentz', k: 2, p1: 0.8 } },
  { id: 'collar', label: 'Collar, away from its waist', state: { surface: 'collar', family: 'lorentz', k: 0, p1: 0.45, p2: 2.5 } },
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

const knobLabel = [label(''), label('')];
const knobRange = [0, 1].map((i) => range({ min: 0, max: 1, step: 0.01, value: 0, short: true }, (v) => {
  if (i === 0) state.p1 = v; else state.p2 = v;
  commit();
}));
const knobWrap = [0, 1].map((i) => cluster(knobLabel[i], knobRange[i]));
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
  FAMILIES_LIST.map((f) => ({ value: f.id, label: f.id === 'lorentz' ? 'M³₁(k)' : 'M²(k) × ℝₜ' })),
  familyById(state.family).id,
  (v) => { state.family = v; syncControls(); commit(); },
);
familyChips.el.title = 'Lorentzian space form M³₁(k), or the ultrastatic product M²(k) × ℝₜ';
const chartChips = chips<ChartId>(
  [{ value: 'global', label: 'Global' }, { value: 'static', label: 'Static' }],
  state.chart as ChartId,
  (v) => { state.chart = v; commit(); },
);
chartChips.el.title = 'Chart of de Sitter space: the global chart, or the static patch of the observer on the axis';
const kRange = range({ min: -K_MAX, max: K_MAX, step: 0.01, value: state.k }, (v) => {
  state.k = v;
  if (state.animate) { state.animate = false; play.set(false); }
  commit();
});
const kRead = label('', 'g-readout');
const play = playButton(state.animate, (on) => { state.animate = on; if (on) phase = Math.asin(Math.max(-1, Math.min(1, state.k / K_MAX))); commit(); });
bar.append(surfaceSel, sep(), familyChips.el, sep(), chartChips.el, sep(), cluster(label('k'), kRange, kRead, play.el));

function syncControls(): void {
  const spec = surfaceById(state.surface);
  const fam = familyById(state.family);
  surfaceSel.value = spec.id;
  familyChips.set(fam.id);
  chartChips.set(state.chart as ChartId);
  kRange.value = String(state.k);
  play.set(state.animate);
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
  const chart = (fam.charts ? state.chart : 'global') as ChartId;
  kRead.textContent = fmtK(state.k);
  // the chart choice only means something in de Sitter
  const dS = fam.charts && state.k > 0.02;
  chartChips.enable('static', dS);
  chartChips.enable('global', dS);
  const result = embed({ family: fam.id, chart, k: state.k, spec, p1: state.p1, p2: state.p2, rows: Math.max(24, Math.round(state.rows)) });
  const wantDomain = spec.uhpDomain && !isNarrow();
  const chartWord = fam.charts && state.k > 0.02 ? `, ${chart} chart` : '';
  const where = `${spec.label.toLowerCase()} (${curvatureNote(spec, state.p1).replace('-', '−')}) in ${spaceName(fam, state.k)}${chartWord}`;

  if (!result.emb) {
    for (const m of [surf, axisMesh, rimFirst, rimLast, horizonMesh, crossingRing, edgeMesh, boundaryMesh]) m.visible = false;
    meridian.group.visible = false;
    inset.setVisible(false);
    domainCard.style.display = wantDomain ? '' : 'none';
    if (wantDomain) domain.setGeometry({ domain: null, uWindow: spec.window(state.p1, state.p2), color: PALETTE.slate, rimReal: false });
    status.textContent = `No ${where}: ${result.reason}.`;
    return;
  }

  const emb = result.emb;
  const ink = curvatureInk(state.k, 1);
  const rows = emb.us.length;
  const frac = Math.max(0.02, Math.min(1, state.sweep));

  buildRevolutionMesh(surf.geometry, rows, NV, (i, th) => emb.ring(i, th * frac), (i, th) => [i / (rows - 1), th * frac]);
  surf.visible = true;
  surfMat.color.copy(curvatureInk(state.k, 1, 0.45));

  if (emb.axis) setTube(axisMesh, emb.axis, 0.012);
  else axisMesh.visible = false;
  const circleAt = (radius: number, y: number): Vector3[] => {
    const pts: Vector3[] = [];
    for (let j = 0; j <= NV; j++) { const th = ((TWO_PI * j) / NV) * frac; pts.push(new Vector3(radius * Math.cos(th), y, radius * Math.sin(th))); }
    return pts;
  };
  const rowCircle = (i: number): Vector3[] => {
    const pts: Vector3[] = [];
    for (let j = 0; j <= NV; j++) pts.push(emb.ring(i, ((TWO_PI * j) / NV) * frac));
    return pts;
  };
  rimFirst.visible = emb.rimFirst;
  if (emb.rimFirst) setTube(rimFirst, rowCircle(0), 0.026);
  rimLast.visible = emb.rimLast;
  if (emb.rimLast) setTube(rimLast, rowCircle(rows - 1), 0.026);

  const box = new THREE.Box3().setFromObject(surf);
  const yLo = box.isEmpty() ? -1 : box.min.y;
  const yHi = box.isEmpty() ? 1 : box.max.y;
  const openCyl = (mesh: THREE.Mesh, radius: number): void => {
    mesh.geometry.dispose();
    mesh.geometry = new THREE.CylinderGeometry(radius, radius, Math.max(0.4, yHi - yLo + 0.6), 72, 1, true);
    mesh.position.y = 0.5 * (yLo + yHi);
  };
  const ch = emb.chrome;
  horizonMesh.visible = ch.horizonRadius !== null;
  if (ch.horizonRadius !== null) openCyl(horizonMesh, ch.horizonRadius);
  edgeMesh.visible = ch.equatorRadius !== null;
  if (ch.equatorRadius !== null) openCyl(edgeMesh, ch.equatorRadius);
  boundaryMesh.visible = ch.boundaryRadius !== null;
  if (ch.boundaryRadius !== null) openCyl(boundaryMesh, ch.boundaryRadius);
  const yCross = horizonCrossing(emb);
  crossingRing.visible = yCross !== null && ch.horizonRadius !== null;
  if (yCross !== null && ch.horizonRadius !== null) setTube(crossingRing, circleAt(ch.horizonRadius, yCross), 0.022);

  inset.setVisible(true);
  meridian.group.visible = true;
  meridian.update(emb, { color: ink, grid: true, cones: emb.coneSlope ? Math.round(state.cones) : 0 });
  inset.setTitle(!fam.charts ? 'Meridian, ultrastatic' : chart === 'static' ? 'Meridian, static chart' : 'Meridian, global chart');

  domainCard.style.display = wantDomain ? '' : 'none';
  if (wantDomain) {
    domain.setGeometry({
      domain: emb.domain, uWindow: spec.window(state.p1, state.p2), color: ink.getHex(),
      rimReal: emb.rimFirst || emb.rimLast, rimAtTop: true, lowerEdgeReal: emb.rimLast,
    });
    domain.setSweep(frac * TWO_PI);
  }

  layout();
  const rimText = emb.rimFirst && emb.rimLast
    ? `rims at u\u00a0=\u00a0${num(emb.domain.uMin)} and ${num(emb.domain.uMax)}`
    : emb.rimU !== null ? `null rim at u\u00a0=\u00a0${num(emb.rimU)}` : 'no rim';
  const crossing = crossingRing.visible ? '; it crosses the horizon (amber ring)' : '';
  const W = where.charAt(0).toUpperCase() + where.slice(1);
  status.textContent = `${W}: ${rimText}${crossing}.`;
}

function layout(): void {
  fitStage(revStage, surf, isNarrow() ? 1.9 : 3.1, revFit, 0.16, 0.85);
  fitStage(meridian.group, meridian.target, 4.0, meridianFit);
}

function relayout(): void {
  const narrow = isNarrow();
  const iw = narrow ? Math.min(176, window.innerWidth * 0.44) : 280;
  const ih = narrow ? 140 : 230;
  inset.setLayout({ css: narrow ? 'right:12px;top:16px' : 'right:28px;top:24px', width: iw, height: ih });
  domainCard.style.cssText = 'right:28px;top:310px;width:220px';
  revFit.init = false;
  meridianFit.init = false;
  app.controls.target.set(narrow ? 0.25 : 0.35, narrow ? 0.45 : -0.15, 0);
}

let rebuildQueued = false;
function commit(): void {
  pushHash(state);
  if (rebuildQueued) return;
  rebuildQueued = true;
  requestAnimationFrame(() => { rebuildQueued = false; rebuild(); });
}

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
