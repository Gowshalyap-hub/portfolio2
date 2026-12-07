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

export const ABOUT_ME_LANDMARK = {
  id: 'origin',
  pos: [0, 14.5, -8],
  camPos: [38, 28, 48],
  lookAt: [0, 21, -8],
};

export const ABOUT_ME_ARRIVAL_VIEW = {
  startPos: [145, 92, 275],
  endPos: [48, 54, 152],
  lookAt: [0, 18, -18],
};

/**
 * Huge Geographical-Scale Island Heightmap (~580m diameter landmass)
 * Features:
 * - Northern & western mountain range (up to ~72m)
 * - Central elevated landmark terrace (0, 14.5, -8)
 * - Western mountain lake basin (-38, -56) & winding river flowing SE to the sea
 * - Southern harbour bay & sandy beaches
 * - Eastern rocky lighthouse headland (178, 12, 74)
 */
export function getAboutMeIslandHeight(x, z) {
  const angle = Math.atan2(z, x);
  const coastNoise =
    Math.sin(angle * 3.0 + 0.5) * 28 +
    Math.cos(angle * 5.0 - 0.9) * 16 +
    Math.sin(angle * 7.0 + 1.7) * 9;

  // Carve scenic southern harbour bay around (64, 188)
  const bayDist = Math.hypot(x - 64, z - 196);
  const bayCarve = Math.exp(-(bayDist * bayDist) / (68 * 68)) * 62;

  const r = Math.hypot(x * 0.94, z * 0.96) + bayCarve;
  const coastR = 265 + coastNoise;

  const landMask = 1 - smoothstep(coastR - 52, coastR + 18, r);
  let h = -12 + landMask * 17.5;

  // Rolling tropical hills & valleys
  const hills =
    Math.sin(x * 0.017 + 0.4) * Math.cos(z * 0.015 - 0.2) * 5.4 +
    Math.sin(x * 0.036 - z * 0.028) * 2.2;
  h += hills * smoothstep(0.2, 0.8, landMask);

  // Dramatic Northern & Northwestern Mountain Range
  const m1 = Math.exp(-((x + 95) ** 2 + (z + 155) ** 2) / (64 * 64)) * 58;
  const m2 = Math.exp(-((x - 10) ** 2 + (z + 178) ** 2) / (72 * 72)) * 66;
  const m3 = Math.exp(-((x - 115) ** 2 + (z + 142) ** 2) / (58 * 58)) * 50;
  const m4 = Math.exp(-((x + 168) ** 2 + (z + 82) ** 2) / (52 * 52)) * 42;
  const m5 = Math.exp(-((x - 175) ** 2 + (z - 42) ** 2) / (46 * 46)) * 28;
  // Rocky crag detail on high slopes
  const crag =
    (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 2.5 +
      Math.sin((x + z) * 0.14) * 1.1) *
    smoothstep(18, 48, m1 + m2 + m3 + m4);
  h += (m1 + m2 + m3 + m4 + m5 + crag) * smoothstep(0.18, 0.85, landMask);

  // Eastern Coastal Lighthouse Headland (178, 74)
  const lhDist = Math.hypot(x - 178, z - 74);
  const lhBlend = 1 - smoothstep(14, 34, lhDist);
  h = THREE.MathUtils.lerp(h, 12.0, lhBlend);

  // Mountain Lake Basin at (-48, -66) -> water surface at y = 10.6
  const lakeDist = Math.hypot((x + 48) * 0.85, (z + 66) * 1.05);
  const lakeCarve = 1 - smoothstep(18, 34, lakeDist);
  h = THREE.MathUtils.lerp(h, 7.2, lakeCarve);

  // Winding River from Lake (-48, -66) flowing SE toward bay (64, 178)
  if (z > -58 && z < 215) {
    const t = (z + 58) / 260;
    const riverCenterX = -42 + t * 102 + Math.sin(z * 0.032) * 18;
    const riverDist = Math.abs(x - riverCenterX);
    const riverCarve = 1 - smoothstep(4.5, 16, riverDist);
    const targetBed = THREE.MathUtils.lerp(8.8, -1.8, smoothstep(0.0, 0.92, t));
    h = THREE.MathUtils.lerp(h, targetBed, riverCarve * 0.85);
  }

  // Flatten Grand Landmark Plateau at (0, -8) -> y = 14.5
  const padDist = Math.hypot(x, z + 8);
  const padBlend = 1 - smoothstep(34, 56, padDist);
  h = THREE.MathUtils.lerp(h, 14.5, padBlend);

  return h;
}

/**
 * Sky Dome with warm tropical sun & horizon atmosphere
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
      <sphereGeometry args={[2200, 48, 32]} />
      <primitive object={skyMat} attach="material" />
    </mesh>
  );
}

/**
 * Vast Animated GLSL Ocean surrounding the About Me Island
 */
function VastIslandOcean() {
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
            float w1 = sin(x * 0.032 + uTime * 0.95) * cos(z * 0.028 + uTime * 0.82) * 0.48;
            float w2 = sin((x * 0.7 + z * 0.5) * 0.052 - uTime * 1.25) * 0.24;
            float w3 = cos((x * -0.4 + z * 0.85) * 0.085 + uTime * 1.55) * 0.12;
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
            float r = length(vec2(p.x * 0.94, p.y * 0.96));

            float nx =
              cos(p.x * 0.20 + uTime * 1.6) * 0.075 +
              sin((p.x * 0.7 + p.y * 0.5) * 0.46 - uTime * 2.1) * 0.045 +
              cos(p.x * 1.05 - p.y * 0.75 + uTime * 2.7) * 0.025;
            float nz =
              sin(p.y * 0.18 + uTime * 1.4) * 0.075 +
              cos((p.x * -0.4 + p.y * 0.85) * 0.42 + uTime * 1.9) * 0.045 +
              sin(p.x * 0.8 + p.y * 1.0 - uTime * 2.5) * 0.025;
            vec3 N = normalize(vec3(nx, 1.0, nz));
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = normalize(uSunDir);

            float shallow = 1.0 - smoothstep(235.0, 325.0, r);
            vec3 deepCol = vec3(0.012, 0.12, 0.32);
            vec3 midCol = vec3(0.025, 0.31, 0.56);
            vec3 shallowCol = vec3(0.07, 0.62, 0.74);

            vec3 baseCol = mix(deepCol, midCol, smoothstep(-0.45, 0.45, vWaveH));
            baseCol = mix(baseCol, shallowCol, shallow * 0.82);

            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
            vec3 skyRefl = vec3(0.45, 0.74, 0.96);
            baseCol = mix(baseCol, skyRefl, clamp(fresnel * 0.64, 0.0, 0.74));

            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), 220.0);
            baseCol += vec3(1.0, 0.96, 0.86) * spec * 1.45;

            float foamWave = sin(r * 0.32 - uTime * 1.7) * 0.5 + 0.5;
            float shoreFoam = shallow * smoothstep(0.66, 0.95, foamWave) * 0.34;
            baseCol = mix(baseCol, vec3(0.92, 0.98, 1.0), shoreFoam);

            float dist = length(cameraPosition - vWorldPos);
            float fogFactor = smoothstep(520.0, 1750.0, dist);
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
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
      <planeGeometry args={[2800, 2800, 180, 180]} />
      <primitive ref={matRef} object={oceanMat} attach="material" />
    </mesh>
  );
}

/**
 * Huge Continuous Displaced Terrain Mesh (~680m × 680m)
 */
function AboutMeTerrain() {
  const terrainGeo = useMemo(() => {
    const size = 680;
    const segs = 200;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cDeepSand = new THREE.Color('#d2b07c');
    const cBeachSand = new THREE.Color('#edd7aa');
    const cLushGrass = new THREE.Color('#3b8a3f');
    const cRichMeadow = new THREE.Color('#2c6d33');
    const cHighForest = new THREE.Color('#21522b');
    const cCliffRock = new THREE.Color('#6b727a');
    const cAlpinePeak = new THREE.Color('#cbd5e1');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getAboutMeIslandHeight(x, z);
      pos.setY(i, y);

      const n = hash01(x * 0.29 + z * 0.63);
      if (y < 0.35) {
        tmp.copy(cDeepSand);
      } else if (y < 2.2) {
        tmp.copy(cBeachSand).lerp(cLushGrass, smoothstep(1.0, 2.2, y));
      } else if (y < 16.0) {
        tmp.copy(cLushGrass).lerp(cRichMeadow, n * 0.65);
      } else if (y < 28.0) {
        tmp.copy(cRichMeadow).lerp(cHighForest, smoothstep(16.0, 26.0, y));
      } else if (y < 52.0) {
        tmp.copy(cHighForest).lerp(cCliffRock, smoothstep(26.0, 38.0, y));
      } else {
        tmp.copy(cCliffRock).lerp(cAlpinePeak, smoothstep(50.0, 66.0, y));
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
 * Distant Archipelago Islands for atmospheric depth on the horizon
 */
function DistantArchipelago() {
  const islands = useMemo(
    () => [
      { pos: [-540, 0, -480], scale: [140, 44, 110], rot: 0.4 },
      { pos: [620, 0, -420], scale: [170, 56, 130], rot: -0.6 },
      { pos: [-660, 0, 340], scale: [125, 34, 100], rot: 1.1 },
    ],
    []
  );

  return (
    <group>
      {islands.map((isl, idx) => (
        <group key={idx} position={isl.pos} rotation={[0, isl.rot, 0]}>
          <mesh scale={isl.scale}>
            <coneGeometry args={[1, 1, 18]} />
            <meshStandardMaterial color="#3b6e52" roughness={0.92} />
          </mesh>
          <mesh position={[35, -2, 20]} scale={[isl.scale[0] * 0.6, isl.scale[1] * 0.55, isl.scale[2] * 0.65]}>
            <coneGeometry args={[1, 1, 16]} />
            <meshStandardMaterial color="#2f5d47" roughness={0.92} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Mountain Lake, Animated Multi-Tier Waterfall & Winding River
 */
function MountainWaterFeatures() {
  const waterfallRef = useRef();
  const riverRef = useRef();

  const riverGeo = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 28; i += 1) {
      const t = i / 28;
      const z = -54 + t * 238;
      const x = -42 + t * 102 + Math.sin(z * 0.032) * 18;
      const y = THREE.MathUtils.lerp(10.3, 0.25, smoothstep(0.0, 0.94, t));
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const spaced = curve.getSpacedPoints(80);
    const positions = [];
    const indices = [];
    const width = 10.5;

    for (let i = 0; i < spaced.length; i += 1) {
      const p = spaced[i];
      const tan = curve.getTangent(i / (spaced.length - 1)).setY(0).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      const l = p.clone().addScaledVector(right, -width * 0.5);
      const r = p.clone().addScaledVector(right, width * 0.5);
      positions.push(l.x, l.y, l.z, r.x, r.y, r.z);
      if (i < spaced.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (waterfallRef.current) {
      waterfallRef.current.opacity = 0.72 + Math.sin(t * 7.5) * 0.1;
    }
    if (riverRef.current) {
      riverRef.current.emissiveIntensity = 0.12 + Math.sin(t * 2.2) * 0.04;
    }
  });

  return (
    <group>
      {/* Mountain Lake Surface (recessed cleanly inside lake basin) */}
      <mesh position={[-48, 9.2, -66]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[24, 36]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.12} metalness={0.35} />
      </mesh>

      {/* Cascading Waterfall embedded against Northern Cliff into Lake */}
      <mesh position={[-55, 20, -92]} rotation={[0.46, 0.12, 0]}>
        <planeGeometry args={[7.5, 24]} />
        <meshStandardMaterial
          ref={waterfallRef}
          color="#bae6fd"
          emissive="#38bdf8"
          emissiveIntensity={0.35}
          transparent
          opacity={0.78}
          roughness={0.15}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Waterfall Mist Pool */}
      <mesh position={[-53, 9.4, -84]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.8, 7.2, 24]} />
        <meshStandardMaterial color="#e0f2fe" transparent opacity={0.55} />
      </mesh>

      {/* Winding River flowing to Harbour Bay */}
      <mesh geometry={riverGeo}>
        <meshStandardMaterial
          ref={riverRef}
          color="#0284c7"
          emissive="#0369a1"
          emissiveIntensity={0.12}
          roughness={0.14}
          metalness={0.38}
        />
      </mesh>
    </group>
  );
}

/**
 * Coastal Stone Lighthouse with Rotating Beam on Eastern Headland
 */
function CoastalLighthouse() {
  const beamRef = useRef();

  useFrame(({ clock }) => {
    if (beamRef.current) {
      beamRef.current.rotation.y = clock.getElapsedTime() * 0.75;
    }
  });

  return (
    <group position={[178, 12.0, 74]}>
      {/* Stone Coastal Plinth */}
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[6.2, 7.4, 3.0, 20]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.85} />
      </mesh>
      {/* Tapered White & Royal-Blue Tower */}
      <mesh position={[0, 10.5, 0]} castShadow>
        <cylinderGeometry args={[2.6, 4.2, 16, 20]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} />
      </mesh>
      <mesh position={[0, 11.5, 0]}>
        <cylinderGeometry args={[3.22, 3.55, 3.2, 20]} />
        <meshStandardMaterial color="#1d4ed8" roughness={0.45} />
      </mesh>
      {/* Gallery Balcony */}
      <mesh position={[0, 18.8, 0]} castShadow>
        <cylinderGeometry args={[3.6, 2.8, 0.7, 20]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.5} />
      </mesh>
      {/* Lantern Glass & Glowing Beacon */}
      <mesh position={[0, 20.8, 0]}>
        <cylinderGeometry args={[2.2, 2.2, 3.2, 16]} />
        <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.2} />
      </mesh>
      {/* Conical Dome Roof */}
      <mesh position={[0, 23.2, 0]} castShadow>
        <coneGeometry args={[2.7, 2.2, 16]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.35} metalness={0.4} />
      </mesh>
      {/* Rotating Volumetric Light Beam */}
      <group ref={beamRef} position={[0, 20.8, 0]}>
        <mesh position={[0, 0, 26]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[6.5, 52, 16, 1, true]} />
          <meshBasicMaterial
            color="#fef9c3"
            transparent
            opacity={0.18}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Southern Harbour Pier, Moored Boats & Slowly Moving Coastal Boats
 */
function HarbourAndCoastalBoats() {
  const boat1Ref = useRef();
  const boat2Ref = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (boat1Ref.current) {
      const a = t * 0.045;
      boat1Ref.current.position.set(Math.cos(a) * 320, Math.sin(t * 1.4) * 0.25 - 0.1, Math.sin(a) * 320);
      boat1Ref.current.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    }
    if (boat2Ref.current) {
      const a = -t * 0.035 + 2.4;
      boat2Ref.current.position.set(Math.cos(a) * 365, Math.cos(t * 1.2) * 0.25 - 0.1, Math.sin(a) * 365);
      boat2Ref.current.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a));
    }
  });

  return (
    <group>
      {/* Main Harbour Pier in Southern Bay */}
      <group position={[66, 1.35, 198]} rotation={[0, -0.25, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[7, 0.45, 36]} />
          <meshStandardMaterial color="#8b5a2b" roughness={0.85} />
        </mesh>
        {[-15, -7, 1, 9, 16].map((zOff, idx) => (
          <group key={idx}>
            <mesh position={[-3.0, -1.6, zOff]} castShadow>
              <cylinderGeometry args={[0.25, 0.28, 3.6, 10]} />
              <meshStandardMaterial color="#5c3a21" roughness={0.9} />
            </mesh>
            <mesh position={[3.0, -1.6, zOff]} castShadow>
              <cylinderGeometry args={[0.25, 0.28, 3.6, 10]} />
              <meshStandardMaterial color="#5c3a21" roughness={0.9} />
            </mesh>
          </group>
        ))}
        {/* Moored Sailboats */}
        <EnvModel assetKey="boatSail" position={[-8.5, -1.3, 12]} rotation={[0, 0.35, 0]} targetHeight={10} />
        <EnvModel assetKey="boat" position={[8.5, -1.3, 4]} rotation={[0, -0.5, 0]} targetHeight={4.5} />
      </group>

      {/* Slowly Moving Offshore Coastal Boats */}
      <group ref={boat1Ref}>
        <EnvModel assetKey="boatSail" position={[0, 0, 0]} targetHeight={11} />
      </group>
      <group ref={boat2Ref}>
        <EnvModel assetKey="boat" position={[0, 0, 0]} targetHeight={5.5} />
      </group>
    </group>
  );
}

/**
 * Crisp Canvas Monument Sign for the Central About Me Landmark
 */
function AboutMeMonumentSign() {
  const signTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 220;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 640, 220);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 616, 196);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MY ORIGIN · ISLAND LANDMARK', 320, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('ABOUT ME', 320, 148);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  return (
    <group position={[0, 0, 27.5]}>
      <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.5, 2.0, 0.7]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
      </mesh>
      <mesh position={[0, 2.8, 0]} castShadow>
        <boxGeometry args={[7.6, 2.6, 0.45]} />
        <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.5} />
      </mesh>
      <mesh position={[0, 2.8, 0.24]}>
        <planeGeometry args={[7.1, 2.3]} />
        <meshStandardMaterial map={signTex} roughness={0.35} />
      </mesh>
    </group>
  );
}

/**
 * GRAND CENTRAL ARCHITECTURAL LANDMARK — Modern Luxury Glass About Me Pavilion
 * Curved white/light-stone architecture, royal-blue glass, subtle gold highlights,
 * entrance plaza, reflecting pools, and landscaped gardens.
 */
function GrandAboutMeLandmark({ isSelected, isHovered, onSelect, onHoverChange }) {
  const ringRef = useRef();

  useFrame(({ clock }) => {
    if (ringRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 2.5) * 0.02;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group
      position={ABOUT_ME_LANDMARK.pos}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        onHoverChange(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
        onHoverChange(false);
      }}
    >
      {/* Grand Stepped Travertine Entrance Plaza */}
      <mesh position={[0, 0.35, 0]} receiveShadow>
        <cylinderGeometry args={[33, 35, 0.7, 56]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.9, 0]} receiveShadow>
        <cylinderGeometry args={[26, 27.5, 0.6, 56]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} />
      </mesh>

      {/* Twin Reflecting Water Pools flanking the Entrance Promenade */}
      {[-12.5, 12.5].map((xOff, idx) => (
        <group key={idx} position={[xOff, 0.75, 22]}>
          <mesh receiveShadow>
            <boxGeometry args={[9.5, 0.25, 11]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[8.4, 0.06, 9.8]} />
            <meshStandardMaterial color="#0284c7" roughness={0.1} metalness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Curved White Stone Side Wings */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 15.5, 5.2, 2]} rotation={[0, side * -0.32, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[12, 8.2, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.42} />
          </mesh>
          {/* Royal-Blue Glass Ribbon Facade */}
          <mesh position={[0, 0.2, 5.1]}>
            <boxGeometry args={[10.4, 6.2, 0.25]} />
            <meshPhysicalMaterial
              color="#1d4ed8"
              roughness={0.08}
              metalness={0.25}
              transmission={0.3}
              thickness={0.5}
            />
          </mesh>
          {/* Gold Fascia Accent */}
          <mesh position={[0, 4.35, 0]}>
            <boxGeometry args={[12.4, 0.35, 10.4]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.26} metalness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Central Royal-Blue Reflective Glass Atrium Drum */}
      <mesh position={[0, 8.2, -2]} castShadow>
        <cylinderGeometry args={[12.2, 12.6, 13.8, 40]} />
        <meshPhysicalMaterial
          color="#2563eb"
          roughness={0.07}
          metalness={0.24}
          transmission={0.34}
          thickness={0.7}
        />
      </mesh>
      {/* Inner Warm Architectural Core */}
      <mesh position={[0, 8.0, -2]}>
        <cylinderGeometry args={[9.2, 9.2, 13.4, 28]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} />
      </mesh>

      {/* 16 White Stone Colonnade Pillars + Subtle Gold Rings */}
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * 14.2, 8.2, -2 + Math.cos(a) * 14.2]}
            castShadow
          >
            <cylinderGeometry args={[0.42, 0.48, 14.0, 14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
        );
      })}

      {/* Sweeping Curved Cantilevered Roof Crown + Gold Rim + Skylight */}
      <mesh position={[0, 15.5, -2]} castShadow>
        <cylinderGeometry args={[17.8, 16.4, 1.2, 48]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.32} metalness={0.12} />
      </mesh>
      <mesh position={[0, 16.18, -2]}>
        <cylinderGeometry args={[18.0, 18.0, 0.24, 48]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.24} metalness={0.78} />
      </mesh>
      <mesh position={[0, 17.5, -2]} castShadow>
        <sphereGeometry args={[8.5, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.44]} />
        <meshPhysicalMaterial color="#38bdf8" roughness={0.08} metalness={0.22} />
      </mesh>

      {/* Gold Entrance Portal Arch */}
      <mesh position={[0, 4.6, 13.2]} castShadow>
        <boxGeometry args={[7.2, 7.6, 1.2]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      <mesh position={[0, 8.5, 13.2]}>
        <boxGeometry args={[7.6, 0.35, 1.4]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.25} metalness={0.78} />
      </mesh>

      <AboutMeMonumentSign />

      {/* Subtle Interactive Selection / Hover Ring */}
      {(isSelected || isHovered) && (
        <mesh ref={ringRef} position={[0, 0.75, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[34.5, 36.2, 64]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={isSelected ? 1.1 : 0.65}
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
 * Rigged Realistic Human Character (Walk / Idle)
 */
function IslandHuman({ modelPath, mode = 'walk', center = [0, -8], radius = 28, speed = 0.14, phase = 0, pos = [0, 15, 16], rotY = 0 }) {
  const groupRef = useRef();
  const { scene } = useGLTF(modelPath, '/draco/gltf/');
  const { animations: soldierAnims } = useGLTF('/models/env/Soldier.glb', '/draco/gltf/');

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
    const keyword = mode === 'idle' ? 'idle' : 'walk';
    const clip = soldierAnims.find((a) => a.name.toLowerCase().includes(keyword)) || soldierAnims[0];
    if (!clip) return undefined;
    const action = mixer.clipAction(clip);
    action.play();
    return () => action.stop();
  }, [mixer, soldierAnims, mode]);

  useFrame(({ clock }, delta) => {
    mixer.update(Math.min(delta, 0.05) * (mode === 'walk' ? 1.15 : 1.0));
    if (!groupRef.current) return;
    if (mode === 'walk') {
      const t = clock.getElapsedTime() * speed + phase;
      const x = center[0] + Math.cos(t) * radius;
      const z = center[1] + Math.sin(t) * radius;
      const y = Math.max(getAboutMeIslandHeight(x, z), 1.5) + 0.15;
      groupRef.current.position.set(x, y, z);
      groupRef.current.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
    } else {
      groupRef.current.position.set(...pos);
      groupRef.current.rotation.y = rotY;
    }
  });

  return <primitive ref={groupRef} object={cloned} scale={1.15} />;
}

/**
 * Soaring Seabird
 */
function IslandBird({ modelPath, radius, altitude, speed, phase }) {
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
    groupRef.current.position.set(
      Math.cos(t) * radius,
      altitude + Math.sin(t * 2.1) * 3.5,
      Math.sin(t) * radius
    );
    groupRef.current.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
  });

  return <primitive ref={groupRef} object={cloned} scale={1.25} />;
}

/**
 * Dense Tropical Forest, Palms, Gardens, Rocks, Benches & Streetlights
 */
function AboutMeFoliageAndProps() {
  const swayRef = useRef();

  const { trees, plazaProps } = useMemo(() => {
    const tList = [];
    const pList = [];

    // 145 varied trees across beaches, valleys, riverbanks & mountain slopes
    for (let i = 0; i < 240 && tList.length < 145; i += 1) {
      const a = hash01(i * 3.7) * Math.PI * 2;
      const r = 46 + hash01(i * 8.1) * 205;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 8;
      const y = getAboutMeIslandHeight(x, z);
      if (y < 1.2 || y > 46) continue;
      // Keep lake & landmark plateau clear
      if (Math.hypot(x, z + 8) < 42) continue;
      if (Math.hypot(x + 48, z + 66) < 30) continue;

      let assetKey = 'commonTree1';
      if (y < 4.5) assetKey = 'palmTree1';
      else if (y > 24) assetKey = 'pineTree2';
      else if (hash01(i * 11.3) > 0.58) assetKey = 'birchTree1';
      else if (hash01(i * 5.1) > 0.5) assetKey = 'commonTree3';

      tList.push({
        assetKey,
        pos: [x, y - 0.15, z],
        rotY: hash01(i * 13.7) * Math.PI * 2,
        targetHeight: assetKey === 'palmTree1' ? 11 + hash01(i) * 4 : 10 + hash01(i * 2) * 6,
      });
    }

    // Coastal rocks
    for (let i = 0; i < 42; i += 1) {
      const a = (i / 42) * Math.PI * 2 + hash01(i * 2.1) * 0.15;
      const r = 228 + hash01(i * 4.9) * 32;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = getAboutMeIslandHeight(x, z);
      if (y < -1.0 || y > 8.0) continue;
      pList.push({
        assetKey: i % 2 === 0 ? 'rock4' : 'rockMoss2',
        pos: [x, y - 0.4, z],
        rotY: hash01(i * 6.7) * Math.PI * 2,
        targetHeight: 3.2 + hash01(i * 9.3) * 3.5,
      });
    }

    // Landscaped Plaza Palms, Flowers, Streetlights & Benches around Landmark
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const x = Math.cos(a) * 29;
      const z = -8 + Math.sin(a) * 29;
      pList.push({
        assetKey: i % 2 === 0 ? 'palmTree1' : 'flowers',
        pos: [x, 15.1, z],
        rotY: -a,
        targetHeight: i % 2 === 0 ? 10.5 : 1.4,
      });
      if (i % 3 === 0) {
        pList.push({
          assetKey: 'streetlight',
          pos: [Math.cos(a + 0.18) * 25.5, 15.1, -8 + Math.sin(a + 0.18) * 25.5],
          rotY: -a,
          targetHeight: 5.5,
        });
        pList.push({
          assetKey: 'bench1',
          pos: [Math.cos(a - 0.18) * 24.0, 15.1, -8 + Math.sin(a - 0.18) * 24.0],
          rotY: -a + Math.PI / 2,
          targetHeight: 1.3,
        });
      }
    }

    return { trees: tList, plazaProps: pList };
  }, []);

  // Gentle tropical wind sway across foliage group
  useFrame(({ clock }) => {
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.9) * 0.004;
    }
  });

  return (
    <group>
      <group ref={swayRef}>
        {trees.map((t, idx) => (
          <EnvModel
            key={`tree-${idx}`}
            assetKey={t.assetKey}
            position={t.pos}
            rotation={[0, t.rotY, 0]}
            targetHeight={t.targetHeight}
          />
        ))}
      </group>
      {plazaProps.map((p, idx) => (
        <EnvModel
          key={`prop-${idx}`}
          assetKey={p.assetKey}
          position={p.pos}
          rotation={[0, p.rotY, 0]}
          targetHeight={p.targetHeight}
        />
      ))}
    </group>
  );
}

/**
 * PHASE 8A — Complete Huge Realistic 3D About Me Island World
 */
export default function AboutMeIslandEnv({
  isLandmarkSelected,
  onSelectLandmark,
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <group>
      <fog attach="fog" args={['#a7d4f2', 420, 1750]} />

      <ambientLight intensity={0.44} color="#dbeafe" />
      <hemisphereLight args={['#e0f2fe', '#365314', 0.68]} />
      <directionalLight
        position={[180, 170, -210]}
        intensity={2.25}
        color="#fffbeb"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={40}
        shadow-camera-far={720}
        shadow-camera-left={-220}
        shadow-camera-right={220}
        shadow-camera-top={220}
        shadow-camera-bottom={-220}
        shadow-bias={-0.0005}
      />

      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2.2} color="#ffffff" position={[30, 45, -35]} scale={[60, 30, 1]} />
        <Lightformer intensity={1.1} color="#7dd3fc" position={[-35, 15, 35]} scale={[60, 20, 1]} />
      </Environment>

      <IslandSkyDome />
      <VastIslandOcean />
      <AboutMeTerrain />
      <DistantArchipelago />
      <MountainWaterFeatures />
      <CoastalLighthouse />
      <HarbourAndCoastalBoats />
      <AboutMeFoliageAndProps />

      <GrandAboutMeLandmark
        isSelected={isLandmarkSelected}
        isHovered={hovered}
        onSelect={onSelectLandmark}
        onHoverChange={setHovered}
      />

      {/* Living Human Characters */}
      <IslandHuman modelPath="/models/env/Michelle.glb" mode="walk" center={[0, -8]} radius={21} speed={0.14} phase={0} />
      <IslandHuman modelPath="/models/env/readyplayer.me.glb" mode="walk" center={[0, -8]} radius={25} speed={-0.11} phase={2.1} />
      <IslandHuman modelPath="/models/env/Michelle.glb" mode="idle" pos={[6.5, 15.2, 16.5]} rotY={-0.5} />
      <IslandHuman modelPath="/models/env/readyplayer.me.glb" mode="idle" pos={[66, 1.8, 204]} rotY={0.4} />

      {/* Soaring Birds (high coastal & mountain thermals, clear of camera foreground) */}
      <IslandBird modelPath="/models/env/Stork.glb" radius={185} altitude={86} speed={0.09} phase={0.4} />
      <IslandBird modelPath="/models/env/Flamingo.glb" radius={225} altitude={94} speed={-0.075} phase={2.9} />
    </group>
  );
}
