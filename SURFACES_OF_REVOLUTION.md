# Surfaces of revolution and their embedding conditions

How an **intrinsic** rotationally-symmetric surface is realized as a **surface of
revolution** inside one of our homogeneous geometries — and the two geometric
conditions that decide *which part of it* actually embeds.

This is the math behind `src/geometry/revolution.ts` and the `RevolutionMetric`
capability in `src/geometry/capabilities.ts`.

> **Important caveat (read before trusting condition ① below).** Conditions ① and
> ② here are derived in the geometry's *static/cylindrical chart* `(r,\theta,h)`.
> Condition ② (the meridian staying spacelike) is **chart-independent** and real.
> Condition ① (`b\le W_{\max}`) is **not** chart-independent: in a Riemannian
> ambient (e.g. `S³`) it is a genuine compactness bound, but in a Lorentzian
> ambient (e.g. `dS³`) it is only the reach of the static patch — the surface
> actually **continues smoothly across the cosmological horizon**. The invariant
> existence condition is a single inequality (`f^2/\rho^2+f'^2\ge1`); the
> "horizon edge" is a coordinate artifact. The careful, coordinate-free treatment
> (with the explicit global embedding) is in
> [`desitter-pseudosphere-embedding.md`](desitter-pseudosphere-embedding.md). The
> sections below are kept as the *static-chart* account; §3 and §5 flag exactly
> where this matters.

---

## 1. The two objects

**The intrinsic surface.** A rotationally-symmetric surface, described only by its
own metric — no ambient space:

$$ds^2_{\text{surf}} = a(u)^2\,du^2 + b(u)^2\,d\theta^2,\qquad u\in[u_{\min},u_{\max}],\ \theta\in[0,2\pi).$$

`a(u)` is the meridian line-element (distance travelled per unit `u` along a
profile of fixed `θ`); `b(u)` is the **circumference radius** of the parallel
circle at `u` (its circumference is `2\pi\,b(u)`). The pseudosphere is the running
example: `a(u)=b(u)=1/u`, i.e. `ds² = (du²+dθ²)/u²`, a patch of the hyperbolic
plane (`K=-1`).

**The ambient geometry,** seen in cylindrical coordinates `(r,\theta,h)` about a
distinguished axis:

$$ds^2_{\text{cyl}} = dr^2 + W(r)^2\,d\theta^2 + \varepsilon\,V(r)^2\,dh^2 .$$

- `r` = geodesic distance **from** the axis (always spacelike here),
- `\theta` = rotation **about** the axis (the compact `SO(2)`; always spacelike),
- `h` = geodesic distance **along** the axis,
- `W(r)` = **circumradius**: a circle at distance `r` has circumference `2\pi W(r)`,
- `V(r)` = **axial stretch**: how the along-axis direction is scaled at distance `r`,
- `\varepsilon = \pm 1` = the **causal sign of the axis**: `+1` if the axis is
  spacelike (Riemannian ambient), `-1` if the axis is timelike (Lorentzian
  ambient — the only way to revolve with a *compact* rotation).

The coefficients for the constant-curvature geometries (curvature radius `\rho`):

| ambient | `W(r)` | `V(r)` | `\varepsilon` | spatial sections |
|---|---|---|---|---|
| `E³`, `E²×R` | `r` | `1` | `+1` | flat (non-compact) |
| `H³` | `\rho\sinh(r/\rho)` | `\cosh(r/\rho)` | `+1` | hyperbolic (non-compact) |
| `S³` | `\rho\sin(r/\rho)` | `\cos(r/\rho)` | `+1` | spheres (compact) |
| `H²×R`, `S²×R` | base `W` | `1` | `+1` | — |
| `Mink³` | `r` | `1` | `-1` | flat (non-compact) |
| `dS³` | `\rho\sin(r/\rho)` | `\cos(r/\rho)` | `-1` | spheres (compact) |
| `AdS³` | `\rho\sinh(r/\rho)` | `\cosh(r/\rho)` | `-1` | hyperbolic (non-compact) |

A pleasant fact: each Lorentzian space shares its spatial `W,V` with a Riemannian
cousin (`dS³`↔`S³`, `AdS³`↔`H³`, `Mink³`↔`E³`) and differs **only** in the sign
`\varepsilon` of the axis term.

---

## 2. The embedding equations

Revolve a profile `u\mapsto(r(u),h(u))`. Its induced metric is

$$ds^2_{\text{surf}} = \big(r'^2 + \varepsilon\,V(r)^2\,h'^2\big)\,du^2 + W(r)^2\,d\theta^2 .$$

Matching the two coefficients to `a^2` and `b^2` gives the recipe:

$$\boxed{\,r(u) = W^{-1}\!\big(b(u)\big)\,}\qquad
\boxed{\,h'(u)^2 = \frac{\varepsilon\,\big(a(u)^2 - r'(u)^2\big)}{V(r)^2}\,}$$

(using `1/\varepsilon=\varepsilon`). The profile exists exactly where both are
solvable — which is two conditions, one per coordinate direction.

---

## 3. Condition ① — the parallel circle must *fit* (a compactness condition)

`r = W^{-1}(b)` requires `b` to lie in the range of `W`:

$$\boxed{\,b(u) \le W_{\max}\,}$$

This is about the **`\theta` direction** and the **spatial sections** — *not* a
Lorentzian effect (it is identical in `S³`):

- **Non-compact spatial sections** (`W=r` or `\rho\sinh`, monotone to `\infty`):
  `W_{\max}=\infty`. Every circumference is available; ① never bites.
- **"Compact" spatial sections** (`W=\rho\sin`, as in `S³`/`dS³`): in the chart, `W`
  rises to `W_{\max}=\rho` at the **equator** `r=\tfrac{\pi}{2}\rho`, then `W^{-1}`
  is undefined for `b>\rho`, so the chart reports `b\le\rho`.

Geometrically, in the chart: **a parallel can be no larger than the biggest circle
the chart offers.** For the pseudosphere the parallels are widest at small `u`
(`b=1/u`), so ① cuts off **small `u`**.

> **But ① is chart-dependent, and its meaning differs by ambient signature.** The
> orbit radius is `s^2 = \rho^2 + x_0^2 - x_1^2` in `dS³` (Lorentzian) but
> `s^2 = \rho^2 - x_1^2 - x_2^2` in `S³` (Euclidean):
> - In **`S³`** the orbit radius is genuinely bounded by `\rho` (compact spheres) —
>   ① is a **real** obstruction; the surface really stops at the equator.
> - In **`dS³`** the orbit radius is **unbounded** (any `s>\rho` once `x_0^2>x_1^2`,
>   i.e. past the horizon). The equator bound `b\le\rho` is only the **static
>   patch's reach**: the surface continues past it. `W=\rho\sin` and
>   `W^{-1}=\rho\arcsin` are artifacts of the static chart covering one hemisphere.
>
> So ① is a true wall in `S³` and a coordinate horizon in `dS³`. See
> [`desitter-pseudosphere-embedding.md`](desitter-pseudosphere-embedding.md) §5–6.

---

## 4. Condition ② — the meridian must stay *spacelike* (a causal condition)

`r(u)` is fixed by ①, so `r'(u)` is determined by the intrinsic data. The
remaining freedom is `h'`, and `h'^2 = \varepsilon(a^2-r'^2)/V^2` must be `\ge 0`:

$$\boxed{\,\varepsilon\,(a^2 - r'^2) \ge 0\,}\quad\Longleftrightarrow\quad
\begin{cases}
r'^2 \le a^2 & (\varepsilon=+1,\ \text{spacelike axis})\\[2pt]
r'^2 \ge a^2 & (\varepsilon=-1,\ \text{timelike axis})
\end{cases}$$

This is about the **meridian (`u`) direction**, and the sign flip is the whole
story. The meridian lives in the `(r,h)` half-plane with metric
`dr^2 + \varepsilon V^2 dh^2`, and we need its tangent to have squared length
`a^2 > 0`:

**Riemannian (`\varepsilon=+1`), ordinary Pythagoras:**
$$(a\,du)^2 = dr^2 + (V\,dh)^2 \ \Rightarrow\ \text{arc length is the hypotenuse} \ \Rightarrow\ |dr|\le a\,|du|.$$
The radial motion *undershoots* the arc length; the axial motion (also spacelike,
it **adds**) makes up the difference.

**Lorentzian (`\varepsilon=-1`), reversed Pythagoras:**
$$dr^2 = (a\,du)^2 + (V\,dh)^2 \ \Rightarrow\ \text{the radial leg is the hypotenuse} \ \Rightarrow\ |dr|\ge a\,|du|.$$
Time **subtracts**, so for a *spacelike* meridian the radial component must
*overshoot* the proper length; the excess `r'^2-a^2` is spent as timelike motion.

Picture the light cone in the meridian plane (null lines `dr=\pm V\,dh`): a
spacelike meridian must be **more radial than 45°** — outside the cone. ② failing
means the meridian the surface *wants* would tip inside the cone, so the surface
would go null and then timelike, and stop being the (Riemannian) pseudosphere.

In one line: **the surface is spacelike ⟺ both its directions are spacelike**; ①
makes the parallel realizable, ② keeps the meridian outside the light cone.

---

## 5. Strip, half, or empty

The embeddable set is `\{u : ① \text{ and } ②\}`. Which mechanism is active gives
the shape. For the pseudosphere `a=b=1/u` (`K=-1`, ambient `\rho`):

| ambient | ① (compactness) | ② (causality) | embeds |
|---|---|---|---|
| `E³` | — | `u\ge 1` | **half** `[1,\infty)`, rim at `u=1` |
| `S³` | `u\ge 1/\rho` | `r'^2\le a^2` | a band (Riemannian) |
| `Mink³` | — | `u\le 1` | **half** `(0,1]`, rim at `u=1` |
| `dS³` (`\rho`) | `u\ge 1/\rho` | `u\le\sqrt{1+1/\rho^2}` | **strip** `(1/\rho,\ \sqrt{1+1/\rho^2}\,]` |
| `AdS³` (`\rho`) | — | `u^2\le 1-1/\rho^2` | half if `\rho>1`, **empty** if `\rho\le 1` |

The two edges of the `dS³` strip (as the **static chart** sees them) are:

- **Lower edge** `b=\rho` — the parallel *is* the equator, `V=\cos(r/\rho)=0`, and
  `h'\to\infty`. In the static chart the surface appears to run to timelike infinity
  here. **This is a coordinate horizon, not a real edge** (see below).
- **Upper edge** `r'^2=a^2` so `h'=0` — the meridian is momentarily **purely
  radial**: a smooth spacelike **rim**, the genuine Lorentzian analogue of the `E³`
  tractrix rim. **This one is real.**

> **What is actually true globally.** The lower "edge" is the cosmological horizon
> of the static observer and is **not** a boundary of the surface. Crossing into
> the non-static region, the orbit radius `s` exceeds `\rho`, accommodating the
> continuation `b>\rho` (`u<1`); the surface extends smoothly through the horizon
> out to de Sitter infinity. The chart-independent existence condition is just **②**,
> which for the pseudosphere reads `f^2/\rho^2 + f'^2 \ge 1`, with the **only**
> genuine boundary the rim `f^2/\rho^2+f'^2=1`. The horizon `f=\rho` is an interior
> locus (`\mu^2=f'^2>0` there). Hence the `dS³` "strip" `(1/\rho,\sqrt{1+1/\rho^2}]`
> is just the **static-patch slice** of a larger surface that runs over
> `u\in(0,\sqrt{1+1/\rho^2}]` (i.e. `\sigma\le\tfrac12\ln(1+1/\rho^2)` in arc length).
> Full derivation and the explicit horizon-crossing embedding:
> [`desitter-pseudosphere-embedding.md`](desitter-pseudosphere-embedding.md).

The corrected unifying statement: **a `K=-1` surface embeds as a spacelike
revolution exactly where its meridian can stay spacelike (②).** In a *Riemannian*
ambient the spatial sections are compact, so ① is an additional, genuine bound
(`S³`: the surface really stops at the equator). In a *Lorentzian* ambient the
spatial sections are non-compact, ① is only the static patch's reach, and ② alone
governs: `dS³` gives a band whose lower side is a passable horizon; flat space a
half; `AdS³` (`\rho>1`) a half, else empty.

---

## 6. How this maps to the code

- A geometry that admits surfaces of revolution implements `RevolutionMetric`
  (`src/geometry/capabilities.ts`):
  - `circumRadius(r)` `= W(r)`,
  - `axialStretch(r)` `= V(r)`,
  - `radiusForCircum(b)` `= W^{-1}(b)`,
  - `axisSign()` `= \varepsilon` (`+1` Riemannian, `-1` Lorentzian).
- `embeddableDomain(surface, geom)` (`src/geometry/revolution.ts`) scans `u` and
  returns the largest interval where ① and ② both hold — i.e. it computes the
  strip / half automatically; it is not hard-coded per geometry.
- `embedRotational(surface, geom)` builds the profile (`r = W^{-1}(b)`,
  `h = \int \sqrt{\varepsilon(a^2-r'^2)}/V\,du`) and revolves it into a
  `GeoSurface`.

Adding a new ambient geometry (including the BCV spaces later) means supplying
`W, V, W^{-1}, \varepsilon`; the conditions, the strip-finding, and the embedding
then come for free.
