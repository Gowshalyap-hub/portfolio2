import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  HARBOUR_SITE,
  LANDMARK_SITE,
  LIGHTHOUSE_SITE,
  sampleWorldHeight,
} from './TerrainAndForest';

/**
 * Stage D: Realistic Rigged Humans (Walk/Idle), Properly Scaled Soaring Birds,
 * Moving Offshore Boats, and Subtle Breeze Animations.
 */
export default class LivingEntities {
  constructor({ engine }) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'AboutMeLivingEntities';
    this.mixers = [];
    this.walkers = [];
    this.birds = [];
    this.boats = [];
  }

  async init(parentGroup) {
    const [michelleGltf, rpmGltf, soldierGltf, storkGltf, flamingoGltf, sailGltf, boatGltf] =
      await Promise.all([
        this.engine.resources.loadGLTF('human-michelle', '/models/env/Michelle.glb', {
          preferOptimized: true,
        }),
        this.engine.resources.loadGLTF('human-rpm', '/models/env/readyplayer.me.glb', {
          preferOptimized: true,
        }),
        this.engine.resources.loadGLTF('anim-soldier', '/models/env/Soldier.glb', {
          preferOptimized: true,
        }),
        this.engine.resources.loadGLTF('bird-stork', '/models/env/Stork.glb', {
          preferOptimized: true,
        }),
        this.engine.resources.loadGLTF('bird-flamingo', '/models/env/Flamingo.glb', {
          preferOptimized: true,
        }),
        this.engine.resources.loadGLTF('ship-sail', '/models/env/BoatWSail.glb', {
          preferOptimized: true,
        }),
        this.engine.resources.loadGLTF('ship-boat', '/models/env/Boat.glb', {
          preferOptimized: true,
        }),
      ]);

    const walkClip =
      soldierGltf.animations.find((a) => a.name.toLowerCase().includes('walk')) ||
      soldierGltf.animations[0];
    const idleClip =
      soldierGltf.animations.find((a) => a.name.toLowerCase().includes('idle')) ||
      soldierGltf.animations[0];

    const spawnHuman = ({ gltf, mode, center, radius, speed, phase, pos, rotY }) => {
      const char = cloneSkinned(gltf.scene);
      char.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(char);
      const size = new THREE.Vector3();
      box.getSize(size);
      const normScale = size.y > 0.001 ? 2.15 / size.y : 1.15;
      char.scale.setScalar(normScale);
      char.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      const mixer = new THREE.AnimationMixer(char);
      const clip = mode === 'idle' ? idleClip : walkClip;
      if (clip) mixer.clipAction(clip).play();
      this.mixers.push(mixer);

      if (mode === 'walk') {
        this.walkers.push({ mesh: char, center, radius, speed, phase });
      } else {
        char.position.set(...pos);
        char.rotation.y = rotY;
      }
      this.group.add(char);
    };

    // 1. About Me Landmark Plaza walkers & visitors
    spawnHuman({
      gltf: michelleGltf,
      mode: 'walk',
      center: [LANDMARK_SITE.x, LANDMARK_SITE.z],
      radius: 36,
      speed: 0.11,
      phase: 0,
    });
    spawnHuman({
      gltf: rpmGltf,
      mode: 'walk',
      center: [LANDMARK_SITE.x, LANDMARK_SITE.z],
      radius: 40,
      speed: -0.09,
      phase: 2.3,
    });
    spawnHuman({
      gltf: michelleGltf,
      mode: 'idle',
      pos: [12, LANDMARK_SITE.y + 1.5, LANDMARK_SITE.z + 44],
      rotY: -0.45,
    });
    spawnHuman({
      gltf: rpmGltf,
      mode: 'idle',
      pos: [-11, LANDMARK_SITE.y + 1.5, LANDMARK_SITE.z + 46],
      rotY: 0.55,
    });

    // 2. City Centre Sidewalk Pedestrians & Park Visitors
    [
      [-69, 95, 0.1],
      [-69, 175, 3.0],
      [21, 108, -0.4],
      [21, 195, 2.5],
      [111, 120, 0.2],
      [-110, 80, 0.8],
      [-232, 138, 1.2],
    ].forEach(([cx, cz, rot], idx) => {
      const cy = Math.max(sampleWorldHeight(cx, cz), 2.5) + 0.25;
      spawnHuman({
        gltf: idx % 2 === 0 ? michelleGltf : rpmGltf,
        mode: 'idle',
        pos: [cx, cy, cz],
        rotY: rot,
      });
    });

    // 3. Bustling Harbour Waterfront Boardwalk, Cafes & Marina Pier Visitors
    [
      [-74, HARBOUR_SITE.y + 3.85, -10, 0.2],
      [-48, HARBOUR_SITE.y + 3.85, -8, -0.5],
      [-22, HARBOUR_SITE.y + 3.85, -9, 0.4],
      [4, HARBOUR_SITE.y + 3.85, -7, -0.3],
      [30, HARBOUR_SITE.y + 3.85, -10, 0.6],
      [-68, HARBOUR_SITE.y + 1.65, 16, 0.15],
      [0, HARBOUR_SITE.y + 1.65, 22, -0.25],
      [68, HARBOUR_SITE.y + 1.65, 18, 0.3],
    ].forEach(([hx, hy, hz, rot], idx) => {
      spawnHuman({
        gltf: idx % 2 === 0 ? michelleGltf : rpmGltf,
        mode: 'idle',
        pos: [HARBOUR_SITE.x + hx, hy, HARBOUR_SITE.z + hz],
        rotY: rot,
      });
    });

    // 4. Lighthouse Visitor
    spawnHuman({
      gltf: michelleGltf,
      mode: 'idle',
      pos: [LIGHTHOUSE_SITE.x - 9, LIGHTHOUSE_SITE.y + 0.8, LIGHTHOUSE_SITE.z + 4],
      rotY: 0.8,
    });

    // Natural-scaled soaring birds flying around island perimeter, coastline, skyline & mountains
    const spawnBird = (
      gltf,
      { center = [0, 0], radius, altitude, speed, phase, targetHeight = 1.15, flapSpeed = 1.0 }
    ) => {
      const bird = cloneSkinned(gltf.scene);
      bird.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(bird);
      const size = new THREE.Vector3();
      box.getSize(size);
      const normScale = size.y > 0.001 ? targetHeight / size.y : 0.22;
      bird.scale.setScalar(normScale);
      const mixer = new THREE.AnimationMixer(bird);
      if (gltf.animations?.[0]) {
        const action = mixer.clipAction(gltf.animations[0]);
        action.timeScale = flapSpeed;
        action.time = (phase * 1.3) % 2.0;
        action.play();
      }
      this.mixers.push(mixer);
      this.birds.push({ mesh: bird, center, radius, altitude, speed, phase });
      this.group.add(bird);
    };

    // 1. Coastal Perimeter & Harbour Soaring Group (4 birds)
    spawnBird(storkGltf, { center: [20, 60], radius: 390, altitude: 52, speed: 0.065, phase: 0.4, targetHeight: 1.25, flapSpeed: 0.95 });
    spawnBird(flamingoGltf, { center: [20, 60], radius: 420, altitude: 60, speed: -0.055, phase: 2.1, targetHeight: 1.1, flapSpeed: 1.1 });
    spawnBird(storkGltf, { center: [20, 60], radius: 445, altitude: 48, speed: 0.05, phase: 4.3, targetHeight: 1.2, flapSpeed: 0.9 });
    spawnBird(flamingoGltf, { center: [95, 290], radius: 145, altitude: 40, speed: 0.095, phase: 1.2, targetHeight: 1.05, flapSpeed: 1.18 });

    // 2. City Skyline & Valley Crossing Flock (4 birds in loose group)
    spawnBird(storkGltf, { center: [10, 95], radius: 225, altitude: 72, speed: 0.08, phase: 0.2, targetHeight: 1.15, flapSpeed: 1.05 });
    spawnBird(storkGltf, { center: [10, 95], radius: 235, altitude: 76, speed: 0.08, phase: 0.42, targetHeight: 1.1, flapSpeed: 0.98 });
    spawnBird(flamingoGltf, { center: [10, 95], radius: 215, altitude: 68, speed: 0.08, phase: 0.65, targetHeight: 1.05, flapSpeed: 1.12 });
    spawnBird(storkGltf, { center: [-45, 115], radius: 185, altitude: 62, speed: -0.075, phase: 3.1, targetHeight: 1.2, flapSpeed: 0.92 });

    // 3. Lighthouse & Eastern Cove Flock (3 birds)
    spawnBird(flamingoGltf, { center: [340, 145], radius: 135, altitude: 44, speed: 0.09, phase: 0.8, targetHeight: 1.1, flapSpeed: 1.08 });
    spawnBird(storkGltf, { center: [340, 145], radius: 150, altitude: 50, speed: 0.085, phase: 1.3, targetHeight: 1.18, flapSpeed: 0.96 });
    spawnBird(flamingoGltf, { center: [340, 145], radius: 120, altitude: 38, speed: -0.095, phase: 4.0, targetHeight: 1.05, flapSpeed: 1.15 });

    // 4. Northern Mountain & Lake Glide Group (3 birds)
    spawnBird(storkGltf, { center: [-110, -185], radius: 155, altitude: 82, speed: 0.07, phase: 1.7, targetHeight: 1.3, flapSpeed: 0.88 });
    spawnBird(storkGltf, { center: [-110, -185], radius: 170, altitude: 88, speed: 0.068, phase: 2.0, targetHeight: 1.25, flapSpeed: 0.94 });
    spawnBird(flamingoGltf, { center: [-110, -185], radius: 140, altitude: 76, speed: -0.072, phase: 5.1, targetHeight: 1.15, flapSpeed: 1.04 });

    // Slowly cruising offshore boats
    const spawnBoat = (gltf, { radius, speed, phase, targetHeight }) => {
      const clone = gltf.scene.clone(true);
      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      box.getSize(size);
      const s = size.y > 0.001 ? targetHeight / size.y : 1;
      clone.scale.setScalar(s);
      clone.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.boats.push({ mesh: clone, radius, speed, phase });
      this.group.add(clone);
    };

    spawnBoat(sailGltf, { radius: 660, speed: 0.025, phase: 0.9, targetHeight: 13 });
    spawnBoat(boatGltf, { radius: 615, speed: -0.032, phase: 3.6, targetHeight: 5.8 });

    parentGroup.add(this.group);
  }

  update(delta, elapsed) {
    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < this.mixers.length; i += 1) {
      this.mixers[i].update(dt);
    }

    for (let i = 0; i < this.walkers.length; i += 1) {
      const w = this.walkers[i];
      const t = elapsed * w.speed + w.phase;
      const x = w.center[0] + Math.cos(t) * w.radius;
      const z = w.center[1] + Math.sin(t) * w.radius;
      const y = Math.max(sampleWorldHeight(x, z), LANDMARK_SITE.y + 1.5);
      w.mesh.position.set(x, y, z);
      w.mesh.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
    }

    for (let i = 0; i < this.birds.length; i += 1) {
      const b = this.birds[i];
      const t = elapsed * b.speed + b.phase;
      const cx = b.center?.[0] ?? 0;
      const cz = b.center?.[1] ?? 0;
      const dir = b.speed >= 0 ? 1 : -1;
      b.mesh.position.set(
        cx + Math.cos(t) * b.radius,
        b.altitude + Math.sin(t * 2.2) * 3.5,
        cz + Math.sin(t) * b.radius
      );
      b.mesh.rotation.y = Math.atan2(-Math.sin(t) * dir, Math.cos(t) * dir);
    }

    for (let i = 0; i < this.boats.length; i += 1) {
      const bt = this.boats[i];
      const t = elapsed * bt.speed + bt.phase;
      bt.mesh.position.set(
        Math.cos(t) * bt.radius,
        Math.sin(elapsed * 1.4 + bt.phase) * 0.25 - 0.1,
        Math.sin(t) * bt.radius
      );
      bt.mesh.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
    }
  }

  destroy() {
    this.mixers.forEach((m) => m.stopAllAction());
    this.mixers = [];
  }
}
