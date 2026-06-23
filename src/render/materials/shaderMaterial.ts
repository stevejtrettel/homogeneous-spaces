// The one place that knows about three-custom-shader-material. A factory for
// surface shader materials: it extends MeshPhysicalMaterial (so the env-map PBR
// lighting is kept) and wires up the standard plumbing, so a NEW shader is just
// a fragment string (+ optional uniforms).
//
// In your fragment you get these varyings for free (don't redeclare them):
//   varying vec2  vParam;     // intrinsic surface coords (u, v) — from SurfaceMesh
//   varying vec3  vWorldPos;  // world-space position
// and you write the lit colour by modifying `csm_DiffuseColor` (CSM seeds it from
// the material's diffuse/opacity, so base colour + opacity still flow through).

import { Color, DoubleSide, MeshPhysicalMaterial } from 'three';
import type { IUniform, Side } from 'three';
import CustomShaderMaterial from 'three-custom-shader-material/vanilla';

export interface SurfaceShaderOptions {
  /** GLSL `void main(){ … }` that writes `csm_DiffuseColor`. */
  fragment: string;
  uniforms?: Record<string, IUniform>;
  base?: number;
  opacity?: number;
  roughness?: number;
  metalness?: number;
  side?: Side;
  /** Discard fragments whose csm_DiffuseColor.a is below this — for crisp opaque
   * lines on an otherwise see-through surface (smoothed by MSAA via alphaToCoverage). */
  alphaTest?: number;
  alphaToCoverage?: boolean;
}

const VERTEX = /* glsl */ `
  attribute vec2 param;
  varying vec2 vParam;
  varying vec3 vWorldPos;
  void main() {
    vParam = param;
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    csm_Position = position;
    csm_Normal = normal;
  }
`;

const FRAG_VARYINGS = /* glsl */ `
  varying vec2 vParam;
  varying vec3 vWorldPos;
`;

export function surfaceShader(opts: SurfaceShaderOptions): MeshPhysicalMaterial {
  const opacity = opts.opacity ?? 1;
  const alphaTest = opts.alphaTest ?? 0;
  const material = new CustomShaderMaterial({
    baseMaterial: MeshPhysicalMaterial,
    vertexShader: VERTEX,
    fragmentShader: FRAG_VARYINGS + opts.fragment,
    uniforms: opts.uniforms ?? {},
    color: new Color(opts.base ?? 0xffffff),
    roughness: opts.roughness ?? 0.45,
    metalness: opts.metalness ?? 0,
    side: opts.side ?? DoubleSide,
    transparent: alphaTest === 0 && opacity < 1, // alpha-tested → opaque pass, depth-writing
    opacity,
    alphaTest,
    alphaToCoverage: opts.alphaToCoverage ?? false,
  });
  // CSM(MeshPhysicalMaterial) is a MeshPhysicalMaterial at runtime.
  return material as unknown as MeshPhysicalMaterial;
}
