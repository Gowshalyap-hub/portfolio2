import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

useGLTF.preload('/models/helicopter.glb');

/**
 * Realistic AgustaWestland AW101 Helicopter loaded from /models/helicopter.glb
 * - Directly animates the GLB's actual AW101_propellar (around local Y) and
 *   AW101_backrotor (around local X) nodes on every frame.
 * - Satin-white aviation lacquer + sky-reflective cockpit & cabin glass.
 */
export default function DetailedHelicopter3D({
  rotorRpm = 1.0, // 0..1
  reducedMotion = false,
}) {
  const { scene } = useGLTF('/models/helicopter.glb');

  const mainRotorRef = useRef(null);
  const tailRotorRef = useRef(null);
  const strobeRef = useRef(null);

  const { heliScene, normalizedScale, yOffset, xOffset, zOffset, rotY } = useMemo(() => {
    const cloned = scene.clone(true);

    cloned.traverse((obj) => {
      const name = (obj.name || '').toLowerCase();

      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mat = obj.material.clone();
          if (name.includes('windows')) {
            // Sky-tinted reflective aviation cockpit & cabin glass
            mat.color.set('#2c5d96');
            mat.roughness = 0.12;
            mat.metalness = 0.35;
            mat.envMapIntensity = 1.25;
          } else {
            // Natural satin-white executive aviation finish matching the A380
            mat.envMapIntensity = 0.72;
            mat.roughness = Math.max(mat.roughness ?? 0.36, 0.34);
            mat.metalness = Math.min(mat.metalness ?? 0.1, 0.1);
            if (mat.color) {
              const lum = mat.color.r * 0.3 + mat.color.g * 0.59 + mat.color.b * 0.11;
              if (lum > 0.5) {
                mat.color.set('#f4f6fa');
              }
            }
          }
          obj.material = mat;
        }
      }
    });

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxHorizontal = Math.max(size.x, size.z, 1);
    const targetScale = 6.8 / maxHorizontal;
    const bottomOffset = -box.min.y * targetScale;
    const rotateY = size.z >= size.x ? Math.PI : Math.PI / 2;

    const centeredOffset = new THREE.Vector3(center.x, 0, center.z)
      .multiplyScalar(targetScale)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotateY);

    return {
      heliScene: cloned,
      normalizedScale: targetScale,
      yOffset: bottomOffset,
      xOffset: -centeredOffset.x,
      zOffset: -centeredOffset.z,
      rotY: rotateY,
    };
  }, [scene]);

  useEffect(() => {
    mainRotorRef.current = heliScene.getObjectByName('AW101_propellar') || null;
    tailRotorRef.current = heliScene.getObjectByName('AW101_backrotor') || null;
  }, [heliScene]);

  useFrame((state, delta) => {
    const rpm = reducedMotion ? 0.12 : rotorRpm;
    // Verified GLB animation axes: AW101_propellar spins around local Y; AW101_backrotor around local X
    if (mainRotorRef.current) {
      mainRotorRef.current.rotation.y -= delta * (2.2 + rpm * 13.0);
    }
    if (tailRotorRef.current) {
      tailRotorRef.current.rotation.x += delta * (3.0 + rpm * 22.0);
    }

    if (strobeRef.current && !reducedMotion) {
      const cycle = state.clock.elapsedTime % 1.2;
      strobeRef.current.material.emissiveIntensity = cycle < 0.1 ? 3.8 : 0.25;
    }
  });

  return (
    <group>
      <group
        position={[xOffset, yOffset, zOffset]}
        rotation={[0, rotY, 0]}
        scale={normalizedScale}
      >
        <primitive object={heliScene} />
      </group>

      {/* Port/Starboard Nav Lights & Tail Strobe */}
      <mesh position={[-0.78, 0.48, -0.5]}>
        <sphereGeometry args={[0.036, 8, 8]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.2} />
      </mesh>
      <mesh position={[0.78, 0.48, -0.5]}>
        <sphereGeometry args={[0.036, 8, 8]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={2.2} />
      </mesh>
      <mesh ref={strobeRef} position={[0, 1.52, 3.25]}>
        <sphereGeometry args={[0.036, 8, 8]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
}
