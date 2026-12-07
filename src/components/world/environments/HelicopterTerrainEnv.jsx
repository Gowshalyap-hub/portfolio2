import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import FlightSkyEnv from './FlightSkyEnv';

function createBuildingFacade(baseColor = '#284a7a', windowColor = '#93c5fd') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r * 7 + c * 13) % 5 === 0 ? '#e0f2fe' : windowColor;
      ctx.fillRect(c * 32 + 5, r * 21 + 4, 22, 13);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHelipadAsphaltTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#272c36';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 4000; i++) {
    const x = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * size;
    const y = (((Math.sin(i * 78.233) * 43758.5453) % 1) + 1) % 1 * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createApronGrassTexture(baseHex = '#2e513a') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = (y / 16) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, size, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Realistic PBR Helipad Complex with Weathered Asphalt Pad, 'H' Marking,
 * Perimeter Lights, Glass Heliport Lounge & ATC Tower
 */
export function HelipadComplex({ position = [0, 0, 0], isDeparture = true }) {
  const radarRef = useRef();
  const asphaltTex = useMemo(() => createHelipadAsphaltTexture(), []);
  const grassTex = useMemo(() => createApronGrassTexture(), []);
  const facadeTex = useMemo(() => createBuildingFacade('#2c4d7a', '#93c5fd'), []);

  useFrame((_, delta) => {
    if (radarRef.current) radarRef.current.rotation.y += delta * 1.4;
  });

  const lightRing = useMemo(() => {
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push([Math.cos(a) * 11.4, 0.08, Math.sin(a) * 11.4]);
    }
    return pts;
  }, []);

  return (
    <group position={position}>
      {/* Mowed Airfield Ground Apron */}
      <mesh position={[0, -0.55, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[340, 340]} />
        <meshStandardMaterial map={grassTex} roughness={0.94} metalness={0.04} />
      </mesh>

      {/* Concrete Apron Platform */}
      <mesh position={[-8, -0.28, -4]} receiveShadow>
        <boxGeometry args={[48, 0.5, 44]} />
        <meshStandardMaterial color="#475569" roughness={0.86} metalness={0.06} />
      </mesh>

      {/* Weathered Asphalt Landing Circle */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[11.2, 40]} />
        <meshStandardMaterial map={asphaltTex} roughness={0.8} metalness={0.08} />
      </mesh>

      {/* Yellow Safety Perimeter Ring */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.8, 9.35, 40]} />
        <meshBasicMaterial color="#fbbf24" />
      </mesh>

      {/* Bold White 'H' Marking */}
      <mesh position={[-2.1, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.9, 5.4]} />
        <meshBasicMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[2.1, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.9, 5.4]} />
        <meshBasicMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.2, 0.9]} />
        <meshBasicMaterial color="#f8fafc" />
      </mesh>

      {/* Perimeter Helipad Lights */}
      {lightRing.map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshBasicMaterial color={idx % 2 === 0 ? '#4ade80' : '#fbbf24'} />
        </mesh>
      ))}

      {/* Modern Glass Heliport Lounge & Hangar */}
      <group position={[-22, -0.05, isDeparture ? -6 : -12]}>
        <mesh position={[0, 2.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[12, 5.6, 22]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.38} metalness={0.22} />
        </mesh>
        <mesh position={[6.05, 2.8, 0]}>
          <boxGeometry args={[0.2, 3.8, 19]} />
          <meshStandardMaterial map={facadeTex} roughness={0.2} metalness={0.35} />
        </mesh>
        <mesh position={[0.8, 5.8, 0]}>
          <boxGeometry args={[14.5, 0.55, 24]} />
          <meshStandardMaterial color="#0f2966" roughness={0.35} />
        </mesh>
      </group>

      {/* Heliport Control Tower */}
      <group position={[-22, -0.05, isDeparture ? -24 : 8]}>
        <mesh position={[0, 6.5, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.8, 13, 12]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
        </mesh>
        <mesh position={[0, 13.8, 0]}>
          <cylinderGeometry args={[2.6, 1.8, 2.2, 12]} />
          <meshStandardMaterial color="#3876b8" roughness={0.2} metalness={0.35} />
        </mesh>
        <mesh position={[0, 15.1, 0]}>
          <cylinderGeometry args={[2.8, 2.8, 0.4, 12]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh ref={radarRef} position={[0, 15.8, 0]}>
          <boxGeometry args={[2.0, 0.4, 0.25]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.65} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Distinct Destination Landmarks Around the Arrival Helipad (Selected Destination ONLY)
 */
export function HelipadDestinationWorld({ destinationId, position = [0, 0, -560] }) {
  const facadeTex = useMemo(() => createBuildingFacade('#294978', '#7dd3fc'), []);

  return (
    <group position={position}>
      <HelipadComplex isDeparture={false} />

      {destinationId === 'origin' && (
        <group position={[28, -0.5, -24]}>
          <mesh position={[0, 8, 0]} castShadow>
            <cylinderGeometry args={[1.6, 2.6, 16, 16]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[0, 16.8, 0]}>
            <sphereGeometry args={[1.5, 14, 14]} />
            <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.5} />
          </mesh>
        </group>
      )}

      {(destinationId === 'innovation-island' || destinationId === 'tech-city') && (
        <group>
          {[
            { x: 26, z: -22, w: 9, h: 26, d: 9 },
            { x: 38, z: -38, w: 11, h: 36, d: 11 },
            { x: 24, z: -56, w: 8, h: 22, d: 8 },
          ].map((b, i) => (
            <group key={i} position={[b.x, -0.5, b.z]}>
              <mesh position={[0, b.h / 2, 0]} castShadow>
                <boxGeometry args={[b.w, b.h, b.d]} />
                <meshStandardMaterial map={facadeTex} roughness={0.32} metalness={0.24} />
              </mesh>
              <mesh position={[0, b.h + 0.3, 0]}>
                <boxGeometry args={[b.w * 0.9, 0.4, b.d * 0.9]} />
                <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.0} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {destinationId === 'achievement-mountain' && (
        <group position={[34, -0.5, -36]}>
          <mesh position={[0, 18, 0]}>
            <coneGeometry args={[20, 36, 9]} />
            <meshStandardMaterial color="#475569" roughness={0.9} />
          </mesh>
          <mesh position={[0, 28, 0]}>
            <coneGeometry args={[8.8, 15.8, 9]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.7} />
          </mesh>
        </group>
      )}

      {destinationId === 'connection-harbour' && (
        <group>
          <mesh position={[65, -0.52, -20]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[110, 220]} />
            <meshPhysicalMaterial color="#0369a1" roughness={0.14} metalness={0.6} clearcoat={0.85} />
          </mesh>
          <group position={[22, -0.4, -22]}>
            <mesh>
              <boxGeometry args={[16, 0.35, 2.5]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
            </mesh>
            <mesh position={[6, 0.75, 3]}>
              <boxGeometry args={[6.5, 1.2, 2.4]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.3} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}

/**
 * Reuses the exact approved Airplane Sky, 360° Environment, Raymarched Cumulus Cloud Sea,
 * and HorizonTerrain — plus Departure & Destination Helipads.
 */
export default function HelicopterTerrainEnv({
  heliPosRef,
  targetDestinationId,
  isCompact = false,
}) {
  return (
    <>
      <FlightSkyEnv planePosRef={heliPosRef} isCompact={isCompact} />

      {/* Departure Helipad */}
      <HelipadComplex position={[0, 0, 0]} isDeparture />

      {/* Arrival Helipad + Selected Destination World */}
      <HelipadDestinationWorld destinationId={targetDestinationId} position={[0, 0, -680]} />
    </>
  );
}
