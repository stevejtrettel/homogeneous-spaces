// The pseudosphere's fundamental domain in the upper half-plane, split by the SIGNATURE
// of the ambient embedding. The pseudosphere metric is (du² + dθ²)/u² — the UHP metric
// with (x, y) = (θ, u). For curvature k the meridian turns NULL at the shared rim
//
//     u⋆ = √(1 + k)        (real iff k ≥ −1),
//
// and that one line cuts the strip in two:
//   • ABOVE u⋆ (toward the cusp u→∞): the surface of revolution embeds in the RIEMANNIAN
//     space form SpaceForm3(k) — purple. Always present; fades into the cusp at the top.
//   • BELOW u⋆ (toward u→0): it embeds in the LORENTZIAN space form LorentzSpaceForm3(k)
//     as a spacelike surface — yellow. Present iff k > −1; fades toward u→0 (the horizon /
//     light cone / conformal boundary).
//   • the rim u⋆ itself (the null meridian) is the bold RED line they share.
//
// For k ≤ −1 the Lorentzian side is EMPTY (anti–de Sitter is too curved to embed
// anything): the strip is purple top to bottom, and the empty yellow band is shown as a
// faint ghost — the vanishing IS the theorem.
//
// θ is horizontal in [0, 2π]; u is vertical on a log scale.

import { hex, svg, verticalFade, INK, RED } from './svgChart';

const TWO_PI = 2 * Math.PI;

export interface SplitGeometry {
  /** The shared rim u⋆ = √(1+k), or null when k ≤ −1 (no Lorentzian embedding). */
  uStar: number | null;
  /** Display window [uLo, uHi] on the log-u axis. */
  uWindow: [number, number];
  riemColor: number; // Riemannian (upper) fill — purple
  lorColor: number; // Lorentzian (lower) fill — yellow
}

export interface SplitDomainView {
  el: HTMLElement;
  setGeometry(g: SplitGeometry): void;
}

export function createSplitDomainView(opts: { width?: number; height?: number } = {}): SplitDomainView {
  const W = opts.width ?? 240;
  const H = opts.height ?? 760;
  const PAD = { l: 22, r: 22, t: 26, b: 26 };
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const FADE = 0.24 * plotH;

  const card = document.createElement('div');
  card.style.cssText = ['pointer-events:none'].join(';');

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', style: 'display:block' }) as SVGSVGElement;
  card.appendChild(root);

  const defs = svg('defs', {}, root);
  const fadeTop = verticalFade(defs, 'sdvTop', PAD.t, PAD.t + FADE, true);
  const fadeBot = verticalFade(defs, 'sdvBot', H - PAD.b - FADE, H - PAD.b, false);

  const g = svg('g', {}, root);
  let data: SplitGeometry | null = null;

  function render(): void {
    g.replaceChildren();
    if (!data) return;
    const [uLo, uHi] = data.uWindow;
    const s0 = Math.log(uLo), s1 = Math.log(uHi);
    const X = (theta: number): number => PAD.l + (theta / TWO_PI) * plotW;
    const Y = (u: number): number => (H - PAD.b) - ((Math.log(u) - s0) / (s1 - s0)) * plotH;
    const xL = X(0), xR = X(TWO_PI), yT = PAD.t, yB = H - PAD.b;
    const riem = hex(data.riemColor), lor = hex(data.lorColor);

    // The strip frame + a faint log-u / θ grid.
    svg('rect', { x: xL, y: yT, width: xR - xL, height: yB - yT, fill: INK, 'fill-opacity': 0.03 }, g);
    for (let p = -12; p <= 12; p++) { const u = Math.pow(2, p); if (u <= uLo || u >= uHi) continue; const y = Y(u); svg('line', { x1: xL, y1: y, x2: xR, y2: y, stroke: INK, 'stroke-opacity': 0.06, 'stroke-width': 1 }, g); }
    for (let p = 1; p < 4; p++) { const x = X((p * TWO_PI) / 4); svg('line', { x1: x, y1: yT, x2: x, y2: yB, stroke: INK, 'stroke-opacity': 0.05, 'stroke-width': 1 }, g); }
    for (const x of [xL, xR]) svg('line', { x1: x, y1: yT, x2: x, y2: yB, stroke: INK, 'stroke-opacity': 0.2, 'stroke-width': 1.4 }, g);

    // The split. u⋆ = √(1+k): clamp to the window for the drawn rim.
    const hasLor = data.uStar !== null;
    const yStar = hasLor ? Y(Math.max(uLo, Math.min(uHi, data.uStar as number))) : yT;

    // RIEMANNIAN (purple): from the rim up to the cusp.
    svg('rect', { x: xL, y: yT, width: xR - xL, height: (hasLor ? yStar : yB) - yT, fill: riem, 'fill-opacity': 0.24 }, g);

    if (hasLor) {
      // LORENTZIAN (yellow): from the rim down toward u→0.
      svg('rect', { x: xL, y: yStar, width: xR - xL, height: yB - yStar, fill: lor, 'fill-opacity': 0.26 }, g);
      // The shared null-meridian rim.
      svg('line', { x1: xL, y1: yStar, x2: xR, y2: yStar, stroke: RED, 'stroke-width': 2.8 }, g);
    } else {
      // The empty Lorentzian side — shown as a faint ghost band so the vanishing reads.
      svg('rect', { x: xL, y: yT, width: xR - xL, height: yB - yT, fill: lor, 'fill-opacity': 0.05 }, g);
      const tx = svg('text', { x: (xL + xR) / 2, y: (yT + yB) / 2, fill: INK, 'fill-opacity': 0.4, 'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace', 'font-size': 13 }, g);
      tx.textContent = 'no Lorentzian';
      const tx2 = svg('text', { x: (xL + xR) / 2, y: (yT + yB) / 2 + 16, fill: INK, 'fill-opacity': 0.4, 'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace', 'font-size': 13 }, g);
      tx2.textContent = 'embedding';
    }

    // Region labels (faint, vertical at the left margin).
    const labRiem = svg('text', { x: xL + 6, y: yT + 16, fill: riem, 'fill-opacity': 0.95, 'font-family': 'ui-sans-serif, system-ui, sans-serif', 'font-weight': 600, 'font-size': 12 }, g);
    labRiem.textContent = 'Riemannian';
    if (hasLor) { const labLor = svg('text', { x: xL + 6, y: yB - 8, fill: lor, 'fill-opacity': 1, 'font-family': 'ui-sans-serif, system-ui, sans-serif', 'font-weight': 600, 'font-size': 12 }, g); labLor.textContent = 'Lorentzian'; }

    // Cusp / boundary fades.
    svg('rect', { x: xL, y: yT, width: xR - xL, height: FADE, fill: fadeTop }, g);
    svg('rect', { x: xL, y: yB - FADE, width: xR - xL, height: FADE, fill: fadeBot }, g);
  }

  return {
    el: card,
    setGeometry(gm: SplitGeometry): void { data = gm; render(); },
  };
}
