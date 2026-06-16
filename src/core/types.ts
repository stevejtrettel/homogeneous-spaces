// ============================================================================
// LIFECYCLE INTERFACES
// ============================================================================

export interface Animatable {
  animate(time: number, delta: number): void;
}

export interface Disposable {
  dispose(): void;
}

/**
 * Objects that rebuild their geometry when structural parameters change
 * (segment counts, intrinsic radius/width, topology). EXPENSIVE.
 */
export interface Rebuildable {
  rebuild(): void;
}

/**
 * Objects that update their appearance when visual parameters change
 * (colors, materials, visibility). CHEAP.
 */
export interface Updatable {
  update(): void;
}

/** Objects with reactive parameters. */
export interface Parametric {
  readonly params: import('./Params').Params;
}

// ============================================================================
// PARAMS SYSTEM TYPES
// ============================================================================

export type ParamTrigger = 'rebuild' | 'update' | 'none';

export interface DefineOptions {
  /**
   * Which lifecycle method to cascade when this parameter changes.
   * - 'rebuild': calls rebuild() on the owner and every transitive dependent.
   * - 'update':  calls update()  on the owner and every transitive dependent.
   * - 'none':    no automatic action (use onChange for custom behaviour).
   */
  triggers?: ParamTrigger;
  /** Custom callback fired before lifecycle hooks. */
  onChange?: (value: any) => void;
}

export interface UIOptions {
  min?: number;
  max?: number;
  step?: number;
  type?: 'number' | 'boolean' | 'color' | 'string';
  label?: string;
  folder?: string;
}

export interface ParamOptions extends DefineOptions, UIOptions {}

export interface ParamDefinition {
  name: string;
  defaultValue: any;
  options: ParamOptions;
}

// ============================================================================
// APP TYPES
// ============================================================================

export type AnimateCallback = (time: number, delta: number) => void;

export interface AppOptions {
  fov?: number;
  near?: number;
  far?: number;
  antialias?: boolean;
  /** Clear color of the renderer. */
  background?: number;
  /** Initial camera distance along +z. */
  cameraDistance?: number;
  /** Add a default 3-light rig. Default: true. */
  lights?: boolean;
}

export interface AddOptions {
  params?: boolean | string[] | Record<string, boolean | ParamOptions>;
  set?: Record<string, any>;
  /** A per-frame callback (time, delta) → void. */
  animate?: AnimateCallback;
  /**
   * Move the object by an isometry, via setPose(). Pass:
   *  - a STATIC isometry to place a fixed copy — e.g. one renderable per isometry
   *    in a list: `for (const g of isos) app.add(mesh.geodesic(ray, model), { pose: g })`;
   *  - or a TIME FUNCTION (time, delta) → isometry for animation (see `anim/`).
   */
  pose?: object | ((time: number, delta: number) => any);
}
