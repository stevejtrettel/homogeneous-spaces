// Lab state ⇄ URL hash.
//
// A lab is a thing you drive, so every configuration you reach should be a link you
// can send, bookmark, or drop in a blog post as an iframe src. This keeps the panel's
// plain state object in the location hash — only the keys that differ from the
// defaults, so a fresh lab has a clean URL and a shared one is short and readable:
//
//   #surface=collar&family=product&k=0.62
//
// Types come from the DEFAULTS object: a key whose default is a number is parsed as a
// number, a boolean as `1`/`0`, everything else as a string. An unknown key or an
// unparseable value is ignored rather than throwing — a hand-edited or stale URL
// should degrade to the default, never break the page.

export type HashState = Record<string, string | number | boolean>;

/**
 * Which keys the current hash actually names. A lab's per-surface knobs are meaningless
 * across surfaces, so a link that names a surface but no knobs must fall back to THAT
 * surface's own defaults rather than inheriting the previous one's — and the only way to
 * tell "absent" from "equal to the default" is to look at the hash itself.
 */
export function hashKeys(): Set<string> {
  const out = new Set<string>();
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return out;
  for (const pair of raw.split('&')) {
    const eq = pair.indexOf('=');
    if (eq > 0) out.add(decodeURIComponent(pair.slice(0, eq)));
  }
  return out;
}

/** Parse `location.hash` over `defaults`, returning a fresh state object. */
export function readHash<S extends HashState>(defaults: S): S {
  const out = { ...defaults };
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return out;
  for (const pair of raw.split('&')) {
    const eq = pair.indexOf('=');
    if (eq < 0) continue;
    const key = decodeURIComponent(pair.slice(0, eq));
    const val = decodeURIComponent(pair.slice(eq + 1));
    if (!(key in defaults)) continue;
    const def = defaults[key];
    if (typeof def === 'number') {
      const n = Number(val);
      if (Number.isFinite(n)) (out as any)[key] = n;
    } else if (typeof def === 'boolean') {
      (out as any)[key] = val === '1' || val === 'true';
    } else {
      (out as any)[key] = val;
    }
  }
  return out;
}

/**
 * Write the non-default keys of `state` to the hash, with `replaceState` so driving a
 * slider does not stuff the browser's back button with hundreds of entries.
 */
export function writeHash<S extends HashState>(state: S, defaults: S): void {
  const parts: string[] = [];
  for (const key of Object.keys(defaults)) {
    const v = state[key];
    const d = defaults[key];
    if (v === d) continue;
    const s = typeof v === 'boolean' ? (v ? '1' : '0')
      : typeof v === 'number' ? String(Math.round(v * 1e4) / 1e4)
        : String(v);
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(s)}`);
  }
  const hash = parts.length ? `#${parts.join('&')}` : '';
  const url = window.location.pathname + window.location.search + hash;
  window.history.replaceState(null, '', url);
}

/**
 * Debounce `writeHash` to one call per animation frame. Slider drags fire `input` far
 * faster than the URL needs to change, and `replaceState` is not free.
 */
export function hashWriter<S extends HashState>(defaults: S): (state: S) => void {
  let pending = false;
  return (state: S): void => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; writeHash(state, defaults); });
  };
}
