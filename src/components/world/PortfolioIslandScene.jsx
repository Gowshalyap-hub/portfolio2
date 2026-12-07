import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import PortfolioIslandEnv, {
  ISLAND_DISTRICTS,
  PLAZA_OVERVIEW,
  getIslandHeight,
} from './environments/PortfolioIslandEnv';

export default function PortfolioIslandScene({
  selectedDistrictId,
  onSelectDistrict,
  overviewSignal = 0,
  reducedMotion = false,
}) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const keysRef = useRef({});
  const isFlyingRef = useRef(true);
  const desiredCamPos = useRef(new THREE.Vector3(...PLAZA_OVERVIEW.camPos));
  const desiredTarget = useRef(new THREE.Vector3(...PLAZA_OVERVIEW.lookAt));
  const fwdVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());

  // Initialize camera to scenic island overview on mount
  useEffect(() => {
    camera.position.set(...PLAZA_OVERVIEW.camPos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...PLAZA_OVERVIEW.lookAt);
      controlsRef.current.update();
    }
  }, [camera]);

  // Smooth camera transition when a district is selected or Overview is requested
  useEffect(() => {
    if (!selectedDistrictId) {
      desiredCamPos.current.set(...PLAZA_OVERVIEW.camPos);
      desiredTarget.current.set(...PLAZA_OVERVIEW.lookAt);
    } else {
      const dist = ISLAND_DISTRICTS.find((d) => d.id === selectedDistrictId);
      if (dist) {
        desiredCamPos.current.set(
          dist.pos[0] + dist.camOffset[0],
          dist.pos[1] + dist.camOffset[1],
          dist.pos[2] + dist.camOffset[2]
        );
        desiredTarget.current.set(
          dist.pos[0] + dist.lookOffset[0],
          dist.pos[1] + dist.lookOffset[1],
          dist.pos[2] + dist.lookOffset[2]
        );
      }
    }

    if (reducedMotion) {
      camera.position.copy(desiredCamPos.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(desiredTarget.current);
        controlsRef.current.update();
      }
      isFlyingRef.current = false;
    } else {
      isFlyingRef.current = true;
    }
  }, [selectedDistrictId, overviewSignal, camera, reducedMotion]);

  // Keyboard WASD / Arrow free-roam listener
  useEffect(() => {
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysRef.current[k] = true;
        isFlyingRef.current = false;
      }
    };
    const onKeyUp = (e) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;
    if (!controls) return;

    // 1. Smooth camera flight toward selected destination or overview
    if (isFlyingRef.current) {
      const alpha = 1 - Math.exp(-3.4 * dt);
      camera.position.lerp(desiredCamPos.current, alpha);
      controls.target.lerp(desiredTarget.current, alpha);
      if (
        camera.position.distanceTo(desiredCamPos.current) < 0.25 &&
        controls.target.distanceTo(desiredTarget.current) < 0.25
      ) {
        isFlyingRef.current = false;
      }
    }

    // 2. WASD / Arrow keys free exploration pan
    const keys = keysRef.current;
    const moveFwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
    const moveRight = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);

    if (moveFwd !== 0 || moveRight !== 0) {
      camera.getWorldDirection(fwdVec.current);
      fwdVec.current.y = 0;
      if (fwdVec.current.lengthSq() > 0.0001) fwdVec.current.normalize();
      rightVec.current.crossVectors(fwdVec.current, new THREE.Vector3(0, 1, 0)).normalize();

      const panSpeed = 48 * dt;
      const move = new THREE.Vector3()
        .addScaledVector(fwdVec.current, moveFwd * panSpeed)
        .addScaledVector(rightVec.current, moveRight * panSpeed);

      controls.target.add(move);
      camera.position.add(move);

      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -125, 125);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -125, 125);
      const groundY = Math.max(getIslandHeight(controls.target.x, controls.target.z), 2.5);
      controls.target.y = THREE.MathUtils.lerp(controls.target.y, groundY + 3.5, 0.12);
    }

    controls.update();
  });

  return (
    <>
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.07}
        enablePan
        screenSpacePanning={false}
        minDistance={16}
        maxDistance={230}
        maxPolarAngle={Math.PI * 0.455}
        minPolarAngle={0.18}
        onStart={() => {
          isFlyingRef.current = false;
        }}
      />
      <PortfolioIslandEnv
        selectedDistrictId={selectedDistrictId}
        onSelectDistrict={onSelectDistrict}
      />
    </>
  );
}
