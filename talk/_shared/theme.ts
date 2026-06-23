// Shared visual identity for talk demos.
//
// One light, warm-neutral background and a curated set of medium-saturation
// hues that read cleanly on it — for surfaces (translucent, lit), tubes
// (curves/geodesics), and points. Tuned to the palette of stevejtrettel.com
// (`--bg: #F7F5F0`, accent slate blue `#3D5A80`).
//
// Import from a talk demo as:
//   import { createTalkApp, PALETTE } from '../_shared/theme';

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { App } from '../../src/core/App';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import type { AppOptions } from '../../src/core/types';

/** Warm off-white page/scene background (sjtSite `--bg`). */
export const BACKGROUND = 0xf7f5f0;

/**
 * The talk palette. Medium-saturation, professional, harmonious on the warm
 * cream background. Base colours are chosen a touch deep because the lit
 * `MeshPhysicalMaterial` brightens them. Tweak freely — every demo reads its
 * colours from here, so a change here restyles the whole talk.
 */
export const PALETTE = {
  red: 0xcb4f4a,
  orange: 0xe08a4b,
  yellow: 0xd9a93e,
  green: 0x5aa469,
  teal: 0x3e938f,
  blue: 0x4c72b0,
  purple: 0x8166ae,
  // Neutrals for scaffolding (axes, grids), surfaces, and emphasis lines.
  surface: 0xb3aa99, // neutral warm grey — the default colour for "stage" surfaces
  ink: 0x2c2c2c, // near-black, for primary lines / text-weight strokes
  slate: 0x9a9894, // muted grey, for axes and secondary scaffolding
  slateDark: 0x37474f, // dark slate grey, for the coordinate crosshair
  accent: 0x3d5a80, // sjtSite link blue, for the one line you want to stand out
} as const;

export type PaletteColor = keyof typeof PALETTE;

/** Ordered hue ring (no neutrals) — handy for cycling through colours. */
export const HUES: PaletteColor[] = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple'];

// --- shared scalar constants (re-declared ad hoc across many demos) -----------
/** The bright "hard rim / cutoff" red used for embedding edges (distinct from PALETTE.red). */
export const RIM_RED = 0xd83b30;
/** Pure white, as a reusable THREE.Color for lightening surface tints. */
export const WHITE = new THREE.Color(0xffffff);
export const TWO_PI = 2 * Math.PI;

/**
 * The colour roles for a revolution demo (axis + rotating plane + profile curve
 * + swept surface), as one per-geometry "family": the axis carries the
 * geometry's colour, the plane stays neutral, the profile curve is a darker
 * shade, and the swept surface a light, washed-out tint.
 */
export interface RevolutionColors {
  axis: number;
  plane: number;
  curve: number;
  surface: number;
}

/** Blend two hex colours (t = 0 → a, t = 1 → b), e.g. for a faint grid line. */
export function mixHex(a: number, b: number, t: number): number {
  return new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
}

/**
 * The rotating slice plane. A *light* plane is invisible on a projector — but a
 * dark neutral is drab. So the plane is a VIVID, medium-value tint of the family
 * colour (a sheet of coloured glass): clearly visible on the cream page, distinct
 * in value from the light swept surface, and a strong ground for crisp dark
 * (ink) coordinate lines. Defined per family as the axis hue lightened toward white.
 */
export const planeTint = (axis: number): number => mixHex(axis, 0xffffff, 0.16);

export const FAMILIES: Record<'euclidean' | 'hyperbolic' | 'spherical', RevolutionColors> = {
  euclidean: { axis: 0x4e9e5c, plane: planeTint(0x4e9e5c), curve: 0x2d6b41, surface: 0xd0e7cf }, // green
  hyperbolic: { axis: 0x4c72b0, plane: planeTint(0x4c72b0), curve: 0x2c4c80, surface: 0xd2ddf0 }, // blue
  spherical: { axis: 0xcb4f4a, plane: planeTint(0xcb4f4a), curve: 0x8c3430, surface: 0xf1d9d6 }, // red
};

// Curvature-family colours as THREE.Color, for the k-morph blend.
const C_HYP = new THREE.Color(FAMILIES.hyperbolic.axis);
const C_EUC = new THREE.Color(FAMILIES.euclidean.axis);
const C_SPH = new THREE.Color(FAMILIES.spherical.axis);

/**
 * The standard curvature→colour blend shared by the flow demos: Euclidean/Minkowski hue
 * at k=0, lerping toward hyperbolic/AdS as k<0 and spherical/dS as k>0. `kNeg`/`kPos` are
 * the |k| at which the endpoint hue is reached (usually the demo's sweep amplitude K0).
 */
export function morphColor(k: number, kNeg = 1, kPos = kNeg): THREE.Color {
  const c = C_EUC.clone();
  return k < 0 ? c.lerp(C_HYP, Math.min(1, -k / kNeg)) : c.lerp(C_SPH, Math.min(1, k / kPos));
}

/** Default render styles, so curves/surfaces look consistent across demos. */
export const STYLE = {
  surface: { opacity: 0.85, uSegments: 64, vSegments: 64 },
  curve: { width: 0.025 },
  geodesic: { width: 0.02 },
  axis: { width: 0.012, color: PALETTE.slate },
  point: { radius: 0.06 },
} as const;

/**
 * Build an `App` themed for the talk: warm background + a light rig tuned for a
 * bright scene (neutral, soft, no blue fill), and a `MeshBackend`. Returns the
 * pieces a demo needs plus the palette, so a demo opens with one call:
 *
 *   const { app, mesh } = createTalkApp({ cameraDistance: 3 });
 */
export function createTalkApp(options: AppOptions = {}): { app: App; mesh: MeshBackend } {
  const app = new App({
    background: BACKGROUND,
    lights: false, // the default rig is tuned for a dark background; use ours
    cameraDistance: 3.2,
    ...options,
  });
  app.renderer.toneMappingExposure = 1.1;
  applyEnvironment(app);
  addLightRig(app.scene);
  app.params.gui.hide(); // no default lil-gui panel; talk demos bring their own menu if needed
  return { app, mesh: new MeshBackend() };
}

/**
 * Image-based lighting: a procedural neutral studio environment (three's
 * RoomEnvironment, baked to a PMREM) drives the PBR/clearcoat materials with
 * soft reflections — the single biggest quality lever, and it needs no asset.
 * The scene *background* stays the flat cream; only `scene.environment` (the
 * reflection/diffuse-IBL source) is set. `intensity` keeps it subtle.
 */
export function applyEnvironment(app: App, intensity = 0.5): void {
  const pmrem = new THREE.PMREMGenerator(app.renderer);
  app.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  app.scene.environmentIntensity = intensity;
  pmrem.dispose();
}

/**
 * A soft directional rig layered on top of the IBL: a strong key for clearcoat
 * highlights and form, plus a gentle fill. The environment supplies the ambient
 * wrap, so these stay moderate and the ACES tonemapper keeps highlights in check.
 */
export function addLightRig(scene: THREE.Scene): void {
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(2.5, 4, 3);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xffffff, 0.25);
  fill.position.set(-3, -1, -2);
  scene.add(fill);
}
