import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ExpressLocomotive, PassengerCoach } from './vehicles/DetailedTrain3D';
import RailwayEnv, { createRailCurve } from './environments/RailwayEnv';

const TRAIN_CAMERAS = {
  chase: {
    offset: new THREE.Vector3(6.5, 7.2, 22),
    lookAhead: new THREE.Vector3(0, 2.0, -14),
    fov: 50,
  },
  side: {
    offset: new THREE.Vector3(24, 3.6, -12),
    lookAhead: new THREE.Vector3(0, 2.0, -12),
    fov: 46,
  },
  aerial: {
    offset: new THREE.Vector3(38, 28, 30),
    lookAhead: new THREE.Vector3(0, 0.5, -18),
    fov: 52,
  },
  cockpit: {
    // Locomotive cab driver's forward track perspective
    offset: new THREE.Vector3(0, 2.65, -7.45),
    lookAhead: new THREE.Vector3(0, 2.05, -36),
    fov: 62,
  },
};

const AUTO_CYCLE = ['chase', 'side', 'aerial', 'cockpit'];
const CAR_SPACING_M = 16.3;

export default function TrainWorldScene({
  flightMode,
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

  const curve = useMemo(() => createRailCurve(), []);
  const totalLength = useMemo(() => curve.getLength(), [curve]);

  const START_T = 0.11; // Locomotive at Departure Station (coaches extend behind on platform)
  const END_T = 0.69; // Inside MountainTunnel (z = -570) for seamless island transition

  const locoRef = useRef();
  const coach1Ref = useRef();
  const coach2Ref = useRef();
  const coach3Ref = useRef();

  const locoPosRef = useRef(new THREE.Vector3(0, 0.14, 0));
  const headingRef = useRef(0);
  const tRef = useRef(START_T);
  const speedRef = useRef(0);
  const startupTimerRef = useRef(0);
  const headlightsRef = useRef(true);
  const brakingRef = useRef(false);
  const arrivedForDestRef = useRef(null);
  const cycleTimerRef = useRef(0);
  const telemetryTimerRef = useRef(0);
  const keysRef = useRef({});

  const smoothedLocalOffset = useRef(new THREE.Vector3(6.5, 7.2, 22));
  const smoothedLocalLook = useRef(new THREE.Vector3(0, 2.0, -14));
  const tempCamTarget = useRef(new THREE.Vector3());
  const tempLookTarget = useRef(new THREE.Vector3());
  const tempQuat = useRef(new THREE.Quaternion());
  const tempEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  useEffect(() => {
    const p = curve.getPointAt(START_T);
    const tan = curve.getTangentAt(START_T).normalize();
    locoPosRef.current.set(p.x, 0.14, p.z);
    headingRef.current = Math.atan2(-tan.x, -tan.z);
    tRef.current = START_T;
    speedRef.current = 0;
    startupTimerRef.current = 0;
    headlightsRef.current = true;
    brakingRef.current = false;
    arrivedForDestRef.current = null;
    cycleTimerRef.current = 0;
  }, [curve, targetDestination?.id]);

  useEffect(() => {
    if (!skipSignal) return;
    tRef.current = 0.65;
    speedRef.current = 42;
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
    let phase = 'Boarding';

    if (flightMode === 'auto') {
      const t = tRef.current;

      if (arrivedForDestRef.current === targetDestination?.id) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 5, delta);
        brakingRef.current = false;
        phase = 'Arrived';
      } else if (startupTimerRef.current < 0.4 && t <= START_T + 0.004) {
        startupTimerRef.current += delta;
        speedRef.current = 0;
        phase = 'Boarding';
      } else if (t < END_T) {
        if (t < 0.18) {
          phase = 'Departure';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 44, 2.8, delta);
          brakingRef.current = false;
        } else if (t < 0.38) {
          phase = 'Express Cruise';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 66, 2.6, delta);
          brakingRef.current = false;
        } else if (t < 0.56) {
          phase = 'Bridge Crossing';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 64, 2.8, delta);
          brakingRef.current = false;
        } else if (t < 0.74) {
          phase = 'Mountain Tunnel';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 62, 2.8, delta);
          brakingRef.current = false;
        } else if (t < 0.86) {
          phase = 'Alpine Valley';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 60, 2.8, delta);
          brakingRef.current = false;
        } else {
          phase = 'Mountain Tunnel';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 58, 2.8, delta);
          brakingRef.current = false;
        }

        const dtNorm = (speedRef.current * delta * (reducedMotion ? 0.5 : 1)) / totalLength;
        tRef.current = Math.min(END_T, t + dtNorm);

        if (tRef.current >= END_T - 0.002 && arrivedForDestRef.current !== targetDestination?.id) {
          arrivedForDestRef.current = targetDestination?.id;
          if (onBeginFinalApproach) {
            onBeginFinalApproach({ speed: speedRef.current });
          } else if (onArriveDestination && targetDestination) {
            onArriveDestination(targetDestination);
          }
        }
      }
    } else {
      // MANUAL RAIL THROTTLE MODE
      phase = 'Manual Express';
      const keys = keysRef.current;
      const touch = touchControlsRef?.current || {};
      const throttle =
        keys.KeyW || keys.ArrowUp || touch.throttle || touch.throttleDelta > 0 ? 1 : 0;
      const brake =
        keys.KeyS || keys.ArrowDown || touch.brake || touch.throttleDelta < 0 ? 1 : 0;

      if (throttle) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 48, 2.0, delta);
        brakingRef.current = false;
      } else if (brake) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, -14, 2.6, delta);
        brakingRef.current = true;
      } else {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 1.4, delta);
        brakingRef.current = false;
      }

      const dtNorm = (speedRef.current * delta) / totalLength;
      tRef.current = THREE.MathUtils.clamp(tRef.current + dtNorm, 0.09, END_T);
    }

    // Position Locomotive + 3 Articulated Coaches along the railway curve!
    const carRefs = [locoRef, coach1Ref, coach2Ref, coach3Ref];
    const dtPerCar = CAR_SPACING_M / totalLength;

    carRefs.forEach((ref, idx) => {
      const carT = THREE.MathUtils.clamp(tRef.current - idx * dtPerCar, 0.005, 0.995);
      const pt = curve.getPointAt(carT);
      const tan = curve.getTangentAt(carT).normalize();
      const yaw = Math.atan2(-tan.x, -tan.z);

      if (ref.current) {
        ref.current.position.set(pt.x, 0.14, pt.z);
        ref.current.rotation.set(0, yaw, 0);
      }
      if (idx === 0) {
        locoPosRef.current.set(pt.x, 0.14, pt.z);
        headingRef.current = yaw;
      }
    });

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

    // Smooth camera tracking
    const camCfg = TRAIN_CAMERAS[cameraView] || TRAIN_CAMERAS.chase;
    const dampSpeed = cameraView === 'cockpit' ? 28 : 5.5;
    smoothedLocalOffset.current.lerp(camCfg.offset, 1 - Math.exp(-dampSpeed * delta));
    smoothedLocalLook.current.lerp(camCfg.lookAhead, 1 - Math.exp(-dampSpeed * delta));

    tempEuler.current.set(0, headingRef.current, 0, 'YXZ');
    tempQuat.current.setFromEuler(tempEuler.current);

    tempCamTarget.current
      .copy(smoothedLocalOffset.current)
      .applyQuaternion(tempQuat.current)
      .add(locoPosRef.current);

    tempLookTarget.current
      .copy(smoothedLocalLook.current)
      .applyQuaternion(tempQuat.current)
      .add(locoPosRef.current);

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

    telemetryTimerRef.current += delta;
    if (telemetryTimerRef.current > 0.1 && onTelemetryUpdate) {
      telemetryTimerRef.current = 0;
      onTelemetryUpdate({
        phase,
        speedKmh: Math.round(Math.abs(speedRef.current) * 3.8),
        altitudeM: 0,
        headingDeg: Math.round((((-headingRef.current * 180) / Math.PI) % 360 + 360) % 360),
      });
    }
  });

  return (
    <group>
      <RailwayEnv />

      <Suspense fallback={null}>
        <group ref={locoRef} position={[0, 0.14, 0]}>
          <ExpressLocomotive
            speedRef={speedRef}
            headlightsOn={headlightsRef.current}
            braking={brakingRef.current}
          />
        </group>
        <group ref={coach1Ref} position={[0, 0.14, 16.3]}>
          <PassengerCoach speedRef={speedRef} braking={brakingRef.current} />
        </group>
        <group ref={coach2Ref} position={[0, 0.14, 32.6]}>
          <PassengerCoach speedRef={speedRef} braking={brakingRef.current} />
        </group>
        <group ref={coach3Ref} position={[0, 0.14, 48.9]}>
          <PassengerCoach speedRef={speedRef} isLast braking={brakingRef.current} />
        </group>
      </Suspense>
    </group>
  );
}
