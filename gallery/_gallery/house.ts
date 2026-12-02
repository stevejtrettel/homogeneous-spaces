/**
 * House style for gallery demos (stevejtrettel.site), adapted from the pilot in
 * elliptic-curve-viz/demos/_gallery/house.ts. Site palette and type, a title
 * block, one pill bar for controls, small builders for its chips / sliders /
 * selects, and OKLCH inks. This repo's renderer already draws on the site's
 * paper (talk/_shared/theme), so there is no studio here.
 */
import * as THREE from 'three';

export type Look = 'paper' | 'dark';
export const lookFromUrl = (): Look => (new URLSearchParams(location.search).get('look') === 'dark' ? 'dark' : 'paper');

const PALETTE = {
  paper: { bg: '#f7f5f0', bgHex: 0xf7f5f0, ink: '#2c2c2c', secondary: '#6b6b6b', accent: '#3d5a80', border: '#ddd9d2', card: 'rgba(247,245,240,0.82)', onAccent: '#fff' },
  dark: { bg: '#1e1d1b', bgHex: 0x1e1d1b, ink: '#d5d3cf', secondary: '#9a9894', accent: '#7a9abb', border: '#383735', card: 'rgba(30,29,27,0.72)', onAccent: '#1e1d1b' },
};
export const palette = (look: Look) => PALETTE[look];

/** Fonts, base CSS, and the shared component classes (.g-title, .g-bar, .g-chip, …). */
export function installHouseStyle(look: Look): void {
  const p = palette(look);
  const fonts = document.createElement('link');
  fonts.rel = 'stylesheet';
  fonts.href = 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=IBM+Plex+Sans:wght@400;500&display=swap';
  document.head.appendChild(fonts);

  const css = document.createElement('style');
  css.textContent = `
    body { margin: 0; overflow: hidden; background: ${p.bg}; }
    .g-title { position: fixed; left: 28px; top: 24px; color: ${p.ink}; pointer-events: none; z-index: 10;
      text-shadow: 0 0 4px ${p.bg}, 0 0 10px ${p.bg}, 0 0 16px ${p.bg}; }
    .g-title h1 { margin: 0; font: 500 22px/1.2 'EB Garamond', Georgia, serif; letter-spacing: 0.01em; }
    .g-title p { margin: 4px 0 0; font: italic 16px/1.35 'EB Garamond', Georgia, serif; color: ${p.secondary}; max-width: 34ch; }
    .g-card { background: ${p.card}; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1px solid ${p.border}; }
    .g-bar { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 12;
      display: flex; align-items: center; gap: 12px; padding: 7px 14px; border-radius: 999px; white-space: nowrap;
      font: 400 13px/1 'IBM Plex Sans', 'Helvetica Neue', sans-serif; color: ${p.ink}; }
    .g-bar.g-upper { bottom: 82px; padding: 5px 14px; gap: 10px; }
    .g-cluster { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
    .g-group { display: flex; align-items: center; gap: 2px; }
    .g-chip { border: 0; background: none; font: inherit; color: ${p.secondary}; padding: 6px 10px; border-radius: 999px; cursor: pointer; }
    .g-chip.on { color: ${p.onAccent}; background: ${p.accent}; }
    .g-chip:disabled { opacity: 0.35; cursor: default; }
    .g-sep { width: 1px; height: 18px; background: ${p.border}; flex: none; }
    .g-play { width: 28px; height: 28px; border-radius: 50%; border: 1px solid ${p.border}; background: none; color: ${p.ink}; cursor: pointer; font-size: 11px; flex: none; padding: 0; }
    .g-range { -webkit-appearance: none; appearance: none; width: 160px; height: 2px; background: ${p.border}; outline: none; flex: none; }
    .g-range.short { width: 96px; }
    .g-range::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%; background: ${p.accent}; cursor: pointer; }
    .g-range::-moz-range-thumb { width: 14px; height: 14px; border: 0; border-radius: 50%; background: ${p.accent}; cursor: pointer; }
    .g-label { color: ${p.secondary}; font-size: 12px; }
    .g-readout { font: italic 17px/1.3 'EB Garamond', Georgia, serif; color: ${p.ink}; min-width: 4.6em; }
    .g-select { font: inherit; color: ${p.ink}; background: none; border: 0; padding: 6px 4px; cursor: pointer; max-width: 15em; }
    .g-status { position: fixed; left: 50%; transform: translateX(-50%); bottom: 132px; z-index: 11; text-align: center;
      font: italic 17px/1.35 'EB Garamond', Georgia, serif; color: ${p.ink}; pointer-events: none; max-width: min(92vw, 640px);
      text-shadow: 0 0 4px ${p.bg}, 0 0 10px ${p.bg}, 0 0 16px ${p.bg}; }
    .g-dock { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 12;
      display: flex; flex-direction: column; align-items: center; gap: 8px; width: max-content; max-width: calc(100vw - 32px); }
    .g-dock .g-bar { position: static; transform: none; }
    .g-dock .g-status { position: static; transform: none; }
    .g-inset { position: fixed; z-index: 11; border-radius: 14px; overflow: hidden; }
    .g-inset-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px 2px 12px;
      font: italic 15px/1.2 'EB Garamond', Georgia, serif; color: ${p.secondary}; }
    .g-inset-head .g-group { font: 400 11px/1 'IBM Plex Sans', 'Helvetica Neue', sans-serif; }
    .g-inset-head .g-chip { padding: 4px 7px; }
    @media (max-width: 760px) {
      .g-bar { flex-wrap: wrap; justify-content: center; border-radius: 16px; width: calc(100% - 32px); box-sizing: border-box; bottom: 16px; white-space: normal; row-gap: 6px; }
      .g-dock { bottom: 12px; width: calc(100vw - 24px); gap: 6px; }
      .g-dock .g-bar { width: 100%; padding: 6px 8px; gap: 4px 10px; }
      .g-dock .g-sep { display: none; }
      .g-inset-head { flex-wrap: wrap; padding: 6px 8px 0 10px; }
      .g-inset-head .g-group { flex-wrap: wrap; }
      .g-inset-head .g-chip { padding: 3px 5px; font-size: 10.5px; }
      .g-title { left: 16px; top: 14px; }
      .g-title h1 { font-size: 20px; }
      .g-title p { font-size: 14.5px; max-width: 26ch; }
      .g-range { width: 120px; }
      .g-status { font-size: 15px; } }
  `;
  document.head.appendChild(css);
}

export function addTitle(title: string, caption: string): HTMLParagraphElement {
  const el = document.createElement('div');
  el.className = 'g-title';
  const h = document.createElement('h1');
  h.textContent = title;
  const c = document.createElement('p');
  c.textContent = caption;
  el.append(h, c);
  document.body.appendChild(el);
  return c;
}

/** A pill bar; append controls to it. Pass a dock to stack several bars bottom-centre. */
export function addBar(dock?: HTMLElement, upper = false): HTMLDivElement {
  const bar = document.createElement('div');
  bar.className = `g-bar g-card${upper ? ' g-upper' : ''}`;
  for (const ev of ['pointerdown', 'wheel']) bar.addEventListener(ev, (e) => e.stopPropagation());
  (dock ?? document.body).appendChild(bar);
  return bar;
}

/** A bottom-centre column that holds a status line and one or more bars. */
export function addDock(): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 'g-dock';
  document.body.appendChild(d);
  return d;
}

export const sep = (): HTMLDivElement => Object.assign(document.createElement('div'), { className: 'g-sep' });

export interface Chips<T extends string> { el: HTMLDivElement; set(v: T): void; enable(v: T, on: boolean): void }

/** A segmented group of chips; exactly one is on. */
export function chips<T extends string>(options: Array<{ value: T; label: string }>, value: T, onPick: (v: T) => void): Chips<T> {
  const el = document.createElement('div');
  el.className = 'g-group';
  const btns = new Map<T, HTMLButtonElement>();
  for (const o of options) {
    const b = document.createElement('button');
    b.className = 'g-chip';
    b.textContent = o.label;
    b.onclick = () => { set(o.value); onPick(o.value); };
    btns.set(o.value, b);
    el.appendChild(b);
  }
  const set = (v: T): void => { for (const [k, b] of btns) b.classList.toggle('on', k === v); };
  set(value);
  return { el, set, enable: (v, on) => { const b = btns.get(v); if (b) b.disabled = !on; } };
}

export function range(o: { min: number; max: number; step: number; value: number; short?: boolean }, onInput: (v: number) => void): HTMLInputElement {
  const r = document.createElement('input');
  r.type = 'range';
  r.className = `g-range${o.short ? ' short' : ''}`;
  Object.assign(r, { min: String(o.min), max: String(o.max), step: String(o.step) });
  r.value = String(o.value);
  r.oninput = () => onInput(Number(r.value));
  return r;
}

export function select(options: Array<{ value: string; label: string }>, value: string, onPick: (v: string) => void): HTMLSelectElement {
  const s = document.createElement('select');
  s.className = 'g-select';
  for (const o of options) {
    const opt = document.createElement('option');
    opt.value = o.value; opt.textContent = o.label;
    s.appendChild(opt);
  }
  s.value = value;
  s.onchange = () => onPick(s.value);
  return s;
}

/** Keeps a run of controls together on one line when a bar wraps. */
export function cluster(...els: HTMLElement[]): HTMLSpanElement {
  const c = document.createElement('span');
  c.className = 'g-cluster';
  c.append(...els);
  return c;
}

export function label(text: string, cls = 'g-label'): HTMLSpanElement {
  return Object.assign(document.createElement('span'), { className: cls, textContent: text });
}

export function playButton(playing: boolean, onToggle: (playing: boolean) => void): { el: HTMLButtonElement; set(p: boolean): void } {
  const b = document.createElement('button');
  b.className = 'g-play';
  let on = playing;
  const draw = (): void => { b.textContent = on ? '❚❚' : '▶'; b.title = on ? 'Pause' : 'Play'; };
  b.onclick = () => { on = !on; draw(); onToggle(on); };
  draw();
  return { el: b, set: (p) => { on = p; draw(); } };
}

export function addStatus(dock?: HTMLElement): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'g-status';
  (dock ?? document.body).appendChild(el);
  return el;
}

/** Formats a curvature with a real minus sign: `−1.00`, `0.00`, `0.62`. */
export const fmtK = (k: number): string => (k < -0.004 ? '−' : '') + Math.abs(k).toFixed(2);

// ── colour ──────────────────────────────────────────────────────────────────

/** An OKLCH ink as a three.js colour (linear working space); out-of-gamut channels clamp. */
export function oklchColor(L: number, C: number, h: number): THREE.Color {
  const hr = (h * Math.PI) / 180;
  const a = C * Math.cos(hr), b = C * Math.sin(hr);
  return oklabColor(L, a, b);
}

function oklabColor(L: number, a: number, b: number): THREE.Color {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  return new THREE.Color().setRGB(
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    THREE.LinearSRGBColorSpace,
  );
}

export const oklchCss = (L: number, C: number, h: number): string => `oklch(${L} ${C} ${h})`;

/**
 * The curvature inks: a diverging scale, hyperbolic blue ← near-neutral flat →
 * spherical red (Steve's family hues at the ends; the talk's green middle is
 * dropped so the k > 0 half does not pass through yellow and orange). `shade` 0 is the ink for curves; 1 is the light tint
 * for surfaces. `K` is the |k| at which the end hue is reached.
 */
const ANCHORS = {
  hyp: { L: 0.52, C: 0.16, h: 258 },
  // flat is the neutral middle of a diverging scale (k is signed); a green here would
  // send the sphere side through yellow and orange on its way to red
  euc: { L: 0.56, C: 0.025, h: 95 },
  sph: { L: 0.55, C: 0.18, h: 27 },
};
export function curvatureInk(k: number, K = 1, shade = 0): THREE.Color {
  const t = Math.max(-1, Math.min(1, k / K));
  const end = t < 0 ? ANCHORS.hyp : ANCHORS.sph;
  const s = Math.sqrt(Math.abs(t));
  const lab = (x: { L: number; C: number; h: number }) => [x.L, x.C * Math.cos((x.h * Math.PI) / 180), x.C * Math.sin((x.h * Math.PI) / 180)];
  const a = lab(ANCHORS.euc), b = lab(end);
  let L = a[0] + (b[0] - a[0]) * s;
  let A = a[1] + (b[1] - a[1]) * s;
  let B = a[2] + (b[2] - a[2]) * s;
  // hue is the end's own; chroma ramps up from the near-neutral middle
  const cT = ANCHORS.euc.C + (end.C - ANCHORS.euc.C) * s;
  const h = s < 1e-6 ? ANCHORS.euc.h : end.h;
  A = cT * Math.cos((h * Math.PI) / 180); B = cT * Math.sin((h * Math.PI) / 180);
  // the surface tint: lighter, gentler, still clearly coloured
  L = L + (0.86 - L) * shade;
  A *= 1 - 0.55 * shade; B *= 1 - 0.55 * shade;
  return oklabColor(L, A, B);
}

/** The hex of a three.js colour, for CSS. */
export const cssOf = (c: THREE.Color): string => `#${c.getHexString()}`;

/** A slow camera drift that stops for good the first time the viewer grabs the scene. */
export function driftUntilGrabbed(controls: { autoRotate: boolean; autoRotateSpeed: number; addEventListener(t: 'start', f: () => void): void }, speed = 0.45): void {
  controls.autoRotate = true;
  controls.autoRotateSpeed = speed;
  controls.addEventListener('start', () => { controls.autoRotate = false; });
}
