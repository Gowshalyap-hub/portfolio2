import React, { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import { latLonToVector3, getNormalQuaternion } from '../../utils/earthTexture';

function LandmarkGeometry({ type, color }) {
  switch (type) {
    case 'tower': // Eiffel Tower
      return (
        <group>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.025, 0.06, 0.1, 4]} />
            <meshStandardMaterial color="#d97706" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <coneGeometry args={[0.032, 0.18, 4]} />
            <meshStandardMaterial color={color} metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      );
    case 'arch': // Colosseum
      return (
        <group>
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.065, 0.072, 0.08, 12, 1, false, 0, Math.PI * 1.65]} />
            <meshStandardMaterial color="#f5d0a9" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.082, 0]}>
            <torusGeometry args={[0.062, 0.008, 6, 16]} />
            <meshStandardMaterial color="#fbbf24" roughness={0.5} />
          </mesh>
        </group>
      );
    case 'statue': // Statue of Liberty
      return (
        <group>
          <mesh position={[0, 0.035, 0]}>
            <boxGeometry args={[0.055, 0.07, 0.055]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.11, 0]}>
            <coneGeometry args={[0.028, 0.1, 8]} />
            <meshStandardMaterial color="#2dd4bf" roughness={0.4} />
          </mesh>
          <mesh position={[0.015, 0.17, 0]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={1.6} />
          </mesh>
        </group>
      );
    case 'clock': // Big Ben
      return (
        <group>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.042, 0.16, 0.042]} />
            <meshStandardMaterial color="#eab308" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.13, 0.022]}>
            <circleGeometry args={[0.014, 12]} />
            <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={1} />
          </mesh>
          <mesh position={[0, 0.19, 0]}>
            <coneGeometry args={[0.032, 0.07, 4]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
        </group>
      );
    case 'dome': // Taj Mahal
      return (
        <group>
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.095, 0.045, 0.095]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.075, 0]}>
            <sphereGeometry args={[0.036, 12, 12]} />
            <meshStandardMaterial color="#ffffff" roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <coneGeometry args={[0.008, 0.03, 6]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.7} />
          </mesh>
        </group>
      );
    case 'torii': // Torii Gate
      return (
        <group>
          <mesh position={[-0.03, 0.06, 0]}>
            <cylinderGeometry args={[0.008, 0.01, 0.12, 8]} />
            <meshStandardMaterial color="#ef4444" roughness={0.4} />
          </mesh>
          <mesh position={[0.03, 0.06, 0]}>
            <cylinderGeometry args={[0.008, 0.01, 0.12, 8]} />
            <meshStandardMaterial color="#ef4444" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.1, 0.016, 0.02]} />
            <meshStandardMaterial color="#dc2626" roughness={0.35} />
          </mesh>
        </group>
      );
    case 'pagoda': // Golden Pagoda
      return (
        <group>
          <mesh position={[0, 0.035, 0]}>
            <coneGeometry args={[0.055, 0.06, 6]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.4} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <coneGeometry args={[0.042, 0.06, 6]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.4} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.135, 0]}>
            <coneGeometry args={[0.026, 0.06, 6]} />
            <meshStandardMaterial color="#fde047" metalness={0.5} roughness={0.3} />
          </mesh>
        </group>
      );
    case 'beacon': // Origin Pin
    default:
      return (
        <group>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.14, 8]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.2} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.032, 12, 12]} />
            <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.5} />
          </mesh>
        </group>
      );
  }
}

export default function LandmarkPin({ landmark, radius = 2.2, onSelectDestination }) {
  const [hovered, setHovered] = useState(false);

  const { position, quaternion } = useMemo(() => {
    const pos = latLonToVector3(landmark.lat, landmark.lon, radius);
    const quat = getNormalQuaternion(pos);
    return { position: pos, quaternion: quat };
  }, [landmark.lat, landmark.lon, radius]);

  return (
    <group
      position={position}
      quaternion={quaternion}
      onClick={(e) => {
        if (landmark.destinationId && onSelectDestination) {
          e.stopPropagation();
          onSelectDestination(landmark.destinationId);
        }
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Glowing Base Disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[0.04, 0.068, 20]} />
        <meshBasicMaterial
          color={hovered ? '#fde047' : '#38bdf8'}
          transparent
          opacity={hovered ? 0.95 : 0.6}
          side={2}
        />
      </mesh>

      <LandmarkGeometry type={landmark.type} color={landmark.color} />

      {hovered && (
        <Html distanceFactor={7} position={[0, 0.28, 0]} center zIndexRange={[5, 10]}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-cyan-300/60 bg-[#071f66]/90 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg backdrop-blur-md">
            <span className="font-semibold text-amber-300">{landmark.name}</span>
            <span className="ml-1.5 text-cyan-200/90">· {landmark.city}</span>
          </div>
        </Html>
      )}
    </group>
  );
}
