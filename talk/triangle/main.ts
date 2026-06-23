// A geodesic triangle wandering across the three constant-curvature planes, side
// by side: H² (left, Poincaré disk), E² (middle, a square patch), S² (right, the
// round globe).
//
// Each panel is the whole object shaded with a polar metric grid (concentric
// geodesic circles + faint radial spokes), exactly as in the `circles` demo. On
// top of each sits a TRIANGLE built from intrinsic pieces — three vertex balls
// joined by three geodesic-tube edges — that rotates about its centre while its
// centre wanders all over the space, carried by a single isometry g(t) =
// translate(t) ∘ rotate(t). Because g is an isometry, the edges stay genuine
// geodesics and the angles deform the way each geometry demands (fat in S²,
// thin in H²): we move the SAME triangle, the geometry does the rest.
//
//   npm run talk triangle

import { Vector3 } from 'three';
import * as THREE from 'three';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { Euclidean2 } from '../../src/geometry/Euclidean2';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { SphereModel } from '../../src/models/spherical/SphereModel';
import { Geodesic } from '../../src/primitives/Geodesic';
import { tangentFrame } from '../../src/geometry/frames';
import { createTalkApp, PALETTE, FAMILIES, mixHex, type RevolutionColors } from '../_shared/theme';
import { Panel, contactShadow } from '../../src/render/Panel';
import { polarSurface, squareSurface } from '../../src/constructions';
import { makeGridMaterial, makePolarGridMaterial } from '../../src/render/materials/gridMaterial';

const { app, mesh } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(0, 0.3, 7);
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 3.7; // wide spread, to fill a wide slide
const SIZE = 1.45; // common display radius for all three objects
const SPOKES = 12; // radial spokes (faint)

// The radial-spoke colour: a bit lighter than the circles, but still clearly dark.
const spoke = (c: RevolutionColors): number => mixHex(c.surface, c.curve, 0.8);

// A geometry with the bits beyond the base interface that this demo needs: a
// rotation about the origin and a transvection (both present on all three of our
// constant-curvature planes).
interface MovableGeom {
  origin(): Vector3;
  identity(): any;
  exp(p: Vector3, v: Vector3, t?: number): Vector3;
  apply(g: any, p: Vector3): Vector3;
  compose(g: any, h: any): any;
  geodesic(p: Vector3, q: Vector3): (t: number) => Vector3;
  metric(p: Vector3, u: Vector3, v: Vector3): number;
  rotateAboutOrigin(angle: number): any;
  transvection(p: Vector3, v: Vector3, t?: number): any;
}

interface Lane {
  geom: MovableGeom;
  model: any;
  colors: RevolutionColors;
  rMax: number; // disk/sphere polar radius (whole object); omit-style for a square
  dr: number; // spacing of the geodesic circles
  square?: number; // square half-size (the Euclidean plane)
  rTri: number; // base triangle circumradius (intrinsic distance, vertices to centre)
  reach: number; // how far the triangle centre wanders from the origin
  spin: number; // angular speed of the triangle's own rotation
  lineScale?: number; // multiply tube/marker sizes (raise on H², where scaleAt thins them)
  x: number;
  shadow: number;
}

// The three vertices of the base triangle: exp out to intrinsic distance r along
// a tangent frame at the origin, at 120°-spaced angles (apex up).
const TRI_ANGLES = [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3];
function baseTriangle(geom: MovableGeom, r: number): Vector3[] {
  const c = geom.origin();
  const [e1, e2] = tangentFrame(geom as any, c);
  return TRI_ANGLES.map((a) =>
    geom.exp(c, e1.clone().multiplyScalar(r * Math.cos(a)).add(e2.clone().multiplyScalar(r * Math.sin(a)))),
  );
}

// The roaming isometry g(t) = translate(t) ∘ rotate(t): spin the triangle about
// its centre (the origin, in the base pose) by `spin·t`, then transvect the whole
// thing to a wandering centre. The centre follows a Lissajous figure in the
// tangent plane at the origin (two incommensurate frequencies), so over time it
// sweeps the whole disk / patch / cap rather than retracing one orbit.
function roamPose(geom: MovableGeom, t: number, reach: number, spin: number): any {
  const o = geom.origin();
  const [e1, e2] = tangentFrame(geom as any, o); // orthonormal under the metric
  const wx = reach * Math.sin(0.41 * t);
  const wy = reach * Math.sin(0.53 * t + 1.3);
  const dist = Math.hypot(wx, wy);
  const rotate = geom.rotateAboutOrigin(spin * t);
  if (dist < 1e-9) return rotate;
  const dir = e1.clone().multiplyScalar(wx / dist).add(e2.clone().multiplyScalar(wy / dist)); // unit
  const translate = geom.transvection(o, dir, dist);
  return geom.compose(translate, rotate); // apply: rotate first, then translate
}

interface Roamer {
  geom: MovableGeom;
  model: any;
  edges: ReturnType<MeshCurve>[];
  markers: { mesh: THREE.Mesh; base: Vector3; radius: number }[];
  reach: number;
  spin: number;
}
type MeshCurve = typeof mesh.curve;

const roamers: Roamer[] = [];

function build(lane: Lane): void {
  const panel = new Panel(lane.geom as any, lane.model, mesh).placeAt(lane.x);
  // Normalise every object to the same display radius (disk/sphere render ~1; the
  // square renders to its half-size).
  panel.setScale(SIZE / (lane.square ?? 1));
  const ls = lane.lineScale ?? 1;

  // The whole object as one polar-grid-shaded surface — a Poincaré disk, a square
  // Euclidean patch, or the round sphere. Identical to the `circles` demo.
  if (lane.square !== undefined) {
    const grid = makePolarGridMaterial({
      base: lane.colors.surface,
      opacity: 1,
      rings: { spacing: lane.dr, color: lane.colors.curve, width: 1.6 },
      spokes: { count: SPOKES, color: spoke(lane.colors), width: 1.5 },
    });
    panel.surface(squareSurface(lane.geom as any, lane.geom.origin(), lane.square), { material: grid, uSegments: 96, vSegments: 96 });
  } else {
    const grid = makeGridMaterial({
      base: lane.colors.surface,
      opacity: 1,
      axes: [
        { along: 'u', spacing: lane.dr, color: lane.colors.curve, width: 1.6 }, // circles
        { along: 'v', spacing: (2 * Math.PI) / SPOKES, color: spoke(lane.colors), width: 1.5 }, // spokes
      ],
    });
    panel.surface(polarSurface(lane.geom as any, lane.geom.origin(), lane.rMax), { material: grid, uSegments: 64, vSegments: 128 });
  }

  // The triangle, built ONCE in its base pose: three geodesic-tube edges (dark
  // ink) and three vertex balls (warm orange). Each frame we leave the base
  // geometry untouched and just move it with setPose / a re-projected centre — the
  // isometry maps geodesics to geodesics, so the edges stay correct for free.
  const verts = baseTriangle(lane.geom, lane.rTri);
  const edges = [0, 1, 2].map((i) =>
    panel.curve(new Geodesic(lane.geom as any, verts[i], verts[(i + 1) % 3]), {
      color: PALETTE.ink,
      width: 0.022 * ls,
    }),
  );

  const markerRadius = 0.075 * ls;
  const markers = verts.map((base) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshPhysicalMaterial({ color: PALETTE.orange, roughness: 0.3, clearcoat: 1 }),
    );
    panel.add(m);
    return { mesh: m, base, radius: markerRadius };
  });

  app.scene.add(panel.group);
  const sh = contactShadow(lane.shadow);
  sh.position.set(lane.x, -0.18, -0.05);
  app.scene.add(sh);

  roamers.push({ geom: lane.geom, model: lane.model, edges, markers, reach: lane.reach, spin: lane.spin });
}

const hyp = new Hyperbolic2(-1);
const euc = new Euclidean2();
const sph = new Spherical2(1);

// H²: the whole Poincaré disk. E²: a square patch. S²: the whole sphere. Same
// plain objects (and grids) as the `circles` demo; only the roaming triangle is new.
build({ geom: hyp as unknown as MovableGeom, model: new PoincareDisk(hyp), colors: FAMILIES.hyperbolic, rMax: 6.0, dr: 0.5, rTri: 1.1, reach: 1.3, spin: 0.6, lineScale: 1.9, x: -GAP, shadow: 1.0 });
build({ geom: euc as unknown as MovableGeom, model: new EuclideanPlane(euc), colors: FAMILIES.euclidean, rMax: 1.3, dr: 0.3, square: 1.3, rTri: 0.45, reach: 0.55, spin: 0.6, x: 0, shadow: 1.15 });
build({ geom: sph as unknown as MovableGeom, model: new SphereModel(sph), colors: FAMILIES.spherical, rMax: Math.PI, dr: 0.4, rTri: 0.6, reach: 0.8, spin: 0.6, x: GAP, shadow: 1.05 });

app.addAnimateCallback((t) => {
  for (const r of roamers) {
    const pose = roamPose(r.geom, t, r.reach, r.spin);
    for (const e of r.edges) e.setPose(pose);
    for (const m of r.markers) {
      const P = r.geom.apply(pose, m.base);
      m.mesh.position.copy(r.model.project(P));
      m.mesh.scale.setScalar(m.radius * r.model.scaleAt(P));
    }
  }
});

app.start();
