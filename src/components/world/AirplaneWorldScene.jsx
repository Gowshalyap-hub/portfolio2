import React, { Suspense, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import DetailedAirplane3D from './vehicles/DetailedAirplane3D';
import FlightSkyEnv from './environments/FlightSkyEnv';
import {
  AirportComplex,
  DestinationWorld3D,
} from './environments/AirportAndDestinationsEnv';

// Camera presets inspired directly by the reference videos (plane forward = -Z)
const CAMERA_PRESETS = {
  chase: {
    offset: new THREE.Vector3(0, 2.3, 10.2),
    lookAhead: new THREE.Vector3(0, 0.25, -10),
    fov: 50,
  },
  side: {
    // Front-quarter / side tracking above cloud sea (entire A380 framed nose-to-tail)
    offset: new THREE.Vector3(10.8, 1.85, -6.2),
    lookAhead: new THREE.Vector3(0, 0.1, -0.3),
    fov: 50,
  },
  aerial: {
    offset: new THREE.Vector3(13.5, 7.2, 14.5),
    lookAhead: new THREE.Vector3(0, -0.3, -4),
    fov: 46,
  },
  cockpit: {
    offset: new THREE.Vector3(0, 0.34, -2.95),
    lookAhead: new THREE.Vector3(0, 0.1, -28),
    fov: 64,
  },
};

const AUTO_CYCLE_ORDER = ['chase', 'side', 'aerial', 'cockpit'];
const DEST_Z = -680; // Arrival airport center Z

export default function AirplaneWorldScene({
  flightMode, // 'auto' | 'manual'
  cameraView,
  autoCycleCamera,
  onCameraCycleChange,
  targetDestination,
  isDestinationPanelOpen,
  onArriveDestination,
  onBeginFinalApproach,
  onTelemetryUpdate,
  touchControlsRef,
  reducedMotion,
}) {
  const { size, camera } = useThree();
  const isCompact = size.width < 768;

  const planeGroupRef = useRef();
  const planePosRef = useRef(new THREE.Vector3(0, 0, 30));
  const headingRef = useRef(0);
  const pitchRef = useRef(0);
  const rollRef = useRef(0);
  const speedRef = useRef(8);
  const throttleRef = useRef(0.5);
  const gearExtendedRef = useRef(true);
  const contrailsRef = useRef(false);
  const arrivedForDestRef = useRef(null);
  const finalApproachStartedRef = useRef(false);
  const cycleTimerRef = useRef(0);
  const telemetryTimerRef = useRef(0);
  const keysRef = useRef({});

  const tempCamTarget = useRef(new THREE.Vector3());
  const tempLookTarget = useRef(new THREE.Vector3());
  const currentLookAt = useRef(new THREE.Vector3(0, 0.2, 20));
  const tempQuat = useRef(new THREE.Quaternion());
  const tempEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  // Reset flight to departure runway whenever targetDestination changes
  useEffect(() => {
    planePosRef.current.set(0, 0, 30);
    headingRef.current = 0;
    pitchRef.current = 0;
    rollRef.current = 0;
    speedRef.current = 8;
    throttleRef.current = 0.45;
    gearExtendedRef.current = true;
    contrailsRef.current = false;
    arrivedForDestRef.current = null;
    finalApproachStartedRef.current = false;
    cycleTimerRef.current = 0;
  }, [targetDestination?.id]);

  // Keyboard listeners for Manual Flight Mode
  useEffect(() => {
    const onKeyDown = (e) => {
      keysRef.current[e.code] = true;
    };
    const onKeyUp = (e) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const pos = planePosRef.current;

    let flightPhase = 'Taxi';

    if (!finalApproachStartedRef.current && pos.z <= DEST_Z + 120) {
      finalApproachStartedRef.current = true;
      onBeginFinalApproach?.({ speed: speedRef.current });
    }

    if (flightMode === 'auto') {
      const z = pos.z;

      if (arrivedForDestRef.current === targetDestination?.id) {
        // Parked cleanly on destination runway beside the Destination 3D World
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 3.0, delta);
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0, 4.0, delta);
        rollRef.current = THREE.MathUtils.damp(rollRef.current, 0, 4.0, delta);
        gearExtendedRef.current = true;
        contrailsRef.current = false;
        throttleRef.current = 0.15;
        flightPhase = 'Arrived';
      } else if (z > -20 && pos.y < 0.3) {
        // 1. TAXI & RUNWAY ACCELERATION
        flightPhase = z > 12 ? 'Taxiing' : 'Takeoff Roll';
        const targetSpd = z > 12 ? 14 : 38;
        speedRef.current = THREE.MathUtils.damp(speedRef.current, targetSpd, 1.8, delta);
        throttleRef.current = z > 12 ? 0.45 : 0.95;
        gearExtendedRef.current = true;
        contrailsRef.current = false;
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0, 4, delta);
        rollRef.current = THREE.MathUtils.damp(rollRef.current, 0, 4, delta);
        headingRef.current = THREE.MathUtils.damp(headingRef.current, 0, 4, delta);
      } else if (z > -155) {
        // 2. ROTATION & CLIMB THROUGH LOWER CLOUDS
        flightPhase = 'Takeoff';
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 42, 2.0, delta);
        throttleRef.current = 0.95;
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0.21, 2.6, delta);
        // Natural slight right-then-left bank during departure climb
        const bankTarget = z < -75 ? -0.14 : 0;
        rollRef.current = THREE.MathUtils.damp(rollRef.current, bankTarget, 2.0, delta);
        gearExtendedRef.current = pos.y < 5.0; // Gear retracts naturally after liftoff!
        contrailsRef.current = pos.y > 16;
      } else if (z > -500) {
        // 3. CRUISE ABOVE CLOUD SEA WITH NATURAL BANKING
        flightPhase = 'Cruising';
        const targetAlt = 33;
        const altErr = targetAlt - pos.y;
        pitchRef.current = THREE.MathUtils.damp(
          pitchRef.current,
          THREE.MathUtils.clamp(altErr * 0.04, -0.15, 0.18),
          2.5,
          delta
        );

        // Gentle scenic S-turn weave during cruise so banking is visible
        const waveHeading = Math.sin((z + 155) * 0.012) * 0.16;
        const targetX = Math.sin((z + 155) * 0.012) * 14;
        const desiredHeading = THREE.MathUtils.clamp((pos.x - targetX) * 0.025 + waveHeading, -0.25, 0.25);
        const yawDiff = desiredHeading - headingRef.current;
        headingRef.current += yawDiff * delta * 2.2;
        rollRef.current = THREE.MathUtils.damp(rollRef.current, -yawDiff * 1.6, 2.8, delta);

        speedRef.current = THREE.MathUtils.damp(speedRef.current, 44, 2.0, delta);
        throttleRef.current = 0.86;
        gearExtendedRef.current = false;
        contrailsRef.current = true;
      } else if (z > DEST_Z + 12) {
        // 4. APPROACH & RUNWAY ALIGNMENT
        flightPhase = 'Approaching';
        const distLeft = Math.max(1, z - (DEST_Z + 12));
        // Aim smoothly down to runway threshold y = 0 at z = DEST_Z + 12 (-668)
        const desiredGlidePitch = THREE.MathUtils.clamp(
          Math.atan2(-pos.y, distLeft),
          -0.26,
          0.02
        );
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, desiredGlidePitch, 3.2, delta);

        // Align laterally back to x = 0 runway centerline
        const alignHeading = THREE.MathUtils.clamp(pos.x * 0.04, -0.35, 0.35);
        const yawDiff = alignHeading - headingRef.current;
        headingRef.current += yawDiff * delta * 3.2;
        rollRef.current = THREE.MathUtils.damp(rollRef.current, -yawDiff * 1.2, 3.5, delta);

        speedRef.current = THREE.MathUtils.damp(speedRef.current, 28, 2.2, delta);
        throttleRef.current = 0.55;
        gearExtendedRef.current = true; // Extend landing gear on approach!
        contrailsRef.current = false;
      } else if (z > DEST_Z - 75) {
        // 5. TOUCHDOWN & RUNWAY LANDING ROLLOUT
        flightPhase = 'Landing';
        pos.y = THREE.MathUtils.damp(pos.y, 0, 6.0, delta);
        pos.x = THREE.MathUtils.damp(pos.x, 0, 5.0, delta);
        headingRef.current = THREE.MathUtils.damp(headingRef.current, 0, 5.0, delta);
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0, 5.0, delta);
        rollRef.current = THREE.MathUtils.damp(rollRef.current, 0, 5.0, delta);
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 14, 2.5, delta);
        gearExtendedRef.current = true;
        contrailsRef.current = false;
        throttleRef.current = 0.25;
      } else {
        // 6. ARRIVED AT SELECTED DESTINATION WORLD
        pos.y = 0;
        pos.x = 0;
        speedRef.current = 0;
        flightPhase = 'Arrived';
        if (arrivedForDestRef.current !== targetDestination?.id) {
          arrivedForDestRef.current = targetDestination?.id;
          if (onArriveDestination && targetDestination) {
            onArriveDestination(targetDestination);
          }
        }
      }

      // Advance aircraft position along its 3D orientation
      const moveScale = reducedMotion ? 0.5 : 1.0;
      tempEuler.current.set(pitchRef.current, headingRef.current, rollRef.current, 'YXZ');
      tempQuat.current.setFromEuler(tempEuler.current);
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(tempQuat.current);
      pos.addScaledVector(forward, speedRef.current * delta * moveScale);
      if (pos.y < 0) pos.y = 0;

      // Auto-cycle cinematic camera angles during cruise/climb
      if (
        autoCycleCamera &&
        !reducedMotion &&
        !isDestinationPanelOpen &&
        arrivedForDestRef.current !== targetDestination?.id
      ) {
        cycleTimerRef.current += delta;
        if (cycleTimerRef.current > 4.2) {
          cycleTimerRef.current = 0;
          const curIdx = AUTO_CYCLE_ORDER.indexOf(cameraView);
          const nextView =
            AUTO_CYCLE_ORDER[(curIdx + 1) % AUTO_CYCLE_ORDER.length];
          if (onCameraCycleChange) onCameraCycleChange(nextView);
        }
      }
    } else {
      // MANUAL FLIGHT MODE (Keyboard + Mobile Touch Controls)
      const k = keysRef.current;
      const t = touchControlsRef?.current || { steer: 0, pitch: 0, throttleDelta: 0 };

      const steerInput =
        (k.KeyA || k.ArrowLeft ? 1 : 0) -
        (k.KeyD || k.ArrowRight ? 1 : 0) +
        (t.steer || 0);

      const accelInput =
        (k.KeyW || k.ArrowUp ? 1 : 0) -
        (k.KeyS || k.ArrowDown ? 1 : 0) +
        (t.throttleDelta || 0);

      const pitchInput =
        (k.Space || k.KeyE ? 1 : 0) -
        (k.ShiftLeft || k.ShiftRight || k.KeyQ ? 1 : 0) +
        (t.pitch || 0);

      const yawRate = steerInput * 0.95;
      headingRef.current += yawRate * delta;

      const targetRoll = THREE.MathUtils.clamp(-yawRate * 0.6, -0.55, 0.55);
      rollRef.current = THREE.MathUtils.damp(rollRef.current, targetRoll, 4.0, delta);

      const targetPitch = THREE.MathUtils.clamp(pitchInput * 0.28, -0.32, 0.32);
      pitchRef.current = THREE.MathUtils.damp(pitchRef.current, targetPitch, 3.8, delta);

      const nextSpeed = THREE.MathUtils.clamp(
        speedRef.current + accelInput * 18 * delta,
        16,
        54
      );
      speedRef.current = nextSpeed;
      throttleRef.current = THREE.MathUtils.clamp((nextSpeed - 16) / 38, 0.25, 1.0);
      gearExtendedRef.current = pos.y < 4.5;
      contrailsRef.current = pos.y > 16;
      flightPhase = 'Manual Flight';

      const moveScale = reducedMotion ? 0.5 : 1.0;
      tempEuler.current.set(pitchRef.current, headingRef.current, rollRef.current, 'YXZ');
      tempQuat.current.setFromEuler(tempEuler.current);
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(tempQuat.current);
      pos.addScaledVector(forward, speedRef.current * delta * moveScale);
      pos.y = THREE.MathUtils.clamp(pos.y, 0, 50);
    }

    if (planeGroupRef.current) {
      planeGroupRef.current.position.copy(pos);
      planeGroupRef.current.quaternion.copy(tempQuat.current);
    }

    // Smooth Camera Rig
    const preset = CAMERA_PRESETS[cameraView] || CAMERA_PRESETS.chase;
    const speedOffset = cameraView === 'chase' ? (speedRef.current - 20) * 0.04 : 0;

    tempCamTarget.current.copy(preset.offset);
    tempCamTarget.current.z += speedOffset;
    tempCamTarget.current.applyQuaternion(tempQuat.current).add(pos);

    // Keep camera above ground when on runway
    if (tempCamTarget.current.y < 0.8 && cameraView !== 'flyover') {
      tempCamTarget.current.y = 0.8;
    }

    tempLookTarget.current
      .copy(preset.lookAhead)
      .applyQuaternion(tempQuat.current)
      .add(pos);

    if (reducedMotion || cameraView === 'cockpit') {
      camera.position.copy(tempCamTarget.current);
      currentLookAt.current.copy(tempLookTarget.current);
    } else {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, tempCamTarget.current.x, 8.5, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, tempCamTarget.current.y, 8.5, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, tempCamTarget.current.z, 8.5, delta);

      currentLookAt.current.x = THREE.MathUtils.damp(currentLookAt.current.x, tempLookTarget.current.x, 10.0, delta);
      currentLookAt.current.y = THREE.MathUtils.damp(currentLookAt.current.y, tempLookTarget.current.y, 10.0, delta);
      currentLookAt.current.z = THREE.MathUtils.damp(currentLookAt.current.z, tempLookTarget.current.z, 10.0, delta);
    }

    camera.lookAt(currentLookAt.current);

    const desiredFov = isCompact ? preset.fov + 8 : preset.fov;
    if (Math.abs(camera.fov - desiredFov) > 0.1) {
      camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 4.5, delta);
      camera.updateProjectionMatrix();
    }

    // Throttled telemetry update
    telemetryTimerRef.current += delta;
    if (telemetryTimerRef.current > 0.12) {
      telemetryTimerRef.current = 0;
      if (onTelemetryUpdate) {
        onTelemetryUpdate({
          speedKnots: Math.round(speedRef.current * 11),
          altitudeFt: Math.round(pos.y * 920),
          phase: flightPhase,
        });
      }
    }
  });

  return (
    <>
      <FlightSkyEnv planePosRef={planePosRef} isCompact={isCompact} />

      {/* Departure Airport */}
      <AirportComplex position={[0, 0, 0]} groundColor="#2b593f" isDeparture />

      {/* ONLY the Selected Destination's Distinct 3D World & Arrival Runway */}
      <DestinationWorld3D
        destinationId={targetDestination?.id || 'origin'}
        position={[0, 0, DEST_Z]}
      />

      {/* Detailed 3D A380 Passenger Jetliner */}
      <group ref={planeGroupRef} position={[0, 0, 30]}>
        <Suspense fallback={null}>
          <DetailedAirplane3D
            throttle={throttleRef.current}
            gearExtended={gearExtendedRef.current}
            contrailsVisible={contrailsRef.current}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      </group>
    </>
  );
}
