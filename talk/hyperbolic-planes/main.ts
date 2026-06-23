// Two views of hyperbolic 3-space (Poincaré ball), each with a single vertical
// geodesic axis through the middle and a hyperbolic plane on it:
//
//  LEFT  — a plane ORTHOGONAL to the axis, shaded with POLAR coordinates
//          (geodesic circles + radial spokes about where it meets the axis),
//          sliding up and down the axis.
//  RIGHT — a plane CONTAINING the axis, shaded with the axis's EQUIDISTANT
//          (Fermi) coordinates (equidistant curves + orthogonal geodesics),
//          rotating about the axis.
//
// Both planes are slices of the axis's cylindrical coordinates: the orthogonal
// one is { cyl.point(r, θ, h₀) }, the containing one is { cyl.point(r, θ₀, h) }.
//
//   npm run talk hyperbolic-planes

import * as THREE from 'three';
import { Vector4 } from 'three';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { cylindrical, axisRotation } from '../../src/geometry/capabilities';
import { createTalkApp, FAMILIES, PALETTE, mixHex } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';

const { app, mesh } = createTalkApp({ cameraDistance: 6 });
app.camera.position.set(0, 1.7, 5.6);
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 1.5;
const geom = new Hyperbolic3(-1);
const cyl = cylindrical(geom);
const fam = FAMILIES.hyperbolic;
const faint = mixHex(fam.surface, fam.curve, 0.8); // secondary grid lines
const O = geom.origin();
const T = new Vector4(0, 1, 0, 0); // the canonical axis direction
const N0 = new Vector4(0, 0, 1, 0); // a direction ⟂ the axis (the right plane's normal at θ=0)
const R = 3.0; // plane extent in hyperbolic distance (≈ fills the ball)

// Fermi coordinates (s along the axis, d ⟂ to it) of a point P on the right
// plane, from the ambient Minkowski form: sinh d = ⟨P, N₀⟩, tanh s = ⟨P,T⟩/−⟨P,O⟩.
// (`geom.metric` is that form for H³.) Feeding this to SurfaceMesh's `coord` lets
// the FULL plane-disk carry the equidistant grid, not just an (s,d) rectangle.
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
function fermiCoord(P: Vector4): [number, number] {
  const m = (a: Vector4, b: Vector4): number => geom.metric(O, a, b);
  return [Math.atanh(clamp(m(P, T) / -m(P, O), -0.999999, 0.999999)), Math.asinh(m(P, N0))];
}

// A faint boundary sphere + the vertical geodesic axis, in every ball.
function ballFrame(panel: Panel<Vector4>): void {
  panel.add(new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 48),
    new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.07, side: THREE.BackSide }),
  ));
  panel.curve(new GeoCurve<Vector4>((t) => cyl.point(0, 0, -R + 2 * R * t), 0, 1), { color: PALETTE.ink, width: 0.02 });
}

// LEFT — orthogonal plane { cyl.point(r, θ, 0) } with a polar grid; slides along
// the axis via a transvection.
const left = new Panel(geom, new PoincareBall(geom), mesh).orient(0, 0, Math.PI / 2).placeAt(-GAP);
app.scene.add(left.group);
ballFrame(left);
const orthoPlane = left.surface(
  new GeoSurface<Vector4>((r, theta) => cyl.point(r, theta, 0), 0, R, 0, 2 * Math.PI),
  {
    color: fam.surface,
    opacity: 1,
    uSegments: 64,
    vSegments: 96,
    material: makeGridMaterial({
      base: fam.surface,
      opacity: 1,
      axes: [
        { along: 'u', spacing: 0.5, color: fam.curve, width: 1.6 }, // geodesic circles (constant r)
        { along: 'v', spacing: (2 * Math.PI) / 12, color: faint, width: 1.5 }, // radial spokes (constant θ)
      ],
    }),
  },
);

// RIGHT — plane containing the axis { cyl.point(|d|, θ₀, s) } with the axis's
// equidistant (Fermi) grid; rotates about the axis.
const right = new Panel(geom, new PoincareBall(geom), mesh).orient(0, 0, Math.PI / 2).placeAt(GAP);
app.scene.add(right.group);
ballFrame(right);
// The FULL plane-disk (polar in the plane spanned by T and N₀), with the Fermi
// grid painted on via `coord` — so it covers the whole plane, not an (s,d) box.
const containingPlane = right.surface(
  new GeoSurface<Vector4>((rho, phi) => {
    const dir = T.clone().multiplyScalar(Math.cos(phi)).add(N0.clone().multiplyScalar(Math.sin(phi)));
    return geom.exp(O, dir.multiplyScalar(rho));
  }, 0, R, 0, 2 * Math.PI),
  {
    color: fam.surface,
    opacity: 1,
    uSegments: 96,
    vSegments: 96,
    coord: fermiCoord,
    material: makeGridMaterial({
      base: fam.surface,
      opacity: 1,
      axes: [
        { along: 'v', spacing: 0.5, color: fam.curve, width: 1.6 }, // equidistant curves (constant d)
        { along: 'u', spacing: 0.5, color: faint, width: 1.5 }, // orthogonal geodesics (constant s)
      ],
    }),
  },
);

app.addAnimateCallback((t) => {
  orthoPlane.setPose(geom.transvection(geom.origin(), T, 1.3 * Math.sin(0.6 * t))); // slide
  containingPlane.setPose(axisRotation(geom, 0.5 * t)); // rotate
});

app.start();
