import type { ParamOptions, ParamDefinition } from './types';

/**
 * Walk the dependent DAG rooted at `node` in topological order (sources before
 * dependents) and call `method` on each reachable node at most once.
 *
 * Topological (Kahn's algorithm) so that a node with multiple sources is only
 * rebuilt after all of its sources have been rebuilt — diamonds resolve
 * correctly. Nodes reached through a non-Parametric intermediate still get
 * their method called but appear as leaves (they own no params graph).
 */
function cascade(root: any, method: 'rebuild' | 'update'): void {
  // 1. Discover reachable nodes (BFS) and record parametric edges.
  const reachable = new Set<any>();
  const dependentsOf = new Map<any, any[]>();

  const stack: any[] = [root];
  while (stack.length > 0) {
    const n = stack.pop();
    if (reachable.has(n)) continue;
    reachable.add(n);

    const p = n?.params;
    if (p && typeof p.getDependents === 'function') {
      const deps = Array.from(p.getDependents()) as any[];
      dependentsOf.set(n, deps);
      for (const d of deps) {
        if (!reachable.has(d)) stack.push(d);
      }
    }
  }

  // 2. Compute in-degree within the reachable sub-DAG.
  const indeg = new Map<any, number>();
  for (const n of reachable) indeg.set(n, 0);
  for (const [, deps] of dependentsOf) {
    for (const d of deps) {
      indeg.set(d, (indeg.get(d) ?? 0) + 1);
    }
  }

  // 3. Kahn: emit zero-in-degree nodes, decrement dependents' in-degree.
  const queue: any[] = [];
  for (const [n, d] of indeg) {
    if (d === 0) queue.push(n);
  }

  let emitted = 0;
  while (queue.length > 0) {
    const n = queue.shift();
    emitted++;

    if (typeof n?.[method] === 'function') {
      n[method]();
    }

    const deps = dependentsOf.get(n);
    if (deps) {
      for (const d of deps) {
        const nd = (indeg.get(d) ?? 1) - 1;
        indeg.set(d, nd);
        if (nd === 0) queue.push(d);
      }
    }
  }

  // 4. Cycle guard: anything stranded gets called in arbitrary order.
  if (emitted < reachable.size) {
    const stranded: any[] = [];
    for (const n of reachable) {
      if ((indeg.get(n) ?? 0) > 0) stranded.push(n);
    }
    console.warn(
      `Params cascade: cycle detected in dependency graph. ` +
      `${stranded.length} node(s) reached in fallback order.`,
    );
    for (const n of stranded) {
      if (typeof n?.[method] === 'function') n[method]();
    }
  }
}

/**
 * Reactive parameter system.
 *
 * Creates reactive properties on an owner object with automatic lifecycle
 * hooks. When a parameter changes it can trigger rebuild()/update() and
 * cascade that call transitively through the dependent DAG.
 *
 * @example
 *   class GeodesicTube {
 *     readonly params = new Params(this);
 *     constructor(geodesic) {
 *       this.params
 *         .define('width', 0.04, { triggers: 'rebuild' })
 *         .define('color', 0x4488ff, { triggers: 'update' })
 *         .dependOn(geodesic);
 *     }
 *   }
 */
export class Params {
  private owner: any;
  private definitions = new Map<string, ParamDefinition>();
  private dependents = new Set<any>();   // objects that depend on US
  private sources = new Set<Params>();   // params we depend ON (for cleanup)

  constructor(owner: any) {
    this.owner = owner;
  }

  /** Define a reactive parameter on the owner object. */
  define(name: string, defaultValue: any, options: ParamOptions = {}): this {
    let currentValue = defaultValue;
    const owner = this.owner;

    Object.defineProperty(this.owner, name, {
      get() {
        return currentValue;
      },
      set(value) {
        const oldValue = currentValue;
        currentValue = value;
        if (oldValue === value) return;

        if (options.onChange) options.onChange(value);

        // Cascade walks the full dependent DAG in topological order.
        if (options.triggers === 'rebuild' || options.triggers === 'update') {
          cascade(owner, options.triggers);
        }
      },
      enumerable: true,
      configurable: true,
    });

    this.definitions.set(name, { name, defaultValue, options });
    return this;
  }

  /**
   * Declare dependency on one or more source objects. When any source's
   * parameters change, this owner's rebuild()/update() runs automatically.
   * Non-Parametric sources are silently ignored.
   */
  dependOn(...sources: unknown[]): this {
    for (const source of sources) {
      if (isParametric(source)) {
        source.params.addDependent(this.owner);
        this.sources.add(source.params);
      }
    }
    return this;
  }

  /** Unsubscribe from all sources. Call from the owner's dispose(). */
  dispose(): void {
    for (const sourceParams of this.sources) {
      sourceParams.removeDependent(this.owner);
    }
    this.sources.clear();
  }

  addDependent(dependent: any): void {
    this.dependents.add(dependent);
  }

  removeDependent(dependent: any): void {
    this.dependents.delete(dependent);
  }

  getDependents(): Set<any> {
    return new Set(this.dependents);
  }

  get(name: string): any {
    return this.owner[name];
  }

  set(name: string, value: any): void {
    this.owner[name] = value;
  }

  has(name: string): boolean {
    return this.definitions.has(name);
  }

  getDefinition(name: string): ParamDefinition | undefined {
    return this.definitions.get(name);
  }

  getAllDefinitions(): Map<string, ParamDefinition> {
    return this.definitions;
  }
}

/** True if `obj` carries a Params instance. */
export function isParametric(obj: unknown): obj is { params: Params } {
  return obj !== null &&
    typeof obj === 'object' &&
    'params' in obj &&
    (obj as any).params instanceof Params;
}
