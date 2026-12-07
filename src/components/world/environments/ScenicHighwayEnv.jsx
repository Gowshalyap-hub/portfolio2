import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { EnvModel, EnvModelGroup } from './CarEnvironmentAssets';

export const HIGHWAY_POINTS = [
  new THREE.Vector3(0, 0, 36),
  new THREE.Vector3(0, 0, -25),
  new THREE.Vector3(24, 0, -110),
  new THREE.Vector3(-26, 0, -225),
  new THREE.Vector3(28, 0, -345),
  new THREE.Vector3(-12, 0, -455),
  new THREE.Vector3(0, 0, -540),
  new THREE.Vector3(0, 0, -585),
];

export function createHighwayCurve() {
  return new THREE.CatmullRomCurve3(HIGHWAY_POINTS, false, 'catmullrom', 0.5);
}

/**
 * Deterministic pseudo-random helper in [0, 1)
 */
function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates high-resolution 1024x1024 PBR asphalt highway diffuse + roughness textures
 * with aggregate tarmac grain, subtle tire tracks, double-yellow centerline,
 * dashed lane dividers, and crisp white shoulder edge stripes.
 */
function createHighwayTextures() {
  const w = 1024;
  const h = 1024;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const ctx = diffCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  // Base weathered asphalt
  ctx.fillStyle = '#262b34';
  ctx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, w, h);

  // Subtle darker tire-wear tracks in lanes
  const laneCenters = [w * 0.19, w * 0.37, w * 0.63, w * 0.81];
  laneCenters.forEach((lx) => {
    const g = ctx.createLinearGradient(lx - 42, 0, lx + 42, 0);
    g.addColorStop(0, 'rgba(15, 18, 24, 0)');
    g.addColorStop(0.5, 'rgba(15, 18, 24, 0.24)');
    g.addColorStop(1, 'rgba(15, 18, 24, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 42, 0, 84, h);

    const rg = rCtx.createLinearGradient(lx - 42, 0, lx + 42, 0);
    rg.addColorStop(0, 'rgba(160, 160, 160, 0)');
    rg.addColorStop(0.5, 'rgba(145, 145, 145, 0.45)');
    rg.addColorStop(1, 'rgba(160, 160, 160, 0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(lx - 42, 0, 84, h);
  });

  // Aggregate mineral speckle
  for (let i = 0; i < 16000; i++) {
    const x = hash01(i * 1.13) * w;
    const y = hash01(i * 2.71) * h;
    const bright = i % 3 === 0;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 3);
    rCtx.fillStyle = bright ? 'rgba(235,235,235,0.22)' : 'rgba(130,130,130,0.22)';
    rCtx.fillRect(x, y, 2, 3);
  }

  // Crisp white shoulder edge stripes
  ctx.fillStyle = '#eef2f7';
  ctx.fillRect(36, 0, 14, h);
  ctx.fillRect(w - 50, 0, 14, h);

  // Double yellow centerline
  ctx.fillStyle = '#facc15';
  ctx.fillRect(w / 2 - 18, 0, 11, h);
  ctx.fillRect(w / 2 + 7, 0, 11, h);

  // Dashed lane dividers
  ctx.fillStyle = '#e2e8f0';
  for (let y = 0; y < h; y += 128) {
    ctx.fillRect(w * 0.275 - 6, y + 18, 12, 64);
    ctx.fillRect(w * 0.725 - 6, y + 18, 12, 64);
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 38);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 38);
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Generates compacted gravel & stone shoulder texture
 */
function createShoulderTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#6f6b63';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 9000; i++) {
    const x = hash01(i * 3.17) * size;
    const y = hash01(i * 5.41) * size;
    const v = hash01(i * 7.73);
    ctx.fillStyle =
      v > 0.65
        ? 'rgba(180, 174, 162, 0.25)'
        : v > 0.3
          ? 'rgba(92, 88, 78, 0.28)'
          : 'rgba(55, 52, 46, 0.24)';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 65);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates detailed multi-tone natural meadow & earth ground texture
 */
function createDetailedTerrainTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#536e42';
  ctx.fillRect(0, 0, size, size);

  // Soft organic grass & soil patches
  for (let i = 0; i < 140; i++) {
    const cx = hash01(i * 2.13) * size;
    const cy = hash01(i * 4.91) * size;
    const r = 18 + hash01(i * 6.37) * 44;
    const tone =
      i % 3 === 0
        ? 'rgba(104, 134, 72, 0.24)'
        : i % 3 === 1
          ? 'rgba(64, 92, 50, 0.26)'
          : 'rgba(128, 120, 82, 0.16)';

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = cx + ox;
        const y = cy + oy;
        if (x + r < 0 || x - r > size || y + r < 0 || y - r > size) continue;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, tone);
        g.addColorStop(1, 'rgba(83, 110, 66, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine grass blade & pebble detail
  for (let i = 0; i < 7000; i++) {
    const x = hash01(i * 8.11) * size;
    const y = hash01(i * 9.37) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(155, 178, 108, 0.14)' : 'rgba(42, 62, 34, 0.16)';
    ctx.fillRect(x, y, 2, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates soft volumetric cumulus cloud texture
 */
function createCloudSpriteTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    [128, 134, 72, 0.92],
    [82, 140, 54, 0.85],
    [176, 138, 56, 0.86],
    [108, 102, 54, 0.92],
    [150, 106, 50, 0.9],
  ];
  puffs.forEach(([x, y, r, a]) => {
    const g = ctx.createRadialGradient(x, y - 6, r * 0.12, x, y, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.55, `rgba(241, 247, 255, ${a * 0.58})`);
    g.addColorStop(1, 'rgba(241, 247, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rich cobalt-to-azure aviation sky dome matching the approved airplane & helicopter sky
 */
function AviationSkyDome() {
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0.45, 0.42, -0.78).normalize() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uSunDir;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = clamp(d.y, -0.2, 1.0);

            vec3 zenith = vec3(0.04, 0.23, 0.58);
            vec3 midSky = vec3(0.14, 0.46, 0.85);
            vec3 horizon = vec3(0.62, 0.82, 0.96);
            vec3 lower = vec3(0.44, 0.68, 0.88);

            vec3 col = h >= 0.0
              ? mix(horizon, mix(midSky, zenith, smoothstep(0.08, 0.68, h)), smoothstep(0.0, 0.28, h))
              : mix(horizon, lower, smoothstep(0.0, -0.2, h));

            float sunDot = max(dot(d, uSunDir), 0.0);
            col += vec3(1.0, 0.93, 0.78) * pow(sunDot, 18.0) * 0.42;
            col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9965, 0.9994, sunDot) * 1.1;

            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );

  return (
    <mesh position={[0, 0, -280]} renderOrder={-10}>
      <sphereGeometry args={[950, 48, 32]} />
      <primitive object={skyMat} attach="material" />
    </mesh>
  );
}

/**
 * Builds a flat ribbon BufferGeometry along `curve` with given half-width & y-elevation
 */
function buildRoadRibbonGeometry(curve, segments = 240, halfWidth = 6.2, yOffset = 0.01) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    const leftPt = pt.clone().addScaledVector(right, -halfWidth);
    const rightPt = pt.clone().addScaledVector(right, halfWidth);

    positions.push(leftPt.x, pt.y + yOffset, leftPt.z);
    positions.push(rightPt.x, pt.y + yOffset, rightPt.z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t);
    uvs.push(1, t);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds continuous steel W-beam guardrail rails + vertical posts along a side of the road
 */
function HighwayGuardrails({ curve }) {
  const { leftRailGeo, rightRailGeo, posts } = useMemo(() => {
    const buildSideRail = (sideSign, tStart, tEnd, segs = 120) => {
      const positions = [];
      const indices = [];
      const offset = 7.45 * sideSign;
      for (let i = 0; i <= segs; i++) {
        const t = THREE.MathUtils.lerp(tStart, tEnd, i / segs);
        const pt = curve.getPointAt(t);
        const tan = curve.getTangentAt(t).normalize();
        const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        const base = pt.clone().addScaledVector(right, offset);

        positions.push(base.x, 0.48, base.z);
        positions.push(base.x, 0.74, base.z);

        if (i < segs) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (sideSign > 0) {
            indices.push(a, b, c, b, d, c);
          } else {
            indices.push(a, c, b, b, c, d);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const postList = [];
    for (let i = 0; i <= 54; i++) {
      const t = 0.08 + (i / 54) * 0.82;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const angle = Math.atan2(tan.x, tan.z);

      const lp = pt.clone().addScaledVector(right, -7.55);
      const rp = pt.clone().addScaledVector(right, 7.55);
      postList.push({ pos: [lp.x, 0.36, lp.z], rot: [0, angle, 0] });
      postList.push({ pos: [rp.x, 0.36, rp.z], rot: [0, angle, 0] });
    }

    return {
      leftRailGeo: buildSideRail(-1, 0.08, 0.9),
      rightRailGeo: buildSideRail(1, 0.08, 0.9),
      posts: postList,
    };
  }, [curve]);

  return (
    <group>
      <mesh geometry={leftRailGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#b8c2cc" metalness={0.72} roughness={0.34} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={rightRailGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#b8c2cc" metalness={0.72} roughness={0.34} side={THREE.DoubleSide} />
      </mesh>
      {posts.map((p, idx) => (
        <mesh key={idx} position={p.pos} rotation={p.rot} castShadow>
          <boxGeometry args={[0.12, 0.78, 0.14]} />
          <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Computes minimum XZ distance from (x, z) to sampled road centerline points
 */
function minDistanceToRoad(x, z, samples) {
  let minSq = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const dx = x - samples[i].x;
    const dz = z - samples[i].z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/**
 * Smoothstep helper
 */
function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Natural heightfield for rolling hills, valleys, coastal bay, and distant ridges,
 * smoothly flattened along the highway corridor and arrival/departure plazas.
 */
function computeTerrainHeight(x, z, roadSamples) {
  const distRoad = minDistanceToRoad(x, z, roadSamples);
  // Also flatten around arrival plaza at (0, -565)
  const distArrival = Math.hypot(x, z + 565);
  const roadMask = smoothstep(13.5, 38, Math.min(distRoad, Math.max(0, distArrival - 26)));

  // Rolling hills & valleys
  const h1 = Math.sin(x * 0.018 + z * 0.012) * 7.5 + Math.cos(x * 0.011 - z * 0.019) * 6.0;
  const h2 = Math.sin(x * 0.042 - z * 0.035) * 2.2;
  let raw = h1 + h2 + 2.4;

  // Left-side coastal hills rise naturally
  if (x < -25) {
    raw += smoothstep(-25, -135, x) * 22;
  }

  // Right-side slopes gently into the coastal ocean bay
  if (x > 36) {
    const seaDrop = smoothstep(36, 95, x) * 9.5;
    raw -= seaDrop;
  }

  // Distant mountain rim at far edges
  const farWest = smoothstep(-160, -420, x) * 48;
  const farNorth = smoothstep(-640, -820, z) * 44;
  const farSouth = smoothstep(110, 260, z) * 26;
  raw += farWest + farNorth + farSouth;

  return THREE.MathUtils.lerp(-0.24, raw, roadMask);
}

/**
 * High-resolution displaced terrain with natural biome vertex coloring
 */
function RollingLandscape({ roadSamples }) {
  const grassTex = useMemo(() => createDetailedTerrainTexture(), []);

  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1350, 1250, 175, 175);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -285);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cMeadow = new THREE.Color('#6f8f54');
    const cHill = new THREE.Color('#86995d');
    const cRock = new THREE.Color('#7f7a72');
    const cSand = new THREE.Color('#c8b68e');
    const cPeak = new THREE.Color('#657564');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = computeTerrainHeight(vx, vz, roadSamples);
      pos.setY(i, vy);

      if (vy < 0.35 && vx > 34) {
        tmp.copy(cSand);
      } else if (vy > 26) {
        tmp.copy(cPeak).lerp(cRock, smoothstep(26, 52, vy));
      } else if (vy > 10) {
        tmp.copy(cHill).lerp(cRock, smoothstep(14, 28, vy) * 0.45);
      } else {
        tmp.copy(cMeadow).lerp(cHill, smoothstep(1.5, 10, vy));
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [roadSamples]);

  return (
    <group>
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          map={grassTex}
          vertexColors
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {/* Reflective Coastal Ocean Bay */}
      <mesh position={[348, -1.25, -285]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[620, 1280]} />
        <meshStandardMaterial
          color="#166094"
          roughness={0.18}
          metalness={0.28}
          envMapIntensity={1.25}
        />
      </mesh>
    </group>
  );
}

/**
 * High-altitude realistic cumulus clouds drifting gently across the sky
 */
function HighClouds() {
  const groupRef = useRef();
  const cloudTex = useMemo(() => createCloudSpriteTexture(), []);

  const clouds = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 24; i++) {
      arr.push({
        pos: [
          (hash01(i * 1.9 + 5) - 0.5) * 860,
          125 + hash01(i * 3.7 + 9) * 55,
          60 - i * 32 + (hash01(i * 5.1) - 0.5) * 45,
        ],
        scale: [90 + hash01(i * 2.3) * 80, 44 + hash01(i * 4.1) * 24, 1],
      });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.position.x = (groupRef.current.position.x + delta * 0.9) % 120;
    }
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c, idx) => (
        <sprite key={idx} position={c.pos} scale={c.scale}>
          <spriteMaterial
            map={cloudTex}
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}

/**
 * Destination-specific architectural hero landmarks at Arrival Plaza (z = -565)
 */
function DestinationHeroLandmark({ targetDestinationId }) {
  if (targetDestinationId === 'origin') {
    return (
      <group position={[22, 0, -562]}>
        <mesh position={[0, 7, 0]} castShadow>
          <cylinderGeometry args={[1.4, 2.2, 14, 18]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
        <mesh position={[0, 14.8, 0]} castShadow>
          <cylinderGeometry args={[1.7, 1.7, 1.8, 16]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 14.8, 0]}>
          <sphereGeometry args={[0.95, 16, 16]} />
          <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={2.2} />
        </mesh>
      </group>
    );
  }

  if (targetDestinationId === 'skills') {
    return (
      <group position={[0, 0, -592]}>
        <EnvModel assetKey="building1Large" targetHeight={26} position={[-14, 0, 0]} rotation={[0, 0.25, 0]} />
        <EnvModel assetKey="building2Large" targetHeight={32} position={[0, 0, -6]} rotation={[0, 0, 0]} />
        <EnvModel assetKey="building3Big" targetHeight={22} position={[14, 0, 2]} rotation={[0, -0.3, 0]} />
      </group>
    );
  }

  if (targetDestinationId === 'achievements') {
    return (
      <group position={[0, 0, -588]}>
        <EnvModel assetKey="building3Big" targetHeight={18} position={[0, 0, -4]} />
        <EnvModel assetKey="rockMoss2" targetHeight={5.5} position={[-11, 0, 2]} />
        <EnvModel assetKey="rock4" targetHeight={4.2} position={[11, 0, 3]} />
      </group>
    );
  }

  return (
    <group position={[0, 0, -588]}>
      <EnvModel assetKey="building2Large" targetHeight={20} position={[-11, 0, 0]} rotation={[0, 0.25, 0]} />
      <EnvModel assetKey="storyBalcony" targetHeight={12} position={[12, 0, 2]} rotation={[0, -0.35, 0]} />
    </group>
  );
}

/**
 * Complete Realistic 3D Scenic Highway Environment
 */
export default function ScenicHighwayEnv({ targetDestinationId = 'about' }) {
  const curve = useMemo(() => createHighwayCurve(), []);
  const roadSamples = useMemo(() => curve.getPoints(220), [curve]);

  const { map: highwayMap, roughnessMap: highwayRoughMap } = useMemo(
    () => createHighwayTextures(),
    []
  );
  const shoulderTex = useMemo(() => createShoulderTexture(), []);

  const roadGeo = useMemo(() => buildRoadRibbonGeometry(curve, 260, 6.2, 0.012), [curve]);
  const shoulderGeo = useMemo(() => buildRoadRibbonGeometry(curve, 260, 8.6, -0.025), [curve]);

  // Procedural placement of varied realistic GLB trees, bushes, rocks, houses, streetlights, & signs
  const scenery = useMemo(() => {
    const commonTrees1 = [];
    const commonTrees3 = [];
    const birchTrees = [];
    const pineTrees = [];
    const palmTrees = [];
    const bushes = [];
    const berryBushes = [];
    const rocksMoss = [];
    const rocksPlain = [];
    const houses1 = [];
    const houses2 = [];
    const balconyHouses = [];
    const streetlights = [];
    const curveSigns = [];

    // 1. Coastal village & suburban houses nestled on dry ground along the scenic drive
    const houseStops = [
      { t: 0.14, side: -1, dist: 16.5, type: 'house1' },
      { t: 0.22, side: 1, dist: 16.0, type: 'balcony' },
      { t: 0.31, side: -1, dist: 17.5, type: 'house2' },
      { t: 0.42, side: -1, dist: 16.5, type: 'balcony' },
      { t: 0.52, side: 1, dist: 16.0, type: 'house1' },
      { t: 0.64, side: -1, dist: 17.5, type: 'house2' },
      { t: 0.75, side: -1, dist: 16.5, type: 'house1' },
      { t: 0.84, side: 1, dist: 16.5, type: 'balcony' },
    ];
    const placedHouseCoords = [];
    houseStops.forEach((h, idx) => {
      const pt = curve.getPointAt(h.t);
      const tan = curve.getTangentAt(h.t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const hx = pt.x + right.x * h.dist * h.side;
      const hz = pt.z + right.z * h.dist * h.side;
      // Keep houses on dry land away from coastal bay water
      if (hx > 30) return;

      const hy = Math.max(
        computeTerrainHeight(hx, hz, roadSamples),
        computeTerrainHeight(hx + 4, hz, roadSamples),
        computeTerrainHeight(hx - 4, hz, roadSamples),
        computeTerrainHeight(hx, hz + 4, roadSamples),
        computeTerrainHeight(hx, hz - 4, roadSamples)
      ) - 0.08;
      if (hy < -0.45) return;

      placedHouseCoords.push([hx, hz]);
      const faceRoadYaw = Math.atan2(-right.x * h.side, -right.z * h.side);
      const item = {
        position: [hx, hy, hz],
        rotation: [0, faceRoadYaw + (idx % 2 === 0 ? 0.12 : -0.12), 0],
        scale: 1,
      };
      if (h.type === 'house1') houses1.push(item);
      else if (h.type === 'house2') houses2.push(item);
      else balconyHouses.push(item);
    });

    const isNearHouse = (x, z) =>
      placedHouseCoords.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 10.5);

    // 2. Roadside & hillside trees, bushes, rocks along route
    for (let i = 0; i < 68; i++) {
      const t = 0.05 + (i / 68) * 0.87;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

      for (const side of [-1, 1]) {
        const seed = i * 17 + (side > 0 ? 7 : 3);
        const lateral = 13 + hash01(seed * 1.3) * 38;
        // Keep clear of coastal bay water on far right
        if (side > 0 && pt.x + right.x * lateral > 44) continue;

        const wx = pt.x + right.x * lateral * side;
        const wz = pt.z + right.z * lateral * side;
        if (isNearHouse(wx, wz)) continue;
        const wy = computeTerrainHeight(wx, wz, roadSamples) - 0.15;
        if (wy < -0.3) continue;

        const rotY = hash01(seed * 2.9) * Math.PI * 2;
        const sc = 0.85 + hash01(seed * 3.7) * 0.48;
        const entry = { position: [wx, wy, wz], rotation: [0, rotY, 0], scale: sc };

        const kind = i % 5;
        if (side > 0 && pt.x > 10 && i % 2 === 0) {
          palmTrees.push(entry);
        } else if (kind === 0) {
          commonTrees1.push(entry);
        } else if (kind === 1) {
          birchTrees.push(entry);
        } else if (kind === 2) {
          pineTrees.push(entry);
        } else if (kind === 3) {
          commonTrees3.push(entry);
        } else {
          pineTrees.push(entry);
        }

        // Companion roadside bushes & rocks closer to shoulder
        if (i % 2 === 0) {
          const bLat = 9.4 + hash01(seed * 4.3) * 4.5;
          const bx = pt.x + right.x * bLat * side;
          const bz = pt.z + right.z * bLat * side;
          if (!isNearHouse(bx, bz)) {
            const by = computeTerrainHeight(bx, bz, roadSamples) - 0.08;
            const bEntry = {
              position: [bx, by, bz],
              rotation: [0, rotY * 1.4, 0],
              scale: 0.8 + hash01(seed * 5.1) * 0.55,
            };
            if (i % 4 === 0) berryBushes.push(bEntry);
            else bushes.push(bEntry);
          }
        }

        if (i % 3 === 0) {
          const rLat = 10.5 + hash01(seed * 6.7) * 14;
          const rx = pt.x + right.x * rLat * side;
          const rz = pt.z + right.z * rLat * side;
          if (!isNearHouse(rx, rz)) {
            const ry = computeTerrainHeight(rx, rz, roadSamples) - 0.12;
            if (ry > -0.3) {
              const rEntry = {
                position: [rx, ry, rz],
                rotation: [0, rotY, 0],
                scale: 0.75 + hash01(seed * 7.3) * 0.8,
              };
              if (side < 0) rocksMoss.push(rEntry);
              else rocksPlain.push(rEntry);
            }
          }
        }
      }
    }

    // 3. Streetlights & Road Signs along highway shoulders
    for (let i = 0; i <= 26; i++) {
      const t = 0.04 + (i / 26) * 0.89;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const sx = pt.x + right.x * 8.1 * side;
      const sz = pt.z + right.z * 8.1 * side;
      const faceRoad = Math.atan2(-right.x * side, -right.z * side);
      streetlights.push({
        position: [sx, -0.02, sz],
        rotation: [0, faceRoad, 0],
        scale: 1,
      });

      if (i > 2 && i < 24 && i % 5 === 0) {
        const signX = pt.x + right.x * 8.3;
        const signZ = pt.z + right.z * 8.3;
        curveSigns.push({
          position: [signX, -0.02, signZ],
          rotation: [0, Math.atan2(tan.x, tan.z), 0],
          scale: 1,
        });
      }
    }

    return {
      commonTrees1,
      commonTrees3,
      birchTrees,
      pineTrees,
      palmTrees,
      bushes,
      berryBushes,
      rocksMoss,
      rocksPlain,
      houses1,
      houses2,
      balconyHouses,
      streetlights,
      curveSigns,
    };
  }, [curve, roadSamples]);

  return (
    <group>
      {/* Natural Atmospheric Depth Fog */}
      <fog attach="fog" args={['#9bc6eb', 145, 760]} />

      {/* 360° Reflection Environment for Ferrari Clearcoat & Glass */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#fff9eb"
          scale={[32, 12, 1]}
          position={[20, 26, 15]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#5ca7f2"
          scale={[45, 22, 1]}
          position={[0, 35, -35]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.95}
          color="#7ca068"
          scale={[50, 12, 1]}
          position={[0, -10, 0]}
          target={[0, 0, 0]}
        />
      </Environment>

      <AviationSkyDome />
      <HighClouds />

      {/* Warm Natural Sunlight & Realistic Shadows */}
      <hemisphereLight args={['#a4d6ff', '#4b5e3f', 1.15]} />
      <directionalLight
        position={[75, 110, 40]}
        intensity={2.55}
        color="#fff6e3"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-near={10}
        shadow-camera-far={420}
        shadow-camera-left={-180}
        shadow-camera-right={180}
        shadow-camera-top={180}
        shadow-camera-bottom={-180}
      />
      <directionalLight position={[-60, 45, -180]} intensity={0.75} color="#b8dcff" />

      {/* Rolling Terrain & Coastal Bay */}
      <RollingLandscape roadSamples={roadSamples} />

      {/* Compacted Gravel Shoulder & PBR Asphalt Highway */}
      <mesh geometry={shoulderGeo} receiveShadow>
        <meshStandardMaterial map={shoulderTex} roughness={0.95} metalness={0.02} />
      </mesh>
      <mesh geometry={roadGeo} receiveShadow>
        <meshStandardMaterial
          map={highwayMap}
          roughnessMap={highwayRoughMap}
          roughness={0.82}
          metalness={0.06}
        />
      </mesh>
      <HighwayGuardrails curve={curve} />

      {/* Departure Hub Complex (z = -5 .. +24) */}
      <group position={[0, 0, 6]}>
        <EnvModel assetKey="building1Large" targetHeight={18} position={[-19, -0.05, -2]} rotation={[0, Math.PI / 2, 0]} />
        <EnvModel assetKey="storyBalcony" targetHeight={11} position={[19, -0.05, 4]} rotation={[0, -Math.PI / 2, 0]} />
        <EnvModel assetKey="signStop" targetHeight={3.1} position={[8.2, 0, -10]} rotation={[0, Math.PI, 0]} />
        <EnvModel assetKey="commonTree1" targetHeight={9.5} position={[-15, -0.05, 13]} />
        <EnvModel assetKey="birchTree1" targetHeight={8.5} position={[15, -0.05, -11]} />
        <EnvModel assetKey="bushBerries1" targetHeight={1.8} position={[-11.5, -0.05, 6]} />
        <EnvModel assetKey="bush1" targetHeight={1.6} position={[11.5, -0.05, 12]} />
      </group>

      {/* Varied GLB Vegetation, Houses, Streetlights & Signs */}
      <EnvModelGroup assetKey="commonTree1" targetHeight={9.5} items={scenery.commonTrees1} />
      <EnvModelGroup assetKey="commonTree3" targetHeight={8.8} items={scenery.commonTrees3} />
      <EnvModelGroup assetKey="birchTree1" targetHeight={9.0} items={scenery.birchTrees} />
      <EnvModelGroup assetKey="pineTree2" targetHeight={11.0} items={scenery.pineTrees} />
      <EnvModelGroup assetKey="palmTree1" targetHeight={9.2} items={scenery.palmTrees} />
      <EnvModelGroup assetKey="bush1" targetHeight={1.7} items={scenery.bushes} />
      <EnvModelGroup assetKey="bushBerries1" targetHeight={1.8} items={scenery.berryBushes} />
      <EnvModelGroup assetKey="rockMoss2" targetHeight={2.6} items={scenery.rocksMoss} />
      <EnvModelGroup assetKey="rock4" targetHeight={2.1} items={scenery.rocksPlain} />
      <EnvModelGroup assetKey="house1" targetHeight={7.8} items={scenery.houses1} />
      <EnvModelGroup assetKey="house2" targetHeight={8.2} items={scenery.houses2} />
      <EnvModelGroup assetKey="storyBalcony" targetHeight={10.5} items={scenery.balconyHouses} />
      <EnvModelGroup assetKey="streetlight" targetHeight={6.6} items={scenery.streetlights} />
      <EnvModelGroup assetKey="signTriangle" targetHeight={2.9} items={scenery.curveSigns} />

      {/* Destination Plaza with a marked curbside drop-off bay (z = -565) */}
      <group position={[0, 0, -565]}>
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[28, 48]} />
          <meshStandardMaterial color="#374151" roughness={0.78} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.036, 5]}>
          <boxGeometry args={[9.2, 0.04, 20]} />
          <meshStandardMaterial color="#293442" roughness={0.84} metalness={0.04} />
        </mesh>
        {[-4.5, 4.5].map((x) => (
          <mesh key={x} position={[x, 0.062, 5]}>
            <boxGeometry args={[0.14, 0.02, 20]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
        ))}
        <mesh position={[0, 0.062, -5]}>
          <boxGeometry args={[9.1, 0.02, 0.16]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[26.5, 27.6, 48]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
        </mesh>
        <EnvModel assetKey="signStop" targetHeight={3.1} position={[10, 0, 14]} rotation={[0, Math.PI, 0]} />
        <EnvModel assetKey="commonTree1" targetHeight={9.5} position={[-20, 0, 12]} />
        <EnvModel assetKey="birchTree1" targetHeight={9.0} position={[20, 0, 10]} />
        <EnvModel assetKey="bushBerries1" targetHeight={1.9} position={[-14, 0, 17]} />
        <EnvModel assetKey="bush1" targetHeight={1.8} position={[15, 0, 16]} />
      </group>

      {/* Mountain Tunnel Entrance at end of highway (z = -575) for seamless island transition */}
      <group position={[0, 0, -575]}>
        <mesh position={[0, 4.8, 0]} castShadow>
          <boxGeometry args={[18, 10, 12]} />
          <meshStandardMaterial color="#64748b" roughness={0.78} />
        </mesh>
        <mesh position={[0, 3.3, 0.2]}>
          <boxGeometry args={[11.6, 6.6, 12.6]} />
          <meshBasicMaterial color="#05080f" />
        </mesh>
      </group>

      <DestinationHeroLandmark targetDestinationId={targetDestinationId} />

    </group>
  );
}
