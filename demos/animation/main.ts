import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { Geodesic } from '../../src/primitives/Geodesic';
import { cylindrical } from '../../src/geometry/capabilities';
import { surfaceOfRevolution } from '../../src/constructions';
import { animateProp, spin } from '../../src/anim/motion';
import { pingpong, sineInOut } from '../../src/anim/easing';

// The animation system in H³: pose tracks (time-varying isometries) and a
// parameter track, all driven by the App timeline. Use the panel to play/pause,
// scrub speed, and change the spin rate.
const app = new App({ cameraDistance: 3.0 });
const geom = new Hyperbolic3(-1);
const model = new PoincareBall(geom);
const mesh = new MeshBackend();

const spinRate = { rate: 0.6 };
const cyl = cylindrical(geom);
const profile = (s: number) => ({ r: 0.4 + 0.32 * Math.sin(Math.PI * s), h: -1 + 2 * s });
const generatorSpin = spin(geom, () => spinRate.rate);

app.add(new THREE.Mesh(
  new THREE.SphereGeometry(1, 48, 32),
  new THREE.MeshBasicMaterial({ color: 0x3a4a6a, wireframe: true, transparent: true, opacity: 0.1 }),
));

// A surface of revolution (static), with a gently pulsing opacity.
const surface = mesh.surface(surfaceOfRevolution(geom, profile), model, { color: 0x4aa3ff, opacity: 0.4, uSegments: 48, vSegments: 64 });
app.add(surface, { animate: animateProp(surface, 'opacity', (t) => 0.25 + 0.3 * pingpong(4)(t)) });

// The axis geodesic (r = 0) is the rotation axis, so it stays fixed.
app.add(mesh.geodesic(new Geodesic(geom, cyl.point(0, 0, -1), cyl.point(0, 0, 1)), model, { color: 0x556070, width: 0.018 }));

// The θ = 0 profile curve and the half-plane through the axis that contains it,
// both spinning with the same pose — they sweep out / generate the surface.
app.add(mesh.curve(new GeoCurve((t) => { const c = profile(t); return cyl.point(c.r, 0, c.h); }), model, { color: 0xffd166, width: 0.03 }), { pose: generatorSpin });
app.add(mesh.surface(new GeoSurface((h, r) => cyl.point(r, 0, h), -1, 1, 0, 0.85), model, { color: 0xff7a45, opacity: 0.18, uSegments: 48, vSegments: 24 }), { pose: generatorSpin });

// A point gliding back and forth along a geodesic.
const A = model.unproject(new THREE.Vector3(0.55, 0.4, 0.1));
const B = model.unproject(new THREE.Vector3(-0.5, -0.45, -0.1));
const v = geom.log(A, B); // tangent at A pointing to B
const glide = pingpong(6, sineInOut);
app.add(mesh.point(new GeoPoint(A), model, { color: 0xff5a3c, radius: 0.09 }), { pose: (t) => geom.transvection(A, v, glide(t)) });

// Playback controls.
app.params.gui.add({ playPause: () => app.timeline.togglePlay() }, 'playPause').name('Play / Pause');
app.params.gui.add(app.timeline, 'speed', -3, 3, 0.1).name('Speed');
app.params.gui.add(spinRate, 'rate', -2, 2, 0.05).name('Spin rate');

app.camera.position.set(2.4, 1.7, 2.5);
app.controls.update();
app.start();
