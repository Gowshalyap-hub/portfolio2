/**
 * Rapier 3D physics subsystem with async WASM initialization,
 * fixed-timestep accumulator, and collider creation helpers.
 */
export default class Physics {
  constructor({ gravity = { x: 0, y: -9.81, z: 0 } } = {}) {
    this.gravity = gravity;
    this.RAPIER = null;
    this.world = null;
    this.ready = false;
    this.fixedStep = 1 / 60;
    this._accumulator = 0;
    this.stepCount = 0;
  }

  async init() {
    const mod = await import('@dimforge/rapier3d');
    if (typeof mod.init === 'function') {
      await mod.init();
    }
    this.RAPIER = mod;
    this.world = new mod.World(this.gravity);
    this.ready = true;
    return this.world;
  }

  step(delta) {
    if (!this.ready || !this.world) return;
    this._accumulator += Math.min(delta, 0.05);
    let substeps = 0;
    while (this._accumulator >= this.fixedStep && substeps < 4) {
      this.world.step();
      this._accumulator -= this.fixedStep;
      this.stepCount += 1;
      substeps += 1;
    }
  }

  createFixedBox({ halfExtents = [10, 0.5, 10], position = [0, -0.5, 0] }) {
    if (!this.ready) return null;
    const bodyDesc = this.RAPIER.RigidBodyDesc.fixed().setTranslation(...position);
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = this.RAPIER.ColliderDesc.cuboid(...halfExtents);
    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  createDynamicSphere({ radius = 0.6, position = [0, 6, 0], restitution = 0.55 }) {
    if (!this.ready) return null;
    const bodyDesc = this.RAPIER.RigidBodyDesc.dynamic().setTranslation(...position);
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = this.RAPIER.ColliderDesc.ball(radius).setRestitution(restitution);
    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  createSensorZone({ halfExtents = [2, 2, 2], position = [0, 1, 0] }) {
    if (!this.ready) return null;
    const bodyDesc = this.RAPIER.RigidBodyDesc.fixed().setTranslation(...position);
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = this.RAPIER.ColliderDesc.cuboid(...halfExtents).setSensor(true);
    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  destroy() {
    this.ready = false;
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.RAPIER = null;
  }
}
