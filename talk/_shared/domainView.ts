// The right panel: the pseudosphere's fundamental domain in a model of H², shown
// in EITHER the upper half-plane or the Poincaré disk (a small toggle, returned
// separately, switches them). Just the chart — no frame, no words.
//
// The pseudosphere metric is (du² + dθ²)/u² — exactly the UHP metric (dx²+dy²)/y²
// with (x, y) = (θ, u). The revolution θ → θ + 2π is parabolic, so the surface is a
// cusp:
//   • the fundamental domain is the strip 0 ≤ θ ≤ 2π,
//   • the cusp u → ∞ is the parabolic fixed point — NOT an embedding cutoff (every
//     geometry embeds the whole way up it) — so it FADES / runs to the boundary point,
//   • a hard lower cutoff — the RIM where the surface of revolution must start (E³ at
//     u=1, S³ at u=√2) — is drawn as a BOLD RED line. Where the whole pseudosphere
//     embeds (H³, all the way out to the ideal boundary u→0) there is no rim, and the
//     domain is coloured the whole way out with no edge.
//
// θ is the horizontal/sweep coordinate in both, so the left-hand sweep fills it in step.

const NS = 'http://www.w3.org/2000/svg';
const PAGE = '#f7f5f0'; // theme BACKGROUND
const INK = '#2c2c2c';
const RED = '#d83b30'; // the hard-edge / rim colour

const hex = (c: number): string => '#' + (c & 0xffffff).toString(16).padStart(6, '0');

function svg(tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

const TWO_PI = 2 * Math.PI;
const PI = Math.PI;
const UBIG = 2000; // ~the cusp, for sampling geodesics up to u→∞
const DISK_FLOOR = 0.004; // when the whole domain embeds, fill the disk wedge ~to the boundary

export interface DomainGeometry {
  domain: { uMin: number; uMax: number } | null;
  uWindow: [number, number];
  color: number;
  /** Lower edge is a real (hard) rim, drawn red, vs the whole pseudosphere embedding. */
  rimReal: boolean;
  /** Lorentzian convention: the rim is the UPPER edge `uMax` (a turning circle) and the
   *  region runs DOWN toward u→0 (the horizon / light cone / conformal boundary), which
   *  fades. Vertically flipped from the Riemannian default (rim at `uMin`, cusp faded above). */
  rimAtTop?: boolean;
  /** With `rimAtTop`: the LOWER edge `uMin` is also a real edge (red), not a fade — a
   *  strip between two hard edges (e.g. S²×ℝ_t: rim above, base equator below). */
  lowerEdgeReal?: boolean;
}

export type DomainModel = 'uhp' | 'disk';

export interface DomainView {
  el: HTMLElement; // the chart (no frame, no words)
  toggleEl: HTMLElement; // a small UHP/Disk control, place it where you like
  setGeometry(g: DomainGeometry): void;
  setSweep(theta: number): void;
}

export function createDomainView(
  initial: DomainModel = 'uhp',
  opts: { width?: number; height?: number } = {},
): DomainView {
  // Layout box (viewBox units). Defaults match the original square-ish card; pass
  // a tall (small width, large height) box for a strip that runs up a screen edge.
  const W = opts.width ?? 360;
  const H = opts.height ?? 440;
  const PAD = { l: 20, r: 20, t: 24, b: 24 };
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const FADE = 0.26 * plotH; // UHP dissolve height (cusp / boundary)

  const card = document.createElement('div');
  card.style.cssText = [
    'position:fixed', 'right:13vw', 'top:50%', 'transform:translateY(-50%)',
    'width:min(33vw,420px)', 'z-index:9', 'pointer-events:none',
  ].join(';');

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', style: 'display:block' }) as SVGSVGElement;
  card.appendChild(root);

  const defs = svg('defs', {}, root);
  const gTop = svg('linearGradient', { id: 'dvFadeTop', gradientUnits: 'userSpaceOnUse', x1: 0, y1: PAD.t, x2: 0, y2: PAD.t + FADE }, defs);
  svg('stop', { offset: 0, 'stop-color': PAGE, 'stop-opacity': 1 }, gTop);
  svg('stop', { offset: 1, 'stop-color': PAGE, 'stop-opacity': 0 }, gTop);
  const gBot = svg('linearGradient', { id: 'dvFadeBot', gradientUnits: 'userSpaceOnUse', x1: 0, y1: H - PAD.b - FADE, x2: 0, y2: H - PAD.b }, defs);
  svg('stop', { offset: 0, 'stop-color': PAGE, 'stop-opacity': 0 }, gBot);
  svg('stop', { offset: 1, 'stop-color': PAGE, 'stop-opacity': 1 }, gBot);

  const gStatic = svg('g', {}, root);
  const gDynamic = svg('g', {}, root);
  const gFade = svg('g', {}, root);

  // The toggle (the only text), returned for the caller to place.
  const toggleEl = document.createElement('div');
  toggleEl.style.cssText = [
    'position:fixed', 'top:18px', 'right:18px', 'z-index:10', 'display:flex', 'gap:2px',
    'background:rgba(44,44,44,.06)', 'border-radius:999px', 'padding:2px',
    'font:600 11px/1 ui-sans-serif,system-ui,-apple-system,sans-serif',
  ].join(';');

  let data: DomainGeometry | null = null;
  let mode: DomainModel = initial;
  let lastTheta = 0;
  const noop = (_t: number): void => {};
  let sweepUpdate: (theta: number) => void = noop;

  const poly = (pts: Array<[number, number]>): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');

  // ---- upper half-plane -----------------------------------------------------
  function drawUHP(g: DomainGeometry): void {
    const [uLo, uHi] = g.uWindow;
    const s0 = Math.log(uLo);
    const s1 = Math.log(uHi);
    const X = (theta: number): number => PAD.l + (theta / TWO_PI) * plotW;
    const Y = (u: number): number => (H - PAD.b) - ((Math.log(u) - s0) / (s1 - s0)) * plotH;
    const xL = X(0); const xR = X(TWO_PI); const yT = PAD.t; const yB = H - PAD.b;
    const col = hex(g.color);

    svg('rect', { x: xL, y: yT, width: xR - xL, height: yB - yT, fill: INK, 'fill-opacity': 0.035 }, gStatic);
    for (let k = -12; k <= 12; k++) { const u = Math.pow(2, k); if (u <= uLo || u >= uHi) continue; const y = Y(u); svg('line', { x1: xL, y1: y, x2: xR, y2: y, stroke: INK, 'stroke-opacity': 0.07, 'stroke-width': 1 }, gStatic); }
    for (let k = 1; k < 4; k++) { const x = X((k * TWO_PI) / 4); svg('line', { x1: x, y1: yT, x2: x, y2: yB, stroke: INK, 'stroke-opacity': 0.06, 'stroke-width': 1 }, gStatic); }
    for (const x of [xL, xR]) svg('line', { x1: x, y1: yT, x2: x, y2: yB, stroke: INK, 'stroke-opacity': 0.2, 'stroke-width': 1.4 }, gStatic);

    if (g.domain) {
      // Riemannian: rim at uMin (bottom), region up to the cusp. Lorentzian (rimAtTop):
      // rim at uMax (top), region down toward u→0 (faded bottom).
      const yBandTop = Y(Math.min(g.domain.uMax, uHi));
      // rimAtTop with a real lower edge (the equator) ⇒ a strip closed at uMin; else it fades to u→0.
      const yBandBot = g.rimAtTop ? (g.lowerEdgeReal ? Y(g.domain.uMin) : yB) : (g.rimReal ? Y(g.domain.uMin) : yB);
      const yRim = g.rimAtTop ? yBandTop : yBandBot;
      svg('rect', { x: xL, y: yBandTop, width: xR - xL, height: yBandBot - yBandTop, fill: col, 'fill-opacity': 0.2 }, gStatic);
      if (g.rimReal) svg('line', { x1: xL, y1: yRim, x2: xR, y2: yRim, stroke: RED, 'stroke-width': 2.8 }, gStatic);
      if (g.rimAtTop && g.lowerEdgeReal) svg('line', { x1: xL, y1: yBandBot, x2: xR, y2: yBandBot, stroke: RED, 'stroke-width': 2.8 }, gStatic); // the equator
      const sweepRect = svg('rect', { x: xL, y: yBandTop, width: 0, height: yBandBot - yBandTop, fill: col, 'fill-opacity': 0.34 }, gDynamic);
      const sweepLine = svg('line', { x1: xL, y1: yBandTop, x2: xL, y2: yBandBot, stroke: col, 'stroke-width': 2 }, gDynamic);
      sweepUpdate = (theta): void => { const x = X(Math.max(0, Math.min(TWO_PI, theta))); sweepRect.setAttribute('width', String(x - xL)); sweepLine.setAttribute('x1', String(x)); sweepLine.setAttribute('x2', String(x)); };
    }
    gFade.style.display = '';
  }

  // ---- Poincaré disk: w = i·(z−i)/(z+i), z = θ' + i·u, θ' = θ−π ∈ [−π,π] -----
  const DR = Math.min(plotW, plotH) / 2 - 4;
  const DCX = PAD.l + plotW / 2;
  const DCY = PAD.t + plotH / 2;
  function disk(thetaP: number, u: number): [number, number] {
    const a = thetaP; const b = u;
    const dr = a; const di = b + 1; const den = dr * dr + di * di;
    const tr = (a * dr + (b - 1) * di) / den;
    const ti = ((b - 1) * dr - a * di) / den;
    return [DCX + -ti * DR, DCY - tr * DR];
  }
  const geodesic = (thetaP: number, uA: number, uB: number, n = 48): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    const la = Math.log(uA); const lb = Math.log(uB);
    for (let i = 0; i <= n; i++) out.push(disk(thetaP, Math.exp(la + ((lb - la) * i) / n)));
    return out;
  };
  const horocycle = (u: number, n = 72): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= n; i++) out.push(disk(-PI + (TWO_PI * i) / n, u));
    return out;
  };
  const wedge = (uLo: number, xa: number, xb: number, uTop = UBIG): string => {
    const pts: Array<[number, number]> = [];
    const n = 44;
    for (let i = 0; i <= n; i++) pts.push(disk(xa + ((xb - xa) * i) / n, uLo));
    pts.push(...geodesic(xb, uLo, uTop, 36));
    if (uTop < UBIG) for (let i = 0; i <= n; i++) pts.push(disk(xb + ((xa - xb) * i) / n, uTop)); // close at the finite rim
    pts.push(...geodesic(xa, uTop, uLo, 36));
    return poly(pts) + ' Z';
  };

  function drawDisk(g: DomainGeometry): void {
    const col = hex(g.color);
    const uLoWin = g.uWindow[0];
    svg('circle', { cx: DCX, cy: DCY, r: DR, fill: 'none', stroke: INK, 'stroke-opacity': 0.22, 'stroke-width': 1.4 }, gStatic);
    for (let k = -10; k <= 12; k++) { const u = Math.pow(2, k); if (u <= uLoWin || u >= g.uWindow[1]) continue; svg('path', { d: poly(horocycle(u)), fill: 'none', stroke: INK, 'stroke-opacity': 0.07, 'stroke-width': 1 }, gStatic); }
    for (const xp of [-PI, PI]) svg('path', { d: poly(geodesic(xp, g.rimReal ? uLoWin : DISK_FLOOR, UBIG)), fill: 'none', stroke: INK, 'stroke-opacity': 0.2, 'stroke-width': 1.3 }, gStatic);

    if (g.domain) {
      // rimAtTop (Lorentzian): region from u→0 up to the rim uMax. Else: rim uMin up to the cusp.
      const uLo = g.rimAtTop ? DISK_FLOOR : (g.rimReal ? g.domain.uMin : DISK_FLOOR);
      const uTop = g.rimAtTop ? g.domain.uMax : UBIG;
      const uRim = g.rimAtTop ? g.domain.uMax : g.domain.uMin;
      svg('path', { d: wedge(uLo, -PI, PI, uTop), fill: col, 'fill-opacity': 0.2, stroke: 'none' }, gStatic);
      if (g.rimReal) svg('path', { d: poly(horocycle(uRim)), fill: 'none', stroke: RED, 'stroke-width': 2.8 }, gStatic);
      const sweepPath = svg('path', { d: '', fill: col, 'fill-opacity': 0.34, stroke: 'none' }, gDynamic);
      const sweepLine = svg('path', { d: '', fill: 'none', stroke: col, 'stroke-width': 2 }, gDynamic);
      sweepUpdate = (theta): void => { const t = Math.max(1e-3, Math.min(TWO_PI, theta)); sweepPath.setAttribute('d', wedge(uLo, -PI, -PI + t, uTop)); sweepLine.setAttribute('d', poly(geodesic(-PI + t, uLo, uTop, 36))); };
    }
    gFade.style.display = 'none';
  }

  function render(): void {
    gStatic.replaceChildren();
    gDynamic.replaceChildren();
    sweepUpdate = noop;
    if (!data) return;
    if (mode === 'uhp') drawUHP(data); else drawDisk(data);
    sweepUpdate(lastTheta);
  }

  const tabs: Record<DomainModel, HTMLButtonElement> = {} as any;
  const paintTabs = (): void => {
    (['uhp', 'disk'] as DomainModel[]).forEach((m) => {
      const on = m === mode;
      tabs[m].style.background = on ? '#fff' : 'transparent';
      tabs[m].style.color = on ? INK : '#2c2c2c80';
      tabs[m].style.boxShadow = on ? '0 1px 3px rgba(44,44,44,.14)' : 'none';
    });
  };
  (['uhp', 'disk'] as DomainModel[]).forEach((m) => {
    const b = document.createElement('button');
    b.textContent = m === 'uhp' ? 'UHP' : 'Disk';
    b.style.cssText = 'border:0;cursor:pointer;padding:5px 12px;border-radius:999px;font:inherit;background:transparent;transition:background .15s,color .15s';
    b.onclick = (): void => { if (mode === m) return; mode = m; paintTabs(); render(); };
    tabs[m] = b; toggleEl.appendChild(b);
  });
  paintTabs();

  return {
    el: card,
    toggleEl,
    setGeometry(g: DomainGeometry): void { data = g; render(); },
    setSweep(theta: number): void { lastTheta = theta; sweepUpdate(theta); },
  };
}
