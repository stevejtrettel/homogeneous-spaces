// Continuously interpolating between the constant-curvature LORENTZIAN planes.
//
// ONE geometry — LorentzSpaceForm2(k) — through ONE chart, the unified Lorentzian
// conformal disk, with k sweeping de Sitter (k>0) → Minkowski (k=0) → anti-de Sitter
// (k<0) and back. The chart is CONFORMAL, so the light cone is always the straight
// ±45° cross; a fragment shader paints the boost-invariant coordinate grid — proper-
// distance hyperbolae (equidistant curves) and rapidity lines — from k alone. The
// conformal image is a strip: TIME-bounded for dS, the whole plane at Minkowski, and
// SPACE-bounded for AdS — so the strip visibly rotates 90° as k passes through 0.
//
//   npm run talk lorentz-flow

import * as THREE from 'three';
import { createTalkApp, PALETTE, FAMILIES } from '../_shared/theme';

const { app } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(0, 0, 5.4);
app.controls.target.set(0, 0, 0);
app.controls.update();

const K0 = 1.2; // curvature sweeps within [−K0, K0]
const WHITE = new THREE.Color(0xffffff);

const fillUniforms = {
  uK: { value: 0 },
  uDR: { value: 0.42 }, // proper-distance hyperbola spacing
  uDPHI: { value: 0.6 }, // rapidity-line spacing
  uBase: { value: new THREE.Color() },
  uLine: { value: new THREE.Color(PALETTE.slateDark) }, // equidistant (proper-distance) curves
  uSpoke: { value: new THREE.Color(PALETTE.slate) }, // rapidity lines
  uCone: { value: new THREE.Color(PALETTE.ink) }, // the light cone
  uEdge: { value: new THREE.Color() }, // the conformal-strip boundary
};
const fillMat = new THREE.ShaderMaterial({
  uniforms: fillUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    varying vec2 vPos;
    void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uK, uDR, uDPHI;
    uniform vec3 uBase, uLine, uSpoke, uCone, uEdge;
    varying vec2 vPos;                                  // (yₛ = space, y_t = time)
    float atanh1(float x){ x = clamp(x, -0.999999, 0.999999); return 0.5 * log((1.0 + x) / (1.0 - x)); }
    void main() {
      float k = uK;
      float ys = vPos.x, yt = vPos.y;
      // The conformal image is a strip: |y_t| < 2/√k for dS, |yₛ| < 2/√|k| for AdS.
      // At k=0 (Minkowski) there is no boundary — the whole plane is in the chart.
      float edge = 1.0;
      if (k > 0.0) edge = 2.0 / sqrt(k) - abs(yt);
      else if (k < 0.0) edge = 2.0 / sqrt(-k) - abs(ys);
      if (edge < 0.0) discard;

      float m2 = ys * ys - yt * yt;                     // >0 spacelike region, <0 timelike
      bool spacelike = m2 > 0.0;
      float m = sqrt(abs(m2));
      // proper geodesic distance from the origin (spacelike uses +k, timelike uses −k)
      float dist;
      float kk = spacelike ? k : -k;
      if (kk > 0.0)      { float r = sqrt(kk);  dist = (2.0 / r) * atan(r * m * 0.5); }
      else if (kk < 0.0) { float r = sqrt(-kk); dist = (2.0 / r) * atanh1(r * m * 0.5); }
      else               { dist = m; }

      vec3 col = uBase;
      // proper-distance hyperbolae (constant dist)
      { float c = dist / uDR; float dd = abs(fract(c - 0.5) - 0.5); float fw = fwidth(c);
        float line = (1.0 - smoothstep(0.0, fw * 1.5, dd)) * (1.0 - smoothstep(0.35, 0.8, fw));
        col = mix(col, uLine, line); }
      // rapidity lines (constant boost angle) — straight lines through the origin
      { float phi = spacelike ? atanh1(yt / ys) : atanh1(ys / yt);
        float a = phi / uDPHI; float w = min(fwidth(a), 0.5); float dd = abs(fract(a - 0.5) - 0.5);
        float line = (1.0 - smoothstep(0.0, w * 1.3, dd)) * smoothstep(0.0, uDR * 0.7, m);
        col = mix(col, uSpoke, line); }
      // the light cone |yₛ| = |y_t| (always straight 45°)
      { float cone = abs(abs(ys) - abs(yt));
        col = mix(col, uCone, 1.0 - smoothstep(0.0, fwidth(ys) * 2.0, cone)); }
      // the conformal-strip boundary (dS time edge / AdS space edge)
      if (k != 0.0) col = mix(col, uEdge, 1.0 - smoothstep(0.0, fwidth(edge) * 2.0, edge));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const fill = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), fillMat);
app.scene.add(fill);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10;font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:.75';
document.body.appendChild(label);

// Colour morph: red (de Sitter, k>0) → green (Minkowski) → blue (anti-de Sitter, k<0).
const cMink = new THREE.Color(FAMILIES.euclidean.axis);
const cAdS = new THREE.Color(FAMILIES.hyperbolic.axis);
const cdS = new THREE.Color(FAMILIES.spherical.axis);
function morphColor(k: number): THREE.Color {
  const c = cMink.clone();
  return k < 0 ? c.lerp(cAdS, Math.min(1, -k / K0)) : c.lerp(cdS, Math.min(1, k / K0));
}

function rebuild(k: number): void {
  fillUniforms.uK.value = k;
  fillUniforms.uBase.value.copy(morphColor(k)).lerp(WHITE, 0.78); // a light tint of the family colour
  fillUniforms.uEdge.value.copy(morphColor(k));
  const name = k > 0.04 ? 'de Sitter' : k < -0.04 ? 'anti-de Sitter' : 'Minkowski';
  label.textContent = `k = ${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}   ·   ${name}`;
}

app.addAnimateCallback((t) => {
  rebuild(K0 * Math.sin(0.32 * t)); // smooth sweep that dwells at the extremes
});

app.start();
