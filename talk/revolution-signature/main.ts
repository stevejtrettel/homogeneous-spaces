// Surfaces of revolution in Minkowski 3-space, and how the profile's causal type
// sets the surface's SIGNATURE.
//
// A profile curve (radius r, time h) is revolved about the TIME axis. The induced
// metric is  ds² = (−ḣ² + ṙ²) ds² + r² dθ².  The circles (∂θ) are always spacelike
// (r² > 0), so the profile tangent decides everything:
//   • spacelike profile (ṙ² > ḣ²) → both directions spacelike → RIEMANNIAN (blue)
//   • timelike profile (ḣ² > ṙ²) → one timelike direction      → LORENTZIAN (red)
//   • null profile (ṙ² = ḣ²)     → the metric DEGENERATES       → yellow circle
//
// LEFT  — the generating curve in the (radius, time) Minkowski plane, split into
//         causal segments (red timelike / blue spacelike, gold null crossings).
// RIGHT — its surface of revolution, striped to match: red Lorentzian bands, blue
//         Riemannian bands, gold signature-change circles.
//
// The toggle picks the profile: a Mixed curve (both signatures + null circles), a
// purely Spacelike curve (all-Riemannian surface), or a purely Timelike curve
// (all-Lorentzian surface).
//
//   npm run talk revolution-signature

import * as THREE from 'three';
import { Vector3 } from 'three';
import { Minkowski2 } from '../../src/geometry/Minkowski2';
import { MinkowskiPlane } from '../../src/models/lorentzian/MinkowskiPlane';
import { createTalkApp, PALETTE } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { surfaceShader } from '../../src/render/materials/shaderMaterial';
import { createPicker } from '../_shared/picker';
import { buildConeTracer, type ConeTracer } from '../_shared/coneTracer';
import { buildRevolutionMesh } from '../../src/render/mesh/revolveMesh';
import type { Sampleable } from '../../src/render/mesh/CurveTube';

const { app, mesh } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(0, 1.0, 6.4);
app.controls.target.set(0, 0, 0);
app.controls.update();

const TIMELIKE = PALETTE.red; // inside the cone → Lorentzian
const SPACELIKE = PALETTE.blue; // outside the cone → Riemannian
const NULL = 0xf2b705; // gold signature-change circles
const geom = new Minkowski2();

const LEFT_X = -2.7, LEFT_SCALE = 0.62;
const RIGHT_X = 1.5, RIGHT_SCALE = 0.46;

// A profile: s ↦ (radius r ≥ 0, time h), over [s0, s1].
interface Profile {
  id: string;
  label: string;
  color: number;
  fn: (s: number) => { r: number; h: number };
  s0: number;
  s1: number;
}

const PROFILES: Profile[] = [
  {
    id: 'mixed', label: 'Mixed', color: PALETTE.purple,
    // ṙ = 1.8 cos 3s, ḣ = 1 → alternates timelike ↔ spacelike.
    fn: (s) => ({ r: 1.2 + 0.6 * Math.sin(3 * s), h: s }), s0: -1.6, s1: 1.6,
  },
  {
    id: 'space', label: 'Spacelike → Riemannian', color: SPACELIKE,
    // The hyperbola h² − r² = a² (ṙ² − ḣ² = a² > 0 → spacelike everywhere): its
    // surface of revolution is the upper sheet of the two-sheeted hyperboloid —
    // the hyperboloid model of H², a Riemannian surface of curvature −1.
    fn: (u) => ({ r: 1.2 * Math.sinh(u), h: 1.2 * Math.cosh(u) - 1.8905 }), s0: 0.0, s1: 1.4,
  },
  {
    id: 'time', label: 'Timelike → Lorentzian', color: TIMELIKE,
    // |ṙ| = |0.84 cos 3s| < 1 = ḣ → timelike everywhere (a wavy column).
    fn: (s) => ({ r: 1.05 + 0.28 * Math.sin(3 * s), h: s }), s0: -1.5, s1: 1.5,
  },
];

// Signed Minkowski norm of the profile tangent: −ḣ² + ṙ² (<0 timelike, >0
// spacelike), and the bounded "causal coordinate" c = (ṙ²−ḣ²)/(ṙ²+ḣ²) ∈ [−1,1].
function tangentNorm(p: Profile, s: number): number {
  const e = 1e-3;
  const a = p.fn(s - e), b = p.fn(s + e);
  const dh = b.h - a.h, dr = b.r - a.r;
  return -dh * dh + dr * dr;
}
function causalCoord(p: Profile, s: number): number {
  const e = 1e-3;
  const a = p.fn(s - e), b = p.fn(s + e);
  const dh = b.h - a.h, dr = b.r - a.r;
  const denom = dh * dh + dr * dr;
  return denom > 1e-12 ? (dr * dr - dh * dh) / denom : 0;
}

// ── LEFT: the generating curve in the Minkowski plane, split into causal ───────
// segments — exactly the causal-curve construction, on the profile (h, r). A
// light cone slides slowly along it, highlighting the wedge of its tangent.
function buildProfileCurve(container: THREE.Group, p: Profile): ConeTracer {
  const panel = new Panel(geom, new MinkowskiPlane(geom), mesh).placeAt(LEFT_X).setScale(LEFT_SCALE);

  // The revolution axis (radius = 0), faint.
  const axis = panel.curve({ sample: () => [new Vector3(p.s0 - 0.2, 0, 1), new Vector3(p.s1 + 0.2, 0, 1)] } as Sampleable<Vector3>,
    { color: PALETTE.slate, width: 0.008 });
  void axis;

  const N = 360;
  const pts: Vector3[] = [], signs: number[] = [];
  for (let i = 0; i <= N; i++) {
    const s = p.s0 + ((p.s1 - p.s0) * i) / N;
    const { r, h } = p.fn(s);
    pts.push(new Vector3(h, r, 1)); // canonical (t = h, x = r)
    signs.push(tangentNorm(p, s) < 0 ? -1 : 1);
  }
  let run: Vector3[] = [pts[0]], runSign = signs[0];
  const flush = (): void => {
    if (run.length < 2) return;
    const seg = run.slice();
    panel.curve({ sample: () => seg } as Sampleable<Vector3>, { color: runSign < 0 ? TIMELIKE : SPACELIKE, width: 0.032 });
  };
  for (let i = 1; i <= N; i++) {
    if (signs[i] !== runSign) {
      const mid = pts[i - 1].clone().lerp(pts[i], 0.5);
      run.push(mid); flush();
      const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshPhysicalMaterial({ color: NULL, roughness: 0.3, clearcoat: 1 }));
      panel.add(dot); dot.position.copy(panel.model.project(mid)); dot.scale.setScalar(0.05);
      run = [mid, pts[i]]; runSign = signs[i];
    } else run.push(pts[i]);
  }
  flush();
  container.add(panel.group);

  const gamma = (s: number): Vector3 => { const { r, h } = p.fn(s); return new Vector3(h, r, 1); };
  return buildConeTracer(panel as Panel<Vector3>, gamma, p.s0, p.s1, { speed: 0.11 });
}

// ── RIGHT: the surface of revolution, striped by the causal coordinate. ────────
const v3 = (hex: number): string => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const stripeMat = surfaceShader({
  base: 0xffffff,
  roughness: 0.5,
  side: THREE.DoubleSide,
  fragment: /* glsl */ `
    void main() {
      float c = vParam.x;                  // causal coordinate ∈ [−1, 1]
      vec3 col = c < 0.0 ? ${v3(TIMELIKE)} : ${v3(SPACELIKE)};
      float band = 0.10;                   // half-width of the gold null circle
      float y = 1.0 - smoothstep(band * 0.55, band, abs(c));
      col = mix(col, ${v3(NULL)}, y);
      csm_DiffuseColor.rgb = col;
    }
  `,
});

let surfaceGroup: THREE.Group | null = null;
let tracer: ConeTracer | null = null;

function buildSurface(container: THREE.Group, p: Profile): void {
  const NU = 220, NV = 110;
  const g = new THREE.BufferGeometry();
  buildRevolutionMesh(g, NU + 1, NV,
    (i, th) => { const s = p.s0 + ((p.s1 - p.s0) * i) / NU; const { r, h } = p.fn(s); return new Vector3(r * Math.cos(th), h, r * Math.sin(th)); }, // Y = time, vertical
    (i, _th) => { const s = p.s0 + ((p.s1 - p.s0) * i) / NU; return [causalCoord(p, s), s]; });

  const grp = new THREE.Group();
  grp.position.set(RIGHT_X, 0, 0);
  grp.scale.setScalar(RIGHT_SCALE);
  grp.add(new THREE.Mesh(g, stripeMat));
  container.add(grp);
  surfaceGroup = grp;
}

// ── Rebuild on toggle ──────────────────────────────────────────────────────────
const content = new THREE.Group();
app.scene.add(content);

function disposeGroup(g: THREE.Object3D): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (mat && mat !== stripeMat) { // keep the shared stripe material
      (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
    }
  });
}

function rebuild(id: string): void {
  while (content.children.length) {
    const child = content.children.pop()!;
    disposeGroup(child);
  }
  surfaceGroup = null;
  const p = PROFILES.find((x) => x.id === id)!;
  tracer = buildProfileCurve(content, p);
  buildSurface(content, p);
}

const picker = createPicker(
  PROFILES.map((p) => ({ id: p.id, label: p.label, color: p.color })),
  rebuild,
  'mixed',
);
document.body.appendChild(picker.el);
rebuild('mixed');

// Gently revolve the surface (an isometry) + slide the light cone along the curve.
app.addAnimateCallback((t, dt) => {
  if (surfaceGroup) surfaceGroup.rotation.y += 0.25 * dt;
  if (tracer) tracer.tick(t);
});

app.start();
