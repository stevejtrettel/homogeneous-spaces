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
npm run dev h2xr                 # H²×R: stack a disk/Klein/half-plane model in R
npm run dev s2xr                 # S²×R: stack stereographic/Mercator in R
npm run dev revolution           # surface of revolution in every geometry (dropdown)
npm run dev animation            # pose/param tracks: spinning generator, gliding point, playback
npm run dev minkowski            # Lorentzian R^{1,1}: cone field + null/timelike/spacelike geodesics
npm run dev rindler              # the Rindler wedge: horizon, accelerated worldlines, light ray
npm run dev desitter             # de Sitter dS₂ — chart dropdown: conformal / static / flat / closed
npm run dev antidesitter         # anti-de Sitter AdS₂ — chart dropdown: conformal / Poincaré
npm run dev minkowski3           # Minkowski R^{2,1} in R³ — light cones are real double cones
npm run dev desitter3            # de Sitter dS₃ (flat/inflation) in R³
npm run dev antidesitter3        # anti-de Sitter AdS₃ (Poincaré patch) in R³
npm run dev h2xtime              # H²×ℝ_time (static hyperbolic spacetime) — light cones over the disk, time vertical
npm run dev s2xtime              # S²×ℝ_time (Einstein static universe), time vertical
npm run dev ds2xr                # dS₂×ℝ — Lorentzian base × spacelike line (the other stacking)
npm run dev ads2xr               # AdS₂×ℝ — Lorentzian base × spacelike line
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
- Product geometries `M × R` via a generic `ProductR<Base>` wrapper (`H2xR`, `S2xR`,
  `E2xR`): metric `ds²_base + dh²`, so geodesics may point in any direction (diagonal
  geodesics = base geodesic + linear height). A `StackedModel` renders them by stacking
  *any* flat base model in the R direction, with a tunable fibre scale.
- Surfaces via a parametric `GeoSurface` + `SurfaceMesh`: `plane(geom, p, normal)` gives
  a totally-geodesic plane in any 3D constant-curvature geometry, and `verticalSlice` /
  `horizontalSlice` give the two totally-geodesic surfaces a product `M × R` admits
  (a base geodesic × R, and a base copy at fixed height).
- Surfaces of revolution in every geometry that admits one: `cylindrical(geom)` gives
  coordinates `(r, θ, h)` about a canonical axis (r = distance from axis, h = distance
  along it), and `surfaceOfRevolution(geom, s ↦ {r, h})` revolves a profile curve.
  Constant-curvature geometries revolve about a geodesic; products about a vertical fibre.
  Arbitrary curves draw via `GeoCurve` + `CurveTube`.
- Animation driven by the `TimelineManager`: every renderable has a `setPose(isometry)`
  channel (the object is re-projected each frame — needed because model projection is
  nonlinear), plus reactive-parameter and callback channels. `anim/` provides easing,
  `loop`/`pingpong`/`keyframes` time-shaping, and geometry-aware motion builders
  (`flowAlong` = geodesic translation, `spin` = rotation about the canonical axis).
- Lorentzian geometries (indefinite metric): `Minkowski2` (flat), `DeSitter2(k>0)`,
  `AntiDeSitter2(k<0)` — the same "vector on a quadric" pattern with indefinite ambient
  forms (dS = `(−,+,+)` at `+ρ²`, AdS = `(−,−,+)` at `−ρ²`); `exp` branches on causal type
  (trig / hyperbolic / straight-line). Conformal Penrose charts (dS cylinder, AdS strip).
  A point is drawn as a **light cone** (`LightConeMesh`):
  a dot plus the null "x", whose arm directions are the chart's pushforward of the null
  tangents — so conformal charts give ±45° and non-conformal charts (e.g. `MinkowskiRindler`)
  make the cones tilt, with no per-model code.
- three.js mesh backend drawing points and geodesics at geometrically-correct sizes,
  including Klein's anisotropic distortion (points render as ellipses).
- A shared reactive `View` so switching the active model rebuilds the whole scene at
  once, with scenes authored in model-independent canonical coordinates.

Next: curves & surfaces / surfaces of revolution (M6), and the shader backend (M4).
