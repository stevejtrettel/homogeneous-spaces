// An arbitrary surface of revolution in de Sitter dS₃ that CROSSES the cosmological
// horizon — the dS sibling of `minkowski-revolution` / `ads-revolution`.
//
// Revolution is about the central observer's timelike worldline. The meridian lives
// on the dS₂  −x₀²+x₁²+r²=ρ²  (metric −dt²+cosh²t dβ²); a SPACELIKE curve there, with
// orbit radius r = ρ·cosh t·sin β, sweeps from inside the static patch (r<ρ) OUT past
// the cosmological horizon r=ρ and back. The static chart would wall off at the
// horizon, so this is drawn in the GLOBAL chart (orbit radius out, global time t up),
// regular across the horizon.
//
// LEFT  — the meridian in the (orbit radius r, global time t) plane: the static
//         patch r<ρ (yellow), beyond the horizon r>ρ (orange), the horizon r=ρ (gold),
//         and the spacelike generating curve crossing it.
// RIGHT — that curve revolved about the time axis: the surface bulges OUT through the
//         gold horizon cylinder r=ρ and back in.
//
//   npm run talk desitter-revolution

import * as THREE from 'three';
import { fitGroup } from '../_shared/layout';
import { smoothstep as smooth, triangleWave } from '../../src/anim/easing';
import { Vector3 } from 'three';
import { createTalkApp, PALETTE, FAMILIES, mixHex, TWO_PI } from '../_shared/theme';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { buildTubeGeometry } from '../../src/render/mesh/tube';

const RHO = 1;
const VS = 1.5; // vertical (global-time) scale
const STATIC = 0xe8c020;            // static patch (r < ρ)
const BEYOND = FAMILIES.spherical.surface; // beyond the horizon (r > ρ)
const NU = 200, NV = 120;

const { app } = createTalkApp({ cameraDistance: 6.6 });
app.camera.position.set(0.2, 1.0, 6.6);
app.controls.target.set(0.2, 0.2, 0);
app.controls.update();

const SLICE_X = -1.9, REV_X = 1.9, SLICE_HALF = 1.7, REV_HALF = 1.95;

// The spacelike meridian on the dS₂ (metric −dt²+cosh²t dβ²): t(β)=T0+TA cos β, so
// |dt/dβ| < cosh t (spacelike). orbit radius r = ρ·cosh t·sin β crosses ρ twice.
const T0 = 0.5, TA = 0.42, BL = 0.32, BH = 2.82;
const betaOf = (u: number): number => BL + (BH - BL) * u;
const tOf = (beta: number): number => T0 + TA * Math.cos(beta);
const rOf = (beta: number): number => RHO * Math.cosh(tOf(beta)) * Math.sin(beta);


// ── RIGHT: the global-chart surface of revolution, crossing the horizon ─────────
const cyl = new THREE.Group();
app.scene.add(cyl);
const place = (t: number, beta: number, phi: number): Vector3 => { const r = RHO * Math.cosh(t) * Math.sin(beta); return new Vector3(r * Math.cos(phi), VS * t, r * Math.sin(phi)); };

const pos: number[] = [], par: number[] = [];
for (let j = 0; j <= NV; j++) { const phi = (TWO_PI * j) / NV; for (let i = 0; i <= NU; i++) { const b = betaOf(i / NU); const p = place(tOf(b), b, phi); pos.push(p.x, p.y, p.z); par.push(i / NU, phi); } }
const idx: number[] = []; const stride = NU + 1;
for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1; idx.push(a, c, d, a, d, b); }
const surfGeo = new THREE.BufferGeometry();
surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
surfGeo.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
surfGeo.setIndex(idx); surfGeo.computeVertexNormals();
const surfMat = makeGridMaterial({
  base: FAMILIES.spherical.surface, opacity: 1,
  axes: [
    { along: 'u', spacing: 1 / 9, color: FAMILIES.spherical.curve, width: 1.3 },
    { along: 'v', spacing: TWO_PI / 24, color: mixHex(FAMILIES.spherical.curve, FAMILIES.spherical.surface, 0.4), width: 1.3 },
  ],
});
surfMat.side = THREE.DoubleSide;
const surf = new THREE.Mesh(surfGeo, surfMat); cyl.add(surf);
const INDICES_PER_SLICE = NU * 6;

// the cosmological HORIZON cylinder r = ρ (gold), the time axis, the generator.
const tLo = Math.min(tOf(BL), tOf(BH)), tHi = Math.max(tOf(BL), tOf(BH), T0); // global-time span
const hor = new THREE.Mesh(
  new THREE.CylinderGeometry(RHO, RHO, VS * (tHi - tLo) + 1.2, 96, 1, true),
  new THREE.MeshBasicMaterial({ color: PALETTE.yellow, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
);
hor.position.y = VS * (tLo + tHi) / 2; cyl.add(hor);
function tube(group: THREE.Group, pts: Vector3[], radius: number, color: number, opacity = 1): THREE.Mesh {
  const m = new THREE.Mesh(buildTubeGeometry(pts, pts.map(() => radius), 12), new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1, transparent: opacity < 1, opacity }));
  group.add(m); return m;
}
tube(cyl, [place(tHi + 0.25, 1e-3, 0), place(tLo - 0.25, 1e-3, 0)], 0.012, PALETTE.slate, 0.7); // axis (r≈0)
const genMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.spherical.curve, roughness: 0.3, clearcoat: 1 });
const gen = new THREE.Mesh(new THREE.BufferGeometry(), genMat); cyl.add(gen);
function setGenerator(theta: number): void {
  const pts = Array.from({ length: NU + 1 }, (_, i) => { const b = betaOf(i / NU); return place(tOf(b), b, theta); });
  gen.geometry.dispose(); gen.geometry = buildTubeGeometry(pts, pts.map(() => 0.02), 12);
}
fitGroup(cyl, REV_X, REV_HALF);

// ── LEFT: the meridian in the (orbit radius r, global time t) plane ─────────────
const slice = new THREE.Group();
app.scene.add(slice);
const sPt = (r: number, t: number): Vector3 => new Vector3(r, VS * t, 0);
const rMax = Math.max(...Array.from({ length: 101 }, (_, i) => rOf(betaOf(i / 100)))) + 0.25;
function band(rA: number, rB: number, color: number): void {
  const g = new THREE.PlaneGeometry(rB - rA, VS * (tHi - tLo) + 0.6);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  m.position.set((rA + rB) / 2, VS * (tLo + tHi) / 2, -0.02); slice.add(m);
}
band(0, RHO, STATIC);       // static patch r < ρ (yellow)
band(RHO, rMax, BEYOND);    // beyond the horizon r > ρ
tube(slice, [sPt(RHO, tLo - 0.25), sPt(RHO, tHi + 0.25)], 0.018, PALETTE.yellow);     // horizon r = ρ
tube(slice, [sPt(0, tLo - 0.25), sPt(0, tHi + 0.25)], 0.01, PALETTE.slate, 0.7);      // axis r = 0
tube(slice, Array.from({ length: NU + 1 }, (_, i) => { const b = betaOf(i / NU); return sPt(rOf(b), tOf(b)); }), 0.026, FAMILIES.spherical.curve); // the meridian
fitGroup(slice, SLICE_X, SLICE_HALF);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;bottom:4vh;left:50%;transform:translateX(-50%);z-index:10;font:500 13px ui-monospace,monospace;color:#2c2c2c;opacity:.74;text-align:center;max-width:84vw';
label.innerHTML = 'de Sitter dS₃: a spacelike surface of revolution that bulges OUT through the cosmological <b style="color:#caa21e">horizon</b> (r=ρ) and back — drawn in the global chart, regular across it';
document.body.appendChild(label);

// ── Animation: rotate + sweep the surface around the axis ───────────────────────
const CYCLE = 15;
app.addAnimateCallback((t, dt) => {
  cyl.rotation.y += 0.1 * dt;
  const tau = (t % CYCLE) / CYCLE;
  const phase = 2 * tau; const f = triangleWave(phase);
  const theta = Math.max(1e-3, smooth(f) * TWO_PI);
  surfGeo.setDrawRange(0, Math.floor((theta / TWO_PI) * NV) * INDICES_PER_SLICE);
  setGenerator(theta);
});

app.start();
