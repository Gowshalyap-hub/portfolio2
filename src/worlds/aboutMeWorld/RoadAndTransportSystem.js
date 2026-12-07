import * as THREE from 'three';
import {
  AIRPORT_SITE,
  HARBOUR_SITE,
  HELIPAD_SITE,
  LIGHTHOUSE_SITE,
  RAIL_STATION_SITE,
  sampleRiverCenterX,
  sampleWorldHeight,
} from './TerrainAndForest';

function createRoadAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#252e3d';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i += 1) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.abs(x) * 512, Math.abs(y) * 512, 2, 2);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(20, 0, 10, 512);
  ctx.fillRect(482, 0, 10, 512);

  ctx.fillStyle = '#fbbf24';
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(251, y, 10, 54);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function sampleRoadSurfaceY(x, z, bridges = []) {
  const baseY = Math.max(sampleWorldHeight(x, z), 2.2);
  let y = baseY;
  for (let b = 0; b < bridges.length; b += 1) {
    const br = bridges[b];
    const dz = Math.abs(z - br.z);
    if (dz > 16) continue;
    // Use longitudinal distance along the bridge axis so cross-section stays level across road width
    const d = Math.abs(x - br.x);
    const flatR = br.flatRadius ?? 11;
    const rampR = br.rampRadius ?? 15;
    if (d < flatR + rampR) {
      const t = 1 - Math.max(0, Math.min(1, (d - flatR) / rampR));
      const smooth = t * t * (3 - 2 * t);
      const targetY = Math.max(baseY, br.y);
      y = Math.max(y, THREE.MathUtils.lerp(baseY, targetY, smooth));
    }
  }
  return y;
}

function buildTerrainRibbon(curve, width, segments = 120, yOffset = 0.36, uvRepeat = 28, bridges = []) {
  const pts = curve.getSpacedPoints(segments);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const t = i / (pts.length - 1);
    const tan = curve.getTangent(t).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x);
    const l = p.clone().addScaledVector(right, -width * 0.5);
    const r = p.clone().addScaledVector(right, width * 0.5);

    const yC = sampleRoadSurfaceY(p.x, p.z, bridges) + yOffset;
    const yL = sampleRoadSurfaceY(l.x, l.z, bridges) + yOffset;
    const yR = sampleRoadSurfaceY(r.x, r.z, bridges) + yOffset;

    positions.push(l.x, yL, l.z, r.x, yR, r.z);
    uvs.push(0, t * uvRepeat, 1, t * uvRepeat);
    if (i < pts.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds contoured structural bridge girders & side parapet barriers along the exact
 * elevated spans of a road curve so there are zero flat overlapping box decks.
 */
function buildContouredBridgeStructures(curve, width, segments, bridges) {
  const group = new THREE.Group();
  if (!bridges.length) return group;

  const girderMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
  const pts = curve.getSpacedPoints(segments);

  bridges.forEach((br) => {
    const flatR = br.flatRadius ?? 11;
    const rampR = br.rampRadius ?? 15;
    const spanR = flatR + rampR * 0.72;

    // Collect contiguous curve samples inside this bridge span
    const spanPts = [];
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      if (Math.hypot(p.x - br.x, p.z - br.z) <= spanR) {
        const t = i / (pts.length - 1);
        const tan = curve.getTangent(t).setY(0).normalize();
        const right = new THREE.Vector3(-tan.z, 0, tan.x);
        const yTop = sampleRoadSurfaceY(p.x, p.z, bridges) + 0.16;
        spanPts.push({ p, right, yTop });
      }
    }
    if (spanPts.length < 2) return;

    // Extrude contoured girder soffit + left/right concrete guardrails
    const buildBoxStrip = (offsetCenter, halfW, bottomOff, topOff, mat) => {
      const pos = [];
      const idx = [];
      for (let i = 0; i < spanPts.length; i += 1) {
        const { p, right, yTop } = spanPts[i];
        const l = p.clone().addScaledVector(right, offsetCenter - halfW);
        const r = p.clone().addScaledVector(right, offsetCenter + halfW);
        const yL = sampleRoadSurfaceY(l.x, l.z, bridges) + 0.12;
        const yR = sampleRoadSurfaceY(r.x, r.z, bridges) + 0.12;
        // 4 vertices per slice: bottom-left, bottom-right, top-right, top-left
        pos.push(
          l.x, yL + bottomOff, l.z,
          r.x, yR + bottomOff, r.z,
          r.x, yR + topOff, r.z,
          l.x, yL + topOff, l.z
        );
        if (i < spanPts.length - 1) {
          const a = i * 4;
          const b = (i + 1) * 4;
          // Top face
          idx.push(a + 3, a + 2, b + 2, a + 3, b + 2, b + 3);
          // Bottom face
          idx.push(a, b + 1, a + 1, a, b, b + 1);
          // Left face
          idx.push(a, a + 3, b + 3, a, b + 3, b);
          // Right face
          idx.push(a + 1, b + 2, a + 2, a + 1, b + 1, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    // Girder soffit strictly below sidewalk/asphalt; guardrails cleanly along outer edges
    const halfDeck = width * 0.5 + 1.8;
    group.add(buildBoxStrip(0, halfDeck, -1.05, -0.22, girderMat));
    group.add(buildBoxStrip(-halfDeck + 0.24, 0.22, 0.0, 1.05, barrierMat));
    group.add(buildBoxStrip(halfDeck - 0.24, 0.22, 0.0, 1.05, barrierMat));
  });

  return group;
}

function createModernSedan(colorHex = '#e2e8f0') {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.26, metalness: 0.65 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.5 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 4.4), bodyMat);
  chassis.position.y = 0.58;
  chassis.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 2.3), cabinMat);
  cabin.position.set(0, 1.18, -0.15);
  cabin.castShadow = true;

  [
    [-0.95, 0.36, 1.35],
    [0.95, 0.36, 1.35],
    [-0.95, 0.36, -1.35],
    [0.95, 0.36, -1.35],
  ].forEach((wp) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14), tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(...wp);
    g.add(wheel);
  });

  g.add(chassis, cabin);
  return g;
}

/**
 * Connected Hong Kong Island-Inspired Road Network:
 * - Waterfront Promenade Avenue (z = 248)
 * - Midtown Cross Street (z = 135)
 * - Upper Foothill Avenue (z = 26) + Landmark Roundabout (0, 26)
 * - 3 North-South City Avenues (x = -75, +15, +105) + Residential Loop (x = -265..-155)
 * - 2 River Bridges, Mountain Tunnel Portal, Bus Stops, Parking Lots & Moving Traffic
 */
export default class RoadAndTransportSystem {
  constructor({ engine, planner = null }) {
    this.engine = engine;
    this.planner = planner;
    this.group = new THREE.Group();
    this.group.name = 'AboutMeCityRoadNetwork';
    this.trafficCurves = [];
    this.movingVehicles = [];
    this.bridges = [];
    this.textures = [];
  }

  async init(parentGroup) {
    const roadTex = createRoadAsphaltTexture();
    this.textures.push(roadTex);

    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.78,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.82 });

    // Compute exact River Bridges at z = 135 and z = 248 (clear above river water)
    [
      { bz: 135, flatRadius: 10, rampRadius: 14, minDeckY: 9.8 },
      { bz: 248, flatRadius: 12, rampRadius: 16, minDeckY: 6.8 },
    ].forEach(({ bz, flatRadius, rampRadius, minDeckY }) => {
      const rx = sampleRiverCenterX(bz);
      const by = Math.max(
        sampleWorldHeight(rx - 22, bz),
        sampleWorldHeight(rx + 22, bz),
        minDeckY
      );
      const br = { x: rx, y: by, z: bz, flatRadius, rampRadius };
      this.bridges.push(br);
      this._buildBridgePiers(br, 0);
    });

    // Concrete Road Overpasses spanning OVER the Railway Line (Midtown Ave & Foothill Ave)
    [
      { x: RAIL_STATION_SITE.x, z: 135, rotY: 0, flatRadius: 7.5, rampRadius: 12.5 },
      { x: -114, z: 30, rotY: -0.18, flatRadius: 7.5, rampRadius: 16.0 },
    ].forEach((ov) => {
      const oy = Math.max(sampleWorldHeight(ov.x, ov.z), 8.5) + 5.8;
      const br = { x: ov.x, y: oy, z: ov.z, flatRadius: ov.flatRadius, rampRadius: ov.rampRadius };
      this.bridges.push(br);
      this._buildBridgePiers(br, ov.rotY);
    });

    const addRoad = (points, width = 10.5, segs = 120, uvRep = 24, closed = false) => {
      this.planner?.registerCorridor(points, width * 0.5 + 4.8, 'road');
      const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.25);
      const sw = new THREE.Mesh(
        buildTerrainRibbon(curve, width + 3.6, segs, 0.18, uvRep, this.bridges),
        sidewalkMat
      );
      sw.receiveShadow = true;
      const rd = new THREE.Mesh(
        buildTerrainRibbon(curve, width, segs, 0.42, uvRep, this.bridges),
        roadMat
      );
      rd.receiveShadow = true;
      this.group.add(sw, rd, buildContouredBridgeStructures(curve, width, segs, this.bridges));
      return curve;
    };

    // 1. Waterfront Avenue (E-W along z = 248, Residential -> City -> Harbour)
    const waterfrontCurve = addRoad(
      [
        new THREE.Vector3(-275, 0, 248),
        new THREE.Vector3(-140, 0, 248),
        new THREE.Vector3(0, 0, 248),
        new THREE.Vector3(115, 0, 248),
        new THREE.Vector3(220, 0, 232),
      ],
      11.5,
      260,
      36
    );

    // 2. Midtown Avenue (E-W along z = 135, Residential -> City -> Resort -> Lighthouse Spur)
    const midtownCurve = addRoad(
      [
        new THREE.Vector3(-275, 0, 135),
        new THREE.Vector3(-150, 0, 135),
        new THREE.Vector3(0, 0, 135),
        new THREE.Vector3(120, 0, 135),
        new THREE.Vector3(245, 0, 135),
        new THREE.Vector3(385, 0, 142),
      ],
      10.5,
      260,
      36
    );

    // 3. Upper Foothill Avenue (E-W along z = 26 -> Landmark Roundabout -> Mountain Tunnel)
    addRoad(
      [
        new THREE.Vector3(-260, 0, 68),
        new THREE.Vector3(-125, 0, 32),
        new THREE.Vector3(0, 0, 26),
        new THREE.Vector3(125, 0, 28),
        new THREE.Vector3(195, 0, -68),
        new THREE.Vector3(195, 0, -145),
      ],
      9.8,
      120,
      30
    );

    // 4. North-South City Avenues & Residential Streets
    const nsAve1 = addRoad(
      [
        new THREE.Vector3(-75, 0, 28),
        new THREE.Vector3(-75, 0, 135),
        new THREE.Vector3(-75, 0, 248),
        new THREE.Vector3(-75, 0, 295),
      ],
      9.6,
      80,
      20
    );
    addRoad(
      [
        new THREE.Vector3(15, 0, 26),
        new THREE.Vector3(15, 0, 135),
        new THREE.Vector3(15, 0, 248),
        new THREE.Vector3(15, 0, 295),
      ],
      10.2,
      80,
      20
    );
    const nsAve3 = addRoad(
      [
        new THREE.Vector3(105, 0, 28),
        new THREE.Vector3(105, 0, 135),
        new THREE.Vector3(105, 0, 248),
        new THREE.Vector3(105, 0, 328),
      ],
      10.2,
      85,
      22
    );
    // Residential Neighbourhood North-South Street
    addRoad(
      [
        new THREE.Vector3(-265, 0, 68),
        new THREE.Vector3(-265, 0, 135),
        new THREE.Vector3(-265, 0, 248),
      ],
      8.2,
      60,
      16
    );
    addRoad(
      [
        new THREE.Vector3(-195, 0, 68),
        new THREE.Vector3(-195, 0, 135),
        new THREE.Vector3(-195, 0, 248),
      ],
      8.2,
      60,
      16
    );
    // West Residential Extension & Airport Access Road
    addRoad(
      [
        new THREE.Vector3(-325, 0, 68),
        new THREE.Vector3(-325, 0, 135),
        new THREE.Vector3(-325, 0, 238),
      ],
      8.2,
      60,
      16
    );
    addRoad(
      [
        new THREE.Vector3(AIRPORT_SITE.x - 8, 0, AIRPORT_SITE.z + 58),
        new THREE.Vector3(-325, 0, 68),
        new THREE.Vector3(-265, 0, 68),
      ],
      9.2,
      50,
      14
    );
    // East Commercial & Civic Avenues (x = 195, x = 275) + Helipad Access Road
    addRoad(
      [
        new THREE.Vector3(195, 0, 28),
        new THREE.Vector3(195, 0, 135),
        new THREE.Vector3(195, 0, 236),
      ],
      9.6,
      70,
      18
    );
    addRoad(
      [
        new THREE.Vector3(275, 0, 42),
        new THREE.Vector3(275, 0, 135),
        new THREE.Vector3(275, 0, 232),
      ],
      9.0,
      65,
      16
    );
    addRoad(
      [
        new THREE.Vector3(HELIPAD_SITE.x - 16, 0, HELIPAD_SITE.z + 12),
        new THREE.Vector3(275, 0, 42),
        new THREE.Vector3(195, 0, 28),
        new THREE.Vector3(125, 0, 28),
      ],
      8.8,
      65,
      16
    );

    // Scenic Island Railway Line (South City -> Central Rail Station -> North Foothill Curve)
    this._buildRailwayLine();

    // 5. Landmark Entrance Roundabout (0, y, 26)
    const rbY = sampleWorldHeight(0, 26) + 0.42;
    const rb = new THREE.Group();
    rb.position.set(0, rbY, 26);
    rb.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(17.5, 18.0, 0.3, 40),
        new THREE.MeshStandardMaterial({ color: '#252e3d', roughness: 0.78 })
      )
    );
    const rbIsland = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 8.0, 0.65, 32),
      new THREE.MeshStandardMaterial({ color: '#427c38', roughness: 0.88 })
    );
    rbIsland.position.y = 0.25;
    rb.add(rbIsland);
    this.group.add(rb);

    // 6. Mountain Tunnel Portal (x = 195, z = -148)
    const tunY = sampleWorldHeight(195, -148);
    const tunGroup = new THREE.Group();
    tunGroup.position.set(195, tunY, -148);
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 });
    const portal = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 8), concreteMat);
    portal.position.y = 4.5;
    portal.castShadow = true;
    const archVoid = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 6.5, 8.4),
      new THREE.MeshBasicMaterial({ color: '#090d16' })
    );
    archVoid.position.y = 3.2;
    tunGroup.add(portal, archVoid);
    this.group.add(tunGroup);

    // 7. Urban City-Block Paved Plazas, Crosswalks, Bus Shelters & Parking
    const cityBlockMat = new THREE.MeshStandardMaterial({ color: '#7c8b9e', roughness: 0.86, metalness: 0.04 });
    [
      { x: -30, z: 82, w: 72, d: 86 },
      { x: 60, z: 82, w: 72, d: 86 },
      { x: -30, z: 192, w: 72, d: 90 },
      { x: 60, z: 192, w: 72, d: 90 },
      { x: 150, z: 82, w: 68, d: 86 },
      { x: 150, z: 192, w: 68, d: 90 },
      { x: 235, z: 82, w: 62, d: 80 },
      { x: 235, z: 188, w: 62, d: 84 },
    ].forEach((blk) => {
      const by = Math.max(sampleWorldHeight(blk.x, blk.z), 2.5);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(blk.w, 0.45, blk.d), cityBlockMat);
      pad.position.set(blk.x, by - 0.05, blk.z);
      pad.receiveShadow = true;
      this.group.add(pad);
    });

    // Zebra Crosswalks at key intersections
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
    [
      [-75, 144],
      [15, 144],
      [105, 144],
      [195, 144],
      [15, 240],
      [105, 240],
      [195, 232],
      [-195, 144],
      [-265, 144],
    ].forEach(([cx, cz]) => {
      const cy = Math.max(sampleWorldHeight(cx, cz), 2.2) + 0.42;
      for (let s = -3.6; s <= 3.6; s += 1.44) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 3.4), stripeMat);
        stripe.position.set(cx + s, cy, cz);
        this.group.add(stripe);
      }
    });

    // Modern Glass Bus Shelters
    const shelterGlass = new THREE.MeshPhysicalMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.55, roughness: 0.1 });
    const shelterMetal = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.7 });
    [
      [-32, 142, 0],
      [62, 240, Math.PI],
    ].forEach(([bx, bz, rot]) => {
      const by = Math.max(sampleWorldHeight(bx, bz), 2.2) + 0.25;
      const sh = new THREE.Group();
      sh.position.set(bx, by, bz);
      sh.rotation.y = rot;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.18, 2.4), shelterMetal);
      roof.position.y = 2.8;
      const back = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 0.12), shelterGlass);
      back.position.set(0, 1.4, -1.0);
      sh.add(roof, back);
      this.group.add(sh);
    });

    // City Parking Areas
    [
      [-112, 185],
      [60, 185],
    ].forEach(([px, pz]) => {
      const py = sampleWorldHeight(px, pz) + 0.25;
      const lot = new THREE.Mesh(
        new THREE.BoxGeometry(24, 0.3, 18),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 })
      );
      lot.position.set(px, py, pz);
      lot.receiveShadow = true;
      this.group.add(lot);
      ['#3b82f6', '#f8fafc', '#ef4444'].forEach((col, i) => {
        const car = createModernSedan(col);
        car.position.set(px - 6 + i * 6, py + 0.15, pz - 3);
        this.group.add(car);
      });
    });

    // 8. Streetlights, Traffic Lights, Boulevard Palms & Moving Vehicles
    const [lightGltf, trafficGltf, stopGltf, ferrariGltf, busGltf, palmGltf] = await Promise.all([
      this.engine.resources.loadGLTF('rd-light', '/models/env/Streetlight_Double.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('rd-traffic', '/models/env/TrafficLight.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('rd-stop', '/models/env/Sign_Stop.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('rd-ferrari', '/models/car_ferrari.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('rd-bus', '/models/bus.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('rd-palm', '/models/env/PalmTree_1.glb', { preferOptimized: true }),
    ]);

    const placeGLB = (scene, pos, targetH, rotY = 0) => {
      const clone = scene.clone(true);
      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      box.getSize(size);
      const s = size.y > 0.001 ? targetH / size.y : 1;
      const w = new THREE.Group();
      w.position.set(...pos);
      w.rotation.y = rotY;
      clone.scale.setScalar(s);
      clone.position.set(
        -((box.min.x + box.max.x) * 0.5) * s,
        -box.min.y * s,
        -((box.min.z + box.max.z) * 0.5) * s
      );
      clone.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      w.add(clone);
      this.group.add(w);
    };

    // Streetlights along main avenues
    [-75, 15, 105].forEach((ax) => {
      for (let az = 50; az <= 265; az += 45) {
        const ay = Math.max(sampleWorldHeight(ax + 6.5, az), 2.2);
        placeGLB(lightGltf.scene, [ax + 6.5, ay, az], 6.4, 0);
      }
    });
    for (let wx = -220; wx <= 180; wx += 50) {
      const wy = Math.max(sampleWorldHeight(wx, 240), 2.2);
      placeGLB(lightGltf.scene, [wx, wy, 240], 6.4, Math.PI / 2);
      placeGLB(palmGltf.scene, [wx + 22, wy, 239], 10.5, wx * 0.1);
    }

    // Intersections: Traffic Lights & Stop Signs
    [
      [-68, 142],
      [22, 142],
      [112, 142],
      [22, 240],
      [112, 240],
    ].forEach(([ix, iz]) => {
      const iy = Math.max(sampleWorldHeight(ix, iz), 2.2);
      placeGLB(trafficGltf.scene, [ix, iy, iz], 5.6, 0.3);
      placeGLB(stopGltf.scene, [ix - 12, iy, iz + 12], 3.2, 0);
    });

    // Moving City Traffic (Ferrari + City Bus + 4 Sedans)
    this.trafficCurves = [waterfrontCurve, midtownCurve, nsAve1, nsAve3];

    const addVehicle = (mesh, curveIdx, offset, speed, lane) => {
      this.group.add(mesh);
      this.movingVehicles.push({ mesh, curveIdx, offset, speed, lane });
    };

    const normalizeVeh = (scene, targetH) => {
      const w = new THREE.Group();
      const c = scene.clone(true);
      c.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(c);
      const s = new THREE.Vector3();
      b.getSize(s);
      const sc = s.y > 0.001 ? targetH / s.y : 1;
      c.scale.setScalar(sc);
      c.position.set(
        -((b.min.x + b.max.x) * 0.5) * sc,
        -b.min.y * sc,
        -((b.min.z + b.max.z) * 0.5) * sc
      );
      c.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      w.add(c);
      return w;
    };

    addVehicle(normalizeVeh(ferrariGltf.scene, 1.45), 0, 0.15, 0.024, 2.3);
    addVehicle(normalizeVeh(busGltf.scene, 3.2), 1, 0.45, 0.016, -2.3);
    addVehicle(createModernSedan('#f8fafc'), 0, 0.65, -0.02, -2.3);
    addVehicle(createModernSedan('#0ea5e9'), 1, 0.18, 0.022, 2.3);
    addVehicle(createModernSedan('#1e293b'), 2, 0.3, 0.032, 2.1);
    addVehicle(createModernSedan('#eab308'), 3, 0.55, -0.028, -2.1);

    parentGroup.add(this.group);
  }

  _buildRailwayLine() {
    const railPts = [
      new THREE.Vector3(RAIL_STATION_SITE.x, 0, 218),
      new THREE.Vector3(RAIL_STATION_SITE.x, 0, 155),
      new THREE.Vector3(RAIL_STATION_SITE.x, 0, RAIL_STATION_SITE.z),
      new THREE.Vector3(RAIL_STATION_SITE.x, 0, 42),
      new THREE.Vector3(-114, 0, 12),
      new THREE.Vector3(-122, 0, -45),
      new THREE.Vector3(-122, 0, -108),
      new THREE.Vector3(-122, 0, -148),
      new THREE.Vector3(-122, 0, -172),
    ];
    this.planner?.registerCorridor(railPts, 9.5, 'railway');

    const curve = new THREE.CatmullRomCurve3(railPts, false, 'catmullrom', 0.25);
    const ballastMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.92 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.28, metalness: 0.85 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.85 });

    // Railway passes cleanly UNDERNEATH road overpasses (no bridge lift applied to tracks)
    const ballast = new THREE.Mesh(buildTerrainRibbon(curve, 5.2, 150, 0.28, 34, []), ballastMat);
    ballast.receiveShadow = true;
    this.group.add(ballast);

    // Mountain Railway Tunnel Portal at (-122, -148)
    const tunX = -122;
    const tunZ = -148;
    const tunY = Math.max(sampleWorldHeight(tunX, tunZ), 9.0);
    const railTun = new THREE.Group();
    railTun.position.set(tunX, tunY, tunZ);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.65 });
    const portalWall = new THREE.Mesh(new THREE.BoxGeometry(15, 11, 8), stoneMat);
    portalWall.position.y = 5.2;
    portalWall.castShadow = true;
    const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.4, 8.8), trimMat);
    portalHeader.position.y = 10.9;
    const tunnelBore = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 6.4, 8.6),
      new THREE.MeshBasicMaterial({ color: '#090d16' })
    );
    tunnelBore.position.y = 3.2;
    [-9.5, 9.5].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.0, 12), stoneMat);
      wing.position.set(wx, 3.2, 5.0);
      wing.castShadow = true;
      railTun.add(wing);
    });
    railTun.add(portalWall, portalHeader, tunnelBore);
    this.group.add(railTun);

    // Twin steel rails & sleepers along the curve
    const sleeperGeo = new THREE.BoxGeometry(3.4, 0.16, 0.34);
    const sleeperCount = 110;
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    const dummy = new THREE.Object3D();

    const leftPts = [];
    const rightPts = [];
    for (let i = 0; i < sleeperCount; i += 1) {
      const t = i / (sleeperCount - 1);
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      const y = Math.max(sampleWorldHeight(pt.x, pt.z), 2.5) + 0.38;

      dummy.position.set(pt.x, y, pt.z);
      dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);

      leftPts.push(pt.clone().addScaledVector(right, -0.95).setY(y + 0.14));
      rightPts.push(pt.clone().addScaledVector(right, 0.95).setY(y + 0.14));
    }
    sleepers.instanceMatrix.needsUpdate = true;
    this.group.add(sleepers);

    [leftPts, rightPts].forEach((pts) => {
      const railCurve = new THREE.CatmullRomCurve3(pts);
      const railGeo = new THREE.TubeGeometry(railCurve, 110, 0.09, 6, false);
      this.group.add(new THREE.Mesh(railGeo, steelMat));
    });

    // Sleek 3-Car Passenger Train positioned at the Central Railway Station platform
    const trainGroup = new THREE.Group();
    const stY = Math.max(sampleWorldHeight(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z), 8.5) + 0.55;
    trainGroup.position.set(RAIL_STATION_SITE.x, stY, RAIL_STATION_SITE.z);
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.3, metalness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.5 });

    [-16, 0, 16].forEach((cz, idx) => {
      const car = new THREE.Group();
      car.position.z = cz;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.2, 14.2), bodyMat);
      hull.position.y = 1.9;
      hull.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.55, 14.24), stripeMat);
      band.position.y = 1.25;
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.14, 1.0, 12.6), glassMat);
      win.position.y = 2.35;
      car.add(hull, band, win);
      if (idx === 0 || idx === 2) {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.2, 4), bodyMat);
        nose.rotation.y = Math.PI / 4;
        nose.rotation.x = idx === 2 ? Math.PI / 2 : -Math.PI / 2;
        nose.position.set(0, 1.6, idx === 2 ? 8.6 : -8.6);
        car.add(nose);
      }
      trainGroup.add(car);
    });
    this.group.add(trainGroup);
  }

  _buildBridgePiers(br, rotY = 0) {
    const bg = new THREE.Group();
    bg.position.set(br.x, 0, br.z);
    bg.rotation.y = rotY;
    const pierMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78 });
    const pierOffset = br.flatRadius + 2.0;

    [-pierOffset, pierOffset].forEach((xOff) => {
      const wx = br.x + Math.cos(rotY) * xOff;
      const wz = br.z - Math.sin(rotY) * xOff;
      const groundY = sampleWorldHeight(wx, wz) - 2.0;
      const topY = sampleRoadSurfaceY(wx, wz, this.bridges) - 0.85;
      const pierH = Math.max(2.0, topY - groundY);

      [-4.2, 4.2].forEach((zOff) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, pierH, 2.0), pierMat);
        pier.position.set(xOff, groundY + pierH * 0.5, zOff);
        pier.castShadow = true;
        pier.receiveShadow = true;
        bg.add(pier);
      });

      // Cross-cap beam supporting the girder soffit
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 11.4), pierMat);
      cap.position.set(xOff, topY - 0.15, 0);
      cap.castShadow = true;
      bg.add(cap);
    });
    this.group.add(bg);
  }

  update(delta, elapsed) {
    if (this.trafficCurves.length === 0) return;
    for (let i = 0; i < this.movingVehicles.length; i += 1) {
      const v = this.movingVehicles[i];
      const curve = this.trafficCurves[v.curveIdx];
      // Ping-pong along open avenue curves
      const raw = (elapsed * Math.abs(v.speed) + v.offset) % 2;
      const forward = raw <= 1;
      const t = forward ? raw : 2 - raw;
      const clampedT = Math.max(0.02, Math.min(0.98, t));

      const pt = curve.getPointAt(clampedT);
      const tan = curve.getTangentAt(clampedT).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      const dirSign = forward ? 1 : -1;
      const p = pt.clone().addScaledVector(right, v.lane * dirSign);

      const y = sampleRoadSurfaceY(p.x, p.z, this.bridges) + 0.38;
      v.mesh.position.set(p.x, y, p.z);
      v.mesh.rotation.y = Math.atan2(tan.x * dirSign, tan.z * dirSign);
    }
  }

  destroy() {
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
  }
}
