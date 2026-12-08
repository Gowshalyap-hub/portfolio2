import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { getNormalQuaternion, latLonToVector3 } from '../../utils/earthTexture';
import { DESTINATIONS } from '../../data/portfolioData';
import GlobeVehicles from './GlobeVehicles';

const EARTH_RADIUS = 2.15;

/**
 * Very Subtle Natural Atmospheric Limb Scattering
 */
function AtmosphereRim({ radius, segments }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {},
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vNormal;
          void main() {
            float rim = 1.0 - clamp(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
            rim = pow(rim, 6.0);
            gl_FragColor = vec4(0.38, 0.74, 1.0, rim * 0.24);
          }
        `,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  return (
    <mesh material={mat}>
      <sphereGeometry args={[radius * 1.02, segments, segments]} />
    </mesh>
  );
}

/**
 * Subtle Clickable Destination Pin on the Globe
 */
function DestinationBeacon({ dest, radius, isActive, onSelect }) {
  const [hovered, setHovered] = useState(false);

  const { position, quaternion } = useMemo(() => {
    const [latStr, lonStr] = dest.coordinates.split(',');
    const lat = parseFloat(latStr) * (latStr.includes('S') ? -1 : 1);
    const lon = parseFloat(lonStr) * (lonStr.includes('W') ? -1 : 1);
    const pos = latLonToVector3(lat, lon, radius);
    return { position: pos, quaternion: getNormalQuaternion(pos) };
  }, [dest.coordinates, radius]);

  return (
    <group
      position={position}
      quaternion={quaternion}
      onClick={(e) => {
        if (e.delta > 5) return; // Ignore drags
        e.stopPropagation();
        if (onSelect) onSelect(dest);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[0.028, 0.052, 20]} />
        <meshBasicMaterial
          color={isActive || hovered ? '#fbbf24' : '#38bdf8'}
          transparent
          opacity={isActive || hovered ? 0.95 : 0.65}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry args={[0.005, 0.005, 0.095, 8]} />
        <meshStandardMaterial
          color={isActive ? '#fbbf24' : '#7dd3fc'}
          emissive={isActive ? '#fbbf24' : '#38bdf8'}
          emissiveIntensity={0.8}
        />
      </mesh>
      <mesh position={[0, 0.11, 0]}>
        <sphereGeometry args={[isActive || hovered ? 0.028 : 0.022, 10, 10]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#fbbf24"
          emissiveIntensity={isActive || hovered ? 1.4 : 0.75}
        />
      </mesh>

      {(hovered || isActive) && (
        <Html distanceFactor={6.5} position={[0, 0.22, 0]} center zIndexRange={[5, 10]}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-sky-200/45 bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md">
            <span className="text-amber-300">{dest.subtitle}</span>
            <span className="ml-1.5 text-sky-200/90">· {dest.title}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Photorealistic Earth + Independent Cloud Layer + Moving 3D Vehicles
 */
function PhotorealisticEarth({
  radius,
  segments,
  reducedMotion,
  selectedTransportId,
  activeDestinationId,
  onSelectDestination,
}) {
  const [dayMap, specMap, normalMap, cloudMap] = useTexture([
    '/textures/earth_atmos_2048.jpg',
    '/textures/earth_specular_2048.jpg',
    '/textures/earth_normal_2048.jpg',
    '/textures/earth_clouds_1024.png',
  ]);

  useMemo(() => {
    dayMap.colorSpace = THREE.SRGBColorSpace;
    [dayMap, specMap, normalMap, cloudMap].forEach((tex) => {
      tex.anisotropy = 4;
    });
    cloudMap.colorSpace = THREE.NoColorSpace;
  }, [dayMap, specMap, normalMap, cloudMap]);

  const globeRef = useRef();
  const cloudsRef = useRef();

  useFrame((_, delta) => {
    if (reducedMotion) return;
    if (globeRef.current) globeRef.current.rotation.y += delta * 0.032;
    if (cloudsRef.current) cloudsRef.current.rotation.y += delta * 0.048;
  });

  return (
    <group>
      {/* Rotating Earth Group: Surface + Geographic Vehicles + Beacons */}
      <group ref={globeRef}>
        <mesh receiveShadow castShadow>
          <sphereGeometry args={[radius, segments, segments]} />
          <meshPhongMaterial
            map={dayMap}
            specularMap={specMap}
            normalMap={normalMap}
            normalScale={new THREE.Vector2(0.7, 0.7)}
            specular={new THREE.Color('#67b7f7')}
            shininess={26}
          />
        </mesh>

        {/* All 6 3D Vehicle Types on Realistic Geographic & Orbital Paths */}
        <GlobeVehicles
          radius={radius}
          selectedTransportId={selectedTransportId}
          reducedMotion={reducedMotion}
        />

        {/* Subtle Destination Pins */}
        {DESTINATIONS.map((dest) => (
          <DestinationBeacon
            key={dest.id}
            dest={dest}
            radius={radius}
            isActive={activeDestinationId === dest.id}
            onSelect={onSelectDestination}
          />
        ))}
      </group>

      {/* Independent Rotating Cloud Sphere */}
      <mesh ref={cloudsRef}>
        <sphereGeometry args={[radius * 1.015, segments, segments]} />
        <meshPhongMaterial
          map={cloudMap}
          alphaMap={cloudMap}
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function EarthLoadingFallback({ radius }) {
  const meshRef = useRef();
  useFrame((_, delta) => {
    if (meshRef.current) meshRef.current.rotation.y += delta * 0.032;
  });
  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[radius, 36, 36]} />
      <meshStandardMaterial color="#1d4ed8" roughness={0.75} metalness={0.1} />
    </mesh>
  );
}

export default function EarthGlobe({
  reducedMotion,
  isTransitioning = false,
  selectedTransportId = 'airplane',
  activeDestinationId,
  onSelectDestination,
}) {
  const { size, camera } = useThree();
  const isCompact = size.width < 768;
  const segments = isCompact ? 48 : 72;

  useEffect(() => {
    // Reset camera position & FOV cleanly whenever EarthGlobe mounts (e.g. Back to Earth)
    const aspect = size.width / Math.max(1, size.height);
    const targetFov = aspect < 0.75 ? 54 : aspect < 1 ? 48 : 42;
    camera.position.set(0, 0.25, isCompact ? 7.6 : 6.1);
    camera.lookAt(0, 0, 0);
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }, [camera, isCompact, size.width, size.height]);

  useFrame((_, delta) => {
    if (isTransitioning && !reducedMotion) {
      // Smoothly dive toward the rotating Earth into the clouds
      camera.position.lerp(new THREE.Vector3(0, 0.15, 2.35), Math.min(1, delta * 3.4));
      camera.lookAt(0, 0, 0);
      camera.fov = THREE.MathUtils.damp(camera.fov, 62, 3.2, delta);
      camera.updateProjectionMatrix();
    }
  });

  return (
    <>
      {/* Realistic Sunlight & Soft Atmospheric Fill */}
      <directionalLight position={[7, 4, 5]} intensity={1.85} color="#fff9f0" castShadow />
      <directionalLight position={[-7, -2, -5]} intensity={1.05} color="#bae6fd" />
      <hemisphereLight args={['#e0f2fe', '#1e3a8a', 0.9]} />
      <ambientLight intensity={1.1} color="#e0f2fe" />

      <group position={[0, isCompact ? 0.12 : -0.05, 0]} rotation={[0.2, -1.15, 0.06]}>
        <Suspense fallback={<EarthLoadingFallback radius={EARTH_RADIUS} />}>
          <PhotorealisticEarth
            radius={EARTH_RADIUS}
            segments={segments}
            reducedMotion={reducedMotion}
            selectedTransportId={selectedTransportId}
            activeDestinationId={activeDestinationId}
            onSelectDestination={onSelectDestination}
          />
        </Suspense>

        <AtmosphereRim radius={EARTH_RADIUS} segments={segments} />
      </group>

      {/* Smooth Mouse Drag, Touch Rotation & Pinch/Wheel Zoom */}
      {!isTransitioning && (
        <OrbitControls
          enableZoom
          enablePan={false}
          enableDamping
          dampingFactor={0.055}
          rotateSpeed={0.55}
          zoomSpeed={0.75}
          minDistance={3.5}
          maxDistance={10.5}
          minPolarAngle={0.18}
          maxPolarAngle={Math.PI - 0.18}
        />
      )}
    </>
  );
}
