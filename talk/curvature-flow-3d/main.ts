// The 3D continuous-curvature flow — the spatial twin of `curvature-flow`.
//
// ONE geometry — SpaceForm3(k), constant curvature k for any real k — through ONE
// chart — the unified conformal BALL — with k sweeping spherical → Euclidean →
// hyperbolic and back. A geodesic TETRAHEDRON of fixed edge lengths rides inside
// as lit tube meshes (its dihedral structure changing with k), wrapped by a shaded
// geodesic coordinate sphere (lat/long grid) whose render radius morphs; the
// Poincaré-ball boundary slides in from infinity for k < 0.
//
//   npm run talk curvature-flow-3d

import * as THREE from 'three';
import { Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SpaceForm3 } from '../../src/geometry/SpaceForm3';
import { SpaceFormBall3 } from '../../src/models/SpaceFormBall3';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';

const { app } = createTalkApp({ cameraDistance: 4 });
app.camera.position.set(2.6, 1.9, 3.0);
app.controls.target.set(0, 0, 0);
app.controls.update();

const K0 = 1.2;
const WHITE = new THREE.Color(0xffffff);

// A regular tetrahedron: four spatial directions, six geodesic edges.
const DIRS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((d) => {
  const v = new Vector3(d[0], d[1], d[2]).normalize();
  return new Vector4(0, v.x, v.y, v.z);
});
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
const R = 1.0; // intrinsic circumradius
const TUBE_W = 0.02;
const MS = 40;

const tetMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.euclidean.axis, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.3 });
const tetMesh = new THREE.Mesh(new THREE.BufferGeometry(), tetMat);
app.scene.add(tetMesh);

const vGeo = new THREE.SphereGeometry(0.05, 16, 12);
const vMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 });
const vMarkers = DIRS.map(() => { const m = new THREE.Mesh(vGeo, vMat); app.scene.add(m); return m; });

// A geodesic coordinate sphere of fixed intrinsic radius (lat/long grid in the
// shader). A geodesic sphere about the origin projects to a round sphere; only its
// render radius depends on k, so we just scale it.
const sphMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uBase: { value: new THREE.Color() }, uLine: { value: new THREE.Color(PALETTE.slateDark) }, uN: { value: 9.0 } },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uBase, uLine; uniform float uN; varying vec3 vDir;
    void main() {
      float lat = asin(clamp(vDir.y, -1.0, 1.0));   // parallels
      float lon = atan(vDir.z, vDir.x);             // meridians
      float a = lat * uN / 3.14159265;
      float b = lon * uN / 3.14159265;
      float la = abs(fract(a - 0.5) - 0.5);
      float lb = abs(fract(b - 0.5) - 0.5);
      float g = max(1.0 - smoothstep(0.0, fwidth(a) * 1.5, la), 1.0 - smoothstep(0.0, min(fwidth(b), 0.4) * 1.5, lb));
      gl_FragColor = vec4(mix(uBase, uLine, g), 0.12 + 0.5 * g);
    }
  `,
});
const sphMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 80, 56), sphMat);
app.scene.add(sphMesh);

// The Poincaré-ball boundary (k < 0).
const bMat = new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.07, side: THREE.BackSide });
const bMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), bMat);
app.scene.add(bMesh);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75';
document.body.appendChild(label);

const cEuc = new THREE.Color(FAMILIES.euclidean.axis);
const cHyp = new THREE.Color(FAMILIES.hyperbolic.axis);
const cSph = new THREE.Color(FAMILIES.spherical.axis);
function morphColor(k: number): THREE.Color {
  const c = cEuc.clone();
  return k < 0 ? c.lerp(cHyp, Math.min(1, -k / K0)) : c.lerp(cSph, Math.min(1, k / K0));
}

// The conformal (render) radius of a geodesic sphere of intrinsic radius r₀.
function rhoOf(k: number, r0: number): number {
  if (k > 0) { const r = Math.sqrt(k); return (2 / r) * Math.tan((r * r0) / 2); }
  if (k < 0) { const r = Math.sqrt(-k); return (2 / r) * Math.tanh((r * r0) / 2); }
  return r0;
}

function rebuild(k: number): void {
  const G = new SpaceForm3(k);
  const M = new SpaceFormBall3(G);
  const verts = DIRS.map((d) => G.exp(G.origin(), d, R));

  // Tetrahedron edges → one merged tube mesh.
  const geos = EDGES.map(([i, j]) => {
    const geo = G.geodesic(verts[i], verts[j]);
    const pts: Vector3[] = [];
    const radii: number[] = [];
    for (let s = 0; s <= MS; s++) { const gp = geo(s / MS); pts.push(M.project(gp)); radii.push(TUBE_W * M.scaleAt(gp)); }
    return buildTubeGeometry(pts, radii, 8);
  });
  tetMesh.geometry.dispose();
  tetMesh.geometry = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  tetMat.color.copy(morphColor(k));
  verts.forEach((v, i) => vMarkers[i].position.copy(M.project(v)));

  // Coordinate sphere + boundary.
  sphMesh.scale.setScalar(rhoOf(k, 1.35));
  sphMat.uniforms.uBase.value.copy(morphColor(k)).lerp(WHITE, 0.55);
  bMesh.visible = k < 0;
  if (k < 0) bMesh.scale.setScalar(2 / Math.sqrt(-k));

  label.textContent = `k = ${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`;
}

app.addAnimateCallback((t) => {
  rebuild(K0 * Math.sin(0.3 * t));
});

app.start();
