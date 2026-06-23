// Constructions: recipes that take a Geometry and produce model-agnostic
// drawables (GeoCurve / GeoSurface). They depend on the geometry math (exp/log/
// metric/frames/transvection) and the primitive drawable types, and are consumed
// by demos/front-ends. One definition draws the right thing in every geometry.

export {
  unitTangent,
  unitNormal,
  polarPoint,
  geodesicSegment,
  geodesicCircle,
  geodesicCircles,
  evenRadii,
  GeodesicRay,
  geodesicSpray,
} from './geodesics';

export {
  type FermiSetup,
  fermiSetup,
  fermiPoint,
  fermiCoordFn,
  equidistantCurve,
  equidistantFamily,
  signedLevels,
} from './equidistants';

export {
  polarSurface,
  fermiSurface,
  squareSurface,
} from './coordinateSurfaces';

export {
  type RevolutionOptions,
  plane,
  verticalSlice,
  horizontalSlice,
  surfaceOfRevolution,
  embedRotational,
} from './surfaces';
