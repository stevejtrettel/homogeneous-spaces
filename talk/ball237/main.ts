// H³ in the Poincaré ball: a shiny glass shell, with a totally-geodesic plane on
// its EQUATOR carrying the (2,3,7) triangle-group tiling, ringed by a small tube
// along its ideal boundary circle.
//
// The equatorial plane is an H² sitting as the flat z = 0 disk of the ball — i.e.
// it IS a Poincaré disk — so its own disk coordinate (ball.project(P).xy) is fed
// straight to a reflection-tiling shader. The shader folds each point back into
// the fundamental (π/2, π/3, π/7) triangle by reflecting in its three sides (two
// diameters meeting at the central 7-fold vertex + one boundary-orthogonal
// circle), two-tones by orientation parity, and inks the edges.
//
//   npm run talk ball237

import * as THREE from 'three';
import { Vector4 } from 'three';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { createTalkApp, PALETTE, FAMILIES, mixHex } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { surfaceShader } from '../../src/render/materials/shaderMaterial';

const { app, mesh } = createTalkApp({ cameraDistance: 5 });
app.camera.position.set(0, 1.4, 4.4);
app.controls.target.set(0, 0, 0);
app.controls.update();

const geom = new Hyperbolic3(-1);
const ball = new PoincareBall(geom);
const O = geom.origin();
// Two unit spacelike tangents at the origin spanning the equatorial (z = 0) plane.
const E1 = new Vector4(0, 1, 0, 0);
const E2 = new Vector4(0, 0, 1, 0);

const panel = new Panel(geom, ball, mesh);
app.scene.add(panel.group);

// ── The (2,3,7) tiling shader ────────────────────────────────────────────────
// Fundamental triangle (solved + verified in /tmp/tri237.mjs): central vertex
// (angle π/7) at the disk origin; the third side is the boundary-orthogonal
// circle centred at q on the x-axis with radius ρ.
const Q = 2.012192; // circle centre (on +x axis)
const RHO2 = 1.746115 * 1.746115; // its radius², ρ² = |q|² − 1

const v3 = (hex: number): string => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
};
const colA = FAMILIES.hyperbolic.surface; // light blue
const colB = mixHex(FAMILIES.hyperbolic.surface, FAMILIES.hyperbolic.axis, 0.55); // deeper blue
const colEdge = FAMILIES.hyperbolic.curve; // dark blue ink for the triangle edges

// A Möbius automorphism of the disk, animated, glides the whole tiling around
// inside it: uMob = a (the point sent to the centre, |a| < 1), uRot = e^{iθ}.
const uMob = { value: new THREE.Vector2(0, 0) };
const uRot = { value: new THREE.Vector2(1, 0) };

const tilingMat = surfaceShader({
  base: colA,
  roughness: 0.5,
  uniforms: { uMob, uRot },
  fragment: /* glsl */ `
    uniform vec2 uMob;   // a: disk automorphism centre
    uniform vec2 uRot;   // e^{iθ}: extra rotation
    vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
    vec2 cdiv(vec2 a, vec2 b) { return cmul(a, vec2(b.x, -b.y)) / dot(b, b); }
    void main() {
      // Disk automorphism  w = e^{iθ} (z - a) / (1 - conj(a) z),  applied before
      // folding — so the SAME tiling appears carried to a new spot in the disk.
      vec2 z = vParam;
      vec2 w = cmul(uRot, cdiv(z - uMob, vec2(1.0, 0.0) - cmul(vec2(uMob.x, -uMob.y), z)));
      vec2 p = w;                            // Poincaré-disk coordinate, |p| < 1
      vec2 q = vec2(${Q.toFixed(6)}, 0.0);
      float rho2 = ${RHO2.toFixed(6)};
      float phi = ${(Math.PI / 7).toFixed(8)};   // π/7
      vec2 d2 = vec2(cos(phi), sin(phi));    // direction of the second diameter

      // Fold the point back into the fundamental triangle by reflecting in the
      // three sides until it sits on the correct side of all of them. The number
      // of reflections gives the orientation (two-colouring).
      float refl = 0.0;
      for (int i = 0; i < 80; i++) {
        bool changed = false;
        if (p.y < 0.0) { p.y = -p.y; refl += 1.0; changed = true; }         // mirror 1: x-axis
        float cr = d2.x * p.y - d2.y * p.x;                                  // CCW of mirror 2?
        if (cr > 0.0) { p = 2.0 * dot(p, d2) * d2 - p; refl += 1.0; changed = true; }
        vec2 w = p - q; float w2 = dot(w, w);                               // inside mirror 3?
        if (w2 < rho2) { p = q + (rho2 / w2) * w; refl += 1.0; changed = true; }
        if (!changed) break;
      }

      vec3 col = mix(${v3(colA)}, ${v3(colB)}, mod(refl, 2.0));

      // Ink the triangle edges: distance to each of the three mirrors at the
      // folded point, anti-aliased to a constant screen width via fwidth.
      float sL1 = p.y;
      float sL2 = d2.y * p.x - d2.x * p.y;          // = sinφ·x − cosφ·y ≥ 0 inside
      float sC3 = length(p - q) - sqrt(rho2);
      float e = min(min(sL1, sL2), sC3);
      float line = 1.0 - smoothstep(0.0, fwidth(e) * 1.5, e);
      col = mix(col, ${v3(colEdge)}, line);

      csm_DiffuseColor.rgb = col;
    }
  `,
});

// The equatorial plane as a geodesic-polar disk in the z = 0 plane; the `param`
// it carries is its own Poincaré-disk coordinate (ball.project), so the shader
// tiles in true H² coordinates. r runs out far enough to fill the disk.
const R_MAX = 7.5;
const planeSurface = new GeoSurface<Vector4>(
  (r, theta) => geom.exp(O, E1.clone().multiplyScalar(Math.cos(theta)).add(E2.clone().multiplyScalar(Math.sin(theta))).multiplyScalar(r)),
  0, R_MAX, 0, 2 * Math.PI,
);
panel.surface(planeSurface, {
  material: tilingMat,
  coord: (p: Vector4) => { const d = ball.project(p); return [d.x, d.y]; },
  uSegments: 220,
  vSegments: 256,
});

// ── The ideal-boundary tube: the unit circle bounding the equatorial disk. ────
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(1, 0.012, 16, 200),
  new THREE.MeshPhysicalMaterial({ color: PALETTE.ink, roughness: 0.3, clearcoat: 1 }),
);
panel.add(ring); // TorusGeometry lies in the xy-plane — already the equator

// ── The glass shell: a shiny, see-through H³ boundary sphere. ─────────────────
// Low opacity + smooth clearcoat + the room-environment reflections read as
// glass while leaving the tiling crisp; depthWrite off so the interior shows
// through, drawn last.
const glass = new THREE.Mesh(
  new THREE.SphereGeometry(1, 96, 64),
  new THREE.MeshPhysicalMaterial({
    color: 0xeaf1fb,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    ior: 1.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
glass.renderOrder = 10;
panel.add(glass);

app.addAnimateCallback((t) => {
  // Glide the tiling around the disk: the automorphism centre `a` traces a slow,
  // gentle loop (kept well inside the disk so it stays subtle), plus a slow spin.
  const ar = 0.3 * (0.5 + 0.5 * Math.sin(0.23 * t)); // |a| ∈ [0, 0.3]
  const aang = 0.37 * t;
  uMob.value.set(ar * Math.cos(aang), ar * Math.sin(aang));
  const theta = 0.18 * t;
  uRot.value.set(Math.cos(theta), Math.sin(theta));
  // Keep the glass sphere reading as 3D (shifting highlights) without ever
  // turning the disk edge-on: a small rocking instead of a full spin.
  panel.group.rotation.y = 0.28 * Math.sin(0.3 * t);
});

app.start();
