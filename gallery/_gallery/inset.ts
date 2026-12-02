// A small second viewport in a site card — labs/_shared/inset.ts in house dress.
// Its own renderer, scene, camera and controls, so orbiting the main figure
// leaves it alone. The head carries an italic title and an optional slot for chips.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { addLightRig } from '../../talk/_shared/theme';

export interface Inset {
  el: HTMLElement;
  head: HTMLElement;
  slot: HTMLElement;
  stage: THREE.Group;
  setTitle(text: string): void;
  setVisible(v: boolean): void;
  setLayout(o: { css: string; width: number; height: number }): void;
  render(): void;
}

export function createInset(o: { css: string; width: number; height: number; background: number; title: string; cameraDistance?: number }): Inset {
  const el = document.createElement('div');
  el.className = 'g-inset g-card';
  const head = document.createElement('div');
  head.className = 'g-inset-head';
  const title = document.createElement('span');
  title.textContent = o.title;
  const slot = document.createElement('div');
  head.append(title, slot);
  el.appendChild(head);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(o.background, 0);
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
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) el.addEventListener(ev, (e) => e.stopPropagation());

  let visible = true;
  const layout = (css: string, w: number, h: number): void => {
    el.style.cssText = css;
    el.style.width = `${w}px`;
    el.style.display = visible ? '' : 'none';
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  layout(o.css, o.width, o.height);

  return {
    el, head, slot, stage,
    setTitle: (t) => { title.textContent = t; },
    setVisible: (v) => { visible = v; el.style.display = v ? '' : 'none'; },
    setLayout: (n) => layout(n.css, n.width, n.height),
    render: () => { if (!visible) return; controls.update(); renderer.render(scene, camera); },
  };
}
