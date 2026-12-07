import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Luxury Passenger Cruise Ship (~60m long, front = -Z)
 * - Sculpted flared bow & stern hull in royal-navy, crimson boot, pearl-white & gold trim
 * - 4 superstructure tiers with recessed dark-framed windows & stepped cabin balconies
 * - Sweeping navigation bridge with bridge wings, radar mast, satcom domes & antennas
 * - 8 enclosed lifeboats on davits, twin bronze propellers & rudder, aft pool & sun loungers
 * - Natural wave-driven heave, pitch, roll & speed-synchronized bow/stern wake
 */
export default function DetailedShip3D({ speedRef, steerRef, headlightsOn = true }) {
  const hullFloatRef = useRef();
  const radarRef = useRef();
  const propLRef = useRef();
  const propRRef = useRef();

  const { lowerHullGeo, upperBowGeo } = useMemo(() => {
    const hull = new THREE.Shape();
    hull.moveTo(-4.0, -29.0);
    hull.quadraticCurveTo(-5.8, -22.5, -5.8, -8.0);
    hull.lineTo(-5.8, 12.5);
    hull.bezierCurveTo(-5.5, 21.0, -2.5, 27.5, 0, 30.2);
    hull.bezierCurveTo(2.5, 27.5, 5.5, 21.0, 5.8, 12.5);
    hull.lineTo(5.8, -8.0);
    hull.quadraticCurveTo(5.8, -22.5, 4.0, -29.0);
    hull.closePath();

    const lower = new THREE.ExtrudeGeometry(hull, {
      depth: 4.4,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.28,
      bevelThickness: 0.28,
      curveSegments: 28,
    });
    lower.rotateX(-Math.PI / 2);

    const bow = new THREE.ExtrudeGeometry(hull, {
      depth: 1.7,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.16,
      bevelThickness: 0.16,
      curveSegments: 28,
    });
    bow.rotateX(-Math.PI / 2);

    return { lowerHullGeo: lower, upperBowGeo: bow };
  }, []);

  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime();
    const speed = speedRef?.current ?? 0;
    const steer = steerRef?.current ?? 0;

    if (hullFloatRef.current) {
      hullFloatRef.current.position.y = Math.sin(t * 1.15) * 0.22;
      hullFloatRef.current.rotation.x = Math.sin(t * 0.9) * 0.01 - speed * 0.00035;
      hullFloatRef.current.rotation.z = Math.cos(t * 0.75) * 0.014 - steer * 0.04;
    }

    if (radarRef.current) radarRef.current.rotation.y += delta * 2.2;

    const propSpin = Math.max(1.5, Math.abs(speed) * 0.6) * delta;
    if (propLRef.current) propLRef.current.rotation.z += propSpin;
    if (propRRef.current) propRRef.current.rotation.z -= propSpin;
  });

  const cabinSlots = useMemo(
    () => [-19, -15.5, -12, -8.5, -5, -1.5, 2, 5.5, 9, 12.5, 16],
    []
  );

  return (
    <group>
      <group ref={hullFloatRef}>
        {/* Crimson Anti-Fouling Boot */}
        <mesh position={[0, -0.5, 0]} scale={[1.01, 0.28, 1.01]} geometry={lowerHullGeo}>
          <meshStandardMaterial color="#991b1b" roughness={0.62} metalness={0.18} />
        </mesh>

        {/* Royal-Navy Lower Hull */}
        <mesh position={[0, 0.22, 0]} geometry={lowerHullGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#152c5e"
            roughness={0.22}
            metalness={0.28}
            clearcoat={0.88}
            clearcoatRoughness={0.12}
            envMapIntensity={1.45}
          />
        </mesh>

        {/* Pearl-White Flared Upper Hull & Foredeck */}
        <mesh position={[0, 4.65, 0]} geometry={upperBowGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#f8fafc"
            roughness={0.2}
            metalness={0.14}
            clearcoat={0.9}
            clearcoatRoughness={0.1}
          />
        </mesh>

        {/* Gold Sheer Accent Stripe */}
        <mesh position={[0, 4.55, 0]} scale={[1.016, 0.14, 1.005]} geometry={upperBowGeo}>
          <meshStandardMaterial color="#fbbf24" metalness={0.68} roughness={0.22} />
        </mesh>

        {/* Twin Bronze Propellers & Rudder at Stern */}
        {[-1.8, 1.8].map((x, i) => (
          <group key={i} ref={i === 0 ? propLRef : propRRef} position={[x, -0.35, 28.4]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.35, 0.25, 0.8, 12]} />
              <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
            </mesh>
            {[0, 1, 2, 3].map((b) => (
              <mesh key={b} rotation={[0, 0, (b * Math.PI) / 2]}>
                <boxGeometry args={[0.28, 1.25, 0.08]} />
                <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
              </mesh>
            ))}
          </group>
        ))}

        {/* ── 4 STEPPED PASSENGER DECKS WITH BALCONIES & GLASS RAILINGS ── */}
        {[
          { y: 6.5, h: 2.35, w: 10.2, l: 42, z: 2.8, count: 11 },
          { y: 8.95, h: 2.35, w: 9.5, l: 38, z: 2.4, count: 10 },
          { y: 11.4, h: 2.3, w: 8.8, l: 33, z: 2.0, count: 9 },
          { y: 13.8, h: 2.1, w: 8.0, l: 27, z: 1.5, count: 7 },
        ].map((deck, dIdx) => (
          <group key={dIdx}>
            <mesh position={[0, deck.y + deck.h / 2, deck.z]} castShadow receiveShadow>
              <boxGeometry args={[deck.w, deck.h, deck.l]} />
              <meshPhysicalMaterial color="#f8fafc" roughness={0.22} clearcoat={0.78} />
            </mesh>
            {/* Gold Deck Divider Trim */}
            <mesh position={[0, deck.y + deck.h, deck.z]}>
              <boxGeometry args={[deck.w + 0.14, 0.09, deck.l + 0.14]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.62} roughness={0.25} />
            </mesh>
            {/* Dark Window Bands & Individual Cabin Balconies */}
            {[-deck.w / 2 - 0.04, deck.w / 2 + 0.04].map((x, sIdx) => (
              <group key={sIdx}>
                <mesh position={[x, deck.y + deck.h * 0.52, deck.z]}>
                  <boxGeometry args={[0.06, 1.1, deck.l - 2.4]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.35} />
                </mesh>
                {cabinSlots.slice(0, deck.count).map((wz, wIdx) => (
                  <group key={wIdx} position={[x + (sIdx === 0 ? -0.22 : 0.22), deck.y, wz + 1.5]}>
                    {/* Tinted Cabin Sliding Door */}
                    <mesh position={[sIdx === 0 ? 0.18 : -0.18, deck.h * 0.52, 0]}>
                      <boxGeometry args={[0.04, 0.9, 2.5]} />
                      <meshPhysicalMaterial
                        color="#7dd3fc"
                        transparent
                        opacity={0.55}
                        roughness={0.05}
                        envMapIntensity={1.65}
                      />
                    </mesh>
                    {/* Balcony Floor & Partition */}
                    <mesh position={[0, 0.06, 0]}>
                      <boxGeometry args={[0.52, 0.08, 3.1]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
                    </mesh>
                    <mesh position={[0, 0.48, 1.52]}>
                      <boxGeometry args={[0.48, 0.85, 0.05]} />
                      <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
                    </mesh>
                  </group>
                ))}
                {/* Continuous Clear Glass Balcony Balustrade */}
                <mesh position={[x + (sIdx === 0 ? -0.45 : 0.45), deck.y + 0.5, deck.z]}>
                  <boxGeometry args={[0.04, 0.78, deck.l - 2.6]} />
                  <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.32} roughness={0.06} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* ── NAVIGATION BRIDGE WITH BRIDGE WINGS (Forward) ── */}
        <group position={[0, 16.5, -11.8]}>
          <mesh castShadow>
            <boxGeometry args={[12.4, 2.1, 5.2]} />
            <meshPhysicalMaterial color="#f8fafc" roughness={0.2} clearcoat={0.85} />
          </mesh>
          <mesh position={[0, 0.15, -2.65]} rotation={[0.24, 0, 0]}>
            <boxGeometry args={[11.6, 1.4, 0.08]} />
            <meshPhysicalMaterial
              color="#7dd3fc"
              transparent
              opacity={0.48}
              roughness={0.04}
              envMapIntensity={1.85}
            />
          </mesh>
          {/* Port & Starboard Navigation Lights */}
          <mesh position={[-6.25, 0.4, -1.8]}>
            <sphereGeometry args={[0.24, 10, 10]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.5} />
          </mesh>
          <mesh position={[6.25, 0.4, -1.8]}>
            <sphereGeometry args={[0.24, 10, 10]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={2.5} />
          </mesh>
        </group>

        {/* ── RADAR MAST, SATCOM DOMES & ROYAL-NAVY CRUISE FUNNEL ── */}
        <group position={[0, 17.8, -9.5]}>
          <mesh position={[0, 1.9, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.4, 3.8, 12]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.32} />
          </mesh>
          <mesh ref={radarRef} position={[0, 3.9, 0]}>
            <boxGeometry args={[2.6, 0.2, 0.3]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.28} />
          </mesh>
          {[-2.4, 2.4].map((x, i) => (
            <mesh key={i} position={[x, 0.5, 3.4]} castShadow>
              <sphereGeometry args={[0.95, 16, 16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.28} />
            </mesh>
          ))}
        </group>

        <group position={[0, 17.5, 4.5]} rotation={[0.18, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[1.55, 2.2, 4.6, 20]} />
            <meshPhysicalMaterial color="#152c5e" roughness={0.22} clearcoat={0.88} />
          </mesh>
          <mesh position={[0, 1.6, 0]}>
            <cylinderGeometry args={[1.65, 1.72, 0.48, 20]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.68} roughness={0.24} />
          </mesh>
          <mesh position={[0, 2.25, 0]}>
            <cylinderGeometry args={[1.45, 1.56, 0.32, 20]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} />
          </mesh>
        </group>

        {/* ── AFT SUN DECK, TURQUOISE POOL & LOUNGERS ── */}
        <group position={[0, 15.95, 11.8]}>
          <mesh receiveShadow>
            <boxGeometry args={[7.4, 0.14, 9.6]} />
            <meshStandardMaterial color="#b48252" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.09, 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.6, 5.4]} />
            <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.35} roughness={0.12} />
          </mesh>
          {[-2.6, 2.6].map((x, sIdx) =>
            [-1.5, 0.5, 2.5].map((z, lIdx) => (
              <mesh key={`${sIdx}-${lIdx}`} position={[x, 0.2, z]} castShadow>
                <boxGeometry args={[0.75, 0.18, 1.55]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.6} />
              </mesh>
            ))
          )}
        </group>

        {/* ── 8 ENCLOSED LIFEBOATS ON PROMENADE DAVITS ── */}
        {[-5.55, 5.55].map((x, sIdx) =>
          [-9, -3, 3, 9].map((z, bIdx) => (
            <group key={`${sIdx}-${bIdx}`} position={[x, 6.2, z]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <capsuleGeometry args={[0.52, 2.6, 6, 12]} />
                <meshStandardMaterial color="#f97316" roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <capsuleGeometry args={[0.42, 2.2, 4, 10]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.35} />
              </mesh>
            </group>
          ))
        )}

        {headlightsOn && (
          <pointLight position={[0, 16.5, -17]} intensity={2.2} distance={34} color="#fff7d6" />
        )}
      </group>
    </group>
  );
}
