// Continuously interpolating between the constant-curvature planes.
//
// ONE geometry — SpaceForm2(k), constant curvature k for any real k — through ONE
// chart — the unified conformal disk — with k sweeping smoothly from spherical
// (k>0) through Euclidean (k=0) to hyperbolic (k<0) and back. The DOMAIN is shaded
// by a fragment shader that paints the geodesic polar coordinates (geodesic circles
// + radial geodesics) from k alone — morphing is just a uniform update. A geodesic
// triangle of fixed side lengths rides on top as a lit TUBE MESH; its angle sum
// passes through π as k flows. Nothing is faked — the same code runs at every k.
//
//   npm run talk curvature-flow

import * as THREE from 'three';
import { Vector3 } from 'three';
import { SpaceForm2 } from '../../src/geometry/SpaceForm2';
import { SpaceFormDisk } from '../../src/models/SpaceFormDisk';
import { buildTubeGeometry } from '../../src/render/mesh/tube';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';

const { app } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(0, 0, 5.2);
app.controls.target.set(0, 0, 0);
app.controls.update();

const K0 = 1.2; // curvature sweeps within [−K0, K0]
const WHITE = new THREE.Color(0xffffff);

// ---- the SHADED domain -----------------------------------------------------
// A flat mesh covering the view; the fragment shader inverts the conformal radius
// to the GEODESIC distance d from the origin (closed form in k), reads the angle θ,
// and paints geodesic circles (constant d) + radial geodesics (constant θ). The
// circles correctly bunch toward the hyperbolic boundary / spread on the sphere.
const fillUniforms = {
  uK: { value: 0 },
  uDR: { value: 0.4 }, // geodesic-circle spacing
  uDTH: { value: (2 * Math.PI) / 12 }, // 12 radial spokes
  uBase: { value: new THREE.Color() },
  uLine: { value: new THREE.Color(PALETTE.slateDark) },
  uSpoke: { value: new THREE.Color(PALETTE.slate) },
  uBoundary: { value: new THREE.Color(PALETTE.slate) },
};
const fillMat = new THREE.ShaderMaterial({
  uniforms: fillUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    varying vec2 vPos;
    void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uK, uDR, uDTH;
    uniform vec3 uBase, uLine, uSpoke, uBoundary;
    varying vec2 vPos;
    void main() {
      float k = uK;
      float rho = length(vPos);
      float rhoMax = (k < 0.0) ? 2.0 / sqrt(-k) : 1e9;
      if (rho > rhoMax) discard;                       // outside the hyperbolic disk
      float d;                                          // geodesic distance from the origin
      if (k > 0.0)      { float r = sqrt(k);  d = (2.0 / r) * atan(r * rho * 0.5); }
      else if (k < 0.0) { float r = sqrt(-k); float x = r * rho * 0.5; d = (1.0 / r) * log((1.0 + x) / (1.0 - x)); }
      else              { d = rho; }
      float th = atan(vPos.y, vPos.x);
      vec3 col = uBase;
      {                                                 // geodesic circles (constant d)
        float c = d / uDR; float dd = abs(fract(c - 0.5) - 0.5);
        float fw = fwidth(c);
        float line = (1.0 - smoothstep(0.0, fw * 1.5, dd)) * (1.0 - smoothstep(0.35, 0.8, fw)); // fade where sub-pixel
        col = mix(col, uLine, line);
      }
      {                                                 // radial geodesics (constant θ)
        float a = th / uDTH; float w = min(fwidth(a), 0.5); float dd = abs(fract(a - 0.5) - 0.5);
        float line = (1.0 - smoothstep(0.0, w * 1.2, dd)) * smoothstep(0.0, uDR * 0.6, rho); // fade at the centre
        col = mix(col, uSpoke, line);
      }
      if (k < 0.0) {                                    // the ideal boundary
        float bd = abs(rho - rhoMax);
        col = mix(col, uBoundary, 1.0 - smoothstep(0.0, fwidth(rho) * 2.0, bd));
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const fill = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), fillMat);
fill.position.z = -0.01; // just behind the z=0 tube
app.scene.add(fill);

// ---- the geodesic triangle, as a lit tube MESH -----------------------------
const triMat = new THREE.MeshPhysicalMaterial({ color: FAMILIES.euclidean.axis, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.3 });
const triMesh = new THREE.Mesh(new THREE.BufferGeometry(), triMat);
app.scene.add(triMesh);

// k readout (the only text).
const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75';
document.body.appendChild(label);

// Colour morph: blue (hyperbolic) → green (Euclidean) → red (spherical).
const cEuc = new THREE.Color(FAMILIES.euclidean.axis);
const cHyp = new THREE.Color(FAMILIES.hyperbolic.axis);
const cSph = new THREE.Color(FAMILIES.spherical.axis);
function morphColor(k: number): THREE.Color {
  const c = cEuc.clone();
  return k < 0 ? c.lerp(cHyp, Math.min(1, -k / K0)) : c.lerp(cSph, Math.min(1, k / K0));
}

const MS = 48; // samples per triangle edge
const R = 0.92; // triangle circumradius (intrinsic)
const TRI_W = 0.022; // intrinsic tube width

function rebuild(k: number): void {
  const G = new SpaceForm2(k);
  const M = new SpaceFormDisk(G);

  // Domain: just update the shader.
  fillUniforms.uK.value = k;
  fillUniforms.uBase.value.copy(morphColor(k)).lerp(WHITE, 0.74); // a light tint of the family colour

  // The triangle, as a tube whose render radius tapers with the chart's scaleAt.
  const verts = [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3].map((a) => G.polar(R, a));
  const pts: Vector3[] = [];
  const radii: number[] = [];
  for (let e = 0; e < 3; e++) {
    const geo = G.geodesic(verts[e], verts[(e + 1) % 3]);
    for (let i = 0; i < MS; i++) { const gp = geo(i / MS); pts.push(M.project(gp)); radii.push(TRI_W * M.scaleAt(gp)); }
  }
  pts.push(M.project(verts[0])); radii.push(TRI_W * M.scaleAt(verts[0])); // close the loop
  triMesh.geometry.dispose();
  triMesh.geometry = buildTubeGeometry(pts, radii, 10);
  triMat.color.copy(morphColor(k));

  label.textContent = `k = ${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`;
}

app.addAnimateCallback((t) => {
  rebuild(K0 * Math.sin(0.35 * t)); // smooth sweep that dwells at the extremes
});

app.start();
