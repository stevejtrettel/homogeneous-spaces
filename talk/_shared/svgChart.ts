// Shared SVG scaffolding for the chart overlays (the upper-half-plane / Poincaré-disk
// domain views). Extracted from the three near-identical chart modules so the element
// builder, colour helper, path builder, fade gradients, and model toggle live in one
// place.

export const NS = 'http://www.w3.org/2000/svg';

/** 0xRRGGBB → "#rrggbb". */
export const hex = (c: number): string => '#' + (c & 0xffffff).toString(16).padStart(6, '0');

// Shared chart colours (string form for SVG attributes).
export const PAGE = '#f7f5f0'; // theme background
export const INK = '#2c2c2c';
export const RED = '#d83b30'; // the hard-edge / rim colour

/** Create an SVG element, set attributes, optionally append to a parent. */
export function svg(tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** Build an SVG path "d" from points, optionally closed. */
export const poly = (pts: Array<[number, number]>, close = false): string =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ') + (close ? ' Z' : '');

/**
 * A vertical PAGE-coloured fade gradient (userSpaceOnUse) from `y0` to `y1`. With
 * `fromOpaque` it fades opaque→transparent (mask the top/cusp); otherwise transparent→
 * opaque (mask the bottom/boundary). Returns the gradient's `url(#id)` reference.
 */
export function verticalFade(defs: Element, id: string, y0: number, y1: number, fromOpaque: boolean, page = PAGE): string {
  const g = svg('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, y1: y0, x2: 0, y2: y1 }, defs);
  svg('stop', { offset: 0, 'stop-color': page, 'stop-opacity': fromOpaque ? 1 : 0 }, g);
  svg('stop', { offset: 1, 'stop-color': page, 'stop-opacity': fromOpaque ? 0 : 1 }, g);
  return `url(#${id})`;
}

export interface Mode<M extends string> { id: M; label: string }
export interface ModeToggle<M extends string> {
  el: HTMLElement;
  current(): M;
  set(id: M): void;
}

/**
 * The small white-pill model toggle (e.g. UHP / Disk) used by the chart overlays. Owns
 * the active mode and calls `onChange` when the user switches (not on programmatic set).
 */
export function createModeToggle<M extends string>(modes: Mode<M>[], initial: M, onChange: (id: M) => void): ModeToggle<M> {
  const el = document.createElement('div');
  el.style.cssText = [
    'position:fixed', 'top:18px', 'right:18px', 'z-index:10', 'display:flex', 'gap:2px',
    'background:rgba(44,44,44,.06)', 'border-radius:999px', 'padding:2px',
    'font:600 11px/1 ui-sans-serif,system-ui,-apple-system,sans-serif',
  ].join(';');

  let mode = initial;
  const tabs = new Map<M, HTMLButtonElement>();
  const paint = (): void => {
    for (const m of modes) {
      const b = tabs.get(m.id)!;
      const on = m.id === mode;
      b.style.background = on ? '#fff' : 'transparent';
      b.style.color = on ? INK : '#2c2c2c80';
      b.style.boxShadow = on ? '0 1px 3px rgba(44,44,44,.14)' : 'none';
    }
  };
  for (const m of modes) {
    const b = document.createElement('button');
    b.textContent = m.label;
    b.style.cssText = 'border:0;cursor:pointer;padding:5px 12px;border-radius:999px;font:inherit;background:transparent;transition:background .15s,color .15s';
    b.onclick = (): void => { if (mode === m.id) return; mode = m.id; paint(); onChange(m.id); };
    tabs.set(m.id, b); el.appendChild(b);
  }
  paint();

  return { el, current: () => mode, set(id: M): void { mode = id; paint(); } };
}
