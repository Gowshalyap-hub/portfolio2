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

export const PROJECTS_TERRAIN_SIZE = 1800;
export const PROJECTS_TERRAIN_SEGMENTS = 255;

export const EXHIBITION_SITE = { x: 0, y: 18.0, z: -72, radius: 66 };
export const INNOVATION_CITY_SITE = { x: 0, y: 8.5, z: 120 };
export const HARBOUR_SITE = { x: 110, y: 2.2, z: 365 };
export const AIRPORT_SITE = { x: -340, y: 8.5, z: -55 };
export const HELIPAD_SITE = { x: 325, y: 14.0, z: -35 };
export const BUS_TERMINAL_SITE = { x: 150, y: 8.5, z: 188 };
export const RAIL_STATION_SITE = { x: -100, y: 8.5, z: 85 };
export const UPPER_LAKE_SITE = { x: -240, y: 64.0, z: -310, radius: 38 };
export const LOWER_LAKE_SITE = { x: -195, y: 18.0, z: -155, radius: 44 };
export const LIGHTHOUSE_SITE = { x: 420, y: 32.0, z: 135, radius: 34 };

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

export function sampleProjectsRiverX(z) {
  const t = Math.max(0, Math.min(1, (z + 150) / 515));
  return -190 + t * 82 + Math.sin(z * 0.018) * 18;
}

export function sampleProjectsWorldHeight(x, z) {
  const angle = Math.atan2(z, x);
  const coastWarp = fbm4(x * 0.0036, z * 0.0036) * 62;
  const coastNoise =
    Math.sin(angle * 3.0 + 0.35) * 44 +
    Math.cos(angle * 5.0 - 0.65) * 24 +
    coastWarp;

  const bayDist = Math.hypot((x - 75) * 0.62, z - 365);
  const bayCarve = Math.exp(-(bayDist * bayDist) / (155 * 155)) * 145;

  const r = Math.hypot(x * 0.86, z * 1.0) + bayCarve;
  const coastR = 605 + coastNoise;

  const landMask = 1 - smoothstepJS(coastR - 110, coastR + 35, r);
  let h = -20 + landMask * 25.0;

  const valleyRelief =
    fbm4(x * 0.0042 + 2.1, z * 0.0042 - 1.3) * 14.0 +
    fbm4(x * 0.011 - 2.6, z * 0.011 + 1.9) * 4.0;
  h += valleyRelief * smoothstepJS(0.16, 0.82, landMask);

  if (landMask > 0.72) {
    h = Math.max(h, 3.2 + (landMask - 0.72) * 7.0);
  }

  // Northern Tech Ridge & Mountain Backdrop (z < -175)
  const northEnv =
    smoothstepJS(-145, -305, z) *
    smoothstepJS(560, 260, Math.abs(x + 35)) *
    smoothstepJS(-610, -440, z);
  const ridges = ridgedFbm6(x + 120, z - 60);
  const mtnH = (ridges * 138.0 + Math.max(0, ridges - 0.44) * 38.0) * northEnv;
  h += mtnH * smoothstepJS(0.15, 0.85, landMask);

  // Eastern Coastal Headland & Lighthouse Cliffs
  const eastEnv = smoothstepJS(295, 435, x) * smoothstepJS(290, 110, Math.abs(z - 135));
  h += ridgedFbm6(x + 480, z - 240) * 28.0 * eastEnv * smoothstepJS(0.15, 0.72, landMask);
  const lhDist = Math.hypot(x - LIGHTHOUSE_SITE.x, z - LIGHTHOUSE_SITE.z);
  h = THREE.MathUtils.lerp(h, LIGHTHOUSE_SITE.y, 1 - smoothstepJS(24, 56, lhDist));

  // Upper & Lower Lakes
  const upperDist = Math.hypot((x - UPPER_LAKE_SITE.x) * 0.9, (z - UPPER_LAKE_SITE.z) * 1.1);
  h = THREE.MathUtils.lerp(h, 58.0, 1 - smoothstepJS(28, 52, upperDist));
  const lowerDist = Math.hypot((x - LOWER_LAKE_SITE.x) * 0.85, (z - LOWER_LAKE_SITE.z) * 1.05);
  h = THREE.MathUtils.lerp(h, 13.5, 1 - smoothstepJS(32, 58, lowerDist));

  // Western Canal River
  if (z > -150 && z < 360) {
    const t = Math.max(0, Math.min(1, (z + 150) / 515));
    const riverX = sampleProjectsRiverX(z);
    const riverDist = Math.abs(x - riverX);
    const riverCarve = 1 - smoothstepJS(5.5, 16, riverDist);
    const targetBed = THREE.MathUtils.lerp(13.0, -4.0, smoothstepJS(0.0, 0.88, t));
    h = THREE.MathUtils.lerp(h, targetBed, riverCarve * 0.92);
  }

  // 1. Project Exhibition Centre Terrace (0, 18, -72)
  const exDist = Math.hypot((x - EXHIBITION_SITE.x) * 0.75, z - EXHIBITION_SITE.z);
  h = THREE.MathUtils.lerp(h, EXHIBITION_SITE.y, 1 - smoothstepJS(64, 102, exDist));

  // 2. Wide Urban Tech Basin (Innovation District + R&D + Commercial East: -115..+300, z 25..235)
  const cityDist = Math.hypot((x - 88) * 0.43, (z - 125) * 0.84);
  h = THREE.MathUtils.lerp(h, INNOVATION_CITY_SITE.y, 1 - smoothstepJS(98, 148, cityDist));

  // 3. West Commercial & Residential Terrace (-365..-135, z 55..265)
  const westDist = Math.hypot((x + 245) * 0.72, (z - 155) * 0.85);
  h = THREE.MathUtils.lerp(h, 10.5, 1 - smoothstepJS(85, 130, westDist));

  // 4. Waterfront Promenade Terrace
  const wfDist = Math.hypot((x - 65) * 0.52, (z - 280) * 1.4);
  h = THREE.MathUtils.lerp(h, 4.5, 1 - smoothstepJS(72, 118, wfDist));

  // 5. Western Airport Flat Plain
  const apDist = Math.hypot((x - AIRPORT_SITE.x) * 0.42, (z - AIRPORT_SITE.z) * 1.15);
  h = THREE.MathUtils.lerp(h, AIRPORT_SITE.y, 1 - smoothstepJS(55, 88, apDist));

  // 6. Eastern Elevated Helipad Terrace
  const heliDist = Math.hypot(x - HELIPAD_SITE.x, z - HELIPAD_SITE.z);
  h = THREE.MathUtils.lerp(h, HELIPAD_SITE.y, 1 - smoothstepJS(32, 58, heliDist));

  return h;
}

function createDetailTexture(baseRgb, speckRgbA, speckRgbB, contrast = 24) {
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

export default class ProjectsTerrain {
  constructor({ engine }) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'ProjectsTerrainAndParks';
    this.terrainCollider = null;
    this.terrainBody = null;
    this.textures = [];
    this.stats = { trees: 0, rocks: 0 };
  }

  async init(parentGroup) {
    this._buildTerrainMeshAndCollider();
    await this._buildParkAndMountainGreenery();
    parentGroup.add(this.group);
  }

  _buildTerrainMeshAndCollider() {
    const segs = PROJECTS_TERRAIN_SEGMENTS;
    const size = PROJECTS_TERRAIN_SIZE;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const heights = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = sampleProjectsWorldHeight(x, z);
      pos.setY(i, h);
      heights[i] = h;
    }
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    const cSand = new THREE.Color('#dfd0b2');
    const cUrbanGrass = new THREE.Color('#517b43');
    const cHillGrass = new THREE.Color('#426939');
    const cRock = new THREE.Color('#6f747c');

    for (let i = 0; i < pos.count; i += 1) {
      const y = heights[i];
      const ny = norm.getY(i);
      const slope = 1 - ny;

      let c = cUrbanGrass.clone();
      if (y < 2.1) {
        c.copy(cSand);
      } else if (y < 4.5) {
        c.lerpColors(cSand, cUrbanGrass, smoothstepJS(2.1, 4.5, y));
      } else {
        c.lerpColors(cUrbanGrass, cHillGrass, smoothstepJS(14, 46, y));
      }

      if (slope > 0.18 || y > 56) {
        const rockW = Math.max(smoothstepJS(0.18, 0.42, slope), smoothstepJS(56, 88, y));
        c.lerp(cRock, rockW * 0.85);
      }

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const grassTex = createDetailTexture([82, 120, 68], [98, 138, 82], [68, 102, 56], 20);
    const rockTex = createDetailTexture([116, 120, 126], [138, 142, 148], [96, 100, 106], 30);
    const sandTex = createDetailTexture([224, 210, 182], [236, 222, 194], [208, 194, 166], 18);
    this.textures.push(grassTex, rockTex, sandTex);

    const mat = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 });
    mat.colorNode = Fn(() => {
      const worldXZ = positionWorld.xz;
      const gSample = texture(grassTex, worldXZ.mul(0.032)).rgb;
      const rSample = texture(rockTex, worldXZ.mul(0.045)).rgb;
      const sSample = texture(sandTex, worldXZ.mul(0.05)).rgb;
      const sandMask = smoothstep(4.2, 1.5, positionWorld.y);
      const rockMask = smoothstep(54.0, 86.0, positionWorld.y);
      const detail = mix(gSample, rSample, rockMask);
      const finalDetail = mix(detail, sSample, sandMask);
      return vertexColor().rgb.mul(mix(vec2(1.0).xx, finalDetail, float(0.4)));
    })();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);

    if (this.engine.physics?.ready) {
      const { RAPIER, world } = this.engine.physics;
      const nrows = segs + 1;
      const ncols = segs + 1;
      const colHeights = new Float32Array(nrows * ncols);
      for (let r = 0; r < nrows; r += 1) {
        for (let c = 0; c < ncols; c += 1) {
          colHeights[c * nrows + r] = heights[r * ncols + c];
        }
      }
      this.terrainBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      this.terrainCollider = world.createCollider(
        RAPIER.ColliderDesc.heightfield(segs, segs, colHeights, { x: size, y: 1.0, z: size }),
        this.terrainBody
      );
    }
  }

  async _buildParkAndMountainGreenery() {
    const isMobile = this.engine.viewport.width < 768;
    const maxTrees = isMobile ? 110 : 180;
    const maxRocks = isMobile ? 45 : 80;

    const speciesBuckets = {
      common1: { url: '/models/env/CommonTree_1.glb', transforms: [] },
      birch: { url: '/models/env/BirchTree_1.glb', transforms: [] },
      pine: { url: '/models/env/PineTree_2.glb', transforms: [] },
      palm: { url: '/models/env/PalmTree_1.glb', transforms: [] },
    };

    let totalTrees = 0;
    for (let i = 0; i < 1600 && totalTrees < maxTrees; i += 1) {
      const a = hash01(i * 3.17) * Math.PI * 2;
      const r = 100 + hash01(i * 7.43) * 440;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = sampleProjectsWorldHeight(x, z);

      if (y < 2.2 || y > 82) continue;
      if (x > -155 && x < 310 && z > 10 && z < 345) continue;
      if (x > -375 && x < -115 && z > 45 && z < 285) continue;
      if (x > -475 && x < -195 && z > -115 && z < 25) continue;
      if (Math.hypot(x - HELIPAD_SITE.x, z - HELIPAD_SITE.z) < 48) continue;
      if (Math.hypot(x - EXHIBITION_SITE.x, z - EXHIBITION_SITE.z) < 92) continue;
      if (Math.hypot(x - UPPER_LAKE_SITE.x, z - UPPER_LAKE_SITE.z) < 46) continue;
      if (Math.hypot(x - LOWER_LAKE_SITE.x, z - LOWER_LAKE_SITE.z) < 52) continue;
      if (Math.hypot(x - LIGHTHOUSE_SITE.x, z - LIGHTHOUSE_SITE.z) < 42) continue;
      if (z > -150 && z < 360 && Math.abs(x - sampleProjectsRiverX(z)) < 18) continue;

      let bucketKey = 'common1';
      if (y < 6.5) bucketKey = 'palm';
      else if (y > 38) bucketKey = 'pine';
      else if (hash01(i * 11.3) > 0.62) bucketKey = 'birch';

      speciesBuckets[bucketKey].transforms.push({
        pos: [x, y - 0.3, z],
        rotY: hash01(i * 13.3) * Math.PI * 2,
        targetHeight: bucketKey === 'palm' ? 11.5 + hash01(i * 19.1) * 4.0 : 12.5 + hash01(i * 19.1) * 5.5,
      });
      totalTrees += 1;
    }

    const rockBuckets = {
      rock4: { url: '/models/env/Rock_4.glb', transforms: [] },
      rockMoss: { url: '/models/env/Rock_Moss_2.glb', transforms: [] },
    };
    let totalRocks = 0;
    for (let i = 0; i < 800 && totalRocks < maxRocks; i += 1) {
      const a = hash01(i * 4.13) * Math.PI * 2;
      const r = 430 + hash01(i * 6.71) * 165;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = sampleProjectsWorldHeight(x, z);
      if (y < -0.2 || y > 26) continue;
      if (x > -100 && x < 260 && z > 250) continue;
      if (x > -475 && x < -195 && z > -115 && z < 35) continue;

      const key = totalRocks % 2 === 0 ? 'rock4' : 'rockMoss';
      rockBuckets[key].transforms.push({
        pos: [x, y - 0.35, z],
        rotY: hash01(i * 9.7) * Math.PI * 2,
        targetHeight: 3.4 + hash01(i * 17.1) * 4.0,
      });
      totalRocks += 1;
    }

    const allBuckets = [...Object.entries(speciesBuckets), ...Object.entries(rockBuckets)];
    const dummy = new THREE.Object3D();

    const loaded = await Promise.all(
      allBuckets.map(([key, bucket]) =>
        this.engine.resources.loadGLTF(`proj-inst-${key}`, bucket.url, { preferOptimized: true })
      )
    );

    loaded.forEach((gltf, idx) => {
      const bucket = allBuckets[idx][1];
      if (!bucket.transforms.length) return;
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const baseHeight = Math.max(size.y, 0.01);

      root.traverse((obj) => {
        if (!obj.isMesh) return;
        const inst = new THREE.InstancedMesh(obj.geometry, obj.material, bucket.transforms.length);
        inst.castShadow = !isMobile;
        inst.receiveShadow = true;
        bucket.transforms.forEach((tr, tIdx) => {
          const s = tr.targetHeight / baseHeight;
          dummy.position.set(tr.pos[0], tr.pos[1] - box.min.y * s, tr.pos[2]);
          dummy.rotation.set(0, tr.rotY, 0);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          inst.setMatrixAt(tIdx, dummy.matrix);
        });
        inst.instanceMatrix.needsUpdate = true;
        this.group.add(inst);
      });
    });

    this.stats = { trees: totalTrees, rocks: totalRocks };
  }

  destroy() {
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
    if (this.engine.physics?.ready && this.terrainBody) {
      this.engine.physics.world.removeRigidBody(this.terrainBody);
      this.terrainBody = null;
      this.terrainCollider = null;
    }
  }
}
