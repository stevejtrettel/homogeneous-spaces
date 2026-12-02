// The lab control panel.
//
// `talk/` demos are films: they play. A LAB is a thing you drive, so it needs a real
// panel — labelled sliders, dropdowns, toggles, sections that appear and disappear
// with the state they belong to. lil-gui would do it, but it brings its own dark
// styling that fights the warm talk palette, and it has no notion of a control that
// is only meaningful in some states. This is ~200 lines and matches the theme.
//
// The panel owns a plain `state` object. Every widget reads and writes one key of it;
// changing any widget calls `onChange(key, state)` once. `refresh()` re-syncs every
// widget from the state and re-evaluates the `when` predicates, so a preset that
// rewrites the whole state redraws the panel correctly.
//
//   const panel = createControls({
//     title: 'Revolution',
//     state,
//     schema: [
//       { kind: 'select', key: 'surface', label: 'Surface', options: [...] },
//       { kind: 'slider', key: 'k', label: 'Curvature k', min: -2, max: 2, step: 0.01 },
//       { kind: 'slider', key: 'p1', label: 'Waist', min: 0.1, max: 1.5, step: 0.01,
//         when: (s) => s.surface === 'collar' },
//     ],
//     onChange: (key, s) => rebuild(),
//   });

const INK = '#2c2c2c';
const ACCENT = '#3d5a80';

export interface BaseControl<S> {
  /** Show this control only in states where the predicate holds. */
  when?: (s: S) => boolean;
}

export interface SectionControl<S> extends BaseControl<S> {
  kind: 'section';
  label: string;
}

export interface SelectControl<S> extends BaseControl<S> {
  kind: 'select';
  key: keyof S & string;
  label: string;
  options: Array<{ value: string; label: string }>;
}

/** A row of pills — a select for 2–3 short options, where seeing them all matters. */
export interface SegmentControl<S> extends BaseControl<S> {
  kind: 'segment';
  key: keyof S & string;
  label: string;
  options: Array<{ value: string; label: string }>;
}

export interface SliderControl<S> extends BaseControl<S> {
  kind: 'slider';
  key: keyof S & string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** Render the value readout (default: `step`-appropriate fixed decimals). */
  format?: (v: number) => string;
}

export interface ToggleControl<S> extends BaseControl<S> {
  kind: 'toggle';
  key: keyof S & string;
  label: string;
}

export interface ButtonControl<S> extends BaseControl<S> {
  kind: 'button';
  label: string;
  onClick: () => void;
}

export type Control<S> =
  | SectionControl<S>
  | SelectControl<S>
  | SegmentControl<S>
  | SliderControl<S>
  | ToggleControl<S>
  | ButtonControl<S>;

export interface ControlPanel<S> {
  el: HTMLElement;
  state: S;
  /** Set a key programmatically; re-syncs widgets and (unless `silent`) fires onChange. */
  set<K extends keyof S>(key: K, value: S[K], silent?: boolean): void;
  /** Re-sync every widget from `state` and re-evaluate `when`. */
  refresh(): void;
  /**
   * Re-point a slider at a different quantity — new label, range and step. Labs reuse a
   * generic slider for whatever the current selection's parameter happens to be, and the
   * range has to follow or the widget lies about what values are reachable.
   */
  retuneSlider(key: keyof S & string, o: { label: string; min: number; max: number; step: number }): void;
  /** A line of status text at the foot of the panel (empty string hides it). */
  setNote(text: string): void;
  /** Show or hide the whole panel (for a clean, chrome-free view). */
  setVisible(v: boolean): void;
  /** Is the panel currently collapsed to its pill? */
  isCollapsed(): boolean;
  /** Re-cap the expanded size, e.g. after the viewport changes orientation. */
  setLayout(o: { width?: string; maxHeight?: string }): void;
}

export interface ControlOptions<S> {
  title?: string;
  state: S;
  schema: Array<Control<S>>;
  onChange: (key: keyof S & string, state: S) => void;
  /** Start collapsed (default false). On a phone this should be true — see below. */
  collapsed?: boolean;
  /** Cap on the expanded panel's height. Default: the full viewport less a margin. */
  maxHeight?: string;
  /** Expanded width. Default `min(268px,86vw)`. */
  width?: string;
  /** Fired when the viewer collapses or expands the panel. */
  onToggle?: (collapsed: boolean) => void;
}

const css = (el: HTMLElement, s: string): void => { el.style.cssText = s; };

/** Default readout: as many decimals as the step needs, up to 3. */
function decimalsFor(step: number): number {
  if (step >= 1) return 0;
  if (step >= 0.1) return 1;
  if (step >= 0.01) return 2;
  return 3;
}

export function createControls<S extends Record<string, any>>(opts: ControlOptions<S>): ControlPanel<S> {
  const { state, schema, onChange } = opts;

  const EXPANDED_W_REF = { v: opts.width ?? 'min(268px,86vw)' };
  const MAX_H_REF = { v: opts.maxHeight ?? 'calc(100vh - 28px)' };

  const root = document.createElement('div');
  css(root, [
    'position:fixed', 'top:14px', 'right:14px', 'z-index:12',
    `width:${EXPANDED_W_REF.v}`, `max-height:${MAX_H_REF.v}`,
    'display:flex', 'flex-direction:column',
    'background:rgba(255,255,255,.62)', 'backdrop-filter:blur(10px)', '-webkit-backdrop-filter:blur(10px)',
    'border:1px solid rgba(44,44,44,.07)', 'border-radius:14px',
    'box-shadow:0 2px 14px rgba(44,44,44,.13)',
    `font:500 12.5px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif`, `color:${INK}`,
    'user-select:none',
  ].join(';'));

  // The panel sits over the canvas; OrbitControls listens on the canvas in the bubble
  // phase, so without this a drag on a slider also orbits the camera, and a scroll
  // over the panel zooms it.
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'contextmenu']) {
    root.addEventListener(ev, (e) => e.stopPropagation());
  }

  // --- header (title + collapse) ---------------------------------------------
  const header = document.createElement('div');
  css(header, 'display:flex;align-items:center;gap:8px;padding:11px 13px 10px;cursor:pointer;flex:0 0 auto');
  const chev = document.createElement('span');
  css(chev, `font:600 10px/1 ui-monospace,monospace;opacity:.5;transition:transform .18s;transform:rotate(90deg)`);
  chev.textContent = '▸';
  const title = document.createElement('span');
  css(title, 'font-weight:650;letter-spacing:.01em;flex:1');
  title.textContent = opts.title ?? 'Controls';
  header.append(chev, title);
  root.appendChild(header);

  const body = document.createElement('div');
  css(body, 'padding:0 13px 4px;overflow-y:auto;overscroll-behavior:contain;flex:1 1 auto');
  root.appendChild(body);

  const note = document.createElement('div');
  css(note, `padding:0 13px 11px;font:500 11.5px/1.45 ui-monospace,monospace;opacity:.62;flex:0 0 auto`);
  root.appendChild(note);

  let collapsed = opts.collapsed ?? false;
  const paintCollapse = (): void => {
    body.style.display = collapsed ? 'none' : '';
    note.style.display = collapsed || !note.textContent ? 'none' : '';
    chev.style.transform = collapsed ? 'rotate(0deg)' : 'rotate(90deg)';
    // Collapsed, the panel shrinks to a pill around its own title rather than keeping a
    // full-width empty bar — on a phone a 268px-wide header is most of the screen.
    root.style.width = collapsed ? 'auto' : EXPANDED_W_REF.v;
    root.style.maxHeight = collapsed ? 'none' : MAX_H_REF.v;
  };
  header.onclick = (): void => { collapsed = !collapsed; paintCollapse(); opts.onToggle?.(collapsed); };

  // --- rows -------------------------------------------------------------------
  const rows: Array<{ el: HTMLElement; ctl: Control<S>; sync: () => void }> = [];
  const sliders = new Map<string, { input: HTMLInputElement; label: HTMLElement; value: HTMLElement }>();

  const label = (text: string): HTMLElement => {
    const l = document.createElement('div');
    css(l, 'opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis');
    l.textContent = text;
    return l;
  };

  const fire = (key: keyof S & string): void => { refresh(); onChange(key, state); };

  for (const ctl of schema) {
    const row = document.createElement('div');
    let sync = (): void => {};

    if (ctl.kind === 'section') {
      css(row, `margin:11px 0 5px;padding-top:9px;border-top:1px solid rgba(44,44,44,.09);
        font:650 10.5px/1 ui-sans-serif,system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;opacity:.45`);
      row.textContent = ctl.label;
      // A section heading is only ink on the panel; its first row carries no top border.
      row.style.borderTop = rows.length ? row.style.borderTop : 'none';
      row.style.marginTop = rows.length ? '11px' : '2px';
    } else if (ctl.kind === 'select') {
      css(row, 'display:flex;align-items:center;gap:9px;padding:5px 0');
      const sel = document.createElement('select');
      css(sel, `flex:1 1 auto;min-width:0;font:inherit;color:${INK};padding:4px 6px;border-radius:7px;
        border:1px solid rgba(44,44,44,.14);background:rgba(255,255,255,.75);cursor:pointer`);
      for (const o of ctl.options) {
        const opt = document.createElement('option');
        opt.value = o.value; opt.textContent = o.label;
        sel.appendChild(opt);
      }
      sel.onchange = (): void => { (state as any)[ctl.key] = sel.value; fire(ctl.key); };
      row.append(label(ctl.label), sel);
      sync = (): void => { sel.value = String(state[ctl.key]); };
    } else if (ctl.kind === 'segment') {
      css(row, 'padding:5px 0');
      const l = label(ctl.label);
      l.style.marginBottom = '5px';
      const strip = document.createElement('div');
      css(strip, 'display:flex;gap:2px;padding:2px;background:rgba(44,44,44,.06);border-radius:999px');
      const btns: HTMLButtonElement[] = [];
      for (const o of ctl.options) {
        const b = document.createElement('button');
        css(b, `flex:1;border:0;cursor:pointer;padding:5px 4px;border-radius:999px;background:transparent;
          font:inherit;color:${INK};opacity:.62;transition:background .16s,opacity .16s,color .16s`);
        b.textContent = o.label;
        b.onclick = (): void => { (state as any)[ctl.key] = o.value; fire(ctl.key); };
        btns.push(b);
        strip.appendChild(b);
      }
      row.append(l, strip);
      sync = (): void => {
        ctl.options.forEach((o, i) => {
          const on = String(state[ctl.key]) === o.value;
          btns[i].style.background = on ? '#fff' : 'transparent';
          btns[i].style.opacity = on ? '1' : '.62';
          btns[i].style.color = on ? ACCENT : INK;
          btns[i].style.fontWeight = on ? '650' : '500';
        });
      };
    } else if (ctl.kind === 'slider') {
      css(row, 'padding:5px 0');
      const head = document.createElement('div');
      css(head, 'display:flex;align-items:baseline;gap:8px;margin-bottom:2px');
      const val = document.createElement('span');
      css(val, `margin-left:auto;font:600 11.5px/1 ui-monospace,monospace;color:${ACCENT}`);
      head.append(label(ctl.label), val);
      const range = document.createElement('input');
      range.type = 'range';
      range.min = String(ctl.min); range.max = String(ctl.max); range.step = String(ctl.step);
      css(range, `width:100%;accent-color:${ACCENT};cursor:pointer;margin:0`);
      const dp = decimalsFor(ctl.step);
      const fmt = ctl.format ?? ((v: number): string => v.toFixed(dp));
      range.oninput = (): void => {
        (state as any)[ctl.key] = Number(range.value);
        val.textContent = fmt(Number(range.value));
        onChange(ctl.key, state); // live: no full refresh on every drag frame
      };
      row.append(head, range);
      sliders.set(ctl.key, { input: range, label: head.firstElementChild as HTMLElement, value: val });
      sync = (): void => {
        const v = Number(state[ctl.key]);
        range.value = String(v);
        val.textContent = fmt(v);
      };
    } else if (ctl.kind === 'toggle') {
      css(row, 'display:flex;align-items:center;gap:9px;padding:5px 0;cursor:pointer');
      const sw = document.createElement('div');
      css(sw, 'width:30px;height:17px;border-radius:999px;flex:0 0 auto;transition:background .18s;position:relative');
      const knob = document.createElement('div');
      css(knob, 'position:absolute;top:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:left .18s;box-shadow:0 1px 2px rgba(0,0,0,.2)');
      sw.appendChild(knob);
      const l = label(ctl.label);
      l.style.flex = '1';
      row.append(l, sw);
      row.onclick = (): void => { (state as any)[ctl.key] = !state[ctl.key]; fire(ctl.key); };
      sync = (): void => {
        const on = Boolean(state[ctl.key]);
        sw.style.background = on ? ACCENT : 'rgba(44,44,44,.18)';
        knob.style.left = on ? '15px' : '2px';
      };
    } else {
      css(row, 'padding:6px 0');
      const b = document.createElement('button');
      css(b, `width:100%;border:1px solid rgba(44,44,44,.14);cursor:pointer;padding:6px;border-radius:8px;
        background:rgba(255,255,255,.75);font:inherit;font-weight:600;color:${INK}`);
      b.textContent = ctl.label;
      b.onclick = ctl.onClick;
      row.appendChild(b);
    }

    body.appendChild(row);
    rows.push({ el: row, ctl, sync });
  }

  function refresh(): void {
    for (const r of rows) {
      const visible = !r.ctl.when || r.ctl.when(state);
      r.el.style.display = visible ? (r.ctl.kind === 'select' || r.ctl.kind === 'toggle' ? 'flex' : '') : 'none';
      if (visible) r.sync();
    }
    paintCollapse();
  }

  refresh();
  document.body.appendChild(root);

  return {
    el: root,
    state,
    set(key, value, silent): void {
      (state as any)[key] = value;
      refresh();
      if (!silent) onChange(key as keyof S & string, state);
    },
    refresh,
    retuneSlider(key, o): void {
      const w = sliders.get(key);
      const ctl = schema.find((c) => c.kind === 'slider' && c.key === key) as SliderControl<S> | undefined;
      if (!w || !ctl) return;
      ctl.label = o.label; ctl.min = o.min; ctl.max = o.max; ctl.step = o.step;
      w.label.textContent = o.label;
      w.input.min = String(o.min); w.input.max = String(o.max); w.input.step = String(o.step);
      // Clamp: a hand-edited URL can carry a value this quantity has no meaning at.
      const v = Math.min(o.max, Math.max(o.min, Number(state[key])));
      (state as any)[key] = v;
      w.input.value = String(v);
      w.value.textContent = (ctl.format ?? ((x: number): string => x.toFixed(decimalsFor(o.step))))(v);
    },
    setNote(text: string): void {
      note.textContent = text;
      note.style.display = collapsed || !text ? 'none' : '';
    },
    setVisible(v: boolean): void { root.style.display = v ? 'flex' : 'none'; },
    isCollapsed: (): boolean => collapsed,
    setLayout(o): void {
      if (o.width !== undefined) EXPANDED_W_REF.v = o.width;
      if (o.maxHeight !== undefined) MAX_H_REF.v = o.maxHeight;
      paintCollapse();
    },
  };
}
