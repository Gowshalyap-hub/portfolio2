import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

useGLTF.preload('/models/car_ferrari.glb', '/draco/gltf/');

/**
 * Realistic Sports Coupe loaded from /models/car_ferrari.glb (Three.js official showcase model)
 * - Uses local Draco decoder (/draco/gltf/)
 * - Rotates all 4 wheels (wheel_fl, wheel_fr, wheel_rl, wheel_rr) proportionally to road speed
 * - Animates steering_wheel, headlights, brake lights, and suspension pitch/roll
 * - Normalized to -Z forward, centered horizontally at (0, 0), tires resting at y = 0.
 */
export default function DetailedCar3D({
  speed = 0, // world units/sec
  steerAngle = 0, // radians (-0.35..0.35)
  accelPitch = 0, // radians (squat/dive)
  headlightsOn = true,
  braking = false,
  reducedMotion = false,
}) {
  const { scene } = useGLTF('/models/car_ferrari.glb', '/draco/gltf/');

  const bodyRef = useRef(null);
  const wheelsRef = useRef([]);
  const steeringWheelRef = useRef(null);
  const headlightMatsRef = useRef([]);
  const taillightMatsRef = useRef([]);

  const { carScene, normalizedScale, xOffset, yOffset, zOffset, rotY } = useMemo(() => {
    const cloned = scene.clone(true);
    const hlMats = [];
    const tlMats = [];

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mat = obj.material.clone();
          const mName = (mat.name || '').toLowerCase();

          if (mName.includes('body_color')) {
            // Premium metallic crimson automotive paint
            mat.color.set('#c41e22');
            mat.metalness = 0.55;
            mat.roughness = 0.18;
            mat.clearcoat = 1.0;
            mat.clearcoatRoughness = 0.06;
            mat.envMapIntensity = 1.15;
          } else if (mName.includes('glass')) {
            // Translucent tinted automotive glass so Cockpit interior view is clear
            mat.color.set('#8ab4d8');
            mat.transparent = true;
            mat.opacity = 0.34;
            mat.roughness = 0.08;
            mat.metalness = 0.25;
            mat.envMapIntensity = 1.1;
          } else if (mName.includes('projector') || mName === 'lights') {
            mat.emissive = new THREE.Color('#fff7d6');
            mat.emissiveIntensity = 1.6;
            hlMats.push(mat);
          } else if (mName.includes('taillight')) {
            mat.emissive = new THREE.Color('#ef4444');
            mat.emissiveIntensity = 1.0;
            tlMats.push(mat);
          } else if (mName.includes('chrome') || mName.includes('metal')) {
            mat.envMapIntensity = 1.1;
          }
          obj.material = mat;
        }
      }
    });

    headlightMatsRef.current = hlMats;
    taillightMatsRef.current = tlMats;

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Normalize car length to ~4.6 units
    const maxHoriz = Math.max(size.x, size.z, 1);
    const targetScale = 4.6 / maxHoriz;
    const bottomOffset = -box.min.y * targetScale;

    // Ferrari GLB faces -Z natively when Z is longest axis (verify Z vs X)
    const rotateY = size.z >= size.x ? 0 : Math.PI / 2;

    const centeredOffset = new THREE.Vector3(center.x, 0, center.z)
      .multiplyScalar(targetScale)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotateY);

    return {
      carScene: cloned,
      normalizedScale: targetScale,
      xOffset: -centeredOffset.x,
      yOffset: bottomOffset,
      zOffset: -centeredOffset.z,
      rotY: rotateY,
    };
  }, [scene]);

  useEffect(() => {
    const names = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];
    wheelsRef.current = names
      .map((n) => carScene.getObjectByName(n))
      .filter(Boolean);
    steeringWheelRef.current = carScene.getObjectByName('steering_wheel') || null;
  }, [carScene]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    // Rotate wheels proportionally to forward speed (wheel radius ~0.34 units)
    if (!reducedMotion && Math.abs(speed) > 0.05) {
      const wheelAngularDelta = (speed * delta) / 0.34;
      for (const w of wheelsRef.current) {
        w.rotation.x -= wheelAngularDelta;
      }
    }

    // Steering wheel rotation
    if (steeringWheelRef.current) {
      steeringWheelRef.current.rotation.z = THREE.MathUtils.damp(
        steeringWheelRef.current.rotation.z,
        -steerAngle * 2.2,
        8,
        delta
      );
    }

    // Subtle suspension pitch & cornering body roll
    if (bodyRef.current) {
      bodyRef.current.rotation.x = THREE.MathUtils.damp(
        bodyRef.current.rotation.x,
        accelPitch,
        6,
        delta
      );
      bodyRef.current.rotation.z = THREE.MathUtils.damp(
        bodyRef.current.rotation.z,
        -steerAngle * Math.min(speed / 24, 1) * 0.08,
        6,
        delta
      );
    }

    // Headlight & brake light emissive intensity
    for (const m of headlightMatsRef.current) {
      m.emissiveIntensity = headlightsOn ? 2.2 : 0.1;
    }
    for (const m of taillightMatsRef.current) {
      m.emissiveIntensity = braking ? 3.2 : headlightsOn ? 1.1 : 0.2;
    }
  });

  return (
    <group ref={bodyRef}>
      <group
        position={[xOffset, yOffset, zOffset]}
        rotation={[0, rotY, 0]}
        scale={normalizedScale}
      >
        <primitive object={carScene} />
      </group>

      {/* Road Illumination from Headlights */}
      {headlightsOn && (
        <pointLight position={[0, 0.7, -3.2]} intensity={1.8} distance={14} color="#fff7d6" />
      )}
    </group>
  );
}
