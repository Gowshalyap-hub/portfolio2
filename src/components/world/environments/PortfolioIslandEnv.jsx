import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EnvModel } from './CarEnvironmentAssets';

useGLTF.preload('/models/env/Michelle.glb', '/draco/gltf/');
useGLTF.preload('/models/env/readyplayer.me.glb', '/draco/gltf/');
useGLTF.preload('/models/env/Soldier.glb', '/draco/gltf/');
useGLTF.preload('/models/env/Stork.glb', '/draco/gltf/');
useGLTF.preload('/models/env/Flamingo.glb', '/draco/gltf/');

function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 5 Destination Building Pads & Camera Framing Targets
 * IDs match DESTINATIONS in src/data/portfolioData.js
 */
export const ISLAND_DISTRICTS = [
  {
    id: 'origin',
    label: 'About Me',
    title: 'My Origin',
    pos: [0, 4.6, -50],
    rotY: 0,
    padRadius: 19,
    accent: '#f59e0b',
    camOffset: [22, 16, 32],
    lookOffset: [0, 6, 0],
  },
  {
    id: 'innovation-island',
    label: 'Projects',
    title: 'Innovation Island',
    pos: [-64, 3.6, -14],
    rotY: 0.42,
    padRadius: 19,
    accent: '#38bdf8',
    camOffset: [26, 15, 26],
    lookOffset: [0, 6, 0],
  },
  {
    id: 'tech-city',
    label: 'Skills',
    title: 'Technology City',
    pos: [64, 3.6, -14],
    rotY: -0.42,
    padRadius: 19,
    accent: '#2563eb',
    camOffset: [-26, 16, 26],
    lookOffset: [0, 6, 0],
  },
  {
    id: 'achievement-mountain',
    label: 'Achievements',
    title: 'Achievement Mountain',
    pos: [-46, 4.8, 52],
    rotY: 0.68,
    padRadius: 18,
    accent: '#fbbf24',
    camOffset: [24, 15, 24],
    lookOffset: [0, 5.5, 0],
  },
  {
    id: 'connection-harbour',
    label: 'Contact',
    title: 'Connection Harbour',
    pos: [52, 2.5, 56],
    rotY: -0.62,
    padRadius: 18,
    accent: '#14b8a6',
    camOffset: [-24, 14, 24],
    lookOffset: [0, 5, 0],
  },
];

export const PLAZA_OVERVIEW = {
  id: 'plaza',
  label: 'Island Overview',
  pos: [0, 3.2, 0],
  camPos: [0, 74, 138],
  lookAt: [0, 4, -6],
};

/**
 * Deterministic terrain height for the continuous 3D tropical island.
 * Includes flattened terraces for Central Plaza + 5 Building Pads,
 * coastal beaches, scenic northern mountain ridge, and a southeast cove inlet.
 */
export function getIslandHeight(x, z) {
  // Organic island coastline radius (stretched slightly E-W, bay indented SE)
  const angle = Math.atan2(z, x);
  const coastNoise =
    Math.sin(angle * 3.0 + 0.4) * 14 +
    Math.cos(angle * 5.0 - 1.1) * 8 +
    Math.sin(angle * 7.0 + 2.0) * 4;
  // Carve a natural harbour bay around SE (near Contact at x=52, z=56)
  const bayDist = Math.hypot(x - 76, z - 82);
  const bayCarve = Math.exp(-(bayDist * bayDist) / (34 * 34)) * 34;

  const r = Math.hypot(x * 0.92, z * 0.98) + bayCarve;
  const coastR = 132 + coastNoise;

  // Base landmass falloff from coast into ocean floor (-10m)
  const landMask = 1 - smoothstep(coastR - 26, coastR + 10, r);
  let h = -8.5 + landMask * 11.4;

  // Gentle rolling tropical terrain
  const hills =
    Math.sin(x * 0.032 + 0.6) * Math.cos(z * 0.028 - 0.3) * 2.2 +
    Math.sin(x * 0.068 - z * 0.052) * 0.9;
  h += hills * smoothstep(0.25, 0.75, landMask);

  // Scenic Northern Mountain Range backdrop (z < -68)
  const mtn1 = Math.exp(-((x + 34) ** 2 + (z + 102) ** 2) / (34 * 34)) * 28;
  const mtn2 = Math.exp(-((x - 14) ** 2 + (z + 112) ** 2) / (38 * 38)) * 34;
  const mtn3 = Math.exp(-((x - 56) ** 2 + (z + 96) ** 2) / (30 * 30)) * 24;
  const mtn4 = Math.exp(-((x + 76) ** 2 + (z + 78) ** 2) / (28 * 28)) * 19;
  h += (mtn1 + mtn2 + mtn3 + mtn4) * smoothstep(0.2, 0.85, landMask);

  // Coastal Creek / Inlet under the bridge at (x ~ 24, z ~ 44)
  const creekDist = Math.abs(x - (20 + Math.sin(z * 0.05) * 6));
  if (z > 24 && z < 88) {
    const creekMask = 1 - smoothstep(3.5, 11.5, creekDist);
    const zMask = smoothstep(24, 34, z);
    h = THREE.MathUtils.lerp(h, -1.6, creekMask * zMask * 0.85);
  }

  // Flatten Central Plaza (0, 0) at y = 3.2
  const plazaDist = Math.hypot(x, z);
  const plazaBlend = 1 - smoothstep(18, 30, plazaDist);
  h = THREE.MathUtils.lerp(h, 3.2, plazaBlend);

  // Flatten each of the 5 Building Pads
  for (let i = 0; i < ISLAND_DISTRICTS.length; i += 1) {
    const d = ISLAND_DISTRICTS[i];
    const dist = Math.hypot(x - d.pos[0], z - d.pos[2]);
    const blend = 1 - smoothstep(d.padRadius - 4, d.padRadius + 10, dist);
    h = THREE.MathUtils.lerp(h, d.pos[1], blend);
  }

  return h;
}

/**
 * Sky Dome with warm tropical sun & horizon atmospheric scatter
 */
function IslandSkyDome() {
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0.55, 0.42, -0.72).normalize() },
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
            vec3 zenith = vec3(0.05, 0.28, 0.66);
            vec3 midSky = vec3(0.18, 0.54, 0.90);
            vec3 horizon = vec3(0.68, 0.87, 0.98);
            vec3 lower = vec3(0.36, 0.62, 0.86);
            vec3 col = h >= 0.0
              ? mix(horizon, mix(midSky, zenith, smoothstep(0.08, 0.65, h)), smoothstep(0.0, 0.28, h))
              : mix(horizon, lower, smoothstep(0.0, -0.2, h));
            float sunDot = max(dot(d, uSunDir), 0.0);
            col += vec3(1.0, 0.93, 0.78) * pow(sunDot, 20.0) * 0.40;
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
    <mesh renderOrder={-10}>
      <sphereGeometry args={[1100, 48, 32]} />
      <primitive object={skyMat} attach="material" />
    </mesh>
  );
}

/**
 * Animated GLSL Tropical Ocean surrounding the island with turquoise shallows & shoreline foam
 */
function IslandOceanWater() {
  const matRef = useRef();

  const oceanMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.55, 0.42, -0.72).normalize() },
          uFogColor: { value: new THREE.Color('#a7d4f2') },
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          varying vec3 vWorldPos;
          varying float vWaveH;

          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            float x = wp.x;
            float z = wp.z;
            float w1 = sin(x * 0.045 + uTime * 1.05) * cos(z * 0.038 + uTime * 0.85) * 0.34;
            float w2 = sin((x * 0.7 + z * 0.5) * 0.07 - uTime * 1.35) * 0.18;
            float w3 = cos((x * -0.4 + z * 0.85) * 0.11 + uTime * 1.65) * 0.09;
            float h = w1 + w2 + w3;
            wp.y += h;
            vWaveH = h;
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uSunDir;
          uniform vec3 uFogColor;
          varying vec3 vWorldPos;
          varying float vWaveH;

          void main() {
            vec2 p = vWorldPos.xz;
            float r = length(vec2(p.x * 0.92, p.y * 0.98));

            // Micro-ripple normal
            float nx =
              cos(p.x * 0.24 + uTime * 1.7) * 0.07 +
              sin((p.x * 0.7 + p.y * 0.5) * 0.52 - uTime * 2.3) * 0.045 +
              cos(p.x * 1.15 - p.y * 0.8 + uTime * 2.9) * 0.025;
            float nz =
              sin(p.y * 0.22 + uTime * 1.5) * 0.07 +
              cos((p.x * -0.4 + p.y * 0.85) * 0.48 + uTime * 2.1) * 0.045 +
              sin(p.x * 0.85 + p.y * 1.1 - uTime * 2.7) * 0.025;
            vec3 N = normalize(vec3(nx, 1.0, nz));
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = normalize(uSunDir);

            // Shallow turquoise ring near coast (~125-160m) transitioning to deep sapphire
            float shallow = 1.0 - smoothstep(115.0, 175.0, r);
            vec3 deepCol = vec3(0.015, 0.14, 0.34);
            vec3 midCol = vec3(0.03, 0.34, 0.58);
            vec3 shallowCol = vec3(0.08, 0.64, 0.74);

            vec3 baseCol = mix(deepCol, midCol, smoothstep(-0.35, 0.35, vWaveH));
            baseCol = mix(baseCol, shallowCol, shallow * 0.82);

            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
            vec3 skyRefl = vec3(0.45, 0.74, 0.96);
            baseCol = mix(baseCol, skyRefl, clamp(fresnel * 0.62, 0.0, 0.72));

            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), 220.0);
            baseCol += vec3(1.0, 0.96, 0.86) * spec * 1.4;

            // Gentle shoreline foam ripple
            float foamWave = sin(r * 0.42 - uTime * 1.8) * 0.5 + 0.5;
            float shoreFoam = shallow * smoothstep(0.65, 0.95, foamWave) * 0.32;
            baseCol = mix(baseCol, vec3(0.92, 0.98, 1.0), shoreFoam);

            float dist = length(cameraPosition - vWorldPos);
            float fogFactor = smoothstep(260.0, 920.0, dist);
            baseCol = mix(baseCol, uFogColor, fogFactor);

            gl_FragColor = vec4(baseCol, 1.0);
          }
        `,
      }),
    []
  );

  useFrame((_, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
      <planeGeometry args={[1400, 1400, 160, 160]} />
      <primitive ref={matRef} object={oceanMat} attach="material" />
    </mesh>
  );
}

/**
 * Continuous Displaced 3D Island Terrain Mesh with vertex-colored sand, grass, cliffs & peaks
 */
function IslandTerrain() {
  const terrainGeo = useMemo(() => {
    const size = 320;
    const segs = 160;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cDeepSand = new THREE.Color('#d4b483');
    const cBeachSand = new THREE.Color('#ecd6a9');
    const cLushGrass = new THREE.Color('#3e8e41');
    const cRichMeadow = new THREE.Color('#2f7336');
    const cHillForest = new THREE.Color('#245a2e');
    const cCliffRock = new THREE.Color('#6c7278');
    const cPeakSnow = new THREE.Color('#cbd5e1');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getIslandHeight(x, z);
      pos.setY(i, y);

      const n = hash01(x * 0.37 + z * 0.71);
      if (y < 0.25) {
        tmp.copy(cDeepSand);
      } else if (y < 1.7) {
        tmp.copy(cBeachSand).lerp(cLushGrass, smoothstep(0.85, 1.7, y));
      } else if (y < 8.0) {
        tmp.copy(cLushGrass).lerp(cRichMeadow, n * 0.65);
      } else if (y < 16.0) {
        tmp.copy(cRichMeadow).lerp(cHillForest, smoothstep(8.0, 15.0, y));
      } else if (y < 27.0) {
        tmp.copy(cHillForest).lerp(cCliffRock, smoothstep(14.5, 22.0, y));
      } else {
        tmp.copy(cCliffRock).lerp(cPeakSnow, smoothstep(26.5, 34.0, y));
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={terrainGeo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.88} metalness={0.04} />
    </mesh>
  );
}

/**
 * Helper: build an elevated terrain-hugging ribbon geometry along a CatmullRomCurve3
 * Uses upward (+Y) winding indices (a, b, c, b, d, c).
 */
function buildTerrainRibbon(curve, width, segments = 96, yOffset = 0.08) {
  const pts = curve.getSpacedPoints(segments);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const t = i / (pts.length - 1);
    const tangent = curve.getTangent(t).setY(0).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x);

    const leftPt = p.clone().addScaledVector(right, -width * 0.5);
    const rightPt = p.clone().addScaledVector(right, width * 0.5);

    const yCenter = Math.max(getIslandHeight(p.x, p.z), 1.8) + yOffset;
    const yL = Math.max(getIslandHeight(leftPt.x, leftPt.z), yCenter - 0.15) + yOffset;
    const yR = Math.max(getIslandHeight(rightPt.x, rightPt.z), yCenter - 0.15) + yOffset;

    positions.push(leftPt.x, yL, leftPt.z);
    positions.push(rightPt.x, yR, rightPt.z);
    uvs.push(0, t * 18, 1, t * 18);

    if (i < pts.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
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
 * Connected Road Network, Radial Pedestrian Walkways, Central Plaza & Scenic Bridge
 */
function IslandRoadAndPlazaNetwork() {
  const { loopRoadGeo, radialPaths, crosswalkMarkings } = useMemo(() => {
    // Outer ring boulevard connecting all 5 districts
    const ringCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0, -28),
        new THREE.Vector3(-36, 0, -24),
        new THREE.Vector3(-48, 0, 2),
        new THREE.Vector3(-32, 0, 34),
        new THREE.Vector3(0, 0, 36),
        new THREE.Vector3(34, 0, 38),
        new THREE.Vector3(48, 0, 2),
        new THREE.Vector3(36, 0, -24),
      ],
      true,
      'catmullrom',
      0.5
    );
    const loopGeo = buildTerrainRibbon(ringCurve, 6.2, 140, 0.08);

    // 5 radial stone pedestrian walkways from Central Plaza to each building forecourt
    const radials = ISLAND_DISTRICTS.map((d) => {
      const dir = new THREE.Vector3(d.pos[0], 0, d.pos[2]).normalize();
      const start = dir.clone().multiplyScalar(15);
      const mid = dir.clone().multiplyScalar(Math.hypot(d.pos[0], d.pos[2]) * 0.55);
      const end = new THREE.Vector3(d.pos[0], 0, d.pos[2]).addScaledVector(dir, -13);
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      return buildTerrainRibbon(curve, 3.6, 48, 0.11);
    });

    // Bridge connector path across southeast creek toward Contact
    const bridgeWalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-26, 0, 48),
      new THREE.Vector3(-2, 0, 48),
      new THREE.Vector3(21, 0, 48),
      new THREE.Vector3(42, 0, 52),
    ]);
    radials.push(buildTerrainRibbon(bridgeWalkCurve, 3.4, 48, 0.1));

    // Subtle stone plaza border rings
    const markings = ringCurve.getSpacedPoints(36).map((pt, idx) => {
      const tan = ringCurve.getTangent(idx / 36).setY(0).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      const y = Math.max(getIslandHeight(pt.x, pt.z), 1.8) + 0.13;
      return { pos: [pt.x, y, pt.z], yaw };
    });

    return { loopRoadGeo: loopGeo, radialPaths: radials, crosswalkMarkings: markings };
  }, []);

  const fountainWaterRef = useRef();
  useFrame(({ clock }) => {
    if (fountainWaterRef.current) {
      const t = clock.getElapsedTime();
      fountainWaterRef.current.scale.y = 1 + Math.sin(t * 4.5) * 0.12;
      fountainWaterRef.current.rotation.y = t * 0.8;
    }
  });

  return (
    <group>
      {/* Paved Asphalt Ring Boulevard */}
      <mesh geometry={loopRoadGeo} receiveShadow>
        <meshStandardMaterial color="#334155" roughness={0.82} metalness={0.08} />
      </mesh>

      {/* Dashed Centerline Strips */}
      {crosswalkMarkings.map((m, idx) => (
        <mesh key={idx} position={m.pos} rotation={[-Math.PI / 2, 0, m.yaw]}>
          <planeGeometry args={[0.24, 1.8]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
      ))}

      {/* Stone Pedestrian Pathways */}
      {radialPaths.map((geo, idx) => (
        <mesh key={idx} geometry={geo} receiveShadow>
          <meshStandardMaterial color="#cbd5e1" roughness={0.78} metalness={0.05} />
        </mesh>
      ))}

      {/* Central Grand Plaza (0, 3.2, 0) */}
      <group position={[0, 3.28, 0]}>
        {/* Outer Travertine Disc */}
        <mesh receiveShadow>
          <cylinderGeometry args={[19, 19.8, 0.3, 48]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.75} metalness={0.06} />
        </mesh>
        {/* Inner Compass Ring */}
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[14.5, 14.5, 0.28, 48]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.19, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[11.2, 11.8, 48]} />
          <meshStandardMaterial color="#0ea5e9" roughness={0.4} metalness={0.2} />
        </mesh>

        {/* Central Landmark Tiered Fountain */}
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[5.4, 5.8, 0.65, 36]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <cylinderGeometry args={[4.8, 4.8, 0.08, 36]} />
          <meshStandardMaterial color="#0284c7" roughness={0.15} metalness={0.35} />
        </mesh>
        <mesh position={[0, 1.5, 0]} castShadow>
          <cylinderGeometry args={[1.1, 1.6, 1.6, 24]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.35, 0]} castShadow>
          <cylinderGeometry args={[2.5, 1.5, 0.45, 28]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
        </mesh>
        <mesh position={[0, 3.25, 0]} castShadow>
          <cylinderGeometry args={[0.45, 0.75, 1.5, 20]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.35} />
        </mesh>
        {/* Animated Water Plume */}
        <mesh ref={fountainWaterRef} position={[0, 4.45, 0]}>
          <coneGeometry args={[0.9, 1.5, 16, 1, true]} />
          <meshStandardMaterial
            color="#7dd3fc"
            transparent
            opacity={0.7}
            roughness={0.1}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Scenic Arched Stone & Timber Bridge over SE Creek (x=20, z=48) */}
      <group position={[20, 2.75, 48]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[14, 0.6, 4.6]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.35, 0]} receiveShadow>
          <boxGeometry args={[13.6, 0.22, 4.0]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
        </mesh>
        {[-2.1, 2.1].map((zOff, i) => (
          <group key={i} position={[0, 0.8, zOff]}>
            <mesh castShadow>
              <boxGeometry args={[13.8, 0.16, 0.22]} />
              <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.4} />
            </mesh>
            {[-5.5, -2.7, 0, 2.7, 5.5].map((xOff, j) => (
              <mesh key={j} position={[xOff, -0.35, 0]} castShadow>
                <boxGeometry args={[0.28, 0.85, 0.28]} />
                <meshStandardMaterial color="#64748b" roughness={0.7} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * Crisp Canvas-Textured Architectural Monument Sign for each building
 */
function BuildingSign({ title, subtitle, accent = '#38bdf8', position = [0, 0, 13.5], rotation = [0, 0, 0] }) {
  const signTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 172);

    ctx.fillStyle = accent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(subtitle.toUpperCase(), 256, 68);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(title, 256, 132);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [title, subtitle, accent]);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.4, 1.4, 0.45]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.35} />
      </mesh>
      <mesh position={[0, 1.95, 0]} castShadow>
        <boxGeometry args={[4.8, 1.8, 0.3]} />
        <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.95, 0.17]}>
        <planeGeometry args={[4.5, 1.6]} />
        <meshStandardMaterial map={signTex} roughness={0.35} />
      </mesh>
    </group>
  );
}

/**
 * 1. ABOUT ME — Central Landmark Pavilion (Limestone, Glass Rotunda & Cantilevered Roof)
 */
function AboutMeBuilding() {
  return (
    <group>
      {/* Stepped Granite Plinth */}
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[12.5, 13.5, 0.8, 36]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[10.5, 11.2, 0.5, 36]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.55} />
      </mesh>

      {/* Main Glass Atrium Drum */}
      <mesh position={[0, 4.4, 0]} castShadow>
        <cylinderGeometry args={[8.4, 8.4, 6.4, 32]} />
        <meshPhysicalMaterial
          color="#bae6fd"
          roughness={0.1}
          metalness={0.15}
          transmission={0.35}
          thickness={0.5}
        />
      </mesh>

      {/* Inner Warm Core */}
      <mesh position={[0, 4.4, 0]}>
        <cylinderGeometry args={[6.4, 6.4, 6.2, 24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>

      {/* 12 Limestone Architectural Columns */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * 9.5, 4.5, Math.cos(a) * 9.5]}
            castShadow
          >
            <cylinderGeometry args={[0.36, 0.42, 6.6, 14]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.45} />
          </mesh>
        );
      })}

      {/* Cantilevered Roof Ring + Skylight Dome */}
      <mesh position={[0, 8.1, 0]} castShadow>
        <cylinderGeometry args={[11.6, 10.8, 0.9, 36]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.15} />
      </mesh>
      <mesh position={[0, 8.56, 0]}>
        <cylinderGeometry args={[11.7, 11.7, 0.16, 36]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.65} />
      </mesh>
      <mesh position={[0, 9.4, 0]} castShadow>
        <sphereGeometry args={[5.5, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
        <meshPhysicalMaterial color="#7dd3fc" roughness={0.08} metalness={0.2} />
      </mesh>

      <BuildingSign title="About Me" subtitle="My Origin · Landmark" accent="#f59e0b" />
    </group>
  );
}

/**
 * 2. PROJECTS — Premium Glass Technology Exhibition Building
 */
function ProjectsBuilding() {
  return (
    <group>
      {/* Stone Terrace Base */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[22, 0.9, 16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.72} />
      </mesh>

      {/* Sweeping Curtain-Wall Glass Hall */}
      <mesh position={[0, 4.9, 0]} castShadow>
        <boxGeometry args={[18, 8.2, 12.2]} />
        <meshPhysicalMaterial
          color="#7dd3fc"
          roughness={0.08}
          metalness={0.22}
          transmission={0.38}
          thickness={0.6}
        />
      </mesh>

      {/* Internal Exhibition Floors */}
      <mesh position={[0, 4.4, 0]}>
        <boxGeometry args={[16.2, 0.35, 10.6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>

      {/* Steel Diagrid / Mullion Ribs */}
      {[-7.5, -3.75, 0, 3.75, 7.5].map((x, idx) => (
        <mesh key={idx} position={[x, 4.9, 0]} castShadow>
          <boxGeometry args={[0.35, 8.5, 12.6]} />
          <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.7} />
        </mesh>
      ))}

      {/* Cantilevered Floating Canopy Roof */}
      <mesh position={[0, 9.35, 0.8]} rotation={[-0.05, 0, 0]} castShadow>
        <boxGeometry args={[20.5, 0.65, 15.2]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.45} />
      </mesh>
      <mesh position={[0, 9.7, 0.8]} rotation={[-0.05, 0, 0]}>
        <boxGeometry args={[20.6, 0.14, 15.3]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.45} />
      </mesh>

      <BuildingSign title="Projects" subtitle="Glass Tech Exhibition" accent="#38bdf8" />
    </group>
  );
}

/**
 * 3. SKILLS — Modern Blue-Accented Technology Hub
 */
function SkillsBuilding() {
  return (
    <group>
      {/* Campus Platform */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[21, 0.9, 17]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
      </mesh>

      {/* Lower Wing */}
      <mesh position={[-3.2, 3.9, 0]} castShadow>
        <boxGeometry args={[11, 6.2, 12]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} metalness={0.15} />
      </mesh>

      {/* Tall Blue-Accented Tech Tower */}
      <mesh position={[4.2, 6.2, -0.5]} castShadow>
        <boxGeometry args={[8.2, 10.8, 10.4]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.3} metalness={0.55} />
      </mesh>

      {/* Glass Ribbon Windows */}
      {[2.6, 5.2, 7.8, 10.2].map((y, idx) => (
        <mesh key={idx} position={[4.2, y, -0.5]}>
          <boxGeometry args={[8.4, 1.1, 10.6]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.12} metalness={0.6} />
        </mesh>
      ))}

      {/* Vertical Royal-Blue Architectural Fins */}
      {[-7.5, -4.5, -1.5].map((x, idx) => (
        <mesh key={idx} position={[x, 4.1, 6.15]} castShadow>
          <boxGeometry args={[0.35, 6.6, 0.5]} />
          <meshStandardMaterial color="#2563eb" roughness={0.35} metalness={0.5} />
        </mesh>
      ))}

      {/* Rooftop Tech Array */}
      <mesh position={[4.2, 12.4, -0.5]} castShadow>
        <cylinderGeometry args={[0.14, 0.25, 2.2, 12]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
      </mesh>

      <BuildingSign title="Skills" subtitle="Technology Hub" accent="#3b82f6" />
    </group>
  );
}

/**
 * 4. ACHIEVEMENTS — Elegant Gallery with Subtle Gold Architectural Details
 */
function AchievementsBuilding() {
  return (
    <group>
      {/* Grand Stone Stairs / Terrace */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[20, 1.0, 16]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.68} />
      </mesh>

      {/* Main Travertine Gallery Volume */}
      <mesh position={[0, 4.6, -0.6]} castShadow>
        <boxGeometry args={[16.5, 7.2, 11.2]} />
        <meshStandardMaterial color="#fafaf9" roughness={0.5} />
      </mesh>

      {/* Recessed Glass Gallery Bays */}
      <mesh position={[0, 4.3, 5.05]}>
        <boxGeometry args={[12.5, 5.2, 0.2]} />
        <meshStandardMaterial color="#bae6fd" roughness={0.15} metalness={0.4} />
      </mesh>

      {/* Gold Pilasters & Cornice Trim */}
      {[-7.2, -3.6, 0, 3.6, 7.2].map((x, idx) => (
        <mesh key={idx} position={[x, 4.6, 5.2]} castShadow>
          <boxGeometry args={[0.45, 7.2, 0.55]} />
          <meshStandardMaterial color="#d97706" roughness={0.28} metalness={0.72} />
        </mesh>
      ))}
      <mesh position={[0, 8.45, -0.4]} castShadow>
        <boxGeometry args={[17.6, 0.6, 12.4]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.28} metalness={0.72} />
      </mesh>
      <mesh position={[0, 9.0, -0.4]} castShadow>
        <boxGeometry args={[16.2, 0.65, 11.0]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.5} />
      </mesh>

      <BuildingSign title="Achievements" subtitle="Honors & Gallery" accent="#fbbf24" />
    </group>
  );
}

/**
 * 5. CONTACT — Welcoming Coastal Communication Centre & Harbour Pier
 */
function ContactBuilding() {
  return (
    <group>
      {/* Coastal Deck Terrace */}
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[19, 0.8, 15]} />
        <meshStandardMaterial color="#d6c29f" roughness={0.75} />
      </mesh>

      {/* Warm Timber & Glass Coastal Pavilion */}
      <mesh position={[-1.5, 3.4, -0.5]} castShadow>
        <boxGeometry args={[13.5, 5.4, 10.2]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      <mesh position={[-1.5, 3.2, 4.65]}>
        <boxGeometry args={[11.2, 4.2, 0.25]} />
        <meshStandardMaterial color="#99f6e4" roughness={0.14} metalness={0.35} />
      </mesh>

      {/* Sloped Coastal Roof */}
      <mesh position={[-1.5, 6.6, -0.5]} rotation={[0.08, 0, 0]} castShadow>
        <boxGeometry args={[15.5, 0.55, 12.6]} />
        <meshStandardMaterial color="#0f766e" roughness={0.45} metalness={0.25} />
      </mesh>

      {/* Coastal Beacon / Communication Spire */}
      <mesh position={[6.5, 5.2, -2.5]} castShadow>
        <cylinderGeometry args={[0.55, 0.95, 9.5, 16]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
      </mesh>
      <mesh position={[6.5, 10.3, -2.5]}>
        <sphereGeometry args={[0.7, 16, 16]} />
        <meshStandardMaterial color="#2dd4bf" emissive="#14b8a6" emissiveIntensity={0.9} />
      </mesh>

      <BuildingSign title="Contact" subtitle="Coastal Centre" accent="#14b8a6" />
    </group>
  );
}

/**
 * Selectable District Wrapper with Hover/Selected Highlight Ring
 */
function SelectableDistrict({
  district,
  isSelected,
  isHovered,
  onSelect,
  onHoverChange,
  children,
}) {
  const ringRef = useRef();

  useFrame(({ clock }) => {
    if (ringRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 3.0) * 0.03;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group
      position={district.pos}
      rotation={[0, district.rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(district.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        onHoverChange(district.id);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
        onHoverChange(null);
      }}
    >
      {children}

      {/* Interactive Selection / Hover Ring */}
      {(isSelected || isHovered) && (
        <mesh
          ref={ringRef}
          position={[0, 0.25, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[14.8, 15.8, 48]} />
          <meshStandardMaterial
            color={district.accent}
            emissive={district.accent}
            emissiveIntensity={isSelected ? 1.1 : 0.6}
            transparent
            opacity={isSelected ? 0.9 : 0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

/**
 * Rigged Civilian Pedestrian walking around the Central Plaza & Pathways
 */
function IslandPedestrian({ modelPath, pathRadius, speed, phase, scale = 1.0 }) {
  const groupRef = useRef();
  const { scene } = useGLTF(modelPath, '/draco/gltf/');
  const { animations: walkAnims } = useGLTF('/models/env/Soldier.glb', '/draco/gltf/');

  const cloned = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);

  const mixer = useMemo(() => new THREE.AnimationMixer(cloned), [cloned]);

  useEffect(() => {
    const clip = walkAnims.find((a) => a.name.toLowerCase().includes('walk')) || walkAnims[0];
    if (!clip) return undefined;
    const action = mixer.clipAction(clip);
    action.play();
    return () => action.stop();
  }, [mixer, walkAnims]);

  useFrame(({ clock }, delta) => {
    mixer.update(Math.min(delta, 0.05) * 1.15);
    if (!groupRef.current) return;
    const t = clock.getElapsedTime() * speed + phase;
    const x = Math.cos(t) * pathRadius;
    const z = Math.sin(t) * pathRadius;
    const y = Math.max(getIslandHeight(x, z), 3.1) + 0.18;
    groupRef.current.position.set(x, y, z);
    // Tangent heading
    const dx = -Math.sin(t);
    const dz = Math.cos(t);
    groupRef.current.rotation.y = Math.atan2(dx, dz);
  });

  return <primitive ref={groupRef} object={cloned} scale={scale} />;
}

/**
 * Animated Seabird soaring peacefully above the island coastline
 */
function IslandSeabird({ modelPath, radius, altitude, speed, phase }) {
  const groupRef = useRef();
  const { scene, animations } = useGLTF(modelPath, '/draco/gltf/');
  const cloned = useMemo(() => cloneSkinned(scene), [scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(cloned), [cloned]);

  useEffect(() => {
    if (!animations || animations.length === 0) return undefined;
    const action = mixer.clipAction(animations[0]);
    action.play();
    return () => action.stop();
  }, [mixer, animations]);

  useFrame(({ clock }, delta) => {
    mixer.update(Math.min(delta, 0.05));
    if (!groupRef.current) return;
    const t = clock.getElapsedTime() * speed + phase;
    const x = Math.cos(t) * radius;
    const z = Math.sin(t) * radius;
    const y = altitude + Math.sin(t * 2.2) * 2.2;
    groupRef.current.position.set(x, y, z);
    groupRef.current.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
  });

  return <primitive ref={groupRef} object={cloned} scale={1.15} />;
}

/**
 * Procedural Tropical Foliage, Rocks, Streetlights, Benches & Harbour Pier Props
 */
function IslandVegetationAndProps() {
  const { trees, bushes, rocks, lights, benches } = useMemo(() => {
    const tList = [];
    const bList = [];
    const rList = [];
    const lList = [];
    const bnList = [];

    // Helper: check distance from Central Plaza & all 5 buildings so trees never block roads/buildings
    const isClearOfBuildings = (x, z) => {
      if (Math.hypot(x, z) < 25) return false;
      for (let i = 0; i < ISLAND_DISTRICTS.length; i += 1) {
        const d = ISLAND_DISTRICTS[i];
        if (Math.hypot(x - d.pos[0], z - d.pos[2]) < 21) return false;
      }
      // Keep radial paths clear
      const ringR = Math.hypot(x, z);
      if (ringR > 30 && ringR < 49) return false;
      return true;
    };

    // Scatter 85 varied trees naturally across beaches, hills & mountain slopes
    for (let i = 0; i < 140 && tList.length < 85; i += 1) {
      const a = hash01(i * 3.1) * Math.PI * 2;
      const r = 28 + hash01(i * 7.3) * 95;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = getIslandHeight(x, z);
      if (y < 1.1 || y > 22 || !isClearOfBuildings(x, z)) continue;

      let model = 'commonTree1';
      if (y < 2.8) model = 'palmTree1';
      else if (y > 11) model = 'pineTree2';
      else if (hash01(i * 11.7) > 0.55) model = 'birchTree1';
      else if (hash01(i * 5.9) > 0.5) model = 'commonTree3';

      tList.push({
        model,
        pos: [x, y - 0.1, z],
        rotY: hash01(i * 13.1) * Math.PI * 2,
        targetHeight: model === 'palmTree1' ? 9.5 + hash01(i) * 3.5 : 8.5 + hash01(i * 2) * 4.5,
      });
    }

    // Coastal boulders & moss rocks along shoreline and foothills
    for (let i = 0; i < 40; i += 1) {
      const a = (i / 40) * Math.PI * 2 + hash01(i * 2.3) * 0.12;
      const r = 108 + hash01(i * 4.7) * 18;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = getIslandHeight(x, z);
      if (y < -0.8 || y > 5.0) continue;
      rList.push({
        model: i % 2 === 0 ? 'rock4' : 'rockMoss2',
        pos: [x, y - 0.3, z],
        rotY: hash01(i * 9.1) * Math.PI * 2,
        targetHeight: 2.2 + hash01(i * 6.3) * 2.4,
      });
    }

    // Bushes & Flowers framing the Central Plaza
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + 0.15;
      const r = 17.2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      bList.push({
        model: i % 3 === 0 ? 'flowers' : 'bushBerries1',
        pos: [x, 3.35, z],
        rotY: a,
        targetHeight: i % 3 === 0 ? 1.1 : 1.7,
      });
    }

    // Streetlights & Benches around Central Plaza
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      lList.push({
        pos: [Math.cos(a) * 18.2, 3.35, Math.sin(a) * 18.2],
        rotY: -a + Math.PI / 2,
      });
      if (i % 2 === 0) {
        bnList.push({
          pos: [Math.cos(a + 0.28) * 13.5, 3.42, Math.sin(a + 0.28) * 13.5],
          rotY: -a - 0.28 + Math.PI / 2,
        });
      }
    }

    return { trees: tList, bushes: bList, rocks: rList, lights: lList, benches: bnList };
  }, []);

  return (
    <group>
      {trees.map((t, idx) => (
        <EnvModel
          key={`tree-${idx}`}
          assetKey={t.model}
          position={t.pos}
          rotation={[0, t.rotY, 0]}
          targetHeight={t.targetHeight}
        />
      ))}
      {bushes.map((b, idx) => (
        <EnvModel
          key={`bush-${idx}`}
          assetKey={b.model}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          targetHeight={b.targetHeight}
        />
      ))}
      {rocks.map((r, idx) => (
        <EnvModel
          key={`rock-${idx}`}
          assetKey={r.model}
          position={r.pos}
          rotation={[0, r.rotY, 0]}
          targetHeight={r.targetHeight}
        />
      ))}
      {lights.map((l, idx) => (
        <EnvModel
          key={`light-${idx}`}
          assetKey="streetlight"
          position={l.pos}
          rotation={[0, l.rotY, 0]}
          targetHeight={5.2}
        />
      ))}
      {benches.map((b, idx) => (
        <EnvModel
          key={`bench-${idx}`}
          assetKey="bench1"
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          targetHeight={1.25}
        />
      ))}

      {/* Wooden Harbour Pier & Moored Sailboat near Contact (Connection Harbour) */}
      <group position={[74, 1.3, 72]} rotation={[0, -0.65, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.6, 0.35, 18]} />
          <meshStandardMaterial color="#8b5a2b" roughness={0.85} />
        </mesh>
        {[-7, -2, 3, 7.5].map((zOff, idx) => (
          <group key={idx}>
            <mesh position={[-2.0, -1.2, zOff]} castShadow>
              <cylinderGeometry args={[0.2, 0.22, 2.8, 10]} />
              <meshStandardMaterial color="#5c3a21" roughness={0.9} />
            </mesh>
            <mesh position={[2.0, -1.2, zOff]} castShadow>
              <cylinderGeometry args={[0.2, 0.22, 2.8, 10]} />
              <meshStandardMaterial color="#5c3a21" roughness={0.9} />
            </mesh>
          </group>
        ))}
        <EnvModel
          assetKey="boatSail"
          position={[5.5, -1.3, 7.5]}
          rotation={[0, 0.4, 0]}
          targetHeight={8.5}
        />
      </group>
    </group>
  );
}

/**
 * Full Connected 3D Portfolio Island Environment
 */
export default function PortfolioIslandEnv({
  selectedDistrictId,
  onSelectDistrict,
}) {
  const [hoveredId, setHoveredId] = useState(null);

  const buildingMap = {
    origin: AboutMeBuilding,
    'innovation-island': ProjectsBuilding,
    'tech-city': SkillsBuilding,
    'achievement-mountain': AchievementsBuilding,
    'connection-harbour': ContactBuilding,
  };

  return (
    <group>
      <fog attach="fog" args={['#a7d4f2', 240, 880]} />

      {/* Warm Tropical Daylight + Sky Hemisphere */}
      <ambientLight intensity={0.42} color="#dbeafe" />
      <hemisphereLight args={['#e0f2fe', '#3f6212', 0.65]} />
      <directionalLight
        position={[120, 110, -140]}
        intensity={2.2}
        color="#fffbeb"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={20}
        shadow-camera-far={420}
        shadow-camera-left={-130}
        shadow-camera-right={130}
        shadow-camera-top={130}
        shadow-camera-bottom={-130}
        shadow-bias={-0.0005}
      />

      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2.2} color="#ffffff" position={[20, 30, -25]} scale={[40, 20, 1]} />
        <Lightformer intensity={1.1} color="#7dd3fc" position={[-25, 10, 25]} scale={[40, 15, 1]} />
      </Environment>

      <IslandSkyDome />
      <IslandOceanWater />
      <IslandTerrain />
      <IslandRoadAndPlazaNetwork />
      <IslandVegetationAndProps />

      {/* 5 Selectable Architectural Destination Buildings */}
      {ISLAND_DISTRICTS.map((district) => {
        const BuildingComponent = buildingMap[district.id];
        return (
          <SelectableDistrict
            key={district.id}
            district={district}
            isSelected={selectedDistrictId === district.id}
            isHovered={hoveredId === district.id}
            onSelect={onSelectDistrict}
            onHoverChange={setHoveredId}
          >
            <BuildingComponent />
          </SelectableDistrict>
        );
      })}

      {/* Rigged Walking Pedestrians around Central Plaza */}
      <IslandPedestrian
        modelPath="/models/env/Michelle.glb"
        pathRadius={11.5}
        speed={0.22}
        phase={0}
        scale={1.15}
      />
      <IslandPedestrian
        modelPath="/models/env/readyplayer.me.glb"
        pathRadius={14.5}
        speed={-0.18}
        phase={2.2}
        scale={1.15}
      />
      <IslandPedestrian
        modelPath="/models/env/Michelle.glb"
        pathRadius={28}
        speed={0.09}
        phase={4.1}
        scale={1.15}
      />

      {/* Soaring Tropical Seabirds */}
      <IslandSeabird modelPath="/models/env/Stork.glb" radius={65} altitude={34} speed={0.14} phase={0.5} />
      <IslandSeabird modelPath="/models/env/Flamingo.glb" radius={82} altitude={38} speed={-0.11} phase={2.8} />
    </group>
  );
}
