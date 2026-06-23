// A configurable metric-grid material, built on the shader factory. Lines are
// drawn where a surface coordinate hits a multiple of `spacing` — analytic and
// anti-aliased (fwidth), mixed into csm_DiffuseColor so they shade with the
// surface. One axis ⇒ a single family of lines; two ⇒ a coordinate net. The
// coordinate is the SurfaceMesh `param`: u = vParam.x, v = vParam.y.
//
//   circles demo:     u = r (parallels/circles),  v = θ (radial spokes)
//   equidistant demo: u = s (orthogonal geodesics), v = d (equidistant curves)
//   revolution sweep: u = profile s (parallels),  v = θ (meridians)

import { Color, type MeshPhysicalMaterial } from 'three';
import { surfaceShader } from './shaderMaterial';

export interface GridAxis {
  /** Which surface coordinate the lines are constant in: 'u' = vParam.x, 'v' = vParam.y. */
  along: 'u' | 'v';
  /** Distance between lines, in that coordinate's own units. */
  spacing: number;
  color: number;
  /** Line half-width in fwidth (≈ pixel) units. Default 1.5. Constant on SCREEN —
   * so the line looks thinner/thicker relative to the surface as you zoom. */
  width?: number;
  /** Line half-width in the COORDINATE's own units. If set, it overrides `width`:
   * the line is a fixed width ON THE SURFACE (scales with zoom, like the tubes),
   * anti-aliased by a ~1px band. Use this when zoom-stable lines matter. */
  worldWidth?: number;
  /** Phase shift of the lines, in coordinate units. */
  offset?: number;
}

export interface GridOptions {
  base: number;
  opacity?: number;
  axes: GridAxis[];
}

const f = (n: number): string => n.toFixed(6);
const v3 = (hex: number): string => {
  const c = new Color(hex);
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
};

export function makeGridMaterial(o: GridOptions): MeshPhysicalMaterial {
  const lines = o.axes.map((ax) => {
    const coord = ax.along === 'u' ? 'vParam.x' : 'vParam.y';
    if (ax.worldWidth !== undefined) {
      // Fixed width in coordinate units: the half-width hw is constant in cell
      // units, so the line keeps a constant size ON THE SURFACE; fwidth supplies
      // only a ~1px anti-alias band at the edge.
      return `
    {
      float c = (${coord} - ${f(ax.offset ?? 0)}) / ${f(ax.spacing)};
      float d = abs(fract(c - 0.5) - 0.5);
      float hw = ${f(ax.worldWidth)} / ${f(ax.spacing)};
      float aa = fwidth(c);
      float line = 1.0 - smoothstep(hw, hw + aa, d);
      col = mix(col, ${v3(ax.color)}, line);
    }`;
    }
    return `
    {
      float c = (${coord} - ${f(ax.offset ?? 0)}) / ${f(ax.spacing)};
      float d = abs(fract(c - 0.5) - 0.5);
      float aa = fwidth(c) * ${f(ax.width ?? 1.5)};
      float line = 1.0 - smoothstep(0.0, aa, d);
      col = mix(col, ${v3(ax.color)}, line);
    }`;
  }).join('\n');

  const fragment = /* glsl */ `
    void main() {
      vec3 col = csm_DiffuseColor.rgb;
      ${lines}
      csm_DiffuseColor.rgb = col;
    }
  `;

  return surfaceShader({ fragment, base: o.base, opacity: o.opacity });
}

export interface PolarGridOptions {
  base: number;
  opacity?: number;
  /** Concentric circles at r = k·spacing, where r = |param|. */
  rings: { spacing: number; color: number; width?: number };
  /** `count` radial spokes (faded near the centre, where they bunch). */
  spokes: { count: number; color: number; width?: number };
}

/**
 * A polar grid computed in the shader from a CARTESIAN param (e.g. a square
 * surface): circles at constant r = |param|, spokes at constant angle. For
 * rendering the Euclidean plane as a square while keeping the circles/spokes net.
 */
export function makePolarGridMaterial(o: PolarGridOptions): MeshPhysicalMaterial {
  const dth = (2 * Math.PI) / o.spokes.count;
  const fragment = /* glsl */ `
    void main() {
      vec3 col = csm_DiffuseColor.rgb;
      float r = length(vParam);
      {
        float c = r / ${f(o.rings.spacing)};
        float d = abs(fract(c - 0.5) - 0.5);
        float aa = fwidth(c) * ${f(o.rings.width ?? 1.5)};
        col = mix(col, ${v3(o.rings.color)}, 1.0 - smoothstep(0.0, aa, d));
      }
      {
        float c = atan(vParam.y, vParam.x) / ${f(dth)};
        float w = min(fwidth(c), 0.5); // tame the atan seam (a spoke sits on it)
        float d = abs(fract(c - 0.5) - 0.5);
        float line = (1.0 - smoothstep(0.0, w * ${f(o.spokes.width ?? 1.0)}, d))
          * smoothstep(0.0, ${f(o.rings.spacing * 0.6)}, r); // fade near the centre
        col = mix(col, ${v3(o.spokes.color)}, line);
      }
      csm_DiffuseColor.rgb = col;
    }
  `;
  return surfaceShader({ fragment, base: o.base, opacity: o.opacity });
}
