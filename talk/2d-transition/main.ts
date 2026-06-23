// The continuous transition hyperbolic → euclidean → spherical. A surface of
// revolution tangent to the Euclidean plane at the origin, with signed curvature
// κ animating from −1 to +1: at κ=−1 the unit hyperboloid (below the plane); as
// κ→0⁻ it widens (curvature radius R=1/|κ|→∞) onto the plane; for κ>0 it is a big
// shallow arc of a huge sphere that closes up and shrinks onto the unit sphere
// (above). Colour morphs blue → green → red; faint ghosts of the two unit
// quadrics sit tangent on opposite sides.
//
//   npm run talk 2d-transition

import * as THREE from 'three';
import { createTalkApp, FAMILIES, PALETTE } from '../_shared/theme';
import { makePolarGridMaterial } from '../../src/render/materials/gridMaterial';

const { app } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(4.6, 2.6, 5.6);
app.controls.target.set(0, 0.1, 0);
app.controls.update();

const RHO_MAX = 3.0; // footprint radius drawn for the open (hyperbolic/flat) surfaces
const NU = 64, NV = 80; // surface resolution (radial × angular)

// Profile of the surface of revolution at radial fraction u ∈ [0,1] and signed
// curvature κ: returns [ρ (projected radius), z (height; + above, − below)].
function profile(u: number, kappa: number): [number, number] {
  if (Math.abs(kappa) < 1e-4) return [RHO_MAX * u, 0]; // the plane
  const R = 1 / Math.abs(kappa);
  if (kappa < 0) {
    const rho = RHO_MAX * u; // hyperboloid: graph z = R − √(R²+ρ²), opening down
    return [rho, R - Math.sqrt(R * R + rho * rho)];
  }
  // sphere of radius R tangent at the origin, by polar angle φ from the bottom.
  // φmax reaches the footprint for a big arc (R ≥ ρmax), then grows to π so the
  // sphere closes up as it shrinks (R < ρmax).
  const phiMax = R >= RHO_MAX
    ? Math.asin(RHO_MAX / R)
    : Math.PI / 2 + (Math.PI / 2) * (RHO_MAX - R) / (RHO_MAX - 1);
  const phi = phiMax * u;
  return [R * Math.sin(phi), R * (1 - Math.cos(phi))];
}

// Fill a BufferGeometry with the surface at curvature κ. Height → world Y (up);
// the footprint (ρcosθ, ρsinθ) → world (x,z). `param` carries (s·cosθ, s·sinθ)
// where s is the GEODESIC arc length from the origin along the surface — so the
// grid circles are true geodesic circles that track the surface as it morphs
// (keying on the projected radius instead makes them slide as the size changes).
function buildGeometry(geom: THREE.BufferGeometry, kappa: number): void {
  const positions: number[] = [];
  const params: number[] = [];
  let s = 0, prevRho = 0, prevZ = 0;
  for (let i = 0; i <= NU; i++) {
    const [rho, z] = profile(i / NU, kappa);
    if (i > 0) s += Math.hypot(rho - prevRho, z - prevZ);
    prevRho = rho; prevZ = z;
    for (let j = 0; j <= NV; j++) {
      const th = (2 * Math.PI * j) / NV;
      positions.push(rho * Math.cos(th), z, rho * Math.sin(th));
      params.push(s * Math.cos(th), s * Math.sin(th));
    }
  }
  const indices: number[] = [];
  const stride = NV + 1;
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('param', new THREE.Float32BufferAttribute(params, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
}

// The reference Euclidean plane (translucent), tangent at the origin.
const plane = new THREE.Mesh(
  new THREE.CircleGeometry(RHO_MAX, 72),
  new THREE.MeshPhysicalMaterial({ color: FAMILIES.euclidean.surface, transparent: true, opacity: 0.22, side: THREE.DoubleSide, roughness: 0.7 }),
);
plane.rotation.x = -Math.PI / 2;
app.scene.add(plane);

// Faint ghosts of the two unit quadrics, tangent on opposite sides.
function ghost(kappa: number, color: number): void {
  const g = new THREE.BufferGeometry();
  buildGeometry(g, kappa);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.6 }));
  app.scene.add(m);
}
ghost(-1, FAMILIES.hyperbolic.surface);
ghost(1, FAMILIES.spherical.surface);

// The morphing surface with the polar grid.
const surfGeom = new THREE.BufferGeometry();
const surfMat = makePolarGridMaterial({
  base: FAMILIES.euclidean.surface,
  opacity: 1,
  rings: { spacing: 0.5, color: PALETTE.slateDark, width: 1.5 },
  spokes: { count: 12, color: PALETTE.slateDark, width: 1.2 },
});
const surf = new THREE.Mesh(surfGeom, surfMat);
app.scene.add(surf);

// Colour morph: blue (κ=−1) → green (κ=0) → red (κ=+1).
const cHyp = new THREE.Color(FAMILIES.hyperbolic.surface);
const cEuc = new THREE.Color(FAMILIES.euclidean.surface);
const cSph = new THREE.Color(FAMILIES.spherical.surface);
function morphColor(kappa: number): THREE.Color {
  const c = cEuc.clone();
  return kappa < 0 ? c.lerp(cHyp, -kappa) : c.lerp(cSph, kappa);
}

app.addAnimateCallback((t) => {
  const kappa = Math.sin(0.45 * t); // dwell at ±1 (hyperboloid / sphere)
  buildGeometry(surfGeom, kappa);
  surfMat.color.copy(morphColor(kappa));
});

app.start();
