import * as THREE from 'three';
import EventEmitter from './EventEmitter';
import Time from './Time';
import Viewport from './Viewport';
import Rendering from './Rendering';
import Camera from './Camera';
import Physics from './Physics';
import Resources from './Resources';
import Audio from './Audio';
import WorldManager from './WorldManager';

/**
 * Top-level native Three.js engine singleton/instance per mounted viewport.
 * Inspired by Bruno Simon's folio-2025 Game architecture.
 */
export default class PortfolioEngine extends EventEmitter {
  constructor({ container, forceWebGL = false }) {
    super();
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0b1736');

    this.viewport = new Viewport(container);
    this.time = new Time();
    this.rendering = new Rendering({ viewport: this.viewport, forceWebGL });
    this.physics = new Physics();
    this.resources = new Resources();
    this.audio = new Audio();
    this.camera = null;
    this.worldManager = new WorldManager(this);

    this._destroyed = false;
    this._unsubs = [];
  }

  async init() {
    const backend = await this.rendering.init(this.container);
    if (this._destroyed || !backend) {
      this.rendering.destroy();
      return null;
    }

    this.camera = new Camera({
      viewport: this.viewport,
      domElement: this.rendering.canvas,
    });

    await this.resources.attachRenderer(this.rendering.renderer);
    await this.physics.init();
    if (this._destroyed) return null;

    this._unsubs.push(
      this.viewport.on('resize', () => {
        this.camera?.resize();
        this.rendering.resize();
        this.emit('resize', {
          width: this.viewport.width,
          height: this.viewport.height,
          aspect: this.viewport.aspect,
        });
      })
    );

    this._unsubs.push(
      this.time.on('tick', ({ delta, elapsed }) => {
        if (this._destroyed) return;
        this.physics.step(delta);
        this.worldManager.update(delta, elapsed);
        this.camera?.update(delta);
        if (this.camera) {
          this.rendering.render(this.scene, this.camera.instance);
        }
        this.emit('tick', {
          delta,
          elapsed,
          physicsSteps: this.physics.stepCount,
        });
      })
    );

    this.time.start();
    this.emit('ready', {
      backend,
      physicsReady: this.physics.ready,
    });

    return { backend, physicsReady: this.physics.ready };
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;

    this._unsubs.forEach((unsub) => unsub());
    this._unsubs = [];

    this.time.destroy();
    this.worldManager.destroy();
    this.camera?.destroy();
    this.physics.destroy();
    this.resources.destroy();
    this.audio.destroy();
    this.rendering.destroy();
    this.viewport.destroy();
    this.clear();
  }
}
