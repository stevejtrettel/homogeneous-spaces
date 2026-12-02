# labs/

**Interactive**, exportable pieces — as opposed to `talk/`, which is films, and
`demos/`, which is the library's own showcase.

A lab takes a family of demos that differ only by choices, and makes those choices
into controls. `talk/pseudosphere`, `talk/pseudosphere-flow`, `talk/collar`,
`talk/optical-spaces`, `talk/revolution-flow` and a dozen more are all one question —
*which intrinsic surface, in which ambient space?* — answered once each.
`revolution-lab` is that question with the answer left open.

## Running

```sh
npm run dev revolution-lab      # resolves labs/ first, then talk/, then demos/
npm run dev lorentz-lab
npm run build <name>            # → dist/<name>/{index.html, main.js}
```

The build is deliberately the portable shape: a relative `base`, one `index.html`
and one `main.js`, no other assets. Copy the folder anywhere — a subdirectory of a
site, an `<iframe>`, a GitHub Pages path — and it runs.

## What a lab is made of

```
_shared/controls.ts   the control panel: sliders, dropdowns, segmented pills, toggles,
                      sections that appear and disappear with the state they belong to
_shared/inset.ts      a second small viewport in a corner — its own renderer, scene,
                      camera and controls, so it neither competes for stage nor swings
                      around when you orbit the main figure
_shared/state.ts      state ⇄ URL hash, so every configuration is a link
<lab>/main.ts         scene, panel schema, presets, the rebuild
```

### Getting the UI out of the way

- **Tap the panel header** to collapse it to a pill; tap again to reopen.
- **`H`, or the dot in the bottom-right corner**, hides *all* chrome — panel, presets,
  caption, domain card, meridian inset — leaving just the surface, for a screenshot or a
  projector. The dot stays (at low opacity) so there is always a way back; a keyboard
  shortcut alone is a trap on a phone.
- On a **narrow viewport** the panel opens collapsed, is capped at 62vh and scrolls, the
  inset shrinks and moves to the bottom, the domain card swaps sides, and the presets
  pill stands down while the panel is open. A lab that loads as a wall of controls is a
  lab nobody opens twice.

Labs reuse `talk/_shared/theme.ts` for the visual identity (warm background, palette,
light rig), so a lab and a talk slide look like the same body of work.

### Every configuration is a URL

The panel's state is mirrored into the location hash, minus anything at its default:

```
#surface=collar&family=product&k=0.62
#surface=optical&k=-1&p1=0.25       the black-hole funnel, hyperbolic ambient
#surface=pseudosphere&k=1&p1=2.2    the pseudosphere coiling round a great circle in S³
```

so a picture can be linked, bookmarked, embedded, or handed to someone mid-argument.
Unknown keys and out-of-range values are ignored or clamped rather than throwing — a
hand-edited URL degrades to the default instead of breaking the page.

## revolution-lab

One intrinsic rotationally-symmetric surface `a(u)²du² + b(u)²dθ²`, embedded into one
homogeneous space, with the embedder (`src/geometry/revolution.ts`) doing the work:
`r(u) = W⁻¹(b(u))`, `h′(u) = √(ε(a²−r′²))/V(r)`.

- **Surfaces** — pseudosphere, collar, round sphere, flat cone, flat cylinder,
  catenoid, a rippled vase, and the Schwarzschild optical (Fermat) funnel; each with
  its own one or two parameters.
- **Ambient families**, both continuous in the curvature `k`: `SpaceForm3(k)`
  (H³ ← E³ → S³, revolving about a geodesic) and `SpaceForm2(k) × ℝ`
  (H²×ℝ ← E³ → S²×ℝ, revolving about the vertical fibre).
- **Three panels** — the swept surface on the main stage; the meridian cross-section in
  its own inset (it has its own camera, so orbiting the surface leaves it alone); and the
  intrinsic domain, for the surfaces that are a patch of the upper half-plane.

Failure is a result, not an error. A sphere's circles can be too big for the sphere it
is asked to sit in; the pseudosphere is cut at `u = 1` in E³, at `u = √2` in S³, and not
at all in H³. When nothing fits, the lab says so and leaves the stage empty rather than
drawing something approximate.

**Riemannian only, on purpose.** The Lorentzian ambients live in `lorentz-lab` below.

### The meridian chart

For the product family the meridian metric really is `dr² + dh²`, so the flat panel is
isometric. For a space form it is not, and there is a choice:

- **Fermi** (default) — `(r, h)` plotted as plain Cartesian coordinates. Not isometric,
  but it is the coordinate system the embedder solves in, so the profile's shape, its
  rim and its slope read directly at any scale.
- **Conformal** — the unified conformal chart of `SpaceForm2(k)`. Bounded and
  angle-true; honest about where the ideal boundary is, and honest that a profile
  running out to it crowds into a sliver.
- **Embedded** — the geodesic-polar embedding: bowl → plane → dome, with exact circle
  circumferences `2π·sn_k`. The most revealing view for small `|k|` and short profiles;
  for a far-reaching one the `cosh`-deep hyperbolic cup swallows the curve.

### Tests

`tests/revolutionLab.test.ts` sweeps the whole surface × family × curvature grid,
asserting that every cell either produces a finite embedding or returns a clean reason,
and pins the results that are theorems: the whole pseudosphere embeds in H³, the
tractricoid rim sits at `u = 1` in E³ and `u = √2` in S³, and `S² × ℝ` cuts it at that
same `u = √2` — the rim is fixed by the circumradius `W` alone (`sin` in both), while
the axial stretch `V` (`cos` vs `1`) changes only the funnel's height.


## lorentz-lab

The same idea in a spacetime. Revolution is about a **timelike** axis — the worldline of
the observer at the centre — so the orbit circles are spacelike and the meridian must be
spacelike too. That inverts the existence condition:

```
Riemannian ambient (ε = +1):   r′² ≤ a²      the meridian may not be too steep
Lorentzian ambient (ε = −1):   r′² ≥ a²      the meridian may not be too shallow
```

Two families — `LorentzSpaceForm3(k)` (AdS₃ ← Mink³ → dS₃) and the ultrastatic
`SpaceForm2(k) × ℝ_t` — and a catalogue rebuilt around the flipped condition: the
hyperbolic plane, the pseudosphere, a spacelike cone, a collar, and a round sphere.

### Four results the slider reaches

- **k = 0** — the hyperbolic plane *is* the unit hyperboloid in Minkowski. Not an
  analogy: `(t+R)² − r² = R²` to four decimals, pinned in the tests.
- **k > 0, static chart** — the pseudosphere in de Sitter climbs for ever alongside the
  horizon and never arrives, because the lapse `V = cs_k(r)` vanishes at `r = ρπ/2`. The
  light cones in the meridian panel flatten against it, which is *why* it cannot arrive.
- **k > 0, global chart** — the same surface sails across `s = ρ` and runs on out. The
  wall was the coordinates. Contrast `S² × ℝ_t`, ultrastatic, whose look-alike edge is
  where the orbit circles outgrow the largest circle the base sphere has — a real edge no
  chart gets past.
- **k ≤ −1** — anti-de Sitter admits no spacelike surface of revolution of curvature −1.
  The empty stage is the theorem.

And one that surprised me: a round sphere of radius `R` can never be a spacelike surface
of revolution in Minkowski (`|b′| = |cos| ≤ 1 = a` leaves no room), but in de Sitter it
embeds exactly when `R ≥ ρ = 1/√k` — because de Sitter's own spatial slices *are* round
spheres, of radius `ρ·cosh τ`.

### The horizon-crossing integrator

Crossing the de Sitter horizon needs `deSitterMeridian` in
[`src/geometry/revolution.ts`](../src/geometry/revolution.ts), which generalises the
pseudosphere-only `dsMeridian` to any rotationally-symmetric surface. It works in the dS₂
meridian quotient using null coordinates `P = x₁ + x₀`, `Q = x₁ − x₀`:

```
PQ = ρ² − b² ≡ D(u),   ṖQ̇ = a² − b′² ≡ E(u)   ⟹   Ṗ = (D′ ± √(D′² − 4DE)) / 2Q
```

Nothing divides by the lapse, so the integration sails through `s = ρ`. Its discriminant
is the embedding condition: `D′² − 4DE ≥ 0 ⟺ ρ²b′² ≥ a²(ρ² − b²)`, which inside the
horizon is `r′² ≥ a²` rearranged — and outside it keeps answering where the static chart
has run out of coordinates. That gap is the horizon. `deSitterDomain` is the matching
domain finder; feeding the meridian `embeddableDomain` instead would stop the surface at
the very wall it exists to cross.

The reverse route — reaching the global chart by converting a static profile, via
`x₀ = cs_k(r)·sn_{−k}(h)` — is *not* used, and the tests say why: it is a divergence
inside an exponential (`h` runs away at the horizon, `sn_{−k}` is a sinh) and overflows
past `10¹⁷` by `k = 0.2`.

### Tests

`tests/deSitterMeridian.test.ts` pins the generalisation against `dsMeridian` — the
verified reference behind the figures in `desitter-pseudosphere-embedding.md` — to six
decimals over four values of ρ, and checks that the discriminant agrees with `embedsAt`
inside the horizon and keeps going outside it.

`tests/lorentzLab.test.ts` sweeps the surface × family × chart × k grid, and pins both
the theorems above and the *gauge*: the three branches (static profile, global
reparametrisation, dS₂-quotient integration) each fix the time coordinate differently, so
every meridian is normalised to put its narrowest circle at `t = 0` and flare to the
future. Both moves are isometries. Without that, the picture flips as you cross `k = 0`
or switch chart, which reads as the geometry changing when it has not.
