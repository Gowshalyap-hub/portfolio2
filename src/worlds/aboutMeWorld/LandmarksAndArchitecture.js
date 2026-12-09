import * as THREE from 'three';
import {
  AIRPORT_SITE,
  ACHIEVEMENTS_SITE,
  BUS_TERMINAL_SITE,
  CAR_PARKING_SITE,
  CONTACT_SITE,
  HARBOUR_SITE,
  HELIPAD_SITE,
  LANDMARK_SITE,
  LIGHTHOUSE_SITE,
  PROJECTS_SITE,
  RAIL_STATION_SITE,
  SKILLS_SITE,
  sampleWorldHeight,
} from './TerrainAndForest';
import {
  AIRPLANE_RUNWAY,
  advanceAirplaneLanding,
  createAirplaneLandingState,
} from './airplaneLanding';

const FLIGHT_MODEL_SCALE = 0.041;
const FLIGHT_MODEL_POSITION = new THREE.Vector3(0, -0.35, -0.35);
const FLIGHT_MODEL_ROTATION_Y = Math.PI / 2;
const AIRPLANE_CAMERA_ROTATION_AXIS = new THREE.Vector3(0, 1, 0);
const COCKPIT_CAMERA_PRESET = {
  offset: new THREE.Vector3(0, 0.34, -2.95),
  lookAhead: new THREE.Vector3(0, 0.1, -28),
  fov: 64,
};
const HELICOPTER_CAMERA_PRESETS = {
  chase: {
    offset: new THREE.Vector3(0, 2.5, 9.6),
    lookAhead: new THREE.Vector3(0, 0.85, -8),
    fov: 50,
  },
  side: {
    offset: new THREE.Vector3(10.4, 1.75, -0.2),
    lookAhead: new THREE.Vector3(0, 0.85, -0.2),
    fov: 48,
  },
  aerial: {
    offset: new THREE.Vector3(12, 6.4, 12),
    lookAhead: new THREE.Vector3(0, 0.6, 0),
    fov: 48,
  },
  cockpit: {
    offset: new THREE.Vector3(0, 1.05, -3.65),
    lookAhead: new THREE.Vector3(0, 0.35, -30),
    fov: 62,
  },
};
const HELICOPTER_CAMERA_CYCLE = ['chase', 'side', 'aerial', 'cockpit'];
const HELICOPTER_CAMERA_ROTATION_AXIS = new THREE.Vector3(0, 1, 0);

function getDetailedHelicopterTransform(gltfScene) {
  const clone = gltfScene.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = 6.8 / Math.max(size.x, size.z, 1);
  const rotationY = size.z >= size.x ? Math.PI : Math.PI / 2;
  const centeredOffset = new THREE.Vector3(center.x, 0, center.z)
    .multiplyScalar(scale)
    .applyAxisAngle(HELICOPTER_CAMERA_ROTATION_AXIS, rotationY);

  return {
    scale,
    rotationY,
    position: new THREE.Vector3(
      -centeredOffset.x,
      -box.min.y * scale,
      -centeredOffset.z
    ),
  };
}

function getNativeHelicopterCameraPoint(point, flightTransform, normalizedModel) {
  return point
    .clone()
    .sub(flightTransform.position)
    .applyAxisAngle(HELICOPTER_CAMERA_ROTATION_AXIS, -flightTransform.rotationY)
    .multiplyScalar(normalizedModel.scale.x / flightTransform.scale)
    .add(normalizedModel.position);
}

function getNativeAirplaneCameraPoint(point, normalizedModel) {
  // Map original flight-scene camera points through the model transform and GLB normalization.
  return point
    .clone()
    .sub(FLIGHT_MODEL_POSITION)
    .applyAxisAngle(AIRPLANE_CAMERA_ROTATION_AXIS, -FLIGHT_MODEL_ROTATION_Y)
    .multiplyScalar(normalizedModel.scale.x / FLIGHT_MODEL_SCALE)
    .add(normalizedModel.position);
}

function normalizeAndPlaceGLB(gltfScene, { targetHeight, position, rotationY = 0 }) {
  const clone = gltfScene.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.001 ? targetHeight / size.y : 1;

  const wrapper = new THREE.Group();
  wrapper.position.set(...position);
  wrapper.rotation.y = rotationY;

  clone.scale.setScalar(scale);
  clone.position.set(
    -((box.min.x + box.max.x) * 0.5) * scale,
    -box.min.y * scale,
    -((box.min.z + box.max.z) * 0.5) * scale
  );
  clone.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  wrapper.add(clone);
  return wrapper;
}

/**
 * Generates sleek architectural curtain-wall facade textures with continuous
 * horizontal floor-slab spandrels, crisp vertical mullions, sky-reflection
 * glass gradients, and subtle warm interior ceiling strips.
 */
function createCurtainWallTexture({
  glassTop = '#3b6998',
  glassBottom = '#162d47',
  spandrelHex = '#0f172a',
  mullionHex = '#cbd5e1',
  warmGlowHex = '#fde68a',
  repeatX = 2,
  repeatY = 4,
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base spandrel tone
  ctx.fillStyle = spandrelHex;
  ctx.fillRect(0, 0, 512, 512);

  const floors = 8;
  const bays = 8;
  const floorH = 512 / floors;
  const bayW = 512 / bays;

  for (let f = 0; f < floors; f += 1) {
    const y0 = f * floorH;
    const glassY = y0 + floorH * 0.22;
    const glassH = floorH * 0.72;

    // Sky-to-ground gradient across each floor's glass band
    const grad = ctx.createLinearGradient(0, glassY, 0, glassY + glassH);
    grad.addColorStop(0, glassTop);
    grad.addColorStop(1, glassBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, glassY, 512, glassH);

    // Subtle horizontal louver / spandrel highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, y0 + floorH * 0.18, 512, 2);

    // Occasional soft warm interior ceiling strip (not noisy squares)
    for (let b = 0; b < bays; b += 1) {
      const seed = Math.sin(f * 31.3 + b * 17.9) * 43758.5453;
      const rand = seed - Math.floor(seed);
      if (rand > 0.78) {
        ctx.fillStyle = warmGlowHex;
        ctx.globalAlpha = 0.24;
        ctx.fillRect(b * bayW + 4, glassY + 3, bayW - 8, glassH * 0.36);
        ctx.globalAlpha = 1.0;
      }
    }
  }

  // Crisp vertical aluminum mullions
  ctx.fillStyle = mullionHex;
  for (let b = 0; b < bays; b += 1) {
    ctx.fillRect(b * bayW, 0, 4, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(b * bayW + bayW * 0.5, 0, 2, 512);
    ctx.fillStyle = mullionHex;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates textured stone/granite promenade & plaza paving so urban quays
 * and plazas read as crafted stonework instead of flat white slabs.
 */
function createStonePavingTexture({
  baseHex = '#cfc9be',
  groutHex = '#8d867a',
  accentHex = '#dcd6cb',
  repeatX = 10,
  repeatY = 4,
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 8;
  const rw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c += 1) {
      const seed = Math.sin(r * 23.1 + c * 47.7) * 43758.5453;
      const rand = seed - Math.floor(seed);
      ctx.fillStyle = rand > 0.6 ? accentHex : baseHex;
      ctx.fillRect(c * rw + offset + 2, r * rh + 2, rw - 4, rh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDestinationSignTexture(title, subtitle, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 18, canvas.height);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 5;
  ctx.strokeRect(28, 16, 724, 224);
  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '600 30px system-ui, sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 390, 82);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 64px system-ui, sans-serif';
  ctx.fillText(title.toUpperCase(), 390, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Skyscraper Archetype 1: Elliptical Curved Glass Tower (IFC / Central Harbour style)
 */
function createCurvedGlassTower({ radiusX = 12, radiusZ = 9, height = 88, glassMat, trimMat, podiumMat }) {
  const g = new THREE.Group();

  // Double-height colonnade podium
  const podiumH = 9.5;
  const podium = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusX * 1.24, radiusX * 1.28, podiumH, 32),
    podiumMat
  );
  podium.scale.z = radiusZ / radiusX;
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // Main curved elliptical shaft
  const shaftH = height - podiumH - 6;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusX * 0.92, radiusX, shaftH, 36),
    glassMat
  );
  shaft.scale.z = radiusZ / radiusX;
  shaft.position.y = podiumH + shaftH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Expressive horizontal aluminum belt bands every ~16m
  for (let y = podiumH + 16; y < podiumH + shaftH; y += 16) {
    const t = (y - podiumH) / shaftH;
    const r = radiusX * (1 - 0.08 * t) + 0.18;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.75, 36), trimMat);
    band.scale.z = radiusZ / radiusX;
    band.position.y = y;
    g.add(band);
  }

  // Sculpted cantilevered crown + spire
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusX * 0.72, radiusX * 0.92, 6.5, 32),
    trimMat
  );
  crown.scale.z = radiusZ / radiusX;
  crown.position.y = podiumH + shaftH + 3.25;
  crown.castShadow = true;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.45, 14, 10), trimMat);
  spire.position.y = podiumH + shaftH + 13;
  g.add(crown, spire);

  return g;
}

/**
 * Skyscraper Archetype 2: Tapered Crystalline Diagrid Spire (Bank of China / Shard style)
 */
function createCrystallineSpireTower({ width = 22, height = 96, glassMat, trimMat, podiumMat }) {
  const g = new THREE.Group();

  const podiumH = 9.0;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(width + 5, podiumH, width + 5), podiumMat);
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // Lower octagonal-chamfered prism
  const lowerH = height * 0.44;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.58, width * 0.68, lowerH, 8), glassMat);
  lower.rotation.y = Math.PI / 8;
  lower.position.y = podiumH + lowerH * 0.5;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Mid recessed setback prism
  const midH = height * 0.34;
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.42, width * 0.54, midH, 8), glassMat);
  mid.rotation.y = Math.PI / 8;
  mid.position.y = podiumH + lowerH + midH * 0.5;
  mid.castShadow = true;
  g.add(mid);

  // Top crystalline diagonal wedge
  const topH = height * 0.22;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.14, width * 0.38, topH, 4), glassMat);
  top.rotation.y = Math.PI / 4;
  top.position.y = podiumH + lowerH + midH + topH * 0.5;
  top.castShadow = true;
  g.add(top);

  // Structural corner steel ribs
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, height * 0.78, 0.65), trimMat);
    rib.position.set(
      Math.cos(angle) * (width * 0.52),
      podiumH + height * 0.39,
      Math.sin(angle) * (width * 0.52)
    );
    g.add(rib);
  }

  // Twin slender needle spires
  [-2.2, 2.2].forEach((ox) => {
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 18, 8), trimMat);
    needle.position.set(ox, podiumH + lowerH + midH + topH + 8, 0);
    g.add(needle);
  });

  return g;
}

/**
 * Skyscraper Archetype 3: Twin-Tower Skybridge Complex
 */
function createTwinSkybridgeTower({ span = 26, height = 78, glassMat, trimMat, podiumMat }) {
  const g = new THREE.Group();

  // Shared retail & transit podium
  const podiumH = 8.5;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(span + 16, podiumH, 20), podiumMat);
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  const towerHeights = [height, height * 0.88];
  [-span * 0.48, span * 0.48].forEach((tx, idx) => {
    const th = towerHeights[idx];
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(12.5, th, 14.5), glassMat);
    shaft.position.set(tx, podiumH + th * 0.5, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const fin = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.5, 15.2), trimMat);
    fin.position.set(tx, podiumH + th + 0.75, 0);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 8), podiumMat);
    roofCap.position.set(tx, podiumH + th + 3.0, 0);
    g.add(shaft, fin, roofCap);
  });

  // Glazed 3-story skybridge at 62% height
  const bridgeY = podiumH + height * 0.58;
  const bridgeFrame = new THREE.Mesh(new THREE.BoxGeometry(span - 4, 5.8, 7.6), trimMat);
  bridgeFrame.position.set(0, bridgeY, 0);
  bridgeFrame.castShadow = true;
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(span - 5, 4.2, 8.0), glassMat);
  bridgeGlass.position.set(0, bridgeY, 0);
  g.add(bridgeFrame, bridgeGlass);

  return g;
}

/**
 * Skyscraper Archetype 4: Stepped Terraced Sky-Garden Tower
 */
function createTerracedGardenTower({ width = 24, depth = 22, height = 66, glassMat, trimMat, podiumMat }) {
  const g = new THREE.Group();
  const gardenMat = new THREE.MeshStandardMaterial({ color: '#3b7a38', roughness: 0.85 });

  const tiers = [
    { w: width + 4, d: depth + 4, h: 9.0, ox: 0, oz: 0, mat: podiumMat },
    { w: width, d: depth, h: height * 0.42, ox: -1.5, oz: 0, mat: glassMat },
    { w: width * 0.74, d: depth * 0.78, h: height * 0.34, ox: 2.5, oz: -1.2, mat: glassMat },
    { w: width * 0.5, d: depth * 0.54, h: height * 0.24, ox: -1.0, oz: 1.5, mat: glassMat },
  ];

  let curY = 0;
  tiers.forEach((tier, idx) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(tier.w, tier.h, tier.d), tier.mat);
    mesh.position.set(tier.ox, curY + tier.h * 0.5, tier.oz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    if (idx > 0) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(tier.w + 0.8, 0.9, tier.d + 0.8), trimMat);
      slab.position.set(tier.ox, curY + tier.h + 0.45, tier.oz);
      const greenRoof = new THREE.Mesh(new THREE.BoxGeometry(tier.w * 0.86, 0.35, tier.d * 0.86), gardenMat);
      greenRoof.position.set(tier.ox, curY + tier.h + 1.05, tier.oz);
      g.add(slab, greenRoof);
    }
    curY += tier.h;
  });

  return g;
}

function createModernMotorYacht(length = 14) {
  const yacht = new THREE.Group();
  const s = length / 14;
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22, metalness: 0.25 });
  const navyMat = new THREE.MeshStandardMaterial({ color: '#0f294a', roughness: 0.3, metalness: 0.35 });
  const teakMat = new THREE.MeshStandardMaterial({ color: '#9a6b3f', roughness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', roughness: 0.08, metalness: 0.35, opacity: 0.85, transparent: true });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8 * s, 1.3 * s, 12.6 * s), whiteMat);
  hull.position.set(0, 0.5 * s, 0);
  hull.castShadow = true;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.9 * s, 3.2 * s, 4), whiteMat);
  bow.rotation.y = Math.PI / 4;
  bow.rotation.x = Math.PI / 2;
  bow.scale.set(1.0, 1.0, 0.48);
  bow.position.set(0, 0.52 * s, 7.6 * s);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.9 * s, 0.28 * s, 12.7 * s), navyMat);
  stripe.position.set(0, 0.72 * s, 0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.5 * s, 0.12 * s, 11.8 * s), teakMat);
  deck.position.set(0, 1.18 * s, -0.2 * s);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.8 * s, 1.3 * s, 6.2 * s), whiteMat);
  cabin.position.set(0, 1.85 * s, -0.5 * s);
  cabin.castShadow = true;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.88 * s, 0.78 * s, 5.4 * s), glassMat);
  windshield.position.set(0, 1.9 * s, -0.2 * s);
  const flybridge = new THREE.Mesh(new THREE.BoxGeometry(2.4 * s, 0.35 * s, 4.2 * s), whiteMat);
  flybridge.position.set(0, 2.65 * s, -1.0 * s);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.15 * s, 0.12 * s, 8, 16, Math.PI), whiteMat);
  arch.position.set(0, 2.8 * s, -1.5 * s);

  yacht.add(hull, bow, stripe, deck, cabin, windshield, flybridge, arch);
  return yacht;
}

function createPatioUmbrella(colorHex = '#e11d48') {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.65 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65, side: THREE.DoubleSide });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8), poleMat);
  pole.position.y = 1.4;
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.65, 8), fabricMat);
  canopy.position.y = 2.85;
  canopy.castShadow = true;
  g.add(pole, canopy);
  return g;
}

/**
 * Hong Kong Island-Inspired Developed Districts:
 * A. Modern City Centre Skyline (4 distinct skyscraper archetypes + GLB mid-rises)
 * B. Residential Neighbourhood (Apartments, Villas, Courtyard Gardens)
 * C. Monumental About Me Cultural Complex (130m x 92m, 42m tall curved canopy & glass atrium)
 * D. Textured Granite Waterfront Promenade, Cafes & 3-Pier Yacht Marina
 * E. Coastal Beach with Umbrellas & Architectural Lighthouse
 */
export default class LandmarksAndArchitecture {
  constructor({ engine, planner = null }) {
    this.engine = engine;
    this.planner = planner;
    this.group = new THREE.Group();
    this.group.name = 'AboutMeHongKongCity';
    this.lighthouseBeam = null;
    this.pavilionRing = null;
    this.clickableMeshes = [];
    this.physicsBodies = [];
    this.buildingObstacles = [];
    this.textures = [];
    this.airportAirplane = null;
    this.airportBaseY = 0;
    this.helipadHelicopter = null;
    this.helipadMainRotor = null;
    this.helipadTailRotor = null;
    this.helipadBaseY = 0;
    this.helipadHelicopterHomePosition = new THREE.Vector3(0, 1.02, 0);
    this.helipadHelicopterHomeRotation = -0.6;
    this.helicopterFlightTransform = null;
    this.helicopterArrival = null;
    this.helicopterArrivalOptions = null;
    this.helicopterFlightMode = 'auto';
    this.helicopterCameraView = 'chase';
    this.helicopterAutoCycle = false;
    this.helicopterReducedMotion = false;
    this.helicopterControlsRef = null;
    this.helicopterKeys = {};
    this.helicopterCameraElapsed = 0;
    this.helicopterCameraCycleIndex = 0;
    this.helicopterCameraBaseFov = null;
    this.helicopterCameraBaseMinDistance = null;
    this.helicopterRotorRpm = 0;
    this.helicopterCameraOffset = new THREE.Vector3();
    this.helicopterCameraLook = new THREE.Vector3();
    this.helicopterPoseEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.helicopterPoseQuaternion = new THREE.Quaternion();
    this.carCameraBaseFov = null;
    this.carCameraBaseMinDistance = null;
    this.helicopterModelRotation = new THREE.Quaternion();
    this.airplaneArrival = null;
    this.airplaneArrivalOptions = null;
    this.airplaneFlightMode = 'auto';
    this.airplaneCameraView = 'chase';
    this.airplaneAutoCycle = false;
    this.airplaneReducedMotion = false;
    this.airplaneControlsRef = null;
    this.airplaneKeys = {};
    this.airplaneTelemetryElapsed = 0;
    this.airplaneCameraElapsed = 0;
    this.airplaneCameraCycleIndex = 0;
    this.airplaneCameraBaseFov = null;
  }

  async init(parentGroup) {
    const assets = await Promise.all([
      this.engine.resources.loadGLTF('arch-6story', '/models/env/6Story_Stack_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-4story', '/models/env/4Story_Wide_2Doors_Roof_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-3story', '/models/env/3Story_Balcony_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-2story-bal', '/models/env/2Story_Balcony_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-2story-col', '/models/env/2Story_Columns_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-2story-sign', '/models/env/2Story_Sign_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-1story-sign', '/models/env/1Story_Sign_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-bldg1', '/models/env/Building1_Large.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-bldg2', '/models/env/Building2_Large.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-bldg3', '/models/env/Building3_Big.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-house1', '/models/env/House1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('arch-house2', '/models/env/House2.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-palm', '/models/env/PalmTree_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-tree1', '/models/env/CommonTree_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-flowers', '/models/env/Flowers.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-bush', '/models/env/BushBerries_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-bench', '/models/env/Bench_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-table', '/models/env/Table_RoundSmall.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-chair', '/models/env/Chair_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-light2', '/models/env/Streetlight_Double.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('prop-sail', '/models/env/BoatWSail.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('veh-a380', '/models/A380_nologo.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('veh-heli', '/models/helicopter.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('veh-bus', '/models/bus.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('veh-cruise', '/models/CruiseShip.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('veh-car', '/models/car_ferrari.glb', { preferOptimized: true }),
    ]);

    const lib = {
      story6: assets[0].scene,
      story4: assets[1].scene,
      story3: assets[2].scene,
      story2Bal: assets[3].scene,
      story2Col: assets[4].scene,
      story2Sign: assets[5].scene,
      story1Sign: assets[6].scene,
      bldg1: assets[7].scene,
      bldg2: assets[8].scene,
      bldg3: assets[9].scene,
      house1: assets[10].scene,
      house2: assets[11].scene,
      palm: assets[12].scene,
      tree1: assets[13].scene,
      flowers: assets[14].scene,
      bush: assets[15].scene,
      bench: assets[16].scene,
      table: assets[17].scene,
      chair: assets[18].scene,
      light2: assets[19].scene,
      sail: assets[20].scene,
      a380: assets[21].scene,
      heli: assets[22].scene,
      bus: assets[23].scene,
      cruise: assets[24].scene,
      car: assets[25].scene,
    };

    // Reserve major landmarks & 6 distributed transport footprints before placing city buildings
    this.planner?.registerReservedBox(LANDMARK_SITE.x, LANDMARK_SITE.z, 68, 50, 'landmark');
    this.planner?.registerReservedBox(AIRPORT_SITE.x, AIRPORT_SITE.z, 132, 48, 'airport');
    this.planner?.registerReservedBox(HELIPAD_SITE.x, HELIPAD_SITE.z, 34, 34, 'helipad');
    this.planner?.registerReservedBox(BUS_TERMINAL_SITE.x, BUS_TERMINAL_SITE.z, 26, 24, 'bus-terminal');
    this.planner?.registerReservedBox(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z, 22, 34, 'rail-station');
    this.planner?.registerReservedBox(HARBOUR_SITE.x, HARBOUR_SITE.z - 22, 120, 30, 'harbour-quay');
    this.planner?.registerReservedBox(
      PROJECTS_SITE.x,
      PROJECTS_SITE.z,
      PROJECTS_SITE.halfWidth,
      PROJECTS_SITE.halfDepth,
      'projects'
    );
    this.planner?.registerReservedBox(
      SKILLS_SITE.x,
      SKILLS_SITE.z,
      SKILLS_SITE.halfWidth,
      SKILLS_SITE.halfDepth,
      'skills'
    );
    this.planner?.registerReservedBox(
      ACHIEVEMENTS_SITE.x,
      ACHIEVEMENTS_SITE.z,
      ACHIEVEMENTS_SITE.halfWidth,
      ACHIEVEMENTS_SITE.halfDepth,
      'achievements'
    );
    this.planner?.registerReservedBox(
      CONTACT_SITE.x,
      CONTACT_SITE.z,
      CONTACT_SITE.halfWidth,
      CONTACT_SITE.halfDepth,
      'contact'
    );

    const safeBuild = (name, fn) => {
      try {
        fn();
      } catch (err) {
        console.error(`[LandmarksAndArchitecture] ${name} failed:`, err);
      }
    };

    safeBuild('MajorAboutMeLandmark', () => this._buildMajorAboutMeLandmark(lib));
    safeBuild('TransportFacilities', () => this._buildTransportFacilities(lib));
    safeBuild('CityCentreSkyline', () => this._buildCityCentreSkyline(lib));
    safeBuild('EastCommercialAndCivic', () => this._buildEastCommercialAndCivic(lib));
    safeBuild('ResidentialNeighbourhood', () => this._buildResidentialNeighbourhood(lib));
    safeBuild('WaterfrontAndMarina', () => this._buildWaterfrontAndMarina(lib));
    safeBuild('CoastalLighthouseAndBeach', () => this._buildCoastalLighthouseAndBeach(lib));
    safeBuild('ProjectsInnovationCentre', () => this._buildProjectsInnovationCentre());
    safeBuild('SkillsTechnologyCampus', () => this._buildSkillsTechnologyCampus());
    safeBuild('AchievementsAwardCentre', () => this._buildAchievementsAwardCentre());
    safeBuild('ContactConnectionHarbour', () => this._buildContactConnectionHarbour());

    parentGroup.add(this.group);
  }

  _tagDestinationLandmark(group, id) {
    group.userData.landmarkId = id;
    group.userData.interactiveId = id;
    group.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.userData.landmarkId = id;
      obj.userData.interactiveId = id;
      obj.castShadow = true;
      obj.receiveShadow = true;
      this.clickableMeshes.push(obj);
    });
  }

  _addDestinationSign(group, { title, subtitle, accentHex, width, position, stoneMat, metalMat }) {
    const sign = new THREE.Group();
    sign.position.set(...position);
    const signTex = createDestinationSignTexture(title, subtitle, accentHex);
    this.textures.push(signTex);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.3, 0.9), stoneMat);
    plinth.position.y = 0.15;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, 2.45, 0.36), metalMat);
    panel.position.y = 2.15;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.34, 2.12),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42, side: THREE.DoubleSide })
    );
    face.position.set(0, 2.15, 0.19);
    sign.add(plinth, panel, face);

    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), metalMat);
      post.position.set(side * (width * 0.5 - 0.22), 1.6, 0);
      sign.add(post);
    });

    const lightMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    });
    const headerLight = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.08, 0.42), lightMat);
    headerLight.position.set(0, 3.33, 0);
    sign.add(headerLight);
    group.add(sign);
  }

  _buildProjectsInnovationCentre() {
    const site = PROJECTS_SITE;
    const centre = new THREE.Group();
    centre.name = 'ProjectsInnovationCentre';
    centre.position.set(site.x, site.y, site.z);

    const plazaTex = createStonePavingTexture({
      baseHex: '#d8d2c8',
      groutHex: '#8f9290',
      accentHex: '#f1ede5',
      repeatX: 8,
      repeatY: 8,
    });
    const glassTex = createCurtainWallTexture({
      glassTop: '#9be5f2',
      glassBottom: '#1e5674',
      spandrelHex: '#172d3c',
      mullionHex: '#d9f4f4',
      repeatX: 4,
      repeatY: 3,
    });
    this.textures.push(plazaTex, glassTex);

    const stoneMat = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.62, metalness: 0.04 });
    const paleStoneMat = new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.42 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.72 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      map: glassTex,
      roughness: 0.14,
      metalness: 0.22,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const warmLightMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#f59e0b',
      emissiveIntensity: 0.48,
      roughness: 0.35,
    });

    const plaza = new THREE.Mesh(new THREE.BoxGeometry(34, 0.5, 34), stoneMat);
    plaza.position.y = 0.25;
    const podium = new THREE.Mesh(new THREE.BoxGeometry(29, 1.1, 22), paleStoneMat);
    podium.position.set(0, 0.8, -1.5);
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(8, 6.8, 13), glassMat);
    leftWing.position.set(-10.5, 4.75, -1.5);
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(8, 6.8, 13), glassMat);
    rightWing.position.set(10.5, 4.75, -1.5);
    const atrium = new THREE.Mesh(new THREE.BoxGeometry(13, 10, 14), glassMat);
    atrium.position.set(0, 6.05, -1.5);
    const upperLantern = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3, 8.5), glassMat);
    upperLantern.position.set(0, 12.55, -1.5);

    const atriumFloor = new THREE.Mesh(new THREE.BoxGeometry(27, 0.35, 19), paleStoneMat);
    atriumFloor.position.set(0, 1.38, -1.5);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(31.5, 0.82, 21.5), darkMetalMat);
    canopy.position.set(0, 14.5, -1.5);
    const canopyCrown = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.3, 10), darkMetalMat);
    canopyCrown.position.set(0, 15.06, -1.5);
    const canopyFascia = [
      new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.22, 0.3), darkMetalMat),
      new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 21.2), darkMetalMat),
      new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 21.2), darkMetalMat),
    ];
    canopyFascia[0].position.set(0, 14.0, 9.0);
    canopyFascia[1].position.set(-15.55, 14.0, -1.5);
    canopyFascia[2].position.set(15.55, 14.0, -1.5);
    const canopyEdge = new THREE.Mesh(new THREE.BoxGeometry(29.5, 0.08, 0.08), warmLightMat);
    canopyEdge.position.set(0, 13.96, 9.05);
    const canopySupports = [-15.05, 15.05].flatMap((x) =>
      [-9, 7].map((z) => {
        const support = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 13.5, 12), darkMetalMat);
        support.position.set(x, 7.315, z);
        return support;
      })
    );

    const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(11, 0.45, 4.2), paleStoneMat);
    entranceCanopy.position.set(0, 5.2, 8.1);
    const entranceLight = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.12, 3.2), warmLightMat);
    entranceLight.position.set(0, 4.92, 8.1);
    const entranceSteps = [0, 1, 2, 3].map((step) => {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 1.2), paleStoneMat);
      tread.position.set(0, 0.61 + step * 0.2, 7.5 + step * 1.2);
      return tread;
    });

    centre.add(
      plaza,
      podium,
      leftWing,
      rightWing,
      atrium,
      upperLantern,
      atriumFloor,
      canopy,
      canopyCrown,
      ...canopyFascia,
      canopyEdge,
      ...canopySupports,
      entranceCanopy,
      entranceLight,
      ...entranceSteps
    );
    // Exterior structural facade fins & illuminated pathway bollards
    [-13.5, -7.5, 7.5, 13.5].forEach((fx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 12.8, 0.8), darkMetalMat);
      fin.position.set(fx, 7.75, 5.2);
      centre.add(fin);
    });
    [-5.2, 5.2].forEach((bx) => {
      [9.5, 12.2].forEach((bz) => {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.1, 10), darkMetalMat);
        bollard.position.set(bx, 1.05, bz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 10), warmLightMat);
        cap.position.set(bx, 1.62, bz);
        centre.add(bollard, cap);
      });
    });

    this._addDestinationSign(centre, {
      title: 'Projects',
      subtitle: 'Innovation and Exhibition Centre',
      accentHex: '#67e8f9',
      width: 9.2,
      position: [0, 0, 14.6],
      stoneMat: paleStoneMat,
      metalMat: darkMetalMat,
    });
    this._tagDestinationLandmark(centre, 'projects');
    this._buildProjectsInterior(centre);
    this.group.add(centre);
  }

  _buildProjectsInterior(centre) {
    const interior = new THREE.Group();
    interior.name = 'ProjectsExhibitionInterior';
    interior.position.set(0, 1.38, -1.5);

    const floorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.24, metalness: 0.2 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.65, roughness: 0.25 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.78 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.08,
      metalness: 0.15,
      transmission: 0.45,
      transparent: true,
      opacity: 0.45,
      clearcoat: 1.0,
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });

    const galleryFloor = new THREE.Mesh(new THREE.BoxGeometry(27, 0.08, 19), floorMat);
    galleryFloor.receiveShadow = true;
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.85, 36), trimMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.05;
    interior.add(galleryFloor, centerRing);

    const mainLight = new THREE.PointLight('#e0f2fe', 3.0, 32, 1.4);
    mainLight.position.set(0, 8.2, 0);
    const warmLight = new THREE.PointLight('#fef3c7', 1.8, 26, 1.5);
    warmLight.position.set(0, 4.2, 4);
    interior.add(mainLight, warmLight);

    // Central Featured Exhibition Pedestal
    const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.75, 1.0, 28), metalMat);
    hubBase.position.y = 0.5;
    const hubCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 0),
      new THREE.MeshPhysicalMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 0.6,
        roughness: 0.12,
        metalness: 0.4,
        clearcoat: 1.0,
      })
    );
    hubCore.position.y = 2.05;
    interior.add(hubBase, hubCore);

    // 4 Individual Project Showcase Stations (unobstructed inside the main atrium)
    const projects = [
      {
        id: 'learning-style',
        title: 'LEARNING STYLE ML',
        desc: 'Predicts VARK learning style via Random Forest',
        tech: 'Python · Flask · scikit-learn · SQLite',
        accent: '#38bdf8',
        pos: [-5.2, 0, -5.2],
        rotY: 0.42,
      },
      {
        id: 'gridguardian',
        title: 'GRIDGUARDIAN AI',
        desc: 'Smart Grid demand, solar & anomaly intelligence',
        tech: 'Flask · RF · XGBoost · LightGBM · Chart.js',
        accent: '#10b981',
        pos: [-5.2, 0, 0.2],
        rotY: 1.35,
      },
      {
        id: 'poultry-refine',
        title: 'POULTRY REFINE',
        desc: 'YOLO poultry monitoring, Digital Twin & AR',
        tech: 'Python · YOLO · Computer Vision · AR',
        accent: '#f59e0b',
        pos: [5.2, 0, -5.2],
        rotY: -0.42,
      },
      {
        id: 'mastiq',
        title: 'MASTIQ AI + IOT',
        desc: 'Early bovine mastitis risk prediction system',
        tech: 'ESP32 · MQTT · FastAPI · Flutter · ML',
        accent: '#a855f7',
        pos: [5.2, 0, 0.2],
        rotY: -1.35,
      },
    ];

    projects.forEach((proj) => {
      const station = new THREE.Group();
      station.position.set(...proj.pos);
      station.rotation.y = proj.rotY;

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.25), metalMat);
      plinth.position.y = 0.5;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.14), glassMat);
      frame.position.set(0, 2.35, 0);

      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 560;
      scrCanvas.height = 360;
      const ctx = scrCanvas.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 560, 360);
      ctx.strokeStyle = proj.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 540, 340);
      ctx.fillStyle = proj.accent;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(proj.title, 280, 82);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '21px system-ui, sans-serif';
      ctx.fillText(proj.desc, 280, 155);
      ctx.fillStyle = '#bae6fd';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(proj.tech, 280, 225);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Click for full overview & links', 280, 300);

      const scrTex = new THREE.CanvasTexture(scrCanvas);
      scrTex.colorSpace = THREE.SRGBColorSpace;
      scrTex.anisotropy = 4;
      scrTex.minFilter = THREE.LinearMipmapLinearFilter;
      scrTex.magFilter = THREE.LinearFilter;
      this.textures.push(scrTex);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.0),
        new THREE.MeshStandardMaterial({
          map: scrTex,
          emissive: proj.accent,
          emissiveMap: scrTex,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        })
      );
      screen.position.set(0, 2.35, 0.09);

      station.add(plinth, frame, screen);
      station.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.projectDisplayId = proj.id;
        obj.userData.interactiveId = `project-${proj.id}`;
        obj.castShadow = true;
        obj.receiveShadow = true;
        this.clickableMeshes.push(obj);
      });
      interior.add(station);
    });

    // Gallery seating benches
    [-3.6, 3.6].forEach((bx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 0.9), seatMat);
      bench.position.set(bx, 0.28, 5.8);
      interior.add(bench);
    });

    centre.add(interior);
  }

  _buildSkillsTechnologyCampus() {
    const site = SKILLS_SITE;
    const campus = new THREE.Group();
    campus.name = 'SkillsTechnologyCampus';
    campus.position.set(site.x, site.y, site.z);

    const pavingTex = createStonePavingTexture({
      baseHex: '#d3d9d5',
      groutHex: '#818e8b',
      accentHex: '#e9efeb',
      repeatX: 7,
      repeatY: 5,
    });
    const glassTex = createCurtainWallTexture({
      glassTop: '#a4f4d0',
      glassBottom: '#176a63',
      spandrelHex: '#142f36',
      mullionHex: '#c4f1de',
      repeatX: 4,
      repeatY: 3,
    });
    this.textures.push(pavingTex, glassTex);

    const pavingMat = new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.66 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#d9e0dc', roughness: 0.52 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.32, metalness: 0.68 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      map: glassTex,
      roughness: 0.15,
      metalness: 0.25,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const gardenMat = new THREE.MeshStandardMaterial({ color: '#477e58', roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#5e9d65', roughness: 0.86 });
    const lightMat = new THREE.MeshStandardMaterial({
      color: '#a7f3d0',
      emissive: '#34d399',
      emissiveIntensity: 0.45,
    });

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(36, 0.5, 28), pavingMat);
    foundation.position.y = 0.25;
    const researchBase = new THREE.Mesh(new THREE.BoxGeometry(15, 1.1, 14.8), concreteMat);
    researchBase.position.set(-2.5, 0.8, -5);
    const researchHall = new THREE.Mesh(new THREE.BoxGeometry(14.8, 7.5, 13.8), glassMat);
    researchHall.position.set(-2.5, 5.1, -5);
    const researchRoof = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.55, 15.2), trimMat);
    researchRoof.position.set(-2.5, 9.12, -5);
    const researchCrown = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.4, 2.5, 8), glassMat);
    researchCrown.position.set(-2.5, 10.67, -5);
    researchCrown.rotation.y = Math.PI / 8;
    const crownCap = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.3, 9.1), trimMat);
    crownCap.position.set(-2.5, 12.07, -5);
    const labBase = new THREE.Mesh(new THREE.BoxGeometry(13, 0.9, 9), concreteMat);
    labBase.position.set(11.5, 0.7, -4.2);
    const labWing = new THREE.Mesh(new THREE.BoxGeometry(12.8, 5.8, 8.8), glassMat);
    labWing.position.set(11.5, 4.05, -4.2);
    const labRoof = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.55, 9.5), trimMat);
    labRoof.position.set(11.5, 7.22, -4.2);
    const skyLink = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.4, 3.8), glassMat);
    skyLink.position.set(6.7, 3.05, -3.6);
    const linkCap = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 4.2), trimMat);
    linkCap.position.set(6.7, 4.88, -3.6);

    const fins = [];
    for (let x = -8.7; x <= 3.9; x += 2.1) {
      if (x > -5.5 && x < 0.6) continue;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.6, 0.62), trimMat);
      fin.position.set(x, 4.65, 2.55);
      fins.push(fin);
    }
    const researchBelts = [];
    [-7.7, 2.7].forEach((x) => {
      [3.1, 6.5].forEach((y) => {
        const belt = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 0.32), trimMat);
        belt.position.set(x, y, 2.08);
        researchBelts.push(belt);
      });
    });
    const labFins = [];
    for (let x = 6.2; x <= 16.2; x += 2) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 0.56), trimMat);
      fin.position.set(x, 3.9, 0.52);
      labFins.push(fin);
    }
    const facadeLight = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.1, 0.24), lightMat);
    facadeLight.position.set(-2.5, 1.35, 2.18);
    const labFacadeLight = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.1, 0.24), lightMat);
    labFacadeLight.position.set(11.5, 1.25, 0.55);

    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 7), gardenMat);
    courtyard.position.set(-2.5, 0.59, 8.3);
    const courtyardPath = new THREE.Mesh(new THREE.BoxGeometry(9, 0.14, 1.4), concreteMat);
    courtyardPath.position.set(-2.5, 0.75, 4.55);
    const planters = [-8.7, 3.7].map((x) => {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 5.8), concreteMat);
      planter.position.set(x, 0.9, 8.4);
      const shrub = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), foliageMat);
      shrub.scale.set(0.72, 0.62, 2.45);
      shrub.position.set(x, 1.45, 8.4);
      return [planter, shrub];
    });
    const courtyardTrees = [-6.4, 1.4].map((x) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.5, 8), trimMat);
      trunk.position.set(x, 1.85, 8.3);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), foliageMat);
      crown.scale.set(1.15, 1.25, 1.05);
      crown.position.set(x, 3.25, 8.3);
      return [trunk, crown];
    });
    const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.38, 2.8), trimMat);
    entranceCanopy.position.set(-2.5, 4.9, 3.7);
    const entranceLight = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.09, 2), lightMat);
    entranceLight.position.set(-2.5, 4.7, 3.7);
    const entryVestibule = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.8, 2.4), glassMat);
    entryVestibule.position.set(-2.5, 2.65, 3.1);
    const entryPortal = [-5.35, 0.35].map((x) => {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.0, 0.22), trimMat);
      jamb.position.set(x, 2.65, 2.0);
      return jamb;
    });
    const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.22, 0.22), trimMat);
    portalHeader.position.set(-2.5, 4.65, 2.0);
    const entrySteps = [0, 1].map((step) => {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(7, 0.16, 0.8), concreteMat);
      tread.position.set(-2.5, 0.68 + step * 0.16, 5.2 + step * 0.8);
      return tread;
    });

    campus.add(
      foundation,
      researchBase,
      researchHall,
      researchRoof,
      researchCrown,
      crownCap,
      labBase,
      labWing,
      labRoof,
      skyLink,
      linkCap,
      ...fins,
      ...researchBelts,
      ...labFins,
      facadeLight,
      labFacadeLight,
      courtyard,
      courtyardPath,
      ...planters.flat(),
      ...courtyardTrees.flat(),
      entranceCanopy,
      entranceLight,
      entryVestibule,
      ...entryPortal,
      portalHeader,
      ...entrySteps
    );
    // Exterior illuminated pathway bollards
    [7.8, 15.0].forEach((bx) => {
      [5.5, 7.6].forEach((bz) => {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.0, 10), trimMat);
        bollard.position.set(bx, 0.85, bz);
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10),
          new THREE.MeshStandardMaterial({ color: '#6ee7b7', emissive: '#10b981', emissiveIntensity: 0.9 })
        );
        cap.position.set(bx, 1.38, bz);
        campus.add(bollard, cap);
      });
    });

    this._addDestinationSign(campus, {
      title: 'Skills',
      subtitle: 'AI Research & Technology Centre',
      accentHex: '#6ee7b7',
      width: 8.2,
      position: [11.4, 0, 8.1],
      stoneMat: concreteMat,
      metalMat: trimMat,
    });
    this._tagDestinationLandmark(campus, 'skills');
    this._buildSkillsInterior(campus);
    this.group.add(campus);
  }

  _buildSkillsInterior(campus) {
    const interior = new THREE.Group();
    interior.name = 'SkillsResearchInterior';
    interior.position.set(0, 0.85, -1.0);

    const floorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.25, metalness: 0.2 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.78 });
    const seatMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#a7f3d0',
      roughness: 0.08,
      metalness: 0.15,
      transmission: 0.45,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
    });

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.1, 48), floorMat);
    floor.receiveShadow = true;
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.45, 48),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.75 })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.06;
    interior.add(floor, floorRing);

    const mainLight = new THREE.PointLight('#d1fae5', 2.6, 28, 1.4);
    mainLight.position.set(0, 6.8, 0);
    const accentLight = new THREE.PointLight('#38bdf8', 1.8, 24, 1.5);
    accentLight.position.set(0, 3.8, -2);
    interior.add(mainLight, accentLight);

    // Central Research Hub Pedestal
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 0.9, 24), metalMat);
    hub.position.y = 0.45;
    const hubRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.05, 10, 36),
      new THREE.MeshStandardMaterial({ color: '#6ee7b7', emissive: '#10b981', emissiveIntensity: 0.85 })
    );
    hubRing.rotation.x = Math.PI / 2;
    hubRing.position.y = 0.95;
    interior.add(hub, hubRing);

    // 6 Wall-Mounted Exhibition Zones
    const zones = [
      { id: 'programming', title: '1. PROGRAMMING', status: 'Used in Projects', items: 'Python · Flask · FastAPI · Flutter · SQLite', accent: '#38bdf8', pos: [-5.3, 2.2, -4.8], rotY: 0.72 },
      { id: 'ml', title: '2. MACHINE LEARNING', status: 'Used in Projects', items: 'scikit-learn · Random Forest · XGBoost · LightGBM', accent: '#10b981', pos: [-1.9, 2.2, -6.9], rotY: 0.24 },
      { id: 'dl', title: '3. DEEP LEARNING', status: 'Currently Exploring', items: 'Neural Networks · Model Architectures', accent: '#a855f7', pos: [1.9, 2.2, -6.9], rotY: -0.24 },
      { id: 'cv', title: '4. COMPUTER VISION', status: 'Used in Projects', items: 'YOLO Object Detection · Image Processing', accent: '#f59e0b', pos: [5.3, 2.2, -4.8], rotY: -0.72 },
      { id: 'nlp', title: '5. NATURAL LANGUAGE', status: 'Currently Exploring', items: 'NLP · Chatbot Integration', accent: '#ec4899', pos: [6.2, 2.3, -3.2], rotY: -1.15 },
      { id: 'genai', title: '6. GENERATIVE AI', status: 'Currently Exploring', items: 'Generative Models · AI Recommendations', accent: '#67e8f9', pos: [6.2, 2.3, 0.8], rotY: -1.57 },
    ];

    zones.forEach((z) => {
      const group = new THREE.Group();
      group.position.set(...z.pos);
      group.rotation.y = z.rotY;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 0.14), glassMat);
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 320;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 320);
      ctx.strokeStyle = z.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 492, 300);
      ctx.fillStyle = z.accent;
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(z.title, 256, 80);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(z.status.toUpperCase(), 256, 132);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '20px system-ui, sans-serif';
      const words = z.items.split(' ');
      let line = '';
      let ly = 195;
      words.forEach((w) => {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > 430 && line) {
          ctx.fillText(line, 256, ly);
          line = w;
          ly += 28;
        } else {
          line = test;
        }
      });
      if (line) ctx.fillText(line, 256, ly);
      ctx.fillStyle = '#64748b';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Click to inspect zone', 256, 268);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.textures.push(tex);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(3.05, 1.85),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: z.accent,
          emissiveMap: tex,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        })
      );
      screen.position.z = 0.09;

      group.add(frame, screen);
      if (z.id === 'programming' || z.id === 'ml' || z.id === 'dl' || z.id === 'cv') {
        group.lookAt(0, 2.3, 1.5);
      }
      group.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.skillsDisplayId = z.id;
        obj.userData.interactiveId = `skills-${z.id}`;
        this.clickableMeshes.push(obj);
      });
      interior.add(group);
    });

    // Gallery seating
    [-4.2, 4.2].forEach((bx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.9), seatMat);
      bench.position.set(bx, 0.25, 3.2);
      interior.add(bench);
    });

    campus.add(interior);
  }

  _buildAchievementsAwardCentre() {
    const site = ACHIEVEMENTS_SITE;
    const awardCentre = new THREE.Group();
    awardCentre.name = 'AchievementsAwardCentre';
    awardCentre.position.set(site.x, site.y, site.z);

    const stoneTex = createStonePavingTexture({
      baseHex: '#d7cdbd',
      groutHex: '#81786b',
      accentHex: '#eee6d9',
      repeatX: 8,
      repeatY: 8,
    });
    const glassTex = createCurtainWallTexture({
      glassTop: '#f7d88e',
      glassBottom: '#785c3c',
      spandrelHex: '#342b21',
      mullionHex: '#f0d7a2',
      warmGlowHex: '#fff1b8',
      repeatX: 3,
      repeatY: 4,
    });
    this.textures.push(stoneTex, glassTex);

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.7, metalness: 0.03 });
    const cutStoneMat = new THREE.MeshStandardMaterial({ color: '#d6c6ab', roughness: 0.57 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: '#9b7442', roughness: 0.3, metalness: 0.72 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      map: glassTex,
      roughness: 0.16,
      metalness: 0.28,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const goldLightMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 0.55,
      roughness: 0.32,
    });

    const forecourt = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 34), stoneMat);
    forecourt.position.y = 0.2;
    const museumPlinth = new THREE.Mesh(new THREE.BoxGeometry(28, 0.6, 22), cutStoneMat);
    museumPlinth.position.set(0, 0.7, -1.5);

    const singleFloorGlassMat = new THREE.MeshPhysicalMaterial({
      map: glassTex,
      roughness: 0.14,
      metalness: 0.22,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const exhibitionHall = new THREE.Mesh(new THREE.BoxGeometry(24, 6.4, 18), singleFloorGlassMat);
    exhibitionHall.position.set(0, 4.2, -1.5);

    const exhibitionMullions = [];
    for (let x = -10.5; x <= 10.5; x += 3.5) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.4, 0.22), bronzeMat);
      mullion.position.set(x, 4.2, 7.52);
      exhibitionMullions.push(mullion);
    }

    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(27, 0.55, 20.5), bronzeMat);
    roofSlab.position.set(0, 7.65, -1.5);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.12, 19.0), goldLightMat);
    roofTrim.position.set(0, 7.35, -1.5);

    const stairTreads = [0, 1, 2].map((step) => {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 1.1), cutStoneMat);
      tread.position.set(0, 0.45 + step * 0.18, 9.4 + step * 1.0);
      return tread;
    });
    const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(12, 0.38, 3.4), bronzeMat);
    entranceCanopy.position.set(0, 5.2, 8.8);
    const entranceLight = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.1, 2.4), goldLightMat);
    entranceLight.position.set(0, 4.98, 8.8);

    awardCentre.add(
      forecourt,
      museumPlinth,
      exhibitionHall,
      ...exhibitionMullions,
      roofSlab,
      roofTrim,
      ...stairTreads,
      entranceCanopy,
      entranceLight
    );
    // Exterior museum entrance bollards
    [-5.2, 5.2].forEach((bx) => {
      [9.5, 11.8].forEach((bz) => {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.0, 10), bronzeMat);
        bollard.position.set(bx, 0.9, bz);
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10),
          new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 0.9 })
        );
        cap.position.set(bx, 1.42, bz);
        awardCentre.add(bollard, cap);
      });
    });

    this._addDestinationSign(awardCentre, {
      title: 'Achievements',
      subtitle: 'Milestones & Exhibition Museum',
      accentHex: '#fbbf24',
      width: 10.2,
      position: [0, 0, 14.6],
      stoneMat: cutStoneMat,
      metalMat: bronzeMat,
    });
    this._tagDestinationLandmark(awardCentre, 'achievements');
    try {
      this._buildAchievementsInterior(awardCentre);
    } catch (err) {
      console.error('[LandmarksAndArchitecture] AchievementsInterior failed:', err);
    }
    this.group.add(awardCentre);
  }

  _buildAchievementsInterior(awardCentre) {
    const interior = new THREE.Group();
    interior.name = 'AchievementsMuseumInterior';
    interior.position.set(0, 1.05, -1.0);

    const floorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.24, metalness: 0.2 });
    const bronze = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.28, metalness: 0.82 });
    const seatMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#fef3c7',
      roughness: 0.08,
      metalness: 0.15,
      transmission: 0.45,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
    });

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.1, 48), floorMat);
    floor.receiveShadow = true;
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.45, 48),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.75 })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.06;
    interior.add(floor, floorRing);

    const warmLight = new THREE.PointLight('#fef3c7', 2.8, 28, 1.4);
    warmLight.position.set(0, 6.8, 0);
    const accentLight = new THREE.PointLight('#fbbf24', 1.8, 22, 1.5);
    accentLight.position.set(0, 3.8, -3);
    interior.add(warmLight, accentLight);

    // Central Museum Display Pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 0.95, 24), bronze);
    ped.position.y = 0.48;
    const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), glassMat);
    caseGlass.position.y = 1.65;
    interior.add(ped, caseGlass);

    // 5 Large Framed Gallery-Wall Exhibition Displays in a Circular/Radial Arrangement
    const displays = [
      {
        id: 'certificates-gallery',
        title: 'A. CERTIFICATE GALLERY',
        subtitle: 'NPTEL (Python, Incubation, Design Thinking) · Infosys · Udemy',
        accent: '#10b981',
        angle: -Math.PI * 0.68,
      },
      {
        id: 'hackathons-timeline',
        title: 'B. HACKATHONS & COMPETITIONS',
        subtitle: 'SIH Internal Winner (SECE) · Top 50 & Top 100',
        accent: '#a855f7',
        angle: -Math.PI * 0.34,
      },
      {
        id: 'awards-recognition',
        title: 'C. AWARDS & RECOGNITION',
        subtitle: 'GenAI COE Top 15/300+ · MSME Grant · Patent Filed',
        accent: '#fbbf24',
        angle: 0,
      },
      {
        id: 'academic-milestone',
        title: 'D. ACADEMIC MILESTONES',
        subtitle: '9.2 CGPA · 2nd Rank (Sem 1 & 2) · 315+ LeetCode · 1200+ SkillRack',
        accent: '#38bdf8',
        angle: Math.PI * 0.34,
      },
      {
        id: 'project-milestones',
        title: 'E. ACHIEVEMENT TIMELINE',
        subtitle: '2026: Learning Style ML · GridGuardian · Poultry Refine · MastiQ',
        accent: '#ec4899',
        angle: Math.PI * 0.68,
      },
    ];

    displays.forEach((d) => {
      const radius = 6.2;
      const dx = Math.sin(d.angle) * radius;
      const dz = -Math.cos(d.angle) * radius;
      const group = new THREE.Group();
      group.position.set(dx, 2.55, dz);
      group.lookAt(0, 2.55, 0);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.55, 0.16), glassMat);
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 640;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0b1324';
      ctx.fillRect(0, 0, 1024, 640);
      ctx.strokeStyle = d.accent;
      ctx.lineWidth = 12;
      ctx.strokeRect(16, 16, 992, 608);
      ctx.fillStyle = d.accent;
      ctx.font = 'bold 46px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.title, 512, 165);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 32px system-ui, sans-serif';
      const subWords = d.subtitle.split(' ');
      let subLine = '';
      let subY = 285;
      subWords.forEach((w) => {
        const test = subLine ? `${subLine} ${w}` : w;
        if (ctx.measureText(test).width > 880 && subLine) {
          ctx.fillText(subLine, 512, subY);
          subLine = w;
          subY += 44;
        } else {
          subLine = test;
        }
      });
      if (subLine) ctx.fillText(subLine, 512, subY);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '28px system-ui, sans-serif';
      ctx.fillText('Click to inspect full details', 512, 495);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      this.textures.push(tex);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(3.65, 2.2),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: d.accent,
          emissiveMap: tex,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        })
      );
      screen.position.z = 0.09;

      group.add(frame, screen);
      group.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.achievementsDisplayId = d.id;
        obj.userData.interactiveId = `achievements-${d.id}`;
        this.clickableMeshes.push(obj);
      });
      interior.add(group);
    });

    // Museum benches
    [-4.0, 4.0].forEach((bx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.9), seatMat);
      bench.position.set(bx, 0.25, 3.2);
      interior.add(bench);
    });

    awardCentre.add(interior);
  }

  _buildContactConnectionHarbour() {
    const site = CONTACT_SITE;
    const connectionHarbour = new THREE.Group();
    connectionHarbour.name = 'ContactConnectionHarbour';
    connectionHarbour.position.set(site.x, site.y, site.z);

    const deckTex = createStonePavingTexture({
      baseHex: '#c8c3b9',
      groutHex: '#777d7d',
      accentHex: '#e2ddd3',
      repeatX: 8,
      repeatY: 5,
    });
    const glassTex = createCurtainWallTexture({
      glassTop: '#9ad9ef',
      glassBottom: '#164e63',
      spandrelHex: '#132c3b',
      mullionHex: '#d3f0f3',
      repeatX: 4,
      repeatY: 3,
    });
    this.textures.push(deckTex, glassTex);

    const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.7, metalness: 0.04 });
    const limestoneMat = new THREE.MeshStandardMaterial({ color: '#e5e0d6', roughness: 0.54 });
    const teakMat = new THREE.MeshStandardMaterial({ color: '#98704d', roughness: 0.7 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#243b4a', roughness: 0.32, metalness: 0.7 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      map: glassTex,
      roughness: 0.12,
      metalness: 0.28,
      clearcoat: 0.95,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(30, 0.5, 22), deckMat);
    foundation.position.y = 0.25;
    const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.35, 13), limestoneMat);
    innerFloor.position.set(0, 0.68, -1);
    const curvedAtrium = new THREE.Mesh(
      new THREE.CylinderGeometry(10.5, 11, 7.8, 40, 1, true, Math.PI * 0.12, Math.PI * 0.76),
      glassMat
    );
    curvedAtrium.scale.z = 0.72;
    curvedAtrium.position.set(0, 4.72, -1);
    const curvedRibs = [];
    const ribStart = Math.PI * 0.12;
    const ribArc = Math.PI * 0.76;
    for (let i = 0; i <= 8; i += 1) {
      const angle = ribStart + (ribArc * i) / 8;
      const radius = 10.72;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 7.5, 8), steelMat);
      rib.position.set(Math.cos(angle) * radius, 4.72, -1 + Math.sin(angle) * radius * 0.72);
      curvedRibs.push(rib);
    }
    const curvedRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11, 0.55, 40, 1, false, Math.PI * 0.12, Math.PI * 0.76),
      steelMat
    );
    curvedRoof.scale.z = 0.72;
    curvedRoof.position.set(0, 8.88, -1);
    const roofRim = new THREE.Mesh(
      new THREE.TorusGeometry(10.8, 0.18, 8, 40, Math.PI * 0.76),
      beaconMat
    );
    roofRim.rotation.x = Math.PI / 2;
    roofRim.scale.z = 0.72;
    roofRim.position.set(0, 8.65, -1);

    const terraceDecks = [-1, 1].map((side) => {
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.32, 10), teakMat);
      terrace.position.set(side * 13.1, 1.1, -1.2);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 8.8), steelMat);
      rail.position.set(side * 15.3, 1.78, -1.2);
      const glassRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.82, 7.8),
        new THREE.MeshPhysicalMaterial({
          color: '#b9e8f3',
          roughness: 0.12,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
        })
      );
      glassRail.position.set(side * 15.12, 1.8, -1.2);
      return [terrace, rail, glassRail];
    });
    const shadeCanopy = new THREE.Mesh(new THREE.BoxGeometry(17, 0.5, 3.6), steelMat);
    shadeCanopy.position.set(0, 6.4, 7.5);
    const canopySlats = [];
    for (let x = -7.2; x <= 7.2; x += 2.4) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 3.2), teakMat);
      slat.position.set(x, 6.76, 7.5);
      canopySlats.push(slat);
    }
    const canopySupports = [-7.8, 7.8].map((x) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.8, 8), steelMat);
      post.position.set(x, 3.5, 8.2);
      return post;
    });
    const entranceLight = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.1, 0.18), beaconMat);
    entranceLight.position.set(0, 5.72, 9.18);

    const mooringRings = [-11.2, 11.2].map((x) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.9, 0.12, 8, 24),
        new THREE.MeshStandardMaterial({ color: '#b9854f', roughness: 0.34, metalness: 0.72 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.56, 6.0);
      return ring;
    });
    const entranceSteps = [0, 1, 2].map((step) => {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(8, 0.18, 0.9), limestoneMat);
      tread.position.set(0, 0.61 + step * 0.16, 8.8 + step * 0.9);
      return tread;
    });

    connectionHarbour.add(
      foundation,
      innerFloor,
      curvedAtrium,
      ...curvedRibs,
      curvedRoof,
      roofRim,
      ...terraceDecks.flat(),
      shadeCanopy,
      ...canopySlats,
      ...canopySupports,
      entranceLight,
      ...mooringRings,
      ...entranceSteps
    );
    // Exterior entrance bollards
    [-4.6, 4.6].forEach((bx) => {
      [9.4, 11.4].forEach((bz) => {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.0, 10), steelMat);
        bollard.position.set(bx, 0.9, bz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10), beaconMat);
        cap.position.set(bx, 1.42, bz);
        connectionHarbour.add(bollard, cap);
      });
    });

    this._addDestinationSign(connectionHarbour, {
      title: 'Contact',
      subtitle: "Let's Connect · Professional Hub",
      accentHex: '#7dd3fc',
      width: 8.2,
      position: [0, 0, 9.45],
      stoneMat: limestoneMat,
      metalMat: steelMat,
    });
    this._tagDestinationLandmark(connectionHarbour, 'contact');
    this._buildContactInterior(connectionHarbour);
    this.group.add(connectionHarbour);
  }

  _buildContactInterior(connectionHarbour) {
    const interior = new THREE.Group();
    interior.name = 'ContactConnectHubInterior';
    interior.position.set(0, 0.88, -1.0);

    const floorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.25, metalness: 0.18 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#7c4d2b', roughness: 0.55 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.78 });
    const fabricMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.08,
      metalness: 0.15,
      transmission: 0.45,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
    });

    const lobbyFloor = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.08, 11.8), floorMat);
    lobbyFloor.receiveShadow = true;
    interior.add(lobbyFloor);

    const warmLight = new THREE.PointLight('#fef3c7', 2.4, 24, 1.4);
    warmLight.position.set(0, 6.2, 0);
    const accentLight = new THREE.PointLight('#38bdf8', 1.8, 22, 1.5);
    accentLight.position.set(0, 3.8, -3.5);
    interior.add(warmLight, accentLight);

    // Reception Desk
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 1.1), woodMat);
    desk.position.set(0, 0.52, 2.2);
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.08, 1.25), metalMat);
    deskTop.position.set(0, 1.08, 2.2);
    interior.add(desk, deskTop);

    // Central Contact Wall Backdrop
    const wall = new THREE.Mesh(new THREE.BoxGeometry(14.5, 4.6, 0.35), metalMat);
    wall.position.set(0, 2.35, -4.8);
    interior.add(wall);

    // 4 Framed Interactive Contact Displays
    const items = [
      { id: 'github', title: 'GITHUB', value: 'github.com/Gowshalyap-hub', accent: '#38bdf8', x: -4.8 },
      { id: 'email', title: 'EMAIL', value: 'gowshalyaperumalsamy@gmail.com', accent: '#f59e0b', x: -1.6 },
      { id: 'linkedin', title: 'LINKEDIN', value: 'in/gowshalya-p-ml-engineer', accent: '#a855f7', x: 1.6 },
      { id: 'resume', title: 'RESUME / CV', value: 'DOWNLOAD RESUME', accent: '#10b981', x: 4.8 },
    ];

    items.forEach((item) => {
      const frameGroup = new THREE.Group();
      frameGroup.position.set(item.x, 2.45, -4.52);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.15, 0.12), glassMat);
      const c = document.createElement('canvas');
      c.width = 440;
      c.height = 320;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 440, 320);
      ctx.strokeStyle = item.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 420, 300);
      ctx.fillStyle = item.accent;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.title, 220, 95);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(item.value, 220, 170);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Click to open', 220, 255);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.textures.push(tex);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.45, 1.8),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: item.accent,
          emissiveMap: tex,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        })
      );
      screen.position.z = 0.08;

      frameGroup.add(frame, screen);
      frameGroup.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.contactDisplayId = item.id;
        obj.userData.interactiveId = `contact-${item.id}`;
        this.clickableMeshes.push(obj);
      });
      interior.add(frameGroup);
    });

    // Visitor Lounge Seating
    [-5.5, 5.5].forEach((lx) => {
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 1.15), fabricMat);
      sofa.position.set(lx, 0.28, 0.2);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.38, 0.8), woodMat);
      table.position.set(lx, 0.22, -1.2);
      interior.add(sofa, table);
    });

    connectionHarbour.add(interior);
  }

  /**
   * MONUMENTAL ABOUT ME CULTURAL COMPLEX (130m x 92m, 42m tall)
   * Features a sweeping curved roof canopy, 42m crystalline glass atrium,
   * grand ceremonial staircase with turquoise water cascades, and limestone forecourt.
   */
  _buildMajorAboutMeLandmark(lib) {
    const lm = new THREE.Group();
    lm.position.set(LANDMARK_SITE.x, LANDMARK_SITE.y, LANDMARK_SITE.z);
    lm.userData.landmarkId = 'origin';

    const plazaTex = createStonePavingTexture({
      baseHex: '#ede8de',
      groutHex: '#a89f91',
      accentHex: '#f6f2ea',
      repeatX: 12,
      repeatY: 9,
    });
    this.textures.push(plazaTex);

    const limestoneMat = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.48, metalness: 0.05 });
    const travertineMat = new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.45, metalness: 0.06 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.28, metalness: 0.72 });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#8c5a32', roughness: 0.62 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.25, metalness: 0.85 });

    const atriumFacadeTex = createCurtainWallTexture({
      glassTop: '#569cd6',
      glassBottom: '#1c3d5e',
      spandrelHex: '#1e293b',
      mullionHex: '#e2e8f0',
      repeatX: 4,
      repeatY: 3,
    });
    this.textures.push(atriumFacadeTex);

    const glassMat = new THREE.MeshPhysicalMaterial({
      map: atriumFacadeTex,
      roughness: 0.1,
      metalness: 0.4,
      clearcoat: 0.9,
      envMapIntensity: 1.35,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#0ea5e9',
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });

    // 1. Grand Travertine & Granite Forecourt Plaza (130m x 92m)
    const lowerPlaza = new THREE.Mesh(new THREE.BoxGeometry(130, 1.5, 92), limestoneMat);
    lowerPlaza.position.y = 0.75;
    lowerPlaza.receiveShadow = true;
    const upperTerrace = new THREE.Mesh(new THREE.BoxGeometry(104, 1.8, 56), travertineMat);
    upperTerrace.position.set(0, 2.0, -8);
    upperTerrace.receiveShadow = true;
    lm.add(lowerPlaza, upperTerrace);

    // Grand Ceremonial Staircase + Flanking Stepped Water Cascades
    for (let s = 0; s < 5; s += 1) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(28, 0.36, 2.2), travertineMat);
      step.position.set(0, 1.55 + s * 0.34, 24.5 - s * 1.4);
      step.receiveShadow = true;
      lm.add(step);
    }
    [-25, 25].forEach((px) => {
      const pool = new THREE.Mesh(new THREE.BoxGeometry(19, 0.32, 16), waterMat);
      pool.position.set(px, 1.62, 27);
      const coping = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.42, 17.6), travertineMat);
      coping.position.set(px, 1.48, 27);
      lm.add(coping, pool);
    });

    // 2. Sculptural Sweeping Curved Canopy Roof & Perimeter Colonnade
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.25 });
    const canopyTop = new THREE.Mesh(new THREE.CylinderGeometry(50, 52, 1.6, 48), canopyMat);
    canopyTop.scale.set(1.0, 1.0, 0.56);
    canopyTop.position.set(0, 23.2, -6);
    canopyTop.castShadow = true;
    canopyTop.receiveShadow = true;

    const canopyTimber = new THREE.Mesh(new THREE.CylinderGeometry(48.5, 49.5, 0.65, 48), timberMat);
    canopyTimber.scale.set(1.0, 1.0, 0.54);
    canopyTimber.position.set(0, 22.1, -6);
    lm.add(canopyTop, canopyTimber);

    // Slim perimeter structural steel columns supporting the sweeping canopy
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const cx = Math.cos(angle) * 44;
      const cz = Math.sin(angle) * 24 - 6;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 20.5, 12), steelMat);
      col.position.set(cx, 12.2, cz);
      col.castShadow = true;
      lm.add(col);
    }

    // Twin Gallery Wings beneath the Canopy
    [-26, 26].forEach((wx) => {
      const wing = new THREE.Group();
      wing.position.set(wx, 2.9, -6);
      const base = new THREE.Mesh(new THREE.BoxGeometry(24, 9.0, 32), glassMat);
      base.position.y = 4.5;
      base.castShadow = true;
      const midSlab = new THREE.Mesh(new THREE.BoxGeometry(26, 1.0, 34), travertineMat);
      midSlab.position.y = 9.5;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(22, 8.5, 30), glassMat);
      upper.position.y = 14.2;
      upper.castShadow = true;
      wing.add(base, midSlab, upper);
      lm.add(wing);
    });

    // 3. Central 42m Soaring Crystalline Atrium Spire
    const atrium = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 36, 24), glassMat);
    atrium.scale.set(1.15, 1.0, 0.95);
    atrium.position.set(0, 20.5, -6);
    atrium.castShadow = true;

    const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 16.5, 1.4, 24), travertineMat);
    crownRing.scale.set(1.15, 1.0, 0.95);
    crownRing.position.set(0, 38.8, -6);
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(16.8, 16.8, 0.55, 24), goldMat);
    goldBand.scale.set(1.15, 1.0, 0.95);
    goldBand.position.set(0, 39.8, -6);
    const roofFin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.5, 22), steelMat);
    roofFin.position.set(0, 41.2, -6);
    lm.add(atrium, crownRing, goldBand, roofFin);

    // 4. Prominent Monument Sign ("ABOUT ME · MY ORIGIN")
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 768;
    signCanvas.height = 240;
    const ctx = signCanvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 768, 240);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 744, 216);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MY ORIGIN · ISLAND LANDMARK', 384, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 68px system-ui, sans-serif';
    ctx.fillText('ABOUT ME', 384, 162);

    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(signTex);

    const signGroup = new THREE.Group();
    signGroup.position.set(0, 0.6, 48.5);
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 1.1), travertineMat);
    sBase.position.y = 1.1;
    const sFrame = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.6, 0.65), steelMat);
    sFrame.position.y = 3.6;
    const sFace = new THREE.Mesh(
      new THREE.PlaneGeometry(11.4, 3.1),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.32 })
    );
    sFace.position.set(0, 3.6, 0.35);
    signGroup.add(sBase, sFrame, sFace);
    lm.add(signGroup);

    // Highlight Ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(64, 66.8, 64),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.6;
    lm.add(ring);
    this.pavilionRing = ring;

    // Landscaped Plaza Palms, Benches, Lamps & Flowers
    for (let x = -52; x <= 52; x += 26) {
      if (Math.abs(x) > 12) {
        lm.add(
          normalizeAndPlaceGLB(lib.palm, { targetHeight: 14.5, position: [x, 1.5, 40] }),
          normalizeAndPlaceGLB(lib.light2, { targetHeight: 7.0, position: [x - 5, 1.5, 41] }),
          normalizeAndPlaceGLB(lib.bench, { targetHeight: 1.35, position: [x + 4, 2.9, 14] })
        );
      }
      lm.add(normalizeAndPlaceGLB(lib.flowers, { targetHeight: 1.35, position: [x, 2.9, 19] }));
    }

    if (this.engine.physics?.ready) {
      const { RAPIER, world } = this.engine.physics;
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(LANDMARK_SITE.x, LANDMARK_SITE.y + 10, LANDMARK_SITE.z - 6)
      );
      world.createCollider(RAPIER.ColliderDesc.cuboid(42, 12, 22), body);
      this.physicsBodies.push(body);
    }

    lm.traverse((obj) => {
      if (obj.isMesh && obj !== ring) {
        obj.userData.landmarkId = 'origin';
        obj.userData.interactiveId = 'about-me-pavilion';
        this.clickableMeshes.push(obj);
      }
    });

    this._buildAboutMeInterior(lm);
    this.group.add(lm);
  }

  _buildAboutMeInterior(lm) {
    const interior = new THREE.Group();
    interior.name = 'AboutMePavilionInterior';
    interior.position.set(0, 2.94, -6);

    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.22,
      metalness: 0.18,
    });
    const inlayMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.25,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#7c4d2b',
      roughness: 0.55,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.25,
      metalness: 0.85,
    });
    const glassPanelMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.08,
      metalness: 0.12,
      transmission: 0.45,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
    });
    const fabricMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.85,
      metalness: 0.04,
    });

    // Circular marble & wood floor
    const mainFloor = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 14.8, 0.08, 48), floorMat);
    mainFloor.receiveShadow = true;
    const centerInlay = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.1, 36), inlayMat);
    const brassRing = new THREE.Mesh(new THREE.RingGeometry(5.55, 5.78, 48), brassMat);
    brassRing.rotation.x = -Math.PI / 2;
    brassRing.position.y = 0.06;
    interior.add(mainFloor, centerInlay, brassRing);

    // Architectural ceiling halo & warm interior lighting
    const ceilingHalo = new THREE.Mesh(
      new THREE.TorusGeometry(9.5, 0.18, 12, 48),
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: 1.1,
        roughness: 0.2,
      })
    );
    ceilingHalo.rotation.x = Math.PI / 2;
    ceilingHalo.position.y = 11.2;
    interior.add(ceilingHalo);

    const interiorLight = new THREE.PointLight('#fef3c7', 3.2, 34, 1.4);
    interiorLight.position.set(0, 9.5, 0);
    const accentLight = new THREE.PointLight('#38bdf8', 2.0, 28, 1.5);
    accentLight.position.set(0, 4.5, 0);
    interior.add(interiorLight, accentLight);

    // Central Profile / Avatar Display Pedestal
    const pedestalGroup = new THREE.Group();
    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.85, 1.05, 32), inlayMat);
    pedBase.position.y = 0.52;
    const pedRim = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.56, 0.08, 32), brassMat);
    pedRim.position.y = 1.06;

    // Single Center Portrait on Premium Glass-and-Gold Showcase (cropped to remove black bars)
    const portraitCanvas = document.createElement('canvas');
    portraitCanvas.width = 720;
    portraitCanvas.height = 900;
    const pCtx2 = portraitCanvas.getContext('2d');
    pCtx2.fillStyle = '#0f172a';
    pCtx2.fillRect(0, 0, 720, 900);
    const portraitTex = new THREE.CanvasTexture(portraitCanvas);
    portraitTex.colorSpace = THREE.SRGBColorSpace;
    portraitTex.anisotropy = 4;
    this.textures.push(portraitTex);

    const portraitImg = new Image();
    portraitImg.src = '/assets/gowshalya-portrait.jpg';
    portraitImg.onload = () => {
      const cropY = portraitImg.height * 0.19;
      const cropH = portraitImg.height * 0.62;
      pCtx2.drawImage(portraitImg, 0, cropY, portraitImg.width, cropH, 0, 0, 720, 900);
      portraitTex.needsUpdate = true;
    };

    const glassBoard = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.65, 0.1), glassPanelMat);
    glassBoard.position.y = 2.45;
    const goldHalo = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.035, 12, 48), brassMat);
    goldHalo.position.set(0, 2.45, -0.04);
    const portraitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 2.3),
      new THREE.MeshBasicMaterial({ map: portraitTex })
    );
    portraitPlane.position.set(0, 2.45, 0.07);
    portraitPlane.userData.interiorDisplayId = 'portrait';
    glassBoard.userData.interiorDisplayId = 'portrait';
    this.clickableMeshes.push(portraitPlane, glassBoard);
    pedestalGroup.add(pedBase, pedRim, glassBoard, goldHalo, portraitPlane);

    // Nameplate on pedestal
    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 512;
    plateCanvas.height = 128;
    const pCtx = plateCanvas.getContext('2d');
    pCtx.fillStyle = '#0f172a';
    pCtx.fillRect(0, 0, 512, 128);
    pCtx.strokeStyle = '#f59e0b';
    pCtx.lineWidth = 6;
    pCtx.strokeRect(6, 6, 500, 116);
    pCtx.fillStyle = '#f8fafc';
    pCtx.font = 'bold 40px system-ui, sans-serif';
    pCtx.textAlign = 'center';
    pCtx.fillText('GOWSHALYA P.', 256, 62);
    pCtx.fillStyle = '#38bdf8';
    pCtx.font = '24px system-ui, sans-serif';
    pCtx.fillText('B.E. CSE (AIML) · 2ND YEAR', 256, 100);
    const plateTex = new THREE.CanvasTexture(plateCanvas);
    plateTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(plateTex);
    const plateMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.52),
      new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.3 })
    );
    plateMesh.position.set(0, 0.62, 1.72);
    pedestalGroup.add(plateMesh);
    interior.add(pedestalGroup);

    // 5 Interactive Display Stations arranged in a spacious arc
    const stations = [
      {
        id: 'intro',
        badge: '01 · PERSONAL INTRODUCTION',
        title: 'BEYOND THE CODE',
        accent: '#38bdf8',
        angle: -Math.PI * 0.72,
        lines: [
          "I'm Gowshalya P., an AI & ML learner who loves",
          'exploring how intelligent systems work.',
          "I'm curious about technology, enjoy learning by",
          'building, and believe every new concept is an',
          'opportunity to grow.',
        ],
        quote: '',
      },
      {
        id: 'education',
        badge: '02 · EDUCATION',
        title: 'MY LEARNING JOURNEY',
        accent: '#a855f7',
        angle: -Math.PI * 0.36,
        lines: [
          'Sri Eshwar College of Engineering',
          'B.E. Computer Science and Engineering (AI & ML)',
          '2nd Year | 4th Semester  ·  CGPA: 9.1',
        ],
        quote: '"Building my foundation in computing while exploring Artificial Intelligence and Machine Learning."',
      },
      {
        id: 'interests',
        badge: '03 · TECHNICAL INTERESTS',
        title: 'WHAT EXCITES ME',
        accent: '#10b981',
        angle: 0,
        lines: [
          '• Machine Learning',
          '• Deep Learning',
          '• Computer Vision',
          '• Natural Language Processing',
          '• Generative AI',
        ],
        quote: '"I\'m fascinated by how machines learn, understand information and create intelligent solutions."',
      },
      {
        id: 'goals',
        badge: '04 · CAREER GOALS',
        title: "WHERE I'M HEADING",
        accent: '#f59e0b',
        angle: Math.PI * 0.36,
        lines: [
          'Aspiring Machine Learning & Deep Learning Engineer.',
          '• Strengthen ML and DL fundamentals.',
          '• Understand the logic behind algorithms.',
          '• Build meaningful AI projects.',
          '• Improve problem-solving and technical skills.',
        ],
        quote: '"Learn deeply. Build thoughtfully. Improve consistently."',
      },
      {
        id: 'hobbies',
        badge: '05 · BEYOND TECHNOLOGY',
        title: 'MY CREATIVE SIDE',
        accent: '#ec4899',
        angle: Math.PI * 0.72,
        lines: [
          'Drawing — expressing creativity through art.',
          'Crafting — turning ideas into creations.',
          'Cooking — experimenting with creativity.',
          'Driving — enjoying the journey.',
        ],
        quote: '"Technology builds my thinking; creativity brings my personality to life."',
      },
    ];

    stations.forEach((st) => {
      const radius = 9.2;
      const sx = Math.sin(st.angle) * radius;
      const sz = -Math.cos(st.angle) * radius;
      const stationGroup = new THREE.Group();
      stationGroup.position.set(sx, 0, sz);
      stationGroup.lookAt(0, 0, 0);

      const kioskBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 1.1), woodMat);
      kioskBase.position.y = 0.52;
      const kioskTrim = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 1.2), brassMat);
      kioskTrim.position.y = 1.06;
      const glassFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 0.12), glassPanelMat);
      glassFrame.position.set(0, 2.35, 0);

      // High-res rich exhibition board texture
      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 900;
      scrCanvas.height = 560;
      const sCtx = scrCanvas.getContext('2d');
      sCtx.fillStyle = '#0b1324';
      sCtx.fillRect(0, 0, 900, 560);
      sCtx.strokeStyle = st.accent;
      sCtx.lineWidth = 10;
      sCtx.strokeRect(14, 14, 872, 532);

      sCtx.fillStyle = st.accent;
      sCtx.font = 'bold 24px system-ui, sans-serif';
      sCtx.textAlign = 'left';
      sCtx.fillText(st.badge, 48, 66);

      sCtx.fillStyle = '#ffffff';
      sCtx.font = 'bold 44px system-ui, sans-serif';
      sCtx.fillText(st.title, 48, 122);

      sCtx.fillStyle = st.accent;
      sCtx.fillRect(48, 142, 180, 4);

      sCtx.fillStyle = '#e2e8f0';
      sCtx.font = '26px system-ui, sans-serif';
      st.lines.forEach((line, idx) => {
        sCtx.fillText(line, 48, 198 + idx * 44);
      });

      if (st.quote) {
        sCtx.fillStyle = '#94a3b8';
        sCtx.font = 'italic 21px system-ui, sans-serif';
        sCtx.fillText(st.quote.slice(0, 72), 48, 468);
        if (st.quote.length > 72) {
          sCtx.fillText(st.quote.slice(72), 48, 500);
        }
      }

      const scrTex = new THREE.CanvasTexture(scrCanvas);
      scrTex.colorSpace = THREE.SRGBColorSpace;
      scrTex.anisotropy = 4;
      scrTex.minFilter = THREE.LinearMipmapLinearFilter;
      scrTex.magFilter = THREE.LinearFilter;
      this.textures.push(scrTex);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.85, 1.85),
        new THREE.MeshStandardMaterial({
          map: scrTex,
          emissive: st.accent,
          emissiveMap: scrTex,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        })
      );
      screen.position.set(0, 2.35, 0.08);

      stationGroup.add(kioskBase, kioskTrim, glassFrame, screen);
      stationGroup.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.interiorDisplayId = st.id;
        obj.userData.interactiveId = `interior-${st.id}`;
        obj.castShadow = true;
        obj.receiveShadow = true;
        this.clickableMeshes.push(obj);
      });

      interior.add(stationGroup);
    });

    // Lounge seating & indoor planters
    [-4.8, 4.8].forEach((lx) => {
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 1.25), fabricMat);
      sofa.position.set(lx, 0.32, 6.2);
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 0.25), fabricMat);
      back.position.set(lx, 0.72, 6.72);
      interior.add(sofa, back);
    });

    lm.add(interior);
  }

  /**
   * DISTRICT B: MODERN HONG KONG-INSPIRED CITY CENTRE SKYLINE
   * 4 distinct architectural skyscraper archetypes + dense GLB mid-rises on paved city blocks.
   */
  _buildCityCentreSkyline(lib) {
    const city = new THREE.Group();

    const sapphireTex = createCurtainWallTexture({
      glassTop: '#4c88c4',
      glassBottom: '#16314f',
      spandrelHex: '#0f172a',
      mullionHex: '#cbd5e1',
      repeatX: 2,
      repeatY: 5,
    });
    const emeraldTex = createCurtainWallTexture({
      glassTop: '#2f8f88',
      glassBottom: '#113c39',
      spandrelHex: '#1c1917',
      mullionHex: '#c7ae88',
      repeatX: 2,
      repeatY: 4,
    });
    const pearlTex = createCurtainWallTexture({
      glassTop: '#7894b2',
      glassBottom: '#334155',
      spandrelHex: '#1e293b',
      mullionHex: '#e2e8f0',
      repeatX: 3,
      repeatY: 4,
    });
    const champagneTex = createCurtainWallTexture({
      glassTop: '#8f7553',
      glassBottom: '#382c1d',
      spandrelHex: '#292524',
      mullionHex: '#e7d5b8',
      repeatX: 2,
      repeatY: 4,
    });
    this.textures.push(sapphireTex, emeraldTex, pearlTex, champagneTex);

    const makeGlassMat = (tex) =>
      new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.12,
        metalness: 0.45,
        clearcoat: 0.85,
        envMapIntensity: 1.35,
      });

    const silverTrim = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3, metalness: 0.55 });
    const bronzeTrim = new THREE.MeshStandardMaterial({ color: '#b49a78', roughness: 0.32, metalness: 0.55 });
    const darkTrim = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.6 });
    const podiumLight = new THREE.MeshStandardMaterial({ color: '#d6d3cd', roughness: 0.55, metalness: 0.1 });

    // 6 Varied Architectural Skyscrapers (4 distinct silhouettes, validated inside CBD blocks)
    const skyConfigs = [
      {
        x: -24,
        z: 62,
        hw: 15,
        hd: 12,
        rot: 0.15,
        build: () =>
          createCurvedGlassTower({
            radiusX: 13.5,
            radiusZ: 10.0,
            height: 92,
            glassMat: makeGlassMat(sapphireTex),
            trimMat: silverTrim,
            podiumMat: podiumLight,
          }),
      },
      {
        x: 42,
        z: 62,
        hw: 13,
        hd: 13,
        rot: -0.2,
        build: () =>
          createCrystallineSpireTower({
            width: 23,
            height: 98,
            glassMat: makeGlassMat(pearlTex),
            trimMat: darkTrim,
            podiumMat: podiumLight,
          }),
      },
      {
        x: 78,
        z: 66,
        hw: 15,
        hd: 12,
        rot: 0.08,
        build: () =>
          createTwinSkybridgeTower({
            span: 22,
            height: 76,
            glassMat: makeGlassMat(emeraldTex),
            trimMat: bronzeTrim,
            podiumMat: podiumLight,
          }),
      },
      {
        x: 78,
        z: 168,
        hw: 13,
        hd: 12,
        rot: -0.1,
        build: () =>
          createTerracedGardenTower({
            width: 22,
            depth: 20,
            height: 68,
            glassMat: makeGlassMat(champagneTex),
            trimMat: bronzeTrim,
            podiumMat: podiumLight,
          }),
      },
      {
        x: -34,
        z: 162,
        hw: 13,
        hd: 12,
        rot: 0.25,
        build: () =>
          createTerracedGardenTower({
            width: 22,
            depth: 20,
            height: 62,
            glassMat: makeGlassMat(pearlTex),
            trimMat: silverTrim,
            podiumMat: podiumLight,
          }),
      },
      {
        x: 38,
        z: 166,
        hw: 13,
        hd: 10,
        rot: -0.15,
        build: () =>
          createCurvedGlassTower({
            radiusX: 11.5,
            radiusZ: 8.8,
            height: 70,
            glassMat: makeGlassMat(emeraldTex),
            trimMat: bronzeTrim,
            podiumMat: podiumLight,
          }),
      },
    ];

    skyConfigs.forEach((cfg, idx) => {
      if (this.planner && !this.planner.placeValidated(cfg.x, cfg.z, cfg.hw, cfg.hd, `sky-${idx}`)) return;
      const y = sampleWorldHeight(cfg.x, cfg.z);
      const tower = cfg.build();
      tower.position.set(cfg.x, y, cfg.z);
      tower.rotation.y = cfg.rot;
      city.add(tower);
      this.buildingObstacles.push({ x: cfg.x, z: cfg.z, radius: Math.max(cfg.hw, cfg.hd) + 2, maxY: y + 95 });

      if (this.engine.physics?.ready) {
        const { RAPIER, world } = this.engine.physics;
        const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(cfg.x, y + 20, cfg.z));
        world.createCollider(RAPIER.ColliderDesc.cuboid(12, 20, 12), body);
        this.physicsBodies.push(body);
      }
    });

    // Dense GLB Mid-Rises & Mixed-Use Commercial Blocks (validated against road & rail corridors)
    const cityBuildings = [
      // Block 1 (North-West CBD: x -60..-8, z 45..118)
      { model: lib.story6, h: 32, x: -50, z: 58, ry: 0, hw: 10, hd: 10 },
      { model: lib.bldg1, h: 25, x: -46, z: 96, ry: Math.PI, hw: 11, hd: 11 },
      { model: lib.story4, h: 22, x: -20, z: 104, ry: Math.PI * 0.5, hw: 10, hd: 10 },
      // Block 2 (North-Center CBD: x 32..88, z 45..118)
      { model: lib.bldg2, h: 26, x: 46, z: 104, ry: 0, hw: 11, hd: 11 },
      { model: lib.bldg3, h: 24, x: 76, z: 106, ry: -Math.PI * 0.5, hw: 11, hd: 11 },
      { model: lib.story4, h: 20, x: 64, z: 62, ry: Math.PI, hw: 10, hd: 10 },
      // Block 3 (South-West CBD: x -60..-8, z 152..228)
      { model: lib.story6, h: 28, x: -52, z: 168, ry: 0, hw: 10, hd: 10 },
      { model: lib.story2Bal, h: 14, x: -50, z: 206, ry: Math.PI, hw: 9, hd: 9 },
      { model: lib.bldg3, h: 23, x: -20, z: 204, ry: 0, hw: 11, hd: 11 },
      // Block 4 (South-Center CBD: x 32..88, z 152..228)
      { model: lib.story2Col, h: 13.5, x: 36, z: 206, ry: 0, hw: 9, hd: 9 },
      { model: lib.story1Sign, h: 9.5, x: 58, z: 212, ry: 0, hw: 9, hd: 9 },
      { model: lib.story2Sign, h: 13, x: 80, z: 206, ry: Math.PI, hw: 9, hd: 9 },
    ];

    cityBuildings.forEach((b, idx) => {
      if (this.planner && !this.planner.placeValidated(b.x, b.z, b.hw, b.hd, `cbd-${idx}`)) return;
      const y = sampleWorldHeight(b.x, b.z);
      city.add(normalizeAndPlaceGLB(b.model, { targetHeight: b.h, position: [b.x, y, b.z], rotationY: b.ry }));
      this.buildingObstacles.push({ x: b.x, z: b.z, radius: Math.max(b.hw, b.hd), maxY: y + b.h });
    });

    // Urban Boulevard Trees, Streetlights & Benches strictly on block edges (never on asphalt)
    [-55, -25, 35, 78].forEach((x) => {
      [123, 148, 234].forEach((z) => {
        if (this.planner && !this.planner.canPlaceFootprint(x, z, 2.2, 2.2)) return;
        const y = sampleWorldHeight(x, z);
        city.add(
          normalizeAndPlaceGLB(lib.tree1, { targetHeight: 8.5, position: [x, y, z] }),
          normalizeAndPlaceGLB(lib.light2, { targetHeight: 6.5, position: [x + 5, y, z] })
        );
      });
    });

    this.group.add(city);
  }

  /**
   * DISTRICT C: EXPANDED RESIDENTIAL NEIGHBOURHOOD (Footprint-Validated)
   */
  _buildResidentialNeighbourhood(lib) {
    const res = new THREE.Group();

    const residences = [
      // North Residential Enclave (z 92..114)
      { model: lib.story4, h: 18.5, x: -172, z: 96, ry: 0.1, hw: 10, hd: 10 },
      { model: lib.story3, h: 14.5, x: -218, z: 96, ry: -0.1, hw: 9, hd: 9 },
      { model: lib.story4, h: 18.5, x: -242, z: 96, ry: 0.2, hw: 10, hd: 10 },
      { model: lib.story3, h: 14.5, x: -294, z: 96, ry: 0.2, hw: 9, hd: 9 },
      { model: lib.house1, h: 9.5, x: -350, z: 98, ry: 0.3, hw: 8, hd: 8 },
      // Mid Residential Villas & Apartments (z 158..212)
      { model: lib.story2Bal, h: 11.5, x: -172, z: 162, ry: Math.PI * 0.5, hw: 9, hd: 9 },
      { model: lib.house1, h: 9.2, x: -218, z: 160, ry: 0, hw: 8, hd: 8 },
      { model: lib.house2, h: 9.5, x: -244, z: 160, ry: 0.15, hw: 8, hd: 8 },
      { model: lib.house1, h: 9.0, x: -292, z: 162, ry: -0.2, hw: 8, hd: 8 },
      { model: lib.story2Col, h: 11.2, x: -350, z: 164, ry: 0.35, hw: 9, hd: 9 },
      { model: lib.house2, h: 9.5, x: -172, z: 204, ry: Math.PI, hw: 8, hd: 8 },
      { model: lib.story2Bal, h: 11.5, x: -218, z: 206, ry: Math.PI, hw: 9, hd: 9 },
      { model: lib.house1, h: 9.2, x: -244, z: 206, ry: -Math.PI * 0.9, hw: 8, hd: 8 },
      { model: lib.house2, h: 9.4, x: -294, z: 206, ry: 0.25, hw: 8, hd: 8 },
      { model: lib.story3, h: 14.0, x: -350, z: 204, ry: 0.15, hw: 9, hd: 9 },
    ];

    residences.forEach((r, idx) => {
      if (this.planner && !this.planner.placeValidated(r.x, r.z, r.hw, r.hd, `res-${idx}`)) return;
      const y = sampleWorldHeight(r.x, r.z);
      res.add(
        normalizeAndPlaceGLB(r.model, { targetHeight: r.h, position: [r.x, y, r.z], rotationY: r.ry }),
        normalizeAndPlaceGLB(lib.palm, { targetHeight: 11.0, position: [r.x + 7.5, y, r.z + 5] }),
        normalizeAndPlaceGLB(lib.bush, { targetHeight: 1.7, position: [r.x - 5.5, y, r.z + 6] }),
        normalizeAndPlaceGLB(lib.flowers, { targetHeight: 1.1, position: [r.x + 3.5, y, r.z - 5] })
      );
    });

    // Neighbourhood Courtyard Garden & Pool (validated at (-230, 182))
    if (!this.planner || this.planner.placeValidated(-230, 182, 12, 8, 'res-pool')) {
      const gardenY = sampleWorldHeight(-230, 182);
      const pool = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.3, 9),
        new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', roughness: 0.08, clearcoat: 1.0 })
      );
      pool.position.set(-230, gardenY + 0.16, 182);
      const poolDeck = new THREE.Mesh(
        new THREE.BoxGeometry(20, 0.2, 13),
        new THREE.MeshStandardMaterial({ color: '#e2ddd5', roughness: 0.72 })
      );
      poolDeck.position.set(-230, gardenY + 0.1, 182);
      res.add(poolDeck, pool);
    }

    this.group.add(res);
  }

  /**
   * DISTRICT D & E: TEXTURED GRANITE WATERFRONT PROMENADE, CAFES & 3-PIER YACHT MARINA
   */
  _buildWaterfrontAndMarina(lib) {
    const harbour = new THREE.Group();
    harbour.position.set(HARBOUR_SITE.x, HARBOUR_SITE.y, HARBOUR_SITE.z);

    const graniteTex = createStonePavingTexture({
      baseHex: '#c9c2b6',
      groutHex: '#847d72',
      accentHex: '#ded7cb',
      repeatX: 16,
      repeatY: 4,
    });
    this.textures.push(graniteTex);

    const quayMat = new THREE.MeshStandardMaterial({ map: graniteTex, roughness: 0.72, metalness: 0.06 });
    const seawallMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.78 });
    const woodDeckMat = new THREE.MeshStandardMaterial({ color: '#9c6e44', roughness: 0.66 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.65 });
    const railGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.08,
      transparent: true,
      opacity: 0.45,
    });

    // Textured Granite Seawall & Broad Waterfront Promenade (230m wide)
    const quay = new THREE.Mesh(new THREE.BoxGeometry(230, 4.4, 48), quayMat);
    quay.position.set(0, 1.5, -26);
    quay.receiveShadow = true;
    const seawallCoping = new THREE.Mesh(new THREE.BoxGeometry(230, 0.55, 2.2), seawallMat);
    seawallCoping.position.set(0, 3.85, -2.5);
    const glassBalustrade = new THREE.Mesh(new THREE.BoxGeometry(224, 1.15, 0.18), railGlassMat);
    glassBalustrade.position.set(0, 4.7, -2.2);
    const timberBoardwalk = new THREE.Mesh(new THREE.BoxGeometry(220, 0.25, 11), woodDeckMat);
    timberBoardwalk.position.set(0, 3.82, -8.8);
    harbour.add(quay, seawallCoping, glassBalustrade, timberBoardwalk);

    // Waterfront Cafes, Shops & Striped Awnings along the Promenade
    const waterfrontBuildings = [
      { model: lib.story2Sign, h: 12.5, x: -88, z: -26, ry: 0 },
      { model: lib.story1Sign, h: 9.2, x: -64, z: -25, ry: 0 },
      { model: lib.story2Col, h: 13.0, x: -38, z: -27, ry: 0 },
      { model: lib.story3, h: 16.5, x: -12, z: -28, ry: 0 },
      { model: lib.story2Sign, h: 12.5, x: 16, z: -26, ry: 0 },
      { model: lib.story1Sign, h: 9.2, x: 42, z: -25, ry: 0 },
      { model: lib.story2Bal, h: 13.5, x: 68, z: -27, ry: 0 },
      { model: lib.story2Sign, h: 12.5, x: 92, z: -26, ry: 0 },
    ];

    const umbrellaColors = ['#e11d48', '#0284c7', '#f59e0b', '#059669'];
    waterfrontBuildings.forEach((b, idx) => {
      harbour.add(
        normalizeAndPlaceGLB(b.model, { targetHeight: b.h, position: [b.x, 3.7, b.z], rotationY: b.ry }),
        normalizeAndPlaceGLB(lib.table, { targetHeight: 1.0, position: [b.x - 4, 3.7, -12] }),
        normalizeAndPlaceGLB(lib.chair, { targetHeight: 0.9, position: [b.x - 2.6, 3.7, -12], rotationY: -1.4 }),
        normalizeAndPlaceGLB(lib.table, { targetHeight: 1.0, position: [b.x + 5, 3.7, -11] })
      );
      const umbrella = createPatioUmbrella(umbrellaColors[idx % umbrellaColors.length]);
      umbrella.position.set(b.x - 4, 3.7, -12);
      harbour.add(umbrella);
    });

    for (let x = -102; x <= 102; x += 20) {
      harbour.add(
        normalizeAndPlaceGLB(lib.palm, { targetHeight: 12.5, position: [x, 3.7, -16] }),
        normalizeAndPlaceGLB(lib.light2, { targetHeight: 6.4, position: [x + 6, 3.7, -7] }),
        normalizeAndPlaceGLB(lib.bench, { targetHeight: 1.3, position: [x - 5, 3.7, -6.5] })
      );
    }

    // 3-Pier Timber & Steel Yacht Marina + 10 Moored Vessels
    const pierX = [-68, 0, 68];
    pierX.forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.7, 74), woodDeckMat);
      pier.position.set(px, 1.3, 35);
      pier.castShadow = true;
      pier.receiveShadow = true;
      harbour.add(pier);

      for (let z = 6; z <= 68; z += 15) {
        [-2.8, 2.8].forEach((ox) => {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.8, 8), steelMat);
          piling.position.set(px + ox, 1.2, z);
          harbour.add(piling);
        });
      }

      [18, 42, 62].forEach((sz) => {
        const finger = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 2.4), woodDeckMat);
        finger.position.set(px, 1.2, sz);
        harbour.add(finger);
      });
    });

    const yachtSpots = [
      { x: -80, z: 22, ry: 0.15, len: 16 },
      { x: -56, z: 32, ry: -0.1, len: 15 },
      { x: -13, z: 24, ry: 0.08, len: 18 },
      { x: 13, z: 36, ry: -0.12, len: 16 },
      { x: -13, z: 54, ry: 0.05, len: 14 },
      { x: 56, z: 26, ry: 0.1, len: 17 },
      { x: 80, z: 42, ry: -0.08, len: 15 },
    ];
    yachtSpots.forEach((ys) => {
      const yacht = createModernMotorYacht(ys.len);
      yacht.position.set(ys.x, -0.35, ys.z);
      yacht.rotation.y = ys.ry;
      harbour.add(yacht);
    });

    harbour.add(
      normalizeAndPlaceGLB(lib.sail, { targetHeight: 13.5, position: [-82, -0.3, 52], rotationY: 0.2 }),
      normalizeAndPlaceGLB(lib.sail, { targetHeight: 12.8, position: [74, -0.3, 54], rotationY: -0.25 }),
      normalizeAndPlaceGLB(lib.sail, { targetHeight: 12.0, position: [18, -0.3, 62], rotationY: 0.1 })
    );

    // Deepwater Cruise & Ferry Terminal Pier (West of Yacht Marina, deep open water)
    const cruisePier = new THREE.Mesh(new THREE.BoxGeometry(16, 2.6, 82), quayMat);
    cruisePier.position.set(-124, 1.4, 38);
    cruisePier.castShadow = true;
    cruisePier.receiveShadow = true;
    const ferryTerminal = new THREE.Mesh(
      new THREE.BoxGeometry(18, 7.5, 22),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42 })
    );
    ferryTerminal.position.set(-124, 6.2, -10);
    ferryTerminal.castShadow = true;
    const ferryRoof = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.9, 25),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.5 })
    );
    ferryRoof.position.set(-124, 10.3, -10);
    this.staticCruiseShip = normalizeAndPlaceGLB(lib.cruise, {
      targetHeight: 18.0,
      position: [-146, -0.6, 52],
      rotationY: 0.04,
    });
    harbour.add(cruisePier, ferryTerminal, ferryRoof, this.staticCruiseShip);

    this.group.add(harbour);
  }

  /**
   * DISTRIBUTED 6-MODE TRANSPORT FACILITIES:
   * 1. International Airport (West Plain) + A380
   * 2. Elevated Coastal Helipad (East Coast) + Helicopter
   * 3. Central City Bus Terminal (East-Central Hub) + Buses
   * 4. Central Railway Station (West City Edge) + Platforms & Footbridge
   * 5. Multi-Level Car Parking Garage (City Centre) + Sports Car
   */
  _buildTransportFacilities(lib) {
    const asphaltMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 });
    const stripeWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
    const stripeYellow = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.55 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.1,
      metalness: 0.35,
      transparent: true,
      opacity: 0.72,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.7 });

    // 1. AIRPORT (AIRPORT_SITE: -335, 8.5, -45)
    const ap = new THREE.Group();
    const apY = sampleWorldHeight(AIRPORT_SITE.x, AIRPORT_SITE.z);
    ap.position.set(AIRPORT_SITE.x, apY, AIRPORT_SITE.z);

    // 235m Runway + Parallel Taxiway + Apron
    const runway = new THREE.Mesh(new THREE.BoxGeometry(235, 0.45, 26), asphaltMat);
    runway.position.set(0, 0.22, -24);
    runway.receiveShadow = true;
    const taxiway = new THREE.Mesh(new THREE.BoxGeometry(200, 0.4, 10), asphaltMat);
    taxiway.position.set(0, 0.2, -2);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(96, 0.42, 34), concreteMat);
    apron.position.set(0, 0.21, 16);
    apron.receiveShadow = true;
    ap.add(runway, taxiway, apron);

    // Runway Centerline & Threshold Piano Keys
    for (let rx = -98; rx <= 98; rx += 14) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.04, 0.8), stripeWhite);
      dash.position.set(rx, 0.47, -24);
      ap.add(dash);
    }
    [-108, 108].forEach((tx) => {
      for (let tz = -33; tz <= -15; tz += 3.6) {
        const key = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.04, 1.5), stripeWhite);
        key.position.set(tx, 0.47, tz);
        ap.add(key);
      }
    });

    // Airport Passenger Terminal & ATC Control Tower (clear 30m south of A380 apron)
    const apTerm = new THREE.Mesh(new THREE.BoxGeometry(58, 9.5, 16), glassMat);
    apTerm.position.set(-8, 5.0, 44);
    apTerm.castShadow = true;
    const apRoof = new THREE.Mesh(new THREE.BoxGeometry(64, 1.2, 20), concreteMat);
    apRoof.position.set(-8, 10.2, 44);
    apRoof.castShadow = true;
    const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 22, 12), concreteMat);
    atcShaft.position.set(34, 11.2, 42);
    atcShaft.castShadow = true;
    const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 4.0, 4.2, 12), glassMat);
    atcCab.position.set(34, 23.8, 42);
    const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.6, 12), steelMat);
    atcRoof.position.set(34, 26.1, 42);
    ap.add(apTerm, apRoof, atcShaft, atcCab, atcRoof);

    // Parked A380 Airliner on Apron (parallel to terminal, zero overlap) + Airport Parking Car
    this.airportBaseY = apY;
    this.airportAirplane = normalizeAndPlaceGLB(lib.a380, {
      targetHeight: 13.5,
      position: [-10, 0.45, 5],
      rotationY: 0.92,
    });
    this.airportAirplane.name = 'AboutIslandAirportA380';
    this.airportAirplane.userData.landmarkId = 'airport';
    ap.add(
      this.airportAirplane,
      normalizeAndPlaceGLB(lib.car, { targetHeight: 1.5, position: [-42, 0.45, 48], rotationY: 0.2 })
    );
    this.group.add(ap);

    // 2. ELEVATED HELIPAD (HELIPAD_SITE: 315, 14.0, -25)
    const hp = new THREE.Group();
    const hpY = sampleWorldHeight(HELIPAD_SITE.x, HELIPAD_SITE.z);
    this.helipadBaseY = hpY;
    hp.position.set(HELIPAD_SITE.x, hpY, HELIPAD_SITE.z);
    const padBase = new THREE.Mesh(new THREE.CylinderGeometry(16, 17.5, 1.0, 24), concreteMat);
    padBase.position.y = 0.5;
    padBase.receiveShadow = true;
    const padRing = new THREE.Mesh(new THREE.RingGeometry(11.5, 12.6, 32), stripeYellow);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 1.04;
    // Crisp 'H' Marking
    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 9.5), stripeYellow);
    hLeft.position.set(-3.2, 1.04, 0);
    const hRight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 9.5), stripeYellow);
    hRight.position.set(3.2, 1.04, 0);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 1.5), stripeYellow);
    hBar.position.set(0, 1.04, 0);
    // Aviation Operations Building
    const heliOps = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 10), concreteMat);
    heliOps.position.set(-20, 2.8, 12);
    heliOps.castShadow = true;
    const heliOpsGlass = new THREE.Mesh(new THREE.BoxGeometry(14.2, 2.4, 7), glassMat);
    heliOpsGlass.position.set(-20, 3.2, 12);
    this.helipadHelicopter = normalizeAndPlaceGLB(lib.heli, {
      targetHeight: 4.2,
      position: [0, 1.02, 0],
      rotationY: this.helipadHelicopterHomeRotation,
    });
    this.helipadHelicopterHomePosition.copy(this.helipadHelicopter.position);
    this.helicopterFlightTransform = getDetailedHelicopterTransform(lib.heli);
    this.helipadMainRotor = this.helipadHelicopter.getObjectByName('AW101_propellar');
    this.helipadTailRotor = this.helipadHelicopter.getObjectByName('AW101_backrotor');
    hp.add(
      padBase,
      padRing,
      hLeft,
      hRight,
      hBar,
      heliOps,
      heliOpsGlass,
      this.helipadHelicopter
    );
    this.group.add(hp);

    // 3. MODERN GLASS PLAZA (Replaces former Bus Terminal at BUS_TERMINAL_SITE)
    const bt = new THREE.Group();
    const btY = sampleWorldHeight(BUS_TERMINAL_SITE.x, BUS_TERMINAL_SITE.z);
    bt.position.set(BUS_TERMINAL_SITE.x, btY, BUS_TERMINAL_SITE.z);
    const btPlaza = new THREE.Mesh(new THREE.BoxGeometry(44, 0.4, 38), concreteMat);
    btPlaza.position.y = 0.2;
    btPlaza.receiveShadow = true;
    bt.add(
      btPlaza,
      normalizeAndPlaceGLB(lib.building1Large, { targetHeight: 22, position: [-10, 0.4, -2], rotationY: 0 }),
      normalizeAndPlaceGLB(lib.building2Large, { targetHeight: 26, position: [10, 0.4, -2], rotationY: Math.PI })
    );
    this.group.add(bt);

    // 4. CENTRAL RAILWAY STATION (RAIL_STATION_SITE: -108, 8.5, 85)
    const rs = new THREE.Group();
    const rsY = sampleWorldHeight(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z);
    rs.position.set(RAIL_STATION_SITE.x, rsY, RAIL_STATION_SITE.z);
    [-6.5, 6.5].forEach((px) => {
      const platform = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.35, 58), concreteMat);
      platform.position.set(px, 0.68, 0);
      platform.receiveShadow = true;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 54), steelMat);
      canopy.position.set(px, 5.4, 0);
      canopy.castShadow = true;
      rs.add(platform, canopy);
    });
    const stationHall = new THREE.Mesh(new THREE.BoxGeometry(12, 8.5, 24), glassMat);
    stationHall.position.set(14, 4.3, 0);
    stationHall.castShadow = true;
    const footbridge = new THREE.Mesh(new THREE.BoxGeometry(22, 2.8, 4.2), concreteMat);
    footbridge.position.set(0, 6.8, 12);
    footbridge.castShadow = true;
    rs.add(stationHall, footbridge);
    this.group.add(rs);

    // 5. MULTI-LEVEL CAR PARKING GARAGE (City Centre Block: 56, 174)
    if (
      !this.planner ||
      this.planner.placeValidated(
        CAR_PARKING_SITE.x,
        CAR_PARKING_SITE.z,
        15,
        13,
        'parking-garage'
      )
    ) {
      const pg = new THREE.Group();
      const pgY = sampleWorldHeight(CAR_PARKING_SITE.x, CAR_PARKING_SITE.z);
      pg.position.set(CAR_PARKING_SITE.x, pgY, CAR_PARKING_SITE.z);
      for (let lvl = 0; lvl < 3; lvl += 1) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(26, 0.6, 22), concreteMat);
        deck.position.y = lvl * 4.2 + 0.3;
        deck.castShadow = true;
        deck.receiveShadow = true;
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(26.4, 1.0, 22.4),
          new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 })
        );
        parapet.position.y = lvl * 4.2 + 1.0;
        pg.add(deck, parapet);
      }
      pg.add(
        normalizeAndPlaceGLB(lib.car, { targetHeight: 1.5, position: [-5, 8.8, 2], rotationY: 0.4 }),
        normalizeAndPlaceGLB(lib.car, { targetHeight: 1.5, position: [5, 0.65, -4], rotationY: -0.2 })
      );
      this.group.add(pg);
    }

  }

  /**
   * EAST COMMERCIAL, CIVIC & PUBLIC INFRASTRUCTURE DISTRICT (Footprint-Validated)
   * Hospital, International School + Sports Court, Shopping Complex, and Public Park.
   */
  _buildEastCommercialAndCivic(lib) {
    const east = new THREE.Group();

    // 1. Island General Hospital (x = 236, z = 78)
    if (!this.planner || this.planner.placeValidated(236, 78, 22, 18, 'hospital')) {
      const hy = sampleWorldHeight(236, 78);
      const hosp = new THREE.Group();
      hosp.position.set(236, hy, 78);
      const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
      const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: '#38bdf8', roughness: 0.1, transparent: true, opacity: 0.7 });

      const mainWing = new THREE.Mesh(new THREE.BoxGeometry(36, 16, 18), whiteMat);
      mainWing.position.y = 8;
      mainWing.castShadow = true;
      const crossWing = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 30), whiteMat);
      crossWing.position.y = 7;
      crossWing.castShadow = true;
      const lobby = new THREE.Mesh(new THREE.BoxGeometry(22, 5, 22), glassMat);
      lobby.position.y = 2.5;
      const hCrossA = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 2.2), redMat);
      hCrossA.position.y = 16.2;
      const hCrossB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 7), redMat);
      hCrossB.position.y = 16.2;
      hosp.add(mainWing, crossWing, lobby, hCrossA, hCrossB);
      east.add(hosp);
    }

    // 2. International School & Sports Court (x = 236, z = 188)
    if (!this.planner || this.planner.placeValidated(236, 188, 22, 20, 'school')) {
      const sy = sampleWorldHeight(236, 188);
      const school = new THREE.Group();
      school.position.set(236, sy, 188);
      const court = new THREE.Mesh(
        new THREE.BoxGeometry(26, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.8 })
      );
      court.position.set(0, 0.14, 10);
      school.add(
        court,
        normalizeAndPlaceGLB(lib.story4, { targetHeight: 16, position: [-8, 0, -9], rotationY: 0 }),
        normalizeAndPlaceGLB(lib.story3, { targetHeight: 13, position: [12, 0, -9], rotationY: 0 })
      );
      east.add(school);
    }

    // 3. East Commercial Shopping Complex & Offices (x = 150, z = 78..105)
    const eastBuildings = [
      { model: lib.bldg1, h: 26, x: 146, z: 66, ry: 0, hw: 11, hd: 11 },
      { model: lib.bldg2, h: 24, x: 152, z: 102, ry: Math.PI, hw: 11, hd: 11 },
      { model: lib.story2Sign, h: 12.5, x: 148, z: 154, ry: 0, hw: 9, hd: 9 },
      { model: lib.story3, h: 16.5, x: 236, z: 114, ry: 0, hw: 9, hd: 9 },
      { model: lib.story4, h: 19.0, x: 306, z: 92, ry: -0.2, hw: 10, hd: 10 },
      { model: lib.story3, h: 15.0, x: 308, z: 158, ry: -0.3, hw: 9, hd: 9 },
      { model: lib.house1, h: 9.5, x: 306, z: 196, ry: 0.2, hw: 8, hd: 8 },
    ];
    eastBuildings.forEach((b, idx) => {
      if (this.planner && !this.planner.placeValidated(b.x, b.z, b.hw, b.hd, `east-${idx}`)) return;
      const y = sampleWorldHeight(b.x, b.z);
      east.add(normalizeAndPlaceGLB(b.model, { targetHeight: b.h, position: [b.x, y, b.z], rotationY: b.ry }));
    });

    // 4. Civic Public Park & Walking Track (x = 152, z = 224)
    if (!this.planner || this.planner.placeValidated(152, 224, 18, 10, 'civic-park')) {
      const py = sampleWorldHeight(152, 224);
      const lawn = new THREE.Mesh(
        new THREE.BoxGeometry(32, 0.2, 16),
        new THREE.MeshStandardMaterial({ color: '#4d7c3f', roughness: 0.9 })
      );
      lawn.position.set(152, py + 0.1, 224);
      east.add(
        lawn,
        normalizeAndPlaceGLB(lib.tree1, { targetHeight: 10, position: [142, py, 224] }),
        normalizeAndPlaceGLB(lib.tree1, { targetHeight: 10, position: [162, py, 224] }),
        normalizeAndPlaceGLB(lib.bench, { targetHeight: 1.3, position: [152, py + 0.2, 220] }),
        normalizeAndPlaceGLB(lib.flowers, { targetHeight: 1.2, position: [152, py + 0.2, 228] })
      );
    }

    this.group.add(east);
  }

  /**
   * DISTRICT F: COASTAL BEACH RESORT COVE & ARCHITECTURAL LIGHTHOUSE
   */
  _buildCoastalLighthouseAndBeach(lib) {
    const lh = new THREE.Group();
    lh.position.set(LIGHTHOUSE_SITE.x, LIGHTHOUSE_SITE.y, LIGHTHOUSE_SITE.z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.72 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.42 });
    const navyMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.38, metalness: 0.3 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.65 });

    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(14, 15.5, 1.4, 8), stoneMat);
    plaza.position.y = 0.7;
    const bastion = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.0, 4.2, 8), stoneMat);
    bastion.position.y = 2.8;
    bastion.castShadow = true;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.8, 22, 24), whiteMat);
    tower.position.y = 15.6;
    tower.castShadow = true;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(3.65, 4.05, 3.8, 24), navyMat);
    band1.position.y = 14.0;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.25, 2.2, 24), navyMat);
    band2.position.y = 22.0;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.0, 0.9, 24), ironMat);
    gallery.position.y = 26.8;
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 3.8, 18),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fbbf24', emissiveIntensity: 1.3 })
    );
    lantern.position.y = 29.1;
    const dome = new THREE.Mesh(new THREE.ConeGeometry(2.9, 2.6, 18), navyMat);
    dome.position.y = 32.2;

    const beamPivot = new THREE.Group();
    beamPivot.position.y = 29.1;
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 65, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#fef9c3',
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        side: THREE.FrontSide,
      })
    );
    beamCone.rotation.x = Math.PI / 2;
    beamCone.position.z = 32.5;
    beamPivot.add(beamCone);
    this.lighthouseBeam = beamPivot;

    lh.add(plaza, bastion, tower, band1, band2, gallery, lantern, dome, beamPivot);
    lh.add(
      normalizeAndPlaceGLB(lib.house1, { targetHeight: 9.0, position: [-15, 0, -5], rotationY: 0.55 }),
      normalizeAndPlaceGLB(lib.palm, { targetHeight: 11.0, position: [12, 0.8, 10] }),
      normalizeAndPlaceGLB(lib.bench, { targetHeight: 1.3, position: [6, 1.4, 11], rotationY: 0.3 })
    );

    if (this.engine.physics?.ready) {
      const { RAPIER, world } = this.engine.physics;
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(LIGHTHOUSE_SITE.x, LIGHTHOUSE_SITE.y + 10, LIGHTHOUSE_SITE.z)
      );
      world.createCollider(RAPIER.ColliderDesc.cylinder(10, 8.2), body);
      this.physicsBodies.push(body);
    }

    // Coastal Beach Umbrellas & Palms along the Southern Sandy Shore
    const beachUmbrellas = ['#0284c7', '#f59e0b', '#e11d48', '#0ea5e9', '#10b981'];
    [
      { x: 205, z: 278 },
      { x: 222, z: 274 },
      { x: 238, z: 270 },
      { x: -165, z: 280 },
      { x: -185, z: 276 },
    ].forEach((spot, i) => {
      const y = sampleWorldHeight(spot.x, spot.z);
      if (y > 0.6) {
        const umb = createPatioUmbrella(beachUmbrellas[i % beachUmbrellas.length]);
        umb.position.set(spot.x, y, spot.z);
        this.group.add(umb);
        this.group.add(normalizeAndPlaceGLB(lib.palm, { targetHeight: 11.5, position: [spot.x + 5, y, spot.z - 6] }));
      }
    });

    this.group.add(lh);
  }

  startAirplaneArrival(options = {}) {
    if (!this.airportAirplane) {
      throw new Error('Cannot start the airplane journey before the About island airport is initialized.');
    }

    this.stopAirplaneArrival();
    this.airplaneArrival = createAirplaneLandingState();
    this.airplaneCameraBaseFov = this.engine.camera?.instance?.fov ?? null;
    if (Number.isFinite(options.startingSpeed)) {
      this.airplaneArrival.speed = options.startingSpeed;
    }
    this.airplaneArrivalOptions = options;
    this.airplaneFlightMode = options.flightMode || 'auto';
    this.airplaneCameraView = options.cameraView || 'chase';
    this.airplaneAutoCycle = Boolean(options.autoCycleCamera);
    this.airplaneReducedMotion = Boolean(options.reducedMotion);
    this.airplaneControlsRef = options.touchControlsRef || null;
    this.airplaneKeys = {};
    this.airplaneTelemetryElapsed = 0;
    this.airplaneCameraElapsed = 0;
    this.airplaneCameraCycleIndex = ['chase', 'side', 'aerial', 'cockpit'].indexOf(
      this.airplaneCameraView
    );
    if (this.airplaneCameraCycleIndex < 0) this.airplaneCameraCycleIndex = 0;

    this._onAirplaneKeyDown = (event) => {
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) {
        return;
      }
      this.airplaneKeys[event.code] = true;
      if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    };
    this._onAirplaneKeyUp = (event) => {
      this.airplaneKeys[event.code] = false;
    };
    window.addEventListener('keydown', this._onAirplaneKeyDown);
    window.addEventListener('keyup', this._onAirplaneKeyUp);

    this._applyAirplanePose();
    this._updateAirplaneCamera();
  }

  setAirplaneFlightMode(mode) {
    this.airplaneFlightMode = mode === 'manual' ? 'manual' : 'auto';
  }

  setAirplaneCameraView(view) {
    this.airplaneCameraView = view;
  }

  setAirplaneAutoCycle(enabled) {
    this.airplaneAutoCycle = Boolean(enabled);
  }

  _applyAirplanePose() {
    if (!this.airportAirplane || !this.airplaneArrival) return;
    const { x, y, z, heading, pitch, roll } = this.airplaneArrival;
    this.airportAirplane.position.set(x, y, z);
    this.airportAirplane.rotation.set(roll, heading, pitch, 'YXZ');
  }

  _advanceManualAirplane(delta) {
    const state = this.airplaneArrival;
    const keys = this.airplaneKeys;
    const touch = this.airplaneControlsRef?.current || {};
    const steer =
      (keys.KeyA || keys.ArrowLeft ? 1 : 0) -
      (keys.KeyD || keys.ArrowRight ? 1 : 0) +
      (touch.steer || 0);
    const throttle =
      (keys.KeyW || keys.ArrowUp ? 1 : 0) -
      (keys.KeyS || keys.ArrowDown ? 1 : 0) +
      (touch.throttleDelta || 0);
    const pitchInput =
      (keys.Space || keys.KeyE ? 1 : 0) -
      (keys.ShiftLeft || keys.ShiftRight || keys.KeyQ ? 1 : 0) +
      (touch.pitch || 0);

    state.heading += steer * 0.95 * delta;
    state.roll += (-steer * 0.55 - state.roll) * Math.min(1, 4 * delta);
    const targetPitch = THREE.MathUtils.clamp(pitchInput * 0.28, -0.32, 0.32);
    state.pitch += (targetPitch - state.pitch) * Math.min(1, 3.8 * delta);
    state.speed = THREE.MathUtils.clamp(state.speed + throttle * 18 * delta, 16, 54);

    const distance = state.speed * delta;
    const horizontalDistance = Math.cos(state.pitch) * distance;
    state.x += Math.cos(state.heading) * horizontalDistance;
    state.z -= Math.sin(state.heading) * horizontalDistance;
    state.y += Math.sin(state.pitch) * distance;

    const terrainY =
      sampleWorldHeight(AIRPORT_SITE.x + state.x, AIRPORT_SITE.z + state.z) -
      this.airportBaseY +
      AIRPLANE_RUNWAY.surfaceY;
    state.y = Math.max(state.y, terrainY);

    const runwayLanding =
      state.x >= -117.5 &&
      state.x <= AIRPLANE_RUNWAY.stopX &&
      Math.abs(state.z - AIRPLANE_RUNWAY.centerZ) <= 8 &&
      state.y <= AIRPLANE_RUNWAY.surfaceY + 0.75 &&
      state.pitch < 0.1;
    if (runwayLanding) {
      state.x = Math.max(state.x, AIRPLANE_RUNWAY.thresholdX);
      state.y = AIRPLANE_RUNWAY.surfaceY;
      state.phase = 'Landing Roll';
      state.roll = 0;
    } else {
      state.phase = 'Approach';
    }
  }

  _updateAirplaneCamera() {
    const state = this.airplaneArrival;
    const controls = this.engine.camera?.controls;
    if (!state || !controls) return;

    const camera = this.engine.camera?.instance;
    const desiredFov =
      this.airplaneCameraView === 'cockpit'
        ? COCKPIT_CAMERA_PRESET.fov
        : this.airplaneCameraBaseFov;
    if (camera && Number.isFinite(desiredFov) && camera.fov !== desiredFov) {
      camera.fov = desiredFov;
      camera.updateProjectionMatrix();
    }

    if (this.airplaneCameraView === 'cockpit') {
      const normalizedModel = this.airportAirplane.children[0];
      if (!normalizedModel) {
        throw new Error('Cannot position the airplane cockpit camera without its normalized model.');
      }

      const cameraPosition = getNativeAirplaneCameraPoint(
        COCKPIT_CAMERA_PRESET.offset,
        normalizedModel
      );
      const lookTarget = getNativeAirplaneCameraPoint(
        COCKPIT_CAMERA_PRESET.lookAhead,
        normalizedModel
      );
      this.airportAirplane.localToWorld(cameraPosition);
      this.airportAirplane.localToWorld(lookTarget);
      controls.setLookAt(
        cameraPosition.x,
        cameraPosition.y,
        cameraPosition.z,
        lookTarget.x,
        lookTarget.y,
        lookTarget.z,
        false
      );
      return;
    }

    const presets = {
      chase: { offset: [-78, 28, 48], lookAhead: [34, 4, 0] },
      side: { offset: [-8, 18, 82], lookAhead: [0, 4, 0] },
      aerial: { offset: [-58, 112, 95], lookAhead: [12, 0, 0] },
    };
    const preset = presets[this.airplaneCameraView] || presets.chase;
    const worldX = AIRPORT_SITE.x + state.x;
    const worldY = this.airportBaseY + state.y;
    const worldZ = AIRPORT_SITE.z + state.z;
    controls.setLookAt(
      worldX + preset.offset[0],
      Math.max(worldY + preset.offset[1], sampleWorldHeight(worldX + preset.offset[0], worldZ + preset.offset[2]) + 3),
      worldZ + preset.offset[2],
      worldX + preset.lookAhead[0],
      worldY + preset.lookAhead[1],
      worldZ + preset.lookAhead[2],
      false
    );
  }

  _updateAirplaneArrival(delta) {
    if (!this.airplaneArrival) return;

    if (this.airplaneFlightMode === 'manual' && this.airplaneArrival.phase === 'Approach') {
      this._advanceManualAirplane(delta);
    } else {
      advanceAirplaneLanding(this.airplaneArrival, delta, this.airplaneReducedMotion);
    }

    this._applyAirplanePose();
    this.airplaneTelemetryElapsed += delta;
    if (this.airplaneTelemetryElapsed >= 0.12) {
      this.airplaneTelemetryElapsed = 0;
      this.airplaneArrivalOptions?.onTelemetryUpdate?.({
        speedKnots: Math.round(this.airplaneArrival.speed * 11),
        altitudeFt: Math.max(0, Math.round(this.airplaneArrival.y * 920)),
        phase:
          this.airplaneFlightMode === 'manual' && this.airplaneArrival.phase === 'Approach'
            ? 'Manual Flight'
            : this.airplaneArrival.phase,
      });
    }

    if (
      this.airplaneFlightMode === 'auto' &&
      this.airplaneAutoCycle &&
      !this.airplaneReducedMotion &&
      this.airplaneArrival.phase !== 'Arrived'
    ) {
      this.airplaneCameraElapsed += delta;
      if (this.airplaneCameraElapsed >= 4.2) {
        this.airplaneCameraElapsed = 0;
        const cameraOrder = ['chase', 'side', 'aerial', 'cockpit'];
        this.airplaneCameraCycleIndex = (this.airplaneCameraCycleIndex + 1) % cameraOrder.length;
        this.airplaneCameraView = cameraOrder[this.airplaneCameraCycleIndex];
        this.airplaneArrivalOptions?.onCameraCycleChange?.(this.airplaneCameraView);
      }
    }

    this._updateAirplaneCamera();

    if (this.airplaneArrival.phase === 'Arrived') {
      this.airplaneArrivalOptions?.onTelemetryUpdate?.({
        speedKnots: 0,
        altitudeFt: Math.max(0, Math.round(this.airplaneArrival.y * 920)),
        phase: 'Arrived',
      });
      const onArrive = this.airplaneArrivalOptions?.onArriveDestination;
      this._clearAirplaneKeyHandlers();
      this.airplaneArrival = null;
      this.airplaneArrivalOptions = null;
      this._restoreAirplaneCameraFov();
      onArrive?.();
    }
  }

  _restoreAirplaneCameraFov() {
    const camera = this.engine.camera?.instance;
    if (camera && Number.isFinite(this.airplaneCameraBaseFov)) {
      camera.fov = this.airplaneCameraBaseFov;
      camera.updateProjectionMatrix();
    }
    this.airplaneCameraBaseFov = null;
  }

  _clearAirplaneKeyHandlers() {
    if (this._onAirplaneKeyDown) {
      window.removeEventListener('keydown', this._onAirplaneKeyDown);
      this._onAirplaneKeyDown = null;
    }
    if (this._onAirplaneKeyUp) {
      window.removeEventListener('keyup', this._onAirplaneKeyUp);
      this._onAirplaneKeyUp = null;
    }
  }

  stopAirplaneArrival() {
    this._clearAirplaneKeyHandlers();
    this.airplaneArrival = null;
    this.airplaneArrivalOptions = null;
    this._restoreAirplaneCameraFov();
  }

  startHelicopterArrival(options = {}) {
    if (!this.helipadHelicopter || !this.helicopterFlightTransform) {
      throw new Error('Cannot start the helicopter journey before the About island helipad is initialized.');
    }

    this.stopHelicopterArrival();
    this.helicopterArrival = null;
    this.helicopterArrivalOptions = options;
    this.helicopterFlightMode = options.flightMode === 'manual' ? 'manual' : 'auto';
    this.helicopterCameraView = options.cameraView || 'chase';
    this.helicopterAutoCycle = Boolean(options.autoCycleCamera);
    this.helicopterReducedMotion = Boolean(options.reducedMotion);
    this.helicopterControlsRef = options.touchControlsRef || null;
    this.helicopterCameraBaseFov = this.engine.camera?.instance?.fov ?? null;
    const cameraControls = this.engine.camera?.controls;
    this.helicopterCameraBaseMinDistance = cameraControls?.minDistance ?? null;
    if (cameraControls) cameraControls.minDistance = 1;
    this.helicopterCameraElapsed = 0;
    this.helicopterTelemetryElapsed = 0;
    this.helicopterCameraCycleIndex = HELICOPTER_CAMERA_CYCLE.indexOf(
      this.helicopterCameraView
    );
    if (this.helicopterCameraCycleIndex < 0) this.helicopterCameraCycleIndex = 0;
    this.helicopterRotorRpm = this.helicopterArrival.rotorRpm;
    this.helicopterModelRotation.setFromAxisAngle(
      HELICOPTER_CAMERA_ROTATION_AXIS,
      this.helicopterFlightTransform.rotationY
    );
    const initialCameraPreset =
      HELICOPTER_CAMERA_PRESETS[this.helicopterCameraView] || HELICOPTER_CAMERA_PRESETS.chase;
    this.helicopterCameraOffset.copy(initialCameraPreset.offset);
    this.helicopterCameraLook.copy(initialCameraPreset.lookAhead);

    this._onHelicopterKeyDown = (event) => {
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) {
        return;
      }
      this.helicopterKeys[event.code] = true;
    };
    this._onHelicopterKeyUp = (event) => {
      this.helicopterKeys[event.code] = false;
    };
    window.addEventListener('keydown', this._onHelicopterKeyDown);
    window.addEventListener('keyup', this._onHelicopterKeyUp);

    this._applyHelicopterPose();
    this._updateHelicopterCamera(0);
  }

  setHelicopterFlightMode(mode) {
    const nextMode = mode === 'manual' ? 'manual' : 'auto';
    if (nextMode === 'auto' && this.helicopterArrival?.phase === 'Manual Flight') {
      if (this.helicopterArrival.z > HELICOPTER_LANDING.approachHoverZ) {
        this.helicopterArrival.phase = 'Approach';
      } else if (this.helicopterArrival.z > 0) {
        this.helicopterArrival.phase = 'Final Hover';
      } else {
        this.helicopterArrival.phase = 'Vertical Landing';
      }
    }
    this.helicopterFlightMode = nextMode;
  }

  setHelicopterCameraView(view) {
    this.helicopterCameraView = view;
  }

  setHelicopterAutoCycle(enabled) {
    this.helicopterAutoCycle = Boolean(enabled);
  }

  _applyHelicopterPose() {
    if (!this.helipadHelicopter || !this.helicopterArrival) return;
    const { x, y, z, heading, pitch, roll } = this.helicopterArrival;
    this.helipadHelicopter.position.set(x, y, z);
    this.helicopterPoseEuler.set(pitch, heading, roll, 'YXZ');
    this.helicopterPoseQuaternion.setFromEuler(this.helicopterPoseEuler);
    this.helipadHelicopter.quaternion
      .copy(this.helicopterPoseQuaternion)
      .multiply(this.helicopterModelRotation);
  }

  _advanceManualHelicopter(delta) {
    const state = this.helicopterArrival;
    const keys = this.helicopterKeys;
    const touch = this.helicopterControlsRef?.current || {};
    const steer =
      (keys.KeyA || keys.ArrowLeft ? 1 : 0) -
      (keys.KeyD || keys.ArrowRight ? 1 : 0) +
      (touch.steer || 0);
    const throttle =
      (keys.KeyW || keys.ArrowUp ? 1 : 0) -
      (keys.KeyS || keys.ArrowDown ? 1 : 0) +
      (touch.throttleDelta || 0);
    const altitude =
      (keys.Space || keys.KeyE ? 1 : 0) -
      (keys.ShiftLeft || keys.ShiftRight || keys.KeyQ ? 1 : 0) +
      (touch.pitch || 0);

    state.heading += steer * 1.15 * delta;
    state.speed = THREE.MathUtils.clamp(state.speed + throttle * 20 * delta, 0, 42);
    state.y = THREE.MathUtils.clamp(state.y + altitude * 12 * delta, 0, 45);
    state.pitch = THREE.MathUtils.damp(state.pitch, -state.speed * 0.0045, 4, delta);
    state.roll = THREE.MathUtils.damp(state.roll, -steer * 0.35, 4, delta);

    this.helicopterPoseEuler.set(0, state.heading, 0, 'YXZ');
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(this.helicopterPoseEuler);
    state.x += forward.x * state.speed * delta;
    state.z += forward.z * state.speed * delta;

    const terrainHeight =
      sampleWorldHeight(HELIPAD_SITE.x + state.x, HELIPAD_SITE.z + state.z) -
      this.helipadBaseY +
      HELICOPTER_LANDING.surfaceY;
    state.y = Math.max(state.y, terrainHeight);
    this.helicopterRotorRpm = 1;

    const landedOnPad =
      Math.hypot(state.x, state.z) <= 8 &&
      state.y <= HELICOPTER_LANDING.surfaceY + 0.35 &&
      state.speed <= 4 &&
      Math.abs(state.pitch) < 0.1;
    if (landedOnPad) {
      state.x = 0;
      state.y = HELICOPTER_LANDING.surfaceY;
      state.z = 0;
      state.speed = 0;
      state.phase = 'Arrived';
    } else {
      state.phase = 'Manual Flight';
    }
  }

  _updateHelicopterCamera(delta) {
    const state = this.helicopterArrival;
    const controls = this.engine.camera?.controls;
    const normalizedModel = this.helipadHelicopter?.children[0];
    if (!state || !controls || !normalizedModel || !this.helicopterFlightTransform) return;

    const preset =
      HELICOPTER_CAMERA_PRESETS[this.helicopterCameraView] || HELICOPTER_CAMERA_PRESETS.chase;
    if (this.helicopterReducedMotion || this.helicopterCameraView === 'cockpit') {
      this.helicopterCameraOffset.copy(preset.offset);
      this.helicopterCameraLook.copy(preset.lookAhead);
    } else {
      this.helicopterCameraOffset.x = THREE.MathUtils.damp(
        this.helicopterCameraOffset.x,
        preset.offset.x,
        7.5,
        delta
      );
      this.helicopterCameraOffset.y = THREE.MathUtils.damp(
        this.helicopterCameraOffset.y,
        preset.offset.y,
        7.5,
        delta
      );
      this.helicopterCameraOffset.z = THREE.MathUtils.damp(
        this.helicopterCameraOffset.z,
        preset.offset.z,
        7.5,
        delta
      );
      this.helicopterCameraLook.x = THREE.MathUtils.damp(
        this.helicopterCameraLook.x,
        preset.lookAhead.x,
        8.5,
        delta
      );
      this.helicopterCameraLook.y = THREE.MathUtils.damp(
        this.helicopterCameraLook.y,
        preset.lookAhead.y,
        8.5,
        delta
      );
      this.helicopterCameraLook.z = THREE.MathUtils.damp(
        this.helicopterCameraLook.z,
        preset.lookAhead.z,
        8.5,
        delta
      );
    }

    const cameraPosition = getNativeHelicopterCameraPoint(
      this.helicopterCameraOffset,
      this.helicopterFlightTransform,
      normalizedModel
    );
    const lookTarget = getNativeHelicopterCameraPoint(
      this.helicopterCameraLook,
      this.helicopterFlightTransform,
      normalizedModel
    );
    this.helipadHelicopter.localToWorld(cameraPosition);
    this.helipadHelicopter.localToWorld(lookTarget);
    controls.setLookAt(
      cameraPosition.x,
      cameraPosition.y,
      cameraPosition.z,
      lookTarget.x,
      lookTarget.y,
      lookTarget.z,
      false
    );

    const camera = this.engine.camera?.instance;
    const desiredFov =
      state.phase === 'Arrived' && Number.isFinite(this.helicopterCameraBaseFov)
        ? this.helicopterCameraBaseFov
        : preset.fov + (window.innerWidth < 768 ? 8 : 0);
    if (camera && camera.fov !== desiredFov) {
      camera.fov = desiredFov;
      camera.updateProjectionMatrix();
    }
  }

  _updateHelicopterArrival(delta) {
    const state = this.helicopterArrival;
    if (!state) return;

    if (this.helicopterFlightMode === 'manual' && state.phase !== 'Arrived') {
      this._advanceManualHelicopter(delta);
    } else {
      return;
      this.helicopterRotorRpm = state.rotorRpm;
    }

    this._applyHelicopterPose();
    if (this.helipadMainRotor) {
      const rpm = this.helicopterReducedMotion ? 0.12 : this.helicopterRotorRpm;
      this.helipadMainRotor.rotation.y -= delta * (2.2 + rpm * 13);
    }
    if (this.helipadTailRotor) {
      const rpm = this.helicopterReducedMotion ? 0.12 : this.helicopterRotorRpm;
      this.helipadTailRotor.rotation.x += delta * (3 + rpm * 22);
    }

    if (
      this.helicopterFlightMode === 'auto' &&
      this.helicopterAutoCycle &&
      !this.helicopterReducedMotion &&
      state.phase !== 'Arrived'
    ) {
      this.helicopterCameraElapsed += delta;
      if (this.helicopterCameraElapsed >= 3.1) {
        this.helicopterCameraElapsed = 0;
        this.helicopterCameraCycleIndex =
          (this.helicopterCameraCycleIndex + 1) % HELICOPTER_CAMERA_CYCLE.length;
        this.helicopterCameraView =
          HELICOPTER_CAMERA_CYCLE[this.helicopterCameraCycleIndex];
        this.helicopterArrivalOptions?.onCameraCycleChange?.(this.helicopterCameraView);
      }
    }

    this._updateHelicopterCamera(delta);
    this.helicopterTelemetryElapsed += delta;
    if (this.helicopterTelemetryElapsed >= 0.12) {
      this.helicopterTelemetryElapsed = 0;
      this.helicopterArrivalOptions?.onTelemetryUpdate?.({
        speedKnots: Math.round(state.speed * 4.2),
        altitudeFt: Math.round((state.y + this.helipadBaseY) * 120),
        phase: this.helicopterFlightMode === 'manual' && state.phase !== 'Arrived'
          ? 'Manual Flight'
          : state.phase,
      });
    }

    if (state.phase === 'Arrived' && !state.arrivalNotified) {
      state.arrivalNotified = true;
      this.helicopterArrivalOptions?.onTelemetryUpdate?.({
        speedKnots: 0,
        altitudeFt: Math.round((state.y + this.helipadBaseY) * 120),
        phase: 'Arrived',
      });
      this.helicopterArrivalOptions?.onArriveDestination?.(
        this.helicopterArrivalOptions.targetDestination
      );
    }
  }

  _restoreHelicopterCameraFov() {
    const camera = this.engine.camera?.instance;
    if (camera && Number.isFinite(this.helicopterCameraBaseFov)) {
      camera.fov = this.helicopterCameraBaseFov;
      camera.updateProjectionMatrix();
    }
    this.helicopterCameraBaseFov = null;
    const controls = this.engine.camera?.controls;
    if (controls && Number.isFinite(this.helicopterCameraBaseMinDistance)) {
      controls.minDistance = this.helicopterCameraBaseMinDistance;
    }
    this.helicopterCameraBaseMinDistance = null;
  }

  _clearHelicopterKeyHandlers() {
    if (this._onHelicopterKeyDown) {
      window.removeEventListener('keydown', this._onHelicopterKeyDown);
      this._onHelicopterKeyDown = null;
    }
    if (this._onHelicopterKeyUp) {
      window.removeEventListener('keyup', this._onHelicopterKeyUp);
      this._onHelicopterKeyUp = null;
    }
  }


  stopHelicopterArrival() {
    this._clearHelicopterKeyHandlers();
    this.helicopterArrival = null;
    this.helicopterArrivalOptions = null;
    this.helicopterRotorRpm = 0;
    this._restoreHelicopterCameraFov();
    if (this.helipadHelicopter) {
      this.helipadHelicopter.position.copy(this.helipadHelicopterHomePosition);
      this.helipadHelicopter.rotation.set(0, this.helipadHelicopterHomeRotation, 0);
    }
  }

  update(delta) {
    if (this.lighthouseBeam) {
      this.lighthouseBeam.rotation.y += delta * 0.72;
    }
    this._updateAirplaneArrival(delta);
    this._updateHelicopterArrival(delta);
  }

  setStaticCruiseShipVisible(visible) {
    if (this.staticCruiseShip) {
      this.staticCruiseShip.visible = visible;
    }
  }

  setLandmarkHighlight(active) {
    if (this.pavilionRing) {
      this.pavilionRing.material.opacity = active ? 0.88 : 0.0;
    }
  }

  destroy() {
    this.stopAirplaneArrival();
    this.stopHelicopterArrival();
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
    if (this.engine.physics?.ready) {
      this.physicsBodies.forEach((b) => this.engine.physics.world.removeRigidBody(b));
    }
    this.physicsBodies = [];
  }
}
