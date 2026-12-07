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
  sampleProjectsRiverX,
  sampleProjectsWorldHeight,
} from './ProjectsTerrain';

export default class ProjectsOceanAndSky {
  constructor({ engine }) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'ProjectsOceanAndSky';
    this.sunDir = new THREE.Vector3(0.52, 0.44, -0.73).normalize();
    this.envTex = null;
  }

  init(parentGroup) {
    if (this.engine.camera?.instance) {
      this.engine.camera.instance.far = 7500;
      this.engine.camera.instance.updateProjectionMatrix();
    }
    this.engine.scene.fog = new THREE.FogExp2('#a6d1ee', 0.00034);

    this._buildSkyAndLighting();
    this._buildOcean();
    this._buildLakesAndRiver();
    parentGroup.add(this.group);
  }

  _buildSkyAndLighting() {
    const uSunDir = uniform(this.sunDir);
    const skyMat = new MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
    skyMat.colorNode = Fn(() => {
      const dir = normalize(positionLocal);
      const h = clamp(dir.y, 0.0, 1.0);
      const zenith = vec3(0.14, 0.42, 0.78);
      const midSky = vec3(0.45, 0.71, 0.94);
      const horizon = vec3(0.79, 0.89, 0.96);
      const base = mix(horizon, midSky, smoothstep(0.0, 0.24, h));
      const skyGrad = mix(base, zenith, smoothstep(0.2, 0.78, h));

      const sunAmt = clamp(dot(dir, uSunDir), 0.0, 1.0);
      const sunHalo = pow(sunAmt, float(10.0)).mul(vec3(0.95, 0.84, 0.65)).mul(0.28);
      const sunDisc = smoothstep(0.9992, 0.99985, sunAmt).mul(vec3(1.0, 0.97, 0.88)).mul(1.5);
      return skyGrad.add(sunHalo).add(sunDisc);
    })();

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(6200, 48, 32), skyMat);
    skyDome.renderOrder = -10;
    this.group.add(skyDome);

    const ambient = new THREE.AmbientLight('#e0ecff', 0.85);
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#526b3a', 1.15);
    const isMobile = this.engine.viewport.width < 768;
    const sun = new THREE.DirectionalLight('#fff4de', 2.65);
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

    const posAttr = oceanGeo.attributes.position;
    const shoreAttr = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i += 1) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const landH = sampleProjectsWorldHeight(x, z);
      shoreAttr[i] = Math.max(-15, Math.min(8, landH));
    }
    oceanGeo.setAttribute('aLandH', new THREE.BufferAttribute(shoreAttr, 1));

    const oceanMat = new MeshStandardNodeMaterial({
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
    });
    const uSunDir = uniform(this.sunDir);

    oceanMat.positionNode = Fn(() => {
      const p = positionLocal.toVar();
      const xz = p.xz;
      const distFade = smoothstep(2600.0, 650.0, length(xz));
      const w1 = sin(xz.x.mul(0.025).add(xz.y.mul(0.018)).add(time.mul(1.15))).mul(0.32);
      const w2 = cos(xz.x.mul(-0.021).add(xz.y.mul(0.029)).add(time.mul(0.92))).mul(0.24);
      const w3 = sin(xz.x.mul(0.062).sub(xz.y.mul(0.048)).add(time.mul(1.75))).mul(0.11);
      p.y.addAssign(w1.add(w2).add(w3).mul(distFade));
      return p;
    })();

    oceanMat.colorNode = Fn(() => {
      const xz = positionWorld.xz;
      const viewDir = normalize(cameraPosition.sub(positionWorld));
      const fresnel = pow(float(1.0).sub(clamp(dot(viewDir, vec3(0, 1, 0)), 0.0, 1.0)), float(3.2));
      const r = length(xz);
      const shallowMix = smoothstep(690.0, 420.0, r);
      const deepSea = vec3(0.03, 0.21, 0.38);
      const turquoise = vec3(0.09, 0.56, 0.66);
      const waterBase = mix(deepSea, turquoise, shallowMix);
      const skyRefl = vec3(0.66, 0.85, 0.98);
      const sunRefl = pow(
        clamp(dot(normalize(vec3(-viewDir.x, viewDir.y, -viewDir.z)), uSunDir), 0.0, 1.0),
        float(42.0)
      ).mul(0.45);
      const shimmer = sin(xz.x.mul(0.15).add(time.mul(2.1)))
        .mul(cos(xz.y.mul(0.13).sub(time.mul(1.7))))
        .mul(0.035);
      return mix(waterBase, skyRefl, fresnel.mul(0.55)).add(sunRefl).add(shimmer);
    })();

    oceanMat.opacityNode = float(0.9);
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = 0.0;
    this.group.add(oceanMesh);
  }

  _buildLakesAndRiver() {
    const lakeMat = new MeshStandardNodeMaterial({ roughness: 0.14, metalness: 0.2, transparent: true });
    lakeMat.colorNode = Fn(() => {
      const xz = positionWorld.xz;
      const ripple = sin(xz.x.mul(0.2).add(time.mul(1.6)))
        .mul(cos(xz.y.mul(0.19).sub(time.mul(1.3))))
        .mul(0.04);
      return vec3(0.14, 0.64, 0.76).add(ripple);
    })();
    lakeMat.opacityNode = float(0.88);

    [
      { site: UPPER_LAKE_SITE, segs: 36 },
      { site: LOWER_LAKE_SITE, segs: 36 },
    ].forEach(({ site, segs }) => {
      const shape = new THREE.Shape();
      for (let i = 0; i <= segs; i += 1) {
        const a = (i / segs) * Math.PI * 2;
        const rad = site.radius * (1 + Math.sin(a * 3) * 0.1 + Math.cos(a * 5) * 0.06);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      }
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), lakeMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(site.x, site.y, site.z);
      this.group.add(mesh);
    });

    const riverPts = [];
    for (let i = 0; i <= 54; i += 1) {
      const t = i / 54;
      const z = -150 + t * 505;
      const x = sampleProjectsRiverX(z);
      const baseY = THREE.MathUtils.lerp(17.2, -0.35, THREE.MathUtils.smoothstep(t, 0.0, 0.88));
      const y = t > 0.82 ? baseY : Math.max(baseY, sampleProjectsWorldHeight(x, z) + 0.45);
      riverPts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(riverPts);
    const spaced = curve.getSpacedPoints(128);
    const positions = [];
    const indices = [];

    for (let i = 0; i < spaced.length; i += 1) {
      const p = spaced[i];
      const t = i / (spaced.length - 1);
      const w = 9.0 + t * 7.5;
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
    const riverMat = new MeshStandardNodeMaterial({ roughness: 0.14, metalness: 0.2, transparent: true });
    riverMat.colorNode = lakeMat.colorNode;
    riverMat.opacityNode = smoothstep(370.0, 275.0, positionWorld.z);
    this.group.add(new THREE.Mesh(riverGeo, riverMat));
  }

  destroy() {
    this.engine.scene.fog = null;
    this.engine.scene.environment = null;
    this.envTex?.dispose();
    this.envTex = null;
  }
}
