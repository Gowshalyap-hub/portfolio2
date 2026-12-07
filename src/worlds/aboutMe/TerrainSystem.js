import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  Fn,
  cos,
  float,
  mix,
  positionWorld,
  sin,
  vec3,
  vertexColor,
} from 'three/tsl';

export const TERRAIN_SIZE = 1400;
export const TERRAIN_SEGMENTS = 255; // 256 x 256 heightfield vertices (65,536 vertices)

export const LANDMARK_TERRACE = { x: 0, y: 22.0, z: -30, radius: 52 };
export const UPPER_LAKE = { x: -140, y: 54.0, z: -230, radius: 38 };
export const LOWER_LAKE = { x: -95, y: 15.5, z: -120, radius: 48 };
export const LIGHTHOUSE_HEADLAND = { x: 340, y: 32.0, z: 125, radius: 34 };
export const HARBOUR_BAY = { x: 110, z: 310 };

function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 2D smooth value noise for geological FBM & domain warping
 */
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

/**
 * 4-octave smooth FBM for domain warping and rolling valleys
 */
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

/**
 * Domain-warped 6-octave ridged multifractal FBM:
 * Produces sharp geological mountain ridges, branching spurs, V-gullies, and crags.
 */
function ridgedFbm6(x, z) {
  // Domain warp coordinates so ridges bend and branch organically
  const wx = x * 0.0036 + fbm4(x * 0.0028 + 3.1, z * 0.0028 - 1.7) * 0.95;
  const wz = z * 0.0036 + fbm4(x * 0.0028 - 5.4, z * 0.0028 + 4.2) * 0.95;

  let sum = 0;
  let amp = 0.54;
  let freq = 1.0;
  let weight = 1.0;

  for (let i = 0; i < 6; i += 1) {
    const rx = wx * freq * 0.8 - wz * freq * 0.6;
    const rz = wx * freq * 0.6 + wz * freq * 0.8;
    const n = valueNoise2D(rx + i * 17.3, rz - i * 11.7) * 2 - 1;
    let signal = 1.0 - Math.abs(n);
    signal = signal * signal * weight;
    weight = Math.max(0, Math.min(1, signal * 1.85));
    sum += signal * amp;
    freq *= 2.08;
    amp *= 0.51;
  }
  return sum;
}

/**
 * Deterministic 1400m x 1400m geographical heightmap for the About Me island.
 * Shared identically by the Three.js terrain mesh, Rapier heightfield collider,
 * water features, and ExplorerRig / camera collision.
 */
export function sampleTerrainHeight(x, z) {
  const angle = Math.atan2(z, x);
  const coastWarp = fbm4(x * 0.0045, z * 0.0045) * 62;
  const coastNoise =
    Math.sin(angle * 3.0 + 0.45) * 44 +
    Math.cos(angle * 5.0 - 0.9) * 26 +
    coastWarp;

  // Carve sheltered Southern Harbour Bay around (110, 310)
  const bayDist = Math.hypot(x - 110, z - 340);
  const bayCarve = Math.exp(-(bayDist * bayDist) / (120 * 120)) * 130;

  // Elliptical landmass (~1050m E-W, ~920m N-S)
  const r = Math.hypot(x * 0.9, z * 1.04) + bayCarve;
  const coastR = 468 + coastNoise;

  const landMask = 1 - smoothstep(coastR - 92, coastR + 30, r);
  let h = -17 + landMask * 22.0;

  // Valley & forest hill relief (organic FBM, non-periodic)
  const valleyRelief =
    fbm4(x * 0.0055 + 1.4, z * 0.0055 - 0.8) * 18.0 +
    fbm4(x * 0.014 - 3.2, z * 0.014 + 2.1) * 5.5;
  h += valleyRelief * smoothstep(0.16, 0.82, landMask);

  // Western Tropical Forest Ridge (x: -440 to -150)
  const westEnvelope = smoothstep(-120, -340, x) * smoothstep(260, -140, z);
  const westRidges = ridgedFbm6(x * 0.95 + 180, z * 0.95 - 90) * 44.0;
  h += westRidges * westEnvelope * smoothstep(0.2, 0.85, landMask);

  // Northern Alpine Mountain Range (z: -480 to -135) — 6-octave ridged FBM (no Gaussian domes!)
  const northEnvelope =
    smoothstep(-95, -245, z) *
    smoothstep(490, 260, Math.abs(x)) *
    smoothstep(-490, -355, z);
  const mountainRidges = ridgedFbm6(x, z);
  // Secondary spur ridges extending southward toward the valley
  const spurEnvelope =
    smoothstep(-45, -185, z) *
    smoothstep(380, 120, Math.abs(x)) *
    0.42;
  const mtnHeight =
    (mountainRidges * 124.0 + Math.max(0, mountainRidges - 0.45) * 42.0) *
    Math.min(1, northEnvelope + spurEnvelope);
  h += mtnHeight * smoothstep(0.16, 0.86, landMask);

  // Eastern Coastal Sea Cliffs & Lighthouse Headland (340, 32.0, 125)
  const eastCliffEnv =
    smoothstep(210, 345, x) * smoothstep(250, 100, Math.abs(z - 120));
  h += ridgedFbm6(x + 420, z - 210) * 30.0 * eastCliffEnv * smoothstep(0.15, 0.72, landMask);
  const lhDist = Math.hypot(x - LIGHTHOUSE_HEADLAND.x, z - LIGHTHOUSE_HEADLAND.z);
  const lhBlend = 1 - smoothstep(22, 52, lhDist);
  h = THREE.MathUtils.lerp(h, LIGHTHOUSE_HEADLAND.y, lhBlend);

  // Upper Glacial Lake Basin (-140, -230) -> floor 49m, water 54.0m
  const upperDist = Math.hypot((x - UPPER_LAKE.x) * 0.9, (z - UPPER_LAKE.z) * 1.1);
  const upperCarve = 1 - smoothstep(26, 48, upperDist);
  h = THREE.MathUtils.lerp(h, 49.0, upperCarve);

  // Lower Emerald Lake Basin (-95, -120) -> floor 11.0m, water 15.5m
  const lowerDist = Math.hypot((x - LOWER_LAKE.x) * 0.85, (z - LOWER_LAKE.z) * 1.05);
  const lowerCarve = 1 - smoothstep(32, 60, lowerDist);
  h = THREE.MathUtils.lerp(h, 11.0, lowerCarve);

  // Winding River from Lower Lake (-95, -110) -> Southern Harbour Bay (110, 310)
  if (z > -112 && z < 350) {
    const t = Math.max(0, Math.min(1, (z + 112) / 445));
    const riverCenterX = -92 + t * 202 + Math.sin(z * 0.019) * 32;
    const riverDist = Math.abs(x - riverCenterX);
    const riverCarve = 1 - smoothstep(9.5, 28, riverDist);
    const targetBed = THREE.MathUtils.lerp(10.5, -4.2, smoothstep(0.0, 0.88, t));
    h = THREE.MathUtils.lerp(h, targetBed, riverCarve * 0.94);
  }

  // Central Elevated Landmark Terrace (0, 22.0, -30)
  const padDist = Math.hypot(x - LANDMARK_TERRACE.x, z - LANDMARK_TERRACE.z);
  const padBlend = 1 - smoothstep(42, 74, padDist);
  h = THREE.MathUtils.lerp(h, LANDMARK_TERRACE.y, padBlend);

  return h;
}

export function sampleRiverCenterX(z) {
  const t = Math.max(0, Math.min(1, (z + 112) / 445));
  return -92 + t * 202 + Math.sin(z * 0.019) * 32;
}

/**
 * Builds the 1400m x 1400m displaced terrain mesh with TSL world-space micro-detail,
 * distant horizon islands, offshore sea stacks, and aligned Rapier heightfield collider.
 */
export default class TerrainSystem {
  constructor({ physics }) {
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'AboutMeTerrainSystem';
    this.terrainMesh = null;
    this.heightfieldBody = null;
    this.heightfieldCollider = null;
  }

  init(parentGroup) {
    const geo = new THREE.PlaneGeometry(
      TERRAIN_SIZE,
      TERRAIN_SIZE,
      TERRAIN_SEGMENTS,
      TERRAIN_SEGMENTS
    );
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, sampleTerrainHeight(x, z));
    }
    geo.computeVertexNormals();

    // Slope + elevation vertex coloring
    const norm = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const cDeepSand = new THREE.Color('#c6a16b');
    const cBeachSand = new THREE.Color('#e8d19e');
    const cValleyGrass = new THREE.Color('#397f3b');
    const cLushForest = new THREE.Color('#29602e');
    const cHighForest = new THREE.Color('#1d4626');
    const cCliffRock = new THREE.Color('#5f666f');
    const cDarkBasalt = new THREE.Color('#424850');
    const cAlpinePeak = new THREE.Color('#cfd8e3');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = norm.getY(i);
      const n = hash01(x * 0.23 + z * 0.59);

      if (y < 0.4) {
        tmp.copy(cDeepSand);
      } else if (y < 3.6) {
        tmp.copy(cBeachSand).lerp(cValleyGrass, smoothstep(1.5, 3.6, y));
      } else if (y < 30) {
        tmp.copy(cValleyGrass).lerp(cLushForest, n * 0.72);
      } else if (y < 58) {
        tmp.copy(cLushForest).lerp(cHighForest, smoothstep(30, 54, y));
      } else if (y < 96) {
        tmp.copy(cHighForest).lerp(cCliffRock, smoothstep(54, 78, y));
      } else {
        tmp.copy(cCliffRock).lerp(cAlpinePeak, smoothstep(94, 124, y));
      }

      if (y > 2.0 && ny < 0.85) {
        const cliffFactor = smoothstep(0.85, 0.56, ny);
        tmp.lerp(n > 0.45 ? cCliffRock : cDarkBasalt, cliffFactor);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Lightweight TSL world-space micro-detail shading (grass/rock/sand texture breakup)
    const terrainColorNode = Fn(() => {
      const base = vertexColor();
      const wp = positionWorld;
      const d1 = sin(wp.x.mul(0.14).add(wp.z.mul(0.11)))
        .mul(cos(wp.x.mul(-0.09).add(wp.z.mul(0.16))));
      const d2 = sin(wp.x.mul(0.47).sub(wp.z.mul(0.39)))
        .mul(cos(wp.x.mul(0.31).add(wp.z.mul(0.52))));
      const micro = d1.mul(0.08).add(d2.mul(0.05)).add(1.0);
      const shaded = base.mul(micro);
      // Subtle warm rock strata bands at higher elevations
      const strata = sin(wp.y.mul(0.55).add(wp.x.mul(0.03))).mul(0.035).add(1.0);
      return mix(shaded, shaded.mul(strata), float(0.65));
    });

    const mat = new MeshStandardNodeMaterial({
      vertexColors: true,
      roughness: 0.91,
      metalness: 0.02,
    });
    mat.colorNode = terrainColorNode();

    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.castShadow = true;
    this.group.add(this.terrainMesh);

    this._buildDistantIslandsAndStacks();
    this._buildRapierHeightfield();

    parentGroup.add(this.group);
  }

  _buildDistantIslandsAndStacks() {
    const distantConfigs = [
      { pos: [-1120, -2, -980], rx: 240, h: 78, rz: 190, rot: 0.35 },
      { pos: [1260, -2, -880], rx: 280, h: 96, rz: 220, rot: -0.5 },
      { pos: [-1380, -2, 620], rx: 210, h: 62, rz: 175, rot: 1.05 },
      { pos: [1180, -2, 920], rx: 195, h: 54, rz: 165, rot: -0.9 },
    ];

    const islandMat = new THREE.MeshStandardMaterial({
      color: '#38664e',
      roughness: 0.94,
      metalness: 0.02,
    });

    distantConfigs.forEach((cfg, idx) => {
      const g = new THREE.Group();
      g.position.set(...cfg.pos);
      g.rotation.y = cfg.rot;

      const mainGeo = new THREE.ConeGeometry(1, 1, 24, 6);
      mainGeo.translate(0, 0.5, 0);
      const mainMesh = new THREE.Mesh(mainGeo, islandMat);
      mainMesh.scale.set(cfg.rx, cfg.h, cfg.rz);
      g.add(mainMesh);

      const ridgeMesh = new THREE.Mesh(mainGeo, islandMat);
      ridgeMesh.position.set(cfg.rx * 0.42, 0, cfg.rz * 0.2);
      ridgeMesh.scale.set(cfg.rx * 0.58, cfg.h * 0.62, cfg.rz * 0.62);
      ridgeMesh.rotation.y = idx * 0.8;
      g.add(ridgeMesh);

      this.group.add(g);
    });

    const stackMat = new THREE.MeshStandardMaterial({
      color: '#575d66',
      roughness: 0.92,
      metalness: 0.04,
    });
    const stacks = [
      { pos: [455, -2, 165], scale: [18, 28, 16], rot: 0.3 },
      { pos: [485, -2, 215], scale: [12, 19, 14], rot: 1.1 },
      { pos: [-475, -2, 195], scale: [20, 24, 15], rot: -0.7 },
    ];
    stacks.forEach((s) => {
      const geo = new THREE.DodecahedronGeometry(1, 1);
      geo.translate(0, 0.45, 0);
      const mesh = new THREE.Mesh(geo, stackMat);
      mesh.position.set(...s.pos);
      mesh.scale.set(...s.scale);
      mesh.rotation.y = s.rot;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    });
  }

  _buildRapierHeightfield() {
    if (!this.physics?.ready) return;
    const { RAPIER, world } = this.physics;
    const n = TERRAIN_SEGMENTS;
    const count = n + 1;
    const heights = new Float32Array(count * count);

    for (let ix = 0; ix < count; ix += 1) {
      const x = -TERRAIN_SIZE * 0.5 + (ix / n) * TERRAIN_SIZE;
      for (let iz = 0; iz < count; iz += 1) {
        const z = -TERRAIN_SIZE * 0.5 + (iz / n) * TERRAIN_SIZE;
        heights[ix * count + iz] = sampleTerrainHeight(x, z);
      }
    }

    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0, 0);
    this.heightfieldBody = world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.heightfield(n, n, heights, {
      x: TERRAIN_SIZE,
      y: 1.0,
      z: TERRAIN_SIZE,
    });
    this.heightfieldCollider = world.createCollider(colliderDesc, this.heightfieldBody);
  }

  verifyHeightfieldAlignment() {
    if (!this.physics?.ready) return { verified: false, maxErrorMeters: null, samples: [] };
    const { RAPIER, world } = this.physics;
    world.step();

    const probes = [
      { label: 'Upper Lake Basin', x: -139.6, z: -229.6 },
      { label: 'Landmark Terrace', x: 0.4, z: -29.6 },
      { label: 'Lower Lake Basin', x: -94.6, z: -119.6 },
      { label: 'Eastern Headland', x: 340.4, z: 125.4 },
      { label: 'Valley Meadow', x: 35.4, z: 65.4 },
    ];

    let maxError = 0;
    const samples = probes.map((p) => {
      const expectedY = sampleTerrainHeight(p.x, p.z);
      const ray = new RAPIER.Ray({ x: p.x, y: 260, z: p.z }, { x: 0, y: -1, z: 0 });
      const hit = world.castRay(ray, 520, true);
      const hitY = hit ? 260 - hit.timeOfImpact : null;
      const err = hitY !== null ? Math.abs(hitY - expectedY) : Infinity;
      if (err > maxError) maxError = err;
      return {
        label: p.label,
        expectedY: Number(expectedY.toFixed(3)),
        hitY: hitY !== null ? Number(hitY.toFixed(3)) : null,
        errorMeters: Number(err.toFixed(4)),
      };
    });

    return {
      verified: maxError < 0.02,
      maxErrorMeters: Number(maxError.toFixed(4)),
      samples,
    };
  }

  destroy() {
    if (this.physics?.ready && this.heightfieldBody) {
      this.physics.world.removeRigidBody(this.heightfieldBody);
      this.heightfieldBody = null;
      this.heightfieldCollider = null;
    }
  }
}
