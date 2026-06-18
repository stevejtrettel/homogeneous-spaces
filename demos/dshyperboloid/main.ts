import * as THREE from 'three';
import { App } from '../../src/core/App';

// Cross-section of dS₃ that kills the (x₂,x₃) rotation (set x₃=0): the dS₂ one-sheeted
// hyperboloid  −x₀²+x₁²+x₂²=1, drawn with time x₀ vertical. Its horizontal circles ARE the
// spatial spheres (∩ x₃=0), radius cosh τ. Coloured by the three zones of each sphere:
//   • static cap   (ψ<ψ_max=arccos tanh|τ|, s<1)   — what the observer holds; never a whole sphere
//   • equatorial band (s>1)                        — the LARGE circles, behind both horizons
//   • antipodal cap                                — the antipodal observer's patch
// The pseudosphere meridian (the surface's cross-section) climbs from the static cap, through the
// horizon, into the expanding equatorial band toward ℐ⁺.  (See desitter-pseudosphere-embedding.md §5.2.)
const app = new App({ cameraDistance: 6 });
const T = 7; // x₀ range (global time extent shown)

const ORANGE = new THREE.Color(0xff8c42); // static cap (s<1)
const TEAL = new THREE.Color(0x2bb3a3);   // equatorial band (s>1): the large circles
const GRAY = new THREE.Color(0x586074);   // antipodal cap

// --- the hyperboloid surface, vertex-coloured by zone ---
function hyperboloid(): THREE.Object3D {
  const Nt = 120, Nf = 220;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i <= Nt; i++) {
    const t = -T + (2 * T * i) / Nt;
    const R = Math.sqrt(1 + t * t);
    const psiMax = Math.acos(Math.tanh(Math.abs(t)));
    for (let j = 0; j <= Nf; j++) {
      const phi = (2 * Math.PI * j) / Nf;
      pos.push(R * Math.cos(phi), t, R * Math.sin(phi)); // render = (x₁, x₀, x₂)
      const psi = Math.acos(Math.cos(phi)); // polar angle from observer pole ∈[0,π]
      const c = psi < psiMax ? ORANGE : psi < Math.PI - psiMax ? TEAL : GRAY;
      col.push(c.r, c.g, c.b);
    }
  }
  const W = Nf + 1;
  for (let i = 0; i < Nt; i++) for (let j = 0; j < Nf; j++) {
    const a = i * W + j, b = (i + 1) * W + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  (mesh as any).dispose = () => { g.dispose(); m.dispose(); };
  return mesh;
}

// --- a horizontal circle (spatial sphere ∩ x₃=0) at global time x₀=t ---
function sphereCircle(t: number, color: number, tube = 0.02): THREE.Object3D {
  const R = Math.sqrt(1 + t * t);
  const g = new THREE.TorusGeometry(R, tube, 10, 120);
  const m = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(g, m); mesh.rotation.x = Math.PI / 2; mesh.position.y = t;
  (mesh as any).dispose = () => { g.dispose(); m.dispose(); };
  return mesh;
}

// --- a worldline φ=const (observer at φ=0, antipode at φ=π) ---
function worldline(phi: number, color: number): THREE.Object3D {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 100; i++) { const t = -T + (2 * T * i) / 100, R = Math.sqrt(1 + t * t); pts.push(new THREE.Vector3(R * Math.cos(phi), t, R * Math.sin(phi))); }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 100, 0.025, 8, false);
  const m = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(g, m);
  (mesh as any).dispose = () => { g.dispose(); m.dispose(); };
  return mesh;
}

// --- the pseudosphere meridian (surface cross-section, θ=0), eq (4.2): x₂=e^{-σ} ---
function meridian(): THREE.Object3D {
  const SIG_STAR = 0.5 * Math.log(2);
  const pts: THREE.Vector3[] = [];
  for (let sg = SIG_STAR; sg > -2.7; sg -= 0.01) {
    const mu = Math.sqrt(Math.max(0, 2 * Math.exp(-2 * sg) - 1)), chi = -Math.atan(mu), e = Math.exp(-sg);
    const x0 = (1 / Math.SQRT2) * (Math.sinh(chi) + mu * Math.cosh(chi));
    const x1 = (1 / Math.SQRT2) * (Math.cosh(chi) + mu * Math.sinh(chi));
    if (x0 > T) break;
    pts.push(new THREE.Vector3(x1, x0, e)); // render = (x₁, x₀, x₂=e^{-σ})
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, 0.045, 10, false);
  const m = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  const mesh = new THREE.Mesh(g, m);
  (mesh as any).dispose = () => { g.dispose(); m.dispose(); };
  return mesh;
}

const grp = new THREE.Group();
grp.add(hyperboloid());
grp.add(sphereCircle(0, 0xffffff, 0.03)); // throat (smallest sphere)
for (const t of [-5, -3, 3, 5]) grp.add(sphereCircle(t, 0x9fb0c8, 0.015));
grp.add(worldline(0, 0xff5a3c));    // the observer
grp.add(worldline(Math.PI, 0x8892a6)); // antipode
grp.add(meridian());
app.scene.add(grp);

const info = document.createElement('div');
info.style.cssText =
  'position:fixed;left:12px;bottom:12px;font:12px/1.5 ui-monospace,monospace;color:#cdd6e4;background:rgba(11,14,20,.78);padding:9px 11px;border-radius:6px;pointer-events:none;white-space:pre';
info.textContent =
  'dS₃ cross-section (x₃=0) = dS₂ hyperboloid;  time x₀ vertical, spatial spheres = horizontal circles.\n' +
  '■ orange  static patch (s<ρ) — only a polar cap; a hemisphere at the throat, never a whole sphere\n' +
  '■ teal    equatorial band (s>ρ) — the LARGE circles, behind the horizon; widens as spheres expand\n' +
  '■ gray    antipodal observer\'s cap        ── red = observer worldline,  yellow = pseudosphere meridian\n' +
  'The meridian leaves the orange cap, crosses the horizon, and climbs the teal band toward ℐ⁺.';
document.body.appendChild(info);

app.camera.position.set(10, 6, 12);
app.controls.target.set(0, 1.5, 0);
app.controls.update();
app.start();
