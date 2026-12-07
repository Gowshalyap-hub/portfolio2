import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import EventEmitter from './EventEmitter';

/**
 * Asset loader & cache supporting GLTF/GLB, Draco, KTX2/Basis,
 * progress reporting, error handling, and full disposal.
 */
export default class Resources extends EventEmitter {
  constructor() {
    super();
    this.cache = new Map();
    this.errors = new Map();

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/draco/gltf/');

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/basis/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);

    this.textureLoader = new THREE.TextureLoader();
    this.ktx2Supported = false;
  }

  async attachRenderer(renderer) {
    if (!renderer) return;
    try {
      await this.ktx2Loader.detectSupportAsync(renderer);
      this.ktx2Supported = true;
    } catch {
      this.ktx2Supported = false;
    }
  }

  resolveOptimizedUrl(url) {
    if (typeof url === 'string' && url.startsWith('/models/') && !url.startsWith('/models/optimized/')) {
      return url.replace('/models/', '/models/optimized/');
    }
    return url;
  }

  async loadGLTF(key, url, { preferOptimized = false } = {}) {
    if (this.cache.has(key)) return this.cache.get(key);
    const targetUrl = preferOptimized ? this.resolveOptimizedUrl(url) : url;
    try {
      const gltf = await this.gltfLoader.loadAsync(targetUrl);
      this.cache.set(key, gltf);
      return gltf;
    } catch (err) {
      if (preferOptimized && targetUrl !== url) {
        const fallbackGltf = await this.gltfLoader.loadAsync(url);
        this.cache.set(key, fallbackGltf);
        return fallbackGltf;
      }
      this.errors.set(key, err);
      this.emit('error', { key, url: targetUrl, error: err });
      throw err;
    }
  }

  async loadTexture(key, url, colorSpace = THREE.SRGBColorSpace) {
    if (this.cache.has(key)) return this.cache.get(key);
    try {
      const tex = await this.textureLoader.loadAsync(url);
      tex.colorSpace = colorSpace;
      this.cache.set(key, tex);
      return tex;
    } catch (err) {
      this.errors.set(key, err);
      this.emit('error', { key, url, error: err });
      throw err;
    }
  }

  async loadManifest(items = []) {
    if (items.length === 0) {
      this.emit('progress', { loaded: 0, total: 0, ratio: 1 });
      return [];
    }
    let loaded = 0;
    const total = items.length;
    const results = [];

    for (const item of items) {
      if (item.type === 'texture') {
        results.push(await this.loadTexture(item.key, item.url, item.colorSpace));
      } else {
        results.push(await this.loadGLTF(item.key, item.url));
      }
      loaded += 1;
      this.emit('progress', { loaded, total, ratio: loaded / total });
    }
    this.emit('ready', { total });
    return results;
  }

  get(key) {
    return this.cache.get(key) || null;
  }

  destroy() {
    this.cache.forEach((asset) => {
      if (asset?.isTexture) {
        asset.dispose();
      } else if (asset?.scene) {
        asset.scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m.dispose?.());
          }
        });
      }
    });
    this.cache.clear();
    this.errors.clear();
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
    this.clear();
  }
}
