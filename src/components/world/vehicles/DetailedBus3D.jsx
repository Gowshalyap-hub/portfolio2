import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Detailed 10-bolt coach alloy wheel with deep-dish silver rim, tire sidewall & hub
 */
function CoachWheel({ wheelRef, position, isLeft = true }) {
  const spokeAngles = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3);
  const sideDir = isLeft ? -1 : 1;

  return (
    <group position={position}>
      <group ref={wheelRef}>
        {/* Rubber Tire */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.5, 0.5, 0.34, 32]} />
          <meshStandardMaterial color="#15181e" roughness={0.88} metalness={0.05} />
        </mesh>
        {/* Outer Tire Shoulder Bevel */}
        <mesh position={[sideDir * 0.14, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.41, 0.08, 10, 28]} />
          <meshStandardMaterial color="#1c2026" roughness={0.84} />
        </mesh>
        {/* Brushed Alloy Rim Dish */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.33, 0.33, 0.35, 24]} />
          <meshStandardMaterial color="#d8e0ea" metalness={0.88} roughness={0.2} />
        </mesh>
        {/* Dark Brake Rotor / Recess */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.26, 0.26, 0.36, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.5} />
        </mesh>
        {/* 6 Sculpted Alloy Spokes */}
        {spokeAngles.map((a, idx) => (
          <mesh
            key={idx}
            position={[sideDir * 0.165, Math.sin(a) * 0.14, Math.cos(a) * 0.14]}
            rotation={[a, 0, 0]}
          >
            <boxGeometry args={[0.04, 0.055, 0.27]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.92} roughness={0.16} />
          </mesh>
        ))}
        {/* Royal-Blue Center Hub Cap */}
        <mesh position={[sideDir * 0.17, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 0.055, 18]} />
          <meshStandardMaterial color="#1e40af" metalness={0.7} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Natural-proportioned seated passenger on the open-top upper deck
 */
function SeatedPassenger({ position, jacketColor, hatColor, phaseOffset = 0 }) {
  const headRef = useRef();

  useFrame(({ clock }) => {
    if (headRef.current) {
      const t = clock.getElapsedTime() + phaseOffset;
      headRef.current.rotation.y = Math.sin(t * 0.85) * 0.3;
      headRef.current.rotation.x = Math.sin(t * 1.25) * 0.06;
    }
  });

  return (
    <group position={position}>
      {/* Torso + Shoulders */}
      <mesh position={[0, 0.36, 0]} castShadow>
        <capsuleGeometry args={[0.13, 0.26, 6, 10]} />
        <meshStandardMaterial color={jacketColor} roughness={0.76} />
      </mesh>
      {/* Seated Legs */}
      <mesh position={[-0.065, 0.14, -0.14]} rotation={[Math.PI / 2.2, 0, 0]}>
        <capsuleGeometry args={[0.05, 0.18, 4, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      <mesh position={[0.065, 0.14, -0.14]} rotation={[Math.PI / 2.2, 0, 0]}>
        <capsuleGeometry args={[0.05, 0.18, 4, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      {/* Head + Sunhat or Hair */}
      <group ref={headRef} position={[0, 0.66, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.115, 14, 14]} />
          <meshStandardMaterial color="#f1c29b" roughness={0.68} />
        </mesh>
        {hatColor ? (
          <group position={[0, 0.08, 0]}>
            <mesh>
              <cylinderGeometry args={[0.18, 0.18, 0.025, 16]} />
              <meshStandardMaterial color={hatColor} roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <cylinderGeometry args={[0.1, 0.115, 0.09, 14]} />
              <meshStandardMaterial color={hatColor} roughness={0.78} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, 0.04, 0.02]}>
            <sphereGeometry args={[0.118, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#2c1e16" roughness={0.85} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/**
 * Premium Sculpted Royal-Blue & Pearl-White Open-Top Double-Decker Sightseeing Bus
 * - Sculpted aerodynamic nose, wheel-arch cutouts & flared fenders (zero boxy look)
 * - Lower deck: continuous dark-framed panoramic glass windows, boarding door,
 *   visible interior seats & driver cabin, twin chrome-bezel headlights & coach mirrors
 * - Open-air upper deck (NO ROOF): curved glass wind-deflector, transparent safety
 *   balustrade with brushed-chrome rail, 18 contoured coach seats & 12 seated passengers
 */
export default function DetailedBus3D({
  speedRef,
  steerRef,
  pitchRef,
  headlightsOn = true,
  braking = false,
}) {
  const bodyRef = useRef();
  const flWheelRef = useRef();
  const frWheelRef = useRef();
  const rlWheelRef = useRef();
  const rrWheelRef = useRef();
  const flSteerRef = useRef();
  const frSteerRef = useRef();

  const { lowerShellGeo, upperWaistGeo, archFlareGeo } = useMemo(() => {
    // Sculpted lower coach shell WITH circular wheel-arch cutouts!
    const s = new THREE.Shape();
    // Start at rear bottom (-5.2, 0.44), trace clockwise around wheel arches & curved nose
    s.moveTo(-5.05, 0.44);
    // Rear wheel arch cutout around z = -3.15 (Note: shape X maps to -Z after rotateY(PI/2), let's trace carefully!)
    // Actually rotateY(+PI/2): local X -> -Z, local Z -> +X.
    // So shape x = +3.15 -> z = -3.15 (FRONT!), shape x = -3.15 -> z = +3.15 (REAR!)
    // Wait: let's verify: (x, y, z) rotated by +PI/2 around Y -> (z, y, -x).
    // YES! So shapeX = +3.25 -> z = -3.25 (FRONT axle), shapeX = -3.15 -> z = +3.15 (REAR axle)!
    s.lineTo(-3.82, 0.44);
    s.absarc(-3.15, 0.5, 0.66, Math.PI, 0, true); // Rear wheel arch
    s.lineTo(2.58, 0.44);
    s.absarc(3.25, 0.5, 0.66, Math.PI, 0, true); // Front wheel arch
    s.lineTo(4.92, 0.44);
    // Curved aerodynamic coach front bumper & nose
    s.bezierCurveTo(5.32, 0.46, 5.36, 0.92, 5.26, 1.32);
    // Sloped panoramic lower windshield
    s.lineTo(4.84, 2.38);
    // Smooth coach roofline between decks
    s.lineTo(-4.98, 2.38);
    // Gently tapered rear coach tail
    s.quadraticCurveTo(-5.26, 2.34, -5.24, 1.85);
    s.lineTo(-5.18, 0.62);
    s.quadraticCurveTo(-5.16, 0.44, -5.05, 0.44);

    const lower = new THREE.ExtrudeGeometry(s, {
      depth: 2.46,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    lower.translate(0, 0, -1.23);
    lower.rotateY(Math.PI / 2);

    // Sleek sculpted upper-deck waist rail (open air above y = 2.74!)
    const u = new THREE.Shape();
    u.moveTo(-4.98, 2.4);
    u.lineTo(4.82, 2.4);
    u.quadraticCurveTo(4.96, 2.42, 4.92, 2.62);
    u.lineTo(4.8, 2.78);
    u.lineTo(-4.95, 2.78);
    u.quadraticCurveTo(-5.08, 2.74, -4.98, 2.4);

    const upper = new THREE.ExtrudeGeometry(u, {
      depth: 2.44,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.05,
      bevelThickness: 0.05,
    });
    upper.translate(0, 0, -1.22);
    upper.rotateY(Math.PI / 2);

    // Flared wheel-arch trim ring
    const arch = new THREE.TorusGeometry(0.67, 0.055, 8, 24, Math.PI);

    return { lowerShellGeo: lower, upperWaistGeo: upper, archFlareGeo: arch };
  }, []);

  const upperSeats = useMemo(() => {
    const seats = [];
    const zRows = [-3.9, -2.9, -1.9, -0.9, 0.1, 1.1, 2.1, 3.1, 4.05];
    zRows.forEach((z) => {
      seats.push({ pos: [-0.72, 2.48, z] });
      seats.push({ pos: [0.72, 2.48, z] });
    });
    return seats;
  }, []);

  const passengers = useMemo(
    () => [
      { pos: [-0.72, 2.54, -3.9], jacket: '#0284c7', hat: '#fde68a', phase: 0.2 },
      { pos: [0.72, 2.54, -3.9], jacket: '#f59e0b', hat: null, phase: 1.4 },
      { pos: [-0.72, 2.54, -2.9], jacket: '#10b981', hat: '#ffffff', phase: 2.1 },
      { pos: [0.72, 2.54, -1.9], jacket: '#ec4899', hat: null, phase: 0.8 },
      { pos: [-0.72, 2.54, -0.9], jacket: '#6366f1', hat: '#fcd34d', phase: 3.0 },
      { pos: [0.72, 2.54, 0.1], jacket: '#0ea5e9', hat: null, phase: 1.9 },
      { pos: [-0.72, 2.54, 1.1], jacket: '#f97316', hat: '#fef3c7', phase: 2.7 },
      { pos: [0.72, 2.54, 2.1], jacket: '#14b8a6', hat: null, phase: 0.5 },
      { pos: [-0.72, 2.54, 3.1], jacket: '#eab308', hat: '#ffffff', phase: 1.1 },
      { pos: [0.72, 2.54, 3.1], jacket: '#8b5cf6', hat: null, phase: 2.4 },
      { pos: [-0.72, 2.54, 4.05], jacket: '#ef4444', hat: null, phase: 0.6 },
      { pos: [0.72, 2.54, 4.05], jacket: '#06b6d4', hat: '#fde68a', phase: 1.8 },
    ],
    []
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const speed = speedRef?.current ?? 0;
    const steer = steerRef?.current ?? 0;
    const pitch = pitchRef?.current ?? 0;

    const wheelDelta = -(speed * delta) / 0.5;
    [flWheelRef, frWheelRef, rlWheelRef, rrWheelRef].forEach((ref) => {
      if (ref.current) ref.current.rotation.x += wheelDelta;
    });

    [flSteerRef, frSteerRef].forEach((ref) => {
      if (ref.current) {
        ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, steer * 0.35, 8, delta);
      }
    });

    if (bodyRef.current) {
      bodyRef.current.rotation.x = THREE.MathUtils.damp(bodyRef.current.rotation.x, pitch, 6, delta);
      bodyRef.current.rotation.z = THREE.MathUtils.damp(
        bodyRef.current.rotation.z,
        -steer * 0.036,
        5,
        delta
      );
    }
  });

  return (
    <group>
      <group ref={bodyRef}>
        {/* Undercarriage Frame */}
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.16, 0.22, 9.8]} />
          <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.3} />
        </mesh>

        {/* Sculpted Royal-Blue Lower Coach Body with Wheel-Arch Cutouts */}
        <mesh geometry={lowerShellGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#1d4ed8"
            roughness={0.2}
            metalness={0.25}
            clearcoat={0.94}
            clearcoatRoughness={0.1}
            envMapIntensity={1.45}
          />
        </mesh>

        {/* Flared Wheel-Arch Fenders */}
        {[
          [-1.31, 0.5, -3.25],
          [1.31, 0.5, -3.25],
          [-1.31, 0.5, 3.15],
          [1.31, 0.5, 3.15],
        ].map((pos, i) => (
          <mesh key={i} geometry={archFlareGeo} position={pos} rotation={[0, Math.PI / 2, 0]}>
            <meshStandardMaterial color="#0f172a" roughness={0.65} metalness={0.3} />
          </mesh>
        ))}

        {/* Sleek Pearl-White Side Livery Band & Subtle Gold Accent */}
        <mesh position={[0, 1.18, -0.05]}>
          <boxGeometry args={[2.64, 0.16, 10.15]} />
          <meshPhysicalMaterial color="#f8fafc" roughness={0.22} metalness={0.12} clearcoat={0.8} />
        </mesh>
        <mesh position={[0, 2.38, -0.08]}>
          <boxGeometry args={[2.64, 0.08, 9.85]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.6} roughness={0.26} />
        </mesh>

        {/* Continuous Recessed Dark-Framed Lower Window Band (Left & Right) */}
        {[-1.31, 1.31].map((x, sIdx) => (
          <group key={sIdx}>
            {/* Dark Window Surround */}
            <mesh position={[x, 1.82, -0.22]}>
              <boxGeometry args={[0.03, 0.9, 8.6]} />
              <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.4} />
            </mesh>
            {/* Flush Tinted Glass Panes */}
            {[-3.6, -2.1, -0.6, 0.9, 2.4, 3.65].map((z, wIdx) => (
              <mesh key={wIdx} position={[x + (sIdx === 0 ? -0.015 : 0.015), 1.82, z]}>
                <boxGeometry args={[0.025, 0.78, 1.18]} />
                <meshPhysicalMaterial
                  color="#93c5fd"
                  transparent
                  opacity={0.48}
                  roughness={0.05}
                  metalness={0.15}
                  envMapIntensity={1.7}
                />
              </mesh>
            ))}
          </group>
        ))}

        {/* Curbside Double-Leaf Glass Boarding Door */}
        <mesh position={[1.32, 1.36, -4.15]}>
          <boxGeometry args={[0.04, 1.74, 1.08]} />
          <meshPhysicalMaterial
            color="#bae6fd"
            transparent
            opacity={0.55}
            roughness={0.06}
            metalness={0.2}
          />
        </mesh>

        {/* Lower-Deck Sloped Panoramic Windshield */}
        <mesh position={[0, 1.82, -5.06]} rotation={[0.26, 0, 0]}>
          <boxGeometry args={[2.32, 0.98, 0.06]} />
          <meshPhysicalMaterial
            color="#bae6fd"
            transparent
            opacity={0.34}
            roughness={0.04}
            metalness={0.1}
            envMapIntensity={1.75}
          />
        </mesh>

        {/* Driver Cabin & Lower-Deck Interior Seats (visible through windows) */}
        <group position={[-0.62, 1.24, -4.48]}>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[0.46, 0.65, 0.46]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.25, -0.45]} rotation={[0.6, 0, 0]}>
            <torusGeometry args={[0.18, 0.025, 8, 18]} />
            <meshStandardMaterial color="#0f172a" roughness={0.6} />
          </mesh>
        </group>

        {/* Front Chrome Bumper, Grille, Chrome-Bezel Headlights & Destination Display */}
        <mesh position={[0, 0.56, -5.32]} castShadow>
          <boxGeometry args={[2.42, 0.2, 0.16]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.92, -5.32]}>
          <boxGeometry args={[1.35, 0.26, 0.06]} />
          <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.35} />
        </mesh>
        {[-0.92, 0.92].map((x, i) => (
          <group key={i} position={[x, 0.88, -5.31]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.06, 18]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.12, 0.12, 0.06, 16]} />
              <meshStandardMaterial
                color="#fef9c3"
                emissive="#fef08a"
                emissiveIntensity={headlightsOn ? 2.6 : 0.15}
              />
            </mesh>
          </group>
        ))}
        {/* Illuminated Sightseeing Destination Board */}
        <mesh position={[0, 2.38, -4.92]}>
          <boxGeometry args={[1.64, 0.18, 0.08]} />
          <meshStandardMaterial color="#0f172a" emissive="#fbbf24" emissiveIntensity={0.85} />
        </mesh>

        {/* Sculpted Twin-Arm Coach Wing Mirrors */}
        {[-1.36, 1.36].map((x, i) => (
          <group key={i} position={[x, 1.92, -4.92]}>
            <mesh position={[x > 0 ? 0.1 : -0.1, 0.04, -0.06]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.02, 0.02, 0.24, 8]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[x > 0 ? 0.18 : -0.18, -0.04, -0.08]}>
              <boxGeometry args={[0.1, 0.28, 0.07]} />
              <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.32} />
            </mesh>
          </group>
        ))}

        {/* Rear Taillights & Sightseeing Crest */}
        {[-0.96, 0.96].map((x, i) => (
          <mesh key={i} position={[x, 0.96, 5.23]}>
            <boxGeometry args={[0.26, 0.34, 0.06]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={braking ? 3.0 : headlightsOn ? 1.25 : 0.3}
            />
          </mesh>
        ))}
        <mesh position={[0, 1.68, 5.24]}>
          <boxGeometry args={[1.55, 0.3, 0.04]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.28} />
        </mesh>

        {/* ── OPEN-AIR UPPER DECK (100% OPEN TO THE SKY, NO ROOF!) ── */}
        <mesh position={[0, 2.4, -0.08]} receiveShadow>
          <boxGeometry args={[2.42, 0.08, 9.75]} />
          <meshStandardMaterial color="#334155" roughness={0.85} />
        </mesh>

        {/* Pearl-White Low Upper Skirt */}
        <mesh geometry={upperWaistGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#f8fafc"
            roughness={0.22}
            metalness={0.14}
            clearcoat={0.88}
            clearcoatRoughness={0.12}
          />
        </mesh>

        {/* Frameless Clear Glass Safety Balustrade + Brushed-Chrome Handrails */}
        {[-1.24, 1.24].map((x, i) => (
          <group key={i}>
            <mesh position={[x, 2.98, -0.08]}>
              <boxGeometry args={[0.03, 0.38, 9.65]} />
              <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.28} roughness={0.05} />
            </mesh>
            <mesh position={[x, 3.2, -0.08]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 9.65, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
            </mesh>
          </group>
        ))}
        {/* Aerodynamic Front Wind Deflector & Rear Safety Rail */}
        <mesh position={[0, 3.04, -4.8]} rotation={[0.28, 0, 0]}>
          <boxGeometry args={[2.38, 0.48, 0.05]} />
          <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.34} roughness={0.05} />
        </mesh>
        <mesh position={[0, 2.98, 4.95]}>
          <boxGeometry args={[2.48, 0.38, 0.03]} />
          <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.28} roughness={0.05} />
        </mesh>
        <mesh position={[0, 3.2, 4.95]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 2.48, 10]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
        </mesh>

        {/* 18 Contoured Upper-Deck Sightseeing Seats */}
        {upperSeats.map((s, idx) => (
          <group key={idx} position={s.pos}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.72, 0.16, 0.48]} />
              <meshStandardMaterial color="#1d4ed8" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.42, 0.19]} rotation={[-0.14, 0, 0]} castShadow>
              <boxGeometry args={[0.72, 0.48, 0.12]} />
              <meshStandardMaterial color="#1e3a8a" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.66, 0.22]}>
              <boxGeometry args={[0.66, 0.09, 0.1]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.6} />
            </mesh>
          </group>
        ))}

        {/* 12 Seated Sightseeing Passengers */}
        {passengers.map((p, idx) => (
          <SeatedPassenger
            key={idx}
            position={p.pos}
            jacketColor={p.jacket}
            hatColor={p.hat}
            phaseOffset={p.phase}
          />
        ))}
      </group>

      {/* 4 Detailed 6-Spoke Coach Wheels */}
      <group ref={flSteerRef} position={[-1.24, 0.5, -3.25]}>
        <CoachWheel wheelRef={flWheelRef} position={[0, 0, 0]} isLeft />
      </group>
      <group ref={frSteerRef} position={[1.24, 0.5, -3.25]}>
        <CoachWheel wheelRef={frWheelRef} position={[0, 0, 0]} isLeft={false} />
      </group>
      <CoachWheel wheelRef={rlWheelRef} position={[-1.24, 0.5, 3.15]} isLeft />
      <CoachWheel wheelRef={rrWheelRef} position={[1.24, 0.5, 3.15]} isLeft={false} />

      {headlightsOn && (
        <pointLight position={[0, 0.9, -6.2]} intensity={2.1} distance={18} color="#fff7d6" />
      )}
    </group>
  );
}
