import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Detailed railway bogie with 2 flanged steel wheelsets, side frames & suspension springs
 */
function TrainBogie({ position, speedRef }) {
  const axle1Ref = useRef();
  const axle2Ref = useRef();

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const speed = speedRef?.current ?? 0;
    const spin = -(speed * delta) / 0.42;
    if (axle1Ref.current) axle1Ref.current.rotation.x += spin;
    if (axle2Ref.current) axle2Ref.current.rotation.x += spin;
  });

  return (
    <group position={position}>
      {/* Bogie Side Frames */}
      {[-0.86, 0.86].map((x, i) => (
        <mesh key={i} position={[x, 0.46, 0]} castShadow>
          <boxGeometry args={[0.14, 0.24, 2.3]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.42} />
        </mesh>
      ))}
      {/* Central Bolster */}
      <mesh position={[0, 0.52, 0]}>
        <boxGeometry args={[1.65, 0.18, 0.55]} />
        <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.5} />
      </mesh>
      {/* Front & Rear Wheelsets (gauge 1.44m) */}
      {[
        { ref: axle1Ref, z: -0.82 },
        { ref: axle2Ref, z: 0.82 },
      ].map((ax, idx) => (
        <group key={idx} ref={ax.ref} position={[0, 0.42, ax.z]}>
          {/* Axle Shaft */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.075, 1.56, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
          </mesh>
          {/* Left & Right Steel Flanged Wheels */}
          {[-0.72, 0.72].map((wx, wIdx) => (
            <group key={wIdx} position={[wx, 0, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.42, 0.42, 0.13, 24]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[wx > 0 ? -0.055 : 0.055, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.46, 0.46, 0.03, 24]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
              </mesh>
              {/* High-contrast brake disc spokes for visible rotation */}
              <mesh position={[wx > 0 ? 0.07 : -0.07, 0, 0]}>
                <boxGeometry args={[0.02, 0.56, 0.08]} />
                <meshStandardMaterial color="#1e40af" metalness={0.6} roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Streamlined Royal-Blue & Pearl-White Express Locomotive (length ~16.2m, front = -Z)
 */
export function ExpressLocomotive({ speedRef, headlightsOn = true, braking = false }) {
  const { bodyGeo } = useMemo(() => {
    const s = new THREE.Shape();
    // Shape X maps to -Z after rotateY(PI/2): +X is FRONT (-Z), -X is REAR (+Z)
    s.moveTo(-7.8, 0.72);
    s.lineTo(5.6, 0.72);
    // Streamlined aerodynamic bullet nose
    s.bezierCurveTo(7.4, 0.74, 8.2, 1.05, 8.25, 1.48);
    // Sloped panoramic cab windshield
    s.lineTo(6.35, 3.05);
    // Aerodynamic roofline
    s.quadraticCurveTo(5.8, 3.48, 4.9, 3.5);
    s.lineTo(-7.6, 3.5);
    s.quadraticCurveTo(-7.85, 3.48, -7.85, 3.15);
    s.lineTo(-7.85, 0.78);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 2.68,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.11,
      bevelThickness: 0.11,
    });
    geo.translate(0, 0, -1.34);
    geo.rotateY(Math.PI / 2);
    return { bodyGeo: geo };
  }, []);

  return (
    <group>
      {/* Dark Undercarriage Skirt */}
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.55, 0.36, 15.2]} />
        <meshStandardMaterial color="#111827" roughness={0.82} metalness={0.35} />
      </mesh>

      {/* Pearl-White Streamlined Shell */}
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#f8fafc"
          roughness={0.18}
          metalness={0.16}
          clearcoat={0.94}
          clearcoatRoughness={0.1}
          envMapIntensity={1.45}
        />
      </mesh>

      {/* Royal-Blue Lower & Nose Livery */}
      <mesh position={[0, 1.32, 0.25]} castShadow>
        <boxGeometry args={[2.93, 1.08, 15.1]} />
        <meshPhysicalMaterial
          color="#1e3a8a"
          roughness={0.2}
          metalness={0.28}
          clearcoat={0.92}
          clearcoatRoughness={0.12}
          envMapIntensity={1.45}
        />
      </mesh>
      {/* Subtle Gold Express Accent Stripe */}
      <mesh position={[0, 1.9, 0.15]}>
        <boxGeometry args={[2.95, 0.1, 15.2]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.68} roughness={0.24} />
      </mesh>

      {/* Streamlined Cab Windshield */}
      <mesh position={[0, 2.38, -7.25]} rotation={[0.7, 0, 0]}>
        <boxGeometry args={[2.46, 1.45, 0.08]} />
        <meshPhysicalMaterial
          color="#7dd3fc"
          transparent
          opacity={0.48}
          roughness={0.05}
          metalness={0.2}
          envMapIntensity={1.8}
        />
      </mesh>

      {/* Side Cab Windows & Louvres */}
      {[-1.47, 1.47].map((x, sIdx) => (
        <group key={sIdx}>
          <mesh position={[x, 2.5, -5.7]}>
            <boxGeometry args={[0.04, 0.82, 1.8]} />
            <meshPhysicalMaterial color="#93c5fd" transparent opacity={0.5} roughness={0.06} />
          </mesh>
          {/* Side Passenger/Equipment Windows */}
          {[-3.4, -1.6, 0.2, 2.0, 3.8, 5.6].map((z, wIdx) => (
            <mesh key={wIdx} position={[x, 2.48, z]}>
              <boxGeometry args={[0.04, 0.78, 1.32]} />
              <meshPhysicalMaterial
                color="#93c5fd"
                transparent
                opacity={0.48}
                roughness={0.06}
                envMapIntensity={1.6}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Twin LED Projector Headlights & Upper Cab Marker Light */}
      {[-0.86, 0.86].map((x, i) => (
        <mesh key={i} position={[x, 1.18, -8.25]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.12, 16]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fef08a"
            emissiveIntensity={headlightsOn ? 2.8 : 0.2}
          />
        </mesh>
      ))}
      <mesh position={[0, 3.25, -5.85]}>
        <boxGeometry args={[0.55, 0.14, 0.12]} />
        <meshStandardMaterial
          color="#fef9c3"
          emissive="#fde047"
          emissiveIntensity={headlightsOn ? 2.2 : 0.2}
        />
      </mesh>

      {/* Roof Pantograph & HVAC Pods */}
      <mesh position={[0, 3.72, -1.5]} castShadow>
        <boxGeometry args={[1.65, 0.26, 3.2]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} />
      </mesh>
      <group position={[0, 3.65, 3.2]}>
        <mesh position={[0, 0.35, -0.3]} rotation={[0.45, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.1, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.85, 0.1]} rotation={[-0.45, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.1, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.3, 0.45]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 1.45, 8]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* Rear Gangway Connection Bellows */}
      <mesh position={[0, 2.0, 7.85]}>
        <boxGeometry args={[2.1, 2.25, 0.45]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>

      {/* Rear Brake/Marker Lights */}
      {[-0.95, 0.95].map((x, i) => (
        <mesh key={i} position={[x, 1.28, 7.82]}>
          <boxGeometry args={[0.24, 0.28, 0.06]} />
          <meshStandardMaterial
            color="#dc2626"
            emissive="#ef4444"
            emissiveIntensity={braking ? 2.6 : 0.8}
          />
        </mesh>
      ))}

      {/* Front & Rear Bogies */}
      <TrainBogie position={[0, 0, -5.2]} speedRef={speedRef} />
      <TrainBogie position={[0, 0, 5.2]} speedRef={speedRef} />

      {headlightsOn && (
        <pointLight position={[0, 1.4, -9.2]} intensity={2.4} distance={24} color="#fff7d6" />
      )}
    </group>
  );
}

/**
 * Express Passenger Coach (length ~16.0m) with panoramic windows, doors, bogies & gangways
 */
export function PassengerCoach({ speedRef, isLast = false, braking = false }) {
  const { coachGeo } = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-7.8, 0.72);
    s.lineTo(7.8, 0.72);
    s.lineTo(7.8, 3.25);
    s.quadraticCurveTo(7.8, 3.5, 7.35, 3.5);
    s.lineTo(-7.35, 3.5);
    s.quadraticCurveTo(-7.8, 3.5, -7.8, 3.25);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 2.68,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.1,
      bevelThickness: 0.1,
    });
    geo.translate(0, 0, -1.34);
    geo.rotateY(Math.PI / 2);
    return { coachGeo: geo };
  }, []);

  return (
    <group>
      {/* Undercarriage Skirt */}
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.55, 0.36, 15.2]} />
        <meshStandardMaterial color="#111827" roughness={0.82} metalness={0.35} />
      </mesh>

      {/* Pearl-White Coach Shell */}
      <mesh geometry={coachGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#f8fafc"
          roughness={0.18}
          metalness={0.16}
          clearcoat={0.94}
          clearcoatRoughness={0.1}
          envMapIntensity={1.45}
        />
      </mesh>

      {/* Royal-Blue Lower Band & Gold Express Stripe */}
      <mesh position={[0, 1.32, 0]} castShadow>
        <boxGeometry args={[2.92, 1.08, 15.5]} />
        <meshPhysicalMaterial
          color="#1e3a8a"
          roughness={0.2}
          metalness={0.28}
          clearcoat={0.92}
          clearcoatRoughness={0.12}
        />
      </mesh>
      <mesh position={[0, 1.9, 0]}>
        <boxGeometry args={[2.94, 0.1, 15.55]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.68} roughness={0.24} />
      </mesh>

      {/* Continuous Dark Window Frame + Tinted Passenger Windows + Sliding Doors */}
      {[-1.46, 1.46].map((x, sIdx) => (
        <group key={sIdx}>
          <mesh position={[x, 2.48, 0]}>
            <boxGeometry args={[0.03, 0.94, 12.6]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.4} />
          </mesh>
          {[-5.1, -3.4, -1.7, 0, 1.7, 3.4, 5.1].map((z, wIdx) => (
            <mesh key={wIdx} position={[x + (sIdx === 0 ? -0.015 : 0.015), 2.48, z]}>
              <boxGeometry args={[0.025, 0.8, 1.38]} />
              <meshPhysicalMaterial
                color="#93c5fd"
                transparent
                opacity={0.48}
                roughness={0.05}
                envMapIntensity={1.65}
              />
            </mesh>
          ))}
          {/* Front & Rear Passenger Boarding Doors */}
          {[-6.9, 6.9].map((dz, dIdx) => (
            <mesh key={dIdx} position={[x + (sIdx === 0 ? -0.015 : 0.015), 1.95, dz]}>
              <boxGeometry args={[0.03, 1.95, 1.1]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Roof HVAC Pods */}
      {[-3.6, 3.6].map((z, i) => (
        <mesh key={i} position={[0, 3.68, z]} castShadow>
          <boxGeometry args={[1.6, 0.22, 2.8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.38} />
        </mesh>
      ))}

      {/* Front & Rear Accordion Gangway Bellows */}
      <mesh position={[0, 2.0, -7.85]}>
        <boxGeometry args={[2.1, 2.25, 0.45]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      {!isLast ? (
        <mesh position={[0, 2.0, 7.85]}>
          <boxGeometry args={[2.1, 2.25, 0.45]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
      ) : (
        /* Tail Marker Lights on Last Coach */
        [-0.95, 0.95].map((x, i) => (
          <mesh key={i} position={[x, 1.28, 7.92]}>
            <boxGeometry args={[0.24, 0.28, 0.06]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={braking ? 3.0 : 1.3}
            />
          </mesh>
        ))
      )}

      {/* Front & Rear Bogies */}
      <TrainBogie position={[0, 0, -5.2]} speedRef={speedRef} />
      <TrainBogie position={[0, 0, 5.2]} speedRef={speedRef} />
    </group>
  );
}
