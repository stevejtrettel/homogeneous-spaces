// Light cones sweeping across the three constant-curvature LORENTZIAN planes,
// side by side and colour-coded like the Riemannian demo: anti-de Sitter (k<0,
// BLUE, left), Minkowski (k=0, GREEN, middle), de Sitter (k>0, RED, right) — the
// Lorentzian cousins of hyperbolic / plane / sphere. Time is vertical in all three.
//
//   • Minkowski is the flat (x,t) plane.
//   • dS₂ and AdS₂ are drawn as their HONEST one-sheeted hyperboloids in R³: dS
//     stands on its timelike axis (time up, spacelike circles horizontal); AdS,
//     whose compact direction is TIME, is laid on its side so time is still
//     vertical and its closed timelike curves loop up-over-and-back.
//
// Each surface is woven with its NULL GRID: the two families of null geodesics,
// which on a one-sheeted hyperboloid are exactly its straight-line rulings. A
// single event then roams each space; its light cone — the two null geodesics
// through it, drawn as bright tubes — sweeps across, lighting up the two rulings
// it currently lies on. A null geodesic here is the exact ambient straight line
// p + λn (n = timelike ± spacelike), so the whole cone is the origin's cone
// carried by the roaming isometry (setPose), no exp-of-a-null-vector needed.
//
//   npm run talk lorentz-cones

import * as THREE from 'three';
import { Vector3 } from 'three';
import { Minkowski2 } from '../../src/geometry/Minkowski2';
import { DeSitter2 } from '../../src/geometry/DeSitter2';
import { AntiDeSitter2 } from '../../src/geometry/AntiDeSitter2';
import { MinkowskiPlane } from '../../src/models/lorentzian/MinkowskiPlane';
import { HyperboloidModel } from '../../src/models/HyperboloidModel';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';
import { Panel, contactShadow } from '../../src/render/Panel';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import type { Sampleable } from '../../src/render/mesh/CurveTube';

const { app, mesh } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(0, 1.3, 6.4);
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 3.4;
const SCALE = 0.5;
const CONE = 0xf2b705; // bright golden light cone
const CONE_L = 2.6; // half-length of each null geodesic (in canonical units)

// A null geodesic as a sampleable straight line base + λ·dir, λ ∈ [−L, L]. It
// stays exactly on the quadric (⟨base,dir⟩ = ⟨dir,dir⟩ = 0), so its image under
// any isometry (CurveTube.setPose) is again a ruling on the surface.
function nullLine(base: Vector3, dir: Vector3, L: number): Sampleable<Vector3> {
  return {
    sample(segments = 48): Vector3[] {
      const pts: Vector3[] = [];
      for (let i = 0; i <= segments; i++) {
        const lambda = -L + (2 * L * i) / segments;
        pts.push(base.clone().addScaledVector(dir, lambda));
      }
      return pts;
    },
  };
}

interface Lane {
  geom: any;
  model: any;
  surface: GeoSurface<Vector3>;
  coord: (p: Vector3) => [number, number];
  base: number; // surface base colour
  line: number; // null-grid line colour
  spacing: number; // null-coordinate grid spacing
  roam: (t: number) => [number, number]; // (timelike, spacelike) transvection amounts
  x: number;
  shadow: number;
}

interface Roamer {
  geom: any;
  model: any;
  tubes: ReturnType<typeof mesh.curve>[];
  marker: THREE.Mesh;
  origin: Vector3;
  Tdir: Vector3;
  Sdir: Vector3;
  roam: (t: number) => [number, number];
}

const roamers: Roamer[] = [];

function build(lane: Lane): void {
  const panel = new Panel(lane.geom, lane.model, mesh).placeAt(lane.x).setScale(SCALE);

  // The surface, woven with the null grid (constant-u and constant-v geodesics).
  const grid = makeGridMaterial({
    base: lane.base,
    opacity: 1,
    axes: [
      { along: 'u', spacing: lane.spacing, color: lane.line, width: 1.4 },
      { along: 'v', spacing: lane.spacing, color: lane.line, width: 1.4 },
    ],
  });
  panel.surface(lane.surface, { material: grid, coord: lane.coord, uSegments: 160, vSegments: 200 });

  // The light cone at the origin: the two null directions n± = T ± S, each drawn
  // as a bright null geodesic. The roaming isometry carries the whole cone.
  const origin: Vector3 = lane.geom.origin();
  const nf = lane.geom.nullFrame(origin);
  const T: Vector3 = nf.timelike;
  const S: Vector3 = nf.spacelike[0];
  const nPlus = T.clone().add(S);
  const nMinus = T.clone().sub(S);
  const tubes = [nPlus, nMinus].map((n) =>
    panel.curve(nullLine(origin, n, CONE_L), { color: CONE, width: 0.022 }),
  );

  // The event itself.
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.3, clearcoat: 1 }),
  );
  panel.add(marker);
  marker.scale.setScalar(0.06);

  app.scene.add(panel.group);
  const sh = contactShadow(lane.shadow);
  sh.position.set(lane.x, -0.2, -0.05);
  app.scene.add(sh);

  roamers.push({ geom: lane.geom, model: lane.model, tubes, marker, origin, Tdir: T, Sdir: S, roam: lane.roam });
}

// Same colour convention and left-to-right order as the Riemannian demo:
// negative curvature = blue (left), zero = green (middle), positive = red (right).

// ── anti-de Sitter (k<0, BLUE, left). Honest hyperboloid, laid on its side so a
// timelike axis is vertical: TIME runs vertically and its closed timelike curves
// loop up-over-and-back; the spacelike axis (z = ρ sinhχ) runs across. ──────────
const ads = new AntiDeSitter2(-1);
const ADS_CMAX = 1.35;
build({
  geom: ads,
  model: new HyperboloidModel(ads, 1), // timelike axis (y) vertical → time up
  surface: new GeoSurface<Vector3>(
    (ch, ph) => new Vector3(ads.rho * Math.cosh(ch) * Math.cos(ph), ads.rho * Math.cosh(ch) * Math.sin(ph), ads.rho * Math.sinh(ch)),
    -ADS_CMAX, ADS_CMAX, 0, 2 * Math.PI,
  ),
  coord: (p) => { const ph = Math.atan2(p.y, p.x), g = Math.atan(p.z / ads.rho); return [ph - g, ph + g]; },
  base: FAMILIES.hyperbolic.surface,
  line: FAMILIES.hyperbolic.curve,
  spacing: Math.PI / 12,
  // Steady advance in time (loops around the CTC) + a small spacelike bob.
  roam: (t) => [0.55 * t, 0.6 * Math.sin(0.4 * t)],
  x: -GAP,
  shadow: 1.05,
});

// ── Minkowski (k=0, GREEN, middle). Flat plane: t = a (vertical), x = b. ────────
const mink = new Minkowski2();
const MINK_H = 2.0;
build({
  geom: mink,
  model: new MinkowskiPlane(mink), // time vertical
  surface: new GeoSurface<Vector3>((a, b) => new Vector3(a, b, 1), -MINK_H, MINK_H, -MINK_H, MINK_H),
  coord: (p) => [p.y - p.x, p.y + p.x],
  base: FAMILIES.euclidean.surface,
  line: FAMILIES.euclidean.curve,
  spacing: 0.5,
  roam: (t) => [1.2 * Math.sin(0.5 * t), 1.2 * Math.sin(0.37 * t)],
  x: 0,
  shadow: 1.1,
});

// ── de Sitter (k>0, RED, right). Honest hyperboloid standing on its timelike
// axis: TIME (x = ρ sinhσ) vertical, the spacelike circle (radius ρ coshσ)
// horizontal. Null coords θ ∓ gd(σ), gd(σ) = atan(x/ρ). ─────────────────────────
const ds = new DeSitter2(1);
const DS_SMAX = 1.35;
build({
  geom: ds,
  model: new HyperboloidModel(ds, 0), // timelike axis (x) vertical → time up
  surface: new GeoSurface<Vector3>(
    (s, th) => new Vector3(ds.rho * Math.sinh(s), ds.rho * Math.cosh(s) * Math.cos(th), ds.rho * Math.cosh(s) * Math.sin(th)),
    -DS_SMAX, DS_SMAX, 0, 2 * Math.PI,
  ),
  coord: (p) => { const th = Math.atan2(p.z, p.y), g = Math.atan(p.x / ds.rho); return [th - g, th + g]; },
  base: FAMILIES.spherical.surface,
  line: FAMILIES.spherical.curve,
  spacing: Math.PI / 12,
  // Bob up and down the neck (timelike) + slow drift around (spacelike).
  roam: (t) => [1.0 * Math.sin(0.45 * t), 0.8 * Math.sin(0.28 * t)],
  x: GAP,
  shadow: 1.05,
});

app.addAnimateCallback((t) => {
  for (const r of roamers) {
    const [aT, aS] = r.roam(t);
    const pose = r.geom.compose(
      r.geom.transvection(r.origin, r.Tdir, aT),
      r.geom.transvection(r.origin, r.Sdir, aS),
    );
    for (const tube of r.tubes) tube.setPose(pose);
    const P = r.geom.apply(pose, r.origin);
    r.marker.position.copy(r.model.project(P));
  }
});

app.start();
