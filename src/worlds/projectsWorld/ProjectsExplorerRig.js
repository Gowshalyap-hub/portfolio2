import * as THREE from 'three';
import {
  EXHIBITION_SITE,
  HARBOUR_SITE,
  LIGHTHOUSE_SITE,
  sampleProjectsWorldHeight,
} from './ProjectsTerrain';

export default class ProjectsExplorerRig {
  constructor({ engine, landmarks }) {
    this.engine = engine;
    this.landmarks = landmarks;
    this.keys = {};
    this.joyInput = { x: 0, y: 0 };

    this.characterController = null;
    this.playerBody = null;
    this.playerCollider = null;
    this.sensors = [];
    this.activeZoneId = null;

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this._pointerDownPos = { x: 0, y: 0 };
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._camPos = new THREE.Vector3();
    this._camTarget = new THREE.Vector3();
  }

  init() {
    this._initRapierCharacterAndSensors();
    this._bindEvents();
  }

  _initRapierCharacterAndSensors() {
    if (!this.engine.physics?.ready) return;
    const { RAPIER, world } = this.engine.physics;

    const startX = EXHIBITION_SITE.x;
    const startZ = EXHIBITION_SITE.z + 36;
    const startY = sampleProjectsWorldHeight(startX, startZ) + 2.0;

    this.playerBody = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(startX, startY, startZ)
    );
    this.playerCollider = world.createCollider(
      RAPIER.ColliderDesc.capsule(0.9, 0.65),
      this.playerBody
    );

    this.characterController = world.createCharacterController(0.08);
    this.characterController.enableAutostep(1.2, 0.4, true);
    this.characterController.enableSnapToGround(1.5);
    this.characterController.setMaxSlopeClimbAngle((48 * Math.PI) / 180);

    this.sensors = [
      { id: 'innovation-island', label: 'Project Exhibition Centre', pos: [EXHIBITION_SITE.x, EXHIBITION_SITE.y + 3, EXHIBITION_SITE.z], radius: 50 },
      { id: 'lighthouse', label: 'Coastal Lighthouse', pos: [LIGHTHOUSE_SITE.x, LIGHTHOUSE_SITE.y + 3, LIGHTHOUSE_SITE.z], radius: 28 },
      { id: 'harbour', label: 'Innovation Marina', pos: [HARBOUR_SITE.x, HARBOUR_SITE.y + 3, HARBOUR_SITE.z], radius: 36 },
    ];
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys[k] = true;
        this.engine.camera?.cancelTransition();
        return;
      }

      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
        e.preventDefault();
        this.engine.camera?.zoomBy(0.78, true);
      } else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        this.engine.camera?.zoomBy(1.28, true);
      } else if (e.key === '0' || e.code === 'Numpad0') {
        e.preventDefault();
        this.engine.camera?.resetZoom(true);
      }
    };
    this._onKeyUp = (e) => {
      this.keys[e.key.toLowerCase()] = false;
    };

    const canvas = this.engine.rendering?.canvas;
    this._onPointerDown = (e) => {
      this._pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    this._onPointerUp = (e) => {
      const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
      if (dist > 6 || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointerNDC, this.engine.camera.instance);
      const hits = this.raycaster.intersectObjects(this.landmarks.clickableMeshes, false);
      if (hits.length > 0 && hits[0].object?.userData?.landmarkId === 'innovation-island') {
        this.landmarks.setLandmarkHighlight(true);
        this.focusExhibition();
        this.engine.emit('landmark:select', { id: 'innovation-island' });
      }
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas?.addEventListener('pointerdown', this._onPointerDown);
    canvas?.addEventListener('pointerup', this._onPointerUp);
  }

  setJoystickInput(x, y) {
    this.joyInput.x = x;
    this.joyInput.y = y;
    if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05) {
      this.engine.camera?.cancelTransition();
    }
  }

  async focusExhibition() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(true);
    await this.engine.camera.flyTo({
      position: [56, EXHIBITION_SITE.y + 20, EXHIBITION_SITE.z + 84],
      target: [EXHIBITION_SITE.x, EXHIBITION_SITE.y + 4, EXHIBITION_SITE.z],
      duration: 1.15,
    });
  }

  async setExploreMode() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(false);
    await this.engine.camera.flyTo({
      position: [155, 88, 285],
      target: [0, 24, 65],
      duration: 1.15,
    });
  }

  update(delta) {
    const dt = Math.min(delta, 0.05);
    const cam = this.engine.camera;
    if (!cam?.controls || !this.playerBody || !this.characterController) return;

    const fwdKey = (this.keys.w || this.keys.arrowup ? 1 : 0) - (this.keys.s || this.keys.arrowdown ? 1 : 0);
    const rightKey = (this.keys.d || this.keys.arrowright ? 1 : 0) - (this.keys.a || this.keys.arrowleft ? 1 : 0);

    const moveFwd = Math.max(-1, Math.min(1, fwdKey - this.joyInput.y));
    const moveRight = Math.max(-1, Math.min(1, rightKey + this.joyInput.x));

    if (Math.abs(moveFwd) > 0.02 || Math.abs(moveRight) > 0.02) {
      cam.instance.getWorldDirection(this._fwd);
      this._fwd.y = 0;
      if (this._fwd.lengthSq() > 0.0001) this._fwd.normalize();
      this._right.crossVectors(this._fwd, this._up).normalize();

      const speed = 34 * dt;
      const desiredX = (this._fwd.x * moveFwd + this._right.x * moveRight) * speed;
      const desiredZ = (this._fwd.z * moveFwd + this._right.z * moveRight) * speed;

      const cur = this.playerBody.translation();
      const nextGround = sampleProjectsWorldHeight(cur.x + desiredX, cur.z + desiredZ);

      if (nextGround > 0.8 && Math.abs(cur.x + desiredX) < 620 && Math.abs(cur.z + desiredZ) < 620) {
        this.characterController.computeColliderMovement(this.playerCollider, {
          x: desiredX,
          y: -9.81 * dt,
          z: desiredZ,
        });
        const corr = this.characterController.computedMovement();
        const nx = cur.x + corr.x;
        const ny = Math.max(cur.y + corr.y, sampleProjectsWorldHeight(nx, cur.z + corr.z) + 1.5);
        const nz = cur.z + corr.z;
        this.playerBody.setNextKinematicTranslation({ x: nx, y: ny, z: nz });

        cam.controls.getPosition(this._camPos);
        cam.controls.setLookAt(
          this._camPos.x + corr.x,
          this._camPos.y + corr.y,
          this._camPos.z + corr.z,
          nx,
          ny + 1.8,
          nz,
          false
        );
      }
    }

    cam.controls.getPosition(this._camPos);
    let camX = this._camPos.x;
    let camY = this._camPos.y;
    let camZ = this._camPos.z;
    let adjusted = false;

    const minCamY = Math.max(sampleProjectsWorldHeight(camX, camZ), 0.5) + 3.2;
    if (camY < minCamY) {
      camY = minCamY;
      adjusted = true;
    }

    const obstacles = this.landmarks?.buildingObstacles;
    if (obstacles && obstacles.length > 0) {
      for (let i = 0; i < obstacles.length; i += 1) {
        const obs = obstacles[i];
        if (camY < obs.maxY + 2.0) {
          const dx = camX - obs.x;
          const dz = camZ - obs.z;
          const dist = Math.hypot(dx, dz);
          const safeR = obs.radius + 3.5;
          if (dist < safeR && dist > 0.001) {
            const push = safeR / dist;
            camX = obs.x + dx * push;
            camZ = obs.z + dz * push;
            adjusted = true;
          }
        }
      }
    }

    if (adjusted) {
      cam.controls.getTarget(this._camTarget);
      cam.controls.setLookAt(camX, camY, camZ, this._camTarget.x, this._camTarget.y, this._camTarget.z, false);
    }

    const pos = this.playerBody.translation();
    let matchedZone = null;
    for (let i = 0; i < this.sensors.length; i += 1) {
      const s = this.sensors[i];
      if (Math.hypot(pos.x - s.pos[0], pos.z - s.pos[2]) <= s.radius) {
        matchedZone = s;
        break;
      }
    }
    if (matchedZone?.id !== this.activeZoneId) {
      this.activeZoneId = matchedZone ? matchedZone.id : null;
      this.engine.emit('zone:change', matchedZone);
    }
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    const canvas = this.engine.rendering?.canvas;
    canvas?.removeEventListener('pointerdown', this._onPointerDown);
    canvas?.removeEventListener('pointerup', this._onPointerUp);
    if (this.engine.physics?.ready && this.playerBody) {
      this.engine.physics.world.removeRigidBody(this.playerBody);
      this.playerBody = null;
    }
  }
}
