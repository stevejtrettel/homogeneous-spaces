// Public API barrel.

// Core harness
export { App } from './core/App';
export { Params, isParametric } from './core/Params';
export { TimelineManager } from './core/TimelineManager';
export { ParameterManager } from './core/ParameterManager';
export type * from './core/types';

// Geometry — 2D
export type { Geometry, Point, Tangent, Isometry } from './geometry/types';
export { Hyperbolic2 } from './geometry/Hyperbolic2';
export { Spherical2 } from './geometry/Spherical2';
export { Euclidean2 } from './geometry/Euclidean2';
export { SpaceForm2 } from './geometry/SpaceForm2'; // constant curvature k, continuous in k
export { LorentzSpaceForm2 } from './geometry/LorentzSpaceForm2'; // Lorentzian: dS₂ ↔ Mink ↔ AdS₂, continuous in k
export * as curvatureTrig from './math/curvatureTrig';
// Geometry — 3D
export { Hyperbolic3 } from './geometry/Hyperbolic3';
export { Spherical3 } from './geometry/Spherical3';
export { Euclidean3 } from './geometry/Euclidean3';
export { SpaceForm3 } from './geometry/SpaceForm3'; // constant curvature k, continuous in k
export { LorentzSpaceForm3 } from './geometry/LorentzSpaceForm3'; // Lorentzian: dS₃ ↔ Mink³ ↔ AdS₃, continuous in k
// Geometry — products M × R
export { ProductR, H2xR, S2xR, E2xR, SpaceForm2xR } from './geometry/ProductR';
export { LorentzProductR, H2xTime, S2xTime, E2xTime, SpaceForm2xTime } from './geometry/ProductR';
export { LorentzBaseProductR, M2xR, dS2xR, AdS2xR } from './geometry/ProductR';
export type { ProductPoint, ProductIsometry } from './geometry/ProductR';
// Geometry — Lorentzian (2D)
export { Minkowski2 } from './geometry/Minkowski2';
export { DeSitter2 } from './geometry/DeSitter2';
export { AntiDeSitter2 } from './geometry/AntiDeSitter2';
// Geometry — Lorentzian (3D)
export { Minkowski3 } from './geometry/Minkowski3';
export { DeSitter3 } from './geometry/DeSitter3';
export { AntiDeSitter3 } from './geometry/AntiDeSitter3';
export { isLorentzian } from './geometry/lorentzian';
export type { Lorentzian, LorentzFrame } from './geometry/lorentzian';
// Geometry capabilities (duck-typed, queried with the guards)
export { isSymmetric, isRevolvable, isPolarBase, isRevolutionMetric, cylindrical, axisRotation } from './geometry/capabilities';
export type { Symmetric, Revolvable, RevolutionMetric, PolarBase, Cylindrical } from './geometry/capabilities';
// Surfaces of revolution: intrinsic surfaces + embeddability + catalog (the embedder
// `embedRotational` and `surfaceOfRevolution` are drawables — see Constructions below)
export { arclengthSurface, rotationalProfile, embeddableDomain, embedsAt, dsMeridian } from './geometry/revolution';
export type { RotationalSurface, RevolutionProfile, EmbedOptions } from './geometry/revolution';
export { roundSphere, flatCylinder, cone, pseudosphere, collar, catenoid } from './geometry/revolutionSurfaces';
// Numerical geodesic engine (for geometries with no closed-form exp/log, e.g. BCV)
export { NumericGeometry } from './geometry/NumericGeometry';
export { expNumeric, logNumeric, distanceNumeric, christoffel, quadForm } from './math/numeric/geodesic';
export type { MetricFn } from './math/numeric/geodesic';

// Models — 2D
export type { Model, Domain } from './models/types';
export { PoincareDisk } from './models/hyperbolic/PoincareDisk';
export { SpaceFormDisk } from './models/SpaceFormDisk'; // unified conformal disk, any k
export { LorentzSpaceFormDisk } from './models/LorentzSpaceFormDisk'; // Lorentzian conformal disk (Penrose-style), any k
export { KleinDisk } from './models/hyperbolic/KleinDisk';
export { UpperHalfPlane } from './models/hyperbolic/UpperHalfPlane';
export { SphereModel } from './models/spherical/SphereModel';
export { Stereographic } from './models/spherical/Stereographic';
export { Mercator } from './models/spherical/Mercator';
export { EuclideanPlane } from './models/euclidean/EuclideanPlane';
// Models — 3D
export { PoincareBall } from './models/hyperbolic/PoincareBall';
export { KleinBall } from './models/hyperbolic/KleinBall';
export { UpperHalfSpace } from './models/hyperbolic/UpperHalfSpace';
export { Stereographic3 } from './models/spherical/Stereographic3';
export { SpaceFormBall3 } from './models/SpaceFormBall3'; // unified conformal ball, any k
export { EuclideanSpace } from './models/euclidean/EuclideanSpace';
// Models — products M × R
export { StackedModel } from './models/product/StackedModel';
// Models — geodesic-cylindrical display chart (revolutions about a vertical axis)
export { CylinderModel } from './models/CylinderModel';
// Models — embedding (quadric-in-R³) view of the 2D geometries (sphere / hyperboloids)
export { HyperboloidModel } from './models/HyperboloidModel';
// Models — revolution-adapted ball chart for surfaces of revolution in SpaceForm3
export { RevolutionBall3, revolutionBallFrameScale } from './models/RevolutionBall3';
// Models — Lorentzian
export { MinkowskiPlane } from './models/lorentzian/MinkowskiPlane';
export { MinkowskiRindler } from './models/lorentzian/MinkowskiRindler';
export { DeSitterConformal } from './models/lorentzian/DeSitterConformal';
export { DeSitterStatic } from './models/lorentzian/DeSitterStatic';
export { DeSitterFlat } from './models/lorentzian/DeSitterFlat';
export { DeSitterClosed } from './models/lorentzian/DeSitterClosed';
export { DeSitterPainleve } from './models/lorentzian/DeSitterPainleve';
export { AntiDeSitterConformal } from './models/lorentzian/AntiDeSitterConformal';
export { AntiDeSitterPoincare } from './models/lorentzian/AntiDeSitterPoincare';
// Models — Lorentzian (3D, renderDim 3)
export { MinkowskiInertial3 } from './models/lorentzian/MinkowskiInertial3';
export { DeSitterFlat3 } from './models/lorentzian/DeSitterFlat3';
export { AntiDeSitterPoincare3 } from './models/lorentzian/AntiDeSitterPoincare3';

// Primitives
export type { Drawable } from './primitives/types';
export { GeoPoint } from './primitives/GeoPoint';
export { Geodesic } from './primitives/Geodesic';
export { GeoCurve } from './primitives/GeoCurve';
export { GeoSurface } from './primitives/GeoSurface';

// Constructions — recipes that build model-agnostic drawables from a Geometry
export {
  unitTangent, unitNormal, polarPoint,
  geodesicSegment, geodesicCircle, geodesicCircles, evenRadii, GeodesicRay, geodesicSpray,
  fermiSetup, fermiPoint, fermiCoordFn, equidistantCurve, equidistantFamily, signedLevels,
  polarSurface, fermiSurface, squareSurface,
  plane, verticalSlice, horizontalSlice, surfaceOfRevolution, embedRotational,
} from './constructions';
export type { FermiSetup, RevolutionOptions } from './constructions';

// Animation
export { animatePose, animateProp, flowAlong, glideTo, spin } from './anim/motion';
export type { Poseable } from './anim/motion';
export { linear, smoothstep, smootherstep, sineInOut, easeIn, easeOut, clamp01, triangleWave, loop, pingpong, keyframes } from './anim/easing';
export type { Easing } from './anim/easing';

// Rendering
export { View, asView } from './render/View';
export type { ViewLike } from './render/View';

// Panel: one geometry × one model placed in world space (a row = a comparison)
export { Panel, mountPanel, contactShadow, globeStage, diskStage, squareStage } from './render/Panel';

// Materials (three.js grid / shader material factories)
export { surfaceShader } from './render/materials/shaderMaterial';
export type { SurfaceShaderOptions } from './render/materials/shaderMaterial';
export { makeGridMaterial, makePolarGridMaterial } from './render/materials/gridMaterial';
export type { GridAxis, GridOptions, PolarGridOptions } from './render/materials/gridMaterial';

// Mesh backend
export { MeshBackend } from './render/mesh/MeshBackend';
export { PointMesh } from './render/mesh/PointMesh';
export { GeodesicTube } from './render/mesh/GeodesicTube';
export { CurveTube } from './render/mesh/CurveTube';
export { SurfaceMesh } from './render/mesh/SurfaceMesh';
export { LightConeMesh } from './render/mesh/LightConeMesh';
export { buildTubeGeometry } from './render/mesh/tube';
