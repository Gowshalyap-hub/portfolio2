import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import AboutMeIslandEnv, {
  ABOUT_ME_ARRIVAL_VIEW,
  ABOUT_ME_LANDMARK,
  getAboutMeIslandHeight,
} from './environments/AboutMeIslandEnv';

export default function AboutMeIslandScene({
  isLandmarkSelected,
  onSelectLandmark,
  cameraMode = 'arrival', // 'arrival' | 'landmark' | 'free'
  cameraSignal = 0,
  reducedMotion = false,
}) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const keysRef = useRef({});
  const isFlyingRef = useRef(true);
  const desiredCamPos = useRef(new THREE.Vector3(...ABOUT_ME_ARRIVAL_VIEW.endPos));
  const desiredTarget = useRef(new THREE.Vector3(...ABOUT_ME_ARRIVAL_VIEW.lookAt));
  const fwdVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());

  // Cinematic Arrival Camera Sweep on initial mount
  useEffect(() => {
    if (reducedMotion) {
      camera.position.set(...ABOUT_ME_ARRIVAL_VIEW.endPos);
    } else {
      camera.position.set(...ABOUT_ME_ARRIVAL_VIEW.startPos);
    }
    if (controlsRef.current) {
      controlsRef.current.target.set(...ABOUT_ME_ARRIVAL_VIEW.lookAt);
      controlsRef.current.update();
    }
  }, [camera, reducedMotion]);

  // Camera transitions for Arrival / Landmark Focus / Explore Freely
  useEffect(() => {
    if (cameraMode === 'landmark') {
      desiredCamPos.current.set(...ABOUT_ME_LANDMARK.camPos);
      desiredTarget.current.set(...ABOUT_ME_LANDMARK.lookAt);
    } else if (cameraMode === 'free') {
      desiredCamPos.current.set(0, 115, 225);
      desiredTarget.current.set(0, 16, -12);
    } else {
      desiredCamPos.current.set(...ABOUT_ME_ARRIVAL_VIEW.endPos);
      desiredTarget.current.set(...ABOUT_ME_ARRIVAL_VIEW.lookAt);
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
  }, [cameraMode, cameraSignal, camera, reducedMotion]);

  // WASD / Arrow keys free exploration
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

    if (isFlyingRef.current) {
      const alpha = 1 - Math.exp(-2.6 * dt);
      camera.position.lerp(desiredCamPos.current, alpha);
      controls.target.lerp(desiredTarget.current, alpha);
      if (
        camera.position.distanceTo(desiredCamPos.current) < 0.4 &&
        controls.target.distanceTo(desiredTarget.current) < 0.4
      ) {
        isFlyingRef.current = false;
      }
    }

    const keys = keysRef.current;
    const moveFwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
    const moveRight = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);

    if (moveFwd !== 0 || moveRight !== 0) {
      camera.getWorldDirection(fwdVec.current);
      fwdVec.current.y = 0;
      if (fwdVec.current.lengthSq() > 0.0001) fwdVec.current.normalize();
      rightVec.current.crossVectors(fwdVec.current, new THREE.Vector3(0, 1, 0)).normalize();

      const panSpeed = 72 * dt;
      const move = new THREE.Vector3()
        .addScaledVector(fwdVec.current, moveFwd * panSpeed)
        .addScaledVector(rightVec.current, moveRight * panSpeed);

      controls.target.add(move);
      camera.position.add(move);

      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -245, 245);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -245, 245);
      const groundY = Math.max(getAboutMeIslandHeight(controls.target.x, controls.target.z), 3.0);
      controls.target.y = THREE.MathUtils.lerp(controls.target.y, groundY + 6.0, 0.12);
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
        minDistance={24}
        maxDistance={460}
        maxPolarAngle={Math.PI * 0.46}
        minPolarAngle={0.14}
        onStart={() => {
          isFlyingRef.current = false;
        }}
      />
      <AboutMeIslandEnv
        isLandmarkSelected={isLandmarkSelected}
        onSelectLandmark={onSelectLandmark}
      />
    </>
  );
}
