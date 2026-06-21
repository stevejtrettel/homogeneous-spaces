# Spacelike surfaces of revolution in de Sitter space: the global embedding of the pseudosphere and the horizon as a coordinate edge

We give a coordinate‑free construction of spacelike surfaces of revolution in $\mathrm{dS}_3$, an
explicit **closed‑form global** embedding of the pseudosphere (constant curvature $K=-1$), and a
precise statement of *where* and *why* such a surface stops embedding. The upshot:

> The cosmological horizon is **not** a boundary of the embedded surface. It is a coordinate edge
> of the *static chart*; the surface crosses it analytically. The only genuine boundary is a
> spacelike→timelike turning circle, governed by the invariant inequality $f^2/\rho^2 + f'^2 \ge 1$.

All formulas below were checked numerically (on‑quadric to machine precision; induced metric equal
to the target; smoothness across the horizon).

---

## 1. Ambient conventions

Work in $\mathbb{R}^{1,3}$ with inner product
$$\langle x,y\rangle = -x_0y_0 + x_1y_1 + x_2y_2 + x_3y_3,$$
and de Sitter space
$$\mathrm{dS}_3(\rho) = \{\, x\in\mathbb{R}^{1,3} : \langle x,x\rangle = \rho^2 \,\},$$
with the induced Lorentzian metric (signature $(-,+,+)$, constant curvature $+1/\rho^2$). Set
$\rho=1$ except where noted.

The **rotation group** $\mathrm{SO}(2)$ acts on the $(x_2,x_3)$‑plane, fixing $(x_0,x_1)$. Its
orbits are the *spatial circles*; their fixed‑point set
$$A = \{x_2=x_3=0\}\cap\mathrm{dS}_3 = \{-x_0^2+x_1^2=1\}$$
is a **timelike geodesic** (the central observer's worldline), the *axis* of revolution.

---

## 2. The reduction $\mathrm{dS}_3/\mathrm{SO}(2) = \mathrm{dS}_2$

Let $s = \sqrt{x_2^2+x_3^2}\ge 0$ be the orbit radius. The quotient of $\mathrm{dS}_3$ by the
rotation is parametrized by $(x_0,x_1,s)$ subject to
$$-x_0^2 + x_1^2 + s^2 = 1 ,\qquad s\ge 0,$$
which is exactly **two‑dimensional de Sitter space** $\mathrm{dS}_2 \subset \mathbb{R}^{1,2}$
(the half $s\ge0$), with metric $-dx_0^2+dx_1^2+ds^2$. Off the axis,
$$\boxed{\;\mathrm{dS}_3\setminus A \;\cong\; \big(\mathrm{dS}_2,\ s\ge 0\big)\times_s S^1\;}$$
is a **warped product** with warping function $s$: writing a point as
$x=(x_0,x_1,s\cos\theta,s\sin\theta)$,
$$ds^2_{\mathrm{dS}_3} \;=\; \underbrace{\big(-dx_0^2+dx_1^2+ds^2\big)}_{\text{metric of }\mathrm{dS}_2} \;+\; s^2\,d\theta^2. \tag{2.1}$$

A **surface of revolution** is an $\mathrm{SO}(2)$‑invariant surface, i.e. the orbit of a *meridian
curve* $c(\sigma)=(x_0(\sigma),x_1(\sigma),s(\sigma))$ in $\mathrm{dS}_2$. By (2.1) its induced
metric is
$$ds^2_\Sigma \;=\; \langle c',c'\rangle\,d\sigma^2 \;+\; s(\sigma)^2\,d\theta^2. \tag{2.2}$$

This is the entire content of "surface of revolution," with **no coordinate choice** on
$\mathrm{dS}_3$: a surface of revolution *is* a curve in $\mathrm{dS}_2$, warped by $s$.

---

## 3. The embedding equations and the existence inequality

Prescribe an intrinsic rotationally symmetric surface in arc‑length (geodesic‑polar) form
$$ds^2_{\text{intr}} = d\sigma^2 + f(\sigma)^2\,d\theta^2 \qquad(\text{Gaussian curvature } K=-f''/f).\tag{3.1}$$

Matching (2.2) to (3.1) forces two scalar conditions on the meridian:
$$\boxed{\,s(\sigma) = f(\sigma)\,}\qquad\text{(warp = profile)},\tag{3.2}$$
$$\langle c',c'\rangle = 1 \quad\Longleftrightarrow\quad -\dot x_0^2+\dot x_1^2 = 1-f'^2 \qquad\text{(unit‑speed meridian)},\tag{3.3}$$
together with the dS$_2$ constraint $-x_0^2+x_1^2 = 1 - f^2$ (from (3.2)).

Write $c_\perp=(x_0,x_1)$ in the Minkowski plane $\mathbb{R}^{1,1}$ and pass to null coordinates
$p=x_1+x_0,\ q=x_1-x_0$, so $\langle c_\perp,c_\perp\rangle = pq$ and
$\langle c_\perp',c_\perp'\rangle = \dot p\,\dot q$. The data become
$$pq = 1-f^2 =: D,\qquad \dot p\,\dot q = 1-f'^2 =: E,\qquad \dot p\,q+p\,\dot q = D'=-2ff'. \tag{3.4}$$

Eliminating $\dot q$ makes $\dot p$ a root of $q\,\dot p^2 - D'\dot p + Ep = 0$, whose discriminant is
$$\Delta = D'^2 - 4ED = 4\big(f^2 + f'^2 - 1\big)\qquad(\rho=1),$$
and for general $\rho$,
$$\boxed{\;\Delta/4 \;=\; \frac{f^2}{\rho^2} + f'^2 - 1 \;\ge\; 0\;}\tag{3.5}$$
is **necessary and sufficient** for a real (spacelike) meridian, hence for the surface of
revolution to exist as a spacelike surface.

> **The genuine existence condition is (3.5).** Note what it is *not*: it does **not** contain the
> condition $f\le\rho$ (orbit radius $\le$ the equatorial radius). That inequality is invisible
> here — it is an artifact of charts that only label one hemisphere (§6).

### Two kinds of boundary

The locus where (3.5) becomes an equality, $f^2/\rho^2+f'^2=1$, is the genuine boundary: there the
spacelike meridian degenerates ($\Delta=0$) and a continuation would be timelike. Define
$$\mu(\sigma):=\sqrt{\tfrac{f^2}{\rho^2}+f'^2-1}\ \ (=\sqrt{\Delta}/2\rho).\tag{3.6}$$
Then $\mu>0$ in the interior, $\mu=0$ at the edge.

The **horizon** $f=\rho$ (orbit radius equal to the equator, where the static Killing field goes
null) gives $\mu^2 = 1 + f'^2 - 1 = f'^2 \ge 0$: it lies in the **interior** of $\{(3.5)\}$ unless
$f'=0$ there. So the horizon is generically *not* a boundary of embeddability at all.

---

## 4. The pseudosphere: explicit global embedding

Take $K\equiv -1$, i.e. $f''=f$, and the funnel solution
$$f(\sigma) = e^{-\sigma}\qquad\Longrightarrow\qquad ds^2_{\text{intr}} = d\sigma^2 + e^{-2\sigma}\,d\theta^2,$$
the pseudosphere (a complete hyperbolic cylinder; $\sigma\to+\infty$ is the cusp,
$\sigma\to-\infty$ the flare). Here $\mu^2 = 2e^{-2\sigma}-1$ (take $\rho=1$).

This profile is special: $f+f'=e^{-\sigma}-e^{-\sigma}=0$, which makes the construction integrate
in closed form. Put
$$\xi = c_\perp + c_\perp',\qquad \eta = c_\perp - c_\perp'.$$
A direct computation from (3.4) gives
$$\langle\xi,\xi\rangle = 2-(f+f')^2 = 2 \ \ (\text{constant}),\quad
\langle\eta,\eta\rangle = 2-(f-f')^2 = 2-4e^{-2\sigma},\quad
\langle\xi,\eta\rangle = f'^2-f^2 = 0 .$$
So $\xi$ is a **constant‑norm spacelike** vector and $\eta\perp\xi$ is timelike. Write
$$\xi=\sqrt2\,(\sinh\chi,\ \cosh\chi),\qquad \xi^\perp=\sqrt2\,(\cosh\chi,\ \sinh\chi),\qquad \eta=\mu\,\xi^\perp,$$
with $\mu=\sqrt{2e^{-2\sigma}-1}$ as in (3.6). Imposing $c_\perp'=\tfrac12(\xi-\eta)$ to be the
actual derivative of $c_\perp=\tfrac12(\xi+\eta)$ yields
$$\chi' = \frac1\mu,\qquad \mu' = -\mu-\frac1\mu,$$
which is solved in closed form by
$$\boxed{\;\mu(\sigma)=\sqrt{2e^{-2\sigma}-1},\qquad \chi(\sigma) = C-\arctan\mu(\sigma)\;}\tag{4.1}$$
($C$ a constant; see below). Therefore the **global embedding** of the pseudosphere as a spacelike
surface of revolution in $\mathrm{dS}_3$ is
$$
\boxed{\;
\begin{aligned}
x_0(\sigma,\theta) &= \tfrac{1}{\sqrt2}\big(\sinh\chi + \mu\cosh\chi\big),\\
x_1(\sigma,\theta) &= \tfrac{1}{\sqrt2}\big(\cosh\chi + \mu\sinh\chi\big),\\
x_2(\sigma,\theta) &= e^{-\sigma}\cos\theta,\\
x_3(\sigma,\theta) &= e^{-\sigma}\sin\theta,
\end{aligned}\;}
\tag{4.2}
$$
with $\mu,\chi$ from (4.1), over the domain
$$\sigma \in \big(-\infty,\ \sigma_\star\big],\qquad \sigma_\star=\tfrac12\ln 2 \quad(\mu(\sigma_\star)=0).$$

**Verified properties.**
- *On the quadric:* $-x_0^2+x_1^2+x_2^2+x_3^2 = \tfrac12(1-\mu^2)+e^{-2\sigma}=e^{-2\sigma}+\tfrac12(2-2e^{-2\sigma})=1.$
- *Induced metric:* substituting (4.2) into $ds^2_{\mathrm{dS}_3}$ returns exactly
  $d\sigma^2+e^{-2\sigma}d\theta^2$ (checked: $g_{\sigma\sigma}=1$, $g_{\theta\theta}=e^{-2\sigma}$,
  $g_{\sigma\theta}=0$).
- *Gauge:* $C$ is a boost of the $(x_0,x_1)$‑plane, i.e. a translation of static time / a choice of
  which inertial observer is the axis. It is pure gauge.

A convenient reparametrization: with $u:=e^{\sigma}$ (so $s=1/u$), one has $\mu=\sqrt{2-u^2}/u$ and,
setting $\alpha=\arccos(u/\sqrt2)\in[0,\tfrac\pi2)$, simply $\mu=\tan\alpha$ and $\chi=C-\alpha$.
The three loci are
$$u=\sqrt2\ (\alpha=0,\ \mu=0):\ \textbf{edge};\qquad u=1\ (\mu=1):\ \textbf{horizon};\qquad u\to0:\ \textbf{flare}.$$

---

## 5. The horizon is a coordinate edge

In (4.1)–(4.2), $\mu(\sigma)=\sqrt{2e^{-2\sigma}-1}$ and $\chi(\sigma)=C-\arctan\mu$ are **real
analytic on all of $\sigma<\sigma_\star$**, in particular across the horizon $\sigma=0$ (where
$\mu=1$, $\chi=C-\tfrac\pi4$). Hence $x_0,x_1,x_2,x_3$ are analytic there: the embedded surface
crosses the horizon **smoothly**, as an honest spacelike immersion (the induced metric
$d\sigma^2+e^{-2\sigma}d\theta^2$ is positive‑definite throughout).

The region structure is read off from $D = -x_0^2+x_1^2 = 1-e^{-2\sigma}$:
$$
\sigma>0:\ x_1^2>x_0^2\ \text{(static patch)};\quad
\sigma=0:\ x_1^2=x_0^2\ \text{(horizon)};\quad
\sigma<0:\ x_0^2>x_1^2\ \text{(non‑static region)}.
$$
The surface runs from the edge $\sigma_\star=\tfrac12\ln2$ (inside the static patch, $f=1/\sqrt2<1$),
**through** the horizon $\sigma=0$, into the non‑static region, out to $\sigma\to-\infty$ where
$s=e^{-\sigma}\to\infty$ and the surface escapes to de Sitter infinity.

### Why the static chart said "stop"

In Fermi/static coordinates $(r,\theta,h)$ about the axis (proper radial distance $r$, proper time
$h$ of the central observer),
$$ds^2_{\mathrm{dS}_3} = dr^2 + \sin^2\!r\,d\theta^2 - \cos^2\!r\,dh^2,\qquad s=\sin r,\ \ x_{0}=\sinh h\cos r,\ x_1=\cosh h\cos r .$$
The pseudosphere meridian there satisfies $r=\arcsin(1/u)$ and
$$h'(u)^2 = \frac{r'^2-a^2}{\cos^2 r} = \frac{2-u^2}{(u^2-1)^2}.$$
Two coordinate artifacts hide the smooth crossing:

1. **The spurious factor $u^2-1=\cos^2 r\cdot u^2 = g_{hh}u^2$** in the denominator: it is the static
   metric coefficient $g_{hh}=-\cos^2 r$, which **vanishes at the horizon** $r=\pi/2$. Dividing by it
   to solve for $h'$ manufactures $h\to-\infty$. The invariant discriminant (3.5),
   $\Delta=4(2-u^2)/u^4$, carries no such factor and is positive at the horizon ($\Delta=4$).
2. **The chart only labels one hemisphere:** $r=\arcsin(s)$ requires $s\le1$, i.e. $f\le\rho$ —
   the "condition ①" that looked like an obstruction. Globally $s$ is unbounded.

As $\sigma\to0^+$ the *static time* $h\to-\infty$, but the *ambient point* has a finite limit
$$\big(x_0,x_1,x_2,x_3\big)\ \longrightarrow\ \big(-\kappa,\ \kappa,\ \cos\theta,\ \sin\theta\big),\qquad \kappa = e^{-C}/\sqrt2,$$
a definite circle on the horizon ($x_1^2-x_0^2=0$, $x_2^2+x_3^2=1$), reached in finite intrinsic
distance ($\int d\sigma$). This is exactly the Schwarzschild situation: the static/Schwarzschild
time diverges at the horizon while the object crosses at finite proper parameter; a horizon‑regular
chart (here (4.2) itself, or any global chart on $\mathrm{dS}_2$) shows the crossing.

### 5.1 Proper distance to the horizon (the quantitative statement)

Because $\sigma$ *is* proper arc length along a meridian (the induced metric is
$d\sigma^2+e^{-2\sigma}d\theta^2$), the intrinsic distance from any point at parameter $\sigma$ to the
horizon $\sigma=0$ is simply $\sigma$, and from the rim $\sigma_\star$ it is the whole chart‑visible
width
$$\boxed{\ d_{\text{intrinsic}}(\text{rim}\to\text{horizon}) \;=\; \sigma_\star \;=\; \tfrac12\ln\!\big(1+\rho^2\big)\ \xrightarrow{\ \rho=1\ }\ \tfrac12\ln 2 \approx 0.3466 .}$$
(For general $\rho$: the horizon is $u=1/\rho$, the rim $u=\sqrt{1+1/\rho^2}$, and
$\int_{1/\rho}^{\sqrt{1+1/\rho^2}}\!du/u=\tfrac12\ln(1+\rho^2)$.)

So the static observer sees the surface as **infinitely long** (it stretches to $h\to\infty$), yet a
ruler laid *along the surface* reaches the cosmological horizon after only $\tfrac12\ln2$ of proper
distance. Numerically, walking toward the horizon the proper length converges while the static time
diverges logarithmically ($h\sim-\tfrac12\ln\sigma$):

| $\sigma$ | proper length from rim | static time $h$ |
|---|---|---|
| $5\times10^{-2}$ | $0.2966$ | $0.74$ |
| $10^{-2}$ | $0.3366$ | $1.52$ |
| $10^{-3}$ | $0.3456$ | $2.67$ |
| $10^{-5}$ | $0.34656$ | $4.97$ |
| $\to0$ | $\tfrac12\ln2=0.34657$ | $\infty$ |

That finiteness is the quantitative content of "coordinate edge": the horizon lies a finite proper
distance along the surface, which therefore reaches it and crosses (§4). (Contrast
$S^2\times\mathbb{R}_t$ in §7, where the proper distance to the equator is likewise finite, $\approx
0.65$, but the surface genuinely *ends* there.)

### 5.2 The picture in global $\mathrm{dS}_3$: expanding spheres, polar caps, and where the large circles live

Global ($\rho=1$) $\mathrm{dS}_3$ is a **bounce of round 2-spheres**: in closed slicing $x_0=\sinh\tau$,
the slice at global time $\tau$ is an $S^2$ of radius $\cosh\tau$, contracting to a minimal **throat**
(radius $1$ at $\tau=0$) and re-expanding exponentially as $|\tau|\to\infty$. The revolution axis is one
pole; let $\psi$ be the polar angle from it ($x_1=\cosh\tau\cos\psi$). The surface's parallels are then
**latitude circles** on these spheres, of circumference radius
$$\boxed{\,s=\cosh\tau\,\sin\psi\,}\qquad(s^2=x_2^2+x_3^2=1+x_0^2-x_1^2).$$

**The static patch holds only a polar cap, never a whole sphere.** A point on the $\tau$-sphere is in the
observer's static patch iff $x_1>|x_0|$, i.e. $\cos\psi>|\tanh\tau|$ — a polar cap of half-angle
$$\psi_{\max}(\tau)=\arccos|\tanh\tau| .$$
At the throat ($\tau=0$) this is $\psi_{\max}=\tfrac\pi2$: an **open hemisphere** (50% of the sphere) —
the *maximum*. For every other sphere it is a strictly smaller cap ($62°$ at $\tau=0.5$, $40°$ at $1$,
$15°$ at $2$), shrinking to a point as $\tau\to\infty$. So the static patch **never contains an entire
sphere**; at most the throat hemisphere.

**The horizon is the $s=\rho$ circle on *every* sphere.** The cap edge has
$s=\cosh\tau\,\sin\psi_{\max}=\cosh\tau\sqrt{1-\tanh^2\tau}=1=\rho$. This splits each sphere into three
zones:
- **observer's cap** $\psi<\psi_{\max}$: circles with $s<\rho$ — inside the static patch;
- **equatorial band** $\psi_{\max}<\psi<\pi-\psi_{\max}$: circles with $s>\rho$ (up to the equator
  $s=\cosh\tau$) — behind both observers' horizons;
- **antipodal cap**: $s<\rho$ again — the antipodal observer's patch.

**Where the large circles are.** The circles with $s>\rho$ — the ones the surface needs to continue past
the horizon — live in the **equatorial band**, which is empty on the throat (it pinches to the single
circle $s=\rho$) and widens to nearly the whole sphere as $\tau\to\infty$, with radius growing like
$\cosh\tau$. So *the large circles are not "far out in space" at one instant — they are the
near-equatorial circles on the de Sitter–**expanded** spheres at late global time.* The surface crosses
its horizon **by going to the future**: it leaves the polar cap, rides the expansion ($s=\cosh\tau\sin\psi$
with $\tau\to\infty$ at a fixed asymptotic latitude $\psi\approx23.5°$), and reaches $\mathcal I^+$.

This is the sharp form of the contrast with $S^2\times\mathbb{R}_{\text{time}}$ (§7): there the spatial
sphere is **fixed** at radius $\rho$ (no global-time growth — it is a metric product), so there is no
expanding equatorial band to escape into; the largest circle is the throat equator forever, and the
surface stops at it. The very factor that opens the band, $\cosh\tau$ vs. $1$, is the non-constant lapse
$V=\cos$ vs. $V=1$ of §7. *De Sitter's expansion is what makes the horizon passable.*

### 5.3 The global (closed‑slicing) chart, explicitly

The chart that renders all of this — orbit radius out, global time up — is the **closed
slicing** of $\mathrm{dS}_3$. Coordinates $(\tau,\psi,\theta)$ map to $\mathbb{R}^{1,3}$ by
$$
\big(x_0,x_1,x_2,x_3\big)=\big(\rho\sinh\tau,\ \rho\cosh\tau\cos\psi,\ \rho\cosh\tau\sin\psi\cos\theta,\ \rho\cosh\tau\sin\psi\sin\theta\big),
$$
with $\tau\in\mathbb{R}$ and $(\psi,\theta)$ the usual $S^2$ polar/azimuthal angles. It lies on
the quadric ($\langle X,X\rangle=\rho^2$) and has induced metric
$$ds^2=-\rho^2\,d\tau^2+\rho^2\cosh^2\!\tau\,\big(d\psi^2+\sin^2\!\psi\,d\theta^2\big),$$
the bounce of round $2$‑spheres of radius $\rho\cosh\tau$ (§5.2). The **display chart** plots
the orbit radius and global time,
$$s=\sqrt{x_2^2+x_3^2}=\rho\cosh\tau\,\sin\psi\ \ (\text{horizontal}),\qquad
\tau=\operatorname{asinh}(x_0/\rho)\ \ (\text{vertical}),$$
i.e. it revolves the meridian half‑plane $(s,\tau)$. The horizon $s=\rho$ is the polar‑cap edge
$\sin\psi=\operatorname{sech}\tau$, i.e. $\psi=\arccos(\tanh\tau)$ (the $90^\circ\!\to\!15^\circ$ caps
of §5.2). Unlike static time, $\tau$ is regular and monotone across the horizon and $s$ is
unbounded ($s>\rho$ past it), which is exactly why the surface of revolution continues through.

*In code:* `DeSitter3.closedSlicing(τ,ψ,θ)` and its inverse `toClosedSlicing` (verified on‑quadric
and against this metric in `tests/desitter.test.ts`); the display projection
$(x_2,\ \mathrm{vScale}\cdot\tau,\ x_3)$ is `DeSitterGlobalCylinder`.

---

## 6. Why the same condition is *real* in $S^3$ (signature)

The contrast with the Riemannian case is instructive and is **purely a matter of ambient
signature**. The orbit radius is
$$s^2 = x_2^2+x_3^2 = \rho^2 + x_0^2 - x_1^2 \quad(\mathrm{dS}_3),\qquad
s^2 = \rho^2 - x_1^2 - x_2^2 \quad (S^3\subset\mathbb{R}^4).$$
- In $S^3$ (Euclidean ambient) $s^2\le\rho^2$ **always**: the spatial spheres are compact, the
  equator is the largest available circle, and $f\le\rho$ is a *genuine* obstruction. The
  pseudosphere strip in $S^3$ really ends at the equator.
- In $\mathrm{dS}_3$ (Lorentzian ambient) $s^2 = \rho^2 + (x_0^2-x_1^2)$ is **unbounded**: orbits with
  $s>\rho$ exist precisely where $x_0^2>x_1^2$, i.e. **beyond the horizon**. So $f>\rho$ is available,
  and the "obstruction" $f\le\rho$ is only the static patch's reach.

Thus the same inequality $f\le\rho$ is a real boundary in $S^3$ and a coordinate edge in
$\mathrm{dS}_3$, distinguished by whether the ambient form makes $s^2$ bounded.

---

## 7. Lorentzian products $M^2\times\mathbb{R}_{\text{time}}$: the same condition, but *real*

The static spacetimes $M^2(\rho)\times\mathbb{R}_{\text{time}}$ — a Riemannian constant‑curvature
surface times a timelike line, $ds^2 = ds^2_{M^2} - dt^2$ — admit the **same** reduction and, for
$S^2\times\mathbb{R}_{\text{time}}$, the **same existence inequality** as $\mathrm{dS}_3$. Yet the
horizon edge is now a *genuine* boundary. Pinning down exactly why is the cleanest test of the claim
that the $\mathrm{dS}_3$ edge is a coordinate artifact.

### 7.1 Reduction: the meridian quotient is *flat*

These products are **ultrastatic**: the lapse is constant, $\partial_t$ is a unit timelike Killing
field ($\langle\partial_t,\partial_t\rangle=-1$ everywhere), so there is **no Killing horizon** and
the static time is global and complete. Revolving about the timelike axis (a base point $\times\,t$),
geodesic‑polar coordinates on the base give
$$ds^2_{\text{cyl}} = dr^2 + W(r)^2\,d\theta^2 - dh^2,\qquad W(r)=\begin{cases}\rho\sin(r/\rho) & S^2\\ r & E^2\\ \rho\sinh(r/\rho) & H^2\end{cases}$$
i.e. $V\equiv 1$. The meridian quotient is therefore the **flat Minkowski half‑plane**
$\mathbb{R}^{1,1}$ ($dr^2-dh^2$), warped by $W$ — compare $\mathrm{dS}_3$, whose meridian quotient is
the curved $\mathrm{dS}_2$ (with its cosmological horizon). This single difference, *flat vs. dS₂
meridian plane*, is the whole story.

### 7.2 Existence conditions

Matching $d\sigma^2+f^2 d\theta^2$: $r=W^{-1}(f)$, and unit‑speed meridian $r'^2-h'^2=1$ gives
$h'^2 = (f'/W'(r))^2 - 1$. Hence
$$\text{(①)}\quad f\le W_{\max},\qquad\text{(②)}\quad f'^2 \ge W'(r)^2 .$$
With $W'(r)=\sqrt{1-(f/\rho)^2}$ for $S^2$, $1$ for $E^2$, $\sqrt{1+(f/\rho)^2}$ for $H^2$, condition ②
reads, per base,
$$S^2\!\times\!\mathbb{R}_t:\ \tfrac{f^2}{\rho^2}+f'^2\ge1; \qquad E^2\!\times\!\mathbb{R}_t:\ f'^2\ge1;\qquad H^2\!\times\!\mathbb{R}_t:\ f'^2-\tfrac{f^2}{\rho^2}\ge1.$$
For the pseudosphere $f=e^{-\sigma}$ ($\rho=1$): $E^2\times\mathbb{R}_t\,(=\mathrm{Mink}^3)$ gives the
half $\sigma\le0$ ($u\le1$); $H^2\times\mathbb{R}_t$ gives **nothing** ($f'^2-f^2=0\ge1$ fails
everywhere — the hyperbolic parallels grow too fast); and $S^2\times\mathbb{R}_t$ gives the strip
$0\le\sigma\le\tfrac12\ln2$ ($u\in[1,\sqrt2]$) — the **same inequality and the same strip as
$\mathrm{dS}_3$**, because both have $W=\rho\sin$.

### 7.3 Explicit embedding for $S^2\times\mathbb{R}_{\text{time}}$ and the real edge

With the base sphere $(\sin r\cos\theta,\sin r\sin\theta,\cos r)\in\mathbb{R}^3$ and the closed form
$r=\arcsin(e^{-\sigma})$,
$$
\Sigma:\quad (\,\sin r\cos\theta,\ \sin r\sin\theta,\ \cos r,\ h(\sigma)\,)\in\mathbb{R}^3\times\mathbb{R},\qquad h'(\sigma)=\sqrt{r'^2-1},\ \ r'=\frac{-e^{-\sigma}}{\sqrt{1-e^{-2\sigma}}}.
$$
One checks directly that the induced metric is $d\sigma^2+e^{-2\sigma}d\theta^2$ (verified:
$g_{\sigma\sigma}=1,\ g_{\theta\theta}=e^{-2\sigma},\ g_{\sigma\theta}=0$). The **orbit radius is
$\sin r\le1$ for all $r$** — the base is a genuine compact round sphere, with *no* circle larger than
its equator. So the continuation $f>\rho$ (i.e. $\sigma<0$) has literally nowhere to go: the surface
**terminates at the equator** $\sigma=0$. Moreover it is reached at **finite time**,
$$h(\sigma)=\int_\sigma^{\frac12\ln2}\!h'\,\to\ h(0)\approx 0.65<\infty\quad(\rho=1),$$
because near the equator $h'\sim 1/\sqrt{2\sigma}$ is integrable. This is a true rim (the meridian
becomes null there, tangent to the flat light cone of $\mathbb{R}^{1,1}$), not a passable horizon.

### 7.4 The decisive contrast (same inequality, opposite character)

$\mathrm{dS}_3$ and $S^2\times\mathbb{R}_{\text{time}}$ share $W=\rho\sin$, hence the **same existence
inequality** $f^2/\rho^2+f'^2\ge1$ and the **same static strip** $[1,\sqrt2]$. They differ only in the
lapse $V$, and that is exactly what flips the lower edge from coordinate to real. Writing the time to
the edge,
$$h'^2 = \frac{f'^2-W'(r)^2}{\,V^2\,W'(r)^2\,}\quad\Longrightarrow\quad
\begin{cases}
S^2\times\mathbb{R}_t\ (V=1): & h'^2\sim \dfrac{1}{\cos^2 r}\sim\dfrac{1}{2\sigma}, & h\ \text{finite (}\sim\!\sqrt\sigma)\\[8pt]
\mathrm{dS}_3\ (V=\cos r): & h'^2\sim \dfrac{1}{\cos^4 r}\sim\dfrac{1}{4\sigma^2}, & h\ \text{diverges (}\sim\!\ln\sigma)
\end{cases}
$$
The **one extra factor $1/V^2=1/\cos^2 r$** is the whole difference. It is present in $\mathrm{dS}_3$
because there the equator of the spatial sphere *is* the cosmological horizon — the maximally
symmetric coincidence $W'(r)=V(r)=\cos(r/\rho)$, both vanishing at $r=\tfrac{\pi}{2}\rho$. In the
product the equator (where $W'=0$, an extremum of circumference) is **not** a horizon ($V=1$ there),
so only the integrable circumference‑Jacobian singularity remains.

Equivalently, in terms of the orbit radius $s$ (the genuine circumference function):
$$s^2 = \rho^2 + x_0^2 - x_1^2 \ \ (\mathrm{dS}_3,\ \text{unbounded past the horizon}),\qquad
s^2 = \rho^2\sin^2(r/\rho)\le\rho^2\ \ (S^2\times\mathbb{R}_t,\ \text{compact base}).$$
In $\mathrm{dS}_3$ the parallels can grow past $\rho$ (in the non‑static region), so the surface
continues; in $S^2\times\mathbb{R}_t$ they cannot, so it stops.

### 7.5 The general principle

> **A revolution edge is a (passable) coordinate horizon iff the axial stretch $V(r)$ vanishes there
> — i.e. iff the revolution axis has a Killing horizon. Otherwise the edge is real.**

The coordinate phenomenon needs $V\to0$, which needs the meridian quotient to *carry* a Killing
horizon: $\mathrm{dS}_2$ does (so $\mathrm{dS}_3$'s ① is coordinate), flat $\mathbb{R}^{1,1}$ does not
(so the ultrastatic products' edges are all real), and $\mathrm{AdS}_3$ ($V=\cosh\ge1$) has no zero of
$V$ either (so it too has no coordinate edge). This is why, among constant‑curvature ambients,
**$\mathrm{dS}_3$ is the unique case** whose embedding "wall" is a coordinate artifact.

---

## 8. Anti–de Sitter: no horizon for the rotation (and the AdS–Rindler/BTZ caveat)

$\mathrm{AdS}_3(\rho)=\{x_0^2+x_1^2-x_2^2-x_3^2=\rho^2\}\subset\mathbb{R}^{2,2}$ (form
$\langle x,x\rangle=-x_0^2-x_1^2+x_2^2+x_3^2=-\rho^2$). The compact rotation that produces a spacelike
surface of revolution is again the spatial one, in $(x_2,x_3)$; its fixed axis is the $(x_0,x_1)$
**circle** $\{x_0^2+x_1^2=\rho^2\}$ — a closed timelike geodesic, i.e. global AdS time. The cylindrical
metric is global AdS$_3$,
$$ds^2_{\text{cyl}} = dr^2 + \rho^2\sinh^2(r/\rho)\,d\theta^2 - \cosh^2(r/\rho)\,dh^2,\qquad W=\rho\sinh(r/\rho),\ \ V=\cosh(r/\rho),$$
and the meridian quotient is **global $\mathrm{AdS}_2$** ($dr^2-\cosh^2(r/\rho)dh^2$).

**No horizon.** $V=\cosh(r/\rho)\ge1$ has **no zero** — the global‑time Killing field
$\partial_h$ has norm $-\cosh^2\le-1$ everywhere. So, unlike $\mathrm{dS}_3$, the revolution axis has
no Killing horizon, and there is **no coordinate edge**. (Verified: $V$ runs $1.17,1.30,1.69,3.19,\dots$
toward the boundary, never $0$.)

**Existence.** With $r=\rho\,\mathrm{asinh}(f/\rho)$ and $W'=\cosh(r/\rho)=\sqrt{1+(f/\rho)^2}$,
condition ② becomes
$$\boxed{\,f'^2 - \frac{f^2}{\rho^2}\ \ge\ 1\,}$$
— the **opposite sign** on $f^2$ from $\mathrm{dS}_3$ (because $W=\sinh$ gives $W'^2=1+(f/\rho)^2$, not
$1-(f/\rho)^2$). There is no ① (the parallels $W=\rho\sinh$ are unbounded, the boundary is at infinity,
not an equator). For the pseudosphere $f=e^{-\sigma}$:
$$f'^2-\frac{f^2}{\rho^2}=e^{-2\sigma}\Big(1-\frac1{\rho^2}\Big)\ \ge1
\iff \rho>1\ \text{and}\ \sigma\le\tfrac12\ln\!\Big(1-\tfrac1{\rho^2}\Big)\ \ (u\le\sqrt{1-1/\rho^2}).$$
So $\mathrm{AdS}_3$ embeds the $K=-1$ pseudosphere **nowhere when $\rho\le1$** (it is at least as curved
as the surface) and on a **half** $u\in(0,\sqrt{1-1/\rho^2}\,]$ when $\rho>1$.

**Explicit embedding** ($\rho>1$):
$$x_0=\rho\cos\tfrac h\rho\cosh\tfrac r\rho,\quad x_1=\rho\sin\tfrac h\rho\cosh\tfrac r\rho,\quad x_2=\rho\sinh\tfrac r\rho\cos\theta,\quad x_3=\rho\sinh\tfrac r\rho\sin\theta,\quad r=\rho\,\mathrm{asinh}(e^{-\sigma}/\rho).$$
Induced metric $=d\sigma^2+e^{-2\sigma}d\theta^2$ (verified). Its **two edges are both real**:
- the **rim** at $\sigma=\tfrac12\ln(1-1/\rho^2)$ ($\mu=0$, meridian turns timelike) — same kind of edge
  as everywhere else;
- the **flare** $\sigma\to-\infty$: $r\to\infty$, the surface runs out to the **AdS conformal boundary**
  (at infinite proper distance, $V=\cosh\to\infty$) — genuine infinity, not a coordinate wall.

So $\mathrm{AdS}_3$ is the clean "no coordinate edge" Lorentzian case: where the surface exists it runs
from a real rim to conformal infinity, never meeting a passable horizon.

**The AdS–Rindler / BTZ caveat.** AdS *does* have Killing horizons — but for a **different** Killing
field. The boost $\xi$ (e.g. in the $(x_0,x_2)$ plane) has $\langle\xi,\xi\rangle\to0$ on the
**AdS–Rindler horizon** $r=\rho$; quotienting its (non‑compact) orbit gives the BTZ black hole. By the
general principle (§7.5), $\xi$‑invariant surfaces *would* see that horizon as a coordinate edge,
exactly like $\mathrm{dS}_3$ — and in BTZ it is a genuine black‑hole horizon. But $\xi$ is a **boost**:
its orbits are non‑compact, so $\xi$‑invariant surfaces are translation‑invariant *tubes*, not closed
**surfaces of revolution**. For genuine surfaces of revolution (compact rotation) the relevant lapse is
$V=\cosh$, which has no zero — hence no coordinate edge. The phenomenon attaches to *whichever* Killing
field generates the symmetry, at *its* horizon: the rotation has none in AdS, the boost does.

This completes the lapse dictionary for the constant‑curvature and product cases:

| ambient | rotation lapse $V(r)$ | zero of $V$? | edge character |
|---|---|---|---|
| $E^3,\ E^2\!\times\!\mathbb{R}_t,\ \mathrm{Mink}^3$ | $1$ | no | real |
| $S^3,\ S^2\!\times\!\mathbb{R}_t$ | $\cos(r/\rho)$ / $1$ | (only $S^3$: at equator, but Riemannian) | real (compact base) |
| $H^3,\ H^2\!\times\!\mathbb{R}_t,\ \mathrm{AdS}_3$ | $\cosh(r/\rho)$ / $1$ | no | real |
| $\mathrm{dS}_3$ | $\cos(r/\rho)$ | **yes** (cosmological horizon) | **coordinate** |

$\mathrm{dS}_3$ is the unique entry with a passable coordinate edge — precisely because its rotation
lapse vanishes.

---

## 9. Summary

For an intrinsic surface of revolution $d\sigma^2+f(\sigma)^2d\theta^2$ and target
$\mathrm{dS}_3(\rho)$:

1. **Reduction.** A spacelike surface of revolution is a unit‑speed spacelike curve in
   $\mathrm{dS}_2(\rho)$ warped by $s=f$ (eq. (2.1)–(2.2)).
2. **Existence (invariant).** It embeds exactly where
   $$\dfrac{f^2}{\rho^2}+f'^2 \ \ge\ 1 .$$
   The boundary $\tfrac{f^2}{\rho^2}+f'^2=1$ ($\mu=0$) is the only true edge — a
   spacelike→timelike turning circle.
3. **Horizon.** The locus $f=\rho$ (cosmological horizon) satisfies the inequality strictly
   ($\mu^2=f'^2$); it is an **interior** locus. The "wall" seen there is a coordinate edge of the
   static chart, removed by the global parametrization. It lies a **finite proper distance**
   $\tfrac12\ln(1+\rho^2)$ ($=\tfrac12\ln2$ for $\rho=1$) along the surface — the static time
   diverges, the intrinsic distance does not (§5.1).
4. **Pseudosphere ($K=-1$).** Explicit closed form (4.1)–(4.2), real‑analytic across the horizon,
   defined for $\sigma\le\tfrac12\ln(1+1/\rho^2)$; it runs from a finite turning circle, through the
   horizon, to de Sitter infinity.
5. **Signature dichotomy.** $f\le\rho$ is a genuine compactness bound in $S^3$ but only a
   static‑chart limit in $\mathrm{dS}_3$, because $s^2=\rho^2\mp(\dots)$ is bounded (Euclidean) vs.
   unbounded (Lorentzian).
6. **Lorentzian products (§7).** $S^2\times\mathbb{R}_{\text{time}}$ has the *same* existence
   inequality and the *same* static strip $[1,\sqrt2]$ as $\mathrm{dS}_3$, yet its lower edge is
   **real**: the surface terminates at the base equator at *finite* time, because the base is a
   genuine compact sphere ($s\le\rho$) and $V\equiv1$ (no horizon). The general principle: a
   revolution edge is a passable coordinate horizon **iff** the axial stretch $V$ vanishes there
   (the axis has a Killing horizon) — true only for $\mathrm{dS}_3$ among constant‑curvature ambients.
7. **Anti–de Sitter (§8).** The rotation lapse is $V=\cosh(r/\rho)\ge1$ — no zero, **no coordinate
   edge**. Existence flips sign to $f'^2-f^2/\rho^2\ge1$: the pseudosphere embeds **nowhere for
   $\rho\le1$** and on a **half** $u\le\sqrt{1-1/\rho^2}$ for $\rho>1$, running from a real rim to the
   AdS conformal boundary. AdS's horizons (AdS–Rindler/BTZ) belong to the *boost*, not the rotation,
   so they affect translation‑invariant tubes, not surfaces of revolution.

*Notation:* $\sigma$ = intrinsic meridian arc length; $f$ = profile (orbit radius); $u=e^\sigma$;
$\mu=\sqrt{f^2/\rho^2+f'^2-1}$; $V$ = axial stretch (lapse); $C$ = boost gauge. All claims verified
numerically against the explicit maps (eq. 4.2 for $\mathrm{dS}_3$, §7.3 for $S^2\times\mathbb{R}_t$).
