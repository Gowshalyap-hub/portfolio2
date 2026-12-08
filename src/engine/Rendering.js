import * as THREE from 'three/webgpu';

/**
 * Native Three.js WebGPURenderer with automatic WebGL2 backend fallback.
 */
export default class Rendering {
  constructor({ viewport, forceWebGL = false }) {
    this.viewport = viewport;
    this.forceWebGL = forceWebGL;
    this.renderer = null;
    this.canvas = null;
    this.backend = 'initializing';
    this.ready = false;
    this._destroyed = false;
  }

  async init(container) {
    const createRenderer = async (useWebGLFallback) => {
      const instance = new THREE.WebGPURenderer({
        antialias: true,
        powerPreference: 'high-performance',
        forceWebGL: useWebGLFallback,
      });
      await instance.init();
      return instance;
    };

    let created = null;
    try {
      created = await createRenderer(this.forceWebGL);
    } catch {
      if (!this._destroyed) {
        created = await createRenderer(true);
      }
    }

    if (this._destroyed || !created) {
      created?.dispose?.();
      return null;
    }

    this.renderer = created;
    const isWebGPUBackend = Boolean(this.renderer.backend?.isWebGPUBackend);
    this.backend = isWebGPUBackend ? 'webgpu' : 'webgl2';

    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.canvas = this.renderer.domElement;
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.touchAction = 'none';
    container.replaceChildren(this.canvas);

    this.resize();
    this.ready = true;
    return this.backend;
  }

  resize() {
    if (!this.renderer) return;
    this.renderer.setPixelRatio(Math.min(this.viewport.pixelRatio || 1, 1.5));
    if (this.renderer.shadowMap) {
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    this.renderer.setSize(this.viewport.width, this.viewport.height, false);
  }

  render(scene, camera) {
    if (!this.ready || !this.renderer) return;
    this.renderer.render(scene, camera);
  }

  destroy() {
    this._destroyed = true;
    this.ready = false;
    if (this.renderer) {
      this.renderer.dispose();
      if (this.canvas && this.canvas.parentElement) {
        this.canvas.parentElement.removeChild(this.canvas);
      }
      this.renderer = null;
      this.canvas = null;
    }
  }
}
