import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { Spherical3 } from '../../src/geometry/Spherical3';
import { Euclidean3 } from '../../src/geometry/Euclidean3';
import { H2xR, S2xR } from '../../src/geometry/ProductR';
import { Minkowski3 } from '../../src/geometry/Minkowski3';
import { DeSitter3 } from '../../src/geometry/DeSitter3';
import { AntiDeSitter3 } from '../../src/geometry/AntiDeSitter3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { Stereographic3 } from '../../src/models/spherical/Stereographic3';
import { EuclideanSpace } from '../../src/models/euclidean/EuclideanSpace';
import { PoincareDisk } from '../../src/models/hyperbolic/PoincareDisk';
import { Stereographic } from '../../src/models/spherical/Stereographic';
import { MinkowskiInertial3 } from '../../src/models/lorentzian/MinkowskiInertial3';
import { CylinderModel } from '../../src/models/CylinderModel';
import { StackedModel } from '../../src/models/product/StackedModel';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { Geodesic } from '../../src/primitives/Geodesic';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { cylindrical } from '../../src/geometry/capabilities';
import { pseudosphere } from '../../src/geometry/revolutionSurfaces';
import { embeddableDomain, rotationalProfile } from '../../src/geometry/revolution';
import { embedRotational } from '../../src/constructions';

// The pseudosphere ds² = (du² + dθ²)/u² (a = b = 1/u, intrinsically a patch of
// H²) embedded as a surface of revolution into each geometry — each showing only
// the sub-interval of u that actually fits (E³ needs u ≥ 1, S³ needs u ≥ √2, H³
// fits the lot). The valid domain is computed, not hardcoded.
const app = new App({ cameraDistance: 3.4 });
const mesh = new MeshBackend();

interface Entry { geom: any; model: any; uFloor?: number; minV?: number }
function entries(): Record<string, Entry> {
  const h3 = new Hyperbolic3(-1);
  const s3 = new Spherical3(1);
  const e3 = new Euclidean3();
  const h2r = new H2xR(-1);
  const s2r = new S2xR(1);
  const m3 = new Minkowski3();
  const ds3 = new DeSitter3(1);
  const ads3 = new AntiDeSitter3(-1);
  return {
    'E³': { geom: e3, model: new EuclideanSpace(e3) },
    'H³ (Poincaré ball)': { geom: h3, model: new PoincareBall(h3) },
    'S³ (stereographic)': { geom: s3, model: new Stereographic3(s3) },
    'H²×R': { geom: h2r, model: new StackedModel(h2r, new PoincareDisk(h2r.base)) },
    'S²×R': { geom: s2r, model: new StackedModel(s2r, new Stereographic(s2r.base)) },
    // Lorentzian: revolve about the timelike (vertical) axis. Mink³ embeds the
    // half u ≤ 1; its wide end is at small u (r=1/u blows up), so floor it higher.
    'Mink³ (inertial)': { geom: m3, model: new MinkowskiInertial3(m3), uFloor: 0.1 },
    // dS³ embeds a STRIP (1, √2]; trim the u=1 cosmological horizon (V→0). Drawn in
    // the geodesic-cylindrical chart (proper time vertical, spatial slice radial).
    'dS³ (cylinder)': { geom: ds3, model: new CylinderModel(ds3, 1), minV: 0.06 },
    // AdS³ at ρ=1 is empty (curvature = the surface's); shows "no embeddable portion".
    'AdS³ (cylinder)': { geom: ads3, model: new CylinderModel(ads3, 1), minV: 0.12 },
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

const coneMat = new THREE.MeshBasicMaterial({ color: 0xffcf6b, transparent: true, opacity: 0.10, side: THREE.DoubleSide });
const horizonMat = new THREE.MeshBasicMaterial({ color: 0x6bb0ff, transparent: true, opacity: 0.10, side: THREE.DoubleSide });

/**
 * The asymptote each Lorentzian surface runs off to (render-space reference):
 *   - Mink³: the light cone the spacelike bowl hugs — a ±45° cone (apex where the
 *     meridian's slope-1 asymptote meets the axis), revolved.
 *   - dS³: the cosmological horizon — a vertical cylinder at the equator radius
 *     r=πρ/2, the finite radius the infinite-proper-time neck approaches.
 */
function referenceMesh(geom: any, model: any, prof: any, dom: { uMin: number; uMax: number }): THREE.Object3D | null {
  if (geom.kind === 'minkowski') {
    const apexT = prof.h(dom.uMin) + prof.r(dom.uMin); // wide (u→0) end; 45° ⇒ base radius = apex height
    const g = new THREE.ConeGeometry(apexT, apexT, 96, 1, true);
    const m = new THREE.Mesh(g, coneMat);
    m.position.y = apexT / 2; // apex at (0, apexT, 0), base ring at y=0
    (m as any).dispose = () => g.dispose();
    return m;
  }
  if (geom.kind === 'desitter') {
    const R = geom.rho * (Math.PI / 2); // equator / horizon radius in this chart
    const y0 = model.vScale * prof.h(dom.uMin);
    const y1 = model.vScale * prof.h(dom.uMax);
    const g = new THREE.CylinderGeometry(R, R, Math.max(1e-3, Math.abs(y1 - y0)), 96, 1, true);
    const m = new THREE.Mesh(g, horizonMat);
    m.position.y = (y0 + y1) / 2;
    (m as any).dispose = () => g.dispose();
    return m;
  }
  return null;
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
  const floor = registry[name].uFloor ?? U_FLOOR;
  const requested = pseudosphere(floor, U_MAX);
  const dom = embeddableDomain(requested, geom, { samples: 4000, minAxialStretch: registry[name].minV ?? 0 });

  // Show the ideal boundary where the model has one (∂H³ = unit sphere).
  if (model.domain.kind === 'sphere') current.add(idealBoundary(model.domain.radius));

  if (!dom) {
    info.textContent = `${name}\nno embeddable portion (does not fit)`;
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

  // The asymptote it runs off to (Mink light cone / dS horizon cylinder).
  const ref = referenceMesh(geom, model, prof, dom);
  if (ref) current.add(ref);

  const lowClamp = dom.uMin > floor + 1e-6;
  const highClamp = dom.uMax < U_MAX - 1e-6;
  const shape = lowClamp && highClamp ? 'a strip' : lowClamp || highClamp ? 'a half' : 'full pseudosphere';
  const hi = dom.uMax < 10 ? dom.uMax.toFixed(2) : dom.uMax.toFixed(0);
  info.textContent = `${name}\nembeds u ∈ [${dom.uMin.toFixed(2)}, ${hi}]  (${shape})`;

  frameCamera();
}

/** Frame the camera to the current scene's bounding box (geometries vary wildly in size). */
function frameCamera(): void {
  const box = new THREE.Box3().setFromObject(current);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(0.3, box.getSize(new THREE.Vector3()).length() / 2);
  const dir = new THREE.Vector3(1, 0.55, 1).normalize();
  app.controls.target.copy(center);
  app.camera.position.copy(center).addScaledVector(dir, radius * 2.4);
  app.camera.near = Math.max(0.01, radius * 0.02);
  app.camera.far = radius * 40 + 50;
  app.camera.updateProjectionMatrix();
  app.controls.update();
}

app.params.gui.add(ui, 'geometry', Object.keys(registry)).name('Geometry').onChange(build);
build(); // frames the camera to the first geometry

app.start();
