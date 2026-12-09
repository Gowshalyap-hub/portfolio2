import * as THREE from 'three';
import {
  HARBOUR_SITE,
  LANDMARK_SITE,
  LIGHTHOUSE_SITE,
  PROJECTS_SITE,
  SKILLS_SITE,
  ACHIEVEMENTS_SITE,
  CONTACT_SITE,
  sampleWorldHeight,
} from './TerrainAndForest';
import {
  ABOUT_ME_DISTRICT_VIEWS,
  ABOUT_ME_TRANSPORT_CENTRE_VIEWS,
} from './districtViews';

const DESTINATION_IDS = new Set(['projects', 'skills', 'achievements', 'contact']);

/**
 * Single-Authority Exploration Controller:
 * - Drives an invisible Rapier KinematicCharacterController capsule on the heightfield
 * - Accepts both desktop WASD/Arrow keys and mobile virtual joystick input
 * - Couples resolved movement delta cleanly to camera-controls target + camera position
 * - Prevents camera from clipping below terrain or water
 * - Handles raycast clicks/hover on destination landmarks & Rapier discovery zones
 */
export default class ExplorerRig {
  constructor({ engine, landmarks }) {
    this.engine = engine;
    this.landmarks = landmarks;
    this.keys = {};
    this.joyInput = { x: 0, y: 0 };
    this.movementEnabled = true;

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

    const startX = LANDMARK_SITE.x;
    const startZ = LANDMARK_SITE.z + 36;
    const startY = sampleWorldHeight(startX, startZ) + 2.0;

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

    const zones = [
      { id: 'origin', label: 'About Me Pavilion', pos: [LANDMARK_SITE.x, LANDMARK_SITE.y + 3, LANDMARK_SITE.z], radius: 46 },
      {
        id: 'projects',
        label: 'Projects Innovation Centre',
        pos: [PROJECTS_SITE.x, PROJECTS_SITE.y + 3, PROJECTS_SITE.z],
        radius: Math.hypot(PROJECTS_SITE.halfWidth, PROJECTS_SITE.halfDepth) + 6,
      },
      {
        id: 'skills',
        label: 'Skills Technology Campus',
        pos: [SKILLS_SITE.x, SKILLS_SITE.y + 3, SKILLS_SITE.z],
        radius: Math.hypot(SKILLS_SITE.halfWidth, SKILLS_SITE.halfDepth) + 6,
      },
      {
        id: 'achievements',
        label: 'Achievements Award Centre',
        pos: [ACHIEVEMENTS_SITE.x, ACHIEVEMENTS_SITE.y + 3, ACHIEVEMENTS_SITE.z],
        radius: Math.hypot(ACHIEVEMENTS_SITE.halfWidth, ACHIEVEMENTS_SITE.halfDepth) + 6,
      },
      {
        id: 'contact',
        label: 'Contact Connection Harbour',
        pos: [CONTACT_SITE.x, CONTACT_SITE.y + 3, CONTACT_SITE.z],
        radius: Math.hypot(CONTACT_SITE.halfWidth, CONTACT_SITE.halfDepth) + 6,
      },
      { id: 'lighthouse', label: 'Coastal Lighthouse', pos: [LIGHTHOUSE_SITE.x, LIGHTHOUSE_SITE.y + 3, LIGHTHOUSE_SITE.z], radius: 28 },
      { id: 'harbour', label: 'Southern Harbour', pos: [HARBOUR_SITE.x, HARBOUR_SITE.y + 3, HARBOUR_SITE.z], radius: 36 },
    ];
    this.sensors = zones;
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        if (!this.movementEnabled) return;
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
      if (!this.movementEnabled) return;
      const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
      if (dist > 6 || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointerNDC, this.engine.camera.instance);
      const hits = this.raycaster.intersectObjects(this.landmarks.clickableMeshes, false);
      const hitObj = hits[0]?.object;
      const playgroundEquipmentId = hitObj?.userData?.playgroundEquipmentId;
      if (playgroundEquipmentId && this.landmarks.playground) {
        this.landmarks.playground.triggerById(playgroundEquipmentId);
        return;
      }
      const interiorDisplayId = hitObj?.userData?.interiorDisplayId;
      if (interiorDisplayId) {
        window.dispatchEvent(
          new CustomEvent('portfolio:pavilion-display', { detail: { id: interiorDisplayId } })
        );
        return;
      }
      const projectDisplayId = hitObj?.userData?.projectDisplayId;
      if (projectDisplayId) {
        window.dispatchEvent(
          new CustomEvent('portfolio:projects-display', { detail: { id: projectDisplayId } })
        );
        return;
      }
      const contactDisplayId = hitObj?.userData?.contactDisplayId;
      if (contactDisplayId) {
        window.dispatchEvent(
          new CustomEvent('portfolio:contact-display', { detail: { id: contactDisplayId } })
        );
        return;
      }
      const skillsDisplayId = hitObj?.userData?.skillsDisplayId;
      if (skillsDisplayId) {
        window.dispatchEvent(
          new CustomEvent('portfolio:skills-display', { detail: { id: skillsDisplayId } })
        );
        return;
      }
      const achievementsDisplayId = hitObj?.userData?.achievementsDisplayId;
      if (achievementsDisplayId) {
        window.dispatchEvent(
          new CustomEvent('portfolio:achievements-display', { detail: { id: achievementsDisplayId } })
        );
        return;
      }
      const landmarkId = hitObj?.userData?.landmarkId;
      if (landmarkId === 'origin') {
        this.landmarks.setLandmarkHighlight(true);
        this.focusPavilion();
        this.engine.emit('landmark:select', { id: 'origin' });
      } else if (DESTINATION_IDS.has(landmarkId)) {
        this.focusDestination(landmarkId);
        this.engine.emit('landmark:select', { id: landmarkId });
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

  setMovementEnabled(enabled) {
    this.movementEnabled = Boolean(enabled);
    if (!this.movementEnabled) {
      this.keys = {};
      this.joyInput = { x: 0, y: 0 };
    }
  }

  async focusPavilion() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(true);
    if (!this._pavilionExitBound) {
      this._pavilionExitBound = () => this.exitPavilionInterior();
      window.addEventListener('portfolio:pavilion-request-exit', this._pavilionExitBound);
    }
    await this.engine.camera.flyTo({
      position: [LANDMARK_SITE.x, LANDMARK_SITE.y + 5.2, LANDMARK_SITE.z + 5.5],
      target: [LANDMARK_SITE.x, LANDMARK_SITE.y + 4.8, LANDMARK_SITE.z - 8],
      duration: 1.35,
    });
    this.setMovementEnabled(true);
    window.dispatchEvent(new CustomEvent('portfolio:pavilion-enter'));
  }

  async exitPavilionInterior() {
    if (!this.engine.camera) return;
    window.dispatchEvent(new CustomEvent('portfolio:pavilion-exit'));
    await this.engine.camera.flyTo({
      position: [82, LANDMARK_SITE.y + 32, LANDMARK_SITE.z + 115],
      target: [LANDMARK_SITE.x, LANDMARK_SITE.y + 14, LANDMARK_SITE.z],
      duration: 1.25,
    });
  }

  async enterProjectsInterior() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(false);
    if (!this._projectsExitBound) {
      this._projectsExitBound = () => this.exitProjectsInterior();
      window.addEventListener('portfolio:projects-request-exit', this._projectsExitBound);
    }
    await this.engine.camera.flyTo({
      position: [PROJECTS_SITE.x, PROJECTS_SITE.y + 3.6, PROJECTS_SITE.z + 5.2],
      target: [PROJECTS_SITE.x, PROJECTS_SITE.y + 3.2, PROJECTS_SITE.z - 2.5],
      duration: 1.35,
    });
    this.setMovementEnabled(true);
    window.dispatchEvent(new CustomEvent('portfolio:projects-enter'));
  }

  async exitProjectsInterior() {
    if (!this.engine.camera) return;
    window.dispatchEvent(new CustomEvent('portfolio:projects-exit'));
    const view = ABOUT_ME_DISTRICT_VIEWS.find((district) => district.id === 'projects');
    if (!view) return;
    await this.engine.camera.flyTo({
      position: view.pos,
      target: view.target,
      duration: 1.25,
    });
  }

  async enterContactInterior() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(false);
    if (!this._contactExitBound) {
      this._contactExitBound = () => this.exitContactInterior();
      window.addEventListener('portfolio:contact-request-exit', this._contactExitBound);
    }
    await this.engine.camera.flyTo({
      position: [CONTACT_SITE.x, CONTACT_SITE.y + 3.2, CONTACT_SITE.z + 4.2],
      target: [CONTACT_SITE.x, CONTACT_SITE.y + 2.8, CONTACT_SITE.z - 5.5],
      duration: 1.35,
    });
    this.setMovementEnabled(true);
    window.dispatchEvent(new CustomEvent('portfolio:contact-enter'));
  }

  async exitContactInterior() {
    if (!this.engine.camera) return;
    window.dispatchEvent(new CustomEvent('portfolio:contact-exit'));
    const view = ABOUT_ME_DISTRICT_VIEWS.find((district) => district.id === 'contact');
    if (!view) return;
    await this.engine.camera.flyTo({
      position: view.pos,
      target: view.target,
      duration: 1.25,
    });
  }

  async enterSkillsInterior() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(false);
    if (!this._skillsExitBound) {
      this._skillsExitBound = () => this.exitSkillsInterior();
      window.addEventListener('portfolio:skills-request-exit', this._skillsExitBound);
    }
    await this.engine.camera.flyTo({
      position: [SKILLS_SITE.x, SKILLS_SITE.y + 3.2, SKILLS_SITE.z + 1.5],
      target: [SKILLS_SITE.x, SKILLS_SITE.y + 3.15, SKILLS_SITE.z - 6.8],
      duration: 0.95,
    });
    this.setMovementEnabled(true);
    window.dispatchEvent(new CustomEvent('portfolio:skills-enter'));
  }

  async exitSkillsInterior() {
    if (!this.engine.camera) return;
    window.dispatchEvent(new CustomEvent('portfolio:skills-exit'));
    const view = ABOUT_ME_DISTRICT_VIEWS.find((district) => district.id === 'skills');
    if (!view) return;
    await this.engine.camera.flyTo({
      position: view.pos,
      target: view.target,
      duration: 1.25,
    });
  }

  async enterAchievementsInterior() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(false);
    if (!this._achievementsExitBound) {
      this._achievementsExitBound = () => this.exitAchievementsInterior();
      window.addEventListener('portfolio:achievements-request-exit', this._achievementsExitBound);
    }
    await this.engine.camera.flyTo({
      position: [ACHIEVEMENTS_SITE.x, ACHIEVEMENTS_SITE.y + 3.6, ACHIEVEMENTS_SITE.z + 4.8],
      target: [ACHIEVEMENTS_SITE.x, ACHIEVEMENTS_SITE.y + 3.0, ACHIEVEMENTS_SITE.z - 5.5],
      duration: 1.35,
    });
    this.setMovementEnabled(true);
    window.dispatchEvent(new CustomEvent('portfolio:achievements-enter'));
  }

  async exitAchievementsInterior() {
    if (!this.engine.camera) return;
    window.dispatchEvent(new CustomEvent('portfolio:achievements-exit'));
    const view = ABOUT_ME_DISTRICT_VIEWS.find((district) => district.id === 'achievements');
    if (!view) return;
    await this.engine.camera.flyTo({
      position: view.pos,
      target: view.target,
      duration: 1.25,
    });
  }

  async focusDestinationExterior(id) {
    if (!this.engine.camera) return;
    const EARTH_TO_DISTRICT = {
      origin: 'origin',
      'innovation-island': 'projects',
      'tech-city': 'skills',
      'achievement-mountain': 'achievements',
      'contact-harbour': 'contact',
    };
    const targetId = EARTH_TO_DISTRICT[id] || id || 'origin';
    if (targetId === 'origin') {
      this.landmarks.setLandmarkHighlight(true);
      await this.engine.camera.flyTo({
        position: [82, LANDMARK_SITE.y + 32, LANDMARK_SITE.z + 115],
        target: [LANDMARK_SITE.x, LANDMARK_SITE.y + 14, LANDMARK_SITE.z],
        duration: 1.25,
      });
      return;
    }
    const view = ABOUT_ME_DISTRICT_VIEWS.find((district) => district.id === targetId);
    if (!view) return;
    this.landmarks.setLandmarkHighlight(false);
    await this.engine.camera.flyTo({
      position: view.pos,
      target: view.target,
      duration: 1.25,
    });
  }

  async focusDestination(id) {
    if (id === 'origin') return this.focusPavilion();
    if (id === 'projects') return this.enterProjectsInterior();
    if (id === 'skills') return this.enterSkillsInterior();
    if (id === 'achievements') return this.enterAchievementsInterior();
    if (id === 'contact') return this.enterContactInterior();
    if (!DESTINATION_IDS.has(id) || !this.engine.camera) return;

    const view = ABOUT_ME_DISTRICT_VIEWS.find((district) => district.id === id);
    if (!view) return;

    this.landmarks.setLandmarkHighlight(false);
    await this.engine.camera.flyTo({
      position: view.pos,
      target: view.target,
      duration: 1.25,
    });
  }

  async focusTransportCentre(id) {
    if (!this.engine.camera) return;

    const view = ABOUT_ME_TRANSPORT_CENTRE_VIEWS.find((centre) => centre.id === id);
    if (!view) return;

    this.landmarks.setLandmarkHighlight(false);
    await this.engine.camera.flyTo({
      position: view.pos,
      target: view.target,
      duration: 1.25,
    });
  }

  async setExploreMode() {
    if (!this.engine.camera) return;
    this.landmarks.setLandmarkHighlight(false);
    await this.engine.camera.flyTo({
      position: [155, 88, 285],
      target: [0, 24, 65],
      duration: 1.25,
    });
  }

  update(delta) {
    if (!this.movementEnabled) return;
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
      const nextGround = sampleWorldHeight(cur.x + desiredX, cur.z + desiredZ);

      // Keep explorer safely on landmass above sea level
      if (nextGround > 0.8 && Math.abs(cur.x + desiredX) < 620 && Math.abs(cur.z + desiredZ) < 620) {
        this.characterController.computeColliderMovement(this.playerCollider, {
          x: desiredX,
          y: -9.81 * dt,
          z: desiredZ,
        });
        const corr = this.characterController.computedMovement();
        const nx = cur.x + corr.x;
        const ny = Math.max(cur.y + corr.y, sampleWorldHeight(nx, cur.z + corr.z) + 1.5);
        const nz = cur.z + corr.z;
        this.playerBody.setNextKinematicTranslation({ x: nx, y: ny, z: nz });

        // Move camera + target smoothly together so orbit/zoom never fights WASD
        cam.controls.getPosition(this._camPos);
        cam.controls.getTarget(this._camTarget);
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

    // Camera terrain, road & building collision guard (prevents clipping inside buildings/ground)
    cam.controls.getPosition(this._camPos);
    let camX = this._camPos.x;
    let camY = this._camPos.y;
    let camZ = this._camPos.z;
    let adjusted = false;

    const minCamY = Math.max(sampleWorldHeight(camX, camZ), 0.5) + 3.2;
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
      cam.controls.setLookAt(
        camX,
        camY,
        camZ,
        this._camTarget.x,
        this._camTarget.y,
        this._camTarget.z,
        false
      );
    }

    // Discovery zone proximity check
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

    if (this.characterController && this.engine.physics?.ready) {
      this.engine.physics.world.removeCharacterController(this.characterController);
    }
    if (this.playerBody && this.engine.physics?.ready) {
      this.engine.physics.world.removeRigidBody(this.playerBody);
    }
    this.characterController = null;
    this.playerBody = null;
    this.playerCollider = null;
  }
}
