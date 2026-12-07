import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import DetailedBus3D from './vehicles/DetailedBus3D';
import CityBusEnv, { createCityRouteCurve } from './environments/CityBusEnv';

const BUS_CAMERAS = {
  chase: {
    // Elevated rear-following view showcasing the open-top upper deck & passengers
    offset: new THREE.Vector3(0, 5.5, 12.6),
    lookAhead: new THREE.Vector3(0, 2.2, -14),
    fov: 50,
  },
  side: {
    offset: new THREE.Vector3(13.0, 2.9, -0.2),
    lookAhead: new THREE.Vector3(0, 2.0, -0.2),
    fov: 46,
  },
  aerial: {
    offset: new THREE.Vector3(28, 22, 26),
    lookAhead: new THREE.Vector3(0, 0.5, -14),
    fov: 52,
  },
  cockpit: {
    // Lower-deck driver's panoramic windshield perspective clear of upper-deck trim
    offset: new THREE.Vector3(-0.62, 1.58, -5.08),
    lookAhead: new THREE.Vector3(-0.35, 1.48, -24),
    fov: 62,
  },
};

const AUTO_CYCLE = ['chase', 'side', 'aerial', 'cockpit'];

export default function BusWorldScene({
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

  const curve = useMemo(() => createCityRouteCurve(), []);
  const totalLength = useMemo(() => curve.getLength(), [curve]);

  const START_T = 0.04;
  const busGroupRef = useRef();
  const busPosRef = useRef(new THREE.Vector3(0, 0, 10));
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

  const smoothedLocalOffset = useRef(new THREE.Vector3(0, 3.6, 11.4));
  const smoothedLocalLook = useRef(new THREE.Vector3(0, 1.5, -12));
  const tempCamTarget = useRef(new THREE.Vector3());
  const tempLookTarget = useRef(new THREE.Vector3());
  const tempQuat = useRef(new THREE.Quaternion());
  const tempEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  // Reset to City Centre Departure when targetDestination changes
  useEffect(() => {
    const startPos = curve.getPointAt(START_T);
    const startTan = curve.getTangentAt(START_T).normalize();
    const startRight = new THREE.Vector3(-startTan.z, 0, startTan.x).normalize();
    busPosRef.current.copy(startPos).addScaledVector(startRight, 2.85);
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

  // Skip Travel -> place smoothly into final deceleration into Arrival Plaza
  useEffect(() => {
    if (!skipSignal) return;
    tRef.current = 0.93;
    speedRef.current = 15;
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
        phase = 'Arrival';
      } else if (startupTimerRef.current < 0.55 && t <= START_T + 0.005) {
        // 1. ENGINE START & HEADLIGHTS ON (snappy startup)
        startupTimerRef.current += delta;
        headlightsRef.current = startupTimerRef.current > 0.18;
        speedRef.current = 0;
        phase = 'Engine Start';
      } else if (t < 0.96) {
        headlightsRef.current = true;
        if (t < 0.12) {
          phase = 'Departure';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 25, 2.8, delta);
          pitchRef.current = -0.011;
          brakingRef.current = false;
        } else if (t < 0.36) {
          phase = 'Driving';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 36, 2.6, delta);
          pitchRef.current = -0.005;
          brakingRef.current = false;
        } else if (t < 0.82) {
          phase = 'Scenic Journey';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 40, 2.8, delta);
          pitchRef.current = 0;
          brakingRef.current = false;
        } else {
          phase = 'Mountain Tunnel';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 36, 2.8, delta);
          pitchRef.current = 0;
          brakingRef.current = false;
        }

        const dtNorm = (speedRef.current * delta * (reducedMotion ? 0.5 : 1)) / totalLength;
        tRef.current = Math.min(0.96, t + dtNorm);

        const p = curve.getPointAt(tRef.current);
        const tan = curve.getTangentAt(tRef.current).normalize();
        const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        const nextTan = curve.getTangentAt(Math.min(1, tRef.current + 0.02)).normalize();

        // Keep sightseeing coach in the right-hand city lane (+2.85m)
        busPosRef.current.copy(p).addScaledVector(right, 2.85);
        const targetYaw = Math.atan2(-tan.x, -tan.z);
        const nextYaw = Math.atan2(-nextTan.x, -nextTan.z);
        let yawDiff = nextYaw - targetYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

        headingRef.current = targetYaw;
        steerRef.current = THREE.MathUtils.damp(
          steerRef.current,
          THREE.MathUtils.clamp(yawDiff * 5, -0.7, 0.7),
          6,
          delta
        );

        if (tRef.current >= 0.958 && arrivedForDestRef.current !== targetDestination?.id) {
          arrivedForDestRef.current = targetDestination?.id;
          phase = 'Mountain Tunnel';
          if (onBeginFinalApproach) {
            onBeginFinalApproach({ speed: speedRef.current });
          } else if (onArriveDestination && targetDestination) {
            onArriveDestination(targetDestination);
          }
        }
      }
    } else {
      // MANUAL DRIVING MODE
      phase = 'Manual Coach';
      headlightsRef.current = true;
      const keys = keysRef.current;
      const touch = touchControlsRef?.current || {};

      const throttle =
        keys.KeyW || keys.ArrowUp || touch.throttle || touch.throttleDelta > 0 ? 1 : 0;
      const brake =
        keys.KeyS || keys.ArrowDown || touch.brake || touch.throttleDelta < 0 ? 1 : 0;
      const left = keys.KeyA || keys.ArrowLeft || touch.left || touch.steer > 0 ? 1 : 0;
      const right = keys.KeyD || keys.ArrowRight || touch.right || touch.steer < 0 ? 1 : 0;

      if (throttle) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 36, 1.8, delta);
        pitchRef.current = -0.012;
        brakingRef.current = false;
      } else if (brake) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, -10, 2.8, delta);
        pitchRef.current = 0.014;
        brakingRef.current = true;
      } else {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 1.6, delta);
        pitchRef.current = 0;
        brakingRef.current = false;
      }

      const steerInput = left - right;
      steerRef.current = THREE.MathUtils.damp(steerRef.current, steerInput * 0.7, 7, delta);
      const speedFactor = THREE.MathUtils.clamp(Math.abs(speedRef.current) / 8, 0.25, 1);
      headingRef.current +=
        steerRef.current * delta * 1.15 * speedFactor * (speedRef.current >= 0 ? 1 : -1);

      const fwdX = -Math.sin(headingRef.current);
      const fwdZ = -Math.cos(headingRef.current);
      busPosRef.current.x = THREE.MathUtils.clamp(
        busPosRef.current.x + fwdX * speedRef.current * delta,
        -110,
        110
      );
      busPosRef.current.z = THREE.MathUtils.clamp(
        busPosRef.current.z + fwdZ * speedRef.current * delta,
        -590,
        34
      );
    }

    // Apply transform to Bus Group
    if (busGroupRef.current) {
      busGroupRef.current.position.copy(busPosRef.current);
      busGroupRef.current.rotation.set(0, headingRef.current, 0);
    }

    // Auto-cycle camera views
    if (
      flightMode === 'auto' &&
      autoCycleCamera &&
      !isDestinationPanelOpen &&
      !reducedMotion &&
      arrivedForDestRef.current !== targetDestination?.id
    ) {
      cycleTimerRef.current += delta;
      if (cycleTimerRef.current > 6.5) {
        cycleTimerRef.current = 0;
        const idx = AUTO_CYCLE.indexOf(cameraView);
        const nextView = AUTO_CYCLE[(idx + 1) % AUTO_CYCLE.length];
        if (onCameraCycleChange) onCameraCycleChange(nextView);
      }
    }

    // Zero-lag local-space camera damping (smooth across curves, zero shake)
    const camCfg = BUS_CAMERAS[cameraView] || BUS_CAMERAS.chase;
    const dampSpeed = cameraView === 'cockpit' ? 28 : 5.5;
    smoothedLocalOffset.current.lerp(camCfg.offset, 1 - Math.exp(-dampSpeed * delta));
    smoothedLocalLook.current.lerp(camCfg.lookAhead, 1 - Math.exp(-dampSpeed * delta));

    tempEuler.current.set(0, headingRef.current, 0, 'YXZ');
    tempQuat.current.setFromEuler(tempEuler.current);

    tempCamTarget.current
      .copy(smoothedLocalOffset.current)
      .applyQuaternion(tempQuat.current)
      .add(busPosRef.current);

    tempLookTarget.current
      .copy(smoothedLocalLook.current)
      .applyQuaternion(tempQuat.current)
      .add(busPosRef.current);

    if (cameraView === 'cockpit') {
      camera.position.copy(tempCamTarget.current);
    } else {
      camera.position.lerp(tempCamTarget.current, 1 - Math.exp(-9 * delta));
    }
    camera.lookAt(tempLookTarget.current);

    const targetFov = isCompact ? camCfg.fov + 7 : camCfg.fov;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-5 * delta));
      camera.updateProjectionMatrix();
    }

    // HUD telemetry (~10 Hz)
    telemetryTimerRef.current += delta;
    if (telemetryTimerRef.current > 0.1 && onTelemetryUpdate) {
      telemetryTimerRef.current = 0;
      onTelemetryUpdate({
        phase,
        speedKmh: Math.round(Math.abs(speedRef.current) * 3.1),
        altitudeM: 0,
        headingDeg: Math.round((((-headingRef.current * 180) / Math.PI) % 360 + 360) % 360),
      });
    }
  });

  return (
    <group>
      <CityBusEnv targetDestinationId={targetDestination?.id || 'about'} />

      <group ref={busGroupRef} position={[2.85, 0, 10]}>
        <Suspense fallback={null}>
          <DetailedBus3D
            speedRef={speedRef}
            steerRef={steerRef}
            pitchRef={pitchRef}
            headlightsOn={headlightsRef.current}
            braking={brakingRef.current}
          />
        </Suspense>
      </group>
    </group>
  );
}
