import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EnvModel, EnvModelGroup } from './CarEnvironmentAssets';

useGLTF.preload('/models/env/Soldier.glb', '/draco/gltf/');
useGLTF.preload('/models/car_ferrari.glb', '/draco/gltf/');

export const CITY_POINTS = [
  new THREE.Vector3(0, 0, 36),
  new THREE.Vector3(0, 0, -25),
  new THREE.Vector3(16, 0, -110),
  new THREE.Vector3(-18, 0, -225),
  new THREE.Vector3(18, 0, -345),
  new THREE.Vector3(-10, 0, -455),
  new THREE.Vector3(0, 0, -540),
  new THREE.Vector3(0, 0, -585),
];

export function createCityRouteCurve() {
  return new THREE.CatmullRomCurve3(CITY_POINTS, false, 'catmullrom', 0.5);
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
 * Generates PBR city avenue asphalt texture with dashed center divider & edge stripes
 */
function createCityRoadTextures() {
  const w = 1024;
  const h = 1024;
  const diff = document.createElement('canvas');
  diff.width = w;
  diff.height = h;
  const ctx = diff.getContext('2d');

  ctx.fillStyle = '#292e38';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 14000; i++) {
    const x = hash01(i * 1.13) * w;
    const y = hash01(i * 2.71) * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 3);
  }

  // Crisp white edge lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(28, 0, 14, h);
  ctx.fillRect(w - 42, 0, 14, h);

  // Dashed lane divider
  ctx.fillStyle = '#f8fafc';
  for (let y = 0; y < h; y += 128) {
    ctx.fillRect(w / 2 - 7, y + 18, 14, 68);
  }

  const map = new THREE.CanvasTexture(diff);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 42);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/**
 * Generates terracotta/red dedicated cycling lane texture
 */
function createCycleLaneTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9f3a32';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(hash01(i * 3.1) * size, hash01(i * 5.7) * size, 2, 2);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 10, size);
  ctx.fillRect(size - 10, 0, 10, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 65);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates natural stone paver sidewalk texture
 */
function createSidewalkTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#b9b4ab';
  ctx.fillRect(0, 0, size, size);

  // Stone paver grid
  ctx.strokeStyle = 'rgba(70, 68, 62, 0.28)';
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

  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(hash01(i * 2.3) * size, hash01(i * 4.7) * size, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 95);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createParkGrassTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4e733d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const cx = hash01(i * 2.13) * size;
    const cy = hash01(i * 4.91) * size;
    const r = 18 + hash01(i * 6.37) * 40;
    const tone = i % 2 === 0 ? 'rgba(98, 138, 68, 0.26)' : 'rgba(58, 92, 46, 0.25)';
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(78, 115, 61, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  tex.colorSpace = THREE.SRGBColorSpace;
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
    <mesh position={[0, 0, -280]} renderOrder={-10}>
      <sphereGeometry args={[950, 48, 32]} />
      <primitive object={skyMat} attach="material" />
    </mesh>
  );
}

/**
 * Builds an upward-facing ribbon along `curve` from lateral `innerOffset` to `outerOffset`
 */
function buildOffsetRibbonGeometry(curve, segments, innerOffset, outerOffset, yOffset) {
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

function minDistanceToRoute(x, z, samples) {
  let minSq = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const dx = x - samples[i].x;
    const dz = z - samples[i].z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function computeCityGroundHeight(x, z, samples) {
  const dRoute = minDistanceToRoute(x, z, samples);
  const dArrival = Math.hypot(x, z + 565);
  const flatMask = smoothstep(18, 42, Math.min(dRoute, Math.max(0, dArrival - 28)));

  // Park pond depression in District 3 (z = -240 .. -330, x = -48 .. -24)
  const dPond = Math.hypot((x + 36) / 15, (z + 285) / 42);
  const pondDrop = (1 - smoothstep(0.65, 1.15, dPond)) * 2.1;

  // Gentle distant city hills & backdrop ridges
  const hills =
    (Math.sin(x * 0.015 + z * 0.01) * 5 + Math.cos(x * 0.012 - z * 0.014) * 4 + 3.5) *
    smoothstep(45, 140, Math.abs(x));
  const farRim =
    smoothstep(-650, -830, z) * 32 + smoothstep(120, 260, z) * 20 + smoothstep(190, 420, Math.abs(x)) * 34;

  return THREE.MathUtils.lerp(-0.18, hills + farRim, flatMask) - pondDrop;
}

function CityTerrain({ samples }) {
  const parkTex = useMemo(() => createParkGrassTexture(), []);

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1300, 1200, 165, 165);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -285);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, computeCityGroundHeight(vx, vz, samples));
    }
    g.computeVertexNormals();
    return g;
  }, [samples]);

  return (
    <group>
      <mesh geometry={geo} receiveShadow>
        <meshStandardMaterial map={parkTex} roughness={0.94} metalness={0.02} />
      </mesh>
      {/* Tranquil Park Pond in District 3 */}
      <mesh position={[-36, -0.75, -285]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[36, 36]} />
        <meshStandardMaterial color="#1c74a8" roughness={0.14} metalness={0.32} envMapIntensity={1.4} />
      </mesh>
    </group>
  );
}

/**
 * Rigged 3D Human GLB (Soldier.glb) playing real skeletal Walk or Idle animation
 */
function RiggedHumanInstance({ clipName = 'Walk', timeScale = 1, phase = 0, scale = 1 }) {
  const { scene, animations } = useGLTF('/models/env/Soldier.glb', '/draco/gltf/');
  const mixerRef = useRef();

  const cloned = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    const clip = animations.find((a) => a.name === clipName) || animations[0];
    if (clip) {
      const action = mixer.clipAction(clip);
      action.timeScale = timeScale;
      action.time = phase % clip.duration;
      action.play();
    }
    return () => {
      mixer.stopAllAction();
    };
  }, [cloned, animations, clipName, timeScale, phase]);

  useFrame((_, rawDelta) => {
    if (mixerRef.current) {
      mixerRef.current.update(Math.min(rawDelta, 0.05));
    }
  });

  return <primitive object={cloned} scale={scale} />;
}

/**
 * Natural walking pedestrian using rigged skeletal Walk animation along sidewalks
 */
function AnimatedPedestrian({ curve, startT, lateral, dir, speed }) {
  const rootRef = useRef();
  const tRef = useRef(startT);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    tRef.current += (dir * speed * delta) / 640;
    if (tRef.current > 0.9) tRef.current = 0.06;
    if (tRef.current < 0.06) tRef.current = 0.9;

    const pt = curve.getPointAt(tRef.current);
    const tan = curve.getTangentAt(tRef.current).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    if (rootRef.current) {
      rootRef.current.position.set(
        pt.x + right.x * lateral,
        0.075,
        pt.z + right.z * lateral
      );
      // Soldier.glb faces -Z by default, so align -Z along (tan * dir)
      rootRef.current.rotation.y = Math.atan2(-tan.x * dir, -tan.z * dir);
    }
  });

  return (
    <group ref={rootRef}>
      <RiggedHumanInstance clipName="Walk" timeScale={0.95} phase={startT * 10} scale={1.0} />
    </group>
  );
}

/**
 * Full-scale (1.75m) articulated cyclist on a properly proportioned road bicycle
 * riding smoothly along the dedicated red cycling lane with real pedaling kinematics.
 */
function AnimatedCyclist({ curve, startT, lateral, dir, speed, jerseyColor, frameColor }) {
  const rootRef = useRef();
  const frontWheelRef = useRef();
  const rearWheelRef = useRef();
  const crankRef = useRef();
  const thighLRef = useRef();
  const shinLRef = useRef();
  const thighRRef = useRef();
  const shinRRef = useRef();
  const tRef = useRef(startT);
  const pedalAngleRef = useRef(startT * 12);

  const spokeAngles = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    tRef.current += (dir * speed * delta) / 640;
    if (tRef.current > 0.9) tRef.current = 0.06;
    if (tRef.current < 0.06) tRef.current = 0.9;

    const pt = curve.getPointAt(tRef.current);
    const tan = curve.getTangentAt(tRef.current).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    if (rootRef.current) {
      rootRef.current.position.set(pt.x + right.x * lateral, 0.016, pt.z + right.z * lateral);
      rootRef.current.rotation.y = Math.atan2(tan.x * dir, tan.z * dir);
    }

    const wheelSpin = (speed * delta) / 0.34;
    if (frontWheelRef.current) frontWheelRef.current.rotation.x += wheelSpin;
    if (rearWheelRef.current) rearWheelRef.current.rotation.x += wheelSpin;

    // Synchronized pedaling leg kinematics
    pedalAngleRef.current += wheelSpin * 0.65;
    const p = pedalAngleRef.current;
    if (crankRef.current) crankRef.current.rotation.x = p;
    if (thighLRef.current && shinLRef.current) {
      thighLRef.current.rotation.x = -0.65 + Math.sin(p) * 0.38;
      shinLRef.current.rotation.x = 0.85 + Math.cos(p) * 0.35;
    }
    if (thighRRef.current && shinRRef.current) {
      thighRRef.current.rotation.x = -0.65 + Math.sin(p + Math.PI) * 0.38;
      shinRRef.current.rotation.x = 0.85 + Math.cos(p + Math.PI) * 0.35;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Front & Rear Spoked Bicycle Wheels (radius = 0.34m) */}
      {[
        { ref: frontWheelRef, z: 0.56 },
        { ref: rearWheelRef, z: -0.56 },
      ].map((w, idx) => (
        <group key={idx} ref={w.ref} position={[0, 0.34, w.z]}>
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.32, 0.032, 10, 24]} />
            <meshStandardMaterial color="#18181b" roughness={0.85} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.285, 0.014, 8, 24]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
          </mesh>
          {spokeAngles.map((a, sIdx) => (
            <mesh key={sIdx} rotation={[a, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.56, 6]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.25} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Diamond Road Bike Frame */}
      <mesh position={[0, 0.78, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.68, 8]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.58, 0.12]} rotation={[0.92, 0, 0]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, 0.72, 8]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.64, -0.22]} rotation={[-0.25, 0, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.64, 8]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.28} />
      </mesh>
      {/* Front Fork & Handlebars */}
      <mesh position={[0, 0.62, 0.45]} rotation={[-0.3, 0, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.018, 0.66, 8]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.96, 0.36]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 0.52, 8]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Saddle */}
      <mesh position={[0, 0.96, -0.28]}>
        <boxGeometry args={[0.14, 0.05, 0.26]} />
        <meshStandardMaterial color="#18181b" roughness={0.8} />
      </mesh>
      {/* Rotating Crankset */}
      <group ref={crankRef} position={[0, 0.34, -0.1]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 0.025, 16]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>

      {/* Full-Scale Human Rider (~1.72m proportion) */}
      {/* Pelvis & Lean-Forward Torso */}
      <mesh position={[0, 1.05, -0.24]}>
        <sphereGeometry args={[0.13, 10, 10]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.28, -0.04]} rotation={[0.58, 0, 0]} castShadow>
        <capsuleGeometry args={[0.15, 0.42, 6, 12]} />
        <meshStandardMaterial color={jerseyColor} roughness={0.72} />
      </mesh>
      {/* Arms gripping handlebars */}
      {[-0.2, 0.2].map((x, idx) => (
        <mesh key={idx} position={[x, 1.18, 0.2]} rotation={[1.02, 0, 0]} castShadow>
          <capsuleGeometry args={[0.048, 0.46, 4, 8]} />
          <meshStandardMaterial color={jerseyColor} roughness={0.75} />
        </mesh>
      ))}
      {/* Head & Aero Cycling Helmet */}
      <mesh position={[0, 1.56, 0.16]} castShadow>
        <sphereGeometry args={[0.125, 12, 12]} />
        <meshStandardMaterial color="#f1c29b" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.62, 0.17]}>
        <sphereGeometry args={[0.14, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#facc15" roughness={0.32} />
      </mesh>
      {/* Articulated Pedaling Legs (Left & Right) */}
      <group ref={thighLRef} position={[-0.1, 1.0, -0.24]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.062, 0.32, 4, 8]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
        <group ref={shinLRef} position={[0, -0.4, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow>
            <capsuleGeometry args={[0.05, 0.32, 4, 8]} />
            <meshStandardMaterial color="#f1c29b" roughness={0.75} />
          </mesh>
        </group>
      </group>
      <group ref={thighRRef} position={[0.1, 1.0, -0.24]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.062, 0.32, 4, 8]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
        <group ref={shinRRef} position={[0, -0.4, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow>
            <capsuleGeometry args={[0.05, 0.32, 4, 8]} />
            <meshStandardMaterial color="#f1c29b" roughness={0.75} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Photorealistic Background Traffic Car using car_ferrari.glb in varied metallic colors
 */
function BackgroundCityCar({ curve, startT, speed, color }) {
  const { scene } = useGLTF('/models/car_ferrari.glb', '/draco/gltf/');
  const carRef = useRef();
  const wheelsRef = useRef([]);
  const tRef = useRef(startT);

  const carModel = useMemo(() => {
    const clone = scene.clone(true);
    const wheels = [];
    clone.traverse((child) => {
      if (
        child.name === 'wheel_fl' ||
        child.name === 'wheel_fr' ||
        child.name === 'wheel_rl' ||
        child.name === 'wheel_rr'
      ) {
        wheels.push(child);
      }
      if (!child.isMesh || !child.material) return;
      child.castShadow = true;
      child.receiveShadow = true;

      const mat = child.material.clone();
      const matName = (mat.name || '').toLowerCase();
      if (matName.includes('body') || matName.includes('paint') || matName.includes('car_paint')) {
        mat.color.set(color);
        mat.metalness = 0.72;
        mat.roughness = 0.2;
        mat.envMapIntensity = 1.4;
      } else if (matName.includes('glass')) {
        mat.color.set('#93c5fd');
        mat.transparent = true;
        mat.opacity = 0.45;
      }
      child.material = mat;
    });
    wheelsRef.current = wheels;
    return clone;
  }, [scene, color]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    tRef.current -= (speed * delta) / 640;
    if (tRef.current < 0.05) tRef.current = 0.9;

    const pt = curve.getPointAt(tRef.current);
    const tan = curve.getTangentAt(tRef.current).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    if (carRef.current) {
      carRef.current.position.set(pt.x - right.x * 2.95, 0.015, pt.z - right.z * 2.95);
      carRef.current.rotation.y = Math.atan2(-tan.x, -tan.z) + Math.PI;
    }

    const spin = -(speed * delta) / 0.34;
    wheelsRef.current.forEach((w) => {
      if (w) w.rotation.x += spin;
    });
  });

  return (
    <group ref={carRef}>
      <primitive object={carModel} />
    </group>
  );
}

/**
 * City Bus Stop Shelter with Real Idle-Animated Waiting Passengers
 */
function CityBusStop({ position, rotation = [0, 0, 0], isTerminal = false }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 1.3, 0]} castShadow>
        <boxGeometry args={[0.12, 2.6, 3.8]} />
        <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.45} roughness={0.1} />
      </mesh>
      <mesh position={[-0.65, 2.55, 0]} castShadow>
        <boxGeometry args={[1.5, 0.1, 4.0]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[-0.3, 0.45, 0]} castShadow>
        <boxGeometry args={[0.45, 0.12, 2.4]} />
        <meshStandardMaterial color="#92400e" roughness={0.75} />
      </mesh>
      {isTerminal && (
        <group position={[-0.65, 3.15, 0]}>
          <mesh castShadow>
            <boxGeometry args={[2.8, 0.72, 0.18]} />
            <meshStandardMaterial color="#102b4c" metalness={0.35} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0, 0.105]}>
            <boxGeometry args={[2.2, 0.08, 0.025]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
      )}
      {/* Waiting Passengers using RiggedHumanInstance */}
      <group position={[-0.65, 0, -1.0]} rotation={[0, Math.PI / 2, 0]}>
        <RiggedHumanInstance clipName="Idle" phase={0.4} scale={1.0} />
      </group>
      <group position={[-0.55, 0, 0.9]} rotation={[0, Math.PI / 2.4, 0]}>
        <RiggedHumanInstance clipName="Idle" phase={1.7} scale={0.96} />
      </group>
    </group>
  );
}

/**
 * Zebra Crosswalk Stripes across the road at curve parameter `t`
 */
function ZebraCrosswalk({ curve, t }) {
  const { pos, rotY } = useMemo(() => {
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    return {
      pos: [pt.x, 0.022, pt.z],
      rotY: Math.atan2(tan.x, tan.z),
    };
  }, [curve, t]);

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {[-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2].map((x, idx) => (
        <mesh key={idx} position={[x, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.72, 3.4]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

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
      groupRef.current.position.x = (groupRef.current.position.x + delta * 0.8) % 120;
    }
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
 * Complete 5-District Living City Environment for the Open-Top Double-Decker Bus
 */
export default function CityBusEnv({ targetDestinationId = 'about' }) {
  const curve = useMemo(() => createCityRouteCurve(), []);
  const samples = useMemo(() => curve.getPoints(220), [curve]);

  const roadTex = useMemo(() => createCityRoadTextures(), []);
  const cycleTex = useMemo(() => createCycleLaneTexture(), []);
  const sidewalkTex = useMemo(() => createSidewalkTexture(), []);

  const roadGeo = useMemo(() => buildOffsetRibbonGeometry(curve, 260, -5.8, 5.8, 0.012), [curve]);
  const cycleLeftGeo = useMemo(
    () => buildOffsetRibbonGeometry(curve, 260, -7.8, -5.8, 0.016),
    [curve]
  );
  const cycleRightGeo = useMemo(
    () => buildOffsetRibbonGeometry(curve, 260, 5.8, 7.8, 0.016),
    [curve]
  );
  const sidewalkLeftGeo = useMemo(
    () => buildOffsetRibbonGeometry(curve, 260, -13.8, -7.8, 0.075),
    [curve]
  );
  const sidewalkRightGeo = useMemo(
    () => buildOffsetRibbonGeometry(curve, 260, 7.8, 13.8, 0.075),
    [curve]
  );

  // Place 5 distinct city districts cleanly along the route
  const cityProps = useMemo(() => {
    const b1Sign = [];
    const b2Sign = [];
    const b2Cols = [];
    const b3Balcony = [];
    const b4Wide = [];
    const b6Stack = [];
    const bLarge1 = [];
    const bLarge2 = [];
    const treesCommon = [];
    const treesBirch = [];
    const treesPine = [];
    const bushes = [];
    const flowers = [];
    const benches = [];
    const tables = [];
    const chairs = [];
    const streetlamps = [];
    const trafficLights = [];
    const busStops = [];

    const placeAt = (t, lateral, yawOffset = 0, y = 0.075) => {
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const side = lateral >= 0 ? 1 : -1;
      const faceRoad = Math.atan2(-right.x * side, -right.z * side);
      return {
        position: [pt.x + right.x * lateral, y, pt.z + right.z * lateral],
        rotation: [0, faceRoad + yawOffset, 0],
        scale: 1,
      };
    };

    // DISTRICT 1: City Centre & Cafe Quarter (t = 0.04 .. 0.20)
    [0.05, 0.11, 0.17].forEach((t, i) => {
      b3Balcony.push(placeAt(t, -20.5));
      b2Sign.push(placeAt(t + 0.02, 20.5));
      b1Sign.push(placeAt(t + 0.04, -19.5));
      if (i % 2 === 0) {
        // Outdoor sidewalk cafe seating
        tables.push(placeAt(t + 0.01, -11.5));
        chairs.push(placeAt(t + 0.01, -10.7, 0.5));
        chairs.push(placeAt(t + 0.01, -12.3, -0.5));
        tables.push(placeAt(t + 0.02, 11.5));
        chairs.push(placeAt(t + 0.02, 10.7, -0.4));
      }
    });
    busStops.push(placeAt(0.08, 10.2, -Math.PI / 2, 0.075));
    // Terminal stop removed — bus continues into the mountain tunnel to the About island
    trafficLights.push(placeAt(0.14, 8.2, 0, 0.075));

    // DISTRICT 2: Tree-Lined Grand Boulevard (t = 0.21 .. 0.41)
    for (let i = 0; i < 8; i++) {
      const t = 0.22 + i * 0.025;
      treesCommon.push(placeAt(t, -12.6, i, 0.075));
      treesBirch.push(placeAt(t + 0.012, 12.6, i * 1.4, 0.075));
      if (i % 2 === 0) {
        b2Cols.push(placeAt(t, -21.5));
        b3Balcony.push(placeAt(t + 0.01, 21.5));
      }
    }
    trafficLights.push(placeAt(0.36, -8.2, 0, 0.075));

    // DISTRICT 3: Central City Park & Gardens (t = 0.42 .. 0.63)
    for (let i = 0; i < 14; i++) {
      const t = 0.43 + i * 0.015;
      treesBirch.push(placeAt(t, 16 + (i % 3) * 6, i, -0.1));
      treesPine.push(placeAt(t, -16 - (i % 2) * 5, i * 2, -0.1));
      if (i % 2 === 0) {
        flowers.push(placeAt(t, 12.2, 0, 0.075));
        benches.push(placeAt(t + 0.006, 11.2, 0, 0.075));
        bushes.push(placeAt(t, -12.8, i, 0.075));
      }
    }

    // DISTRICT 4: Bustling Commercial Avenue (t = 0.64 .. 0.85)
    [0.65, 0.71, 0.77, 0.82].forEach((t, i) => {
      b4Wide.push(placeAt(t, -22));
      b6Stack.push(placeAt(t + 0.025, 23));
      b2Sign.push(placeAt(t + 0.03, -20.5));
      if (i % 2 === 0) bLarge1.push(placeAt(t + 0.01, 22));
    });
    busStops.push(placeAt(0.69, 10.2, -Math.PI / 2, 0.075));
    trafficLights.push(placeAt(0.64, 8.2, 0, 0.075));
    trafficLights.push(placeAt(0.84, -8.2, 0, 0.075));

    // Boulevard Double Streetlamps along entire route
    for (let i = 0; i <= 24; i++) {
      const t = 0.04 + (i / 24) * 0.88;
      const side = i % 2 === 0 ? -8.4 : 8.4;
      streetlamps.push(placeAt(t, side, 0, 0.075));
    }

    // Arrival Landmark Buildings (District 5: z = -565)
    bLarge2.push({ position: [-18, 0, -592], rotation: [0, 0.28, 0], scale: 1 });
    bLarge1.push({ position: [18, 0, -592], rotation: [0, -0.28, 0], scale: 1 });

    return {
      b1Sign,
      b2Sign,
      b2Cols,
      b3Balcony,
      b4Wide,
      b6Stack,
      bLarge1,
      bLarge2,
      treesCommon,
      treesBirch,
      treesPine,
      bushes,
      flowers,
      benches,
      tables,
      chairs,
      streetlamps,
      trafficLights,
      busStops,
    };
  }, [curve]);

  const pedestrians = useMemo(
    () => [
      { startT: 0.06, lat: -10.4, dir: 1, speed: 1.5, coat: '#e11d48', hair: '#1e1b18' },
      { startT: 0.12, lat: 10.8, dir: -1, speed: 1.4, coat: '#0284c7', hair: '#78350f' },
      { startT: 0.18, lat: -11.6, dir: 1, speed: 1.6, coat: '#f59e0b', hair: '#292524' },
      { startT: 0.25, lat: 10.2, dir: 1, speed: 1.5, coat: '#10b981', hair: '#1c1917' },
      { startT: 0.31, lat: -10.8, dir: -1, speed: 1.45, coat: '#6366f1', hair: '#451a03' },
      { startT: 0.38, lat: 11.5, dir: -1, speed: 1.55, coat: '#ec4899', hair: '#27272a' },
      { startT: 0.45, lat: -10.5, dir: 1, speed: 1.35, coat: '#0ea5e9', hair: '#18181b' },
      { startT: 0.52, lat: 10.4, dir: 1, speed: 1.4, coat: '#f97316', hair: '#57534e' },
      { startT: 0.58, lat: -11.2, dir: -1, speed: 1.5, coat: '#14b8a6', hair: '#292524' },
      { startT: 0.67, lat: 10.6, dir: -1, speed: 1.65, coat: '#8b5cf6', hair: '#1c1917' },
      { startT: 0.73, lat: -10.2, dir: 1, speed: 1.55, coat: '#dc2626', hair: '#451a03' },
      { startT: 0.79, lat: 11.2, dir: 1, speed: 1.45, coat: '#059669', hair: '#18181b' },
      { startT: 0.85, lat: -10.9, dir: -1, speed: 1.5, coat: '#2563eb', hair: '#78350f' },
    ],
    []
  );

  const cyclists = useMemo(
    () => [
      { startT: 0.1, lat: 6.8, dir: 1, speed: 4.8, jersey: '#ef4444', frame: '#e2e8f0' },
      { startT: 0.24, lat: -6.8, dir: -1, speed: 5.2, jersey: '#0ea5e9', frame: '#f59e0b' },
      { startT: 0.37, lat: 6.8, dir: 1, speed: 5.0, jersey: '#10b981', frame: '#38bdf8' },
      { startT: 0.51, lat: -6.8, dir: -1, speed: 4.6, jersey: '#f59e0b', frame: '#f8fafc' },
      { startT: 0.66, lat: 6.8, dir: 1, speed: 5.4, jersey: '#8b5cf6', frame: '#cbd5e1' },
      { startT: 0.81, lat: -6.8, dir: -1, speed: 4.9, jersey: '#ec4899', frame: '#f1f5f9' },
    ],
    []
  );

  const trafficCars = useMemo(
    () => [
      { startT: 0.22, speed: 13, color: '#2563eb' },
      { startT: 0.44, speed: 14, color: '#e2e8f0' },
      { startT: 0.62, speed: 12, color: '#0f766e' },
      { startT: 0.84, speed: 13.5, color: '#f59e0b' },
    ],
    []
  );

  return (
    <group>
      <fog attach="fog" args={['#9bc6eb', 145, 760]} />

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

      <CityTerrain samples={samples} />

      {/* City Asphalt Avenue, Dedicated Red Cycle Lanes & Stone Sidewalks */}
      <mesh geometry={roadGeo} receiveShadow>
        <meshStandardMaterial map={roadTex} roughness={0.82} metalness={0.06} />
      </mesh>
      <mesh geometry={cycleLeftGeo} receiveShadow>
        <meshStandardMaterial map={cycleTex} roughness={0.84} />
      </mesh>
      <mesh geometry={cycleRightGeo} receiveShadow>
        <meshStandardMaterial map={cycleTex} roughness={0.84} />
      </mesh>
      <mesh geometry={sidewalkLeftGeo} receiveShadow>
        <meshStandardMaterial map={sidewalkTex} roughness={0.9} />
      </mesh>
      <mesh geometry={sidewalkRightGeo} receiveShadow>
        <meshStandardMaterial map={sidewalkTex} roughness={0.9} />
      </mesh>

      {/* Zebra Crosswalks at Key Intersections */}
      <ZebraCrosswalk curve={curve} t={0.14} />
      <ZebraCrosswalk curve={curve} t={0.36} />
      <ZebraCrosswalk curve={curve} t={0.64} />
      <ZebraCrosswalk curve={curve} t={0.84} />

      {/* Park Arched Footbridge in District 3 */}
      <group position={[-36, 0, -285]}>
        <mesh position={[0, 1.4, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[6.2, 6.2, 2.8, 20, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#a8a29e" roughness={0.85} />
        </mesh>
      </group>

      {/* 5-District City Architecture & Landscaping GLB Groups */}
      <EnvModelGroup assetKey="story1Sign" targetHeight={7.2} items={cityProps.b1Sign} />
      <EnvModelGroup assetKey="story2Sign" targetHeight={10.5} items={cityProps.b2Sign} />
      <EnvModelGroup assetKey="story2Columns" targetHeight={11.0} items={cityProps.b2Cols} />
      <EnvModelGroup assetKey="story3Balcony" targetHeight={14.5} items={cityProps.b3Balcony} />
      <EnvModelGroup assetKey="story4Wide" targetHeight={19.0} items={cityProps.b4Wide} />
      <EnvModelGroup assetKey="story6Stack" targetHeight={25.0} items={cityProps.b6Stack} />
      <EnvModelGroup assetKey="building1Large" targetHeight={22.0} items={cityProps.bLarge1} />
      <EnvModelGroup assetKey="building2Large" targetHeight={26.0} items={cityProps.bLarge2} />
      <EnvModelGroup assetKey="commonTree1" targetHeight={8.5} items={cityProps.treesCommon} />
      <EnvModelGroup assetKey="birchTree1" targetHeight={8.8} items={cityProps.treesBirch} />
      <EnvModelGroup assetKey="pineTree2" targetHeight={10.5} items={cityProps.treesPine} />
      <EnvModelGroup assetKey="bush1" targetHeight={1.6} items={cityProps.bushes} />
      <EnvModelGroup assetKey="flowers" targetHeight={0.9} items={cityProps.flowers} />
      <EnvModelGroup assetKey="bench1" targetHeight={1.1} items={cityProps.benches} />
      <EnvModelGroup assetKey="tableRound" targetHeight={0.85} items={cityProps.tables} />
      <EnvModelGroup assetKey="chair1" targetHeight={0.85} items={cityProps.chairs} />
      <EnvModelGroup assetKey="streetlightDouble" targetHeight={7.2} items={cityProps.streetlamps} />
      <EnvModelGroup assetKey="trafficLight" targetHeight={5.2} items={cityProps.trafficLights} />

      {cityProps.busStops.map((bs, idx) => (
        <CityBusStop
          key={idx}
          position={bs.position}
          rotation={bs.rotation}
          isTerminal={bs.isTerminal}
        />
      ))}

      {/* Small Groups Chatting Near City Centre Cafes */}
      {[
        { pos: [-11.8, 0.075, -16], rotY: 0.7, phase: 0.3 },
        { pos: [-10.9, 0.075, -16.8], rotY: -2.4, phase: 1.5 },
        { pos: [11.6, 0.075, -34], rotY: -0.9, phase: 0.9 },
        { pos: [12.3, 0.075, -33.1], rotY: 2.2, phase: 2.1 },
      ].map((g, idx) => (
        <group key={`chat-${idx}`} position={g.pos} rotation={[0, g.rotY, 0]}>
          <RiggedHumanInstance clipName="Idle" phase={g.phase} scale={1.0} />
        </group>
      ))}

      {/* Living City: Animated Pedestrians, Cyclists & Background Traffic */}
      {pedestrians.map((p, idx) => (
        <AnimatedPedestrian
          key={idx}
          curve={curve}
          startT={p.startT}
          lateral={p.lat}
          dir={p.dir}
          speed={p.speed}
          coatColor={p.coat}
          hairColor={p.hair}
        />
      ))}

      {cyclists.map((c, idx) => (
        <AnimatedCyclist
          key={idx}
          curve={curve}
          startT={c.startT}
          lateral={c.lat}
          dir={c.dir}
          speed={c.speed}
          jerseyColor={c.jersey}
          frameColor={c.frame}
        />
      ))}

      {trafficCars.map((car, idx) => (
        <BackgroundCityCar
          key={idx}
          curve={curve}
          startT={car.startT}
          speed={car.speed}
          color={car.color}
        />
      ))}

      {/* Realistic Mountain Road Tunnel at end of bus route (z = -575..-620) */}
      <group position={[0, 0, -575]}>
        {/* Flanking & overhead mountain slope */}
        <mesh position={[-22, 9, -18]} castShadow receiveShadow>
          <coneGeometry args={[28, 32, 7]} />
          <meshStandardMaterial color="#3f5d38" roughness={0.92} />
        </mesh>
        <mesh position={[22, 9, -18]} castShadow receiveShadow>
          <coneGeometry args={[28, 32, 7]} />
          <meshStandardMaterial color="#3b5734" roughness={0.92} />
        </mesh>
        <mesh position={[0, 12, -24]} castShadow receiveShadow>
          <coneGeometry args={[32, 28, 7]} />
          <meshStandardMaterial color="#44623c" roughness={0.92} />
        </mesh>
        {/* Concrete/stone tunnel portal headwall & wing walls */}
        <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[20, 10.5, 4]} />
          <meshStandardMaterial color="#64748b" roughness={0.8} />
        </mesh>
        <mesh position={[-11.5, 3.8, 4]} castShadow>
          <boxGeometry args={[3.5, 7.6, 10]} />
          <meshStandardMaterial color="#64748b" roughness={0.8} />
        </mesh>
        <mesh position={[11.5, 3.8, 4]} castShadow>
          <boxGeometry args={[3.5, 7.6, 10]} />
          <meshStandardMaterial color="#64748b" roughness={0.8} />
        </mesh>
        {/* Dark vaulted tunnel interior */}
        <mesh position={[0, 3.6, -22]}>
          <boxGeometry args={[13.5, 7.2, 48]} />
          <meshStandardMaterial color="#070b12" roughness={0.95} side={THREE.BackSide} />
        </mesh>
        <mesh position={[0, 3.6, -45]}>
          <planeGeometry args={[13.5, 7.2]} />
          <meshBasicMaterial color="#030508" />
        </mesh>
        {[-6, -16, -26, -36].map((lz) => (
          <mesh key={lz} position={[0, 6.9, lz]}>
            <boxGeometry args={[2.2, 0.14, 0.7]} />
            <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.6} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
