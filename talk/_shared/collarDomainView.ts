// The intrinsic domain of the COLLAR — the hyperbolic cylinder H²/⟨z ↦ λz⟩ —
// shown in a model of H² (Poincaré disk or the literal upper half-plane). Unlike
// the pseudosphere's cusp, the collar is built around a CORE GEODESIC (the axis of
// the translation z ↦ λz): the surface is the symmetric band of all points within
// Fermi distance u_rim of that geodesic, and revolving the surface (θ: 0 → 2π)
// runs once along the core geodesic — whose two ends are glued (z ↦ λz), making it
// a CLOSED geodesic of length L = 2π·waist.
//
//   • the core geodesic is the imaginary axis (UHP) / a diameter (disk),
//   • the embeddable band |u| ≤ u_rim flanks it; its two edges are the RIMS, drawn
//     bold RED where the surface is cut off (E³, S³). In H³ the whole collar embeds
//     (the band runs out to the ideal boundary) — no rim,
//   • the fundamental period t ∈ [−L/2, L/2] is the bright region; its ends are two
//     geodesics ⟂ the core (the gluing |z|=e^{−L/2} ↔ |z|=e^{L/2} = the annulus
//     1 ≤ |z| ≤ λ), and the sweep fills it as the surface revolves.

import { hex, svg, poly, createModeToggle, INK, RED } from './svgChart';

const TWO_PI = 2 * Math.PI;

export interface CollarGeometry {
  /** Fermi half-width of the embeddable band; ∞-ish (a large display cap) for H³. */
  uRim: number;
  /** Core-geodesic length L = 2π·waist (the fundamental period along the axis). */
  period: number;
  color: number;
  /** The band edges are a real (hard) rim, drawn red (E³, S³), vs the whole collar embedding (H³). */
  rimReal: boolean;
  /** Highlight colour for the core geodesic (the waist). */
  coreColor?: number;
}

export type CollarModel = 'disk' | 'uhp';

export interface CollarDomainView {
  el: HTMLElement;
  toggleEl: HTMLElement;
  setGeometry(g: CollarGeometry): void;
  setSweep(theta: number): void;
}

// Fermi (t = arclength along the core geodesic, u = signed perpendicular distance)
// → a literal point of the upper half-plane, with the core geodesic = the
// imaginary axis (t = 0 at z = i). The ⟂ geodesic at foot e^t·i is the circle
// |z| = e^t; walking distance u along it sends β = 2·atan(e^u) from the top.
function fermiToUHP(t: number, u: number): [number, number] {
  const R = Math.exp(t);
  const beta = 2 * Math.atan(Math.exp(u));
  return [R * Math.cos(beta), R * Math.sin(beta)];
}

// Cayley transform w = (z − i)/(z + i): UHP → unit disk. Sends the imaginary axis
// to the real diameter (t increasing → rightwards), the two ideal ends to ±1.
function uhpToDisk(x: number, y: number): [number, number] {
  const nr = x, ni = y - 1, dr = x, di = y + 1;
  const den = dr * dr + di * di;
  return [(nr * dr + ni * di) / den, (ni * dr - nr * di) / den];
}

export function createCollarDomainView(
  initial: CollarModel = 'disk',
  opts: { width?: number; height?: number } = {},
): CollarDomainView {
  const W = opts.width ?? 380;
  const H = opts.height ?? 380;
  const PAD = 18;
  const plot = Math.min(W, H) - 2 * PAD;

  const card = document.createElement('div');
  card.style.cssText = ['position:fixed', 'pointer-events:none', 'z-index:9'].join(';');

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', style: 'display:block' }) as SVGSVGElement;
  card.appendChild(root);
  const gStatic = svg('g', {}, root);
  const gDynamic = svg('g', {}, root);

  let data: CollarGeometry | null = null;
  let mode: CollarModel = initial;
  let lastTheta = 0;
  const noop = (_t: number): void => {};
  let sweepUpdate: (theta: number) => void = noop;

  // The fundamental domain extends to the ideal boundary in the perpendicular (u)
  // direction; U_INF is the large Fermi distance we draw it out to (≈ the boundary).
  const U_INF = 6;

  // ---- the disk model (core geodesic = horizontal diameter) -----------------
  const DCX = PAD + plot / 2;
  const DCY = PAD + plot / 2;
  const DR = plot / 2;
  const diskPx = (t: number, u: number): [number, number] => {
    const [x, y] = fermiToUHP(t, u);
    const [wr, wi] = uhpToDisk(x, y);
    return [DCX + wr * DR, DCY - wi * DR];
  };

  // ---- the upper half-plane model (core geodesic = imaginary axis) ----------
  // Isotropic fit of the literal UHP fundamental annulus {e^{−L/2} ≤ |z| ≤ e^{L/2}}
  // (one period of z ↦ λz, centred on z = i) into the plot box.
  let uhpPx: (t: number, u: number) => [number, number] = () => [0, 0];
  function fitUHP(g: CollarGeometry): void {
    const T = g.period / 2;
    let xMin = 0, xMax = 0, yMax = 0;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
      const [x, y] = fermiToUHP(-T + (2 * T * i) / 12, -U_INF + (2 * U_INF * j) / 12);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      xMin = Math.min(xMin, x); xMax = Math.max(xMax, x); yMax = Math.max(yMax, y);
    }
    const halfX = Math.max(Math.abs(xMin), Math.abs(xMax), 1e-3);
    const s = Math.min(plot / (2 * halfX), plot / Math.max(yMax, 1e-3));
    const cx = PAD + plot / 2;
    const yBase = PAD + plot - (plot - s * yMax) / 2; // baseline (y_uhp = 0) near the bottom
    uhpPx = (t: number, u: number): [number, number] => { const [x, y] = fermiToUHP(t, u); return [cx + x * s, yBase - y * s]; };
  }

  function draw(g: CollarGeometry): void {
    if (mode === 'uhp') fitUHP(g); // sets uhpPx for this geometry; must precede projection
    const project = mode === 'disk' ? diskPx : uhpPx;
    const col = hex(g.color);
    const core = hex(g.coreColor ?? g.color);
    const T = g.period / 2;       // the fundamental domain is one period t ∈ [−T, T]
    const uR = g.uRim;            // Fermi distance of the embeddable rim
    const stripU = U_INF;         // the domain runs to the ideal boundary in u
    const realU = g.rimReal ? uR : U_INF; // embeddable band; the WHOLE strip in H³
    const N = 96;
    const sampleT = (u: number, ta: number, tb: number): Array<[number, number]> =>
      Array.from({ length: N + 1 }, (_, i) => project(ta + ((tb - ta) * i) / N, u));
    const sampleU = (t: number, ua: number, ub: number): Array<[number, number]> =>
      Array.from({ length: N + 1 }, (_, i) => project(t, ua + ((ub - ua) * i) / N));
    // A region of the (t, u) chart, as a closed path (u-edges then t-edges).
    const region = (uLo: number, uHi: number, ta: number, tb: number): string =>
      poly([...sampleT(uHi, ta, tb), ...sampleU(tb, uHi, uLo).slice(1), ...sampleT(uLo, tb, ta).slice(1), ...sampleU(ta, uLo, uHi).slice(1)], true);

    // The model boundary.
    if (mode === 'disk') {
      svg('circle', { cx: DCX, cy: DCY, r: DR, fill: 'none', stroke: INK, 'stroke-opacity': 0.22, 'stroke-width': 1.4 }, gStatic);
    } else {
      const y0 = project(0, -stripU); // a faint real-axis frame near the band's bottom reach
      svg('line', { x1: PAD, y1: y0[1], x2: W - PAD, y2: y0[1], stroke: INK, 'stroke-opacity': 0.12, 'stroke-width': 1.2 }, gStatic);
    }

    // The FUNDAMENTAL DOMAIN — one period in t, running OUT TO THE IDEAL BOUNDARY in
    // u (it is NOT bounded by the rims): drawn faint.
    svg('path', { d: region(-stripU, stripU, -T, T), fill: col, 'fill-opacity': 0.1, stroke: 'none' }, gStatic);
    // The part actually realizable in this geometry — the sub-band |u| ≤ uR cut out
    // by the rims (the WHOLE strip in H³, which embeds everything): brighter.
    svg('path', { d: region(-realU, realU, -T, T), fill: col, 'fill-opacity': 0.24, stroke: 'none' }, gStatic);

    // A faint Fermi grid inside the domain.
    for (const u of [realU / 2, -realU / 2]) {
      svg('path', { d: poly(sampleT(u, -T, T)), fill: 'none', stroke: INK, 'stroke-opacity': 0.06, 'stroke-width': 1 }, gStatic);
    }
    svg('path', { d: poly(sampleU(0, -stripU, stripU)), fill: 'none', stroke: INK, 'stroke-opacity': 0.05, 'stroke-width': 1 }, gStatic);

    // The rims that CUT OFF the realizable region — bold red, INSIDE the domain
    // (none in H³, which realizes the whole strip).
    if (g.rimReal) for (const u of [uR, -uR]) {
      svg('path', { d: poly(sampleT(u, -T, T)), fill: 'none', stroke: RED, 'stroke-width': 2.8 }, gStatic);
    }

    // The fundamental domain's two EDGES (the gluing geodesics z ↦ λz): they run the
    // full perpendicular extent, out to the ideal boundary — the real edges of the domain.
    for (const t of [-T, T]) {
      svg('path', { d: poly(sampleU(t, -stripU, stripU)), fill: 'none', stroke: INK, 'stroke-opacity': 0.4, 'stroke-width': 1.6 }, gStatic);
    }

    // The core geodesic: faint over the whole translation axis, bold (accent) over
    // the period — the closed geodesic at the collar's waist.
    svg('path', { d: poly(sampleT(0, -U_INF, U_INF)), fill: 'none', stroke: core, 'stroke-opacity': 0.28, 'stroke-width': 1.4 }, gStatic);
    svg('path', { d: poly(sampleT(0, -T, T)), fill: 'none', stroke: core, 'stroke-width': 3 }, gStatic);

    // The sweep: fill the realizable band from t = −T rightward as the surface revolves.
    const sweepFill = svg('path', { d: '', fill: col, 'fill-opacity': 0.32, stroke: 'none' }, gDynamic);
    const sweepLine = svg('path', { d: '', fill: 'none', stroke: col, 'stroke-width': 2 }, gDynamic);
    sweepUpdate = (theta): void => {
      const f = Math.max(0, Math.min(1, theta / TWO_PI));
      const tc = -T + 2 * T * f;
      sweepFill.setAttribute('d', f < 1e-3 ? '' : region(-realU, realU, -T, tc));
      sweepLine.setAttribute('d', poly(sampleU(tc, -realU, realU)));
    };
  }

  function render(): void {
    gStatic.replaceChildren();
    gDynamic.replaceChildren();
    sweepUpdate = noop;
    if (!data) return;
    draw(data);
    sweepUpdate(lastTheta);
  }

  const toggle = createModeToggle<CollarModel>(
    [{ id: 'disk', label: 'Disk' }, { id: 'uhp', label: 'UHP' }],
    initial,
    (m) => { mode = m; render(); },
  );

  return {
    el: card,
    toggleEl: toggle.el,
    setGeometry(g: CollarGeometry): void { data = g; render(); },
    setSweep(theta: number): void { lastTheta = theta; sweepUpdate(theta); },
  };
}
