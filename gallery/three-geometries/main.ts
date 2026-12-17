// Gallery merge of talk/triangle, circles, jacobi and equidistants: the same
// construction in H², E² and S² side by side, chosen from one menu.
//
// All three panels run the same code on SpaceForm2(k) for k = −1, 0, 1 — only k
// differs. H² is drawn in the Poincaré disk (the conformal chart at k = −1), E² as a
// flat square, S² as the round sphere, origin facing the viewer. Every curve is the
// geometry's own exp / geodesic / transvection, so the differences are the geometry's.
//
//   triangle      one triangle, carried around by isometries; its angle sum
//   circles       a geodesic circle of growing radius; circumference against 2πr
//   spray         a thin fan of geodesics from one point (geodesic deviation)
//   equidistants  a geodesic, the curves at fixed distance from it, and its normals

import * as THREE from 'three';
import { Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SpaceForm2 } from '../../src/geometry/SpaceForm2';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { makePolarGridMaterial } from '../../src/render/materials/gridMaterial';
import { createTalkApp, PALETTE } from '../../talk/_shared/theme';
import {
  addBar, addDock, curvatureInk, installHouseStyle, label, lookFromUrl, oklchColor, playButton, select, sep,
} from '../_gallery/house';

type Construction = 'triangle' | 'circles' | 'spray' | 'equidistants';
const CONSTRUCTIONS: Array<{ value: Construction; label: string }> = [
  { value: 'triangle', label: 'Geodesic triangle' },
  { value: 'circles', label: 'Geodesic circle' },
  { value: 'spray', label: 'Spray of geodesics' },
  { value: 'equidistants', label: 'Equidistant curves' },
];
const params = new URLSearchParams(location.search);
let construction: Construction = CONSTRUCTIONS.find((c) => c.value === params.get('show'))?.value ?? 'triangle';
let playing = params.get('play') !== '0';
let time = Number(params.get('t') ?? 0) || 0;

const LOOK = lookFromUrl();
installHouseStyle(LOOK);

const { app } = createTalkApp({ cameraDistance: 9 });
app.camera.position.set(0, 0, 9.5);
app.controls.target.set(0, 0, 0);
app.controls.enableRotate = false;
app.controls.update();

const SIZE = 1.45; // display radius of each panel
const PAPER = new THREE.Color(0xf7f5f0);
const srgb = (c: THREE.Color | number): THREE.Color => new THREE.Color(c).convertLinearToSRGB();

interface PanelGeo {
  k: number;
  name: string;
  G: SpaceForm2;
  group: THREE.Group;
  /** A point of the geometry → panel-local position. */
  at(p: Vector3): Vector3;
  /** Tube radius at p for an intrinsic width w (charts shrink toward their boundary). */
  width(p: Vector3, w: number): number;
  /** Is the point inside the drawn panel? (the flat square is a finite patch) */
  inside(p: Vector3): boolean;
  ink: THREE.Color;
  curves: THREE.Mesh;
  thin: THREE.Mesh;
  dots: THREE.Mesh;
  caption: HTMLDivElement;
}

// ── the three panels ────────────────────────────────────────────────────────

function chartBackground(k: number): THREE.Mesh {
  // geodesic polar grid painted from k alone (as in talk/curvature-flow)
  const u = {
    uK: { value: k }, uDR: { value: 0.4 }, uDTH: { value: (2 * Math.PI) / 12 },
    uBase: { value: srgb(curvatureInk(k, 1, 1).lerp(PAPER, 0.45)) },
    uLine: { value: srgb(PALETTE.slateDark) }, uSpoke: { value: srgb(PALETTE.slate) }, uBoundary: { value: srgb(PALETTE.ink) },
    uHalf: { value: k < 0 ? 2.0 : 2.15 },
  };
  return new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.ShaderMaterial({
    uniforms: u, transparent: true,
    vertexShader: /* glsl */ `varying vec2 vPos; void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uK, uDR, uDTH, uHalf; uniform vec3 uBase, uLine, uSpoke, uBoundary; varying vec2 vPos;
      void main() {
        float k = uK, rho = length(vPos);
        float edge = k < 0.0 ? 2.0 / sqrt(-k) - rho : uHalf - max(abs(vPos.x), abs(vPos.y));
        float fe = fwidth(edge);
        if (edge < -fe) discard;
        float d = rho;
        if (k < 0.0) { float r = sqrt(-k); float x = min(r * rho * 0.5, 0.999999); d = (1.0 / r) * log((1.0 + x) / (1.0 - x)); }
        float th = atan(vPos.y, vPos.x);
        vec3 col = uBase;
        { float c = d / uDR; float dd = abs(fract(c - 0.5) - 0.5); float fw = fwidth(c);
          col = mix(col, uLine, (1.0 - smoothstep(0.0, fw * 1.5, dd)) * (1.0 - smoothstep(0.35, 0.8, fw)) * 0.45); }
        { float a = th / uDTH; float w = min(fwidth(a), 0.5); float dd = abs(fract(a - 0.5) - 0.5);
          col = mix(col, uSpoke, (1.0 - smoothstep(0.0, w * 1.2, dd)) * smoothstep(0.0, uDR * 0.6, rho) * 0.5); }
        if (k < 0.0) col = mix(col, uBoundary, 1.0 - smoothstep(0.0, fe * 2.0, abs(edge)));
        gl_FragColor = vec4(col, smoothstep(-fe, 0.0, edge));
      }`,
  }));
}

function sphereBackground(): THREE.Mesh {
  const G = new SpaceForm2(1);
  const NU = 64, NV = 96;
  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const r = (Math.PI * i) / NU;
    for (let j = 0; j <= NV; j++) {
      const th = (2 * Math.PI * j) / NV;
      const p = G.polar(r, th);
      pos.push(p.y, p.z, p.x);
      par.push(r * Math.cos(th), r * Math.sin(th));
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = makePolarGridMaterial({
    base: 0xffffff, opacity: 1,
    rings: { spacing: 0.4, color: PALETTE.slate, width: 1.1 },
    spokes: { count: 12, color: PALETTE.slate, width: 0.9 },
  });
  m.color.copy(curvatureInk(1, 1, 1).lerp(PAPER, 0.3));
  m.roughness = 0.6;
  return new THREE.Mesh(g, m);
}

const tubeMat = (c: THREE.Color): THREE.MeshPhysicalMaterial => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.3 });

function makePanel(k: number, name: string): PanelGeo {
  const G = new SpaceForm2(k);
  const group = new THREE.Group();
  // flat is the neutral middle of the curvature scale; give its curves a dark neutral so they read
  const ink = k === 0 ? oklchColor(0.42, 0.03, 95) : curvatureInk(k, 1);
  let at: (p: Vector3) => Vector3;
  let width: (p: Vector3, w: number) => number;
  let inside: (p: Vector3) => boolean = () => true;
  if (k > 0) {
    group.add(sphereBackground());
    at = (p) => new Vector3(p.y, p.z, p.x).multiplyScalar(1.012);
    width = (_p, w) => 0.5 * w; // the charts are drawn at half scale (radius 2 → SIZE)
    group.scale.setScalar(SIZE);
    group.rotation.set(0.28, -0.22, 0);
  } else {
    group.add(chartBackground(k));
    const M = new SpaceFormDisk(G);
    at = (p) => M.project(p).setZ(0.01);
    width = (p, w) => w * M.scaleAt(p);
    if (k === 0) inside = (p) => Math.abs(p.y) <= 2.15 && Math.abs(p.z) <= 2.15;
    group.scale.setScalar(SIZE / 2);
  }
  const curves = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat(ink));
  const thin = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat(k === 0 ? oklchColor(0.6, 0.03, 95) : curvatureInk(k, 1, 0.35)));
  const dots = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.4 }));
  group.add(curves, thin, dots);
  app.scene.add(group);
  const caption = document.createElement('div');
  caption.className = 'g-status';
  caption.style.cssText = 'position:fixed;transform:translateX(-50%);bottom:auto;max-width:30vw';
  document.body.appendChild(caption);
  return { k, name, G, group, at, width, inside, ink, curves, thin, dots, caption };
}

const panels = [makePanel(-1, 'Hyperbolic plane'), makePanel(0, 'Euclidean plane'), makePanel(1, 'Sphere')];

// ── geometry helpers ────────────────────────────────────────────────────────

const setGeom = (m: THREE.Mesh, all: THREE.BufferGeometry[]): void => {
  m.geometry.dispose();
  all.filter((g) => !g.getAttribute('position')).forEach((g) => g.dispose());
  const list = all.filter((g) => g.getAttribute('position'));
  m.geometry = list.length ? (mergeGeometries(list) ?? new THREE.BufferGeometry()) : new THREE.BufferGeometry();
  list.forEach((g) => g.dispose());
};
function curveTube(P: PanelGeo, pts: Vector3[], w: number): THREE.BufferGeometry {
  // keep only the runs inside the panel
  const runs: Vector3[][] = [];
  let cur: Vector3[] = [];
  for (const p of pts) {
    if (P.inside(p)) cur.push(p);
    else { if (cur.length > 1) runs.push(cur); cur = []; }
  }
  if (cur.length > 1) runs.push(cur);
  const gs = runs.map((run) => buildTubeGeometry(run.map((p) => P.at(p)), run.map((p) => P.width(p, w)), 8));
  if (gs.length === 1) return gs[0];
  const g = gs.length ? mergeGeometries(gs) ?? new THREE.BufferGeometry() : new THREE.BufferGeometry();
  if (gs.length > 1) gs.forEach((x) => x.dispose());
  return g;
}
function dot(P: PanelGeo, p: Vector3, r: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(P.width(p, r), 14, 10);
  const c = P.at(p);
  g.translate(c.x, c.y, c.z);
  return g;
}
const eX = new Vector3(0, 1, 0), eY = new Vector3(0, 0, 1);
const dir = (a: number): Vector3 => new Vector3(0, Math.cos(a), Math.sin(a));
const angleBetween = (G: SpaceForm2, a: Vector3, u: Vector3, w: Vector3): number =>
  Math.acos(Math.max(-1, Math.min(1, G.metric(a, u, w) / Math.sqrt(G.metric(a, u, u) * G.metric(a, w, w)))));

// ── the constructions ───────────────────────────────────────────────────────

function triangle(P: PanelGeo, t: number): string {
  const G = P.G, o = G.origin();
  // one isometry g(t) = translate ∘ rotate carries the same triangle around
  const wander = 0.75 * Math.sin(0.23 * t), heading = 0.9 + 0.17 * t;
  const g = G.compose(G.transvection(o, dir(heading), wander), G.rotateAboutOrigin(0.31 * t));
  const v = [0, 1, 2].map((i) => G.apply(g, G.polar(0.95, Math.PI / 2 + (2 * Math.PI * i) / 3)));
  const edges: THREE.BufferGeometry[] = [];
  for (let e = 0; e < 3; e++) {
    const geo = G.geodesic(v[e], v[(e + 1) % 3]);
    const pts: Vector3[] = [];
    for (let i = 0; i <= 40; i++) pts.push(geo(i / 40));
    edges.push(curveTube(P, pts, 0.032));
  }
  setGeom(P.curves, edges);
  setGeom(P.thin, []);
  setGeom(P.dots, v.map((p) => dot(P, p, 0.06)));
  let sum = 0;
  for (let i = 0; i < 3; i++) sum += angleBetween(G, v[i], G.log(v[i], v[(i + 1) % 3]), G.log(v[i], v[(i + 2) % 3]));
  return `angles sum to ${((sum * 180) / Math.PI).toFixed(1)}°`;
}

function circles(P: PanelGeo, t: number): string {
  const G = P.G, o = G.origin();
  const r = 0.15 + 1.35 * (0.5 - 0.5 * Math.cos(0.45 * t));
  const ring: Vector3[] = [];
  for (let i = 0; i <= 96; i++) ring.push(G.polar(r, (2 * Math.PI * i) / 96));
  const spoke: Vector3[] = [];
  for (let i = 0; i <= 24; i++) spoke.push(G.polar((r * i) / 24, 0));
  setGeom(P.curves, [curveTube(P, ring, 0.032)]);
  setGeom(P.thin, [curveTube(P, spoke, 0.018)]);
  setGeom(P.dots, [dot(P, o, 0.055)]);
  const C = 2 * Math.PI * G.circumRadius(r);
  return `r = ${r.toFixed(2)}, circumference = ${(C / (2 * Math.PI * r)).toFixed(3)} × 2πr`;
}

function spray(P: PanelGeo, t: number): string {
  const G = P.G, o = G.origin();
  const src = G.exp(o, eX, -1.45);
  const tr = G.transvection(o, eX, -1.45);
  const L = 0.05 + 3.0 * Math.min(1, ((0.18 * t) % 1.25));
  const rays: THREE.BufferGeometry[] = [];
  const COUNT = 11, HALF = (22 * Math.PI) / 180;
  const ends: Vector3[] = [];
  for (let n = 0; n < COUNT; n++) {
    const a = -HALF + (2 * HALF * n) / (COUNT - 1);
    const pts: Vector3[] = [];
    for (let i = 0; i <= 60; i++) pts.push(G.apply(tr, G.exp(o, dir(a), (L * i) / 60)));
    ends.push(pts[pts.length - 1]);
    rays.push(curveTube(P, pts, 0.016));
  }
  setGeom(P.curves, rays);
  setGeom(P.thin, []);
  setGeom(P.dots, [dot(P, src, 0.06)]);
  const spread = G.distance(ends[0], ends[ends.length - 1]);
  return `at length ${L.toFixed(2)} the outer rays are ${spread.toFixed(2)} apart`;
}

function equidistants(P: PanelGeo, t: number): string {
  const G = P.G, o = G.origin();
  const slide = 0.6 * Math.sin(0.25 * t);
  const S = 2.4;
  const at = (s: number, d: number): Vector3 => G.apply(G.transvection(o, eX, s + slide), G.exp(o, eY, d));
  const line = (d: number): Vector3[] => { const pts: Vector3[] = []; for (let i = 0; i <= 80; i++) pts.push(at(-S + (2 * S * i) / 80, d)); return pts; };
  const normal = (s: number): Vector3[] => { const pts: Vector3[] = []; for (let i = 0; i <= 40; i++) pts.push(at(s, -1.2 + (2.4 * i) / 40)); return pts; };
  const thick = [curveTube(P, line(0), 0.034)];
  const thin: THREE.BufferGeometry[] = [];
  for (const d of [-0.9, -0.6, -0.3, 0.3, 0.6, 0.9]) thick.push(curveTube(P, line(d), 0.016));
  for (let s = -2.1; s <= 2.11; s += 0.42) thin.push(curveTube(P, normal(s), 0.018));
  setGeom(P.curves, thick);
  setGeom(P.thin, thin);
  setGeom(P.dots, []);
  // the curve at distance d has geodesic curvature tanh d (H²), 0 (E²), tan d (S²);
  // it bends toward the geodesic in H² (the d-neighbourhood is convex) and away in S²
  const d = 0.6;
  const kg = P.k < 0 ? Math.tanh(d) : P.k > 0 ? Math.tan(d) : 0;
  return P.k === 0 ? 'the curves at fixed distance are straight lines' : P.k < 0
    ? `at distance 0.6 they bend toward it, κ = ${kg.toFixed(2)}`
    : `at distance 0.6 they bend away, κ = ${kg.toFixed(2)}`;
}

const BUILD: Record<Construction, (P: PanelGeo, t: number) => string> = { triangle, circles, spray, equidistants };

// ── layout ──────────────────────────────────────────────────────────────────

function layout(): void {
  const narrow = window.innerWidth < 760;
  const fovY = (app.camera.fov * Math.PI) / 180;
  const dist = app.camera.position.z;
  const halfH = Math.tan(fovY / 2) * dist, halfW = halfH * app.camera.aspect;
  // wide: in a row; narrow: in a column laid out in screen space — the height above the controls cut
  // into three slots, each a panel and, under it, its two caption lines, nothing overlapping
  let pos: Array<[number, number]>;
  if (narrow) {
    const W = window.innerWidth, H = window.innerHeight;
    const dockTop = (document.querySelector('.g-dock') as HTMLElement | null)?.getBoundingClientRect().top ?? H - 90;
    const top = 14, avail = dockTop - 10 - top, slot = avail / 3, CAP = 44, GAP = 10;
    const diam = Math.max(60, Math.min(slot - CAP - GAP, 0.78 * W));   // panel extent in px
    const pxPerWorld = diam / (2 * 1.1 * SIZE);                       // the flat chart is ~1.1·SIZE half-wide
    app.camera.position.z = H / (pxPerWorld * 2 * Math.tan(fovY / 2));
    pos = [0, 1, 2].map((i) => {
      const cy = top + i * slot + (slot - CAP - GAP - diam) / 2 + diam / 2;   // panel centre, px from the top
      return [0, (H / 2 - cy) / pxPerWorld] as [number, number];
    });
  } else {
    pos = [[-3.55, 0.05], [0, 0.05], [3.55, 0.05]];
    app.camera.position.z = 9.5;
  }
  app.camera.updateProjectionMatrix();
  panels.forEach((P, i) => {
    P.group.position.set(pos[i][0], pos[i][1], 0);
    const dz = app.camera.position.z;
    const hH = Math.tan(fovY / 2) * dz, hW = hH * app.camera.aspect;
    const sx = (0.5 + pos[i][0] / (2 * hW)) * window.innerWidth;
    const syWorld = pos[i][1] - 1.1 * SIZE - (narrow ? 0.02 : 0.12);
    const sy = (0.5 - syWorld / (2 * hH)) * window.innerHeight;
    P.caption.style.left = `${sx}px`;
    P.caption.style.top = `${sy}px`;
    P.caption.style.maxWidth = narrow ? '80vw' : '30vw';
    P.caption.style.fontSize = narrow ? '13.5px' : '16px';
  });
  void halfW; void dist;
}

// ── controls ────────────────────────────────────────────────────────────────

const dock = addDock();
const bar = addBar(dock);
const sel = select(CONSTRUCTIONS, construction, (v) => { construction = v as Construction; refresh(); });
const play = playButton(playing, (on) => { playing = on; });
bar.append(label('Show'), sel, sep(), play.el);

function refresh(): void {
  for (const P of panels) {
    const note = BUILD[construction](P, time);
    P.caption.innerHTML = '';
    const b = document.createElement('span');
    b.style.cssText = 'font-style:normal;display:block';
    b.textContent = P.name;
    P.caption.append(b, document.createTextNode(note));
  }
}

layout();
window.addEventListener('resize', layout);
refresh();
app.addAnimateCallback((_t, dt) => {
  if (!playing) return;
  time += dt;
  refresh();
});
app.start();
