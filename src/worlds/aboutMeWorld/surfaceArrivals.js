import * as THREE from 'three';
import {
  BUS_TERMINAL_SITE,
  CAR_PARKING_SITE,
  HARBOUR_SITE,
  RAIL_STATION_SITE,
  sampleWorldHeight,
} from './TerrainAndForest';

function normalizeGLB(gltfScene, targetHeight) {
  const clone = gltfScene.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  const group = new THREE.Group();
  clone.scale.setScalar(scale);
  clone.position.set(
    -((box.min.x + box.max.x) * 0.5) * scale,
    -box.min.y * scale,
    -((box.min.z + box.max.z) * 0.5) * scale
  );
  clone.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  group.add(clone);
  return group;
}

function createExpressTrainGroup() {
  const trainGroup = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.3, metalness: 0.4 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.5 });

  [-16, 0, 16].forEach((cz, idx) => {
    const car = new THREE.Group();
    car.position.z = cz;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.2, 14.2), bodyMat);
    hull.position.y = 1.9;
    hull.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.55, 14.24), stripeMat);
    band.position.y = 1.25;
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.14, 1.0, 12.6), glassMat);
    win.position.y = 2.35;
    car.add(hull, band, win);
    if (idx === 0 || idx === 2) {
      const nose = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.2, 4), bodyMat);
      nose.rotation.y = Math.PI / 4;
      nose.rotation.x = idx === 2 ? Math.PI / 2 : -Math.PI / 2;
      nose.position.set(0, 1.6, idx === 2 ? 8.6 : -8.6);
      car.add(nose);
    }
    trainGroup.add(car);
  });
  return trainGroup;
}

/**
 * Manages seamless island arrival animations for Car, Bus, Train, and Ship
 * inside the About Me world, reusing existing roads, tunnels, and terminals.
 */
export default class SurfaceArrivalController {
  constructor({ engine, parentGroup }) {
    this.engine = engine;
    this.parentGroup = parentGroup;
    this.active = null;
  }

  async preload() {
    await Promise.all([
      this.engine.resources.loadGLTF('arrival-car', '/models/car_ferrari.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arrival-bus', '/models/bus.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arrival-ship', '/models/CruiseShip.glb', { preferOptimized: true }),
    ]);
  }

  _clearActive() {
    if (this.active?.mesh) {
      this.parentGroup.remove(this.active.mesh);
    }
    this.active = null;
  }

  async startCarArrival(options = {}) {
    this._clearActive();
    const gltf = await this.engine.resources.loadGLTF('arrival-car', '/models/car_ferrari.glb', {
      preferOptimized: true,
    });
    const mesh = normalizeGLB(gltf.scene, 1.5);
    this.parentGroup.add(mesh);

    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(195, 0, -162), // Inside mountain road tunnel
        new THREE.Vector3(195, 0, -148), // Tunnel portal exit
        new THREE.Vector3(195, 0, -68),
        new THREE.Vector3(125, 0, 28),
        new THREE.Vector3(105, 0, 28),
        new THREE.Vector3(105, 0, 135),
        new THREE.Vector3(105, 0, 174),
        new THREE.Vector3(CAR_PARKING_SITE.x, 0, CAR_PARKING_SITE.z),
      ],
      false,
      'catmullrom',
      0.2
    );

    this.active = {
      type: 'car',
      mesh,
      curve,
      t: 0,
      duration: options.reducedMotion ? 3.5 : 7.5,
      camBack: 12.5,
      camUp: 4.8,
      yOffset: 1.45,
      onArrive: options.onArriveDestination,
      done: false,
    };
  }

  async startBusArrival(options = {}) {
    this._clearActive();
    const gltf = await this.engine.resources.loadGLTF('arrival-bus', '/models/bus.glb', {
      preferOptimized: true,
    });
    const mesh = normalizeGLB(gltf.scene, 3.6);
    this.parentGroup.add(mesh);

    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(195, 0, -162), // Inside mountain road tunnel
        new THREE.Vector3(195, 0, -148), // Tunnel portal exit
        new THREE.Vector3(195, 0, -68),
        new THREE.Vector3(195, 0, 28),
        new THREE.Vector3(195, 0, 135),
        new THREE.Vector3(195, 0, 188),
        new THREE.Vector3(BUS_TERMINAL_SITE.x, 0, 188),
        new THREE.Vector3(BUS_TERMINAL_SITE.x, 0, BUS_TERMINAL_SITE.z),
      ],
      false,
      'catmullrom',
      0.2
    );

    this.active = {
      type: 'bus',
      mesh,
      curve,
      t: 0,
      duration: options.reducedMotion ? 3.5 : 8.0,
      camBack: 17,
      camUp: 6.4,
      yOffset: 0.95,
      onArrive: options.onArriveDestination,
      done: false,
    };
  }

  async startTrainArrival(options = {}) {
    this._clearActive();
    const mesh = createExpressTrainGroup();
    this.parentGroup.add(mesh);

    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-122, 0, -170), // Inside mountain railway tunnel
        new THREE.Vector3(-122, 0, -148), // Railway tunnel portal exit
        new THREE.Vector3(-122, 0, -108),
        new THREE.Vector3(-122, 0, -45),
        new THREE.Vector3(-114, 0, 12),
        new THREE.Vector3(-100, 0, 42),
        new THREE.Vector3(RAIL_STATION_SITE.x, 0, RAIL_STATION_SITE.z),
      ],
      false,
      'catmullrom',
      0.25
    );

    this.active = {
      type: 'train',
      mesh,
      curve,
      t: 0,
      duration: options.reducedMotion ? 3.5 : 8.0,
      camBack: 26,
      camUp: 9.0,
      yOffset: 0.55,
      onArrive: options.onArriveDestination,
      done: false,
    };
  }

  async startShipArrival(options = {}) {
    this._clearActive();
    const gltf =
      this.engine.resources.items?.['arrival-ship'] ||
      (await this.engine.resources.loadGLTF('arrival-ship', '/models/CruiseShip.glb', {
        preferOptimized: true,
      }));
    const mesh = normalizeGLB(gltf.scene, 18.0);
    this.parentGroup.add(mesh);

    const dockX = HARBOUR_SITE.x - 146;
    const dockZ = HARBOUR_SITE.z + 52;
    const approachDist = 280;
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(dockX, 0, dockZ + approachDist),
        new THREE.Vector3(dockX, 0, dockZ + 140),
        new THREE.Vector3(dockX, 0, dockZ),
      ],
      false,
      'catmullrom',
      0.2
    );

    const entrySpeed = Math.max(18, Math.min(34, options.speed || 26));
    const baseDuration = approachDist / (entrySpeed * 0.85);

    this.active = {
      type: 'ship',
      mesh,
      curve,
      t: 0,
      duration: options.reducedMotion ? baseDuration * 0.5 : baseDuration,
      camBack: 52,
      camRight: 24,
      camUp: 18,
      lookAhead: 16,
      lookUp: 5.0,
      yOffset: -0.6,
      isWater: true,
      onArrive: options.onArriveDestination,
      done: false,
    };
    this._applyPose(0);
  }

  _applyPose(tNorm) {
    const st = this.active;
    if (!st) return;
    const easedT = tNorm < 0.65 ? tNorm : 0.65 + 0.35 * (1 - Math.pow(1 - (tNorm - 0.65) / 0.35, 2.0));
    const pt = st.curve.getPointAt(easedT);
    const tan = st.curve.getTangentAt(easedT).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x);
    const y = st.isWater ? st.yOffset : Math.max(sampleWorldHeight(pt.x, pt.z), 2.2) + st.yOffset;

    st.mesh.position.set(pt.x, y, pt.z);
    st.mesh.rotation.y = Math.atan2(tan.x, tan.z);

    if (this.engine.camera?.controls) {
      const camRight = st.camRight ?? 0;
      const lookAhead = st.lookAhead ?? 0;
      const lookUp = st.lookUp ?? 1.8;
      const camPosX = pt.x - tan.x * st.camBack + right.x * camRight;
      const camPosZ = pt.z - tan.z * st.camBack + right.z * camRight;
      const camPosY = y + st.camUp;
      this.engine.camera.controls.setLookAt(
        camPosX,
        camPosY,
        camPosZ,
        pt.x + tan.x * lookAhead,
        y + lookUp,
        pt.z + tan.z * lookAhead,
        false
      );
    }
  }

  update(delta) {
    if (!this.active || this.active.done) return;
    const st = this.active;
    st.t = Math.min(1, st.t + Math.min(delta, 0.05) / st.duration);
    this._applyPose(st.t);

    if (st.t >= 1) {
      st.done = true;
      st.onArrive?.();
    }
  }

  destroy() {
    this._clearActive();
  }
}
