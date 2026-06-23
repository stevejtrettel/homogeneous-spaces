// Small DOM helpers shared by the talk demos: the curvature caption formatter and the
// on-screen label <div> that nearly every demo creates by hand.

/** Format a curvature with an explicit sign and two decimals: `+1.40`, `−0.50`. */
export const fmtK = (k: number): string => `${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`;

export type LabelPosition = 'top' | 'bottom';

/**
 * Create a fixed-position caption div, append it to the body, and return it. Set its
 * `.textContent` to update the caption. Covers the two common placements (a centred line
 * at the top or bottom of the screen); demos with bespoke placement style their own div.
 */
export function createLabel(position: LabelPosition = 'top', opacity = position === 'top' ? 0.75 : 0.78): HTMLDivElement {
  const el = document.createElement('div');
  const place = position === 'top'
    ? 'top:18px'
    : 'bottom:5vh;text-align:center';
  el.style.cssText =
    `position:fixed;${place};left:50%;transform:translateX(-50%);z-index:10;`
    + `font:600 15px ui-monospace,monospace;color:#2c2c2c;opacity:${opacity}`;
  document.body.appendChild(el);
  return el;
}
