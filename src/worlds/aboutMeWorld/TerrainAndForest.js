import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  Fn,
  float,
  mix,
  positionWorld,
  smoothstep,
  texture,
  vec2,
  vertexColor,
} from 'three/tsl';

export const WORLD_TERRAIN_SIZE = 1800;
export const WORLD_TERRAIN_SEGMENTS = 255;

// Master-Planned Hong Kong Island-Inspired Districts & 6 Transport Sites
export const LANDMARK_SITE = { x: 0, y: 26.0, z: -72, radius: 62 };
export const CITY_CENTER_SITE = { x: 0, y: 8.5, z: 120 };
export const RESIDENTIAL_SITE = { x: -245, y: 11.0, z: 155 };
export const WATERFRONT_SITE = { x: 20, y: 4.5, z: 285 };
export const HARBOUR_SITE = { x: 110, y: 2.2, z: 365 };
export const AIRPORT_SITE = { x: -335, y: 8.5, z: -45 };
export const HELIPAD_SITE = { x: 315, y: 14.0, z: -25 };
export const BUS_TERMINAL_SITE = { x: 150, y: 8.5, z: 188 };
export const RAIL_STATION_SITE = { x: -100, y: 8.5, z: 85 };
export const CAR_PARKING_SITE = { x: 56, z: 174 };
export const UPPER_LAKE_SITE = { x: -240, y: 66.0, z: -310, radius: 38 };
export const LOWER_LAKE_SITE = { x: -195, y: 18.0, z: -155, radius: 44 };
export const LIGHTHOUSE_SITE = { x: 420, y: 32.0, z: 135, radius: 34 };
export const PROJECTS_SITE = { x: -300, y: 14.08, z: 300, halfWidth: 18, halfDepth: 18, radius: 26 };
export const SKILLS_SITE = { x: 348, y: 10.12, z: 72, halfWidth: 20, halfDepth: 16, radius: 26 };
export const ACHIEVEMENTS_SITE = { x: -153, y: 4.98, z: -80, halfWidth: 18, halfDepth: 18, radius: 26 };
export const CONTACT_SITE = { x: 268, y: 5.5, z: 294, halfWidth: 16, halfDepth: 12, radius: 21 };

function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothstepJS(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash01(ix * 57.0 + iz * 131.0);
  const b = hash01((ix + 1) * 57.0 + iz * 131.0);
  const c = hash01(ix * 57.0 + (iz + 1) * 131.0);
  const d = hash01((ix + 1) * 57.0 + (iz + 1) * 131.0);

  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

function fbm4(x, z) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < 4; i += 1) {
    const rx = x * freq * 0.866 - z * freq * 0.5;
    const rz = x * freq * 0.5 + z * freq * 0.866;
    sum += amp * (valueNoise2D(rx, rz) * 2 - 1);
    freq *= 2.07;
    amp *= 0.5;
  }
  return sum;
}

function ridgedFbm6(x, z) {
  const wx = x * 0.0028 + fbm4(x * 0.0022 + 3.1, z * 0.0022 - 1.7) * 0.95;
  const wz = z * 0.0028 + fbm4(x * 0.0022 - 5.4, z * 0.0022 + 4.2) * 0.95;

  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;

  for (let i = 0; i < 6; i += 1) {
    const rx = wx * freq * 0.8 - wz * freq * 0.6;
    const rz = wx * freq * 0.6 + wz * freq * 0.8;
    const n = valueNoise2D(rx + i * 17.3, rz - i * 11.7) * 2 - 1;
    let signal = 1.0 - Math.sqrt(n * n + 0.018);
    signal = signal * signal * weight;
    weight = Math.max(0, Math.min(1, signal * 1.85));
    sum += signal * amp;
    freq *= 2.08;
    amp *= 0.51;
  }
  return sum;
}

/**
 * Narrower natural stream flowing along the western green belt (x ~ -135)
 * into the western harbour cove, leaving the City Centre basin completely open!
 */
export function sampleRiverCenterX(z) {
  const t = Math.max(0, Math.min(1, (z + 150) / 515));
  return -190 + t * 82 + Math.sin(z * 0.018) * 18;
}

/**
 * Hong Kong Island-inspired 1800m x 1800m topography:
 * - Scenic Victoria-Peak-style mountain backdrop in the north (z < -175), NOT an enclosed wall
 * - Broad stepped urban waterfront basin (City Centre + Residential + Commercial Waterfront)
 * - Eastern coastal cliffs, sandy beach cove & lighthouse headland
 */
export function sampleWorldHeight(x, z) {
  const angle = Math.atan2(z, x);
  const coastWarp = fbm4(x * 0.0036, z * 0.0036) * 68;
  const coastNoise =
    Math.sin(angle * 3.0 + 0.5) * 48 +
    Math.cos(angle * 5.0 - 0.85) * 26 +
    coastWarp;

  // Wide Southern Harbour Bay (x: -90..+240, z > 305)
  const bayDist = Math.hypot((x - 75) * 0.62, z - 365);
  const bayCarve = Math.exp(-(bayDist * bayDist) / (155 * 155)) * 145;

  const r = Math.hypot(x * 0.88, z * 1.02) + bayCarve;
  const coastR = 595 + coastNoise;

  const landMask = 1 - smoothstepJS(coastR - 110, coastR + 35, r);
  let h = -20 + landMask * 25.0;

  // Gentle organic terrain relief outside urban pads
  const valleyRelief =
    fbm4(x * 0.0042 + 1.4, z * 0.0042 - 0.8) * 16.0 +
    fbm4(x * 0.011 - 3.2, z * 0.011 + 2.1) * 4.5;
  h += valleyRelief * smoothstepJS(0.16, 0.82, landMask);

  if (landMask > 0.72) {
    h = Math.max(h, 3.0 + (landMask - 0.72) * 7.0);
  }

  // Scenic Northern Mountain Backdrop (Victoria Peak inspired, z < -165, open to east/south)
  const northEnv =
    smoothstepJS(-135, -295, z) *
    smoothstepJS(560, 260, Math.abs(x + 40)) *
    smoothstepJS(-610, -440, z);
  const ridges = ridgedFbm6(x, z);
  const mtnH = (ridges * 142.0 + Math.max(0, ridges - 0.44) * 42.0) * northEnv;
  h += mtnH * smoothstepJS(0.15, 0.85, landMask);

  // Eastern Coastal Headland & Lighthouse Cliffs
  const eastEnv = smoothstepJS(275, 430, x) * smoothstepJS(290, 110, Math.abs(z - 135));
  h += ridgedFbm6(x + 480, z - 240) * 32.0 * eastEnv * smoothstepJS(0.15, 0.72, landMask);
  const lhDist = Math.hypot(x - LIGHTHOUSE_SITE.x, z - LIGHTHOUSE_SITE.z);
  h = THREE.MathUtils.lerp(h, LIGHTHOUSE_SITE.y, 1 - smoothstepJS(24, 56, lhDist));

  // Upper & Lower Mountain Lakes
  const upperDist = Math.hypot((x - UPPER_LAKE_SITE.x) * 0.9, (z - UPPER_LAKE_SITE.z) * 1.1);
  h = THREE.MathUtils.lerp(h, 60.0, 1 - smoothstepJS(28, 52, upperDist));

  const lowerDist = Math.hypot((x - LOWER_LAKE_SITE.x) * 0.85, (z - LOWER_LAKE_SITE.z) * 1.05);
  h = THREE.MathUtils.lerp(h, 13.5, 1 - smoothstepJS(32, 58, lowerDist));

  // Narrower Natural Stream along Western Green Belt (-190 -> -108)
  if (z > -150 && z < 360) {
    const t = Math.max(0, Math.min(1, (z + 150) / 515));
    const riverX = sampleRiverCenterX(z);
    const riverDist = Math.abs(x - riverX);
    const riverCarve = 1 - smoothstepJS(5.5, 16, riverDist);
    const targetBed = THREE.MathUtils.lerp(13.0, -4.0, smoothstepJS(0.0, 0.88, t));
    h = THREE.MathUtils.lerp(h, targetBed, riverCarve * 0.92);
  }

  // Broad Stepped Urban Terraces:
  // 1. Foothill Landmark Terrace (0, 26, -72)
  const padDist = Math.hypot((x - LANDMARK_SITE.x) * 0.78, z - LANDMARK_SITE.z);
  h = THREE.MathUtils.lerp(h, LANDMARK_SITE.y, 1 - smoothstepJS(62, 102, padDist));

  // 2. Modern City Centre & East Commercial/Civic Basin (x: -115..+295, z: 25..225 -> y = 8.5m)
  const cityDist = Math.hypot((x - 85) * 0.44, (z - 125) * 0.85);
  h = THREE.MathUtils.lerp(h, CITY_CENTER_SITE.y, 1 - smoothstepJS(95, 145, cityDist));

  // 3. Expanded Residential Neighbourhood Terrace (x: -365..-135, z: 55..265 -> y = 11.0m)
  const resDist = Math.hypot((x - RESIDENTIAL_SITE.x) * 0.72, (z - RESIDENTIAL_SITE.z) * 0.85);
  h = THREE.MathUtils.lerp(h, RESIDENTIAL_SITE.y, 1 - smoothstepJS(85, 130, resDist));

  // 4. Commercial Waterfront Promenade (x: -110..+240, z: 235..325 -> y = 4.5m)
  const wfDist = Math.hypot((x - 65) * 0.52, (z - 280) * 1.4);
  h = THREE.MathUtils.lerp(h, WATERFRONT_SITE.y, 1 - smoothstepJS(72, 118, wfDist));

  // 5. Western Airport Flat Plain (260m x 95m at (-335, -45) -> y = 8.5m)
  const apDist = Math.hypot((x - AIRPORT_SITE.x) * 0.42, (z - AIRPORT_SITE.z) * 1.15);
  h = THREE.MathUtils.lerp(h, AIRPORT_SITE.y, 1 - smoothstepJS(55, 88, apDist));

  // 6. Eastern Elevated Helipad Terrace ((315, -25) -> y = 14.0m)
  const heliDist = Math.hypot(x - HELIPAD_SITE.x, z - HELIPAD_SITE.z);
  h = THREE.MathUtils.lerp(h, HELIPAD_SITE.y, 1 - smoothstepJS(32, 58, heliDist));

  // 7. Reserved destination pads on the About island
  const projectsDist = Math.hypot(x - PROJECTS_SITE.x, z - PROJECTS_SITE.z);
  h = THREE.MathUtils.lerp(
    h,
    PROJECTS_SITE.y,
    1 - smoothstepJS(PROJECTS_SITE.radius, PROJECTS_SITE.radius + 4, projectsDist)
  );

  const skillsDist = Math.hypot(x - SKILLS_SITE.x, z - SKILLS_SITE.z);
  h = THREE.MathUtils.lerp(
    h,
    SKILLS_SITE.y,
    1 - smoothstepJS(SKILLS_SITE.radius, SKILLS_SITE.radius + 4, skillsDist)
  );

  const achievementsDist = Math.hypot(x - ACHIEVEMENTS_SITE.x, z - ACHIEVEMENTS_SITE.z);
  h = THREE.MathUtils.lerp(
    h,
    ACHIEVEMENTS_SITE.y,
    1 - smoothstepJS(ACHIEVEMENTS_SITE.radius, ACHIEVEMENTS_SITE.radius + 4, achievementsDist)
  );

  const contactDist = Math.hypot(x - CONTACT_SITE.x, z - CONTACT_SITE.z);
  h = THREE.MathUtils.lerp(
    h,
    CONTACT_SITE.y,
    1 - smoothstepJS(CONTACT_SITE.radius, CONTACT_SITE.radius + 4, contactDist)
  );

  return h;
}

function createSeamlessDetailTexture(baseRgb, speckRgbA, speckRgbB, contrast = 28) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const nx = (x / size) * Math.PI * 2;
      const ny = (y / size) * Math.PI * 2;
      const macro =
        Math.sin(nx * 3 + Math.cos(ny * 2)) * 0.5 +
        Math.cos(ny * 4 - Math.sin(nx * 3)) * 0.5;
      const grain = (hash01(x * 13.7 + y * 97.3) - 0.5) * contrast;
      const blend = Math.max(0, Math.min(1, 0.5 + macro * 0.35));

      const r = baseRgb[0] * (1 - blend * 0.25) + (blend > 0.5 ? speckRgbA[0] : speckRgbB[0]) * (blend * 0.25) + grain;
      const g = baseRgb[1] * (1 - blend * 0.25) + (blend > 0.5 ? speckRgbA[1] : speckRgbB[1]) * (blend * 0.25) + grain;
      const b = baseRgb[2] * (1 - blend * 0.25) + (blend > 0.5 ? speckRgbA[2] : speckRgbB[2]) * (blend * 0.25) + grain;

      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default class TerrainAndForest {
  constructor({ engine }) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'AboutMeTerrainAndForest';
    this.heightfieldBody = null;
    this.heightfieldCollider = null;
    this.textures = [];
    this.stats = {
      terrainSize: `${WORLD_TERRAIN_SIZE}m × ${WORLD_TERRAIN_SIZE}m`,
      treeInstances: 0,
      rockInstances: 0,
    };
  }

  async init(parentGroup) {
    this._buildTerrainMesh();
    this._buildDistantArchipelago();
    this._buildRapierHeightfield();
    await this._buildParkAndGreenBeltTrees();
    parentGroup.add(this.group);
  }

  _buildTerrainMesh() {
    const geo = new THREE.PlaneGeometry(
      WORLD_TERRAIN_SIZE,
      WORLD_TERRAIN_SIZE,
      WORLD_TERRAIN_SEGMENTS,
      WORLD_TERRAIN_SEGMENTS
    );
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, sampleWorldHeight(x, z));
    }
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color('#ead4a4');
    const cGrass = new THREE.Color('#4a8c44');
    const cForest = new THREE.Color('#366f37');
    const cRock = new THREE.Color('#8e939a');
    const cAlpine = new THREE.Color('#e2e8f0');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = norm.getY(i);
      const n = hash01(x * 0.21 + z * 0.53);

      if (y < 3.6) {
        tmp.copy(cSand).lerp(cGrass, smoothstepJS(1.5, 3.6, y));
      } else if (y < 36) {
        tmp.copy(cGrass).lerp(cForest, n * 0.6);
      } else if (y < 72) {
        tmp.copy(cForest).lerp(cRock, smoothstepJS(54, 72, y));
      } else if (y < 110) {
        tmp.copy(cRock);
      } else {
        tmp.copy(cRock).lerp(cAlpine, smoothstepJS(108, 138, y));
      }

      if (y > 2.4 && ny < 0.86) {
        tmp.lerp(cRock, smoothstepJS(0.86, 0.56, ny));
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const grassTex = createSeamlessDetailTexture([188, 214, 168], [148, 182, 128], [210, 224, 182], 32);
    const rockTex = createSeamlessDetailTexture([198, 200, 204], [145, 148, 154], [226, 225, 221], 46);
    this.textures.push(grassTex, rockTex);

    const terrainColorNode = Fn(() => {
      const base = vertexColor();
      const wp = positionWorld;
      const grassDetail = texture(grassTex, vec2(wp.x.mul(0.032), wp.z.mul(0.032))).rgb;
      const rockDetail = texture(rockTex, vec2(wp.x.mul(0.024).add(wp.y.mul(0.018)), wp.z.mul(0.024))).rgb;
      const rockMask = smoothstep(float(38.0), float(75.0), wp.y);
      const detail = mix(grassDetail, rockDetail, rockMask);
      return base.mul(detail).mul(1.22);
    });

    const mat = new MeshStandardNodeMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    mat.colorNode = terrainColorNode();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    this.group.add(mesh);
  }

  _buildDistantArchipelago() {
    const distant = [
      { pos: [-1350, -3, -1180], rx: 310, h: 86, rz: 240, rot: 0.4 },
      { pos: [1480, -3, -1040], rx: 360, h: 102, rz: 260, rot: -0.55 },
      { pos: [-1520, -3, 740], rx: 270, h: 68, rz: 210, rot: 1.1 },
      { pos: [1380, -3, 1080], rx: 250, h: 58, rz: 205, rot: -0.85 },
    ];
    const mat = new THREE.MeshStandardMaterial({ color: '#456a58', roughness: 0.94 });

    distant.forEach((cfg, idx) => {
      // Displaced multi-ridge island silhouette (replaces artificial ConeGeometry)
      const geo = new THREE.PlaneGeometry(cfg.rx * 2, cfg.rz * 2, 24, 24);
      geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const vx = p.getX(i) / cfg.rx;
        const vz = p.getZ(i) / cfg.rz;
        const d = Math.hypot(vx, vz);
        const mask = Math.max(0, 1 - smoothstepJS(0.25, 0.98, d));
        const ridge = ridgedFbm6(p.getX(i) + idx * 310, p.getZ(i) - idx * 220);
        p.setY(i, -6 + mask * (cfg.h * (0.45 + ridge * 0.75)));
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...cfg.pos);
      mesh.rotation.y = cfg.rot;
      this.group.add(mesh);
    });

    const stackMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.92 });
    [
      { pos: [575, -2, 210], s: [22, 34, 18] },
      { pos: [615, -2, 270], s: [14, 24, 15] },
      { pos: [-590, -2, 240], s: [24, 30, 19] },
    ].forEach((st) => {
      const g = new THREE.DodecahedronGeometry(1, 1);
      g.translate(0, 0.45, 0);
      const m = new THREE.Mesh(g, stackMat);
      m.position.set(...st.pos);
      m.scale.set(...st.s);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    });
  }

  _buildRapierHeightfield() {
    if (!this.engine.physics?.ready) return;
    const { RAPIER, world } = this.engine.physics;
    const n = WORLD_TERRAIN_SEGMENTS;
    const count = n + 1;
    const heights = new Float32Array(count * count);

    for (let ix = 0; ix < count; ix += 1) {
      const x = -WORLD_TERRAIN_SIZE * 0.5 + (ix / n) * WORLD_TERRAIN_SIZE;
      for (let iz = 0; iz < count; iz += 1) {
        const z = -WORLD_TERRAIN_SIZE * 0.5 + (iz / n) * WORLD_TERRAIN_SIZE;
        heights[ix * count + iz] = sampleWorldHeight(x, z);
      }
    }

    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0, 0);
    this.heightfieldBody = world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.heightfield(n, n, heights, {
      x: WORLD_TERRAIN_SIZE,
      y: 1.0,
      z: WORLD_TERRAIN_SIZE,
    });
    this.heightfieldCollider = world.createCollider(colliderDesc, this.heightfieldBody);
  }

  /**
   * Natural tree clusters ONLY in the mountain green belt, coastal coves, and parks
   * (reduced density so the modern city skyline & neighbourhoods dominate cleanly).
   */
  async _buildParkAndGreenBeltTrees() {
    const isMobile = this.engine.viewport.width < 768;
    const maxTrees = isMobile ? 160 : 250;
    const maxRocks = isMobile ? 55 : 95;
    const destinationClearance = 12;
    const destinationSites = [PROJECTS_SITE, SKILLS_SITE, ACHIEVEMENTS_SITE, CONTACT_SITE];
    const relocatedDestinationSites = [PROJECTS_SITE, ACHIEVEMENTS_SITE];
    const isInDestinationClearance = (x, z, sites = destinationSites) =>
      sites.some(
        (site) =>
          Math.abs(x - site.x) < site.halfWidth + destinationClearance &&
          Math.abs(z - site.z) < site.halfDepth + destinationClearance
      );

    const speciesBuckets = {
      palm: { url: '/models/env/PalmTree_1.glb', transforms: [] },
      common1: { url: '/models/env/CommonTree_1.glb', transforms: [] },
      common3: { url: '/models/env/CommonTree_3.glb', transforms: [] },
      birch: { url: '/models/env/BirchTree_1.glb', transforms: [] },
      pine: { url: '/models/env/PineTree_2.glb', transforms: [] },
    };

    let totalTrees = 0;
    for (let i = 0; i < 1600 && totalTrees < maxTrees; i += 1) {
      const a = hash01(i * 3.17) * Math.PI * 2;
      const r = 90 + hash01(i * 7.43) * 450;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = sampleWorldHeight(x, z);

      if (y < 2.2 || y > 82) continue;
      // Exclude established city, transport, landmark, and destination areas.
      if (x > -155 && x < 310 && z > 10 && z < 345) continue;
      if (x > -375 && x < -115 && z > 45 && z < 285) continue;
      if (x > -475 && x < -195 && z > -105 && z < 25) continue; // Keep Airport runway & approach clear
      if (Math.hypot(x - HELIPAD_SITE.x, z - HELIPAD_SITE.z) < 46) continue; // Keep Helipad clear
      if (Math.hypot(x - LANDMARK_SITE.x, z - LANDMARK_SITE.z) < 88) continue;
      if (Math.hypot(x - UPPER_LAKE_SITE.x, z - UPPER_LAKE_SITE.z) < 46) continue;
      if (Math.hypot(x - LOWER_LAKE_SITE.x, z - LOWER_LAKE_SITE.z) < 52) continue;
      if (Math.hypot(x - LIGHTHOUSE_SITE.x, z - LIGHTHOUSE_SITE.z) < 42) continue;
      if (z > -150 && z < 360 && Math.abs(x - sampleRiverCenterX(z)) < 18) continue;
      // Keep local tree crowns clear of reserved destination plots and entrances.
      if (isInDestinationClearance(x, z)) continue;

      let bucketKey = 'common1';
      if (y < 6.5) bucketKey = 'palm';
      else if (y > 38) bucketKey = 'pine';
      else if (hash01(i * 11.3) > 0.62) bucketKey = 'birch';
      else if (hash01(i * 5.7) > 0.5) bucketKey = 'common3';

      speciesBuckets[bucketKey].transforms.push({
        pos: [x, y - 0.3, z],
        rotY: hash01(i * 13.3) * Math.PI * 2,
        targetHeight: bucketKey === 'palm' ? 12 + hash01(i * 19.1) * 4.5 : 13 + hash01(i * 19.1) * 6.5,
      });
      totalTrees += 1;
    }

    const rockBuckets = {
      rock4: { url: '/models/env/Rock_4.glb', transforms: [] },
      rockMoss: { url: '/models/env/Rock_Moss_2.glb', transforms: [] },
    };
    let totalRocks = 0;
    for (let i = 0; i < 900 && totalRocks < maxRocks; i += 1) {
      const a = hash01(i * 4.13) * Math.PI * 2;
      const r = 420 + hash01(i * 6.71) * 165;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = sampleWorldHeight(x, z);
      if (y < -0.2 || y > 26) continue;
      if (x > -100 && x < 260 && z > 250) continue; // Keep harbour seawall clean
      if (x > -475 && x < -195 && z > -105 && z < 35) continue; // Keep Airport runway clear of rocks
      if (isInDestinationClearance(x, z, relocatedDestinationSites)) continue;

      const key = totalRocks % 2 === 0 ? 'rock4' : 'rockMoss';
      rockBuckets[key].transforms.push({
        pos: [x, y - 0.35, z],
        rotY: hash01(i * 9.7) * Math.PI * 2,
        targetHeight: 3.4 + hash01(i * 17.1) * 4.2,
      });
      totalRocks += 1;
    }

    const allBuckets = [...Object.entries(speciesBuckets), ...Object.entries(rockBuckets)];
    const dummy = new THREE.Object3D();

    await Promise.all(
      allBuckets.map(async ([key, bucket]) => {
        if (bucket.transforms.length === 0) return;
        const gltf = await this.engine.resources.loadGLTF(`env-${key}`, bucket.url, {
          preferOptimized: true,
        });

        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(root);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const normScale = rawSize.y > 0.001 ? 1.0 / rawSize.y : 1.0;
        const baseOffsetY = -rawBox.min.y;
        const centerOffsetX = -(rawBox.min.x + rawBox.max.x) * 0.5;
        const centerOffsetZ = -(rawBox.min.z + rawBox.max.z) * 0.5;

        root.traverse((child) => {
          if (!child.isMesh) return;
          const bakedGeo = child.geometry.clone();
          bakedGeo.applyMatrix4(child.matrixWorld);
          bakedGeo.translate(centerOffsetX, baseOffsetY, centerOffsetZ);
          bakedGeo.scale(normScale, normScale, normScale);
          bakedGeo.computeBoundingBox();
          bakedGeo.computeBoundingSphere();

          const imesh = new THREE.InstancedMesh(
            bakedGeo,
            child.material,
            bucket.transforms.length
          );
          imesh.castShadow = true;
          imesh.receiveShadow = true;
          imesh.frustumCulled = false;

          bucket.transforms.forEach((tr, idx) => {
            dummy.position.set(tr.pos[0], tr.pos[1], tr.pos[2]);
            dummy.rotation.set(0, tr.rotY, 0);
            dummy.scale.setScalar(tr.targetHeight);
            dummy.updateMatrix();
            imesh.setMatrixAt(idx, dummy.matrix);
          });
          imesh.instanceMatrix.needsUpdate = true;
          imesh.computeBoundingSphere();
          this.group.add(imesh);
        });
      })
    );

    this.stats.treeInstances = totalTrees;
    this.stats.rockInstances =
      rockBuckets.rock4.transforms.length + rockBuckets.rockMoss.transforms.length;
  }

  destroy() {
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
    if (this.engine.physics?.ready && this.heightfieldBody) {
      this.engine.physics.world.removeRigidBody(this.heightfieldBody);
      this.heightfieldBody = null;
      this.heightfieldCollider = null;
    }
  }
}
