import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import {
  Fn,
  cameraPosition,
  cos,
  dot,
  length,
  mix,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  sin,
  smoothstep,
  time,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  LOWER_LAKE,
  UPPER_LAKE,
  sampleRiverCenterX,
  sampleTerrainHeight,
} from './TerrainSystem';

/**
 * TSL Ocean (4800m x 4800m) + Organic Mountain Lakes, River & Cascading Waterfall.
 * Zero concentric rings; zero periodic checkerboard grids.
 * Compiles natively to WGSL (WebGPU) and GLSL (WebGL2 fallback).
 */
export default class OceanAndWaterSystem {
  constructor({ sunDirection }) {
    this.sunDirection = sunDirection || new THREE.Vector3(0.54, 0.41, -0.73).normalize();
    this.group = new THREE.Group();
    this.group.name = 'AboutMeOceanAndWater';
  }

  init(parentGroup) {
    this._buildOcean();
    this._buildInlandWater();
    parentGroup.add(this.group);
  }

  _buildOcean() {
    const oceanGeo = new THREE.PlaneGeometry(4800, 4800, 180, 180);
    oceanGeo.rotateX(-Math.PI / 2);

    // Multi-directional non-aligned swell displacement
    const oceanPositionNode = Fn(() => {
      const p = positionLocal;
      const t = time;
      const w1 = sin(p.x.mul(0.019).add(p.z.mul(0.011)).add(t.mul(0.9))).mul(0.52);
      const w2 = cos(p.x.mul(-0.016).add(p.z.mul(0.025)).sub(t.mul(1.15))).mul(0.32);
      const w3 = sin(p.x.mul(0.038).sub(p.z.mul(0.029)).add(t.mul(1.45))).mul(0.16);
      const w4 = cos(p.x.mul(0.052).add(p.z.mul(0.044)).sub(t.mul(1.85))).mul(0.08);
      return vec3(p.x, p.y.add(w1).add(w2).add(w3).add(w4), p.z);
    });

    // TSL Ocean Surface: Multi-directional normals, depth gradient, Fresnel, sun specular, irregular organic foam
    const sunDirVec = vec3(this.sunDirection.x, this.sunDirection.y, this.sunDirection.z);
    const oceanColorNode = Fn(() => {
      const wp = positionWorld;
      const t = time;

      // Non-axis-aligned multi-wave normal perturbation
      const nx = cos(wp.x.mul(0.14).add(wp.z.mul(0.09)).add(t.mul(1.4)))
        .mul(0.07)
        .add(sin(wp.x.mul(-0.27).add(wp.z.mul(0.31)).sub(t.mul(1.9))).mul(0.045))
        .add(cos(wp.x.mul(0.51).add(wp.z.mul(-0.43)).add(t.mul(2.5))).mul(0.025));
      const nz = sin(wp.x.mul(0.11).sub(wp.z.mul(0.16)).add(t.mul(1.3)))
        .mul(0.07)
        .add(cos(wp.x.mul(0.24).add(wp.z.mul(0.37)).sub(t.mul(1.75))).mul(0.045))
        .add(sin(wp.x.mul(-0.46).add(wp.z.mul(0.54)).add(t.mul(2.3))).mul(0.025));

      const N = normalize(vec3(nx, 1.0, nz));
      const V = normalize(cameraPosition.sub(wp));
      const L = normalize(sunDirVec);

      // Organic depth estimation warped by directional noise (no circular bull's-eye)
      const warp = sin(wp.x.mul(0.012).add(wp.z.mul(0.009)))
        .mul(36.0)
        .add(cos(wp.x.mul(-0.018).add(wp.z.mul(0.015))).mul(24.0));
      const approxDist = length(vec2(wp.x.mul(0.9), wp.z.mul(1.04))).add(warp);
      const shallowMask = smoothstep(560.0, 410.0, approxDist);

      const deepCol = vec3(0.012, 0.13, 0.34);
      const midCol = vec3(0.025, 0.32, 0.56);
      const shallowCol = vec3(0.06, 0.56, 0.68);

      const waveBlend = smoothstep(-0.55, 0.55, wp.y);
      const baseWater = mix(deepCol, midCol, waveBlend);
      const depthCol = mix(baseWater, shallowCol, shallowMask.mul(0.76));

      const fresnel = pow(smoothstep(0.0, 1.0, dot(N, V).max(0.0).oneMinus()), 4.0);
      const skyRefl = vec3(0.46, 0.75, 0.96);
      const reflCol = mix(depthCol, skyRefl, fresnel.mul(0.66).clamp(0.0, 0.74));

      const H = normalize(L.add(V));
      const spec = pow(dot(N, H).max(0.0), 210.0).mul(1.35);
      const litCol = reflCol.add(vec3(1.0, 0.96, 0.86).mul(spec));

      // Subtle, fine coastal surf shimmer near the beach edge only (no large oval blobs)
      const surfBand = smoothstep(455.0, 425.0, approxDist).mul(smoothstep(380.0, 412.0, approxDist));
      const f1 = sin(wp.x.mul(0.38).add(wp.z.mul(0.29)).sub(t.mul(1.8))).mul(0.5).add(0.5);
      const f2 = cos(wp.x.mul(-0.53).add(wp.z.mul(0.47)).add(t.mul(1.3))).mul(0.5).add(0.5);
      const shoreFoam = surfBand.mul(smoothstep(0.58, 0.92, f1.mul(f2))).mul(0.26);

      return mix(litCol, vec3(0.92, 0.98, 1.0), shoreFoam);
    });

    const oceanMat = new MeshBasicNodeMaterial();
    oceanMat.positionNode = oceanPositionNode();
    oceanMat.colorNode = oceanColorNode();

    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = -0.15;
    this.group.add(oceanMesh);
  }

  _buildOrganicLakeGeo(radius, seedOffset) {
    const segs = 48;
    const geo = new THREE.CircleGeometry(radius, segs);
    const pos = geo.attributes.position;
    for (let i = 1; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const ang = Math.atan2(y, x);
      const scale =
        1.0 +
        Math.sin(ang * 3.0 + seedOffset) * 0.14 +
        Math.cos(ang * 5.0 - seedOffset * 1.3) * 0.08;
      pos.setXY(i, x * scale, y * scale);
    }
    geo.computeVertexNormals();
    return geo;
  }

  _buildInlandWater() {
    // Non-periodic multi-directional TSL water ripple shader (zero checkerboard)
    const sunDirVec = vec3(this.sunDirection.x, this.sunDirection.y, this.sunDirection.z);
    const lakeColorNode = Fn(() => {
      const wp = positionWorld;
      const t = time;
      const n1 = sin(wp.x.mul(0.21).add(wp.z.mul(0.15)).add(t.mul(1.7))).mul(0.055);
      const n2 = cos(wp.x.mul(-0.18).add(wp.z.mul(0.29)).sub(t.mul(1.4))).mul(0.045);
      const n3 = sin(wp.x.mul(0.43).sub(wp.z.mul(0.37)).add(t.mul(2.1))).mul(0.025);
      const N = normalize(vec3(n1.add(n3), 1.0, n2.add(n3)));
      const V = normalize(cameraPosition.sub(wp));
      const fresnel = pow(dot(N, V).max(0.0).oneMinus(), 3.2);
      const baseCol = mix(vec3(0.04, 0.44, 0.64), vec3(0.50, 0.80, 0.94), fresnel.mul(0.58));
      const H = normalize(normalize(sunDirVec).add(V));
      const spec = pow(dot(N, H).max(0.0), 150.0).mul(0.85);
      return baseCol.add(vec3(1.0, 0.96, 0.88).mul(spec));
    });

    const lakeMat = new MeshStandardNodeMaterial({
      roughness: 0.15,
      metalness: 0.22,
    });
    lakeMat.colorNode = lakeColorNode();

    // River material blends smoothly into ocean bay at z = 200 -> 275 (no hard seam)
    const riverMat = new MeshStandardNodeMaterial({
      roughness: 0.15,
      metalness: 0.22,
      transparent: true,
    });
    riverMat.colorNode = lakeColorNode();
    riverMat.opacityNode = smoothstep(285.0, 205.0, positionWorld.z);

    // Organic Upper Glacial Lake
    const upperLakeMesh = new THREE.Mesh(
      this._buildOrganicLakeGeo(UPPER_LAKE.radius, 0.7),
      lakeMat
    );
    upperLakeMesh.rotation.x = -Math.PI / 2;
    upperLakeMesh.position.set(UPPER_LAKE.x, UPPER_LAKE.y, UPPER_LAKE.z);
    this.group.add(upperLakeMesh);

    // Organic Lower Emerald Lake
    const lowerLakeMesh = new THREE.Mesh(
      this._buildOrganicLakeGeo(LOWER_LAKE.radius, 2.1),
      lakeMat
    );
    lowerLakeMesh.rotation.x = -Math.PI / 2;
    lowerLakeMesh.position.set(LOWER_LAKE.x, LOWER_LAKE.y, LOWER_LAKE.z);
    this.group.add(lowerLakeMesh);

    // Winding Valley River blending smoothly into ocean at the bay mouth
    const riverPts = [];
    for (let i = 0; i <= 52; i += 1) {
      const t = i / 52;
      const z = -112 + t * 425;
      const x = sampleRiverCenterX(z);
      const baseY = THREE.MathUtils.lerp(14.8, -0.35, THREE.MathUtils.smoothstep(t, 0.0, 0.88));
      const y = t > 0.82 ? baseY : Math.max(baseY, sampleTerrainHeight(x, z) + 0.48);
      riverPts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(riverPts);
    const spaced = curve.getSpacedPoints(120);
    const positions = [];
    const indices = [];

    for (let i = 0; i < spaced.length; i += 1) {
      const p = spaced[i];
      const t = i / (spaced.length - 1);
      const riverWidth = 15 + t * 14; // Widens naturally into estuary at river mouth
      const tan = curve.getTangent(t).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      const l = p.clone().addScaledVector(right, -riverWidth * 0.5);
      const r = p.clone().addScaledVector(right, riverWidth * 0.5);
      positions.push(l.x, l.y, l.z, r.x, r.y, r.z);
      if (i < spaced.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const riverGeo = new THREE.BufferGeometry();
    riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    riverGeo.setIndex(indices);
    riverGeo.computeVertexNormals();

    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    this.group.add(riverMesh);

    // Animated TSL Cascading Waterfall Ribbon (organic turbulent water + foam)
    const wfPts = [];
    for (let i = 0; i <= 20; i += 1) {
      const t = i / 20;
      const x = THREE.MathUtils.lerp(UPPER_LAKE.x + 12, LOWER_LAKE.x - 10, t);
      const z = THREE.MathUtils.lerp(UPPER_LAKE.z + 24, LOWER_LAKE.z - 28, t);
      const slopeY = THREE.MathUtils.lerp(UPPER_LAKE.y - 0.2, LOWER_LAKE.y + 0.2, t);
      const y = Math.max(slopeY, sampleTerrainHeight(x, z) + 0.85);
      wfPts.push(new THREE.Vector3(x, y, z));
    }
    const wfCurve = new THREE.CatmullRomCurve3(wfPts);
    const wfSpaced = wfCurve.getSpacedPoints(40);
    const wfPos = [];
    const wfUvs = [];
    const wfIdx = [];
    const wfWidth = 13;
    for (let i = 0; i < wfSpaced.length; i += 1) {
      const p = wfSpaced[i];
      const t = i / (wfSpaced.length - 1);
      const tan = wfCurve.getTangent(t).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      const l = p.clone().addScaledVector(right, -wfWidth * 0.5);
      const r = p.clone().addScaledVector(right, wfWidth * 0.5);
      wfPos.push(l.x, l.y, l.z, r.x, r.y, r.z);
      wfUvs.push(0, t * 5, 1, t * 5);
      if (i < wfSpaced.length - 1) {
        const a = i * 2;
        wfIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const wfGeo = new THREE.BufferGeometry();
    wfGeo.setAttribute('position', new THREE.Float32BufferAttribute(wfPos, 3));
    wfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wfUvs, 2));
    wfGeo.setIndex(wfIdx);
    wfGeo.computeVertexNormals();

    const waterfallColorNode = Fn(() => {
      const coords = uv();
      const t = time;
      const f1 = sin(coords.y.mul(14.0).add(coords.x.mul(5.5)).sub(t.mul(7.5))).mul(0.5).add(0.5);
      const f2 = cos(coords.y.mul(23.0).sub(coords.x.mul(8.2)).sub(t.mul(9.2))).mul(0.5).add(0.5);
      const turbulence = f1.mul(0.6).add(f2.mul(0.4));
      return mix(vec3(0.24, 0.66, 0.90), vec3(0.93, 0.98, 1.0), turbulence);
    });

    const waterfallOpacityNode = Fn(() => {
      const coords = uv();
      const sideFade = smoothstep(0.0, 0.18, coords.x).mul(smoothstep(1.0, 0.82, coords.x));
      const tipFade = smoothstep(0.0, 0.08, coords.y).mul(smoothstep(5.0, 4.3, coords.y));
      return sideFade.mul(tipFade).mul(0.86);
    });

    const waterfallMat = new MeshBasicNodeMaterial({
      transparent: true,
      side: THREE.DoubleSide,
    });
    waterfallMat.colorNode = waterfallColorNode();
    waterfallMat.opacityNode = waterfallOpacityNode();

    const waterfallMesh = new THREE.Mesh(wfGeo, waterfallMat);
    this.group.add(waterfallMesh);
  }
}
