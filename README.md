# homogeneous-spaces

Drawing in 2D and 3D **homogeneous spaces** — constant-curvature geometries first
(Euclidean, spherical, hyperbolic), later the Thurston geometries (H²×R, SL₂~, Nil,
Sol, S²×R). Draw geometrically-correct points, geodesics, curves, surfaces and planes,
view them through swappable coordinate **models**, and animate them.

## Architecture

Five layers, each depending only on the ones above it:

```
core/        App harness: App, Params, TimelineManager, ParameterManager
geometry/    Pure intrinsic math behind a Geometry interface (no rendering)
models/      Coordinate charts: project a point + report metric distortion (sizing)
primitives/  Intrinsic, model-agnostic drawables (GeoPoint, Geodesic, ...)
render/      Backends consuming (primitive, model): mesh (three.js) [+ shader, later]
```

The key separation: a **geometry** knows the intrinsic math; a **model** maps points
into a picture and reports how the metric is distorted there (`scaleAt`), which is what
makes a point the correct size and a tube a constant intrinsic width.

Full design notes live in the plan that scaffolded this repo.

## Running

```sh
npm install
# One demo per geometry; each switches between all that geometry's models.
npm run dev hyperbolic2          # H²: Poincaré disk / Klein disk / upper half-plane
npm run dev spherical2           # S²: 3D globe / stereographic / Mercator
npm run dev euclidean2           # E²: the plane
npm run dev hyperbolic3          # H³: Poincaré ball / Klein ball / upper half-space
npm run dev spherical3           # S³: stereographic into R³
npm run dev euclidean3           # E³: space
```

Each demo is a folder under `demos/<name>/main.ts`. Use `npm run build <demo>` for a
production build into `dist/<demo>`.

## Status

Milestones 1–3 and 5 complete:

- Core harness (`App`, reactive `Params` + dependency DAG, `TimelineManager`, lil-gui).
- All constant-curvature geometries in 2D **and 3D**: `Hyperbolic{2,3}(k)`,
  `Spherical{2,3}(k)`, `Euclidean{2,3}`, each behind one generic `Geometry<P, I>`
  interface (`P` = Vector3 in 2D, Vector4 in 3D). They share a "vector on a quadric"
  representation, so the curved cases differ only by cosh/sinh ↔ cos/sin.
- Coordinate models: Poincaré disk, Klein disk, upper-half-plane (H²); 3D globe
  (`renderDim: 3`), stereographic, Mercator (S²); the plane (E²); Poincaré ball, Klein
  ball, upper half-space (H³); stereographic-to-R³ (S³); Euclidean space (E³).
- three.js mesh backend drawing points and geodesics at geometrically-correct sizes,
  including Klein's anisotropic distortion (points render as ellipses).
- A shared reactive `View` so switching the active model rebuilds the whole scene at
  once, with scenes authored in model-independent canonical coordinates.

Next: curves & surfaces / surfaces of revolution (M6), and the shader backend (M4).
