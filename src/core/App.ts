import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TimelineManager } from './TimelineManager';
import { ParameterManager } from './ParameterManager';
import { Params } from './Params';
import type { Animatable, Disposable, AnimateCallback, AppOptions, AddOptions, ParamOptions } from './types';

/**
 * App — the small runtime harness.
 *
 * Owns the three.js scene / camera / renderer / controls, runs the render loop,
 * drives the timeline, and dispatches per-object lifecycle. `add(obj, opts)`
 * auto-detects Object3D-ness, animate(), dispose() and a Params graph.
 */
export class App {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly timeline = new TimelineManager();
  readonly params = new ParameterManager();

  private animatables: Animatable[] = [];
  private disposables: Disposable[] = [];
  private callbacks: AnimateCallback[] = [];

  constructor(options: AppOptions = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: options.antialias ?? true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(options.background ?? 0x0b0e14, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      options.fov ?? 50,
      window.innerWidth / window.innerHeight,
      options.near ?? 0.01,
      options.far ?? 100,
    );
    this.camera.position.set(0, 0, options.cameraDistance ?? 3.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    if (options.lights !== false) this.addDefaultLights();

    window.addEventListener('resize', this.onResize);
  }

  addDefaultLights(): void {
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(2, 3, 4);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0x88aaff, 0.4);
    fill.position.set(-3, -2, 2);
    this.scene.add(fill);
  }

  /**
   * Add an object: scene insertion + animate/pose/dispose/params auto-wiring.
   * Returns the object so motion can be attached in one statement, e.g.
   *   app.add(mesh.curve(c, model), { pose: spin(geom, 0.6) });
   */
  add<T>(obj: T, options?: AddOptions): T {
    const o = obj as any;
    if (o.isObject3D) this.scene.add(o);
    else if (o.mesh) this.scene.add(o.mesh);

    if (typeof o.animate === 'function') this.animatables.push(o);
    else if (options?.animate) this.animatables.push({ animate: options.animate });

    if (options?.pose != null && typeof o.setPose === 'function') {
      const pose = options.pose;
      if (typeof pose === 'function') {
        this.animatables.push({ animate: (time, delta) => o.setPose(pose(time, delta)) });
      } else {
        o.setPose(pose); // a static isometry — placed once
      }
    }

    if (o.dispose || o.geometry || o.material) this.disposables.push(o);

    if (o.params instanceof Params) this.handleParams(o, options);

    if (options?.set) {
      for (const [key, value] of Object.entries(options.set)) {
        if (o.params) o.params.set(key, value);
        else o[key] = value;
      }
    }

    return obj;
  }

  private handleParams(obj: any, options?: AddOptions): void {
    const cfg = options?.params;
    if (cfg === undefined || cfg === false) return;

    if (cfg === true) {
      this.params.exposeAll(obj.params);
    } else if (Array.isArray(cfg)) {
      cfg.forEach((name) => this.params.expose(obj.params, name));
    } else if (typeof cfg === 'object') {
      for (const [name, c] of Object.entries(cfg)) {
        if (c === true) this.params.expose(obj.params, name);
        else this.params.expose(obj.params, name, c as ParamOptions);
      }
    }
  }

  addAnimateCallback(fn: AnimateCallback): void {
    this.callbacks.push(fn);
  }

  start(): void {
    this.loop(0);
  }

  private loop = (timestamp: number): void => {
    requestAnimationFrame(this.loop);

    this.timeline.update(timestamp);
    const { time, delta } = this.timeline;

    this.controls.update();
    for (const a of this.animatables) a.animate(time, delta);
    for (const c of this.callbacks) c(time, delta);

    this.renderer.render(this.scene, this.camera);
  };

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    for (const d of this.disposables) {
      if (typeof d.dispose === 'function') d.dispose();
    }
    this.controls.dispose();
    this.renderer.dispose();
    this.params.clear();
    this.timeline.dispose();
  }
}
