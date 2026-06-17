import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { Spherical3 } from '../../src/geometry/Spherical3';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { H2xR, S2xR } from '../../src/geometry/ProductR';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { Stereographic3 } from '../../src/models/spherical/Stereographic3';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { Stereographic } from '../../src/models/spherical/Stereographic';
import { StackedModel } from '../../src/models/product/StackedModel';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { Geodesic } from '../../src/primitives/Geodesic';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { cylindrical } from '../../src/geometry/surfaces';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, embedRotational, rotationalProfile } from '../../src/geometry/revolution';

// The pseudosphere ds² = (du² + dθ²)/u² (a = b = 1/u, intrinsically a patch of
// H²) embedded as a surface of revolution into each geometry — each showing only
// the sub-interval of u that actually fits (E³ needs u ≥ 1, S³ needs u ≥ √2, H³
// fits the lot). The valid domain is computed, not hardcoded.
const app = new App({ cameraDistance: 3.4 });
const mesh = new MeshBackend();

interface Entry { geom: any; model: any; }
function entries(): Record<string, Entry> {
  const h3 = new Hyperbolic3(-1);
  const s3 = new Spherical3(1);
  const e3 = new Euclidean3();
  const h2r = new H2xR(-1);
  const s2r = new S2xR(1);
  return {
    'E³': { geom: e3, model: new EuclideanSpace(e3) },
    'H³ (Poincaré ball)': { geom: h3, model: new PoincareBall(h3) },
    'S³ (stereographic)': { geom: s3, model: new Stereographic3(s3) },
    'H²×R': { geom: h2r, model: new StackedModel(h2r, new PoincareDisk(h2r.base)) },
    'S²×R': { geom: s2r, model: new StackedModel(s2r, new Stereographic(s2r.base)) },
  };
}
const registry = entries();

// Small info overlay.
const info = document.createElement('div');
info.style.cssText =
  'position:fixed;left:12px;bottom:12px;font:13px/1.4 ui-monospace,monospace;color:#cdd6e4;background:rgba(11,14,20,.7);padding:8px 10px;border-radius:6px;pointer-events:none;white-space:pre';
document.body.appendChild(info);

/** A faint translucent sphere marking a model's ideal boundary (e.g. ∂H³). */
function idealBoundary(radius: number): THREE.Object3D {
  const g = new THREE.SphereGeometry(radius, 32, 24);
  const fill = new THREE.MeshBasicMaterial({ color: 0x8899bb, transparent: true, opacity: 0.06, side: THREE.BackSide });
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(g), new THREE.LineBasicMaterial({ color: 0x55617a, transparent: true, opacity: 0.18 }));
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(g, fill), wire);
  (grp as any).dispose = () => { g.dispose(); fill.dispose(); wire.geometry.dispose(); (wire.material as THREE.Material).dispose(); };
  return grp;
}

let current = new THREE.Group();
app.scene.add(current);

// Ask for u up to 100; each geometry keeps the portion that embeds — the lower
// end is the geometry's own cutoff (E³: u≥1, S³: u≥√2), or 0.1 if it never cuts
// off (H³ fits the whole pseudosphere).
const U_MAX = 100;
const U_FLOOR = 0.1;
const SAMPLES = 1500;

const ui = { geometry: 'E³' };

function build(): void {
  const name = ui.geometry;
  current.children.slice().forEach((c) => (c as any).dispose?.());
  app.scene.remove(current);
  current = new THREE.Group();
  app.scene.add(current);

  const { geom, model } = registry[name];
  const requested = pseudosphere(U_FLOOR, U_MAX);
  const dom = embeddableDomain(requested, geom, { samples: 4000 });

  // Show the ideal boundary where the model has one (∂H³ = unit sphere).
  if (model.domain.kind === 'sphere') current.add(idealBoundary(model.domain.radius));

  if (!dom) {
    info.textContent = `${name}\nno embeddable portion`;
    return;
  }

  const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
  const cyl = cylindrical(geom);
  const prof = rotationalProfile(surface, geom, { samples: SAMPLES });

  // The embedded surface (translucent), its θ=0 profile (the tractrix), and the axis.
  current.add(mesh.surface(embedRotational(surface, geom, { samples: SAMPLES }), model, { color: 0x4aa3ff, opacity: 0.6, uSegments: 240, vSegments: 96 }));
  const u = (t: number) => surface.uMin + t * (surface.uMax - surface.uMin);
  current.add(mesh.curve(new GeoCurve((t) => cyl.point(prof.r(u(t)), 0, prof.h(u(t))), 0, 1), model, { color: 0xffd166, width: 0.02 }));
  current.add(mesh.geodesic(new Geodesic(geom, cyl.point(0, 0, prof.h(surface.uMin)), cyl.point(0, 0, prof.h(surface.uMax))), model, { color: 0x556070, width: 0.012 }));

  const cutoff = dom.uMin > U_FLOOR + 1e-6;
  info.textContent =
    `${name}\nembeds u ∈ [${dom.uMin.toFixed(2)}, ${dom.uMax.toFixed(0)}]` +
    (cutoff ? `  (cuts off at u ≈ ${dom.uMin.toFixed(2)})` : `  (no cutoff — full pseudosphere)`);
}

app.params.gui.add(ui, 'geometry', Object.keys(registry)).name('Geometry').onChange(build);
build();

app.camera.position.set(2.8, 1.6, 2.8);
app.controls.target.set(0, 0, 0);
app.controls.update();

app.start();
