import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

useGLTF.preload('/models/A380_nologo.glb');

/**
 * Soft, turbulent, shader-faded condensation trail (replaces sharp geometric cones)
 */
function SoftVaporContrail({ visible }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }

          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          void main() {
            // vUv.y = 0 at engine exhaust -> 1 far behind
            float along = vUv.y;
            // Spread gently wider as trail dissipates aft
            float spread = mix(0.22, 0.48, along);
            float dx = (vUv.x - 0.5) / spread;
            float radial = exp(-dx * dx * 2.2);

            float turb = noise(vec2(vUv.x * 5.0, along * 14.0 - uTime * 3.5));
            float fadeIn = smoothstep(0.0, 0.06, along);
            float fadeOut = pow(1.0 - along, 1.45);
            float alpha = radial * fadeIn * fadeOut * mix(0.55, 1.0, turb) * 0.42;

            if (alpha < 0.01) discard;
            gl_FragColor = vec4(0.97, 0.98, 1.0, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );

  useFrame((state) => {
    if (visible) {
      mat.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  if (!visible) return null;

  return (
    <group position={[0, 0, 15.2]}>
      {/* Horizontal vapor ribbon */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={mat}>
        <planeGeometry args={[1.35, 30]} />
      </mesh>
      {/* Vertical crossed vapor ribbon for 3D fullness from Side/Flyover angles */}
      <mesh rotation={[-Math.PI / 2, Math.PI / 2, 0]} material={mat}>
        <planeGeometry args={[1.35, 30]} />
      </mesh>
    </group>
  );
}

/**
 * Photorealistic A380 Passenger Jetliner loaded from /models/A380_nologo.glb
 * Enhanced with natural satin-white aviation paint (no dark chrome reflections),
 * articulated retractable landing gear, 4 spinning turbofan swirls, and soft vapor contrails.
 * Forward axis = -Z, Wingspan along X (~7.85 units).
 */
export default function DetailedAirplane3D({
  throttle = 0.75,
  gearExtended = false,
  contrailsVisible = false,
  reducedMotion = false,
}) {
  const { scene } = useGLTF('/models/A380_nologo.glb');

  const fanRefs = [useRef(), useRef(), useRef(), useRef()];
  const noseGearRef = useRef();
  const leftGearRef = useRef();
  const rightGearRef = useRef();
  const strobeRef = useRef();
  const gearProgressRef = useRef(gearExtended ? 1 : 0);

  // Enhance GLB materials to authentic satin-white painted aviation lacquer
  const airliner = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mat = obj.material.clone();
          mat.envMapIntensity = 0.65;
          if (mat.color) {
            const lum = mat.color.r * 0.3 + mat.color.g * 0.59 + mat.color.b * 0.11;
            if (lum > 0.55) {
              // Satin-white painted fuselage & wings
              mat.color.set('#f5f7fa');
              mat.roughness = 0.38;
              mat.metalness = 0.06;
            } else if (mat.color.b > mat.color.r * 1.2) {
              // Royal aviation blue tail / livery (never pitch black)
              mat.color.set('#143c8c');
              mat.roughness = 0.36;
              mat.metalness = 0.1;
            } else {
              // Dark accents / cockpit windshield
              mat.roughness = 0.25;
              mat.metalness = 0.18;
            }
          }
          obj.material = mat;
        }
      }
    });
    return cloned;
  }, [scene]);

  const enginePositions = useMemo(
    () => [
      [-1.35, -0.14, -0.35],
      [-2.35, -0.06, 0.45],
      [1.35, -0.14, -0.35],
      [2.35, -0.06, 0.45],
    ],
    []
  );

  useFrame((state, delta) => {
    const fanSpeed = reducedMotion ? 0 : 16 + throttle * 28;
    fanRefs.forEach((ref, i) => {
      if (ref.current) {
        ref.current.rotation.z += delta * fanSpeed * (i % 2 === 0 ? 1 : -1);
      }
    });

    const targetGear = gearExtended ? 1 : 0;
    gearProgressRef.current = THREE.MathUtils.damp(
      gearProgressRef.current,
      targetGear,
      3.8,
      delta
    );
    const gp = gearProgressRef.current;

    if (noseGearRef.current) {
      noseGearRef.current.visible = gp > 0.02;
      noseGearRef.current.rotation.x = (1 - gp) * -1.45;
      noseGearRef.current.position.y = -0.18 - gp * 0.28;
    }
    if (leftGearRef.current) {
      leftGearRef.current.visible = gp > 0.02;
      leftGearRef.current.rotation.z = (1 - gp) * 1.45;
      leftGearRef.current.position.y = -0.14 - gp * 0.32;
    }
    if (rightGearRef.current) {
      rightGearRef.current.visible = gp > 0.02;
      rightGearRef.current.rotation.z = (1 - gp) * -1.45;
      rightGearRef.current.position.y = -0.14 - gp * 0.32;
    }

    if (strobeRef.current && !reducedMotion) {
      const cycle = state.clock.elapsedTime % 1.4;
      const flash = cycle < 0.08 || (cycle > 0.16 && cycle < 0.22);
      strobeRef.current.material.emissiveIntensity = flash ? 4.5 : 0.2;
    }
  });

  return (
    <group>
      {/* Real A380 GLB Airliner normalized to -Z forward */}
      <group position={[0, -0.35, -0.35]} rotation={[0, Math.PI / 2, 0]} scale={0.041}>
        <primitive object={airliner} />
      </group>

      {/* 4 Spinning Engine Swirls + Soft Shader Vapor Contrails */}
      {enginePositions.map(([ex, ey, ez], idx) => (
        <group key={idx} position={[ex, ey, ez]}>
          <group ref={fanRefs[idx]} position={[0, 0, -0.28]}>
            <mesh>
              <circleGeometry args={[0.08, 12]} />
              <meshBasicMaterial color="#0f172a" transparent opacity={0.45} />
            </mesh>
            <mesh position={[0.022, 0.015, -0.005]} rotation={[0, 0, -0.6]}>
              <planeGeometry args={[0.055, 0.014]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>

          <SoftVaporContrail visible={contrailsVisible} />
        </group>
      ))}

      {/* Wingtip Navigation Lights & Tail Strobe */}
      <mesh position={[-3.82, 0.14, 1.32]}>
        <sphereGeometry args={[0.04, 10, 10]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.5} />
      </mesh>
      <mesh position={[3.82, 0.14, 1.32]}>
        <sphereGeometry args={[0.04, 10, 10]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={2.5} />
      </mesh>
      <mesh ref={strobeRef} position={[0, 0.22, 3.45]}>
        <sphereGeometry args={[0.04, 10, 10]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.5} />
      </mesh>

      {/* Retractable Articulated Landing Gear */}
      <group ref={noseGearRef} position={[0, -0.24, -2.55]}>
        <mesh>
          <cylinderGeometry args={[0.032, 0.032, 0.36, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[-0.048, -0.16, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 0.045, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        <mesh position={[0.048, -0.16, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 0.045, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
      </group>

      {[-0.85, 0.85].map((gx, idx) => (
        <group
          key={gx}
          ref={idx === 0 ? leftGearRef : rightGearRef}
          position={[gx, -0.22, 0.35]}
        >
          <mesh>
            <cylinderGeometry args={[0.042, 0.042, 0.42, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.35} />
          </mesh>
          {[-0.1, 0.1].map((wz) => (
            <React.Fragment key={wz}>
              <mesh position={[-0.065, -0.17, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.105, 0.105, 0.055, 16]} />
                <meshStandardMaterial color="#1e293b" roughness={0.85} />
              </mesh>
              <mesh position={[0.065, -0.17, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.105, 0.105, 0.055, 16]} />
                <meshStandardMaterial color="#1e293b" roughness={0.85} />
              </mesh>
            </React.Fragment>
          ))}
        </group>
      ))}
    </group>
  );
}
