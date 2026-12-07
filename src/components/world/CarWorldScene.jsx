import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import DetailedCar3D from './vehicles/DetailedCar3D';
import ScenicHighwayEnv, { createHighwayCurve } from './environments/ScenicHighwayEnv';

const CAR_CAMERAS = {
  chase: {
    offset: new THREE.Vector3(0, 1.85, 6.2),
    lookAhead: new THREE.Vector3(0, 0.72, -8),
    fov: 50,
  },
  side: {
    offset: new THREE.Vector3(6.8, 1.35, -0.15),
    lookAhead: new THREE.Vector3(0, 0.65, -0.15),
    fov: 46,
  },
  aerial: {
    offset: new THREE.Vector3(24, 18, 22),
    lookAhead: new THREE.Vector3(0, 0, -14),
    fov: 52,
  },
  cockpit: {
    // Interior driver's seat perspective looking over steering wheel & windshield
    offset: new THREE.Vector3(-0.36, 0.96, 0.14),
    lookAhead: new THREE.Vector3(-0.22, 0.72, -16),
    fov: 62,
  },
};

const AUTO_CYCLE = ['chase', 'side', 'aerial', 'cockpit'];

export default function CarWorldScene({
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

  const curve = useMemo(() => createHighwayCurve(), []);
  const totalLength = useMemo(() => curve.getLength(), [curve]);

  const START_T = 0.04;
  const carGroupRef = useRef();
  const carPosRef = useRef(new THREE.Vector3(0, 0, 10));
  const tRef = useRef(START_T);
  const headingRef = useRef(0);
  const speedRef = useRef(0);
  const steerRef = useRef(0);
  const pitchRef = useRef(0);
  const startupTimerRef = useRef(0);
  const headlightsRef = useRef(false);
  const brakingRef = useRef(false);
  const arrivedForDestRef = useRef(null);
  const cycleTimerRef = useRef(0);
  const telemetryTimerRef = useRef(0);
  const keysRef = useRef({});

  const smoothedLocalOffset = useRef(new THREE.Vector3(0, 1.85, 6.2));
  const smoothedLocalLook = useRef(new THREE.Vector3(0, 0.72, -8));
  const tempCamTarget = useRef(new THREE.Vector3());
  const tempLookTarget = useRef(new THREE.Vector3());
  const tempQuat = useRef(new THREE.Quaternion());
  const tempEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  // Reset to Departure Plaza when targetDestination changes
  useEffect(() => {
    const startPos = curve.getPointAt(START_T);
    const startTan = curve.getTangentAt(START_T).normalize();
    carPosRef.current.copy(startPos);
    tRef.current = START_T;
    headingRef.current = Math.atan2(-startTan.x, -startTan.z);
    speedRef.current = 0;
    steerRef.current = 0;
    pitchRef.current = 0;
    startupTimerRef.current = 0;
    headlightsRef.current = false;
    brakingRef.current = false;
    arrivedForDestRef.current = null;
    cycleTimerRef.current = 0;
  }, [curve, targetDestination?.id]);

  // Skip Travel -> place gently into final deceleration into Arrival Plaza
  useEffect(() => {
    if (!skipSignal) return;
    tRef.current = 0.93;
    speedRef.current = 18;
    headlightsRef.current = true;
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
    let phase = 'Engine Start';

    if (flightMode === 'auto') {
      const t = tRef.current;

      if (arrivedForDestRef.current === targetDestination?.id) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 5, delta);
        steerRef.current = THREE.MathUtils.damp(steerRef.current, 0, 5, delta);
        pitchRef.current = THREE.MathUtils.damp(pitchRef.current, 0, 5, delta);
        brakingRef.current = false;
        phase = 'Arrived';
      } else if (startupTimerRef.current < 0.95 && t <= START_T + 0.005) {
        // 1. ENGINE START & HEADLIGHTS ON
        startupTimerRef.current += delta;
        headlightsRef.current = startupTimerRef.current > 0.35;
        speedRef.current = 0;
        phase = 'Engine Start';
      } else if (t < 0.96) {
        headlightsRef.current = true;
        if (t < 0.14) {
          phase = 'Accelerating';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 42, 2.5, delta);
          pitchRef.current = -0.018; // subtle acceleration squat
          brakingRef.current = false;
        } else if (t < 0.84) {
          phase = 'Cruising';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 46, 2.5, delta);
          pitchRef.current = 0;
          brakingRef.current = false;
        } else {
          phase = 'Approaching';
          const rem = Math.max(0.005, 0.96 - t);
          speedRef.current = THREE.MathUtils.clamp(rem * 280, 6, 34);
          pitchRef.current = 0.016; // subtle brake dive
          brakingRef.current = true;
        }

        const dtNorm = (speedRef.current * delta * (reducedMotion ? 0.5 : 1)) / totalLength;
        tRef.current = Math.min(0.96, t + dtNorm);

        const p = curve.getPointAt(tRef.current);
        const tan = curve.getTangentAt(tRef.current).normalize();
        const nextTan = curve.getTangentAt(Math.min(1, tRef.current + 0.02)).normalize();

        carPosRef.current.copy(p);
        const newHeading = Math.atan2(-tan.x, -tan.z);
        const nextHeading = Math.atan2(-nextTan.x, -nextTan.z);
        let dHead = nextHeading - newHeading;
        while (dHead > Math.PI) dHead -= Math.PI * 2;
        while (dHead < -Math.PI) dHead += Math.PI * 2;

        headingRef.current = newHeading;
        steerRef.current = THREE.MathUtils.clamp(dHead * 3.5, -0.35, 0.35);
      } else {
        // ENTERING MOUNTAIN TUNNEL -> SEAMLESS ISLAND ARRIVAL
        speedRef.current = 32;
        steerRef.current = 0;
        pitchRef.current = 0;
        brakingRef.current = false;
        phase = 'Mountain Tunnel';
        if (arrivedForDestRef.current !== targetDestination?.id) {
          arrivedForDestRef.current = targetDestination?.id;
          if (onBeginFinalApproach) {
            onBeginFinalApproach({ speed: speedRef.current });
          } else if (onArriveDestination && targetDestination) {
            onArriveDestination(targetDestination);
          }
        }
      }

      if (
        autoCycleCamera &&
        !reducedMotion &&
        !isDestinationPanelOpen &&
        arrivedForDestRef.current !== targetDestination?.id &&
        phase !== 'Engine Start'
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
      // MANUAL DRIVING MODE
      phase = 'Manual Drive';
      headlightsRef.current = true;
      const k = keysRef.current;
      const tc = touchControlsRef?.current || { steer: 0, throttleDelta: 0 };

      const throttle =
        (k.KeyW || k.ArrowUp ? 1 : 0) -
        (k.KeyS || k.ArrowDown ? 1 : 0) +
        (tc.throttleDelta || 0);

      const steerInput =
        (k.KeyA || k.ArrowLeft ? 1 : 0) -
        (k.KeyD || k.ArrowRight ? 1 : 0) +
        (tc.steer || 0);

      if (throttle > 0) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 46, 2.6, delta);
        pitchRef.current = -0.016;
        brakingRef.current = false;
      } else if (throttle < 0) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, -10, 4.0, delta);
        pitchRef.current = 0.018;
        brakingRef.current = true;
      } else {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 1.5, delta);
        pitchRef.current = 0;
        brakingRef.current = false;
      }

      steerRef.current = THREE.MathUtils.damp(steerRef.current, steerInput * 0.35, 8, delta);
      const speedTurnFactor = Math.min(Math.abs(speedRef.current) / 14, 1);
      headingRef.current += steerRef.current * 2.2 * speedTurnFactor * Math.sign(speedRef.current || 1) * delta;

      tempEuler.current.set(0, headingRef.current, 0, 'YXZ');
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(tempEuler.current);
      carPosRef.current.addScaledVector(fwd, speedRef.current * delta);
      carPosRef.current.y = 0;
    }

    tempEuler.current.set(0, headingRef.current, 0, 'YXZ');
    tempQuat.current.setFromEuler(tempEuler.current);

    if (carGroupRef.current) {
      carGroupRef.current.position.copy(carPosRef.current);
      carGroupRef.current.quaternion.copy(tempQuat.current);
    }

    // Zero-velocity-lag local-space Camera Rig
    const preset = CAR_CAMERAS[cameraView] || CAR_CAMERAS.chase;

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

    tempCamTarget.current.copy(smoothedLocalOffset.current).applyQuaternion(tempQuat.current).add(carPosRef.current);
    if (tempCamTarget.current.y < 0.6) tempCamTarget.current.y = 0.6;

    tempLookTarget.current.copy(smoothedLocalLook.current).applyQuaternion(tempQuat.current).add(carPosRef.current);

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
          speedKnots: Math.round(Math.abs(speedRef.current) * 3.1), // displayed as KM/H in CarHud
          altitudeFt: Math.round(tRef.current * 100), // route %
          phase,
        });
      }
    }
  });

  return (
    <>
      <ScenicHighwayEnv
        curve={curve}
        carPosRef={carPosRef}
        targetDestinationId={targetDestination?.id || 'origin'}
      />

      <group ref={carGroupRef} position={[0, 0, 12]}>
        <Suspense fallback={null}>
          <DetailedCar3D
            speed={speedRef.current}
            steerAngle={steerRef.current}
            accelPitch={pitchRef.current}
            headlightsOn={headlightsRef.current}
            braking={brakingRef.current}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      </group>
    </>
  );
}
