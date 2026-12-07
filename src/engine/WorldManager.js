import * as THREE from 'three';

/**
 * Manages mounting, updating, and disposing independent 3D worlds inside the shared scene.
 */
export default class WorldManager {
  constructor(engine) {
    this.engine = engine;
    this.currentWorld = null;
    this.root = new THREE.Group();
    this.engine.scene.add(this.root);
  }

  async mountWorld(worldFactory) {
    this.unmountCurrentWorld();
    if (!worldFactory) return null;

    const world = await worldFactory(this.engine, this.root);
    this.currentWorld = world || null;
    return this.currentWorld;
  }

  update(delta, elapsed) {
    if (this.currentWorld && typeof this.currentWorld.update === 'function') {
      this.currentWorld.update(delta, elapsed);
    }
  }

  unmountCurrentWorld() {
    if (this.currentWorld && typeof this.currentWorld.destroy === 'function') {
      this.currentWorld.destroy();
    }
    this.currentWorld = null;

    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose?.();
          });
        }
      });
    }
  }

  destroy() {
    this.unmountCurrentWorld();
    this.engine.scene.remove(this.root);
  }
}
