import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Generates a realistic 512x2048 weathered asphalt runway texture with
 * tire skid marks, threshold piano keys, aiming points, and centerline dashes.
 */
function createRunwayTexture() {
  const w = 512;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Weathered asphalt base
  ctx.fillStyle = '#262b34';
  ctx.fillRect(0, 0, w, h);

  // Fine tarmac grain
  for (let i = 0; i < 9000; i++) {
    const x = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * w;
    const y = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * h;
    const shade = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 4);
  }

  // Side edge stripes
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(18, 20, 10, h - 40);
  ctx.fillRect(w - 28, 20, 10, h - 40);

  // Threshold piano keys (both ends)
  for (let i = 0; i < 8; i++) {
    const x = 52 + i * 54;
    ctx.fillRect(x, h - 135, 28, 95);
    ctx.fillRect(x, 40, 28, 95);
  }

  // Aiming point blocks
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(105, h - 380, 48, 120);
  ctx.fillRect(w - 153, h - 380, 48, 120);
  ctx.fillRect(105, 260, 48, 120);
  ctx.fillRect(w - 153, 260, 48, 120);

  // Centerline dashes
  for (let y = 170; y < h - 170; y += 92) {
    ctx.fillRect(w / 2 - 7, y, 14, 52);
  }

  // Realistic rubber tire skid marks in touchdown zones
  for (let i = 0; i < 45; i++) {
    const rx = w / 2 + ((Math.sin(i * 45.1) * 43758.5) % 1) * 75 - 37;
    const len = 80 + (i % 5) * 35;
    ctx.fillStyle = 'rgba(10, 12, 16, 0.28)';
    ctx.fillRect(rx - 4, h - 450 + (i % 7) * 28, 6, len);
    ctx.fillRect(rx - 4, 240 + (i % 7) * 28, 6, len);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a realistic aerial airfield grass & earth texture
 */
function createAirfieldGrassTexture(baseHex = '#2f523a') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Mowed grass strips & natural soil patches
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = (y / 16) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, size, 16);
  }
  for (let i = 0; i < 90; i++) {
    const x = (((Math.sin(i * 17.3) * 43758.5) % 1) + 1) % 1 * size;
    const y = (((Math.sin(i * 91.7) * 43758.5) % 1) + 1) % 1 * size;
    const r = 18 + (i % 4) * 14;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(92, 108, 68, 0.28)' : 'rgba(26, 62, 42, 0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a realistic architectural glass-and-concrete window grid texture
 */
function createFacadeTexture(baseColor = '#284a7a', windowColor = '#93c5fd') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 12;
  const padX = 5;
  const padY = 4;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = ((r * 7 + c * 13) % 5) === 0;
      ctx.fillStyle = lit ? '#e0f2fe' : windowColor;
      ctx.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Realistic Airport Runway + Concrete Apron + Terminal with Jetways + Hangars + ATC Tower
 */
export function AirportComplex({
  position = [0, 0, 0],
  groundColor = '#2f523a',
  isDeparture = true,
}) {
  const radarRef = useRef();
  const runwayTex = useMemo(() => createRunwayTexture(), []);
  const grassTex = useMemo(() => createAirfieldGrassTexture(groundColor), [groundColor]);

  useFrame((_, delta) => {
    if (radarRef.current) radarRef.current.rotation.y += delta * 1.4;
  });

  const edgeLights = useMemo(() => {
    const arr = [];
    for (let z = 35; z >= -215; z -= 18) arr.push(z);
    return arr;
  }, []);

  const termZ = isDeparture ? -22 : -148;

  return (
    <group position={position}>
      {/* Textured Airfield Ground */}
      <mesh position={[0, -0.66, -90]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[460, 460]} />
        <meshStandardMaterial map={grassTex} roughness={0.94} metalness={0.04} />
      </mesh>

      {/* Concrete Apron & Parallel Taxiway */}
      <mesh position={[-24, -0.64, termZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 110]} />
        <meshStandardMaterial color="#475569" roughness={0.85} metalness={0.08} />
      </mesh>
      <mesh position={[-12.5, -0.635, -90]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.5, 255]} />
        <meshStandardMaterial color="#3b4454" roughness={0.86} />
      </mesh>
      {/* Yellow Taxiway Centerline */}
      <mesh position={[-12.5, -0.63, -90]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.28, 250]} />
        <meshBasicMaterial color="#fbbf24" />
      </mesh>

      {/* PBR Weathered Asphalt Runway */}
      <mesh position={[0, -0.62, -90]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 270]} />
        <meshStandardMaterial map={runwayTex} roughness={0.78} metalness={0.08} />
      </mesh>

      {/* Runway Edge Lights */}
      {edgeLights.map((z, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[-8.3, -0.52, z]}>
            <sphereGeometry args={[0.14, 6, 6]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
          <mesh position={[8.3, -0.52, z]}>
            <sphereGeometry args={[0.14, 6, 6]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </React.Fragment>
      ))}

      {/* PAPI Approach Lights (Red/White near threshold) */}
      {[-11.5, -13, -14.5, -16].map((px, i) => (
        <mesh key={i} position={[px, -0.5, isDeparture ? -210 : 28]}>
          <boxGeometry args={[0.7, 0.35, 0.7]} />
          <meshBasicMaterial color={i < 2 ? '#f8fafc' : '#ef4444'} />
        </mesh>
      ))}

      {/* Modern Glass Airport Terminal with Jet Bridges */}
      <group position={[-36, -0.62, termZ]}>
        <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[16, 7.2, 48]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh position={[8.05, 3.8, 0]}>
          <boxGeometry args={[0.2, 4.8, 44]} />
          <meshPhysicalMaterial
            color="#0ea5e9"
            roughness={0.08}
            metalness={0.85}
            clearcoat={1}
          />
        </mesh>
        <mesh position={[1.5, 7.5, 0]}>
          <boxGeometry args={[20, 0.7, 52]} />
          <meshStandardMaterial color="#0f2966" roughness={0.3} metalness={0.45} />
        </mesh>
        {/* 3 Boarding Jet Bridges */}
        {[-14, 0, 14].map((jz) => (
          <mesh key={jz} position={[12.5, 3.2, jz]} castShadow>
            <boxGeometry args={[9, 1.5, 1.8]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.5} />
          </mesh>
        ))}
      </group>

      {/* Aircraft Maintenance Hangars */}
      {[-34, -58].map((hz, idx) => (
        <group key={idx} position={[-34, -0.62, termZ + hz]}>
          <mesh position={[0, 4.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[16, 8.4, 18]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.55} metalness={0.5} />
          </mesh>
          <mesh position={[0, 8.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[8.2, 8.2, 18, 16, 1, false, -Math.PI / 2, Math.PI]} />
            <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Air Traffic Control Tower */}
      <group position={[-32, -0.62, termZ + 38]}>
        <mesh position={[0, 8.5, 0]} castShadow>
          <cylinderGeometry args={[1.5, 2.2, 17, 14]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.15} />
        </mesh>
        <mesh position={[0, 17.8, 0]}>
          <cylinderGeometry args={[3.3, 2.3, 2.6, 14]} />
          <meshStandardMaterial color="#3876b8" roughness={0.2} metalness={0.35} />
        </mesh>
        <mesh position={[0, 19.3, 0]}>
          <cylinderGeometry args={[3.6, 3.6, 0.45, 14]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh ref={radarRef} position={[0, 20.2, 0]}>
          <boxGeometry args={[2.5, 0.45, 0.3]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.65} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Distinct 3D World Environment for the Selected Destination ONLY
 */
export function DestinationWorld3D({ destinationId, position = [0, 0, 0] }) {
  const rotorRef = useRef();
  const facadeTex = useMemo(() => createFacadeTexture('#2a456b', '#7dd3fc'), []);

  useFrame((_, delta) => {
    if (rotorRef.current) rotorRef.current.rotation.y += delta * 0.6;
  });

  switch (destinationId) {
    case 'origin':
      return (
        <group position={position}>
          <AirportComplex groundColor="#2e5e46" isDeparture={false} />
          <mesh position={[75, -0.63, -110]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[120, 320]} />
            <meshPhysicalMaterial color="#0284c7" roughness={0.14} metalness={0.6} clearcoat={0.8} />
          </mesh>
          <group position={[28, -0.62, -140]}>
            <mesh position={[0, 8, 0]} castShadow>
              <cylinderGeometry args={[1.6, 2.6, 16, 16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
            <mesh position={[0, 16.8, 0]}>
              <sphereGeometry args={[1.5, 14, 14]} />
              <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.6} />
            </mesh>
          </group>
        </group>
      );

    case 'innovation-island':
      return (
        <group position={position}>
          <AirportComplex groundColor="#244a48" isDeparture={false} />
          {[
            { x: 26, z: -135, w: 9, h: 26, d: 9 },
            { x: 38, z: -152, w: 11, h: 36, d: 11 },
            { x: 24, z: -170, w: 8, h: 20, d: 8 },
            { x: 40, z: -125, w: 9, h: 22, d: 9 },
          ].map((b, i) => (
            <group key={i} position={[b.x, -0.62, b.z]}>
              <mesh position={[0, b.h / 2, 0]} castShadow>
                <boxGeometry args={[b.w, b.h, b.d]} />
                <meshStandardMaterial map={facadeTex} roughness={0.32} metalness={0.25} />
              </mesh>
              <mesh position={[0, b.h + 0.3, 0]}>
                <boxGeometry args={[b.w * 0.9, 0.4, b.d * 0.9]} />
                <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.1} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'tech-city':
      return (
        <group position={position}>
          <AirportComplex groundColor="#243856" isDeparture={false} />
          {[
            { x: 26, z: -120, h: 30 },
            { x: 36, z: -140, h: 44 },
            { x: 28, z: -162, h: 36 },
            { x: 46, z: -154, h: 28 },
            { x: -46, z: -182, h: 32 },
          ].map((t, i) => (
            <group key={i} position={[t.x, -0.62, t.z]}>
              <mesh position={[0, t.h / 2, 0]} castShadow>
                <boxGeometry args={[8, t.h, 8]} />
                <meshStandardMaterial map={facadeTex} roughness={0.3} metalness={0.25} />
              </mesh>
              <mesh position={[0, t.h + 3, 0]}>
                <cylinderGeometry args={[0.15, 0.3, 6, 8]} />
                <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.2} />
              </mesh>
            </group>
          ))}
          <mesh ref={rotorRef} position={[26, 9, -142]}>
            <octahedronGeometry args={[3.2, 0]} />
            <meshStandardMaterial color="#fbbf24" wireframe emissive="#fbbf24" emissiveIntensity={0.8} />
          </mesh>
        </group>
      );

    case 'achievement-mountain':
      return (
        <group position={position}>
          <AirportComplex groundColor="#355844" isDeparture={false} />
          {[
            { x: 46, z: -155, r: 30, h: 52 },
            { x: 74, z: -195, r: 38, h: 68 },
            { x: -62, z: -190, r: 32, h: 56 },
            { x: 24, z: -235, r: 38, h: 60 },
          ].map((m, i) => (
            <group key={i} position={[m.x, -0.62, m.z]}>
              <mesh position={[0, m.h / 2, 0]}>
                <coneGeometry args={[m.r, m.h, 9]} />
                <meshStandardMaterial color="#475569" roughness={0.9} />
              </mesh>
              <mesh position={[0, m.h * 0.78, 0]}>
                <coneGeometry args={[m.r * 0.44, m.h * 0.44, 9]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'connection-harbour':
    default:
      return (
        <group position={position}>
          <AirportComplex groundColor="#2b5049" isDeparture={false} />
          <mesh position={[75, -0.63, -120]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[130, 320]} />
            <meshPhysicalMaterial color="#0369a1" roughness={0.12} metalness={0.65} clearcoat={0.9} />
          </mesh>
          {[-115, -140, -165].map((z, i) => (
            <group key={i} position={[24, -0.5, z]}>
              <mesh>
                <boxGeometry args={[16, 0.35, 2.2]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
              </mesh>
              <mesh position={[6, 0.7, 3.2]}>
                <boxGeometry args={[6.5, 1.2, 2.4]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>
      );
  }
}
