import * as THREE from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import {
  Fn,
  clamp,
  dot,
  float,
  mix,
  normalize,
  positionLocal,
  pow,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';

/**
 * TSL Sky Dome, Sun Lighting, Hemisphere Illumination & Atmospheric Fog
 * Compatible with both WebGPURenderer and WebGL2 fallback.
 */
export default class SkyAndLighting {
  constructor({ engine }) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'AboutMeSkyAndLighting';
    this.sunDirection = new THREE.Vector3(0.54, 0.41, -0.73).normalize();
    this.skyMesh = null;
    this.sunLight = null;
  }

  init(parentGroup) {
    // Ensure camera far plane accommodates the full sky dome and ocean horizon
    if (this.engine.camera?.instance && this.engine.camera.instance.far < 6000) {
      this.engine.camera.instance.far = 6500;
      this.engine.camera.instance.updateProjectionMatrix();
    }

    // Atmospheric horizon fog matching sky & ocean blend
    this.engine.scene.fog = new THREE.FogExp2('#9ec9ea', 0.00048);

    // TSL Sky Dome (5200m radius)
    const uSunDir = uniform(this.sunDirection);
    const skyColorNode = Fn(() => {
      const dir = normalize(positionLocal);
      const h = clamp(dir.y, float(-0.2), float(1.0));

      const zenith = vec3(0.05, 0.27, 0.66);
      const midSky = vec3(0.18, 0.53, 0.89);
      const horizon = vec3(0.68, 0.87, 0.98);
      const lower = vec3(0.36, 0.62, 0.86);

      const upperCol = mix(
        horizon,
        mix(midSky, zenith, smoothstep(0.08, 0.65, h)),
        smoothstep(0.0, 0.28, h)
      );
      const lowerCol = mix(horizon, lower, smoothstep(0.0, -0.2, h));
      const baseCol = mix(lowerCol, upperCol, smoothstep(-0.01, 0.01, h));

      const sunDot = dot(dir, uSunDir).max(0.0);
      const sunGlow = vec3(1.0, 0.93, 0.78).mul(pow(sunDot, 22.0)).mul(0.42);
      const sunDisc = vec3(1.0, 0.98, 0.92).mul(smoothstep(0.9968, 0.9994, sunDot)).mul(1.1);

      return baseCol.add(sunGlow).add(sunDisc);
    });

    const skyMat = new MeshBasicNodeMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    skyMat.colorNode = skyColorNode();

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 32), skyMat);
    this.skyMesh.renderOrder = -10;
    this.group.add(this.skyMesh);

    // Ambient + Hemisphere Sky/Ground Bounce (rich atmospheric fill on shadowed mountain slopes)
    const ambient = new THREE.AmbientLight('#dbeafe', 0.72);
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#4d7c0f', 1.05);
    this.group.add(ambient, hemi);

    // Directional Sun Light with mobile-aware shadow resolution
    const isMobile = this.engine.viewport.width < 768;
    const shadowRes = isMobile ? 1024 : 2048;

    this.sunLight = new THREE.DirectionalLight('#fffbeb', 2.35);
    this.sunLight.position.copy(this.sunDirection).multiplyScalar(650);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 80;
    this.sunLight.shadow.camera.far = 1600;
    this.sunLight.shadow.camera.left = -460;
    this.sunLight.shadow.camera.right = 460;
    this.sunLight.shadow.camera.top = 460;
    this.sunLight.shadow.camera.bottom = -460;
    this.sunLight.shadow.bias = -0.00045;
    this.group.add(this.sunLight);

    parentGroup.add(this.group);
  }

  destroy() {
    this.engine.scene.fog = null;
  }
}
