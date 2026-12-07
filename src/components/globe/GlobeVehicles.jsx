import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { latLonToVector3 } from '../../utils/earthTexture';

/**
 * Orients a vehicle group along a CatmullRomCurve3 tangent with local +Y
 * pointing radially outward from the Earth's center.
 */
function orientOnSphere(group, pos, tangent) {
  const up = pos.clone().normalize();
  const forward = tangent.clone().normalize();
  const right = new THREE.Vector3().crossVectors(up, forward).normalize();
  const correctedUp = new THREE.Vector3().crossVectors(forward, right).normalize();
  const mat = new THREE.Matrix4().makeBasis(right, correctedUp, forward);
  group.quaternion.setFromRotationMatrix(mat);
}

/**
 * Detailed 3D Jetliner
 */
function JetlinerMesh({ accentColor = '#0284c7' }) {
  return (
    <group>
      {/* Fuselage */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.018, 0.14, 6, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.22} metalness={0.35} />
      </mesh>
      {/* Cockpit windshield */}
      <mesh position={[0, 0.008, 0.062]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[0.02, 0.009, 0.022]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.8} />
      </mesh>
      {/* Swept main wings */}
      <mesh position={[-0.055, -0.002, 0.005]} rotation={[0, 0.32, -0.04]} castShadow>
        <boxGeometry args={[0.125, 0.005, 0.038]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.25} metalness={0.35} />
      </mesh>
      <mesh position={[0.055, -0.002, 0.005]} rotation={[0, -0.32, 0.04]} castShadow>
        <boxGeometry args={[0.125, 0.005, 0.038]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.25} metalness={0.35} />
      </mesh>
      {/* Twin turbine engines */}
      <mesh position={[-0.045, -0.012, 0.015]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.009, 0.01, 0.036, 8]} />
        <meshStandardMaterial color="#64748b" roughness={0.3} metalness={0.65} />
      </mesh>
      <mesh position={[0.045, -0.012, 0.015]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.009, 0.01, 0.036, 8]} />
        <meshStandardMaterial color="#64748b" roughness={0.3} metalness={0.65} />
      </mesh>
      {/* Tail horizontal stabilizers */}
      <mesh position={[0, 0.003, -0.068]}>
        <boxGeometry args={[0.075, 0.004, 0.022]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.3} />
      </mesh>
      {/* Tail vertical fin */}
      <mesh position={[0, 0.024, -0.068]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.004, 0.04, 0.028]} />
        <meshStandardMaterial color={accentColor} roughness={0.3} metalness={0.25} />
      </mesh>
    </group>
  );
}

/**
 * Detailed 3D Helicopter with spinning main & tail rotors
 */
function HelicopterMesh({ reducedMotion }) {
  const mainRotorRef = useRef();
  const tailRotorRef = useRef();

  useFrame((_, delta) => {
    if (reducedMotion) return;
    if (mainRotorRef.current) mainRotorRef.current.rotation.y += delta * 24;
    if (tailRotorRef.current) tailRotorRef.current.rotation.x += delta * 28;
  });

  return (
    <group>
      {/* Cabin fuselage */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.02, 0.055, 6, 10]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.25} metalness={0.4} />
      </mesh>
      {/* Tinted glass nose */}
      <mesh position={[0, 0.003, 0.028]}>
        <sphereGeometry args={[0.019, 10, 10]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.85} />
      </mesh>
      {/* Landing skids */}
      <mesh position={[-0.016, -0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.075, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.016, -0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.075, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Tail boom */}
      <mesh position={[0, 0.006, -0.058]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.004, 0.008, 0.075, 6]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.4} />
      </mesh>
      {/* Main rotor hub & blades */}
      <group ref={mainRotorRef} position={[0, 0.028, 0]}>
        <mesh>
          <cylinderGeometry args={[0.004, 0.004, 0.012, 6]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.145, 0.002, 0.009]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.2} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.145, 0.002, 0.009]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.2} />
        </mesh>
      </group>
      {/* Tail rotor */}
      <group ref={tailRotorRef} position={[0.007, 0.01, -0.094]}>
        <mesh>
          <boxGeometry args={[0.002, 0.032, 0.005]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 3D Ocean Ship
 */
function ShipMesh() {
  return (
    <group>
      {/* Hull */}
      <mesh position={[0, 0.006, 0]} castShadow>
        <boxGeometry args={[0.026, 0.014, 0.095]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.4} metalness={0.3} />
      </mesh>
      {/* Bow taper */}
      <mesh position={[0, 0.007, 0.056]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.014, 0.024, 4]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.4} />
      </mesh>
      {/* White passenger superstructure */}
      <mesh position={[0, 0.018, -0.005]}>
        <boxGeometry args={[0.022, 0.014, 0.068]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.25} />
      </mesh>
      {/* Bridge & Funnel */}
      <mesh position={[0, 0.028, 0.015]}>
        <boxGeometry args={[0.018, 0.009, 0.02]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.03, -0.018]}>
        <cylinderGeometry args={[0.005, 0.006, 0.014, 8]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.35} />
      </mesh>
    </group>
  );
}

/**
 * 3D Express Train (Locomotive + Carriage)
 */
function TrainMesh() {
  return (
    <group>
      {/* Lead Locomotive */}
      <mesh position={[0, 0.009, 0.024]} castShadow>
        <boxGeometry args={[0.018, 0.016, 0.052]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.25} metalness={0.35} />
      </mesh>
      {/* Nose */}
      <mesh position={[0, 0.008, 0.056]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.011, 0.018, 6]} />
        <meshStandardMaterial color="#0284c7" roughness={0.25} />
      </mesh>
      {/* Passenger Coach */}
      <mesh position={[0, 0.009, -0.036]} castShadow>
        <boxGeometry args={[0.018, 0.016, 0.054]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.25} metalness={0.3} />
      </mesh>
      {/* Window stripe */}
      <mesh position={[0, 0.011, -0.005]}>
        <boxGeometry args={[0.019, 0.004, 0.112]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} />
      </mesh>
    </group>
  );
}

/**
 * 3D Touring Car
 */
function CarMesh() {
  return (
    <group>
      {/* Body */}
      <mesh position={[0, 0.008, 0]} castShadow>
        <boxGeometry args={[0.022, 0.011, 0.048]} />
        <meshStandardMaterial color="#ef4444" roughness={0.25} metalness={0.5} />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 0.016, -0.003]}>
        <boxGeometry args={[0.018, 0.009, 0.025]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.8} />
      </mesh>
    </group>
  );
}

/**
 * 3D Panorama Bus
 */
function BusMesh() {
  return (
    <group>
      {/* Coach body */}
      <mesh position={[0, 0.012, 0]} castShadow>
        <boxGeometry args={[0.022, 0.02, 0.068]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.3} metalness={0.3} />
      </mesh>
      {/* Panoramic windows */}
      <mesh position={[0, 0.015, 0.004]}>
        <boxGeometry args={[0.023, 0.008, 0.056]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.8} />
      </mesh>
    </group>
  );
}

/**
 * Animates any vehicle mesh along a closed or open CatmullRomCurve3
 */
function MovingRouteVehicle({ curve, speed, offset = 0, reducedMotion, scale = 1, children }) {
  const ref = useRef();
  const progressRef = useRef(offset);

  useFrame((_, delta) => {
    if (!ref.current || !curve) return;
    if (!reducedMotion) {
      progressRef.current = (progressRef.current + delta * speed) % 1;
    }
    const t = progressRef.current;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    ref.current.position.copy(pos);
    orientOnSphere(ref.current, pos, tangent);
  });

  return (
    <group ref={ref} scale={scale}>
      {children}
    </group>
  );
}

/**
 * Builds a smooth spherical curve from [lat, lon] waypoints at a given radius
 */
function buildGeoCurve(waypoints, radius, closed = true) {
  const pts = waypoints.map(([lat, lon]) => latLonToVector3(lat, lon, radius));
  return new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.5);
}

/**
 * All 6 actual 3D transport types moving on realistic geographic & orbital paths around Earth
 */
export default function GlobeVehicles({ radius, selectedTransportId, reducedMotion }) {
  const routes = useMemo(() => {
    // 1. Two high-altitude Jetliner orbits (great circles)
    const planeCurve1 = buildGeoCurve(
      [[13, 80], [48, 2], [40, -74], [-23, -43], [-33, 151], [35, 139]],
      radius * 1.11,
      true
    );
    const planeCurve2 = buildGeoCurve(
      [[51, -0.1], [27, 78], [1, 103], [-33, 18], [19, -99], [45, -73]],
      radius * 1.09,
      true
    );

    // 2. Helicopter coastal/island patrol route
    const heliCurve = buildGeoCurve(
      [[25, 55], [30, 31], [41, 12], [48, 2], [36, -5], [15, 39]],
      radius * 1.055,
      true
    );

    // 3. Ocean Ship route (Atlantic -> Cape -> Indian -> Pacific)
    const shipCurve = buildGeoCurve(
      [[35, -40], [5, -30], [-36, 15], [-20, 65], [5, 85], [-10, 125], [20, 165], [10, -130], [12, -80]],
      radius * 1.006,
      true
    );

    // 4. Trans-continental Train route (Europe -> Eurasia -> East Asia)
    const trainCurve = buildGeoCurve(
      [[51, 0], [52, 21], [55, 37], [55, 73], [52, 104], [40, 116], [35, 135]],
      radius * 1.006,
      false
    );

    // 5. Touring Car highway loop (North America)
    const carCurve = buildGeoCurve(
      [[34, -118], [39, -105], [41, -87], [40, -74], [30, -82], [29, -95]],
      radius * 1.006,
      true
    );

    // 6. Panorama Bus route (South Asia & Southeast Asia)
    const busCurve = buildGeoCurve(
      [[28, 77], [19, 72], [13, 80], [22, 88], [13, 100], [21, 105]],
      radius * 1.006,
      true
    );

    return {
      planeCurve1,
      planeCurve2,
      heliCurve,
      shipCurve,
      trainCurve,
      carCurve,
      busCurve,
    };
  }, [radius]);

  const routeLines = useMemo(
    () => [
      { id: 'airplane', curve: routes.planeCurve1, color: '#38bdf8', closed: true },
      { id: 'airplane2', curve: routes.planeCurve2, color: '#7dd3fc', closed: true },
      { id: 'helicopter', curve: routes.heliCurve, color: '#38bdf8', closed: true },
      { id: 'ship', curve: routes.shipCurve, color: '#60a5fa', closed: true },
      { id: 'train', curve: routes.trainCurve, color: '#fbbf24', closed: false },
      { id: 'car', curve: routes.carCurve, color: '#f87171', closed: true },
      { id: 'bus', curve: routes.busCurve, color: '#facc15', closed: true },
    ],
    [routes]
  );

  return (
    <group>
      {/* Subtle route trajectories */}
      {routeLines.map(({ id, curve, color, closed }) => {
        const isSelected = id.startsWith(selectedTransportId);
        return (
          <mesh key={id}>
            <tubeGeometry args={[curve, 96, isSelected ? 0.0048 : 0.0028, 5, closed]} />
            <meshBasicMaterial
              color={isSelected ? '#fbbf24' : color}
              transparent
              opacity={isSelected ? 0.55 : 0.18}
            />
          </mesh>
        );
      })}

      {/* 1. Airplanes */}
      <MovingRouteVehicle
        curve={routes.planeCurve1}
        speed={0.042}
        offset={0.1}
        reducedMotion={reducedMotion}
        scale={selectedTransportId === 'airplane' ? 1.15 : 0.95}
      >
        <JetlinerMesh accentColor="#0284c7" />
      </MovingRouteVehicle>
      <MovingRouteVehicle
        curve={routes.planeCurve2}
        speed={0.036}
        offset={0.55}
        reducedMotion={reducedMotion}
        scale={0.9}
      >
        <JetlinerMesh accentColor="#f59e0b" />
      </MovingRouteVehicle>

      {/* 2. Helicopter */}
      <MovingRouteVehicle
        curve={routes.heliCurve}
        speed={0.052}
        offset={0.25}
        reducedMotion={reducedMotion}
        scale={selectedTransportId === 'helicopter' ? 1.2 : 1.0}
      >
        <HelicopterMesh reducedMotion={reducedMotion} />
      </MovingRouteVehicle>

      {/* 3. Ocean Ship */}
      <MovingRouteVehicle
        curve={routes.shipCurve}
        speed={0.022}
        offset={0.08}
        reducedMotion={reducedMotion}
        scale={selectedTransportId === 'ship' ? 1.25 : 1.0}
      >
        <ShipMesh />
      </MovingRouteVehicle>

      {/* 4. Express Train */}
      <MovingRouteVehicle
        curve={routes.trainCurve}
        speed={0.035}
        offset={0.3}
        reducedMotion={reducedMotion}
        scale={selectedTransportId === 'train' ? 1.25 : 1.0}
      >
        <TrainMesh />
      </MovingRouteVehicle>

      {/* 5. Touring Car */}
      <MovingRouteVehicle
        curve={routes.carCurve}
        speed={0.045}
        offset={0.4}
        reducedMotion={reducedMotion}
        scale={selectedTransportId === 'car' ? 1.25 : 1.0}
      >
        <CarMesh />
      </MovingRouteVehicle>

      {/* 6. Panorama Bus */}
      <MovingRouteVehicle
        curve={routes.busCurve}
        speed={0.038}
        offset={0.65}
        reducedMotion={reducedMotion}
        scale={selectedTransportId === 'bus' ? 1.25 : 1.0}
      >
        <BusMesh />
      </MovingRouteVehicle>
    </group>
  );
}
