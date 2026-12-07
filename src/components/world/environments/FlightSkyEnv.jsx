import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Generates a seamless distant aerial terrain & coastal ocean texture
 */
function createHorizonTerrainTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#184b7a';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const s1 = Math.sin(i * 19.31) * 43758.54;
    const r1 = s1 - Math.floor(s1);
    const s2 = Math.sin(i * 73.17) * 43758.54;
    const r2 = s2 - Math.floor(s2);
    const s3 = Math.sin(i * 41.89) * 43758.54;
    const r3 = s3 - Math.floor(s3);

    const cx = r1 * size;
    const cy = r2 * size;
    const r = 70 + r3 * 120;
    const color =
      i % 2 === 0 ? 'rgba(42, 88, 66, 0.42)' : 'rgba(62, 102, 76, 0.36)';

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = cx + ox;
        const y = cy + oy;
        if (x + r < 0 || x - r > size || y + r < 0 || y - r > size) continue;
        const g = ctx.createRadialGradient(x, y, 8, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(0.6, color.replace(/0\.\d+\)/, '0.16)'));
        g.addColorStop(1, 'rgba(24, 75, 122, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rich Natural Blue Aviation Sky Dome (Deep Cobalt Zenith -> Vibrant Azure -> Sunlit Horizon)
 */
function AviationSkyDome({ planePosRef }) {
  const domeRef = useRef();

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0.38, 0.34, -0.86).normalize() },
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

            // Rich saturated aviation blue sky matching reference videos
            vec3 zenith = vec3(0.035, 0.22, 0.56);
            vec3 midSky = vec3(0.11, 0.43, 0.84);
            vec3 horizon = vec3(0.60, 0.82, 0.98);
            vec3 lower = vec3(0.36, 0.62, 0.88);

            vec3 col = h >= 0.0
              ? mix(horizon, mix(midSky, zenith, smoothstep(0.10, 0.72, h)), smoothstep(0.0, 0.32, h))
              : mix(horizon, lower, smoothstep(0.0, -0.2, h));

            // Natural sun glow & disc
            float sunDot = max(dot(d, uSunDir), 0.0);
            col += vec3(1.0, 0.93, 0.78) * pow(sunDot, 20.0) * 0.45;
            col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9965, 0.9994, sunDot) * 1.15;

            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );

  useFrame(() => {
    if (domeRef.current && planePosRef.current) {
      domeRef.current.position.copy(planePosRef.current);
    }
  });

  return (
    <mesh ref={domeRef} material={skyMat} renderOrder={-10}>
      <sphereGeometry args={[460, 32, 24]} />
    </mesh>
  );
}

/**
 * Raymarched 3D Volumetric Cumulus Cloud Sea (y = 4.0 to y = 22.0)
 * Produces thick, bulbous, cauliflower-like 3D cumulus puffs with sunlit tops
 * and natural blue-gray shadowed undersides.
 */
function RaymarchedCumulusSea({ planePosRef, isCompact }) {
  const meshRef = useRef();

  const cloudMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAltitudeFade: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.38, 0.34, -0.86).normalize() },
        },
        defines: {
          MARCH_STEPS: isCompact ? 18 : 26,
        },
        vertexShader: /* glsl */ `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uAltitudeFade;
          uniform vec3 uSunDir;
          varying vec3 vWorldPos;

          float hash3(vec3 p) {
            p = fract(p * 0.3183099 + 0.1);
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }

          float noise3(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(
                mix(hash3(i + vec3(0, 0, 0)), hash3(i + vec3(1, 0, 0)), f.x),
                mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x),
                f.y
              ),
              mix(
                mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
                mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x),
                f.y
              ),
              f.z
            );
          }

          // Multi-octave 3D FBM + crisp bulbous cauliflower billow shaping
          float cumulusDensity(vec3 p) {
            float hNorm = clamp((p.y - 4.0) / 18.0, 0.0, 1.0);
            float heightMask = smoothstep(0.0, 0.18, hNorm) * smoothstep(1.0, 0.32, hNorm);

            vec3 q = p * 0.052 + vec3(uTime * 0.022, 0.0, uTime * 0.01);
            float n1 = noise3(q);
            float n2 = noise3(q * 2.25 + 4.3);
            float n3 = noise3(q * 4.9 + 9.1);

            float baseFbm = n1 * 0.52 + n2 * 0.32 + n3 * 0.16;
            float billow = smoothstep(0.38, 0.65, baseFbm + heightMask * 0.38 - hNorm * 0.24);
            return billow * heightMask * 1.45;
          }

          void main() {
            if (uAltitudeFade < 0.01) discard;

            vec3 ro = cameraPosition;
            vec3 rd = normalize(vWorldPos - ro);

            // Only march downward rays entering the cloud deck
            if (rd.y >= -0.004) discard;

            float tStart = length(vWorldPos - ro);
            float tBottom = (4.0 - ro.y) / rd.y;
            float maxMarch = min(tBottom - tStart, 95.0);
            if (maxMarch <= 0.5) discard;

            // Horizon aerial perspective fade
            float distFade = 1.0 - smoothstep(150.0, 340.0, tStart);
            if (distFade < 0.01) discard;

            float dt = maxMarch / float(MARCH_STEPS);
            // Screen-space dither removes slice banding
            float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            float t = tStart + dt * dither;

            float transmittance = 1.0;
            vec3 lightAccum = vec3(0.0);

            // Henyey-Greenstein forward scattering phase
            float cosTheta = dot(rd, uSunDir);
            float g = 0.45;
            float phase = (1.0 - g * g) / (4.0 * 3.14159 * pow(1.0 + g * g - 2.0 * g * cosTheta, 1.5));
            float sunBoost = clamp(0.75 + phase * 1.8, 0.75, 1.6);

            vec3 sunColor = vec3(1.0, 1.0, 1.0);
            vec3 shadowColor = vec3(0.55, 0.70, 0.90);

            for (int i = 0; i < MARCH_STEPS; i++) {
              if (transmittance < 0.04) break;
              vec3 pos = ro + rd * t;
              float dens = cumulusDensity(pos);

              if (dens > 0.015) {
                // 2-step directional self-shadowing toward the sun
                float s1 = cumulusDensity(pos + uSunDir * 2.8);
                float s2 = cumulusDensity(pos + uSunDir * 6.5);
                float shadowTerm = exp(-(s1 * 0.9 + s2 * 0.65));

                // Top-of-cloud brightness + deep crevice shadows
                float hNorm = clamp((pos.y - 4.0) / 18.0, 0.0, 1.0);
                float lit = clamp(shadowTerm * (0.55 + hNorm * 0.55), 0.0, 1.0);
                vec3 stepColor = mix(shadowColor, sunColor * sunBoost, lit);

                float stepAlpha = 1.0 - exp(-dens * dt * 0.62);
                lightAccum += transmittance * stepColor * stepAlpha;
                transmittance *= (1.0 - stepAlpha);
              }
              t += dt;
            }

            float cloudAlpha = clamp((1.0 - transmittance) * 1.25 + 0.35, 0.0, 1.0);
            // Blend distant horizon into bright sky-blue horizon haze
            vec3 horizonSky = vec3(0.60, 0.82, 0.98);
            vec3 baseFill = vec3(0.76, 0.86, 0.96);
            vec3 finalCol = mix(baseFill, lightAccum / max(1.0 - transmittance, 0.05), smoothstep(0.02, 0.35, 1.0 - transmittance));
            finalCol = mix(horizonSky, finalCol, distFade);

            gl_FragColor = vec4(finalCol, cloudAlpha * distFade * uAltitudeFade);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [isCompact]
  );

  useFrame((state) => {
    if (!meshRef.current || !planePosRef.current) return;
    const px = planePosRef.current.x;
    const py = planePosRef.current.y;
    const pz = planePosRef.current.z;
    meshRef.current.position.x = px;
    meshRef.current.position.z = pz;
    cloudMat.uniforms.uTime.value = state.clock.elapsedTime;
    cloudMat.uniforms.uAltitudeFade.value = THREE.MathUtils.smoothstep(py, 5.0, 16.0);
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, 22, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={cloudMat}
      renderOrder={2}
    >
      <planeGeometry args={[760, 760, 1, 1]} />
    </mesh>
  );
}

/**
 * Distant Aerial Terrain & Ocean Horizon
 */
function HorizonTerrain({ planePosRef }) {
  const terrainTex = useMemo(() => createHorizonTerrainTexture(), []);
  const meshRef = useRef();

  useFrame(() => {
    if (!meshRef.current || !planePosRef.current) return;
    const px = planePosRef.current.x;
    const pz = planePosRef.current.z;
    meshRef.current.position.x = px;
    meshRef.current.position.z = pz;
    terrainTex.offset.set(px * 0.004, -pz * 0.004);
  });

  return (
    <mesh ref={meshRef} position={[0, -2.2, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[780, 780]} />
      <meshStandardMaterial map={terrainTex} roughness={0.9} metalness={0.05} />
    </mesh>
  );
}

export default function FlightSkyEnv({ planePosRef, isCompact = false }) {
  return (
    <>
      <fog attach="fog" args={['#99cbf6', 170, 440]} />

      <AviationSkyDome planePosRef={planePosRef} />

      {/* Full 360° Bright Sky + Cloud Bounce Environment Map (eliminates dark metallic reflections) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#bae6fd"
          scale={[80, 80, 1]}
          position={[0, 20, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={4.0}
          color="#fff7e2"
          scale={18}
          position={[15, 12, -30]}
        />
        {/* Side horizon fill lightformers so fuselage sides & buildings never reflect black */}
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#d4ecff"
          scale={[90, 24, 1]}
          position={[0, 4, -35]}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#c7e4ff"
          scale={[90, 24, 1]}
          position={[0, 4, 35]}
          rotation={[0, Math.PI, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#cde7ff"
          scale={[90, 24, 1]}
          position={[-35, 4, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#cde7ff"
          scale={[90, 24, 1]}
          position={[35, 4, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        {/* Bright white cloud-bounce from below so aircraft belly stays naturally lit */}
        <Lightformer
          form="rect"
          intensity={2.0}
          color="#f0f7ff"
          scale={[80, 80, 1]}
          position={[0, -18, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Sun + Sky Hemisphere Lighting */}
      <directionalLight
        position={[110, 95, -240]}
        intensity={2.5}
        color="#fff8eb"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <hemisphereLight args={['#cbe7ff', '#8fbbe8', 0.95]} />
      <ambientLight intensity={0.45} color="#e0f2fe" />

      <RaymarchedCumulusSea planePosRef={planePosRef} isCompact={isCompact} />
      <HorizonTerrain planePosRef={planePosRef} />
    </>
  );
}
