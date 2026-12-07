import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EnvModel, EnvModelGroup } from './CarEnvironmentAssets';

useGLTF.preload('/models/env/Michelle.glb', '/draco/gltf/');
useGLTF.preload('/models/env/readyplayer.me.glb', '/draco/gltf/');
useGLTF.preload('/models/env/Soldier.glb', '/draco/gltf/');

export const RAIL_POINTS = [
  new THREE.Vector3(0, 0, 75),
  new THREE.Vector3(0, 0, -35),
  new THREE.Vector3(24, 0, -165),
  new THREE.Vector3(-22, 0, -305),
  new THREE.Vector3(16, 0, -455),
  new THREE.Vector3(-14, 0, -615),
  new THREE.Vector3(0, 0, -755),
  new THREE.Vector3(0, 0, -835),
];

export function createRailCurve() {
  return new THREE.CatmullRomCurve3(RAIL_POINTS, false, 'catmullrom', 0.5);
}

function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Ridged multi-octave noise for realistic alpine mountain peaks & valleys
 */
function ridgedFbm(x, z) {
  const n1 = 1 - Math.abs(Math.sin(x * 0.011 + z * 0.008));
  const n2 = 1 - Math.abs(Math.cos(x * 0.023 - z * 0.019));
  const n3 = Math.sin(x * 0.047 + z * 0.041) * 0.5 + 0.5;
  return n1 * 0.58 + n2 * 0.3 + n3 * 0.12;
}

function createBallastTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#57534e';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 14000; i++) {
    const x = hash01(i * 1.7) * size;
    const y = hash01(i * 3.1) * size;
    const v = hash01(i * 5.3);
    ctx.fillStyle =
      v > 0.65 ? 'rgba(168,162,158,0.38)' : v > 0.3 ? 'rgba(68,64,60,0.42)' : 'rgba(28,25,23,0.35)';
    ctx.fillRect(x, y, 3, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 115);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlatformStoneTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c2bdb4';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(80, 76, 70, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 0; y <= size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDetailedMeadowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4e723d';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 160; i++) {
    const cx = hash01(i * 2.1) * size;
    const cy = hash01(i * 4.7) * size;
    const r = 16 + hash01(i * 6.3) * 42;
    const tone =
      i % 3 === 0
        ? 'rgba(108,142,72,0.28)'
        : i % 3 === 1
          ? 'rgba(56,88,44,0.26)'
          : 'rgba(128,120,80,0.16)';
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(78,114,61,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(160,185,112,0.14)' : 'rgba(38,56,30,0.16)';
    ctx.fillRect(hash01(i * 7.1) * size, hash01(i * 9.3) * size, 2, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(48, 48);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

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
    <mesh position={[0, 0, -380]} renderOrder={-10}>
      <sphereGeometry args={[1150, 48, 32]} />
      <primitive object={skyMat} attach="material" />
    </mesh>
  );
}

function buildRailRibbonGeometry(curve, segments, innerOffset, outerOffset, yOffset) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    const p1 = pt.clone().addScaledVector(right, innerOffset);
    const p2 = pt.clone().addScaledVector(right, outerOffset);

    positions.push(p1.x, pt.y + yOffset, p1.z);
    positions.push(p2.x, pt.y + yOffset, p2.z);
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

function minDistanceToRail(x, z, samples) {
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
 * Multi-zone ridged alpine terrain heightfield:
 * - Station plazas & track corridor flattened cleanly (-0.22m)
 * - Zone 3 River Gorge (-345..-445) drops -13m for viaduct bridge + waterfall cliff
 * - Zone 4 Mountain Ridge (-515..-625) rises dramatically around the tunnel
 * - Zone 5 Alpine Lake basin (-640..-735, x > 18) dips -3.5m for reflective lake
 * - Layered distant alpine peaks & snow-capped ridges
 */
function computeRailTerrainHeight(x, z, samples) {
  const dRail = minDistanceToRail(x, z, samples);
  const corridorMask = smoothstep(13, 36, dRail);

  // River gorge under viaduct bridge
  const gorgeFactor =
    (1 - smoothstep(32, 65, Math.abs(z + 395))) * (1 - smoothstep(160, 300, Math.abs(x)));
  const gorgeDrop = gorgeFactor * 13.5;

  // Scenic Alpine Lake basin (Zone 5, right side x = 26..105, z = -645..-735)
  const dLake = Math.hypot((x - 62) / 36, (z + 688) / 42);
  const lakeDrop = (1 - smoothstep(0.65, 1.15, dLake)) * 4.2;

  // Ridged mountain ranges & rolling countryside
  const ridge = ridgedFbm(x, z);
  const hillBase = Math.sin(x * 0.012 + z * 0.009) * 5.5 + Math.cos(x * 0.009 - z * 0.012) * 5.0;
  let raw = hillBase + ridge * 16 * smoothstep(38, 120, Math.abs(x));

  // Waterfall cliff on left side of River Gorge
  const waterfallCliff =
    (1 - smoothstep(18, 48, Math.abs(z + 395))) * smoothstep(-28, -75, x) * 24;
  raw += waterfallCliff;

  // Tunnel mountain peaks flanking track
  const tunnelZone = 1 - smoothstep(35, 80, Math.abs(z + 570));
  raw += tunnelZone * smoothstep(12, 55, Math.abs(x)) * (26 + ridge * 24);

  // Layered distant alpine mountain ranges
  const distAlpine = smoothstep(135, 420, Math.abs(x)) * (28 + ridge * 54);
  const farNorth = smoothstep(-850, -1080, z) * (24 + ridge * 46);
  const farSouth = smoothstep(130, 320, z) * (18 + ridge * 30);
  raw += distAlpine + farNorth + farSouth;

  const base = THREE.MathUtils.lerp(-0.22, raw, corridorMask);
  return base - gorgeDrop - lakeDrop;
}

function RailwayLandscape({ samples }) {
  const grassTex = useMemo(() => createDetailedMeadowTexture(), []);

  const terrainGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1450, 1500, 190, 190);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -380);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cMeadow = new THREE.Color('#668c4a');
    const cForest = new THREE.Color('#4f7342');
    const cRock = new THREE.Color('#78716c');
    const cSnow = new THREE.Color('#e2e8f0');
    const cSand = new THREE.Color('#b8a482');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = computeRailTerrainHeight(vx, vz, samples);
      pos.setY(i, vy);

      if (vy < -1.5) {
        tmp.copy(cSand).lerp(cRock, 0.45);
      } else if (vy > 48) {
        tmp.copy(cRock).lerp(cSnow, smoothstep(48, 66, vy));
      } else if (vy > 20) {
        tmp.copy(cForest).lerp(cRock, smoothstep(20, 42, vy));
      } else {
        tmp.copy(cMeadow).lerp(cForest, smoothstep(3, 18, vy));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [samples]);

  return (
    <group>
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial map={grassTex} vertexColors roughness={0.93} metalness={0.02} />
      </mesh>

      {/* Reflective River flowing beneath the Viaduct Bridge (Zone 3) */}
      <mesh position={[0, -9.8, -395]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[560, 74]} />
        <meshStandardMaterial color="#1670a6" roughness={0.14} metalness={0.35} envMapIntensity={1.45} />
      </mesh>

      {/* Solid Rocky Cliff & Cascading Waterfall pouring into Gorge River */}
      <group position={[-52, -9.8, -395]}>
        {/* Stepped Granite Cliff Wall */}
        <mesh position={[-4, 10, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[14, 1]} />
          <meshStandardMaterial color="#6b6661" roughness={0.94} />
        </mesh>
        <mesh position={[-2, 4, -7]} castShadow receiveShadow>
          <dodecahedronGeometry args={[9, 1]} />
          <meshStandardMaterial color="#57534e" roughness={0.94} />
        </mesh>
        <mesh position={[-2, 4, 7]} castShadow receiveShadow>
          <dodecahedronGeometry args={[9, 1]} />
          <meshStandardMaterial color="#57534e" roughness={0.94} />
        </mesh>
        {/* Cascading Waterfall Stream hugging Cliff Face */}
        <mesh position={[8.2, 9.5, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[7.2, 20]} />
          <meshStandardMaterial
            color="#e0f2fe"
            emissive="#bae6fd"
            emissiveIntensity={0.42}
            transparent
            opacity={0.82}
            roughness={0.2}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Frothy Plunge Pool Foam */}
        <mesh position={[9.5, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[7.5, 24]} />
          <meshStandardMaterial color="#f0f9ff" transparent opacity={0.68} roughness={0.45} />
        </mesh>
      </group>

      {/* Tranquil Mountain Lake (Zone 5) */}
      <mesh position={[62, -1.65, -688]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[38, 36]} />
        <meshStandardMaterial color="#1972a4" roughness={0.12} metalness={0.35} envMapIntensity={1.5} />
      </mesh>
    </group>
  );
}

/**
 * Instanced Sleepers + Catenary Masts + Contact Wire + Signals
 */
function RailTrackInfrastructure({ curve }) {
  const sleeperMeshRef = useRef();
  const sleepers = useMemo(() => {
    const arr = [];
    const count = 660;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      arr.push({ pos: [pt.x, 0.06, pt.z], yaw: Math.atan2(tan.x, tan.z) });
    }
    return arr;
  }, [curve]);

  useEffect(() => {
    if (!sleeperMeshRef.current) return;
    const dummy = new THREE.Object3D();
    sleepers.forEach((s, i) => {
      dummy.position.set(s.pos[0], s.pos[1], s.pos[2]);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.updateMatrix();
      sleeperMeshRef.current.setMatrixAt(i, dummy.matrix);
    });
    sleeperMeshRef.current.instanceMatrix.needsUpdate = true;
  }, [sleepers]);

  const catenaryWireGeo = useMemo(
    () => buildRailRibbonGeometry(curve, 240, -0.04, 0.04, 5.15),
    [curve]
  );

  const gantries = useMemo(() => {
    const arr = [];
    for (let i = 0; i <= 28; i++) {
      const t = 0.04 + (i / 28) * 0.92;
      if (t > 0.58 && t < 0.72) continue;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      arr.push({ pos: [pt.x, 0, pt.z], yaw: Math.atan2(tan.x, tan.z) });
    }
    return arr;
  }, [curve]);

  const signals = useMemo(() => {
    return [0.12, 0.35, 0.56, 0.75, 0.89].map((t) => {
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      return {
        pos: [pt.x + right.x * 2.5, 0, pt.z + right.z * 2.5],
        yaw: Math.atan2(tan.x, tan.z),
      };
    });
  }, [curve]);

  return (
    <group>
      <instancedMesh ref={sleeperMeshRef} args={[null, null, sleepers.length]} receiveShadow>
        <boxGeometry args={[2.5, 0.1, 0.24]} />
        <meshStandardMaterial color="#44403c" roughness={0.9} />
      </instancedMesh>

      <mesh geometry={catenaryWireGeo}>
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>

      {gantries.map((g, idx) => (
        <group key={idx} position={g.pos} rotation={[0, g.yaw, 0]}>
          <mesh position={[-2.6, 2.8, 0]} castShadow>
            <boxGeometry args={[0.16, 5.6, 0.16]} />
            <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[2.6, 2.8, 0]} castShadow>
            <boxGeometry args={[0.16, 5.6, 0.16]} />
            <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 5.45, 0]} castShadow>
            <boxGeometry args={[5.4, 0.14, 0.14]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {signals.map((sig, idx) => (
        <group key={idx} position={sig.pos} rotation={[0, sig.yaw, 0]}>
          <mesh position={[0, 2.1, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.08, 4.2, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.4} />
          </mesh>
          <mesh position={[0, 4.0, 0.08]}>
            <boxGeometry args={[0.38, 0.88, 0.22]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 4.22, 0.2]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={2.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Detailed Steel-Truss & Stone-Pier Railway Viaduct Bridge (Zone 3)
 */
function RailwayViaductBridge({ curve }) {
  const piers = useMemo(() => {
    return [0.39, 0.43, 0.47, 0.51].map((t) => {
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      return { pos: [pt.x, -6.5, pt.z], yaw: Math.atan2(tan.x, tan.z) };
    });
  }, [curve]);

  const deckSegments = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 16; i++) {
      const t = 0.372 + (i / 16) * 0.168;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      arr.push({ pos: [pt.x, -0.35, pt.z], yaw: Math.atan2(tan.x, tan.z) });
    }
    return arr;
  }, [curve]);

  return (
    <group>
      {piers.map((p, idx) => (
        <mesh key={idx} position={p.pos} rotation={[0, p.yaw, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.6, 13.0, 2.4]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.82} />
        </mesh>
      ))}

      {deckSegments.map((d, idx) => (
        <group key={idx} position={d.pos} rotation={[0, d.yaw, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[4.9, 0.65, 11.2]} />
            <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.35} />
          </mesh>
          {/* Solid Steel Truss Side Beams & Diagonal Braces */}
          {[-2.38, 2.38].map((x, sIdx) => (
            <group key={sIdx} position={[x, 1.35, 0]}>
              <mesh position={[0, 1.0, 0]} castShadow>
                <boxGeometry args={[0.18, 0.18, 11.2]} />
                <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.3} />
              </mesh>
              {[-3.6, 0, 3.6].map((bz, bIdx) => (
                <group key={bIdx} position={[0, 0, bz]}>
                  <mesh position={[0, 0, -0.9]} rotation={[0.7, 0, 0]} castShadow>
                    <boxGeometry args={[0.12, 2.6, 0.14]} />
                    <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.32} />
                  </mesh>
                  <mesh position={[0, 0, 0.9]} rotation={[-0.7, 0, 0]} castShadow>
                    <boxGeometry args={[0.12, 2.6, 0.14]} />
                    <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.32} />
                  </mesh>
                </group>
              ))}
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Scenic Mountain Tunnel with Stone Portals, Rock Ridge & Interior Lights (Zone 4)
 */
function MountainTunnel({ curve }) {
  const { segments, portalWallGeo } = useMemo(() => {
    const arr = [];
    for (let i = 0; i <= 24; i++) {
      const t = 0.585 + (i / 24) * 0.125;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      arr.push({
        pos: [pt.x, 0, pt.z],
        yaw: Math.atan2(tan.x, tan.z),
        isPortal: i === 0 || i === 24,
        hasLight: i % 4 === 2,
      });
    }

    // Solid stone headwall with arched tunnel cutout so mountain meets portal flush
    const wall = new THREE.Shape();
    wall.moveTo(-16, -0.5);
    wall.lineTo(-4.65, -0.5);
    wall.absarc(0, 0.2, 4.65, Math.PI, 0, true);
    wall.lineTo(16, -0.5);
    wall.lineTo(15, 13.5);
    wall.lineTo(-15, 13.5);
    wall.closePath();

    return { segments: arr, portalWallGeo: new THREE.ShapeGeometry(wall, 18) };
  }, [curve]);

  return (
    <group>
      {segments.map((s, idx) => (
        <group key={idx} position={s.pos} rotation={[0, s.yaw, 0]}>
          {/* Illuminated Concrete Tunnel Vault */}
          <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
            <cylinderGeometry args={[4.6, 4.6, 6.8, 18, 1, true, Math.PI / 2, Math.PI]} />
            <meshStandardMaterial
              color="#52525b"
              emissive="#292524"
              emissiveIntensity={0.45}
              roughness={0.88}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Solid Mountain Ridge Shell */}
          <mesh position={[0, -0.8, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[14.5, 16.5, 8.2, 10, 1, true, Math.PI / 2, Math.PI]} />
            <meshStandardMaterial color="#5c5952" roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
          {s.isPortal && (
            <group>
              <mesh geometry={portalWallGeo} castShadow receiveShadow>
                <meshStandardMaterial color="#6b665e" roughness={0.92} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0.2, 0]} castShadow>
                <torusGeometry args={[4.65, 0.68, 10, 22, Math.PI]} />
                <meshStandardMaterial color="#78716c" roughness={0.85} />
              </mesh>
            </group>
          )}
          {s.hasLight && (
            <group>
              <mesh position={[3.8, 2.4, 0]}>
                <sphereGeometry args={[0.2, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.8} />
              </mesh>
              <mesh position={[-3.8, 2.4, 0]}>
                <sphereGeometry args={[0.2, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.8} />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

/**
 * Rolling Travel Suitcase prop for waiting/boarding station passengers
 */
function RollingSuitcase({ position = [0, 0, 0], color = '#1e3a8a', rotY = 0 }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.34, 0]} castShadow>
        <boxGeometry args={[0.38, 0.56, 0.24]} />
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.72, -0.06]}>
        <boxGeometry args={[0.16, 0.28, 0.04]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
      </mesh>
      {[-0.14, 0.14].map((x, i) => (
        <mesh key={i} position={[x, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 0.04, 10]} />
          <meshStandardMaterial color="#18181b" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Realistic Rigged Civilian Human (Michelle.glb & readyplayer.me.glb)
 * driven by skeletal Mixamo Walk / Idle clips for natural anatomy, faces, hair, and clothing.
 */
function CivilianPassenger({
  model = 'michelle',
  position = [0, 0.85, 0],
  rotation = [0, 0, 0],
  walking = false,
  walkSpeed = 1.4,
  zStart = -24,
  zEnd = 24,
  phase = 0,
  withLuggage = false,
  luggageColor = '#1e3a8a',
}) {
  const modelPath =
    model === 'rpm' ? '/models/env/readyplayer.me.glb' : '/models/env/Michelle.glb';
  const { scene } = useGLTF(modelPath, '/draco/gltf/');
  const { animations: mixamoClips } = useGLTF('/models/env/Soldier.glb', '/draco/gltf/');

  const rootRef = useRef();
  const mixerRef = useRef();
  const zRef = useRef(zStart);
  const dirRef = useRef(1);

  const { cloned, normScale, groundY } = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    c.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    box.getSize(size);
    const sc = 1.72 / Math.max(size.y, 0.01);
    return { cloned: c, normScale: sc, groundY: -box.min.y * sc };
  }, [scene]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    const clipName = walking ? 'Walk' : 'Idle';
    const baseClip = mixamoClips.find((a) => a.name === clipName) || mixamoClips[0];
    if (baseClip) {
      let targetClip = baseClip;
      if (model === 'rpm') {
        targetClip = baseClip.clone();
        targetClip.tracks = targetClip.tracks.map((tr) => {
          const tClone = tr.clone();
          tClone.name = tClone.name.replace('mixamorig:', '');
          return tClone;
        });
      }
      const action = mixer.clipAction(targetClip);
      action.timeScale = walking ? 0.95 : 1.0;
      action.time = phase % targetClip.duration;
      action.play();
    }
    return () => mixer.stopAllAction();
  }, [cloned, mixamoClips, walking, model, phase]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (mixerRef.current) mixerRef.current.update(delta);

    if (walking && rootRef.current) {
      zRef.current += dirRef.current * walkSpeed * delta;
      if (zRef.current > zEnd) dirRef.current = -1;
      if (zRef.current < zStart) dirRef.current = 1;
      rootRef.current.position.set(position[0], position[1], zRef.current);
      // Michelle & RPM face +Z by default
      rootRef.current.rotation.y = dirRef.current > 0 ? 0 : Math.PI;
    }
  });

  return (
    <group ref={rootRef} position={position} rotation={rotation}>
      <primitive object={cloned} scale={normScale} position={[0, groundY, 0]} />
      {withLuggage && <RollingSuitcase position={[0.42, 0, 0.12]} color={luggageColor} />}
    </group>
  );
}

/**
 * Detailed Railway Station with Stone Platforms, Glass Canopy, Architecture & Civilian Passengers
 */
function RailwayStation({ zCenter = 12, isDestination = false }) {
  const stoneTex = useMemo(() => createPlatformStoneTexture(), []);

  return (
    <group position={[0, 0, zCenter]}>
      {[-4.9, 4.9].map((x, idx) => (
        <group key={idx} position={[x, 0, 0]}>
          <mesh position={[0, 0.42, 0]} receiveShadow castShadow>
            <boxGeometry args={[5.6, 0.85, 76]} />
            <meshStandardMaterial map={stoneTex} roughness={0.86} />
          </mesh>
          <mesh position={[x > 0 ? -2.65 : 2.65, 0.855, 0]}>
            <boxGeometry args={[0.24, 0.02, 76]} />
            <meshStandardMaterial color="#facc15" roughness={0.5} />
          </mesh>
          {[-26, -13, 0, 13, 26].map((cz, cIdx) => (
            <mesh key={cIdx} position={[0, 3.1, cz]} castShadow>
              <cylinderGeometry args={[0.14, 0.16, 4.6, 10]} />
              <meshStandardMaterial color="#1e3a8a" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, 5.4, 0]} castShadow>
            <boxGeometry args={[6.0, 0.18, 68]} />
            <meshPhysicalMaterial
              color="#bae6fd"
              transparent
              opacity={0.52}
              roughness={0.14}
              metalness={0.2}
            />
          </mesh>
          <EnvModel
            assetKey="bench1"
            targetHeight={1.0}
            position={[x > 0 ? 1.2 : -1.2, 0.85, -14]}
            rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          />
          <EnvModel
            assetKey="bench1"
            targetHeight={1.0}
            position={[x > 0 ? 1.2 : -1.2, 0.85, 14]}
            rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          />
          <EnvModel
            assetKey="flowers"
            targetHeight={0.95}
            position={[x > 0 ? 1.8 : -1.8, 0.85, 0]}
          />
          <EnvModel
            assetKey="streetlightDouble"
            targetHeight={6.2}
            position={[x > 0 ? 2.1 : -2.1, 0.85, -24]}
          />
        </group>
      ))}

      {/* Grand Station Concourse Architecture */}
      <EnvModel
        assetKey="story3Balcony"
        targetHeight={16}
        position={[-16, 0, -14]}
        rotation={[0, Math.PI / 2, 0]}
      />
      <EnvModel
        assetKey="building1Large"
        targetHeight={20}
        position={[-17, 0, 8]}
        rotation={[0, Math.PI / 2, 0]}
      />
      <EnvModel
        assetKey="building2Large"
        targetHeight={22}
        position={[17, 0, -6]}
        rotation={[0, -Math.PI / 2, 0]}
      />
      {isDestination && (
        <EnvModel assetKey="building3Big" targetHeight={24} position={[0, 0, -52]} />
      )}

      {/* Realistic Rigged Civilian Station Passengers (waiting with luggage, conversing & walking) */}
      <CivilianPassenger
        model="michelle"
        position={[-3.8, 0.85, -8]}
        rotation={[0, Math.PI / 2, 0]}
        phase={0.3}
        withLuggage
        luggageColor="#1e3a8a"
      />
      <CivilianPassenger
        model="rpm"
        position={[-4.3, 0.85, -7.0]}
        rotation={[0, Math.PI / 1.4, 0]}
        phase={1.1}
      />
      <CivilianPassenger
        model="rpm"
        position={[3.8, 0.85, 6]}
        rotation={[0, -Math.PI / 2, 0]}
        phase={1.8}
        withLuggage
        luggageColor="#b45309"
      />
      <CivilianPassenger
        model="michelle"
        position={[4.1, 0.85, -18]}
        rotation={[0, -Math.PI / 2, 0]}
        phase={2.5}
        withLuggage
        luggageColor="#0f766e"
      />
      <CivilianPassenger
        model="michelle"
        position={[-4.7, 0.85, -18]}
        walking
        zStart={-26}
        zEnd={22}
        walkSpeed={1.45}
        phase={0.6}
      />
      <CivilianPassenger
        model="rpm"
        position={[4.7, 0.85, 14]}
        walking
        zStart={-22}
        zEnd={26}
        walkSpeed={1.35}
        phase={2.0}
      />
    </group>
  );
}

function HighClouds() {
  const groupRef = useRef();
  const cloudTex = useMemo(() => createCloudSpriteTexture(), []);
  const clouds = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 28; i++) {
      arr.push({
        pos: [
          (hash01(i * 1.9 + 5) - 0.5) * 980,
          140 + hash01(i * 3.7 + 9) * 55,
          80 - i * 38 + (hash01(i * 5.1) - 0.5) * 45,
        ],
        scale: [95 + hash01(i * 2.3) * 80, 46 + hash01(i * 4.1) * 24, 1],
      });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.position.x = (groupRef.current.position.x + delta * 0.8) % 120;
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c, idx) => (
        <sprite key={idx} position={c.pos} scale={c.scale}>
          <spriteMaterial map={cloudTex} transparent opacity={0.78} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/**
 * Complete Upgraded 6-Zone Scenic Railway World
 */
export default function RailwayEnv() {
  const curve = useMemo(() => createRailCurve(), []);
  const samples = useMemo(() => curve.getPoints(260), [curve]);

  const ballastTex = useMemo(() => createBallastTexture(), []);
  const ballastGeo = useMemo(() => buildRailRibbonGeometry(curve, 280, -2.35, 2.35, 0.02), [curve]);
  const railLeftGeo = useMemo(() => buildRailRibbonGeometry(curve, 320, -0.78, -0.66, 0.14), [curve]);
  const railRightGeo = useMemo(() => buildRailRibbonGeometry(curve, 320, 0.66, 0.78, 0.14), [curve]);

  const scenery = useMemo(() => {
    const commonTrees = [];
    const commonTrees3 = [];
    const birchTrees = [];
    const pineTrees = [];
    const bushes = [];
    const berryBushes = [];
    const flowers = [];
    const rocksMoss = [];
    const rocksPlain = [];
    const houses1 = [];
    const houses2 = [];
    const balconyHouses = [];

    for (let i = 0; i < 104; i++) {
      const t = 0.09 + (i / 104) * 0.84;
      if (t > 0.37 && t < 0.72) continue;

      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

      for (const side of [-1, 1]) {
        const seed = i * 19 + (side > 0 ? 5 : 11);
        const lateral = 13 + hash01(seed * 1.4) * 48;
        const wx = pt.x + right.x * lateral * side;
        const wz = pt.z + right.z * lateral * side;
        const wy = computeRailTerrainHeight(wx, wz, samples) - 0.15;
        if (wy < -1.0) continue; // keep out of alpine lake

        const rotY = hash01(seed * 2.7) * Math.PI * 2;
        const sc = 0.88 + hash01(seed * 3.9) * 0.5;
        const entry = { position: [wx, wy, wz], rotation: [0, rotY, 0], scale: sc };

        if (t > 0.72) pineTrees.push(entry);
        else if (i % 4 === 0) commonTrees.push(entry);
        else if (i % 4 === 1) birchTrees.push(entry);
        else if (i % 4 === 2) commonTrees3.push(entry);
        else pineTrees.push(entry);

        if (i % 2 === 0) {
          const bLat = 8.5 + hash01(seed * 4.1) * 7;
          const bx = pt.x + right.x * bLat * side;
          const bz = pt.z + right.z * bLat * side;
          const by = computeRailTerrainHeight(bx, bz, samples) - 0.08;
          if (by > -0.8) {
            const bEntry = { position: [bx, by, bz], rotation: [0, rotY, 0], scale: 0.9 };
            if (i % 4 === 0) berryBushes.push(bEntry);
            else bushes.push(bEntry);
          }
        }
        if (i % 3 === 0 && t < 0.37) {
          const fx = pt.x + right.x * 10 * side;
          const fz = pt.z + right.z * 10 * side;
          const fy = computeRailTerrainHeight(fx, fz, samples);
          flowers.push({ position: [fx, fy, fz], rotation: [0, rotY, 0], scale: 1.0 });
        }
        if (i % 3 === 0) {
          const rx = pt.x + right.x * (11 + hash01(seed * 5.2) * 14) * side;
          const rz = pt.z + right.z * (11 + hash01(seed * 5.2) * 14) * side;
          const ry = computeRailTerrainHeight(rx, rz, samples) - 0.1;
          if (ry > -1.0) {
            const rEntry = { position: [rx, ry, rz], rotation: [0, rotY, 0], scale: 1.1 };
            if (side < 0) rocksMoss.push(rEntry);
            else rocksPlain.push(rEntry);
          }
        }
      }
    }

    // Countryside villages in Zone 2 (t = 0.14 .. 0.34)
    [
      { t: 0.16, side: -1, dist: 19, kind: 1 },
      { t: 0.21, side: 1, dist: 21, kind: 2 },
      { t: 0.26, side: -1, dist: 20, kind: 3 },
      { t: 0.31, side: 1, dist: 19, kind: 1 },
      { t: 0.34, side: -1, dist: 22, kind: 2 },
    ].forEach((h) => {
      const pt = curve.getPointAt(h.t);
      const tan = curve.getTangentAt(h.t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const hx = pt.x + right.x * h.dist * h.side;
      const hz = pt.z + right.z * h.dist * h.side;
      const hy = computeRailTerrainHeight(hx, hz, samples) - 0.08;
      const item = {
        position: [hx, hy, hz],
        rotation: [0, Math.atan2(-right.x * h.side, -right.z * h.side), 0],
        scale: 1,
      };
      if (h.kind === 1) houses1.push(item);
      else if (h.kind === 2) houses2.push(item);
      else balconyHouses.push(item);
    });

    return {
      commonTrees,
      commonTrees3,
      birchTrees,
      pineTrees,
      bushes,
      berryBushes,
      flowers,
      rocksMoss,
      rocksPlain,
      houses1,
      houses2,
      balconyHouses,
    };
  }, [curve, samples]);

  return (
    <group>
      <fog attach="fog" args={['#9bc6eb', 175, 920]} />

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

      <hemisphereLight args={['#a4d6ff', '#4b5e3f', 1.15]} />
      <directionalLight
        position={[85, 120, 40]}
        intensity={2.55}
        color="#fff6e3"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-near={10}
        shadow-camera-far={480}
        shadow-camera-left={-200}
        shadow-camera-right={200}
        shadow-camera-top={200}
        shadow-camera-bottom={-200}
      />
      <directionalLight position={[-60, 45, -240]} intensity={0.75} color="#b8dcff" />

      <RailwayLandscape samples={samples} />

      <mesh geometry={ballastGeo} receiveShadow>
        <meshStandardMaterial map={ballastTex} roughness={0.95} />
      </mesh>
      <mesh geometry={railLeftGeo} receiveShadow>
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh geometry={railRightGeo} receiveShadow>
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
      </mesh>

      <RailTrackInfrastructure curve={curve} />

      {/* Zone 1: Departure Grand Station */}
      <RailwayStation zCenter={12} />

      {/* Zone 2: Countryside Level Crossing */}
      {(() => {
        const pt = curve.getPointAt(0.25);
        const tan = curve.getTangentAt(0.25).normalize();
        const yaw = Math.atan2(tan.x, tan.z);
        return (
          <group position={[pt.x, 0.04, pt.z]} rotation={[0, yaw, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[36, 6.5]} />
              <meshStandardMaterial color="#334155" roughness={0.88} />
            </mesh>
            {[-3.4, 3.4].map((x, i) => (
              <mesh key={i} position={[x, 1.1, 3.6]} rotation={[0, 0, x > 0 ? 0.12 : -0.12]}>
                <boxGeometry args={[0.14, 2.2, 0.14]} />
                <meshStandardMaterial color="#ef4444" roughness={0.5} />
              </mesh>
            ))}
          </group>
        );
      })()}

      {/* Zone 3: River Gorge, Waterfall & Steel Truss Viaduct Bridge */}
      <RailwayViaductBridge curve={curve} />

      {/* Zone 4: Mountain Tunnel */}
      <MountainTunnel curve={curve} />

      {/* Lush Varied Vegetation, Flowers, Rocks & Village Architecture */}
      <EnvModelGroup assetKey="commonTree1" targetHeight={9.2} items={scenery.commonTrees} />
      <EnvModelGroup assetKey="commonTree3" targetHeight={8.8} items={scenery.commonTrees3} />
      <EnvModelGroup assetKey="birchTree1" targetHeight={9.0} items={scenery.birchTrees} />
      <EnvModelGroup assetKey="pineTree2" targetHeight={11.2} items={scenery.pineTrees} />
      <EnvModelGroup assetKey="bush1" targetHeight={1.8} items={scenery.bushes} />
      <EnvModelGroup assetKey="bushBerries1" targetHeight={1.9} items={scenery.berryBushes} />
      <EnvModelGroup assetKey="flowers" targetHeight={0.95} items={scenery.flowers} />
      <EnvModelGroup assetKey="rockMoss2" targetHeight={2.8} items={scenery.rocksMoss} />
      <EnvModelGroup assetKey="rock4" targetHeight={2.4} items={scenery.rocksPlain} />
      <EnvModelGroup assetKey="house1" targetHeight={7.8} items={scenery.houses1} />
      <EnvModelGroup assetKey="house2" targetHeight={8.2} items={scenery.houses2} />
      <EnvModelGroup assetKey="storyBalcony" targetHeight={11.0} items={scenery.balconyHouses} />

      {/* Destination terminus removed — train continues through MountainTunnel to About island */}
    </group>
  );
}
