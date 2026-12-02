// The MERIDIAN panel: the vertical cross-section through the revolution axis, with
// the generating curve lying in it.
//
// This is the half of the picture that explains the other half. The swept surface
// shows you WHAT you get; the meridian shows you WHY — the profile is a curve in a
// 2D geometry, and it is that geometry (not the surface) that decides where the
// curve must stop.
//
// The meridian plane genuinely differs between the two families, so there are three
// charts, and which are on offer depends on which family you are in:
//
//   'fermi' (default, always available) — the profile (r, h) plotted as plain Cartesian
//            coordinates: r out from the axis, h along it. For the product family this IS
//            the meridian metric (V ≡ 1), so the picture is isometric. For a space form
//            it is not — but it is exactly the coordinate
//            system the embedder solves in (r = W⁻¹(b), h′ = √(a²−r′²)/V), so the shape
//            of the profile, its rim, and its slope read directly at any scale.
//   'conformal' (space forms) — the unified conformal chart of the meridian plane
//            SpaceForm2(k): Poincaré disk for k<0, plane at k=0, stereographic sphere
//            for k>0. Bounded and angle-true. Honest about where the ideal boundary is —
//            and honest that a profile running out to it crowds into a sliver.
//   'embedded' (space forms) — the geodesic-POLAR embedding: a hyperbolic bowl that
//            flattens to a plane and closes into a dome. Circle circumferences are exact
//            (2π·sn_k), so the shape is the honest one; but for k<0 the bowl deepens like
//            cosh, and a far-reaching profile ends up buried inside the cup. The most
//            revealing view for small |k| and short profiles.

import * as THREE from 'three';
import { Vector3 } from 'three';
import { SpaceForm2 } from '../../src/geometry/SpaceForm2';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { snk } from '../../src/math/curvatureTrig';
import { tangentFrame } from '../../src/geometry/frames';
import { fermiSetup, fermiPoint } from '../../src/constructions';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { PALETTE, RIM_RED, WHITE } from '../../talk/_shared/theme';
import type { Embedding } from './ambients';

const TWO_PI = 2 * Math.PI;

/**
 * A round metric spacing (1, 2 or 5 times a power of ten) giving roughly six grid lines
 * across `extent`. The panel is re-framed constantly as you drive the lab, so a fixed
 * spacing is either invisible or a solid block; this keeps the grid readable at every
 * scale while every line stays at a genuine round coordinate value.
 */
function niceStep(extent: number): number {
  const raw = Math.max(1e-6, extent) / 6;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
}

/** Height of the geodesic-polar embedding at geodesic distance s (∫√|1−cs_k²|). */
function heightK(k: number, s: number): number {
  if (Math.abs(k) < 1e-9) return 0;
  if (k > 0) { const w = Math.sqrt(k); return (1 - Math.cos(w * s)) / w; }
  const w = Math.sqrt(-k); return (Math.cosh(w * s) - 1) / w;
}

/** How to draw the meridian. 'conformal'/'embedded' need a curved ('bowl') meridian. */
export type SliceChart = 'fermi' | 'conformal' | 'embedded';

export interface SliceOptions {
  color: THREE.Color;
  chart: SliceChart;
  grid: boolean;
}

export interface SlicePanel {
  group: THREE.Group;
  /** The backing mesh alone — what the framing code should measure. */
  target: THREE.Object3D;
  update(emb: Embedding, o: SliceOptions): void;
  dispose(): void;
}

/**
 * How much of the meridian the panel draws, as a multiple of the surface's widest
 * radius. A cusp runs for ever along the axis (the pseudosphere reaches u ~ 10²,
 * h ~ ln u), and fitting THAT into the panel shrinks the interesting part — the flare
 * and the rim — to a hairline. So the panel shows a window around the widest parallel;
 * the swept-surface panel still shows the whole thing.
 */
const SLICE_SPAN = 1.9;

/** Indices of the meridian points the panel should draw (a window about the widest). */
function clipMeridian(m: Array<{ x: number; y: number }>): number[] {
  let rMax = 0, at = 0;
  for (let i = 0; i < m.length; i++) if (m[i].x > rMax) { rMax = m[i].x; at = i; }
  const half = SLICE_SPAN * Math.max(rMax, 1e-3);
  const keep: number[] = [];
  for (let i = 0; i < m.length; i++) if (Math.abs(m[i].y - m[at].y) <= half) keep.push(i);
  return keep.length >= 2 ? keep : m.map((_v, i) => i);
}

export function createSlicePanel(): SlicePanel {
  const group = new THREE.Group();

  // The grid coordinate is written into `param` already divided by the step, so the
  // shader spacing is a fixed 1 and the step itself can change every frame.
  const bowlMat = makeGridMaterial({
    base: PALETTE.surface,
    opacity: 1,
    axes: [
      { along: 'u', spacing: 1, color: PALETTE.slateDark, width: 1.2 }, // geodesic circles
      { along: 'v', spacing: Math.PI / 12, color: PALETTE.slate, width: 1.1 }, // radial spokes
    ],
  });
  const flatMat = makeGridMaterial({
    base: PALETTE.surface,
    opacity: 1,
    axes: [
      { along: 'u', spacing: 1, color: PALETTE.slateDark, width: 1.2 },
      { along: 'v', spacing: 1, color: PALETTE.slate, width: 1.1 },
    ],
  });
  bowlMat.side = flatMat.side = THREE.DoubleSide;
  const back = new THREE.Mesh(new THREE.BufferGeometry(), bowlMat);
  group.add(back);

  const curveMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.35, clearcoat: 1 });
  const curve = new THREE.Mesh(new THREE.BufferGeometry(), curveMat);
  group.add(curve);

  const axis = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }),
  );
  group.add(axis);

  const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.3, clearcoat: 1 });
  const rimLo = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), rimMat);
  const rimHi = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), rimMat);
  group.add(rimLo, rimHi);

  // The ideal boundary of the conformal chart (k < 0): the circle the whole hyperbolic
  // plane crowds up against. Without it the disk chart looks like an arbitrary crop.
  const ideal = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ color: PALETTE.slate }),
  );
  group.add(ideal);

  const setTube = (mesh: THREE.Mesh, pts: Vector3[], radius: number): void => {
    mesh.geometry.dispose();
    if (pts.length < 2) { mesh.geometry = new THREE.BufferGeometry(); mesh.visible = false; return; }
    mesh.visible = true;
    mesh.geometry = buildTubeGeometry(pts, pts.map(() => radius), 10);
  };

  function update(emb: Embedding, o: SliceOptions): void {
    bowlMat.color.copy(o.color).lerp(WHITE, 0.55);
    flatMat.color.copy(o.color).lerp(WHITE, 0.55);
    curveMat.color.copy(o.color).lerp(new THREE.Color(0x000000), 0.35);
    back.visible = o.grid;

    if (emb.meridianKind !== 'bowl' || o.chart === 'fermi') updateFermi(emb, o);
    else if (o.chart === 'embedded') updateBowl(emb, o);
    else updateConformal(emb, o);
  }


  // --- the unified conformal chart (Poincaré disk / plane / stereographic sphere) ---
  function updateConformal(emb: Embedding, _o: SliceOptions): void {
    back.material = flatMat; // Fermi (h, r) lines, drawn through the conformal chart
    const k = emb.sliceK;
    const G = new SpaceForm2(k);
    const model = new SpaceFormDisk(G);
    const p0 = G.origin();
    const [, axisDir] = tangentFrame(G, p0);
    const setup = fermiSetup(G, p0, axisDir);
    const at = (h: number, r: number): Vector3 => model.project(fermiPoint(G, p0, setup, h, r));

    // The chart is bounded, so the whole meridian fits — no window needed. Only the
    // backing region has to be chosen, and it just wraps the curve.
    const m = emb.meridian;
    let rMax = 0.2, hLo = Infinity, hHi = -Infinity;
    for (const q of m) { rMax = Math.max(rMax, q.x); hLo = Math.min(hLo, q.y); hHi = Math.max(hHi, q.y); }
    let rCap = rMax * 1.18;
    let hA = hLo - 0.12 * (hHi - hLo) - 0.1;
    let hB = hHi + 0.12 * (hHi - hLo) + 0.1;
    // Stereographic projection blows up at the antipode, so for k > 0 shrink the drawn
    // region until its far corners stay well inside it.
    if (k > 1e-4) {
      const dSafe = (0.85 * Math.PI) / Math.sqrt(k);
      for (let it = 0; it < 6; it++) {
        let dMax = 0;
        for (const [h, r] of [[hA, rCap], [hB, rCap], [hA, 0], [hB, 0]] as Array<[number, number]>) {
          dMax = Math.max(dMax, G.distance(p0, fermiPoint(G, p0, setup, h, r)));
        }
        if (dMax <= dSafe) break;
        const f = dSafe / dMax;
        rCap *= f; hA *= f; hB *= f;
      }
    }

    const NH = 44, NR = 32;
    const step = niceStep(Math.max(rCap, hB - hA));
    const pos: number[] = [], par: number[] = [], idx: number[] = [];
    for (let i = 0; i <= NH; i++) {
      const h = hA + ((hB - hA) * i) / NH;
      for (let j = 0; j <= NR; j++) {
        const r = (rCap * j) / NR;
        const y = at(h, r);
        pos.push(y.x, y.y, 0); par.push(h / step, r / step);
      }
    }
    const stride = NR + 1;
    for (let i = 0; i < NH; i++) for (let j = 0; j < NR; j++) {
      const a = i * stride + j, b = (i + 1) * stride + j, c = a + 1, d = b + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = back.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
    g.setIndex(idx); g.computeVertexNormals();

    // A reference width taken from the drawn chart, so line weights survive framing.
    const cornerA = at(hA, rCap), cornerB = at(hB, 0);
    const w = Math.max(0.3, Math.max(Math.abs(cornerA.x - cornerB.x), Math.abs(cornerA.y - cornerB.y)));

    const lift = (v: Vector3, dz: number): Vector3 => new Vector3(v.x, v.y, dz);
    setTube(curve, m.map((q) => lift(at(q.y, q.x), 0.01 * w)), 0.018 * w);
    const ax: Vector3[] = [];
    for (let i = 0; i <= 60; i++) ax.push(lift(at(hA + ((hB - hA) * i) / 60, 0), 0.01 * w));
    setTube(axis, ax, 0.012 * w);

    const keepAll = m.map((_q, i) => i);
    placeRims(emb, keepAll, (j) => lift(at(m[j].y, m[j].x), 0.02 * w), 0.04 * w);

    ideal.visible = k < -1e-4;
    if (ideal.visible) {
      const R = 2 / Math.sqrt(-k);
      const pts: Vector3[] = [];
      for (let j = 0; j <= 120; j++) {
        const t = (TWO_PI * j) / 120;
        pts.push(new Vector3(R * Math.cos(t), R * Math.sin(t), 0));
      }
      setTube(ideal, pts, 0.008 * w);
    }
  }

  // --- the geodesic-polar bowl / plane / dome ---------------------------------
  function updateBowl(emb: Embedding, _o: SliceOptions): void {
    back.material = bowlMat; // geodesic circles + radial spokes
    const k = emb.sliceK;
    const G = new SpaceForm2(k);
    const p0 = G.origin();
    const [, axisDir] = tangentFrame(G, p0);
    const setup = fermiSetup(G, p0, axisDir);

    // The meridian carries (r = distance from axis, h = along axis); Fermi coordinates
    // about the axis geodesic put it back into the 2D geometry as an honest point.
    const keep = clipMeridian(emb.meridian);
    const pts2 = keep.map((i) => fermiPoint(G, p0, setup, emb.meridian[i].y, emb.meridian[i].x));

    let sNeed = 0.4;
    for (const P of pts2) sNeed = Math.max(sNeed, G.distance(p0, P));
    let sMax = sNeed * 1.12;
    if (k > 1e-4) sMax = Math.min(sMax, 0.985 * Math.PI / Math.sqrt(k));
    // Tubes and markers are sized against the drawn bowl, not in absolute units, so a
    // huge hyperbolic bowl and a small spherical dome read the same after framing.
    const w = Math.max(0.3, snk(k, sMax));

    const mid = heightK(k, sMax) * 0.5;
    const emb3 = (s: number, phi: number): Vector3 =>
      new Vector3(snk(k, s) * Math.cos(phi), heightK(k, s) - mid, snk(k, s) * Math.sin(phi));
    const embP = (P: Vector3): Vector3 => emb3(G.distance(p0, P), Math.atan2(P.z, P.y));

    // The bowl, in polar (s, φ).
    const ST = 40, PT = 60;
    const step = niceStep(sMax);
    const pos: number[] = [], par: number[] = [], idx: number[] = [];
    for (let i = 0; i <= ST; i++) {
      const s = (sMax * i) / ST;
      for (let j = 0; j <= PT; j++) {
        const phi = (TWO_PI * j) / PT;
        const y = emb3(s, phi);
        pos.push(y.x, y.y, y.z); par.push(s / step, phi);
      }
    }
    const stride = PT + 1;
    for (let i = 0; i < ST; i++) for (let j = 0; j < PT; j++) {
      const a = i * stride + j, b = (i + 1) * stride + j, c = a + 1, d = b + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = back.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
    g.setIndex(idx); g.computeVertexNormals();

    const onBowl = pts2.filter((P) => G.distance(p0, P) <= sMax).map(embP);
    setTube(curve, onBowl, 0.03 * w);

    // The axis geodesic (r = 0), a meridian line of the bowl.
    const ax: Vector3[] = [];
    for (let i = 0; i <= 80; i++) {
      const s = -sMax + (2 * sMax * i) / 80;
      ax.push(embP(G.exp(p0, axisDir.clone().multiplyScalar(s))));
    }
    setTube(axis, ax, 0.012 * w);

    // A rim is only marked when its row survived the clip.
    placeRims(emb, keep, (j) => embP(pts2[j]), 0.045 * w);
    ideal.visible = false;
  }

  // --- Fermi coordinates: (r out from the axis, h along it) on a flat half-plane ---
  function updateFermi(emb: Embedding, _o: SliceOptions): void {
    back.material = flatMat; // a square (r, h) grid — this chart is Cartesian
    const keep = clipMeridian(emb.meridian);
    const m = keep.map((i) => emb.meridian[i]);
    let xMax = 0.4, yLo = Infinity, yHi = -Infinity;
    for (const p of m) { xMax = Math.max(xMax, p.x); yLo = Math.min(yLo, p.y); yHi = Math.max(yHi, p.y); }
    const pad = 0.15 * Math.max(xMax, yHi - yLo);
    const x1 = xMax + pad, y0 = yLo - pad, y1 = yHi + pad;
    const w = Math.max(0.3, x1); // reference width, so line weights survive framing

    const NX = 40, NY = 40;
    const step = niceStep(Math.max(x1, y1 - y0));
    const pos: number[] = [], par: number[] = [], idx: number[] = [];
    for (let i = 0; i <= NY; i++) {
      const y = y0 + ((y1 - y0) * i) / NY;
      for (let j = 0; j <= NX; j++) {
        const x = (x1 * j) / NX;
        pos.push(x, y, 0); par.push(y / step, x / step);
      }
    }
    const stride = NX + 1;
    for (let i = 0; i < NY; i++) for (let j = 0; j < NX; j++) {
      const a = i * stride + j, b = (i + 1) * stride + j, c = a + 1, d = b + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = back.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
    g.setIndex(idx); g.computeVertexNormals();

    setTube(curve, m.map((p) => new Vector3(p.x, p.y, 0.01 * w)), 0.028 * w);
    setTube(axis, [new Vector3(0, y0, 0.01 * w), new Vector3(0, y1, 0.01 * w)], 0.012 * w);

    placeRims(emb, keep, (j) => new Vector3(m[j].x, m[j].y, 0.02 * w), 0.042 * w);

  }

  /** Mark a hard rim only when its row is inside the drawn window. */
  function placeRims(emb: Embedding, keep: number[], at: (j: number) => Vector3, radius: number): void {
    const last = emb.us.length - 1;
    const lo = keep.indexOf(0);
    const hi = keep.indexOf(last);
    rimLo.visible = emb.rimFirst && lo >= 0;
    if (rimLo.visible) { rimLo.position.copy(at(lo)); rimLo.scale.setScalar(radius); }
    rimHi.visible = emb.rimLast && hi >= 0;
    if (rimHi.visible) { rimHi.position.copy(at(hi)); rimHi.scale.setScalar(radius); }
  }

  return {
    group,
    target: back,
    update,
    dispose(): void {
      group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      bowlMat.dispose(); flatMat.dispose(); curveMat.dispose(); rimMat.dispose();
    },
  };
}
