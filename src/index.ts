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
// Geometry — 3D
export { Hyperbolic3 } from './geometry/Hyperbolic3';
export { Spherical3 } from './geometry/Spherical3';
export { Euclidean3 } from './geometry/Euclidean3';
// Geometry — products M × R
export { ProductR, H2xR, S2xR, E2xR } from './geometry/ProductR';
export type { ProductPoint, ProductIsometry } from './geometry/ProductR';

// Models — 2D
export type { Model, Domain } from './models/types';
export { PoincareDisk } from './models/hyperbolic/PoincareDisk';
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
export { EuclideanSpace } from './models/euclidean/EuclideanSpace';
// Models — products M × R
export { StackedModel } from './models/product/StackedModel';

// Primitives
export type { Drawable } from './primitives/types';
export { GeoPoint } from './primitives/GeoPoint';
export { Geodesic } from './primitives/Geodesic';
export { GeoCurve } from './primitives/GeoCurve';
export { GeoSurface } from './primitives/GeoSurface';
export { plane, verticalSlice, horizontalSlice, cylindrical, surfaceOfRevolution, axisRotation } from './geometry/surfaces';
export type { Cylindrical, RevolutionOptions } from './geometry/surfaces';

// Animation
export { animatePose, animateProp, flowAlong, spin } from './anim/motion';
export type { Poseable } from './anim/motion';
export { linear, smoothstep, smootherstep, sineInOut, easeIn, easeOut, loop, pingpong, keyframes } from './anim/easing';
export type { Easing } from './anim/easing';

// Rendering
export { View, asView } from './render/View';
export type { ViewLike } from './render/View';

// Mesh backend
export { MeshBackend } from './render/mesh/MeshBackend';
export { PointMesh } from './render/mesh/PointMesh';
export { GeodesicTube } from './render/mesh/GeodesicTube';
export { CurveTube } from './render/mesh/CurveTube';
export { SurfaceMesh } from './render/mesh/SurfaceMesh';
export { buildTubeGeometry } from './render/mesh/tube';
