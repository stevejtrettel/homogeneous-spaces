import * as THREE from 'three';
import { App } from '../../src/core/App';
import { DeSitter2 } from '../../src/geometry/DeSitter2';
import { DeSitterConformal } from '../../src/models/lorentzian/DeSitterConformal';
import { DeSitterStatic } from '../../src/models/lorentzian/DeSitterStatic';
import { DeSitterFlat } from '../../src/models/lorentzian/DeSitterFlat';
import { DeSitterClosed } from '../../src/models/lorentzian/DeSitterClosed';
import { DeSitterPainleve } from '../../src/models/lorentzian/DeSitterPainleve';
import type { Model } from '../../src/models/types';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { GeoCurve } from '../../src/primitives/GeoCurve';

// de Sitter dS₂ in several coordinate charts (dropdown). Same scene language as
// Minkowski: yellow light-cone field + cyan null / red timelike / blue spacelike
// geodesics. Red lines = horizons, gray = conformal infinity / boundaries.
const app = new App({ cameraDistance: 6 });
const geom = new DeSitter2(1);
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
    model: new DeSitterConformal(geom), xs: [-2, -1, 0, 1, 2], ys: [-1, -0.5, 0, 0.5, 1],
    base: [0, 0], geoL: 2.8, decos: [{ axis: 'y', at: PI2 }, { axis: 'y', at: -PI2 }], cam: [0, 0, 6.5],
  },
  'Static patch': {
    model: new DeSitterStatic(geom), xs: [-0.8, -0.4, 0, 0.4, 0.8], ys: [-1, -0.5, 0, 0.5, 1],
    base: [0, 0], geoL: 1.4, decos: [{ axis: 'x', at: 1, color: 0xff4d4d }, { axis: 'x', at: -1, color: 0xff4d4d }], cam: [0, 0, 4],
  },
  'Painlevé (cones tilt!)': {
    model: new DeSitterPainleve(geom), xs: [0.2, 0.6, 1.0, 1.4, 1.8], ys: [-1, -0.5, 0, 0.5, 1],
    base: [0.3, 0], geoL: 1.0, decos: [{ axis: 'x', at: 1, color: 0xff4d4d }], cam: [1, 0, 4],
  },
  'Flat / inflation': {
    model: new DeSitterFlat(geom), xs: [-1, -0.5, 0, 0.5, 1], ys: [-1.5, -1.05, -0.6, -0.3],
    base: [0, -0.8], geoL: 1.1, decos: [{ axis: 'y', at: 0 }], cam: [0, -0.8, 3],
  },
  'Closed slicing': {
    model: new DeSitterClosed(geom), xs: [-2, -1, 0, 1, 2], ys: [-1, -0.5, 0, 0.5, 1],
    base: [0, 0], geoL: 2.5, decos: [], cam: [0, 0, 6],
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
