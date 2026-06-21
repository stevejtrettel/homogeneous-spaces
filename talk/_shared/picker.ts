// A small, unobtrusive segmented control for talk demos: a row of pills, one
// active at a time, themed for the cream background. The active pill takes an
// accent colour (e.g. the geometry's family hue). Self-contained DOM — the caller
// appends `picker.el` and reacts in `onChange`.
//
//   const picker = createPicker(
//     [{ id: 'h', label: 'Hyperbolic', color: 0x4c72b0 }, …],
//     (id) => rebuild(id),
//     'h',
//   );
//   document.body.appendChild(picker.el);

export interface PickerItem {
  id: string;
  label: string;
  color: number;
}

export interface Picker {
  el: HTMLElement;
  /** Set the active item without firing onChange. */
  select(id: string): void;
}

const hex = (c: number): string => '#' + (c & 0xffffff).toString(16).padStart(6, '0');

export function createPicker(items: PickerItem[], onChange: (id: string) => void, initial?: string): Picker {
  const el = document.createElement('div');
  el.style.cssText = [
    'position:fixed', 'top:18px', 'left:50%', 'transform:translateX(-50%)',
    'display:flex', 'gap:2px', 'padding:4px', 'z-index:10',
    'background:rgba(255,255,255,.55)', 'backdrop-filter:blur(8px)', '-webkit-backdrop-filter:blur(8px)',
    'border-radius:999px', 'box-shadow:0 1px 7px rgba(44,44,44,.12)', 'border:1px solid rgba(44,44,44,.06)',
    'font:500 13px/1 ui-sans-serif,system-ui,-apple-system,sans-serif', 'user-select:none',
  ].join(';');

  const buttons = new Map<string, HTMLButtonElement>();
  let active = initial ?? items[0].id;

  const paint = (): void => {
    for (const it of items) {
      const b = buttons.get(it.id)!;
      const on = it.id === active;
      b.style.background = on ? hex(it.color) : 'transparent';
      b.style.color = on ? '#fff' : '#2c2c2c';
      b.style.opacity = on ? '1' : '0.7';
    }
  };

  for (const it of items) {
    const b = document.createElement('button');
    b.textContent = it.label;
    b.style.cssText = [
      'border:0', 'cursor:pointer', 'padding:7px 17px', 'border-radius:999px', 'background:transparent',
      'font:inherit', 'transition:background .18s,color .18s,opacity .18s',
    ].join(';');
    b.onmouseenter = (): void => { if (it.id !== active) b.style.opacity = '0.95'; };
    b.onmouseleave = (): void => { if (it.id !== active) b.style.opacity = '0.7'; };
    b.onclick = (): void => { if (it.id === active) return; active = it.id; paint(); onChange(it.id); };
    buttons.set(it.id, b);
    el.appendChild(b);
  }
  paint();

  return { el, select(id: string): void { active = id; paint(); } };
}
