import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import {
  Fn,
  cameraPosition,
  clamp,
  cos,
  dot,
  float,
  length,
  mix,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  LOWER_LAKE_SITE,
  UPPER_LAKE_SITE,
  sampleRiverCenterX,
  sampleWorldHeight,
} from './TerrainAndForest';

/**
 * Stage B: TSL Atmospheric Sky, Lighting, 6000m Ocean, Mountain Lakes,
 * Winding Valley River & Cascading Waterfall.
 */
export default class OceanAndSky {
  constructor({ engine }) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'AboutMeOceanAndSky';
    this.sunDir = new THREE.Vector3(0.54, 0.42, -0.73).normalize();
  }

  init(parentGroup) {
    this._setupCameraAndFog();
    this._buildSkyAndLighting();
    this._buildOcean();
    this._buildLakesRiverAndWaterfall();
    parentGroup.add(this.group);
  }

  _setupCameraAndFog() {
    if (this.engine.camera?.instance) {
      this.engine.camera.instance.far = 7500;
      this.engine.camera.instance.updateProjectionMatrix();
    }
    this.engine.scene.fog = new THREE.FogExp2('#a6d1ee', 0.00036);
  }

  _buildSkyAndLighting() {
    const uSunDir = uniform(this.sunDir);
    const skyMat = new MeshBasicNodeMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });

    skyMat.colorNode = Fn(() => {
      const dir = normalize(positionLocal);
      const h = clamp(dir.y, float(-0.2), float(1.0));
      const zenith = vec3(0.05, 0.28, 0.67);
      const mid = vec3(0.19, 0.55, 0.90);
      const horizon = vec3(0.70, 0.88, 0.98);
      const lower = vec3(0.38, 0.64, 0.86);

      const upperCol = mix(
        horizon,
        mix(mid, zenith, smoothstep(0.08, 0.65, h)),
        smoothstep(0.0, 0.28, h)
      );
      const lowerCol = mix(horizon, lower, smoothstep(0.0, -0.2, h));
      const baseCol = mix(lowerCol, upperCol, smoothstep(-0.01, 0.01, h));

      // Subtle drifting high-altitude cirrus cloud wisps
      const cloudBand = smoothstep(0.04, 0.22, h).mul(smoothstep(0.65, 0.25, h));
      const c1 = sin(dir.x.mul(9.0).add(time.mul(0.015))).mul(cos(dir.z.mul(7.0).sub(time.mul(0.01))));
      const c2 = cos(dir.x.mul(17.0).sub(dir.z.mul(13.0))).mul(0.5).add(0.5);
      const cloudMask = smoothstep(0.25, 0.78, c1.mul(0.5).add(0.5).mul(c2)).mul(cloudBand).mul(0.22);

      const sunDot = dot(dir, uSunDir).max(0.0);
      const sunGlow = vec3(1.0, 0.93, 0.78).mul(pow(sunDot, 22.0)).mul(0.42);
      const sunDisc = vec3(1.0, 0.98, 0.92).mul(smoothstep(0.9968, 0.9994, sunDot)).mul(1.1);

      return mix(baseCol, vec3(0.96, 0.98, 1.0), cloudMask).add(sunGlow).add(sunDisc);
    })();

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(6200, 48, 32), skyMat);
    skyDome.renderOrder = -10;
    this.group.add(skyDome);

    const ambient = new THREE.AmbientLight('#e0ecff', 0.82);
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#526b3a', 1.15);
    const isMobile = this.engine.viewport.width < 768;
    const sun = new THREE.DirectionalLight('#fff4de', 2.6);
    sun.position.copy(this.sunDir).multiplyScalar(780);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 1900;
    sun.shadow.camera.left = -580;
    sun.shadow.camera.right = 580;
    sun.shadow.camera.top = 580;
    sun.shadow.camera.bottom = -580;
    sun.shadow.bias = -0.00045;
    this.group.add(ambient, hemi, sun);

    // Subtle procedural sky/horizon environment reflection for glass & metallic PBR (WebGPU + WebGL2 native)
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 256;
    envCanvas.height = 128;
    const ectx = envCanvas.getContext('2d');
    const envGrad = ectx.createLinearGradient(0, 0, 0, 128);
    envGrad.addColorStop(0.0, '#60a5fa');
    envGrad.addColorStop(0.45, '#bae6fd');
    envGrad.addColorStop(0.52, '#f8fafc');
    envGrad.addColorStop(0.56, '#1e4e68');
    envGrad.addColorStop(1.0, '#0f2940');
    ectx.fillStyle = envGrad;
    ectx.fillRect(0, 0, 256, 128);
    const envTex = new THREE.CanvasTexture(envCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    this.envTex = envTex;
    this.engine.scene.environment = envTex;
  }

  _buildOcean() {
    const oceanGeo = new THREE.PlaneGeometry(6000, 6000, 180, 180);
    oceanGeo.rotateX(-Math.PI / 2);

    const oceanPosNode = Fn(() => {
      const p = positionLocal;
      const t = time;
      const w1 = sin(p.x.mul(0.017).add(p.z.mul(0.010)).add(t.mul(0.85))).mul(0.52);
      const w2 = cos(p.x.mul(-0.014).add(p.z.mul(0.022)).sub(t.mul(1.10))).mul(0.32);
      const w3 = sin(p.x.mul(0.035).sub(p.z.mul(0.026)).add(t.mul(1.40))).mul(0.16);
      const w4 = cos(p.x.mul(0.048).add(p.z.mul(0.041)).sub(t.mul(1.75))).mul(0.08);
      return vec3(p.x, p.y.add(w1).add(w2).add(w3).add(w4), p.z);
    });

    const sunVec = vec3(this.sunDir.x, this.sunDir.y, this.sunDir.z);
    const oceanColorNode = Fn(() => {
      const wp = positionWorld;
      const t = time;

      const nx = cos(wp.x.mul(0.13).add(wp.z.mul(0.08)).add(t.mul(1.35)))
        .mul(0.07)
        .add(sin(wp.x.mul(-0.25).add(wp.z.mul(0.29)).sub(t.mul(1.85))).mul(0.045))
        .add(cos(wp.x.mul(0.49).add(wp.z.mul(-0.41)).add(t.mul(2.4))).mul(0.025));
      const nz = sin(wp.x.mul(0.10).sub(wp.z.mul(0.15)).add(t.mul(1.25)))
        .mul(0.07)
        .add(cos(wp.x.mul(0.22).add(wp.z.mul(0.35)).sub(t.mul(1.7))).mul(0.045))
        .add(sin(wp.x.mul(-0.44).add(wp.z.mul(0.51)).add(t.mul(2.2))).mul(0.025));

      const N = normalize(vec3(nx, 1.0, nz));
      const V = normalize(cameraPosition.sub(wp));
      const L = normalize(sunVec);

      const warp = sin(wp.x.mul(0.010).add(wp.z.mul(0.008)))
        .mul(44.0)
        .add(cos(wp.x.mul(-0.015).add(wp.z.mul(0.013))).mul(28.0));
      const approxDist = length(vec2(wp.x.mul(0.88), wp.z.mul(1.02))).add(warp);
      const shallowMask = smoothstep(700.0, 520.0, approxDist);

      const deepCol = vec3(0.012, 0.13, 0.34);
      const midCol = vec3(0.025, 0.32, 0.56);
      const shallowCol = vec3(0.06, 0.56, 0.68);

      const baseWater = mix(deepCol, midCol, smoothstep(-0.55, 0.55, wp.y));
      const depthCol = mix(baseWater, shallowCol, shallowMask.mul(0.76));

      const fresnel = pow(smoothstep(0.0, 1.0, dot(N, V).max(0.0).oneMinus()), 4.0);
      const reflCol = mix(depthCol, vec3(0.46, 0.75, 0.96), fresnel.mul(0.66).clamp(0.0, 0.74));

      const H = normalize(L.add(V));
      const spec = pow(dot(N, H).max(0.0), 210.0).mul(1.35);
      const litCol = reflCol.add(vec3(1.0, 0.96, 0.86).mul(spec));

      // Subtle, fine coastal surf shimmer along shoreline only
      const surfBand = smoothstep(575.0, 535.0, approxDist).mul(smoothstep(480.0, 520.0, approxDist));
      const f1 = sin(wp.x.mul(0.36).add(wp.z.mul(0.27)).sub(t.mul(1.7))).mul(0.5).add(0.5);
      const f2 = cos(wp.x.mul(-0.51).add(wp.z.mul(0.45)).add(t.mul(1.25))).mul(0.5).add(0.5);
      const shoreFoam = surfBand.mul(smoothstep(0.58, 0.92, f1.mul(f2))).mul(0.24);

      return mix(litCol, vec3(0.92, 0.98, 1.0), shoreFoam);
    });

    const oceanMat = new MeshBasicNodeMaterial();
    oceanMat.positionNode = oceanPosNode();
    oceanMat.colorNode = oceanColorNode();

    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = -0.2;
    this.group.add(oceanMesh);
  }

  _buildOrganicLakeGeo(radius, seedOffset) {
    const geo = new THREE.CircleGeometry(radius, 48);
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

  _buildLakesRiverAndWaterfall() {
    const sunVec = vec3(this.sunDir.x, this.sunDir.y, this.sunDir.z);
    const waterColorNode = Fn(() => {
      const wp = positionWorld;
      const t = time;
      const n1 = sin(wp.x.mul(0.21).add(wp.z.mul(0.15)).add(t.mul(1.7))).mul(0.055);
      const n2 = cos(wp.x.mul(-0.18).add(wp.z.mul(0.29)).sub(t.mul(1.4))).mul(0.045);
      const n3 = sin(wp.x.mul(0.43).sub(wp.z.mul(0.37)).add(t.mul(2.1))).mul(0.025);
      const N = normalize(vec3(n1.add(n3), 1.0, n2.add(n3)));
      const V = normalize(cameraPosition.sub(wp));
      const fresnel = pow(dot(N, V).max(0.0).oneMinus(), 3.2);
      const baseCol = mix(vec3(0.04, 0.44, 0.64), vec3(0.50, 0.80, 0.94), fresnel.mul(0.58));
      const H = normalize(normalize(sunVec).add(V));
      const spec = pow(dot(N, H).max(0.0), 150.0).mul(0.85);
      return baseCol.add(vec3(1.0, 0.96, 0.88).mul(spec));
    });

    const lakeMat = new MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0.22 });
    lakeMat.colorNode = waterColorNode();

    const riverMat = new MeshStandardNodeMaterial({
      roughness: 0.15,
      metalness: 0.22,
      transparent: true,
    });
    riverMat.colorNode = waterColorNode();
    riverMat.opacityNode = smoothstep(370.0, 275.0, positionWorld.z);

    // Upper & Lower Lakes
    const upperLake = new THREE.Mesh(
      this._buildOrganicLakeGeo(UPPER_LAKE_SITE.radius, 0.8),
      lakeMat
    );
    upperLake.rotation.x = -Math.PI / 2;
    upperLake.position.set(UPPER_LAKE_SITE.x, UPPER_LAKE_SITE.y, UPPER_LAKE_SITE.z);
    this.group.add(upperLake);

    const lowerLake = new THREE.Mesh(
      this._buildOrganicLakeGeo(LOWER_LAKE_SITE.radius, 2.2),
      lakeMat
    );
    lowerLake.rotation.x = -Math.PI / 2;
    lowerLake.position.set(LOWER_LAKE_SITE.x, LOWER_LAKE_SITE.y, LOWER_LAKE_SITE.z);
    this.group.add(lowerLake);

    // Narrower Natural Stream along Western Green Belt (-150 -> 355)
    const riverPts = [];
    for (let i = 0; i <= 54; i += 1) {
      const t = i / 54;
      const z = -150 + t * 505;
      const x = sampleRiverCenterX(z);
      const baseY = THREE.MathUtils.lerp(17.2, -0.35, THREE.MathUtils.smoothstep(t, 0.0, 0.88));
      const y = t > 0.82 ? baseY : Math.max(baseY, sampleWorldHeight(x, z) + 0.45);
      riverPts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(riverPts);
    const spaced = curve.getSpacedPoints(128);
    const positions = [];
    const indices = [];

    for (let i = 0; i < spaced.length; i += 1) {
      const p = spaced[i];
      const t = i / (spaced.length - 1);
      const w = 9.0 + t * 7.5; // Natural 9m-16.5m stream width
      const tan = curve.getTangent(t).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      const l = p.clone().addScaledVector(right, -w * 0.5);
      const r = p.clone().addScaledVector(right, w * 0.5);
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
    this.group.add(new THREE.Mesh(riverGeo, riverMat));

    // Cascading Waterfall Ribbon connecting Upper Lake -> Lower Lake
    const wfPts = [];
    for (let i = 0; i <= 22; i += 1) {
      const t = i / 22;
      const x = THREE.MathUtils.lerp(UPPER_LAKE_SITE.x + 15, LOWER_LAKE_SITE.x - 14, t);
      const z = THREE.MathUtils.lerp(UPPER_LAKE_SITE.z + 28, LOWER_LAKE_SITE.z - 34, t);
      const slopeY = THREE.MathUtils.lerp(UPPER_LAKE_SITE.y - 0.2, LOWER_LAKE_SITE.y + 0.2, t);
      const y = Math.max(slopeY, sampleWorldHeight(x, z) + 0.95);
      wfPts.push(new THREE.Vector3(x, y, z));
    }
    const wfCurve = new THREE.CatmullRomCurve3(wfPts);
    const wfSpaced = wfCurve.getSpacedPoints(42);
    const wfPos = [];
    const wfUvs = [];
    const wfIdx = [];
    const wfW = 15;
    for (let i = 0; i < wfSpaced.length; i += 1) {
      const p = wfSpaced[i];
      const t = i / (wfSpaced.length - 1);
      const tan = wfCurve.getTangent(t).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      const l = p.clone().addScaledVector(right, -wfW * 0.5);
      const r = p.clone().addScaledVector(right, wfW * 0.5);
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

    const wfMat = new MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide });
    wfMat.colorNode = Fn(() => {
      const coords = uv();
      const f1 = sin(coords.y.mul(14.0).add(coords.x.mul(5.5)).sub(time.mul(7.5))).mul(0.5).add(0.5);
      const f2 = cos(coords.y.mul(23.0).sub(coords.x.mul(8.2)).sub(time.mul(9.2))).mul(0.5).add(0.5);
      return mix(vec3(0.24, 0.66, 0.90), vec3(0.93, 0.98, 1.0), f1.mul(0.6).add(f2.mul(0.4)));
    })();
    wfMat.opacityNode = Fn(() => {
      const coords = uv();
      return smoothstep(0.0, 0.18, coords.x)
        .mul(smoothstep(1.0, 0.82, coords.x))
        .mul(smoothstep(0.0, 0.08, coords.y))
        .mul(smoothstep(5.0, 4.3, coords.y))
        .mul(0.88);
    })();

    this.group.add(new THREE.Mesh(wfGeo, wfMat));
  }

  destroy() {
    this.engine.scene.fog = null;
    this.engine.scene.environment = null;
    this.envTex?.dispose();
    this.envTex = null;
  }
}
