import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { Spherical3 } from '../../src/geometry/Spherical3';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { H2xR, S2xR, E2xR } from '../../src/geometry/ProductR';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { Stereographic3 } from '../../src/models/spherical/Stereographic3';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { Stereographic } from '../../src/models/spherical/Stereographic';
import { EuclideanPlane } from '../../src/models/euclidean/EuclideanPlane';
import { StackedModel } from '../../src/models/product/StackedModel';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { Geodesic } from '../../src/primitives/Geodesic';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { cylindrical } from '../../src/geometry/capabilities';
import { surfaceOfRevolution } from '../../src/constructions';

// Surface of revolution in every geometry that admits one. A profile curve
// s ↦ (r, h) in cylindrical coordinates (r = distance from the axis, h = distance
// along it) is revolved about the canonical axis; products revolve about a
// vertical fibre.
const app = new App({ cameraDistance: 3.2 });
const mesh = new MeshBackend();

// A "vase": bulges in the middle, given purely in (r, h).
const profile = (rMid: number, rAmp: number, hMin: number, hMax: number) =>
  (s: number) => ({ r: rMid + rAmp * Math.sin(Math.PI * s), h: hMin + s * (hMax - hMin) });

interface Entry {
  geom: any;
  model: any;
  profile: (s: number) => { r: number; h: number };
  hMin: number;
  hMax: number;
}

function entries(): Record<string, Entry> {
  const h3 = new Hyperbolic3(-1);
  const s3 = new Spherical3(1);
  const e3 = new Euclidean3();
  const h2r = new H2xR(-1);
  const s2r = new S2xR(1);
  const e2r = new E2xR();
  return {
    'H³ (Poincaré ball)': { geom: h3, model: new PoincareBall(h3), profile: profile(0.45, 0.35, -1.0, 1.0), hMin: -1.0, hMax: 1.0 },
    'S³ (stereographic)': { geom: s3, model: new Stereographic3(s3), profile: profile(0.5, 0.3, -0.9, 0.9), hMin: -0.9, hMax: 0.9 },
    'E³': { geom: e3, model: new EuclideanSpace(e3), profile: profile(0.6, 0.4, -1.2, 1.2), hMin: -1.2, hMax: 1.2 },
    'H²×R (vertical axis)': { geom: h2r, model: new StackedModel(h2r, new PoincareDisk(h2r.base)), profile: profile(0.5, 0.35, -1.0, 1.0), hMin: -1.0, hMax: 1.0 },
    'S²×R (vertical axis)': { geom: s2r, model: new StackedModel(s2r, new Stereographic(s2r.base)), profile: profile(0.55, 0.3, -1.0, 1.0), hMin: -1.0, hMax: 1.0 },
    'E²×R (vertical axis)': { geom: e2r, model: new StackedModel(e2r, new EuclideanPlane(e2r.base)), profile: profile(0.6, 0.4, -1.1, 1.1), hMin: -1.1, hMax: 1.1 },
  };
}

const registry = entries();
let current = new THREE.Group();
app.scene.add(current);

function build(name: string): void {
  // Tear down the previous scene.
  current.children.slice().forEach((c) => {
    if ((c as any).dispose) (c as any).dispose();
  });
  app.scene.remove(current);
  current = new THREE.Group();
  app.scene.add(current);

  const e = registry[name];
  const cyl = cylindrical(e.geom);
  const axisPt = (h: number) => cyl.point(0, 0, h);

  // Surface of revolution (translucent), the axis (a geodesic), and the θ = 0 profile.
  current.add(mesh.surface(surfaceOfRevolution(e.geom, e.profile), e.model, { color: 0x4aa3ff, opacity: 0.6, uSegments: 48, vSegments: 64 }));
  current.add(mesh.geodesic(new Geodesic(e.geom, axisPt(e.hMin), axisPt(e.hMax)), e.model, { color: 0x556070, width: 0.02 }));
  const prof = new GeoCurve((t: number) => { const c = e.profile(t); return cyl.point(c.r, 0, c.h); }, 0, 1);
  current.add(mesh.curve(prof, e.model, { color: 0xffd166, width: 0.03 }));

  app.camera.position.set(2.6, 1.9, 2.8);
  app.controls.target.set(0, 0, 0);
  app.controls.update();
}

const ui = { geometry: 'H³ (Poincaré ball)' };
app.params.gui.add(ui, 'geometry', Object.keys(registry)).name('Geometry').onChange(build);
build(ui.geometry);

app.start();
