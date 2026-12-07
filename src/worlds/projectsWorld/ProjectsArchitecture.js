import * as THREE from 'three';
import {
  AIRPORT_SITE,
  BUS_TERMINAL_SITE,
  EXHIBITION_SITE,
  HARBOUR_SITE,
  HELIPAD_SITE,
  LIGHTHOUSE_SITE,
  RAIL_STATION_SITE,
  sampleProjectsWorldHeight,
} from './ProjectsTerrain';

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

    const grad = ctx.createLinearGradient(0, glassY, 0, glassY + glassH);
    grad.addColorStop(0, glassTop);
    grad.addColorStop(1, glassBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, glassY, 512, glassH);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, y0 + floorH * 0.18, 512, 2);

    for (let b = 0; b < bays; b += 1) {
      const seed = Math.sin(f * 31.3 + b * 17.9) * 43758.5453;
      const rand = seed - Math.floor(seed);
      if (rand > 0.78) {
        ctx.fillStyle = warmGlowHex;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(b * bayW + 4, glassY + 3, bayW - 8, glassH * 0.36);
        ctx.globalAlpha = 1.0;
      }
    }
  }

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

function createDisplayScreenTexture(title, subtitle) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 95);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 152);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('EXHIBITION GALLERY · READY FOR CONTENT', 256, 204);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurvedGlassTower({ radiusX = 12, radiusZ = 9, height = 88, glassMat, trimMat, podiumMat }) {
  const g = new THREE.Group();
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

  for (let y = podiumH + 16; y < podiumH + shaftH; y += 16) {
    const t = (y - podiumH) / shaftH;
    const r = radiusX * (1 - 0.08 * t) + 0.18;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.75, 36), trimMat);
    band.scale.z = radiusZ / radiusX;
    band.position.y = y;
    g.add(band);
  }

  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusX * 0.72, radiusX * 0.92, 6.5, 32),
    trimMat
  );
  crown.scale.z = radiusZ / radiusX;
  crown.position.y = podiumH + shaftH + 3.25;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.45, 14, 10), trimMat);
  spire.position.y = podiumH + shaftH + 13;
  g.add(crown, spire);
  return g;
}

function createCrystallineSpireTower({ width = 22, height = 96, glassMat, trimMat, podiumMat }) {
  const g = new THREE.Group();
  const podiumH = 9.0;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(width + 5, podiumH, width + 5), podiumMat);
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  const lowerH = height * 0.44;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.58, width * 0.68, lowerH, 8), glassMat);
  lower.rotation.y = Math.PI / 8;
  lower.position.y = podiumH + lowerH * 0.5;
  lower.castShadow = true;
  g.add(lower);

  const midH = height * 0.34;
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.42, width * 0.54, midH, 8), glassMat);
  mid.rotation.y = Math.PI / 8;
  mid.position.y = podiumH + lowerH + midH * 0.5;
  mid.castShadow = true;
  g.add(mid);

  const topH = height * 0.22;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.14, width * 0.38, topH, 4), glassMat);
  top.rotation.y = Math.PI / 4;
  top.position.y = podiumH + lowerH + midH + topH * 0.5;
  top.castShadow = true;
  g.add(top);

  [-2.2, 2.2].forEach((ox) => {
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 18, 8), trimMat);
    needle.position.set(ox, podiumH + lowerH + midH + topH + 8, 0);
    g.add(needle);
  });
  return g;
}

function createTwinSkybridgeTower({ span = 24, height = 78, glassMat, trimMat, podiumMat }) {
  const g = new THREE.Group();
  const podiumH = 8.5;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(span + 16, podiumH, 20), podiumMat);
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  g.add(podium);

  [height, height * 0.88].forEach((th, idx) => {
    const tx = idx === 0 ? -span * 0.48 : span * 0.48;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(12.5, th, 14.5), glassMat);
    shaft.position.set(tx, podiumH + th * 0.5, 0);
    shaft.castShadow = true;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.5, 15.2), trimMat);
    fin.position.set(tx, podiumH + th + 0.75, 0);
    g.add(shaft, fin);
  });

  const bridgeY = podiumH + height * 0.58;
  const bridgeFrame = new THREE.Mesh(new THREE.BoxGeometry(span - 4, 5.8, 7.6), trimMat);
  bridgeFrame.position.set(0, bridgeY, 0);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(span - 5, 4.2, 8.0), glassMat);
  bridgeGlass.position.set(0, bridgeY, 0);
  g.add(bridgeFrame, bridgeGlass);
  return g;
}

function createTerracedGardenTower({ width = 22, depth = 20, height = 66, glassMat, trimMat, podiumMat }) {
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
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.88 * s, 0.78 * s, 5.4 * s), glassMat);
  windshield.position.set(0, 1.9 * s, -0.2 * s);
  const flybridge = new THREE.Mesh(new THREE.BoxGeometry(2.4 * s, 0.35 * s, 4.2 * s), whiteMat);
  flybridge.position.set(0, 2.65 * s, -1.0 * s);
  yacht.add(hull, bow, stripe, deck, cabin, windshield, flybridge);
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

export default class ProjectsArchitecture {
  constructor({ engine, planner = null }) {
    this.engine = engine;
    this.planner = planner;
    this.group = new THREE.Group();
    this.group.name = 'ProjectsInnovationCity';
    this.lighthouseBeam = null;
    this.pavilionRing = null;
    this.clickableMeshes = [];
    this.physicsBodies = [];
    this.buildingObstacles = [];
    this.textures = [];
  }

  async init(parentGroup) {
    const assets = await Promise.all([
      this.engine.resources.loadGLTF('proj-arch-6story', '/models/env/6Story_Stack_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-4story', '/models/env/4Story_Wide_2Doors_Roof_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-3story', '/models/env/3Story_Balcony_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-2story-bal', '/models/env/2Story_Balcony_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-2story-col', '/models/env/2Story_Columns_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-2story-sign', '/models/env/2Story_Sign_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-1story-sign', '/models/env/1Story_Sign_Mat.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-bldg1', '/models/env/Building1_Large.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-bldg2', '/models/env/Building2_Large.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-bldg3', '/models/env/Building3_Big.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-house1', '/models/env/House1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-arch-house2', '/models/env/House2.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-palm', '/models/env/PalmTree_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-tree1', '/models/env/CommonTree_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-flowers', '/models/env/Flowers.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-bush', '/models/env/BushBerries_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-bench', '/models/env/Bench_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-table', '/models/env/Table_RoundSmall.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-chair', '/models/env/Chair_1.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-light2', '/models/env/Streetlight_Double.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-prop-sail', '/models/env/BoatWSail.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-veh-a380', '/models/A380_nologo.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-veh-heli', '/models/helicopter.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-veh-bus', '/models/bus.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-veh-cruise', '/models/CruiseShip.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-veh-car', '/models/car_ferrari.glb', { preferOptimized: true }),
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

    this.planner?.registerReservedBox(EXHIBITION_SITE.x, EXHIBITION_SITE.z, 72, 52, 'exhibition');
    this.planner?.registerReservedBox(AIRPORT_SITE.x, AIRPORT_SITE.z, 132, 48, 'airport');
    this.planner?.registerReservedBox(HELIPAD_SITE.x, HELIPAD_SITE.z, 34, 34, 'helipad');
    this.planner?.registerReservedBox(BUS_TERMINAL_SITE.x, BUS_TERMINAL_SITE.z, 26, 24, 'bus-terminal');
    this.planner?.registerReservedBox(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z, 22, 34, 'rail-station');
    this.planner?.registerReservedBox(HARBOUR_SITE.x, HARBOUR_SITE.z - 22, 120, 30, 'harbour-quay');

    this._buildProjectExhibitionCentre(lib);
    this._buildTransportFacilities(lib);
    this._buildCentralInnovationDistrict(lib);
    this._buildResearchAndCommercialDistricts(lib);
    this._buildWestCommercialAndResidential(lib);
    this._buildWaterfrontAndMarina(lib);
    this._buildCoastalLighthouseAndBeach(lib);

    parentGroup.add(this.group);
  }

  /**
   * MONUMENTAL PROJECT EXHIBITION CENTRE (136m x 94m, 44m tall)
   * Features a grand open glazed hall with visible interior galleries,
   * reception desk, and neutral placeholder project display screens.
   */
  _buildProjectExhibitionCentre(lib) {
    const ex = new THREE.Group();
    ex.position.set(EXHIBITION_SITE.x, EXHIBITION_SITE.y, EXHIBITION_SITE.z);

    const plazaTex = createStonePavingTexture({
      baseHex: '#ede8de',
      groutHex: '#a89f91',
      accentHex: '#f6f2ea',
      repeatX: 12,
      repeatY: 9,
    });
    this.textures.push(plazaTex);

    const plazaMat = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.48, metalness: 0.05 });
    const travertineMat = new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.45, metalness: 0.06 });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.25 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.28, metalness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.25, metalness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#7dd3fc',
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#0ea5e9',
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });

    // 1. Forecourt Plaza, Staircase & Flanking Pools
    const lowerPlaza = new THREE.Mesh(new THREE.BoxGeometry(136, 1.5, 94), plazaMat);
    lowerPlaza.position.y = 0.75;
    lowerPlaza.receiveShadow = true;
    const galleryFloor = new THREE.Mesh(new THREE.BoxGeometry(106, 1.6, 58), floorMat);
    galleryFloor.position.set(0, 2.0, -8);
    galleryFloor.receiveShadow = true;
    ex.add(lowerPlaza, galleryFloor);

    for (let s = 0; s < 5; s += 1) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(30, 0.36, 2.2), travertineMat);
      step.position.set(0, 1.55 + s * 0.34, 25.5 - s * 1.4);
      ex.add(step);
    }
    [-27, 27].forEach((px) => {
      const pool = new THREE.Mesh(new THREE.BoxGeometry(20, 0.32, 16), waterMat);
      pool.position.set(px, 1.62, 28);
      const coping = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.42, 17.6), travertineMat);
      coping.position.set(px, 1.48, 28);
      ex.add(coping, pool);
    });

    // 2. Sweeping Cantilevered Roof Canopy & Open Glazed Curtain Walls
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(52, 54, 1.6, 48),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.28 })
    );
    canopy.scale.set(1.0, 1.0, 0.56);
    canopy.position.set(0, 22.5, -8);
    canopy.castShadow = true;
    ex.add(canopy);

    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 20.0, 12), steelMat);
      col.position.set(Math.cos(angle) * 46, 12.0, Math.sin(angle) * 24 - 8);
      col.castShadow = true;
      ex.add(col);
    }

    // Glazed Side & Rear Enclosure (front stays open/glazed so interior galleries are clearly visible)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(92, 18, 0.6), glassMat);
    backWall.position.set(0, 11.8, -33);
    [-46, 46].forEach((wx) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 18, 48), glassMat);
      sideWall.position.set(wx, 11.8, -9);
      ex.add(sideWall);
    });
    ex.add(backWall);

    // 3. Visible Interior Reception Desk, Corridors & 3 Project Gallery Display Bays
    const reception = new THREE.Mesh(
      new THREE.BoxGeometry(14, 1.4, 4.2),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
    );
    reception.position.set(0, 3.5, 10);
    const receptionStrip = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.25, 4.3), goldMat);
    receptionStrip.position.set(0, 4.1, 10);
    ex.add(reception, receptionStrip);

    const galleryConfigs = [
      { x: -30, z: -12, title: 'PROJECT GALLERY 01', sub: 'AI & ML SYSTEMS' },
      { x: 0, z: -20, title: 'PROJECT GALLERY 02', sub: 'FEATURED SHOWCASE' },
      { x: 30, z: -12, title: 'PROJECT GALLERY 03', sub: 'VISION & GEN-AI' },
    ];
    galleryConfigs.forEach((gc) => {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(18, 0.5, 12), travertineMat);
      plinth.position.set(gc.x, 3.05, gc.z);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(14, 7.2, 0.8), steelMat);
      frame.position.set(gc.x, 7.2, gc.z - 4.2);
      frame.castShadow = true;
      const screenTex = createDisplayScreenTexture(gc.title, gc.sub);
      this.textures.push(screenTex);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(13.0, 6.2),
        new THREE.MeshStandardMaterial({
          map: screenTex,
          emissiveMap: screenTex,
          emissive: '#ffffff',
          emissiveIntensity: 0.45,
          roughness: 0.25,
        })
      );
      screen.position.set(gc.x, 7.2, gc.z - 3.75);
      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 1.6), steelMat);
      kiosk.position.set(gc.x, 3.9, gc.z + 2.5);
      ex.add(plinth, frame, screen, kiosk);
    });

    // 4. Central 44m Innovation Spire Crown
    const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 18, 24), glassMat);
    spireBase.position.set(0, 31.5, -8);
    const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 1.2, 24), goldMat);
    crownRing.position.set(0, 40.8, -8);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.65, 10, 10), steelMat);
    mast.position.set(0, 45.5, -8);
    ex.add(spireBase, crownRing, mast);

    // 5. Prominent Architectural Sign ("PROJECTS · EXHIBITION CENTRE")
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 768;
    signCanvas.height = 240;
    const ctx = signCanvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 768, 240);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 744, 216);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INNOVATION ISLAND · SHOWCASE', 384, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('PROJECT EXHIBITION', 384, 158);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(signTex);

    const signGroup = new THREE.Group();
    signGroup.position.set(0, 0.6, 50);
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(15, 2.2, 1.1), travertineMat);
    sBase.position.y = 1.1;
    const sFrame = new THREE.Mesh(new THREE.BoxGeometry(13.2, 3.8, 0.65), steelMat);
    sFrame.position.y = 3.7;
    const sFace = new THREE.Mesh(
      new THREE.PlaneGeometry(12.4, 3.2),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.3 })
    );
    sFace.position.set(0, 3.7, 0.35);
    signGroup.add(sBase, sFrame, sFace);
    ex.add(signGroup);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(66, 68.8, 64),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.65;
    ex.add(ring);
    this.pavilionRing = ring;

    for (let x = -52; x <= 52; x += 26) {
      if (Math.abs(x) > 12) {
        ex.add(
          normalizeAndPlaceGLB(lib.palm, { targetHeight: 14.0, position: [x, 1.5, 41] }),
          normalizeAndPlaceGLB(lib.light2, { targetHeight: 7.0, position: [x - 5, 1.5, 42] }),
          normalizeAndPlaceGLB(lib.bench, { targetHeight: 1.35, position: [x + 4, 2.8, 15] })
        );
      }
      ex.add(normalizeAndPlaceGLB(lib.flowers, { targetHeight: 1.3, position: [x, 2.8, 20] }));
    }

    if (this.engine.physics?.ready) {
      const { RAPIER, world } = this.engine.physics;
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(EXHIBITION_SITE.x, EXHIBITION_SITE.y + 10, EXHIBITION_SITE.z - 8)
      );
      world.createCollider(RAPIER.ColliderDesc.cuboid(44, 12, 24), body);
      this.physicsBodies.push(body);
    }

    ex.traverse((obj) => {
      if (obj.isMesh && obj !== ring) {
        obj.userData.landmarkId = 'innovation-island';
        this.clickableMeshes.push(obj);
      }
    });
    this.buildingObstacles.push({ x: EXHIBITION_SITE.x, z: EXHIBITION_SITE.z - 8, radius: 52, maxY: EXHIBITION_SITE.y + 42 });

    this.group.add(ex);
  }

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

    // 1. AIRPORT (AIRPORT_SITE: -340, 8.5, -55)
    const ap = new THREE.Group();
    const apY = sampleProjectsWorldHeight(AIRPORT_SITE.x, AIRPORT_SITE.z);
    ap.position.set(AIRPORT_SITE.x, apY, AIRPORT_SITE.z);
    const runway = new THREE.Mesh(new THREE.BoxGeometry(235, 0.45, 26), asphaltMat);
    runway.position.set(0, 0.22, -24);
    runway.receiveShadow = true;
    const taxiway = new THREE.Mesh(new THREE.BoxGeometry(200, 0.4, 10), asphaltMat);
    taxiway.position.set(0, 0.2, -2);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(96, 0.42, 34), concreteMat);
    apron.position.set(0, 0.21, 16);
    apron.receiveShadow = true;
    ap.add(runway, taxiway, apron);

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

    const apTerm = new THREE.Mesh(new THREE.BoxGeometry(58, 9.5, 16), glassMat);
    apTerm.position.set(-8, 5.0, 44);
    apTerm.castShadow = true;
    const apRoof = new THREE.Mesh(new THREE.BoxGeometry(64, 1.2, 20), concreteMat);
    apRoof.position.set(-8, 10.2, 44);
    const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 22, 12), concreteMat);
    atcShaft.position.set(34, 11.2, 42);
    const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 4.0, 4.2, 12), glassMat);
    atcCab.position.set(34, 23.8, 42);
    const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.6, 12), steelMat);
    atcRoof.position.set(34, 26.1, 42);
    ap.add(
      apTerm,
      apRoof,
      atcShaft,
      atcCab,
      atcRoof,
      normalizeAndPlaceGLB(lib.a380, { targetHeight: 13.5, position: [-10, 0.45, 5], rotationY: 0.92 }),
      normalizeAndPlaceGLB(lib.car, { targetHeight: 1.5, position: [-42, 0.45, 48], rotationY: 0.2 })
    );
    this.group.add(ap);

    // 2. HELIPAD (HELIPAD_SITE: 325, 14.0, -35)
    const hp = new THREE.Group();
    const hpY = sampleProjectsWorldHeight(HELIPAD_SITE.x, HELIPAD_SITE.z);
    hp.position.set(HELIPAD_SITE.x, hpY, HELIPAD_SITE.z);
    const padBase = new THREE.Mesh(new THREE.CylinderGeometry(16, 17.5, 1.0, 24), concreteMat);
    padBase.position.y = 0.5;
    const padRing = new THREE.Mesh(new THREE.RingGeometry(11.5, 12.6, 32), stripeYellow);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 1.04;
    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 9.5), stripeYellow);
    hLeft.position.set(-3.2, 1.04, 0);
    const hRight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 9.5), stripeYellow);
    hRight.position.set(3.2, 1.04, 0);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 1.5), stripeYellow);
    hBar.position.set(0, 1.04, 0);
    const heliOps = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 10), concreteMat);
    heliOps.position.set(-20, 2.8, 12);
    const heliOpsGlass = new THREE.Mesh(new THREE.BoxGeometry(14.2, 2.4, 7), glassMat);
    heliOpsGlass.position.set(-20, 3.2, 12);
    hp.add(
      padBase,
      padRing,
      hLeft,
      hRight,
      hBar,
      heliOps,
      heliOpsGlass,
      normalizeAndPlaceGLB(lib.heli, { targetHeight: 4.2, position: [0, 1.02, 0], rotationY: -0.6 })
    );
    this.group.add(hp);

    // 3. BUS TERMINAL (BUS_TERMINAL_SITE: 150, 8.5, 188)
    const bt = new THREE.Group();
    const btY = sampleProjectsWorldHeight(BUS_TERMINAL_SITE.x, BUS_TERMINAL_SITE.z);
    bt.position.set(BUS_TERMINAL_SITE.x, btY, BUS_TERMINAL_SITE.z);
    const btApron = new THREE.Mesh(new THREE.BoxGeometry(44, 0.4, 38), asphaltMat);
    btApron.position.y = 0.2;
    const btConcourse = new THREE.Mesh(new THREE.BoxGeometry(36, 5.8, 10), glassMat);
    btConcourse.position.set(0, 3.1, -12);
    const btCanopy = new THREE.Mesh(new THREE.BoxGeometry(40, 0.7, 18), steelMat);
    btCanopy.position.set(0, 6.4, -7);
    bt.add(btApron, btConcourse, btCanopy);
    for (let bx = -15; bx <= 15; bx += 6) {
      const bayLine = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 11), stripeYellow);
      bayLine.position.set(bx, 0.43, 2);
      bt.add(bayLine);
    }
    bt.add(
      normalizeAndPlaceGLB(lib.bus, { targetHeight: 3.6, position: [-9, 0.4, 3], rotationY: 0 }),
      normalizeAndPlaceGLB(lib.bus, { targetHeight: 3.6, position: [9, 0.4, 3], rotationY: 0 })
    );
    this.group.add(bt);

    // 4. RAILWAY STATION (RAIL_STATION_SITE: -100, 8.5, 85)
    const rs = new THREE.Group();
    const rsY = sampleProjectsWorldHeight(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z);
    rs.position.set(RAIL_STATION_SITE.x, rsY, RAIL_STATION_SITE.z);
    [-6.5, 6.5].forEach((px) => {
      const platform = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.35, 58), concreteMat);
      platform.position.set(px, 0.68, 0);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 54), steelMat);
      canopy.position.set(px, 5.4, 0);
      rs.add(platform, canopy);
    });
    const stationHall = new THREE.Mesh(new THREE.BoxGeometry(12, 8.5, 24), glassMat);
    stationHall.position.set(14, 4.3, 0);
    const footbridge = new THREE.Mesh(new THREE.BoxGeometry(22, 2.8, 4.2), concreteMat);
    footbridge.position.set(0, 6.8, 12);
    rs.add(stationHall, footbridge);
    this.group.add(rs);

    // 5. MULTI-LEVEL CAR PARKING GARAGE (56, 174)
    if (!this.planner || this.planner.placeValidated(56, 174, 15, 13, 'proj-parking')) {
      const pg = new THREE.Group();
      const pgY = sampleProjectsWorldHeight(56, 174);
      pg.position.set(56, pgY, 174);
      for (let lvl = 0; lvl < 3; lvl += 1) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(26, 0.6, 22), concreteMat);
        deck.position.y = lvl * 4.2 + 0.3;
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

  _buildCentralInnovationDistrict(lib) {
    const city = new THREE.Group();
    const sapphireTex = createCurtainWallTexture({ glassTop: '#4c88c4', glassBottom: '#16314f', repeatX: 2, repeatY: 5 });
    const emeraldTex = createCurtainWallTexture({ glassTop: '#2f8f88', glassBottom: '#113c39', mullionHex: '#c7ae88', repeatX: 2, repeatY: 4 });
    const pearlTex = createCurtainWallTexture({ glassTop: '#7894b2', glassBottom: '#334155', mullionHex: '#e2e8f0', repeatX: 3, repeatY: 4 });
    const champagneTex = createCurtainWallTexture({ glassTop: '#8f7553', glassBottom: '#382c1d', mullionHex: '#e7d5b8', repeatX: 2, repeatY: 4 });
    this.textures.push(sapphireTex, emeraldTex, pearlTex, champagneTex);

    const makeGlassMat = (tex) =>
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.12, metalness: 0.45, clearcoat: 0.85, envMapIntensity: 1.35 });
    const silverTrim = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3, metalness: 0.55 });
    const bronzeTrim = new THREE.MeshStandardMaterial({ color: '#b49a78', roughness: 0.32, metalness: 0.55 });
    const darkTrim = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.6 });
    const podiumLight = new THREE.MeshStandardMaterial({ color: '#d6d3cd', roughness: 0.55, metalness: 0.1 });

    const skyConfigs = [
      { x: -24, z: 62, hw: 15, hd: 12, rot: 0.15, build: () => createCurvedGlassTower({ radiusX: 13.5, radiusZ: 10, height: 92, glassMat: makeGlassMat(sapphireTex), trimMat: silverTrim, podiumMat: podiumLight }) },
      { x: 42, z: 62, hw: 13, hd: 13, rot: -0.2, build: () => createCrystallineSpireTower({ width: 23, height: 98, glassMat: makeGlassMat(pearlTex), trimMat: darkTrim, podiumMat: podiumLight }) },
      { x: 78, z: 66, hw: 15, hd: 12, rot: 0.08, build: () => createTwinSkybridgeTower({ span: 22, height: 76, glassMat: makeGlassMat(emeraldTex), trimMat: bronzeTrim, podiumMat: podiumLight }) },
      { x: 78, z: 168, hw: 13, hd: 12, rot: -0.1, build: () => createTerracedGardenTower({ width: 22, depth: 20, height: 68, glassMat: makeGlassMat(champagneTex), trimMat: bronzeTrim, podiumMat: podiumLight }) },
      { x: -34, z: 162, hw: 13, hd: 12, rot: 0.25, build: () => createTerracedGardenTower({ width: 22, depth: 20, height: 62, glassMat: makeGlassMat(pearlTex), trimMat: silverTrim, podiumMat: podiumLight }) },
      { x: 38, z: 166, hw: 13, hd: 10, rot: -0.15, build: () => createCurvedGlassTower({ radiusX: 11.5, radiusZ: 8.8, height: 70, glassMat: makeGlassMat(emeraldTex), trimMat: bronzeTrim, podiumMat: podiumLight }) },
    ];

    skyConfigs.forEach((cfg, idx) => {
      if (this.planner && !this.planner.placeValidated(cfg.x, cfg.z, cfg.hw, cfg.hd, `proj-sky-${idx}`)) return;
      const y = sampleProjectsWorldHeight(cfg.x, cfg.z);
      const tower = cfg.build();
      tower.position.set(cfg.x, y, cfg.z);
      tower.rotation.y = cfg.rot;
      city.add(tower);
      this.buildingObstacles.push({ x: cfg.x, z: cfg.z, radius: Math.max(cfg.hw, cfg.hd) + 2, maxY: y + 95 });
    });

    const cityBuildings = [
      { model: lib.story6, h: 32, x: -50, z: 58, ry: 0, hw: 10, hd: 10 },
      { model: lib.bldg1, h: 25, x: -46, z: 96, ry: Math.PI, hw: 11, hd: 11 },
      { model: lib.story4, h: 22, x: -20, z: 104, ry: Math.PI * 0.5, hw: 10, hd: 10 },
      { model: lib.bldg2, h: 26, x: 46, z: 104, ry: 0, hw: 11, hd: 11 },
      { model: lib.bldg3, h: 24, x: 76, z: 106, ry: -Math.PI * 0.5, hw: 11, hd: 11 },
      { model: lib.story4, h: 20, x: 64, z: 62, ry: Math.PI, hw: 10, hd: 10 },
      { model: lib.story6, h: 28, x: -52, z: 168, ry: 0, hw: 10, hd: 10 },
      { model: lib.story2Bal, h: 14, x: -50, z: 206, ry: Math.PI, hw: 9, hd: 9 },
      { model: lib.bldg3, h: 23, x: -20, z: 204, ry: 0, hw: 11, hd: 11 },
      { model: lib.story2Col, h: 13.5, x: 36, z: 206, ry: 0, hw: 9, hd: 9 },
      { model: lib.story1Sign, h: 9.5, x: 58, z: 212, ry: 0, hw: 9, hd: 9 },
      { model: lib.story2Sign, h: 13, x: 80, z: 206, ry: Math.PI, hw: 9, hd: 9 },
    ];

    cityBuildings.forEach((b, idx) => {
      if (this.planner && !this.planner.placeValidated(b.x, b.z, b.hw, b.hd, `proj-cbd-${idx}`)) return;
      const y = sampleProjectsWorldHeight(b.x, b.z);
      city.add(normalizeAndPlaceGLB(b.model, { targetHeight: b.h, position: [b.x, y, b.z], rotationY: b.ry }));
      this.buildingObstacles.push({ x: b.x, z: b.z, radius: Math.max(b.hw, b.hd), maxY: y + b.h });
    });

    [-55, -25, 35, 78].forEach((x) => {
      [123, 148, 234].forEach((z) => {
        if (this.planner && !this.planner.canPlaceFootprint(x, z, 2.2, 2.2)) return;
        const y = sampleProjectsWorldHeight(x, z);
        city.add(
          normalizeAndPlaceGLB(lib.tree1, { targetHeight: 8.5, position: [x, y, z] }),
          normalizeAndPlaceGLB(lib.light2, { targetHeight: 6.5, position: [x + 5, y, z] })
        );
      });
    });

    this.group.add(city);
  }

  _buildResearchAndCommercialDistricts(lib) {
    const east = new THREE.Group();

    // 1. Computer Vision & Intelligent Systems Lab (x = 236, z = 78)
    if (!this.planner || this.planner.placeValidated(236, 78, 22, 18, 'proj-cv-lab')) {
      const hy = sampleProjectsWorldHeight(236, 78);
      const lab = new THREE.Group();
      lab.position.set(236, hy, 78);
      const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
      const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.5 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: '#38bdf8', roughness: 0.08, transparent: true, opacity: 0.68 });

      const wingA = new THREE.Mesh(new THREE.BoxGeometry(36, 15, 16), whiteMat);
      wingA.position.y = 7.5;
      wingA.castShadow = true;
      const wingB = new THREE.Mesh(new THREE.BoxGeometry(16, 13, 28), glassMat);
      wingB.position.y = 6.5;
      const roofArray = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, 10), darkMat);
      roofArray.position.y = 15.3;
      lab.add(wingA, wingB, roofArray);
      east.add(lab);
    }

    // 2. Software Development & Innovation Campus (x = 236, z = 188)
    if (!this.planner || this.planner.placeValidated(236, 188, 22, 20, 'proj-dev-campus')) {
      const sy = sampleProjectsWorldHeight(236, 188);
      const campus = new THREE.Group();
      campus.position.set(236, sy, 188);
      const plaza = new THREE.Mesh(
        new THREE.BoxGeometry(28, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.75 })
      );
      plaza.position.set(0, 0.14, 10);
      campus.add(
        plaza,
        normalizeAndPlaceGLB(lib.story4, { targetHeight: 16, position: [-8, 0, -9], rotationY: 0 }),
        normalizeAndPlaceGLB(lib.story3, { targetHeight: 13, position: [12, 0, -9], rotationY: 0 })
      );
      east.add(campus);
    }

    // 3. AI/ML Research Complex, Commercial Shops & Cafes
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
      if (this.planner && !this.planner.placeValidated(b.x, b.z, b.hw, b.hd, `proj-east-${idx}`)) return;
      const y = sampleProjectsWorldHeight(b.x, b.z);
      east.add(normalizeAndPlaceGLB(b.model, { targetHeight: b.h, position: [b.x, y, b.z], rotationY: b.ry }));
    });

    if (!this.planner || this.planner.placeValidated(152, 224, 18, 10, 'proj-civic-park')) {
      const py = sampleProjectsWorldHeight(152, 224);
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

  _buildWestCommercialAndResidential(lib) {
    const res = new THREE.Group();
    const residences = [
      { model: lib.story4, h: 18.5, x: -172, z: 96, ry: 0.1, hw: 10, hd: 10 },
      { model: lib.story3, h: 14.5, x: -218, z: 96, ry: -0.1, hw: 9, hd: 9 },
      { model: lib.story4, h: 18.5, x: -242, z: 96, ry: 0.2, hw: 10, hd: 10 },
      { model: lib.story3, h: 14.5, x: -294, z: 96, ry: 0.2, hw: 9, hd: 9 },
      { model: lib.house1, h: 9.5, x: -350, z: 98, ry: 0.3, hw: 8, hd: 8 },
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
      if (this.planner && !this.planner.placeValidated(r.x, r.z, r.hw, r.hd, `proj-res-${idx}`)) return;
      const y = sampleProjectsWorldHeight(r.x, r.z);
      res.add(
        normalizeAndPlaceGLB(r.model, { targetHeight: r.h, position: [r.x, y, r.z], rotationY: r.ry }),
        normalizeAndPlaceGLB(lib.palm, { targetHeight: 11.0, position: [r.x + 7.5, y, r.z + 5] }),
        normalizeAndPlaceGLB(lib.bush, { targetHeight: 1.7, position: [r.x - 5.5, y, r.z + 6] })
      );
    });

    if (!this.planner || this.planner.placeValidated(-230, 182, 12, 8, 'proj-res-pool')) {
      const gardenY = sampleProjectsWorldHeight(-230, 182);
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

  _buildWaterfrontAndMarina(lib) {
    const harbour = new THREE.Group();
    harbour.position.set(HARBOUR_SITE.x, HARBOUR_SITE.y, HARBOUR_SITE.z);

    const graniteTex = createStonePavingTexture({ baseHex: '#c9c2b6', groutHex: '#847d72', accentHex: '#ded7cb', repeatX: 16, repeatY: 4 });
    this.textures.push(graniteTex);

    const quayMat = new THREE.MeshStandardMaterial({ map: graniteTex, roughness: 0.72, metalness: 0.06 });
    const seawallMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.78 });
    const woodDeckMat = new THREE.MeshStandardMaterial({ color: '#9c6e44', roughness: 0.66 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.65 });
    const railGlassMat = new THREE.MeshPhysicalMaterial({ color: '#bae6fd', roughness: 0.08, transparent: true, opacity: 0.45 });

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
        normalizeAndPlaceGLB(lib.chair, { targetHeight: 0.9, position: [b.x - 2.6, 3.7, -12], rotationY: -1.4 })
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

    [-68, 0, 68].forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.7, 74), woodDeckMat);
      pier.position.set(px, 1.3, 35);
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

    [
      { x: -80, z: 22, ry: 0.15, len: 16 },
      { x: -56, z: 32, ry: -0.1, len: 15 },
      { x: -13, z: 24, ry: 0.08, len: 18 },
      { x: 13, z: 36, ry: -0.12, len: 16 },
      { x: 56, z: 26, ry: 0.1, len: 17 },
      { x: 80, z: 42, ry: -0.08, len: 15 },
    ].forEach((ys) => {
      const yacht = createModernMotorYacht(ys.len);
      yacht.position.set(ys.x, -0.35, ys.z);
      yacht.rotation.y = ys.ry;
      harbour.add(yacht);
    });

    harbour.add(
      normalizeAndPlaceGLB(lib.sail, { targetHeight: 13.5, position: [-82, -0.3, 52], rotationY: 0.2 }),
      normalizeAndPlaceGLB(lib.sail, { targetHeight: 12.8, position: [74, -0.3, 54], rotationY: -0.25 })
    );

    const cruisePier = new THREE.Mesh(new THREE.BoxGeometry(16, 2.6, 82), quayMat);
    cruisePier.position.set(-124, 1.4, 38);
    const ferryTerminal = new THREE.Mesh(
      new THREE.BoxGeometry(18, 7.5, 22),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42 })
    );
    ferryTerminal.position.set(-124, 6.2, -10);
    const ferryRoof = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.9, 25),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.5 })
    );
    ferryRoof.position.set(-124, 10.3, -10);
    harbour.add(
      cruisePier,
      ferryTerminal,
      ferryRoof,
      normalizeAndPlaceGLB(lib.cruise, { targetHeight: 18.0, position: [-146, -0.6, 52], rotationY: 0.04 })
    );

    this.group.add(harbour);
  }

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
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.8, 22, 24), whiteMat);
    tower.position.y = 15.6;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(3.65, 4.05, 3.8, 24), navyMat);
    band1.position.y = 14.0;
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
      new THREE.MeshBasicMaterial({ color: '#fef9c3', transparent: true, opacity: 0.08, depthWrite: false, side: THREE.FrontSide })
    );
    beamCone.rotation.x = Math.PI / 2;
    beamCone.position.z = 32.5;
    beamPivot.add(beamCone);
    this.lighthouseBeam = beamPivot;

    lh.add(plaza, bastion, tower, band1, gallery, lantern, dome, beamPivot);
    lh.add(
      normalizeAndPlaceGLB(lib.house1, { targetHeight: 9.0, position: [-15, 0, -5], rotationY: 0.55 }),
      normalizeAndPlaceGLB(lib.palm, { targetHeight: 11.0, position: [12, 0.8, 10] })
    );
    this.group.add(lh);
  }

  update(delta) {
    if (this.lighthouseBeam) {
      this.lighthouseBeam.rotation.y += delta * 0.72;
    }
  }

  setLandmarkHighlight(active) {
    if (this.pavilionRing) {
      this.pavilionRing.material.opacity = active ? 0.88 : 0.0;
    }
  }

  destroy() {
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
    if (this.engine.physics?.ready) {
      this.physicsBodies.forEach((b) => this.engine.physics.world.removeRigidBody(b));
    }
    this.physicsBodies = [];
  }
}
