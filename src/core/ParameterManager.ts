import GUI from 'lil-gui';
import type { Params } from './Params';
import type { ParamOptions } from './types';

/**
 * ParameterManager — binds reactive parameters to a lil-gui panel.
 *
 * Because the exposed properties are reactive (defined via Params.define),
 * changing a control sets the owner property, which fires the rebuild/update
 * cascade automatically. The manager only has to wire the control.
 */
export class ParameterManager {
  readonly gui: GUI;
  private folders = new Map<string, GUI>();

  constructor() {
    this.gui = new GUI({ title: 'Parameters' });
  }

  private target(folder?: string): GUI {
    if (!folder) return this.gui;
    let f = this.folders.get(folder);
    if (!f) {
      f = this.gui.addFolder(folder);
      this.folders.set(folder, f);
    }
    return f;
  }

  /** Register a single property on any object for UI exposure. */
  add(object: any, property: string, options: ParamOptions = {}): void {
    const g = this.target(options.folder);
    const label = options.label ?? property;

    if (options.type === 'color') {
      g.addColor(object, property).name(label);
    } else {
      const c = g.add(object, property, options.min, options.max, options.step);
      c.name(label);
      if (options.onChange) c.onChange(options.onChange);
    }
  }

  /** Expose one parameter from a component's Params. */
  expose(params: Params, name: string, override: Partial<ParamOptions> = {}): void {
    const def = params.getDefinition(name);
    if (!def) {
      throw new Error(
        `Parameter '${name}' not found. Available: ` +
        `${Array.from(params.getAllDefinitions().keys()).join(', ')}`,
      );
    }
    const owner = (params as any).owner;
    this.add(owner, name, { ...def.options, ...override });
  }

  /** Expose every parameter from a component's Params. */
  exposeAll(params: Params): void {
    for (const name of params.getAllDefinitions().keys()) {
      this.expose(params, name);
    }
  }

  clear(): void {
    this.gui.destroy();
  }
}
