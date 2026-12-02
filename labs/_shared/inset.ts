// A small second viewport, parked in a corner of the page.
//
// A lab often wants a subordinate picture beside the main one — a cross-section, a
// domain, a phase plot. Putting it in the SAME scene as a second object costs twice:
// it competes with the main figure for stage, and it shares the main camera, so
// orbiting the thing you care about swings the reference picture around with it (and
// a flat panel goes edge-on and disappears).
//
// An inset gets its own renderer, scene, camera and controls on its own small canvas.
// It never moves when you orbit the main view, it can be spun independently when that
// helps (the embedded-bowl chart), and it is a plain DOM card — so it styles, hides and
// positions like any other piece of UI.
//
// Cost: a second WebGL context and a second environment map. Both are cheap at this
// size; the render is a few hundred triangles into ~260 × 240 pixels.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { addLightRig } from '../../talk/_shared/theme';

export interface InsetOptions {
  /** CSS for the card's placement, e.g. 'left:14px;top:64px'. */
  place: string;
  width: number;
  height: number;
  background: number;
  /** Caption shown along the top of the card. */
  title?: string;
  cameraDistance?: number;
  /** Let the viewer orbit the inset independently (default true). */
  orbit?: boolean;
}

export interface Inset {
  el: HTMLElement;
  scene: THREE.Scene;
  /** Put content here; `frame` scales and centres this group. */
  stage: THREE.Group;
  camera: THREE.PerspectiveCamera;
  setTitle(text: string): void;
  setVisible(v: boolean): void;
  /** Re-place and re-size the card (the page is responsive; the inset has to be too). */
  setLayout(o: { place?: string; width?: number; height?: number }): void;
  render(): void;
  dispose(): void;
}

export function createInset(o: InsetOptions): Inset {
  const cardCss = (place: string, width: number): string => [
    'position:fixed', place, `width:${width}px`, 'z-index:9',
    'border:1px solid rgba(44,44,44,.08)', 'border-radius:13px', 'overflow:hidden',
    'box-shadow:0 2px 12px rgba(44,44,44,.11)', 'background:rgba(255,255,255,.5)',
    'backdrop-filter:blur(10px)', '-webkit-backdrop-filter:blur(10px)',
  ].join(';');

  const el = document.createElement('div');
  el.style.cssText = cardCss(o.place, o.width);

  const caption = document.createElement('div');
  caption.style.cssText = [
    'padding:7px 11px 5px', 'font:650 10.5px/1 ui-sans-serif,system-ui,sans-serif',
    'letter-spacing:.07em', 'text-transform:uppercase', 'color:#2c2c2c', 'opacity:.42',
  ].join(';');
  caption.textContent = o.title ?? '';
  el.appendChild(caption);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(o.width, o.height);
  renderer.setClearColor(o.background, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  el.appendChild(renderer.domElement);
  document.body.appendChild(el);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  addLightRig(scene);

  const stage = new THREE.Group();
  scene.add(stage);

  const camera = new THREE.PerspectiveCamera(34, o.width / o.height, 0.05, 200);
  camera.position.set(0, 0, o.cameraDistance ?? 9);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enabled = o.orbit !== false;
  // The card sits over the main canvas, which is where the main OrbitControls listen.
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) {
    el.addEventListener(ev, (e) => e.stopPropagation());
  }

  let visible = true;
  let place = o.place, W = o.width, H = o.height;

  return {
    el,
    scene,
    stage,
    camera,
    setTitle(text: string): void { caption.textContent = text; },
    setVisible(v: boolean): void { visible = v; el.style.display = v ? '' : 'none'; },
    setLayout(next): void {
      place = next.place ?? place;
      W = next.width ?? W;
      H = next.height ?? H;
      el.style.cssText = cardCss(place, W); // rebuilt, not patched — the browser
      el.style.display = visible ? '' : 'none'; // normalises cssText out from under a regex
      renderer.setSize(W, H);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    },
    render(): void {
      if (!visible) return;
      controls.update();
      renderer.render(scene, camera);
    },
    dispose(): void {
      controls.dispose();
      renderer.dispose();
      el.remove();
    },
  };
}
