import React, { Suspense, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import DetailedHelicopter3D from './vehicles/DetailedHelicopter3D';
import HelicopterTerrainEnv from './environments/HelicopterTerrainEnv';

const HELI_CAMERAS = {
  chase: {
    offset: new THREE.Vector3(0, 2.5, 9.6),
    lookAhead: new THREE.Vector3(0, 0.85, -8),
    fov: 50,
  },
  side: {
    // Full nose-to-tail side tracking centered over cumulus clouds
    offset: new THREE.Vector3(10.4, 1.75, -0.2),
    lookAhead: new THREE.Vector3(0, 0.85, -0.2),
    fov: 48,
  },
  aerial: {
    // Wide cinematic aerial view showing helicopter and surrounding clouds
    offset: new THREE.Vector3(12.0, 6.4, 12.0),
    lookAhead: new THREE.Vector3(0, 0.6, 0.0),
    fov: 48,
  },
  cockpit: {
    // Unobstructed forward-facing pilot perspective
    offset: new THREE.Vector3(0, 1.05, -3.65),
    lookAhead: new THREE.Vector3(0, 0.35, -30),
    fov: 62,
  },
};

const AUTO_CYCLE = ['chase', 'side', 'aerial', 'cockpit'];
const DEST_Z = -680;

export default function HelicopterWorldScene({
  flightMode, // 'auto' | 'manual'
  cameraView,
  autoCycleCamera,
  onCameraCycleChange,
  targetDestination,
  isDestinationPanelOpen,
  skipSignal,
  onArriveDestination,
  onBeginFinalApproach,
  onTelemetryUpdate,
  touchControlsRef,
  reducedMotion,
}) {
  const { size, camera } = useThree();
  const isCompact = size.width < 768;

  const heliGroupRef = useRef();
  const heliPosRef = useRef(new THREE.Vector3(0, 0, 0));
  const headingRef = useRef(0);
  const pitchRef = useRef(0);
  const rollRef = useRef(0);
  const speedRef = useRef(0);
  const rotorRpmRef = useRef(0.35);
  const spoolTimerRef = useRef(0);
  const arrivedForDestRef = useRef(null);
  const finalApproachStartedRef = useRef(false);
  const cycleTimerRef = useRef(0);
  const telemetryTimerRef = useRef(0);
  const keysRef = useRef({});

  const smoothedLocalOffset = useRef(new THREE.Vector3(0, 2.5, 9.6));
  const smoothedLocalLook = useRef(new THREE.Vector3(0, 0.85, -8));
  const tempCamTarget = useRef(new THREE.Vector3());
  const tempLookTarget = useRef(new THREE.Vector3());
  const tempQuat = useRef(new THREE.Quaternion());
  const tempEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  // Reset to Departure Helipad when targetDestination changes
  useEffect(() => {
    heliPosRef.current.set(0, 0, 0);
    headingRef.current = 0;
    pitchRef.current = 0;
    rollRef.current = 0;
    speedRef.current = 0;
    rotorRpmRef.current = 0.35;
    spoolTimerRef.current = 0;
    arrivedForDestRef.current = null;
    finalApproachStartedRef.current = false;
    cycleTimerRef.current = 0;
  }, [targetDestination?.id]);

  // Skip Travel -> place gently into final vertical touchdown at destination helipad
  useEffect(() => {
    if (!skipSignal) return;
    heliPosRef.current.set(0, 2.2, DEST_Z);
    headingRef.current = 0;
    pitchRef.current = 0;
    rollRef.current = 0;
    speedRef.current = 0;
    rotorRpmRef.current = 0.9;
  }, [skipSignal]);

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

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const pos = heliPosRef.current;
    let phase = 'Spooling Up';

    if (!finalApproachStartedRef.current && pos.z <= DEST_Z + 120) {
      finalApproachStartedRef.current = true;
      onBeginFinalApproach?.({
        x: pos.x,
        y: pos.y,
        speed: speedRef.current,
        heading: headingRef.current,
        pitch: pitchRef.current,
        roll: rollRef.current,
        rotorRpm: rotorRpmRef.current,
      });
    }

    if (flightMode === 'auto') {
      const z = pos.z;

      if (arrivedForDestRef.current === targetDestination?.id) {
        // Landed on Destination Helipad
        pos.set(0, 0, DEST_Z);
        speedRef.current = 0;
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0, 4, delta);
        rollRef.current = THREE.MathUtils.damp(rollRef.current, 0, 4, delta);
        rotorRpmRef.current = THREE.MathUtils.damp(rotorRpmRef.current, 0.28, 1.5, delta);
        phase = 'Arrived';
      } else if (spoolTimerRef.current < 0.95 && z > -2 && pos.y < 0.5) {
        // 1. SPOOLING UP ON DEPARTURE HELIPAD
        spoolTimerRef.current += delta;
        rotorRpmRef.current = THREE.MathUtils.damp(rotorRpmRef.current, 1.0, 3.6, delta);
        phase = 'Spooling Up';
      } else if (z > -4 && pos.y < 12.5) {
        // 2. VERTICAL TAKEOFF FROM HELIPAD
        phase = 'Vertical Takeoff';
        rotorRpmRef.current = 1.0;
        pos.y += delta * 9.0;
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, -0.02, 3.5, delta);
      } else if (z > -595) {
        // 3. CLIMB & SCENIC CLOUD-SEA CRUISE (forward nose pitch + natural banking)
        phase = z > -85 ? 'Climbing' : 'Cruising';
        rotorRpmRef.current = 1.0;

        const targetAlt = 32;
        pos.y = THREE.MathUtils.damp(pos.y, targetAlt, 2.3, delta);

        const targetSpd = 54;
        speedRef.current = THREE.MathUtils.damp(speedRef.current, targetSpd, 2.6, delta);

        // Helicopter pitches nose DOWN (-X) to fly forward
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, -0.14, 2.6, delta);

        // Gentle scenic S-curve over the valley river
        const wave = Math.sin((z + 10) * 0.015) * 0.16;
        const targetX = Math.sin((z + 10) * 0.015) * 12;
        const desiredHeading = THREE.MathUtils.clamp((pos.x - targetX) * 0.025 + wave, -0.25, 0.25);
        const yawDiff = desiredHeading - headingRef.current;
        headingRef.current += yawDiff * delta * 2.4;
        rollRef.current = THREE.MathUtils.damp(rollRef.current, -yawDiff * 1.5, 3.0, delta);

        tempEuler.current.set(0, headingRef.current, 0, 'YXZ');
        const fwd = new THREE.Vector3(0, 0, -1).applyEuler(tempEuler.current);
        pos.addScaledVector(fwd, speedRef.current * delta * (reducedMotion ? 0.5 : 1));
      } else if (z > DEST_Z + 2.5) {
        // 4. APPROACH & FLARE OVER DESTINATION HELIPAD
        phase = 'Approaching';
        rotorRpmRef.current = 1.0;
        pos.x = THREE.MathUtils.damp(pos.x, 0, 3.5, delta);
        headingRef.current = THREE.MathUtils.damp(headingRef.current, 0, 3.5, delta);
        rollRef.current = THREE.MathUtils.damp(rollRef.current, 0, 3.5, delta);

        // Nose flares UP (+0.08 rad) to decelerate into hover
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0.08, 3.0, delta);
        const distLeft = Math.max(0.5, z - DEST_Z);
        speedRef.current = THREE.MathUtils.clamp(distLeft * 0.72, 9, 36);
        pos.y = THREE.MathUtils.damp(pos.y, 11.5, 2.6, delta);
        pos.z -= speedRef.current * delta * (reducedMotion ? 0.5 : 1);
      } else if (pos.y > 0.12) {
        // 5. VERTICAL DESCENT ONTO DESTINATION HELIPAD 'H'
        phase = 'Vertical Landing';
        pos.x = THREE.MathUtils.damp(pos.x, 0, 5, delta);
        pos.z = THREE.MathUtils.damp(pos.z, DEST_Z, 5, delta);
        speedRef.current = 0;
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0, 4.5, delta);
        rollRef.current = THREE.MathUtils.damp(rollRef.current, 0, 4.5, delta);
        pos.y = Math.max(0, pos.y - delta * 6.8);
      } else {
        // 6. TOUCHDOWN & ARRIVED
        pos.set(0, 0, DEST_Z);
        phase = 'Arrived';
        if (arrivedForDestRef.current !== targetDestination?.id) {
          arrivedForDestRef.current = targetDestination?.id;
          if (onArriveDestination && targetDestination) {
            onArriveDestination(targetDestination);
          }
        }
      }

      if (
        autoCycleCamera &&
        !reducedMotion &&
        !isDestinationPanelOpen &&
        arrivedForDestRef.current !== targetDestination?.id &&
        phase !== 'Spooling Up'
      ) {
        cycleTimerRef.current += delta;
        if (cycleTimerRef.current > 3.1) {
          cycleTimerRef.current = 0;
          const idx = AUTO_CYCLE.indexOf(cameraView);
          const next = AUTO_CYCLE[(idx + 1) % AUTO_CYCLE.length];
          if (onCameraCycleChange) onCameraCycleChange(next);
        }
      }
    } else {
      // MANUAL HELICOPTER FLIGHT
      phase = 'Manual Flight';
      rotorRpmRef.current = 1.0;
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
      const altInput =
        (k.Space || k.KeyE ? 1 : 0) -
        (k.ShiftLeft || k.ShiftRight || k.KeyQ ? 1 : 0) +
        (t.pitch || 0);

      headingRef.current += steerInput * 1.15 * delta;
      speedRef.current = THREE.MathUtils.clamp(speedRef.current + accelInput * 20 * delta, 0, 42);
      pos.y = THREE.MathUtils.clamp(pos.y + altInput * 12 * delta, 0, 45);

      pitchRef.current = THREE.MathUtils.damp(pitchRef.current, -speedRef.current * 0.0045, 4, delta);
      rollRef.current = THREE.MathUtils.damp(rollRef.current, -steerInput * 0.35, 4, delta);

      tempEuler.current.set(0, headingRef.current, 0, 'YXZ');
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(tempEuler.current);
      pos.addScaledVector(fwd, speedRef.current * delta);
    }

    tempEuler.current.set(pitchRef.current, headingRef.current, rollRef.current, 'YXZ');
    tempQuat.current.setFromEuler(tempEuler.current);

    if (heliGroupRef.current) {
      heliGroupRef.current.position.copy(pos);
      heliGroupRef.current.quaternion.copy(tempQuat.current);
    }

    // Zero-velocity-lag Camera Rig: damp in helicopter-local space, then transform by pose
    const preset = HELI_CAMERAS[cameraView] || HELI_CAMERAS.chase;

    if (reducedMotion || cameraView === 'cockpit') {
      smoothedLocalOffset.current.copy(preset.offset);
      smoothedLocalLook.current.copy(preset.lookAhead);
    } else {
      smoothedLocalOffset.current.x = THREE.MathUtils.damp(smoothedLocalOffset.current.x, preset.offset.x, 7.5, delta);
      smoothedLocalOffset.current.y = THREE.MathUtils.damp(smoothedLocalOffset.current.y, preset.offset.y, 7.5, delta);
      smoothedLocalOffset.current.z = THREE.MathUtils.damp(smoothedLocalOffset.current.z, preset.offset.z, 7.5, delta);

      smoothedLocalLook.current.x = THREE.MathUtils.damp(smoothedLocalLook.current.x, preset.lookAhead.x, 8.5, delta);
      smoothedLocalLook.current.y = THREE.MathUtils.damp(smoothedLocalLook.current.y, preset.lookAhead.y, 8.5, delta);
      smoothedLocalLook.current.z = THREE.MathUtils.damp(smoothedLocalLook.current.z, preset.lookAhead.z, 8.5, delta);
    }

    tempCamTarget.current.copy(smoothedLocalOffset.current).applyQuaternion(tempQuat.current).add(pos);
    if (tempCamTarget.current.y < 0.9) tempCamTarget.current.y = 0.9;

    tempLookTarget.current.copy(smoothedLocalLook.current).applyQuaternion(tempQuat.current).add(pos);

    camera.position.copy(tempCamTarget.current);
    camera.lookAt(tempLookTarget.current);

    const desiredFov = isCompact ? preset.fov + 8 : preset.fov;
    if (Math.abs(camera.fov - desiredFov) > 0.1) {
      camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 4.5, delta);
      camera.updateProjectionMatrix();
    }

    telemetryTimerRef.current += delta;
    if (telemetryTimerRef.current > 0.12) {
      telemetryTimerRef.current = 0;
      if (onTelemetryUpdate) {
        onTelemetryUpdate({
          speedKnots: Math.round(speedRef.current * 4.2),
          altitudeFt: Math.round(pos.y * 120),
          phase,
        });
      }
    }
  });

  return (
    <>
      <HelicopterTerrainEnv
        heliPosRef={heliPosRef}
        targetDestinationId={targetDestination?.id || 'origin'}
        isCompact={isCompact}
      />

      <group ref={heliGroupRef} position={[0, 0, 0]}>
        <Suspense fallback={null}>
          <DetailedHelicopter3D
            rotorRpm={rotorRpmRef.current}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      </group>
    </>
  );
}
