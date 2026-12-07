import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import DetailedShip3D from './vehicles/DetailedShip3D';
import OceanShipEnv, { createSeaRouteCurve } from './environments/OceanShipEnv';

const SHIP_CAMERAS = {
  chase: {
    offset: new THREE.Vector3(24, 18, 52),
    lookAhead: new THREE.Vector3(-12, 5, -16),
    fov: 50,
  },
  side: {
    offset: new THREE.Vector3(74, 15, 1),
    lookAhead: new THREE.Vector3(0, 6, 1),
    fov: 46,
  },
  aerial: {
    offset: new THREE.Vector3(72, 48, 54),
    lookAhead: new THREE.Vector3(0, 2, -20),
    fov: 52,
  },
  cockpit: {
    // Captain's navigation bridge view over the bow (clear of bridge railing)
    offset: new THREE.Vector3(0, 17.5, -14.7),
    lookAhead: new THREE.Vector3(0, 5.0, -65),
    fov: 62,
  },
};

const AUTO_CYCLE = ['chase', 'side', 'aerial', 'cockpit'];

export default function ShipWorldScene({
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

  const curve = useMemo(() => createSeaRouteCurve(), []);
  const totalLength = useMemo(() => curve.getLength(), [curve]);

  const START_T = 0.065;
  const END_T = 0.90;

  const shipGroupRef = useRef();
  const shipPosRef = useRef(new THREE.Vector3(0, 0, 10));
  const tRef = useRef(START_T);
  const headingRef = useRef(0);
  const speedRef = useRef(0);
  const steerRef = useRef(0);
  const startupTimerRef = useRef(0);
  const arrivedForDestRef = useRef(null);
  const cycleTimerRef = useRef(0);
  const telemetryTimerRef = useRef(0);
  const keysRef = useRef({});

  const smoothedLocalOffset = useRef(new THREE.Vector3(14, 15, 46));
  const smoothedLocalLook = useRef(new THREE.Vector3(0, 5, -16));
  const tempCamTarget = useRef(new THREE.Vector3());
  const tempLookTarget = useRef(new THREE.Vector3());
  const tempQuat = useRef(new THREE.Quaternion());
  const tempEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  useEffect(() => {
    const startPos = curve.getPointAt(START_T);
    const startTan = curve.getTangentAt(START_T).normalize();
    shipPosRef.current.copy(startPos);
    tRef.current = START_T;
    headingRef.current = Math.atan2(-startTan.x, -startTan.z);
    speedRef.current = 0;
    steerRef.current = 0;
    startupTimerRef.current = 0;
    arrivedForDestRef.current = null;
    cycleTimerRef.current = 0;
  }, [curve, targetDestination?.id]);

  useEffect(() => {
    if (!skipSignal) return;
    tRef.current = 0.80;
    speedRef.current = 28;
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
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 4, delta);
        steerRef.current = THREE.MathUtils.damp(steerRef.current, 0, 4, delta);
        phase = 'Docked';
      } else if (startupTimerRef.current < 0.5 && t <= START_T + 0.004) {
        startupTimerRef.current += delta;
        speedRef.current = 0;
        phase = 'Boarding';
      } else if (t < END_T) {
        if (t < 0.16) {
          phase = 'Harbour Departure';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 22, 2.0, delta);
        } else if (t < 0.44) {
          phase = 'Open Sea Cruise';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 32, 2.2, delta);
        } else if (t < 0.78) {
          phase = 'Tropical Archipelago';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 34, 2.2, delta);
        } else {
          phase = 'Approaching Harbour';
          speedRef.current = THREE.MathUtils.damp(speedRef.current, 26, 2.0, delta);
        }

        const dtNorm = (speedRef.current * delta * (reducedMotion ? 0.5 : 1)) / totalLength;
        tRef.current = Math.min(END_T, t + dtNorm);

        const p = curve.getPointAt(tRef.current);
        const tan = curve.getTangentAt(tRef.current).normalize();
        const nextTan = curve.getTangentAt(Math.min(1, tRef.current + 0.025)).normalize();

        shipPosRef.current.copy(p);
        const targetYaw = Math.atan2(-tan.x, -tan.z);
        const nextYaw = Math.atan2(-nextTan.x, -nextTan.z);
        let yawDiff = nextYaw - targetYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

        headingRef.current = targetYaw;
        steerRef.current = THREE.MathUtils.damp(
          steerRef.current,
          THREE.MathUtils.clamp(yawDiff * 4, -0.5, 0.5),
          4,
          delta
        );

        if (tRef.current >= END_T - 0.002 && arrivedForDestRef.current !== targetDestination?.id) {
          arrivedForDestRef.current = targetDestination?.id;
          phase = 'Approaching Harbour';
          if (onBeginFinalApproach) {
            onBeginFinalApproach({ speed: speedRef.current });
          } else if (onArriveDestination && targetDestination) {
            onArriveDestination(targetDestination);
          }
        }
      }
    } else {
      // MANUAL HELM MODE
      phase = 'Manual Helm';
      const keys = keysRef.current;
      const touch = touchControlsRef?.current || {};

      const throttle =
        keys.KeyW || keys.ArrowUp || touch.throttle || touch.throttleDelta > 0 ? 1 : 0;
      const reverse =
        keys.KeyS || keys.ArrowDown || touch.brake || touch.throttleDelta < 0 ? 1 : 0;
      const left = keys.KeyA || keys.ArrowLeft || touch.left || touch.steer > 0 ? 1 : 0;
      const right = keys.KeyD || keys.ArrowRight || touch.right || touch.steer < 0 ? 1 : 0;

      if (throttle) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 36, 1.6, delta);
      } else if (reverse) {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, -12, 2.0, delta);
      } else {
        speedRef.current = THREE.MathUtils.damp(speedRef.current, 0, 1.0, delta);
      }

      const steerInput = left - right;
      steerRef.current = THREE.MathUtils.damp(steerRef.current, steerInput * 0.5, 4, delta);
      headingRef.current += steerRef.current * delta * 0.75;

      const fwdX = -Math.sin(headingRef.current);
      const fwdZ = -Math.cos(headingRef.current);
      shipPosRef.current.x = THREE.MathUtils.clamp(
        shipPosRef.current.x + fwdX * speedRef.current * delta,
        -180,
        180
      );
      shipPosRef.current.z = THREE.MathUtils.clamp(
        shipPosRef.current.z + fwdZ * speedRef.current * delta,
        -840,
        65
      );
    }

    if (shipGroupRef.current) {
      shipGroupRef.current.position.copy(shipPosRef.current);
      shipGroupRef.current.rotation.set(0, headingRef.current, 0);
    }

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

    const camCfg = SHIP_CAMERAS[cameraView] || SHIP_CAMERAS.chase;
    const dampSpeed = cameraView === 'cockpit' ? 28 : 4.5;
    smoothedLocalOffset.current.lerp(camCfg.offset, 1 - Math.exp(-dampSpeed * delta));
    smoothedLocalLook.current.lerp(camCfg.lookAhead, 1 - Math.exp(-dampSpeed * delta));

    tempEuler.current.set(0, headingRef.current, 0, 'YXZ');
    tempQuat.current.setFromEuler(tempEuler.current);

    tempCamTarget.current
      .copy(smoothedLocalOffset.current)
      .applyQuaternion(tempQuat.current)
      .add(shipPosRef.current);

    tempLookTarget.current
      .copy(smoothedLocalLook.current)
      .applyQuaternion(tempQuat.current)
      .add(shipPosRef.current);

    if (cameraView === 'cockpit') {
      camera.position.copy(tempCamTarget.current);
    } else {
      camera.position.lerp(tempCamTarget.current, 1 - Math.exp(-8 * delta));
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
        speedKnots: Math.round(Math.abs(speedRef.current) * 0.95),
        altitudeM: 0,
        headingDeg: Math.round((((-headingRef.current * 180) / Math.PI) % 360 + 360) % 360),
      });
    }
  });

  return (
    <group>
      <OceanShipEnv
        shipPosRef={shipPosRef}
        shipHeadingRef={headingRef}
        shipSpeedRef={speedRef}
      />

      <group ref={shipGroupRef} position={[-2, 0, 15]}>
        <Suspense fallback={null}>
          <DetailedShip3D speedRef={speedRef} steerRef={steerRef} headlightsOn />
        </Suspense>
      </group>
    </group>
  );
}
