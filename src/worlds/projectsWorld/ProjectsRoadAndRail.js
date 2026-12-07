import * as THREE from 'three';
import {
  AIRPORT_SITE,
  HELIPAD_SITE,
  RAIL_STATION_SITE,
  sampleProjectsRiverX,
  sampleProjectsWorldHeight,
} from './ProjectsTerrain';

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
  const baseY = Math.max(sampleProjectsWorldHeight(x, z), 2.2);
  let y = baseY;
  for (let b = 0; b < bridges.length; b += 1) {
    const br = bridges[b];
    if (Math.abs(z - br.z) > 16) continue;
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

    const spanPts = [];
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      if (Math.hypot(p.x - br.x, p.z - br.z) <= spanR) {
        const t = i / (pts.length - 1);
        const tan = curve.getTangent(t).setY(0).normalize();
        const right = new THREE.Vector3(-tan.z, 0, tan.x);
        spanPts.push({ p, right });
      }
    }
    if (spanPts.length < 2) return;

    const buildBoxStrip = (offsetCenter, halfW, bottomOff, topOff, mat) => {
      const pos = [];
      const idx = [];
      for (let i = 0; i < spanPts.length; i += 1) {
        const { p, right } = spanPts[i];
        const l = p.clone().addScaledVector(right, offsetCenter - halfW);
        const r = p.clone().addScaledVector(right, offsetCenter + halfW);
        const yL = sampleRoadSurfaceY(l.x, l.z, bridges) + 0.12;
        const yR = sampleRoadSurfaceY(r.x, r.z, bridges) + 0.12;
        pos.push(
          l.x, yL + bottomOff, l.z,
          r.x, yR + bottomOff, r.z,
          r.x, yR + topOff, r.z,
          l.x, yL + topOff, l.z
        );
        if (i < spanPts.length - 1) {
          const a = i * 4;
          const b = (i + 1) * 4;
          idx.push(a + 3, a + 2, b + 2, a + 3, b + 2, b + 3);
          idx.push(a, b + 1, a + 1, a, b, b + 1);
          idx.push(a, a + 3, b + 3, a, b + 3, b);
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

export default class ProjectsRoadAndRail {
  constructor({ engine, planner = null }) {
    this.engine = engine;
    this.planner = planner;
    this.group = new THREE.Group();
    this.group.name = 'ProjectsRoadAndRailNetwork';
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

    // River Bridges (clear above river water)
    [
      { bz: 135, flatRadius: 10, rampRadius: 14, minDeckY: 9.8 },
      { bz: 248, flatRadius: 12, rampRadius: 16, minDeckY: 6.8 },
    ].forEach(({ bz, flatRadius, rampRadius, minDeckY }) => {
      const rx = sampleProjectsRiverX(bz);
      const by = Math.max(
        sampleProjectsWorldHeight(rx - 22, bz),
        sampleProjectsWorldHeight(rx + 22, bz),
        minDeckY
      );
      const br = { x: rx, y: by, z: bz, flatRadius, rampRadius };
      this.bridges.push(br);
      this._buildBridgePiers(br, 0);
    });

    // Grade-Separated Road Overpasses spanning OVER the Railway Line
    [
      { x: RAIL_STATION_SITE.x, z: 135, rotY: 0, flatRadius: 7.5, rampRadius: 12.5 },
      { x: -114, z: 30, rotY: -0.18, flatRadius: 7.5, rampRadius: 16.0 },
    ].forEach((ov) => {
      const oy = Math.max(sampleProjectsWorldHeight(ov.x, ov.z), 8.5) + 5.8;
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

    // 1. Waterfront Promenade Ave (z = 248)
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

    // 2. Innovation Boulevard (z = 135)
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

    // 3. North Tech Parkway (z = 28 -> Exhibition Forecourt -> Mountain Tunnel)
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
      140,
      30
    );

    // 4. North-South Avenues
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

    // West District & Airport Access
    [-195, -265, -325].forEach((wx) => {
      addRoad(
        [
          new THREE.Vector3(wx, 0, 68),
          new THREE.Vector3(wx, 0, 135),
          new THREE.Vector3(wx, 0, 242),
        ],
        8.2,
        60,
        16
      );
    });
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

    // East R&D / Commercial Avenues & Helipad Access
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

    // Scenic Island Express Railway & Mountain Tunnel
    this._buildRailwayLine();

    // Exhibition Centre Entrance Roundabout
    const rbY = sampleProjectsWorldHeight(0, 26) + 0.42;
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

    // East Mountain Road Tunnel Portal
    const tunY = sampleProjectsWorldHeight(195, -148);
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

    // Urban Tech-Block Paved Plazas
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
      const by = Math.max(sampleProjectsWorldHeight(blk.x, blk.z), 2.5);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(blk.w, 0.45, blk.d), cityBlockMat);
      pad.position.set(blk.x, by - 0.05, blk.z);
      pad.receiveShadow = true;
      this.group.add(pad);
    });

    // Zebra Crosswalks
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
    [
      [-75, 144],
      [15, 144],
      [105, 144],
      [195, 144],
      [15, 240],
      [105, 240],
      [195, 232],
    ].forEach(([cx, cz]) => {
      const cy = Math.max(sampleProjectsWorldHeight(cx, cz), 2.2) + 0.44;
      for (let s = -3.6; s <= 3.6; s += 1.44) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 3.4), stripeMat);
        stripe.position.set(cx + s, cy, cz);
        this.group.add(stripe);
      }
    });

    // Surface Parking Lots & Traffic Props
    const [carGltf, busGltf, trafficLightGltf, stopSignGltf] = await Promise.all([
      this.engine.resources.loadGLTF('proj-car', '/models/car_ferrari.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-bus', '/models/bus.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-tlight', '/models/env/TrafficLight.glb', { preferOptimized: true }),
      this.engine.resources.loadGLTF('proj-stop', '/models/env/Sign_Stop.glb', { preferOptimized: true }),
    ]);

    const placeProp = (gltfScene, targetH, pos, rotY = 0) => {
      const c = gltfScene.clone(true);
      c.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(c);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const s = sz.y > 0.001 ? targetH / sz.y : 1;
      const g = new THREE.Group();
      g.position.set(...pos);
      g.rotation.y = rotY;
      c.scale.setScalar(s);
      c.position.set(
        -((box.min.x + box.max.x) * 0.5) * s,
        -box.min.y * s,
        -((box.min.z + box.max.z) * 0.5) * s
      );
      c.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      g.add(c);
      return g;
    };

    [
      [-65, 145, 0],
      [25, 145, 0],
      [115, 145, Math.PI],
      [25, 240, -Math.PI * 0.5],
      [115, 240, Math.PI * 0.5],
    ].forEach(([tx, tz, rot]) => {
      const ty = Math.max(sampleProjectsWorldHeight(tx, tz), 2.2) + 0.25;
      this.group.add(placeProp(trafficLightGltf.scene, 6.4, [tx, ty, tz], rot));
    });

    [
      [-85, 145, 0],
      [205, 240, Math.PI],
    ].forEach(([sx, sz, rot]) => {
      const sy = Math.max(sampleProjectsWorldHeight(sx, sz), 2.2) + 0.25;
      this.group.add(placeProp(stopSignGltf.scene, 2.8, [sx, sy, sz], rot));
    });

    this.trafficCurves = [waterfrontCurve, midtownCurve, nsAve1, nsAve3];

    const addVehicle = (mesh, curveIdx, offset, speed, lane = 2.4) => {
      this.movingVehicles.push({ mesh, curveIdx, offset, speed, lane });
      this.group.add(mesh);
    };

    const ferrari = placeProp(carGltf.scene, 1.45, [0, 0, 0], 0);
    const bus = placeProp(busGltf.scene, 3.4, [0, 0, 0], 0);
    addVehicle(ferrari, 0, 0.12, 0.032, 2.4);
    addVehicle(bus, 1, 0.45, -0.022, -2.4);
    addVehicle(createModernSedan('#38bdf8'), 1, 0.18, 0.028, 2.3);
    addVehicle(createModernSedan('#f8fafc'), 0, 0.72, -0.026, -2.3);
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

    const ballast = new THREE.Mesh(buildTerrainRibbon(curve, 5.2, 150, 0.28, 34, []), ballastMat);
    ballast.receiveShadow = true;
    this.group.add(ballast);

    const tunX = -122;
    const tunZ = -148;
    const tunY = Math.max(sampleProjectsWorldHeight(tunX, tunZ), 9.0);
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
      const y = Math.max(sampleProjectsWorldHeight(pt.x, pt.z), 2.5) + 0.38;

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

    const trainGroup = new THREE.Group();
    const stY = Math.max(sampleProjectsWorldHeight(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z), 8.5) + 0.55;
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
      const groundY = sampleProjectsWorldHeight(wx, wz) - 2.0;
      const topY = sampleRoadSurfaceY(wx, wz, this.bridges) - 0.85;
      const pierH = Math.max(2.0, topY - groundY);

      [-4.2, 4.2].forEach((zOff) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, pierH, 2.0), pierMat);
        pier.position.set(xOff, groundY + pierH * 0.5, zOff);
        pier.castShadow = true;
        pier.receiveShadow = true;
        bg.add(pier);
      });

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
