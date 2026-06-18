import * as THREE from 'three';
import { Vector3, Matrix3 } from 'three';
import { App } from '../../src/core/App';
import { Spherical2 } from '../../src/geometry/Spherical2';
import { Hyperbolic2 } from '../../src/geometry/Hyperbolic2';
import { DeSitter2 } from '../../src/geometry/DeSitter2';
import { AntiDeSitter2 } from '../../src/geometry/AntiDeSitter2';
import { HyperboloidModel } from '../../src/models/HyperboloidModel';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';

// Embedding (quadric-in-R³) views of the four 2D constant-curvature geometries, each
// foliated by circles, with the symmetry that moves the foliation animated on it:
//   S²   sphere            — latitude circles, a ROTATION slides the pole
//   H²   two-sheet bowl     — geodesic circles, a BOOST slides the centre
//   dS²  one-sheet (time ↑) — SPACELIKE circles (τ=const), a BOOST tilts the slicing
//   AdS² one-sheet (space ↑)— timelike circles, an (AdS-Rindler) BOOST acts
// The translucent quadric is symmetry-INVARIANT (fixed); the bright circles are carried by
// the symmetry — showing the slicing is not preserved though the geometry is (homogeneity).
const app = new App({ cameraDistance: 6 });
const mesh = new MeshBackend();

/** A boost in the (i,j) plane (i timelike): [[cosh,sinh],[sinh,cosh]]; rest identity. */
function boostPlane(i: number, j: number, b: number): Matrix3 {
  const m = new Matrix3(); const e = m.elements; const ch = Math.cosh(b), sh = Math.sinh(b);
  e[i * 3 + i] = ch; e[j * 3 + i] = sh; e[i * 3 + j] = sh; e[j * 3 + j] = ch;
  return m;
}
/** A Euclidean rotation in the (i,j) plane: [[cos,-sin],[sin,cos]]. */
function rotPlane(i: number, j: number, a: number): Matrix3 {
  const m = new Matrix3(); const e = m.elements; const c = Math.cos(a), s = Math.sin(a);
  e[i * 3 + i] = c; e[j * 3 + i] = s; e[i * 3 + j] = -s; e[j * 3 + j] = c;
  return m;
}

interface Cfg {
  geom: any; up: number;
  surf: (u: number, v: number) => Vector3; uRange: [number, number]; vRange: [number, number];
  circles: number[]; circle: (p: number, ang: number) => Vector3; // p = slice value, ang∈[0,2π]
  sym: (t: number) => Matrix3; amp: number; note: string;
}

function configs(): Record<string, Cfg> {
  const s2 = new Spherical2(1), h2 = new Hyperbolic2(-1), ds2 = new DeSitter2(1), ads2 = new AntiDeSitter2(-1);
  return {
    'S² (sphere)': {
      geom: s2, up: 2,
      surf: (th, ph) => new Vector3(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)),
      uRange: [0.04, Math.PI - 0.04], vRange: [0, 2 * Math.PI],
      circles: [Math.PI / 6, Math.PI / 3, Math.PI / 2, 2 * Math.PI / 3, 5 * Math.PI / 6],
      circle: (th, ph) => new Vector3(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)),
      sym: (a) => rotPlane(0, 2, a), amp: 1.3,
      note: 'latitude circles; a ROTATION moves the pole — the foliation slides, the sphere is fixed.',
    },
    'H² (hyperboloid bowl)': {
      geom: h2, up: 0,
      surf: (r, ph) => new Vector3(Math.cosh(r), Math.sinh(r) * Math.cos(ph), Math.sinh(r) * Math.sin(ph)),
      uRange: [0, 2.2], vRange: [0, 2 * Math.PI],
      circles: [0.5, 1, 1.5, 2],
      circle: (r, ph) => new Vector3(Math.cosh(r), Math.sinh(r) * Math.cos(ph), Math.sinh(r) * Math.sin(ph)),
      sym: (b) => boostPlane(0, 1, b), amp: 1.1,
      note: 'geodesic circles; a BOOST (hyperbolic translation) moves the centre.',
    },
    'dS² (time vertical)': {
      geom: ds2, up: 0,
      surf: (ta, ph) => new Vector3(Math.sinh(ta), Math.cosh(ta) * Math.cos(ph), Math.cosh(ta) * Math.sin(ph)),
      uRange: [-2, 2], vRange: [0, 2 * Math.PI],
      circles: [-1.5, -0.75, 0, 0.75, 1.5],
      circle: (ta, ph) => new Vector3(Math.sinh(ta), Math.cosh(ta) * Math.cos(ph), Math.cosh(ta) * Math.sin(ph)),
      sym: (b) => boostPlane(0, 1, b), amp: 1.1,
      note: 'SPACELIKE slicing (τ=const circles); a BOOST tilts the slicing — τ-translation is NOT a symmetry, but the boost is.',
    },
    'AdS² (space vertical)': {
      geom: ads2, up: 2,
      surf: (s, t) => new Vector3(Math.cosh(s) * Math.cos(t), Math.cosh(s) * Math.sin(t), Math.sinh(s)),
      uRange: [-2, 2], vRange: [0, 2 * Math.PI],
      circles: [-1.5, -0.75, 0, 0.75, 1.5],
      circle: (s, t) => new Vector3(Math.cosh(s) * Math.cos(t), Math.cosh(s) * Math.sin(t), Math.sinh(s)),
      sym: (b) => boostPlane(0, 2, b), amp: 1.0,
      note: 'the embedding circles are TIMELIKE (closed timelike curves); an AdS-Rindler boost acts.',
    },
  };
}
const registry = configs();

const info = document.createElement('div');
info.style.cssText =
  'position:fixed;left:12px;bottom:12px;font:13px/1.45 ui-monospace,monospace;color:#cdd6e4;background:rgba(11,14,20,.72);padding:9px 11px;border-radius:6px;pointer-events:none;white-space:pre;max-width:60ch';
document.body.appendChild(info);

let current = new THREE.Group();
app.scene.add(current);

// Persistent animation: one callback drives the current circles' boost each frame.
let posed: { setPose(p: Matrix3): void }[] = [];
let poseFn: (t: number) => Matrix3 = () => new Matrix3();
app.addAnimateCallback((time) => { const m = poseFn(time); for (const c of posed) c.setPose(m); });

function build(name: string): void {
  current.children.slice().forEach((c) => (c as any).dispose?.());
  app.scene.remove(current);
  current = new THREE.Group();
  app.scene.add(current);
  posed = [];

  const cfg = registry[name];
  const model = new HyperboloidModel(cfg.geom, cfg.up);

  // the quadric surface — symmetry-invariant, drawn fixed and translucent
  const surface = new GeoSurface<Vector3>(cfg.surf, cfg.uRange[0], cfg.uRange[1], cfg.vRange[0], cfg.vRange[1]);
  current.add(mesh.surface(surface, model, { color: 0x3a6ea5, opacity: 0.22, uSegments: 48, vSegments: 80 }));

  // the foliation circles — carried by the animated symmetry
  poseFn = (time: number) => cfg.sym(cfg.amp * Math.sin(0.7 * time));
  for (const p of cfg.circles) {
    const isCentre = Math.abs(p) < 1e-6 || (name.startsWith('S²') && Math.abs(p - Math.PI / 2) < 1e-6);
    const c = new GeoCurve<Vector3>((t) => cfg.circle(p, 2 * Math.PI * t), 0, 1);
    const ct = mesh.curve(c, model, { color: isCentre ? 0xffe066 : 0xff8c42, width: 0.03 });
    current.add(ct);
    posed.push(ct);
  }

  info.textContent = `${name}\n${cfg.note}\nTranslucent quadric = the whole space (fixed); bright circles = the slicing, carried by the symmetry.`;
  frameCamera();
}

function frameCamera(): void {
  const box = new THREE.Box3().setFromObject(current);
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3());
  const radius = Math.max(0.6, box.getSize(new THREE.Vector3()).length() / 2);
  app.controls.target.copy(c);
  app.camera.position.copy(c).addScaledVector(new THREE.Vector3(1, 0.5, 1.2).normalize(), radius * 2.3);
  app.camera.near = Math.max(0.01, radius * 0.02);
  app.camera.far = radius * 40 + 50;
  app.camera.updateProjectionMatrix();
  app.controls.update();
}

const ui = { geometry: 'dS² (time vertical)' };
app.params.gui.add(ui, 'geometry', Object.keys(registry)).name('Geometry').onChange(build);
build(ui.geometry);
app.start();
