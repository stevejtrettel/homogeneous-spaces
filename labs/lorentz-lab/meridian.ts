// The MERIDIAN panel for the Lorentzian lab: the cross-section through the timelike axis,
// with the generating curve lying in it.
//
// Always flat, never a curved embedding. In the Riemannian lab the meridian plane could be
// drawn as a bowl because it was an honest 2D Riemannian geometry; here it is a piece of a
// SPACETIME, and there is no isometric picture of a Lorentzian plane in Euclidean 3-space.
// Drawing one anyway would put the light cones at the wrong angles, which is the one thing
// this panel exists to get right.
//
// So: a flat (radius, time) chart, with the causal structure drawn in explicitly —
//
//   · LIGHT CONES along the curve, at the chart's own slope dy/dx = V_SCALE / V(r).
//     Ultrastatic: V ≡ 1, so they are honest 45° cones everywhere. Static chart of dS:
//     V = cos(r/ρ) → 0 at the horizon, so the cones flatten out and close up against it —
//     which is exactly why a curve can never reach it in this chart.
//   · the HORIZON, where the surface crosses out of the static patch (gold).
//   · the RIM, where the meridian goes null and the surface must stop (red).
//
// The curve staying OUTSIDE the cones is what makes it spacelike, and what makes the
// swept surface an ordinary Riemannian surface inside the spacetime.

import * as THREE from 'three';
import { Vector3 } from 'three';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { PALETTE, RIM_RED, WHITE } from '../../talk/_shared/theme';
import type { Embedding } from './ambients';

/**
 * A round metric spacing (1, 2 or 5 times a power of ten) giving roughly six grid lines
 * across `extent` — the panel is re-framed constantly, so a fixed spacing is either
 * invisible or a solid block.
 */
function niceStep(extent: number): number {
  const raw = Math.max(1e-6, extent) / 6;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
}

export interface MeridianOptions {
  color: THREE.Color;
  grid: boolean;
  /** How many light cones to trace along the curve (0 = none). */
  cones: number;
}

export interface MeridianPanel {
  group: THREE.Group;
  /** The backing alone — what the framing code should measure. */
  target: THREE.Object3D;
  update(emb: Embedding, o: MeridianOptions): void;
  dispose(): void;
}

export function createMeridianPanel(): MeridianPanel {
  const group = new THREE.Group();

  const backMat = makeGridMaterial({
    base: PALETTE.surface,
    opacity: 1,
    axes: [
      { along: 'u', spacing: 1, color: PALETTE.slateDark, width: 1.2 }, // constant time
      { along: 'v', spacing: 1, color: PALETTE.slate, width: 1.1 }, // constant radius
    ],
  });
  backMat.side = THREE.DoubleSide;
  const back = new THREE.Mesh(new THREE.BufferGeometry(), backMat);
  group.add(back);

  const curveMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.35, clearcoat: 1 });
  const curve = new THREE.Mesh(new THREE.BufferGeometry(), curveMat);
  const axis = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
  const cones = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.yellow }));
  const horizon = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PALETTE.orange }));
  group.add(curve, axis, cones, horizon);

  const rimMat = new THREE.MeshPhysicalMaterial({ color: RIM_RED, roughness: 0.3, clearcoat: 1 });
  const rimA = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), rimMat);
  const rimB = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), rimMat);
  group.add(rimA, rimB);

  const setTube = (mesh: THREE.Mesh, pts: Vector3[], radius: number): void => {
    mesh.geometry.dispose();
    if (pts.length < 2) { mesh.geometry = new THREE.BufferGeometry(); mesh.visible = false; return; }
    mesh.visible = true;
    mesh.geometry = buildTubeGeometry(pts, pts.map(() => radius), 10);
  };

  function update(emb: Embedding, o: MeridianOptions): void {
    backMat.color.copy(o.color).lerp(WHITE, 0.55);
    curveMat.color.copy(o.color).lerp(new THREE.Color(0x000000), 0.35);
    back.visible = o.grid;

    const m = emb.meridian;
    let xMax = 0.4, yLo = Infinity, yHi = -Infinity;
    for (const p of m) { xMax = Math.max(xMax, p.x); yLo = Math.min(yLo, p.y); yHi = Math.max(yHi, p.y); }
    // The horizon is part of the picture even when the curve stops short of it — that IS
    // the point in the static chart — so the backing has to reach it.
    if (emb.chrome.horizonRadius !== null) xMax = Math.max(xMax, emb.chrome.horizonRadius);
    const pad = 0.14 * Math.max(xMax, yHi - yLo);
    const x1 = xMax + pad, y0 = yLo - pad, y1 = yHi + pad;
    const w = Math.max(0.3, Math.max(x1, y1 - y0)); // reference size, so weights survive framing

    // The backing: the meridian HALF-plane, r ≥ 0.
    const NX = 40, NY = 40;
    const step = niceStep(w);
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

    const lift = (x: number, y: number, dz: number): Vector3 => new Vector3(x, y, dz * w);
    setTube(curve, m.map((p) => lift(p.x, p.y, 0.012)), 0.026 * w);
    setTube(axis, [lift(0, y0, 0.012), lift(0, y1, 0.012)], 0.014 * w);

    rimA.visible = emb.rimFirst;
    if (emb.rimFirst) { rimA.position.copy(lift(m[0].x, m[0].y, 0.022)); rimA.scale.setScalar(0.042 * w); }
    rimB.visible = emb.rimLast;
    if (emb.rimLast) {
      const last = m[m.length - 1];
      rimB.position.copy(lift(last.x, last.y, 0.022)); rimB.scale.setScalar(0.042 * w);
    }

    // Light cones, traced along the curve at the chart's own null slope.
    cones.visible = o.cones > 0 && emb.coneSlope !== null && m.length > 4;
    if (cones.visible && emb.coneSlope) {
      const L = 0.16 * w;
      const arms: THREE.BufferGeometry[] = [];
      for (let c = 0; c < o.cones; c++) {
        const p = m[Math.round(((c + 0.5) / o.cones) * (m.length - 1))];
        const slope = emb.coneSlope(p.x);
        // Unit-ish step along each null direction: dx = 1, dy = ±slope, normalised so
        // every cone is drawn the same size regardless of how open it is.
        const n = Math.hypot(1, slope);
        const dx = L / n, dy = (L * slope) / n;
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as Array<[number, number]>) {
          arms.push(buildTubeGeometry(
            [lift(p.x, p.y, 0.02), lift(p.x + sx * dx, p.y + sy * dy, 0.02)],
            [0.009 * w, 0.009 * w], 8,
          ));
        }
      }
      cones.geometry.dispose();
      cones.geometry = mergeGeometries(arms);
    }

    horizon.visible = emb.chrome.horizonRadius !== null && emb.chrome.horizonRadius <= x1;
    if (horizon.visible && emb.chrome.horizonRadius !== null) {
      const hx = emb.chrome.horizonRadius;
      setTube(horizon, [lift(hx, y0, 0.018), lift(hx, y1, 0.018)], 0.014 * w);
    }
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
      backMat.dispose(); curveMat.dispose(); rimMat.dispose();
    },
  };
}

/** Concatenate the small cone-arm tubes into one geometry (positions + normals + index). */
function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let base = 0;
  for (const g of list) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
    g.dispose();
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor.length) out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}
