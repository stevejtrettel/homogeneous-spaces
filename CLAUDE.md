# CLAUDE.md

Guidance for working in this repo. Read this first.

## What this is

`homogeneous-spaces` visualizes 2D and 3D **homogeneous spaces** — constant-curvature
geometries (Euclidean, spherical, hyperbolic), their Lorentzian cousins
(Minkowski, de Sitter, anti–de Sitter), and products `M×R` — drawing
geometrically-correct points, geodesics, curves, **surfaces**, and especially
**surfaces of revolution**, viewed through swappable coordinate **models**, with
animation. TypeScript + three.js + Vite.

The user is a mathematician; correctness and clean, close-to-the-math abstractions
matter. Discussions often go deep into the geometry (see the `.md` notes below) —
verify claims numerically (quick `node` scripts) rather than asserting.

## Commands

- `npm run dev <demo>` — run a demo (Vite). Demos live in `demos/<name>/main.ts`;
  `scripts/run-demo.mjs` rewrites the `<script>` in the shared `index.html`.
- `npm run build <demo>` / `npm run preview <demo>`.
- `npm run typecheck` — `tsc --noEmit` (strict; `noUnusedLocals`; `erasableSyntaxOnly`
  → no TS parameter-properties / enums).
- `npm run test` — vitest (`tests/*.test.ts`). `npm run test:watch` to watch.

After any change: `npm run typecheck && npm run test`, and `npm run build <demo>` for
demos you touched.

## Architecture (five layers, each depends only on the ones above)

```
core/        App harness: App, reactive Params (dependency DAG), TimelineManager, ParameterManager (lil-gui)
geometry/    Pure intrinsic math behind Geometry<P,I> (no rendering)
models/      Coordinate charts: project a point + report metric distortion (scaleAt/jacobianAt)
primitives/  Intrinsic, model-agnostic drawables (GeoPoint, Geodesic, GeoCurve, GeoSurface) with sample()
render/mesh/ three.js backend consuming (primitive, model): PointMesh/GeodesicTube/CurveTube/SurfaceMesh/LightConeMesh
```

Everything is **generic over the canonical point type `P`**: `Vector3` for 2D
geometries (ambient R³), `Vector4` for 3D (ambient R⁴); isometry type `I` is
`Matrix3`/`Matrix4` or a product struct. The mesh backend and primitives never
branch on geometry/model type.

The key separation: a **geometry** knows intrinsic math; a **model** maps points
into a picture and reports metric distortion (`scaleAt` for tube widths,
`jacobianAt` for point shapes — Klein renders points as ellipses). Swapping the
active model via a shared `View` (`render/View.ts`) rebuilds the whole scene through
the reactive DAG.

## The geometry core (`geometry/types.ts`)

`Geometry<P,I>` requires: `dim`, `curvature`, `kind`, `distance`, **`metric(p,u,v)`**,
**`frameBasis(p)`**, `origin()`, `exp`, `log`, `geodesic`, `identity`, `originMap(p)`,
`apply`, `compose`, `inverse`, `normalize`.

- **`metric` is the decoupling primitive** — the inner product on tangent vectors.
  Everything (frames, light cones, the numerical geodesic engine) derives from it.
  The "vector on a quadric with closed-form exp/log" is now a *fast-path
  optimization*, NOT a requirement. Quadric geometries realize `metric` as their
  ambient form (`mink`/`mink4`/`dot`) restricted to tangents; `frameBasis` projects
  the ambient basis onto T_pM (`tangents.ts`).
- **`originMap(p)`** (isometry origin→p) exists for every homogeneous space; it is
  the homogeneity witness used to place/move objects. `translation` was removed —
  the symmetric-space transvection lives in the `Symmetric` capability.
- A geometry with no closed-form exp/log (e.g. future BCV spaces) extends
  **`NumericGeometry`** (`geometry/NumericGeometry.ts`): supply `metricTensor(x)` +
  `coords`/`fromCoords` + the group ops, and get exp/log/distance via RK4 +
  Newton-shooting (`math/numeric/`).

## Capabilities (`geometry/capabilities.ts`) — never branch on `kind`

Optional features are duck-typed (like `isLorentzian` in `geometry/lorentzian.ts`),
queried with guards; a missing capability **throws a clear, named error** — never
silently guess. **Shared code must use capabilities, not `geom.kind` switches.**

- `Symmetric` — `transvection(p,v,t)` (isometry only in symmetric spaces).
- `Revolvable` — `cylindrical()`, `axisRotation(angle)`, optional `toCylindrical(p)`.
- `RevolutionMetric extends Revolvable` — `circumRadius(r)=W`, `axialStretch(r)=V`,
  `radiusForCircum(b)=W⁻¹`, optional `axisSign()=ε` (`+1` spacelike axis / `−1`
  timelike; the embedder defaults `ε=−1` for Lorentzian, `+1` otherwise).
- `PolarBase` — 2D bases (rotation/polar about origin), so products revolve.
- `Lorentzian` — `nullFrame(p)` (1 timelike + (dim−1) spacelike); has a generic
  default `nullFrameFromMetric` in `frames.ts`.

`frames.ts` builds all orthonormal frames generically by Gram–Schmidt of
`frameBasis` under `metric` (`orthonormalFrame`/`tangentFrame`/`nullFrameFromMetric`/
`planeFrame`).

## Surfaces of revolution (the headline feature)

- `geometry/revolution.ts`: `RotationalSurface` = intrinsic `a(u)²du²+b(u)²dθ²`;
  `embedRotational(surface, geom)` / `rotationalProfile` solve `r=W⁻¹(b)`,
  `h'²=ε(a²−r'²)/V²`; `embeddableDomain` finds the largest embeddable `u`-interval
  (with optional `minAxialStretch` to trim horizons).
- `geometry/revolutionSurfaces.ts`: catalog (`roundSphere`, `pseudosphere`,
  `flatCylinder`, `cone`, `catenoid`).
- The math (and the careful dS/AdS/product horizon analysis) is written up in
  **`SURFACES_OF_REVOLUTION.md`** and **`desitter-pseudosphere-embedding.md`** — keep
  these in sync if you change the embedding logic.

## Adding things

- **Geometry**: implement `Geometry<P,I>` (or extend `NumericGeometry`); declare any
  capabilities it has; export from `src/index.ts`; add behavior tests.
- **Model**: implement `Model<P>` (`project`/`unproject`/`scaleAt`/`jacobianAt`);
  `renderDim` 2 (flat chart) or 3 (ball/globe/embedding). Reusable display charts:
  `HyperboloidModel` (quadric-in-R³), `CylinderModel` (geodesic-cylindrical),
  `StackedModel` (products), `DeSitterGlobalCylinder`.
- **Demo**: `demos/<name>/main.ts`. Use `App.add(obj, {pose, animate, params})`. For
  dropdown demos that rebuild scenes, manage a `current` THREE.Group and dispose its
  children yourself; don't use `App.add` for rebuilt content (its animatables
  accumulate) — drive per-frame updates with one persistent `app.addAnimateCallback`.

## Tests & figures

- `tests/` (vitest): behavior-pinning round-trips (exp/log, isometry), induced-metric
  checks, capability guards (and throw-on-absent), and the **numeric-engine-vs-
  closed-form** validation. Add tests when adding geometry/embedding logic.
- `scripts/*-figure.mjs` generate SVG figures into `figures/` (Penrose diagram,
  dS₂ hyperboloid). Re-run to regenerate.

## Working norms

- Verify geometry claims with throwaway `node` scripts before stating them.
- Don't create branches or commit unless asked. Repo is on `main`; much is currently
  uncommitted. Commit messages end with the `Co-Authored-By: Claude` line.
- Memory index: `~/.claude/projects/.../memory/MEMORY.md` (project decisions,
  including the metric-framework refactor).
