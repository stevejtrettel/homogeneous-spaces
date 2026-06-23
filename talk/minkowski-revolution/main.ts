// A surface of revolution in Minkowski 3-space — the same two-panel style as the
// generic `revolution` demo, but Minkowski, where the profile must be SPACELIKE.
//
// LEFT  — the meridian half-plane (the Minkowski plane, time vertical / radius
//         horizontal). The generating curve is drawn there, and a light cone
//         slides along it: because the curve is spacelike its tangent stays
//         OUTSIDE the cone (the highlighted wedge is the horizontal/spacelike
//         one) — the condition that makes the revolution an ordinary surface.
// RIGHT — that curve revolved about the TIME axis. The circles are spacelike
//         (r² dθ²) and the profile is spacelike, so the surface is Riemannian: it
//         winds up and unwinds about the axis.
//
//   npm run talk minkowski-revolution

import { fitGroup } from '../_shared/layout';
import { smoothstep as smooth, triangleWave } from '../../src/anim/easing';
import { Vector3 } from 'three';
import { Minkowski2 } from '../../src/geometry/Minkowski2';
import { Minkowski3 } from '../../src/geometry/Minkowski3';
import { MinkowskiPlane } from '../../src/models/lorentzian/MinkowskiPlane';
import { MinkowskiInertial3 } from '../../src/models/lorentzian/MinkowskiInertial3';
import { createTalkApp, FAMILIES, PALETTE, mixHex, TWO_PI } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { buildRevolution } from '../_shared/revolution';
import { buildConeTracer } from '../_shared/coneTracer';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';

const COLORS = FAMILIES.euclidean; // green = Minkowski (zero curvature), per the Lorentzian convention

const { app, mesh } = createTalkApp({ cameraDistance: 6.3 });
app.camera.position.set(0.3, 0.9, 6.3);
app.controls.target.set(0.3, 0, 0);
app.controls.update();

const SLICE_X = -1.9, REV_X = 2.0;
const SLICE_SIZE = 1.75, REV_SIZE = 1.95;

// The SPACELIKE profile: ṙ² > ḣ² everywhere. r flares while h ripples gently —
// ṙ = 0.85, |ḣ| = |0.75 cos 3s| ≤ 0.75 < 0.85, so the tangent never enters the cone.
const S1 = 2.3;
const profile = (t: number): { r: number; h: number } => {
  const s = S1 * t;
  return { r: 0.4 + 0.85 * s, h: 0.25 * Math.sin(3 * s) };
};

// h-extent of the profile (for the axis / plane).
let hLo = Infinity, hHi = -Infinity, Rmax = 0;
for (let i = 0; i <= 200; i++) { const { r, h } = profile(i / 200); hLo = Math.min(hLo, h); hHi = Math.max(hHi, h); Rmax = Math.max(Rmax, r); }



// ── LEFT: the meridian Minkowski plane (t vertical, r horizontal) ──────────────
const mink2 = new Minkowski2();
const slice = new Panel<Vector3>(mink2, new MinkowskiPlane(mink2), mesh);
const gridLine = mixHex(PALETTE.slate, 0xeceee9, 0.4);

// A faint null grid (45° cone lines) over the meridian half-plane r ≥ 0.
slice.surface(
  new GeoSurface<Vector3>((tt, rr) => new Vector3(tt, rr, 1), hLo - 0.3, hHi + 0.3, 0, Rmax + 0.15),
  {
    material: makeGridMaterial({
      base: 0xeceee9, opacity: 1,
      axes: [
        { along: 'u', spacing: 0.5, color: gridLine, width: 1.1 },
        { along: 'v', spacing: 0.5, color: gridLine, width: 1.1 },
      ],
    }),
    coord: (p: Vector3) => [p.y - p.x, p.y + p.x], // null coordinates r ∓ t
    uSegments: 80, vSegments: 80,
  },
);
// The time axis (r = 0).
slice.curve({ sample: () => [new Vector3(hLo - 0.3, 0, 1), new Vector3(hHi + 0.3, 0, 1)] }, { color: PALETTE.slate, width: 0.01 });
// The spacelike generating curve, one blue tube (it never changes causal type).
const meridian = (t: number): Vector3 => { const { r, h } = profile(t); return new Vector3(h, r, 1); };
slice.curve(new GeoCurve<Vector3>(meridian, 0, 1), { color: COLORS.curve, width: 0.03 });

app.scene.add(slice.group);
fitGroup(slice.group, SLICE_X, SLICE_SIZE);

// The sliding light cone + wedge (added after fitGroup so it inherits the scale
// but doesn't perturb the fit). Spacelike ⇒ the highlighted wedge is horizontal.
const tracer = buildConeTracer(slice, meridian, 0, 1, { speed: 0.1, coneHalfLength: 0.5 });

// ── RIGHT: the surface of revolution about the time axis ───────────────────────
const mink3 = new Minkowski3();
const revPanel = new Panel(mink3, new MinkowskiInertial3(mink3), mesh);
app.scene.add(revPanel.group);
const rig = buildRevolution(revPanel, {
  colors: COLORS,
  R: Rmax * 1.05,
  hMin: hLo, hMax: hHi,
  profile,
  planeOpacity: 0.16,
  surfaceOpacity: 0.92,
  grid: { parallels: 10, meridians: 24 },
  uSegments: 200,
  surfaceSegments: 150,
  curveWidth: 0.022,
  axisOverhang: 0.35,
});
rig.setAngle(TWO_PI);
fitGroup(revPanel.group, REV_X, REV_SIZE);
rig.setAngle(1e-3);

// ── Animation: slide the cone on the left; wind/unwind the surface on the right.
const CYCLE = 16;
app.addAnimateCallback((t) => {
  tracer.tick(t);
  const tau = (t % CYCLE) / CYCLE;
  const phase = 2 * tau; // triangle wave 0→1→0: revolve up then unwind
  const f = triangleWave(phase);
  rig.setAngle(Math.max(1e-3, smooth(f) * TWO_PI));
});

app.start();
