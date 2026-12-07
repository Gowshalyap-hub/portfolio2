import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EnvModel } from './CarEnvironmentAssets';

useGLTF.preload('/models/env/Dolphin.glb', '/draco/gltf/');
useGLTF.preload('/models/env/Stork.glb', '/draco/gltf/');
useGLTF.preload('/models/env/Michelle.glb', '/draco/gltf/');
useGLTF.preload('/models/env/readyplayer.me.glb', '/draco/gltf/');
useGLTF.preload('/models/env/Soldier.glb', '/draco/gltf/');

export const SEA_POINTS = [
  new THREE.Vector3(-2, 0, 72),
  new THREE.Vector3(-2, 0, 15), // Docked alongside Departure Island Pier
  new THREE.Vector3(6, 0, -65), // Pulling away from harbour into channel
  new THREE.Vector3(28, 0, -210), // Open sea past Lighthouse Headland
  new THREE.Vector3(-22, 0, -390), // Tropical Coral Archipelago
  new THREE.Vector3(22, 0, -565), // Sea Stacks & Deep Ocean
  new THREE.Vector3(-6, 0, -715), // Harbour Approach Alignment
  new THREE.Vector3(-2, 0, -790), // Docked alongside Destination Island Pier
  new THREE.Vector3(-2, 0, -845),
];

export function createSeaRouteCurve() {
  return new THREE.CatmullRomCurve3(SEA_POINTS, false, 'catmullrom', 0.5);
}

function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function createCloudSpriteTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const puffs = [
    [128, 134, 72, 0.92],
    [82, 140, 54, 0.85],
    [176, 138, 56, 0.86],
    [108, 102, 54, 0.92],
    [150, 106, 50, 0.9],
  ];
  puffs.forEach(([x, y, r, a]) => {
    const g = ctx.createRadialGradient(x, y - 6, r * 0.12, x, y, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.55, `rgba(241, 247, 255, ${a * 0.58})`);
    g.addColorStop(1, 'rgba(241, 247, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function AviationSkyDome() {
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0.45, 0.36, -0.82).normalize() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uSunDir;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = clamp(d.y, -0.2, 1.0);
            vec3 zenith = vec3(0.04, 0.23, 0.58);
            vec3 midSky = vec3(0.14, 0.46, 0.85);
            vec3 horizon = vec3(0.62, 0.82, 0.96);
            vec3 lower = vec3(0.32, 0.58, 0.82);
            vec3 col = h >= 0.0
              ? mix(horizon, mix(midSky, zenith, smoothstep(0.08, 0.68, h)), smoothstep(0.0, 0.28, h))
              : mix(horizon, lower, smoothstep(0.0, -0.2, h));
            float sunDot = max(dot(d, uSunDir), 0.0);
            col += vec3(1.0, 0.93, 0.78) * pow(sunDot, 18.0) * 0.42;
            col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9965, 0.9994, sunDot) * 1.1;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );

  return (
    <mesh position={[0, 0, -380]} renderOrder={-10}>
      <sphereGeometry args={[1250, 48, 32]} />
      <primitive object={skyMat} attach="material" />
    </mesh>
  );
}

/**
 * Photorealistic 6-Octave GLSL Ocean Shader with:
 * - Multi-directional swell displacement + micro-ripple normals
 * - Deep sapphire-navy -> marine azure -> turquoise coastal shallows near islands
 * - Sparkling sun specular glints + Fresnel sky reflections
 * - Dynamic bow foam & continuous V-wake trailing behind the moving ship
 */
function RealisticOceanWater({ shipPosRef, shipHeadingRef, shipSpeedRef }) {
  const matRef = useRef();

  const oceanMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.45, 0.36, -0.82).normalize() },
          uFogColor: { value: new THREE.Color('#9ec9ec') },
          uShipPos: { value: new THREE.Vector3(-2, 0, 15) },
          uShipFwd: { value: new THREE.Vector2(0, -1) },
          uShipSpeed: { value: 0 },
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          varying vec3 vWorldPos;
          varying float vWaveH;

          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            float x = wp.x;
            float z = wp.z;

            float w1 = sin(x * 0.08 + z * 0.06 + uTime * 1.2) * 0.24;
            float w2 = cos(x * 0.14 - z * 0.11 + uTime * 1.65) * 0.15;
            float w3 = sin(x * 0.28 + z * 0.22 - uTime * 2.1) * 0.06;
            float h = w1 + w2 + w3;

            wp.y += h;
            vWorldPos = wp.xyz;
            vWaveH = h;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uSunDir;
          uniform vec3 uFogColor;
          uniform vec3 uShipPos;
          uniform vec2 uShipFwd;
          uniform float uShipSpeed;
          varying vec3 vWorldPos;
          varying float vWaveH;

          float waveHeight(vec2 p, float t) {
            return sin(p.x * 0.08 + p.y * 0.06 + t * 1.2) * 0.24
                 + cos(p.x * 0.14 - p.y * 0.11 + t * 1.65) * 0.15
                 + sin(p.x * 0.28 + p.y * 0.22 - t * 2.1) * 0.06
                 + sin(p.x * 0.85 - p.y * 0.72 + t * 3.1) * 0.032
                 + cos(p.x * 1.65 + p.y * 1.42 - t * 3.8) * 0.016;
          }

          void main() {
            vec2 p = vWorldPos.xz;
            float eps = 0.28;
            float hc = waveHeight(p, uTime);
            float hx = waveHeight(p + vec2(eps, 0.0), uTime);
            float hz = waveHeight(p + vec2(0.0, eps), uTime);
            vec3 N = normalize(vec3(hc - hx, eps * 1.1, hc - hz));

            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = normalize(uSunDir);

            // Deep sapphire-navy -> marine cerulean -> sunlit crests
            vec3 deepCol = vec3(0.018, 0.14, 0.32);
            vec3 midCol = vec3(0.04, 0.30, 0.54);
            vec3 crestCol = vec3(0.09, 0.45, 0.68);
            vec3 baseCol = mix(deepCol, midCol, smoothstep(-0.32, 0.22, vWaveH));
            baseCol = mix(baseCol, crestCol, smoothstep(0.15, 0.44, vWaveH));

            // Shallow turquoise coastal water + shoreline surf foam near islands
            float dDep = length(p - vec2(-66.0, 15.0));
            float dIsl1 = length(p - vec2(66.0, -355.0));
            float dIsl2 = length(p - vec2(-68.0, -475.0));
            float dIsl3 = length(p - vec2(76.0, -565.0));
            float dDest = length(p - vec2(-95.0, -790.0));
            float dCoast = min(min(dDep, dDest), min(dIsl1, min(dIsl2, dIsl3)));
            float shallow = max(
              max(1.0 - smoothstep(46.0, 118.0, dDep), 1.0 - smoothstep(82.0, 195.0, dDest)),
              1.0 - smoothstep(26.0, 64.0, min(dIsl1, min(dIsl2, dIsl3)))
            );
            vec3 turqCol = vec3(0.06, 0.64, 0.76);
            baseCol = mix(baseCol, turqCol, shallow * 0.62);

            // Subtle shoreline surf wave foam
            float surf = sin(dCoast * 0.65 - uTime * 2.4) * 0.5 + 0.5;
            float surfZone = (1.0 - smoothstep(42.0, 62.0, dDep)) +
                             (1.0 - smoothstep(76.0, 108.0, dDest)) +
                             (1.0 - smoothstep(26.0, 38.0, min(dIsl1, min(dIsl2, dIsl3))));
            baseCol = mix(baseCol, vec3(0.92, 0.98, 1.0), clamp(surf * surfZone * 0.32, 0.0, 0.45));

            // Fresnel sky reflection
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.2);
            vec3 skyRefl = vec3(0.45, 0.75, 0.97);
            vec3 col = mix(baseCol, skyRefl, clamp(fresnel * 0.8, 0.0, 0.86));

            // Sparkling sunlight glints
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), 180.0);
            col += vec3(1.0, 0.96, 0.86) * spec * 1.9;

            // Wave-crest whitecap foam
            float crestFoam = smoothstep(0.30, 0.46, vWaveH);
            col = mix(col, vec3(0.92, 0.97, 1.0), crestFoam * 0.35);

            // Dynamic Ship Hull Foam & Continuous Stern V-Wake
            vec2 rel = p - uShipPos.xz;
            vec2 fwd = normalize(uShipFwd);
            vec2 rgt = vec2(-fwd.y, fwd.x);
            float along = dot(rel, fwd);   // +29 at bow, -29 at stern
            float across = abs(dot(rel, rgt));

            float speedNorm = clamp(abs(uShipSpeed) / 14.0, 0.0, 1.0);
            // Bow & hull-side foam
            float hullFoam = (1.0 - smoothstep(4.5, 8.2, across)) *
                             (1.0 - smoothstep(26.0, 34.0, abs(along)));
            // V-wake trailing ONLY behind stern (rawBehind > 0 when along < -18)
            float rawBehind = -along - 18.0;
            float behind = max(0.0, rawBehind);
            float wakeHalfW = 3.2 + behind * 0.19;
            float vArm = exp(-pow((across - wakeHalfW) * 0.48, 2.0));
            float centerWash = exp(-pow(across * 0.32, 2.0)) * 0.65;
            float wakeFade = (1.0 - smoothstep(10.0, 145.0, behind)) * smoothstep(0.0, 6.0, rawBehind);
            float ripple = 0.65 + 0.35 * sin(behind * 0.45 - uTime * 4.5);

            float totalWake = clamp((hullFoam * 0.6 + (vArm + centerWash) * wakeFade * ripple) * speedNorm, 0.0, 0.9);
            col = mix(col, vec3(0.93, 0.98, 1.0), totalWake);

            // Distance atmospheric horizon blend
            float dist = length(cameraPosition - vWorldPos);
            float fogFactor = smoothstep(240.0, 1100.0, dist);
            col = mix(col, uFogColor, fogFactor);

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    []
  );

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    if (shipPosRef?.current) {
      matRef.current.uniforms.uShipPos.value.copy(shipPosRef.current);
    }
    if (shipHeadingRef) {
      const h = shipHeadingRef.current;
      matRef.current.uniforms.uShipFwd.value.set(-Math.sin(h), -Math.cos(h));
    }
    if (shipSpeedRef) {
      matRef.current.uniforms.uShipSpeed.value = shipSpeedRef.current;
    }
  });

  return (
    <mesh position={[0, 0, -380]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[2200, 2200, 190, 190]} />
      <primitive ref={matRef} object={oceanMat} attach="material" />
    </mesh>
  );
}

/**
 * Real Rigged Skeletal-Animated Dolphin (Dolphin.glb) with `Armature|Swim`,
 * natural spine/fluke undulation, occasional varied parabolic leaps & splash spray.
 */
function JumpingDolphin({
  shipPosRef,
  sideOffset = 22,
  zOffset = -12,
  period = 8.4,
  phase = 0,
  scale = 0.44,
}) {
  const { scene, animations } = useGLTF('/models/env/Dolphin.glb', '/draco/gltf/');
  const dolphinRef = useRef();
  const splashOuterRef = useRef();
  const splashInnerRef = useRef();
  const mixerRef = useRef();

  const cloned = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((orig) => {
        if (!orig) return;
        const m = orig.clone();
        const name = (m.name || '').toLowerCase();
        if (name.includes('top')) {
          m.color.set('#5b6b7d');
          m.roughness = 0.22;
          m.metalness = 0.15;
        } else if (name.includes('bottom')) {
          m.color.set('#e2e8f0');
          m.roughness = 0.28;
          m.metalness = 0.08;
        }
        if (Array.isArray(child.material)) {
          child.material[child.material.indexOf(orig)] = m;
        } else {
          child.material = m;
        }
      });
    });
    return c;
  }, [scene]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    const swimClip = animations[0];
    if (swimClip) {
      const action = mixer.clipAction(swimClip);
      action.timeScale = 1.35;
      action.time = phase % swimClip.duration;
      action.play();
    }
    return () => mixer.stopAllAction();
  }, [cloned, animations, phase]);

  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (mixerRef.current) mixerRef.current.update(delta);

    const t = clock.getElapsedTime() + phase;
    const cycle = (t % period) / period;
    const basePos = shipPosRef?.current || new THREE.Vector3(0, 0, 0);

    if (dolphinRef.current) {
      const wx = basePos.x + sideOffset + Math.sin(t * 0.65) * 2.6;
      const wz = basePos.z + zOffset + Math.cos(t * 0.45) * 4.5;

      if (cycle < 0.28) {
        // Parabolic leap out of the ocean
        const u = cycle / 0.28;
        const jumpY = Math.sin(u * Math.PI) * 3.8 - 0.55;
        const pitch = Math.cos(u * Math.PI) * 0.88;
        dolphinRef.current.position.set(wx, jumpY, wz);
        dolphinRef.current.rotation.set(pitch, Math.PI, 0);

        const isSplash = u < 0.24 || u > 0.76;
        if (splashOuterRef.current && splashInnerRef.current) {
          splashOuterRef.current.visible = isSplash;
          splashInnerRef.current.visible = isSplash;
          if (isSplash) {
            const p = u < 0.24 ? u / 0.24 : (u - 0.76) / 0.24;
            const s1 = 0.7 + p * 2.4;
            const s2 = 0.4 + p * 1.4;
            splashOuterRef.current.position.set(wx, 0.2, wz);
            splashOuterRef.current.scale.set(s1, s1, 1);
            splashInnerRef.current.position.set(wx, 0.24, wz);
            splashInnerRef.current.scale.set(s2, s2, 1);
          }
        }
      } else if (cycle < 0.72) {
        // Swimming gracefully beside the ship just breaking the surface
        const swimY = -0.35 + Math.sin(t * 2.8) * 0.28;
        dolphinRef.current.position.set(wx, swimY, wz);
        dolphinRef.current.rotation.set(Math.cos(t * 2.8) * 0.16, Math.PI, 0);
        if (splashOuterRef.current) splashOuterRef.current.visible = false;
        if (splashInnerRef.current) splashInnerRef.current.visible = false;
      } else {
        // Diving deeper underwater before next leap
        const diveU = (cycle - 0.72) / 0.28;
        const diveY = -0.5 - Math.sin(diveU * Math.PI) * 2.2;
        dolphinRef.current.position.set(wx, diveY, wz);
        dolphinRef.current.rotation.set(-Math.cos(diveU * Math.PI) * 0.35, Math.PI, 0);
        if (splashOuterRef.current) splashOuterRef.current.visible = false;
        if (splashInnerRef.current) splashInnerRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      <group ref={dolphinRef}>
        <primitive object={cloned} scale={scale} />
      </group>

      {/* Multi-Ring Water Splash Spray */}
      <mesh ref={splashOuterRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.8, 1.55, 22]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.65} depthWrite={false} />
      </mesh>
      <mesh ref={splashInnerRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.25, 0.75, 18]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.82} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Animated Wing-Flapping Seabird using Stork.glb morph-target flight clip
 */
function AnimatedSeabird({ center = [0, 24, -180], radius = 48, speed = 0.28, phase = 0 }) {
  const { scene, animations } = useGLTF('/models/env/Stork.glb', '/draco/gltf/');
  const birdRef = useRef();
  const mixerRef = useRef();

  const cloned = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((child) => {
      if (child.isMesh) child.castShadow = true;
    });
    return c;
  }, [scene]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    if (animations[0]) {
      const action = mixer.clipAction(animations[0]);
      action.timeScale = 1.15;
      action.time = phase % animations[0].duration;
      action.play();
    }
    return () => mixer.stopAllAction();
  }, [cloned, animations, phase]);

  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (mixerRef.current) mixerRef.current.update(delta);

    if (birdRef.current) {
      const a = clock.getElapsedTime() * speed + phase;
      const x = center[0] + Math.cos(a) * radius;
      const z = center[2] + Math.sin(a) * radius;
      const y = center[1] + Math.sin(a * 2.0) * 2.5;
      birdRef.current.position.set(x, y, z);
      // Face tangent direction
      birdRef.current.rotation.y = -a;
    }
  });

  return (
    <group ref={birdRef}>
      <primitive object={cloned} scale={0.025} />
    </group>
  );
}

/**
 * Rigged Civilian Harbour Passenger (Michelle.glb & readyplayer.me.glb)
 * with varied outfit tints, body proportions & optional rolling luggage.
 */
function HarbourHuman({
  model = 'michelle',
  position = [0, 2.5, 0],
  rotation = [0, 0, 0],
  walking = false,
  zSpan = 16,
  phase = 0,
  heightScale = 1.0,
  widthScale = 1.0,
  outfitTint = null,
  withLuggage = false,
  luggageColor = '#1e3a8a',
}) {
  const modelPath =
    model === 'rpm' ? '/models/env/readyplayer.me.glb' : '/models/env/Michelle.glb';
  const { scene } = useGLTF(modelPath, '/draco/gltf/');
  const { animations: mixamoClips } = useGLTF('/models/env/Soldier.glb', '/draco/gltf/');

  const rootRef = useRef();
  const mixerRef = useRef();
  const zRef = useRef(0);
  const dirRef = useRef(1);

  const { cloned, normScale, groundY } = useMemo(() => {
    const c = cloneSkinned(scene);
    const tintCol = outfitTint ? new THREE.Color(outfitTint) : null;
    c.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
      if (tintCol && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((orig, idx) => {
          if (!orig) return;
          const mName = (orig.name || '').toLowerCase();
          if (
            mName.includes('skin') ||
            mName.includes('head') ||
            mName.includes('eye') ||
            mName.includes('teeth') ||
            mName.includes('hair')
          ) {
            return;
          }
          const clonedMat = orig.clone();
          clonedMat.color.lerp(tintCol, 0.45);
          if (Array.isArray(child.material)) child.material[idx] = clonedMat;
          else child.material = clonedMat;
        });
      }
    });
    c.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    box.getSize(size);
    const sc = (1.72 * heightScale) / Math.max(size.y, 0.01);
    return { cloned: c, normScale: sc, groundY: -box.min.y * sc };
  }, [scene, heightScale, outfitTint]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    const baseClip =
      mixamoClips.find((a) => a.name === (walking ? 'Walk' : 'Idle')) || mixamoClips[0];
    if (baseClip) {
      let clip = baseClip;
      if (model === 'rpm') {
        clip = baseClip.clone();
        clip.tracks = clip.tracks.map((tr) => {
          const tc = tr.clone();
          tc.name = tc.name.replace('mixamorig:', '');
          return tc;
        });
      }
      const action = mixer.clipAction(clip);
      action.time = phase % clip.duration;
      action.play();
    }
    return () => mixer.stopAllAction();
  }, [cloned, mixamoClips, walking, model, phase]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (mixerRef.current) mixerRef.current.update(delta);
    if (walking && rootRef.current) {
      zRef.current += dirRef.current * 1.35 * delta;
      if (zRef.current > zSpan) dirRef.current = -1;
      if (zRef.current < -zSpan) dirRef.current = 1;
      rootRef.current.position.set(position[0], position[1], position[2] + zRef.current);
      rootRef.current.rotation.y = dirRef.current > 0 ? 0 : Math.PI;
    }
  });

  return (
    <group ref={rootRef} position={position} rotation={rotation}>
      <primitive
        object={cloned}
        scale={[normScale * widthScale, normScale, normScale * widthScale]}
        position={[0, groundY, 0]}
      />
      {withLuggage && (
        <group position={[0.42, 0, 0.12]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <boxGeometry args={[0.38, 0.56, 0.24]} />
            <meshStandardMaterial color={luggageColor} roughness={0.45} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.72, -0.06]}>
            <boxGeometry args={[0.16, 0.28, 0.04]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Detailed Operational Coastal Lighthouse on Rocky Elevation:
 * - Stone masonry plinth, tapered painted tower, arched entrance & stairwell windows
 * - Corbelled observation gallery balcony + steel railing
 * - Multi-pane glass lantern room, glowing rotating Fresnel lens, twin volumetric sweep beams & cupola
 */
function RealisticLighthouse({ position = [0, 0, 0] }) {
  const beamRef = useRef();

  useFrame((_, rawDelta) => {
    if (beamRef.current) {
      beamRef.current.rotation.y += Math.min(rawDelta, 0.05) * 0.95;
    }
  });

  return (
    <group position={position}>
      {/* Natural Rocky Coastal Promontory Cluster */}
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[4.6, 5.8, 3.0, 8]} />
        <meshStandardMaterial color="#68635c" roughness={0.94} />
      </mesh>
      <EnvModel assetKey="rock4" targetHeight={4.6} position={[-4.5, 0.2, 3.0]} />
      <EnvModel assetKey="rockMoss2" targetHeight={4.2} position={[4.2, 0.2, -2.8]} />
      <EnvModel assetKey="rock4" targetHeight={3.6} position={[-3.2, 0.2, -3.6]} />
      <EnvModel assetKey="bush1" targetHeight={2.0} position={[-3.6, 2.2, -2.5]} />

      {/* Lighthouse Architectural Tower (starts on promontory top y = 2.8m) */}
      <group position={[0, 2.8, 0]}>
        {/* Octagonal Stone Masonry Plinth */}
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.9, 3.3, 2.4, 8]} />
          <meshStandardMaterial color="#78716c" roughness={0.88} />
        </mesh>
        {/* Arched Entrance Door & Stone Steps */}
        <mesh position={[0, 0.95, 2.85]}>
          <boxGeometry args={[1.1, 1.8, 0.35]} />
          <meshStandardMaterial color="#451a03" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.15, 3.4]}>
          <boxGeometry args={[1.8, 0.3, 1.1]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.85} />
        </mesh>

        {/* Tapered Painted Tower Shaft (White & Crimson Maritime Bands) */}
        <mesh position={[0, 7.4, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.0, 2.7, 10.2, 20]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.48} />
        </mesh>
        <mesh position={[0, 6.2, 0]}>
          <cylinderGeometry args={[2.32, 2.48, 2.6, 20]} />
          <meshStandardMaterial color="#dc2626" roughness={0.48} />
        </mesh>
        <mesh position={[0, 10.8, 0]}>
          <cylinderGeometry args={[2.04, 2.15, 2.2, 20]} />
          <meshStandardMaterial color="#dc2626" roughness={0.48} />
        </mesh>

        {/* Recessed Stairwell Windows */}
        {[4.5, 8.2, 11.4].map((wy, i) => (
          <mesh key={i} position={[0, wy, 2.35 - i * 0.15]}>
            <boxGeometry args={[0.55, 0.95, 0.25]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.3} />
          </mesh>
        ))}

        {/* Corbelled Observation Gallery Balcony & Perimeter Railing */}
        <mesh position={[0, 12.6, 0]} castShadow>
          <cylinderGeometry args={[2.85, 2.15, 0.65, 20]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 13.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.75, 0.06, 8, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.28} />
        </mesh>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 2.75, 13.3, Math.sin(a) * 2.75]}>
              <cylinderGeometry args={[0.04, 0.04, 0.9, 6]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.3} />
            </mesh>
          );
        })}

        {/* Multi-Pane Glass Lantern Room & Mullions */}
        <mesh position={[0, 14.1, 0]}>
          <cylinderGeometry args={[1.85, 1.85, 2.3, 16]} />
          <meshPhysicalMaterial
            color="#bae6fd"
            transparent
            opacity={0.42}
            roughness={0.06}
            metalness={0.15}
          />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 1.88, 14.1, Math.sin(a) * 1.88]}>
              <boxGeometry args={[0.1, 2.35, 0.1]} />
              <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.35} />
            </mesh>
          );
        })}

        {/* Glowing Fresnel Lens & Rotating Twin Sweep Beams */}
        <mesh position={[0, 14.1, 0]}>
          <sphereGeometry args={[0.85, 14, 14]} />
          <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={3.2} />
        </mesh>
        <group ref={beamRef} position={[0, 14.1, 0]}>
          <mesh position={[14, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[3.4, 28, 18, 1, true]} />
            <meshBasicMaterial
              color="#fef08a"
              transparent
              opacity={0.07}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[-14, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[3.4, 28, 18, 1, true]} />
            <meshBasicMaterial
              color="#fef08a"
              transparent
              opacity={0.07}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        {/* Domed Copper/Slate Cupola Roof & Finial */}
        <mesh position={[0, 15.3, 0]} castShadow>
          <sphereGeometry args={[1.95, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.32} />
        </mesh>
        <mesh position={[0, 17.5, 0]}>
          <cylinderGeometry args={[0.04, 0.08, 1.4, 8]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Complete Island Harbour & Resort Complex:
 * - Departure Island: complete port, marina, lighthouse, town & passengers
 * - Destination Island: huge inhabited tropical island with layered mountains, coves,
 *   resort town, cafes, marina, realistic lighthouse & 20+ varied rigged human characters!
 */
function CompleteIslandHarbour({ zCenter = 15, isDestination = false }) {
  const destMountainGeo = useMemo(
    () => (isDestination ? buildNaturalIslandGeo(118, 38, 7.3) : null),
    [isDestination]
  );

  const destinationCrowd = useMemo(
    () => [
      // Cruise Pier Waiting & Walking Passengers with Luggage
      { model: 'michelle', pos: [2.8, 2.5, -18], rotY: Math.PI / 2, phase: 0.2, h: 0.98, w: 0.98, tint: '#0284c7', luggage: true, lugCol: '#1e3a8a' },
      { model: 'rpm', pos: [2.4, 2.5, -16.8], rotY: Math.PI / 1.5, phase: 1.4, h: 1.04, w: 1.02, tint: '#f59e0b' },
      { model: 'michelle', pos: [2.6, 2.5, -6], rotY: Math.PI / 2, phase: 2.1, h: 0.95, w: 0.95, tint: '#ec4899', luggage: true, lugCol: '#be123c' },
      { model: 'rpm', pos: [3.1, 2.5, 4], rotY: Math.PI / 2.2, phase: 0.8, h: 1.02, w: 1.0, tint: '#10b981', luggage: true, lugCol: '#0f766e' },
      { model: 'michelle', pos: [2.2, 2.5, 14], rotY: Math.PI / 2.6, phase: 1.9, h: 1.0, w: 0.96, tint: '#8b5cf6' },
      { model: 'rpm', pos: [2.9, 2.5, 22], rotY: Math.PI / 1.8, phase: 3.1, h: 1.05, w: 1.04, tint: '#0ea5e9' },
      // Pier Walking Tourists
      { model: 'michelle', pos: [-1.2, 2.5, 0], walking: true, zSpan: 28, phase: 0.5, h: 0.97, w: 0.96, tint: '#f97316', luggage: true, lugCol: '#b45309' },
      { model: 'rpm', pos: [0.8, 2.5, -10], walking: true, zSpan: 24, phase: 2.4, h: 1.03, w: 1.02, tint: '#14b8a6' },
      { model: 'michelle', pos: [-3.5, 2.5, 8], walking: true, zSpan: 22, phase: 1.3, h: 1.01, w: 0.98, tint: '#eab308' },
      // Terminal & Conversing Groups on Pier / Promenade
      { model: 'rpm', pos: [-3.8, 2.5, -24], rotY: 0.4, phase: 0.7, h: 1.02, w: 1.0, tint: '#1d4ed8' },
      { model: 'michelle', pos: [-2.9, 2.5, -23.3], rotY: -2.6, phase: 1.6, h: 0.96, w: 0.96, tint: '#e11d48' },
      { model: 'rpm', pos: [-29, 1.7, -14], rotY: 0.8, phase: 2.2, h: 1.04, w: 1.04, tint: '#6366f1' },
      { model: 'michelle', pos: [-28.1, 1.7, -13.2], rotY: -2.2, phase: 0.9, h: 0.97, w: 0.95, tint: '#059669' },
      // Waterfront Cafe & Promenade Tourists
      { model: 'michelle', pos: [-34, 1.7, 29], rotY: 1.2, phase: 1.1, h: 0.99, w: 0.98, tint: '#d97706' },
      { model: 'rpm', pos: [-33.2, 1.7, 30.2], rotY: -1.8, phase: 2.7, h: 1.03, w: 1.01, tint: '#2563eb' },
      { model: 'michelle', pos: [-31, 1.7, 6], walking: true, zSpan: 26, phase: 1.7, h: 0.96, w: 0.95, tint: '#db2777' },
      { model: 'rpm', pos: [-31.8, 1.7, -12], walking: true, zSpan: 24, phase: 0.4, h: 1.02, w: 1.03, tint: '#0d9488' },
      // Marina Boat Crew & Visitors
      { model: 'rpm', pos: [-24, 1.25, 48], rotY: 0.5, phase: 1.5, h: 1.01, w: 1.0, tint: '#ea580c' },
      { model: 'michelle', pos: [-21, 1.25, 47.4], rotY: -2.4, phase: 2.8, h: 0.98, w: 0.96, tint: '#0284c7' },
    ],
    []
  );

  return (
    <group position={[0, 0, zCenter]}>
      {/* Massive Inhabited Destination Island Mountain Backdrop (kept west of x = -38 so pier & ship berth stay in deep water!) */}
      {isDestination && destMountainGeo && (
        <mesh position={[-168, -0.4, -12]} geometry={destMountainGeo} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.92} metalness={0.02} />
        </mesh>
      )}

      {/* Main Island Harbourfront & Coastal Town Terrace (east edge ends at x = -23, leaving pier x=-17 & ship x=-2 in water) */}
      <group position={[-80, 0, 0]}>
        <mesh position={[0, 0.45, 0]} receiveShadow>
          <cylinderGeometry args={[52, 57, 2.2, 36]} />
          <meshStandardMaterial color="#e5cfa0" roughness={0.92} />
        </mesh>
        <mesh position={[-4, 0.65, 0]} receiveShadow>
          <cylinderGeometry args={[46, 49, 2.1, 36]} />
          <meshStandardMaterial color="#4e7a42" roughness={0.92} />
        </mesh>
        {/* Coastal Road & Promenade */}
        <mesh position={[39, 1.75, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8.5, isDestination ? 116 : 92]} />
          <meshStandardMaterial color="#475569" roughness={0.86} />
        </mesh>

        {/* Harbour Terminal, Resorts, Restaurants & Town Buildings */}
        <EnvModel assetKey="building1Large" targetHeight={20} position={[26, 1.7, -14]} rotation={[0, Math.PI / 2, 0]} />
        <EnvModel assetKey="story3Balcony" targetHeight={15} position={[26, 1.7, 14]} rotation={[0, Math.PI / 2, 0]} />
        <EnvModel assetKey="story2Sign" targetHeight={11} position={[28, 1.7, 32]} rotation={[0, Math.PI / 2, 0]} />
        <EnvModel assetKey="tableRound" targetHeight={0.9} position={[34, 1.7, 30]} />
        <EnvModel assetKey="chair1" targetHeight={0.9} position={[35, 1.7, 30]} />

        {isDestination && (
          <>
            <EnvModel assetKey="building2Large" targetHeight={26} position={[6, 1.7, -28]} rotation={[0, Math.PI / 2, 0]} />
            <EnvModel assetKey="building3Big" targetHeight={23} position={[8, 1.7, 6]} rotation={[0, Math.PI / 2, 0]} />
            <EnvModel assetKey="story4Wide" targetHeight={19} position={[4, 1.7, 36]} rotation={[0, Math.PI / 2, 0]} />
            <EnvModel assetKey="story2Columns" targetHeight={12} position={[26, 1.7, -38]} rotation={[0, Math.PI / 2, 0]} />
            <EnvModel assetKey="story1Sign" targetHeight={7.5} position={[28, 1.7, 46]} rotation={[0, Math.PI / 2, 0]} />
            <EnvModel assetKey="tableRound" targetHeight={0.9} position={[34, 1.7, 26]} />
            <EnvModel assetKey="chair1" targetHeight={0.9} position={[35, 1.7, 26]} />
            <EnvModel assetKey="flowers" targetHeight={1.0} position={[35, 1.7, -4]} />
            <EnvModel assetKey="flowers" targetHeight={1.0} position={[35, 1.7, 16]} />
            <EnvModel assetKey="commonTree1" targetHeight={10.0} position={[16, 1.7, -46]} />
            <EnvModel assetKey="birchTree1" targetHeight={9.5} position={[18, 1.7, 22]} />
          </>
        )}

        {/* Tropical Palms & Coastal Rocks */}
        {[
          [34, 1.7, -26],
          [34, 1.7, 4],
          [34, 1.7, 24],
          [18, 1.7, -38],
          [18, 1.7, 38],
          [-4, 1.7, -18],
          [-6, 1.7, 18],
        ].map((p, idx) => (
          <EnvModel key={idx} assetKey="palmTree1" targetHeight={10.5} position={p} rotation={[0, idx * 1.1, 0]} />
        ))}
        <EnvModel assetKey="rock4" targetHeight={4.2} position={[48, 0.8, -42]} />
        <EnvModel assetKey="rockMoss2" targetHeight={3.8} position={[46, 0.8, 42]} />

        {/* Realistic Operational Coastal Lighthouse on Rocky Promontory */}
        <RealisticLighthouse position={[44, 0.4, isDestination ? -64 : -50]} />
      </group>

      {/* Cruise Docking Pier (parallel to ship at x = -17) */}
      <group position={[-17, 0, 0]}>
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[14, 2.6, isDestination ? 88 : 78]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
        </mesh>
        {[-34, -20, -6, 8, 22, 34].map((z, i) => (
          <mesh key={i} position={[6.2, 2.7, z]} castShadow>
            <cylinderGeometry args={[0.3, 0.35, 0.65, 10]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
        <EnvModel assetKey="streetlightDouble" targetHeight={6.2} position={[-4, 2.5, -24]} />
        <EnvModel assetKey="streetlightDouble" targetHeight={6.2} position={[-4, 2.5, 0]} />
        <EnvModel assetKey="streetlightDouble" targetHeight={6.2} position={[-4, 2.5, 24]} />
        <EnvModel assetKey="bench1" targetHeight={1.0} position={[-2, 2.5, -12]} rotation={[0, Math.PI / 2, 0]} />
        <EnvModel assetKey="bench1" targetHeight={1.0} position={[-2, 2.5, 12]} rotation={[0, Math.PI / 2, 0]} />

        {!isDestination && (
          <>
            <HarbourHuman model="michelle" position={[2.5, 2.5, -10]} rotation={[0, Math.PI / 2, 0]} phase={0.4} withLuggage />
            <HarbourHuman model="rpm" position={[2.2, 2.5, 10]} rotation={[0, Math.PI / 2, 0]} phase={1.7} />
            <HarbourHuman model="michelle" position={[0, 2.5, 0]} walking zSpan={22} phase={0.8} />
          </>
        )}
      </group>

      {/* Busy Populated Destination Harbour Crowd (19 distinct rigged humans!) */}
      {isDestination &&
        destinationCrowd.map((h, idx) => (
          <HarbourHuman
            key={idx}
            model={h.model}
            position={[
              h.pos[0] > -10 ? -17 + h.pos[0] : h.pos[0],
              h.pos[1],
              h.pos[2],
            ]}
            rotation={[0, h.rotY || 0, 0]}
            walking={!!h.walking}
            zSpan={h.zSpan || 16}
            phase={h.phase}
            heightScale={h.h}
            widthScale={h.w}
            outfitTint={h.tint}
            withLuggage={!!h.luggage}
            luggageColor={h.lugCol || '#1e3a8a'}
          />
        ))}

      {/* Marina Finger Piers with Moored Boats & Yachts */}
      <group position={[-26, 0, 48]}>
        <mesh position={[0, 0.7, 0]} castShadow>
          <boxGeometry args={[18, 1.2, 3.2]} />
          <meshStandardMaterial color="#a8a29e" roughness={0.85} />
        </mesh>
        <EnvModel assetKey="boat" targetHeight={3.8} position={[2, -0.2, 5.5]} rotation={[0, 0.2, 0]} />
        <EnvModel assetKey="boatSail" targetHeight={9.5} position={[8, -0.2, -5.5]} rotation={[0, -0.3, 0]} />
        {isDestination && (
          <>
            <EnvModel assetKey="boat" targetHeight={4.0} position={[12, -0.2, 6.0]} rotation={[0, -0.25, 0]} />
            <EnvModel assetKey="boatSail" targetHeight={10.2} position={[16, -0.2, -6.5]} rotation={[0, 0.4, 0]} />
          </>
        )}
      </group>
    </group>
  );
}

/**
 * Builds a realistic displaced tropical island BufferGeometry with irregular rocky
 * coastline, sandy beaches, rocky cliffs & lush green ridged hills.
 */
function buildNaturalIslandGeo(radius = 36, peakHeight = 14, seed = 1) {
  const geo = new THREE.PlaneGeometry(radius * 2.4, radius * 2.4, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color('#e2cca0');
  const cRock = new THREE.Color('#6e685f');
  const cGrass = new THREE.Color('#4a763f');
  const cPeak = new THREE.Color('#325830');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    // Modulate coastline radius organically for coves & headlands
    const coastR =
      radius *
      (0.84 +
        0.14 * Math.sin(angle * 3.0 + seed) +
        0.09 * Math.cos(angle * 5.0 - seed * 1.7));
    const d = Math.hypot(x, z);
    const normD = d / Math.max(coastR, 1);

    let y = -2.0;
    if (normD < 1.15) {
      const falloff = Math.max(0, 1 - normD / 1.15);
      const ridge =
        (1 - Math.abs(Math.sin(x * 0.08 + seed))) * 0.55 +
        (1 - Math.abs(Math.cos(z * 0.09 - seed))) * 0.45;
      y = -1.2 + Math.pow(falloff, 1.35) * (peakHeight * (0.62 + ridge * 0.55) + 2.5);
    }
    pos.setY(i, y);

    if (y < 1.65) {
      tmp.copy(cSand);
    } else if (y > peakHeight * 0.72) {
      tmp.copy(cPeak).lerp(cRock, 0.35);
    } else if (normD > 0.72 && Math.sin(angle * 4 + seed) > 0.2) {
      tmp.copy(cRock);
    } else {
      tmp.copy(cGrass).lerp(cPeak, Math.min(1, y / peakHeight));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tropical Mid-Voyage Island with Displaced Coastline, Beaches, Palms & Cliffs
 */
function TropicalIsland({ position, radius = 34, height = 13, rotY = 0, seed = 1 }) {
  const islandGeo = useMemo(
    () => buildNaturalIslandGeo(radius, height, seed),
    [radius, height, seed]
  );

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh geometry={islandGeo} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.91} metalness={0.02} />
      </mesh>
      <EnvModel assetKey="palmTree1" targetHeight={11.5} position={[-radius * 0.32, 2.2, 5]} rotation={[0, 0.4, 0]} />
      <EnvModel assetKey="palmTree1" targetHeight={9.8} position={[radius * 0.28, 2.0, -6]} rotation={[0, 1.7, 0]} />
      <EnvModel assetKey="commonTree1" targetHeight={9.5} position={[-2, height * 0.55, -2]} rotation={[0, 0.9, 0]} />
      <EnvModel assetKey="bush1" targetHeight={2.0} position={[-8, 2.5, 8]} />
      <EnvModel assetKey="house1" targetHeight={7.0} position={[8, 1.6, 12]} rotation={[0, 0.6, 0]} />
      <EnvModel assetKey="rock4" targetHeight={3.8} position={[radius * 0.58, 0.6, 6]} />
      <EnvModel assetKey="rockMoss2" targetHeight={3.2} position={[-radius * 0.52, 0.8, -8]} />
    </group>
  );
}

function HighClouds() {
  const groupRef = useRef();
  const cloudTex = useMemo(() => createCloudSpriteTexture(), []);
  const clouds = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 28; i++) {
      arr.push({
        pos: [
          (hash01(i * 1.9 + 5) - 0.5) * 1050,
          145 + hash01(i * 3.7 + 9) * 55,
          80 - i * 38 + (hash01(i * 5.1) - 0.5) * 45,
        ],
        scale: [95 + hash01(i * 2.3) * 80, 46 + hash01(i * 4.1) * 24, 1],
      });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.position.x = (groupRef.current.position.x + delta * 0.8) % 120;
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c, idx) => (
        <sprite key={idx} position={c.pos} scale={c.scale}>
          <spriteMaterial map={cloudTex} transparent opacity={0.78} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/**
 * Complete Realistic Ocean, Marine Wildlife, Departure Island & Destination Island World
 */
export default function OceanShipEnv({ shipPosRef, shipHeadingRef, shipSpeedRef }) {
  return (
    <group>
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#fff9eb"
          scale={[32, 12, 1]}
          position={[20, 26, 15]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#5ca7f2"
          scale={[45, 22, 1]}
          position={[0, 35, -35]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#1a75b8"
          scale={[50, 12, 1]}
          position={[0, -10, 0]}
          target={[0, 0, 0]}
        />
      </Environment>

      <AviationSkyDome />
      <HighClouds />

      <hemisphereLight args={['#a4d6ff', '#165a8a', 1.25]} />
      <directionalLight
        position={[90, 120, 40]}
        intensity={2.6}
        color="#fff6e3"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-near={10}
        shadow-camera-far={540}
        shadow-camera-left={-220}
        shadow-camera-right={220}
        shadow-camera-top={220}
        shadow-camera-bottom={-220}
      />
      <directionalLight position={[-60, 45, -240]} intensity={0.8} color="#b8dcff" />

      <RealisticOceanWater
        shipPosRef={shipPosRef}
        shipHeadingRef={shipHeadingRef}
        shipSpeedRef={shipSpeedRef}
      />

      {/* Zone 1: Complete Departure Island Harbour */}
      <CompleteIslandHarbour zCenter={15} />

      {/* Zone 3: Tropical Coral Archipelago */}
      <TropicalIsland position={[66, 0, -355]} radius={32} height={11} rotY={0.4} />
      <TropicalIsland position={[-68, 0, -475]} radius={30} height={10} rotY={1.6} />
      <TropicalIsland position={[76, 0, -565]} radius={36} height={13} rotY={2.5} />

      {/* Zone 4: Rocky Sea Stacks */}
      <group position={[-52, 0, -650]}>
        <mesh position={[0, 8, 0]} castShadow>
          <dodecahedronGeometry args={[15, 1]} />
          <meshStandardMaterial color="#68635c" roughness={0.94} />
        </mesh>
        <mesh position={[-18, 5, 16]} castShadow>
          <dodecahedronGeometry args={[10, 1]} />
          <meshStandardMaterial color="#57534e" roughness={0.94} />
        </mesh>
      </group>

      {/* Distant Yachts & Sailboats */}
      <EnvModel assetKey="boatSail" targetHeight={10} position={[44, -0.2, -165]} rotation={[0, 0.4, 0]} />
      <EnvModel assetKey="boatSail" targetHeight={9} position={[-42, -0.2, -310]} rotation={[0, -0.5, 0]} />
      <EnvModel assetKey="boat" targetHeight={4.2} position={[46, -0.2, -620]} rotation={[0, 0.9, 0]} />

      {/* Marine Wildlife: Rigged Dolphin.glb Pods & Wing-Flapping Seabirds */}
      <JumpingDolphin shipPosRef={shipPosRef} sideOffset={21} zOffset={-14} period={7.4} phase={0.4} scale={0.44} />
      <JumpingDolphin shipPosRef={shipPosRef} sideOffset={25} zOffset={-22} period={9.1} phase={2.1} scale={0.4} />
      <JumpingDolphin shipPosRef={shipPosRef} sideOffset={-22} zOffset={-10} period={10.6} phase={4.3} scale={0.45} />
      <JumpingDolphin shipPosRef={shipPosRef} sideOffset={-27} zOffset={-20} period={12.2} phase={6.0} scale={0.38} />

      <AnimatedSeabird center={[-25, 22, -40]} radius={45} speed={0.28} phase={0.2} />
      <AnimatedSeabird center={[15, 26, -240]} radius={55} speed={0.24} phase={2.1} />
      <AnimatedSeabird center={[-10, 24, -460]} radius={50} speed={0.26} phase={4.0} />
      <AnimatedSeabird center={[-25, 23, -760]} radius={48} speed={0.25} phase={1.2} />

      {/* Fake destination harbour removed — ship sails directly into About island harbour */}
    </group>
  );
}
