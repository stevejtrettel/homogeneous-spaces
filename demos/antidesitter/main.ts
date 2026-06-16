import * as THREE from 'three';
import { App } from '../../src/core/App';
import { AntiDeSitter2 } from '../../src/geometry/AntiDeSitter2';
import { AntiDeSitterConformal } from '../../src/models/lorentzian/AntiDeSitterConformal';
import { AntiDeSitterPoincare } from '../../src/models/lorentzian/AntiDeSitterPoincare';
import type { Model } from '../../src/models/types';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { GeoCurve } from '../../src/primitives/GeoCurve';

// anti-de Sitter AdS₂ in several coordinate charts (dropdown). Same scene
// language as Minkowski: yellow light-cone field + cyan null / red timelike /
// blue spacelike geodesics. Red = horizon, gray = conformal boundary.
const app = new App({ cameraDistance: 4.5 });
const geom = new AntiDeSitter2(-1);
const mesh = new MeshBackend();
const PI2 = Math.PI / 2;

const frame = (p: THREE.Vector3) => {
  const [a, b] = geom.nullBasis(p);
  return { time: a.clone().add(b).multiplyScalar(0.5), space: a.clone().sub(b).multiplyScalar(0.5), light: a };
};

interface Chart {
  model: Model<THREE.Vector3>;
  xs: number[];
  ys: number[];
  base: [number, number];
  geoL: number;
  decos: { axis: 'x' | 'y'; at: number; color?: number }[];
  cam: [number, number, number];
}
const charts: Record<string, Chart> = {
  'Global conformal': {
    model: new AntiDeSitterConformal(geom), xs: [-1, -0.5, 0, 0.5, 1], ys: [-1, -0.5, 0, 0.5, 1],
    base: [0, 0], geoL: 1.4, decos: [{ axis: 'x', at: PI2 }, { axis: 'x', at: -PI2 }], cam: [0, 0, 4.5],
  },
  'Poincaré patch': {
    model: new AntiDeSitterPoincare(geom), xs: [0.4, 0.9, 1.4, 2.0], ys: [-1.4, -0.7, 0, 0.7, 1.4],
    base: [1, 0], geoL: 1.3, decos: [{ axis: 'x', at: 0 }], cam: [1.1, 0, 4],
  },
};

let current = new THREE.Group();
app.scene.add(current);

function build(name: string): void {
  for (const c of current.children.slice()) {
    (c as any).dispose?.();
    (c as any).geometry?.dispose();
  }
  app.scene.remove(current);
  current = new THREE.Group();
  app.scene.add(current);

  const ch = charts[name];
  const model = ch.model;
  const un = (x: number, y: number) => model.unproject(new THREE.Vector3(x, y, 0));

  for (const x of ch.xs) {
    for (const y of ch.ys) {
      current.add(mesh.lightcone(new GeoPoint(un(x, y)), model, { armLength: 0.16, dotRadius: 0.028, color: 0xffe066 }));
    }
  }

  const o = un(ch.base[0], ch.base[1]);
  const f = frame(o);
  const geo = (v: THREE.Vector3, L: number, c: number) =>
    current.add(mesh.curve(new GeoCurve((s) => geom.exp(o, v, s), -L, L), model, { color: c, width: 0.018 }));
  geo(f.time, ch.geoL, 0xff5a3c);
  geo(f.space, ch.geoL, 0x4aa3ff);
  geo(f.light, ch.geoL * 0.6, 0x66ffff);

  for (const d of ch.decos) {
    const g = d.axis === 'x' ? new THREE.BoxGeometry(0.02, 14, 0.02) : new THREE.BoxGeometry(14, 0.02, 0.02);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: d.color ?? 0x55607a }));
    m.position.set(d.axis === 'x' ? d.at : 0, d.axis === 'y' ? d.at : 0, 0);
    current.add(m);
  }

  app.camera.position.set(ch.cam[0], ch.cam[1], ch.cam[2]);
  app.controls.target.set(ch.cam[0], ch.cam[1], 0);
  app.controls.update();
}

const ui = { chart: 'Global conformal' };
app.params.gui.add(ui, 'chart', Object.keys(charts)).name('Chart').onChange(build);
build('Global conformal');

app.start();
