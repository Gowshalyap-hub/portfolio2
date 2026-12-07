import React, { useCallback, useRef, useState } from 'react';
import * as THREE from 'three';
import NativeWorldViewport from './NativeWorldViewport';

/**
 * Isolated Step 2 Engine Verification Route (?engine-test=1 or #engine-test).
 * Verifies WebGPURenderer + WebGL2 fallback, Rapier 3D physics, camera-controls,
 * GSAP camera transitions, GLB loading via Resources, Howler Audio, and disposal.
 */
export default function EngineTestPage() {
  const forceWebGL =
    typeof window !== 'undefined' &&
    window.location.search.includes('force-webgl=1');

  const engineRef = useRef(null);
  const [mounted, setMounted] = useState(true);
  const [status, setStatus] = useState({
    backend: 'initializing...',
    physicsReady: false,
    physicsSteps: 0,
    sphereY: '—',
    glbLoaded: false,
    fallbackLoaded: false,
    ktx2Ready: false,
    audioMuted: false,
    viewportSize: '—',
    cameraFlying: false,
    disposalCount: 0,
  });

  const worldFactory = useCallback(async (engine, root) => {
    // Lighting
    const ambient = new THREE.AmbientLight('#dbeafe', 0.65);
    const dir = new THREE.DirectionalLight('#fffbeb', 2.2);
    dir.position.set(14, 22, 12);
    dir.castShadow = true;
    root.add(ambient, dir);

    // Visual Ground Plane + Grid
    const groundGeo = new THREE.PlaneGeometry(32, 32);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.78,
      metalness: 0.12,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    root.add(groundMesh);

    const grid = new THREE.GridHelper(32, 16, '#38bdf8', '#334155');
    grid.position.y = 0.02;
    root.add(grid);

    // Rapier Fixed Ground Collider + Dynamic Bouncing Sphere
    engine.physics.createFixedBox({
      halfExtents: [16, 0.5, 16],
      position: [0, -0.5, 0],
    });
    const spherePhys = engine.physics.createDynamicSphere({
      radius: 0.9,
      position: [0, 7.5, 0],
      restitution: 0.72,
    });

    const sphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 32, 24),
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        roughness: 0.25,
        metalness: 0.4,
      })
    );
    sphereMesh.castShadow = true;
    root.add(sphereMesh);

    // Load Original vs Optimized (WebP + Draco) Michelle.glb side-by-side + Fallback GLB
    const [origGltf, optGltf, fallbackGltf] = await Promise.all([
      engine.resources.loadGLTF('test-orig', '/models/env/Michelle.glb'),
      engine.resources.loadGLTF('test-opt', '/models/env/Michelle.glb', {
        preferOptimized: true,
      }),
      engine.resources.loadGLTF('test-fallback', '/models/env/PalmTree_1.glb', {
        preferOptimized: true,
      }),
    ]);

    const origModel = origGltf.scene;
    origModel.position.set(-2.6, 0, 0);
    origModel.scale.setScalar(2.6);
    origModel.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
    });
    root.add(origModel);

    const optModel = optGltf.scene;
    optModel.position.set(2.6, 0, 0);
    optModel.scale.setScalar(2.6);
    optModel.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
    });
    root.add(optModel);

    const fallbackTree = fallbackGltf.scene.clone(true);
    fallbackTree.position.set(0, 0, -6.5);
    fallbackTree.scale.setScalar(1.0);
    fallbackTree.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
    });
    root.add(fallbackTree);

    setStatus((prev) => ({
      ...prev,
      glbLoaded: true,
      fallbackLoaded: true,
      ktx2Ready: engine.resources.ktx2Supported,
    }));

    let uiTimer = 0;
    return {
      update(delta) {
        if (spherePhys?.body) {
          const t = spherePhys.body.translation();
          sphereMesh.position.set(t.x, t.y, t.z);
          if (t.y < 0.95 && Math.abs(spherePhys.body.linvel().y) < 0.25) {
            spherePhys.body.applyImpulse({ x: 0, y: 7.2, z: 0 }, true);
          }
          uiTimer += delta;
          if (uiTimer > 0.1) {
            uiTimer = 0;
            setStatus((prev) => ({
              ...prev,
              physicsSteps: engine.physics.stepCount,
              sphereY: t.y.toFixed(2),
            }));
          }
        }
      },
    };
  }, []);

  const handleEngineReady = useCallback((engine, info) => {
    engineRef.current = engine;
    setStatus((prev) => ({
      ...prev,
      backend: info.backend,
      physicsReady: info.physicsReady,
      audioMuted: engine.audio.muted,
      viewportSize: `${engine.viewport.width}x${engine.viewport.height}`,
    }));

    engine.on('resize', ({ width, height }) => {
      setStatus((prev) => ({
        ...prev,
        viewportSize: `${width}x${height}`,
      }));
    });
  }, []);

  const handleFlyClose = async () => {
    if (!engineRef.current?.camera) return;
    setStatus((prev) => ({ ...prev, cameraFlying: true }));
    await engineRef.current.camera.flyTo({
      position: [7, 5, 10],
      target: [-1.5, 2.2, -1],
      duration: 1.1,
    });
    setStatus((prev) => ({ ...prev, cameraFlying: false }));
  };

  const handleFlyOverview = async () => {
    if (!engineRef.current?.camera) return;
    setStatus((prev) => ({ ...prev, cameraFlying: true }));
    await engineRef.current.camera.flyTo({
      position: [16, 11, 22],
      target: [0, 1.5, 0],
      duration: 1.1,
    });
    setStatus((prev) => ({ ...prev, cameraFlying: false }));
  };

  const handleToggleMute = () => {
    if (!engineRef.current?.audio) return;
    const muted = engineRef.current.audio.toggleMute();
    setStatus((prev) => ({ ...prev, audioMuted: muted }));
  };

  const handleToggleMount = () => {
    if (mounted) {
      engineRef.current = null;
      setMounted(false);
      setStatus((prev) => ({
        ...prev,
        backend: 'disposed',
        physicsReady: false,
        glbLoaded: false,
        disposalCount: prev.disposalCount + 1,
      }));
    } else {
      setMounted(true);
    }
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-slate-950 text-white select-none">
      {mounted && (
        <NativeWorldViewport
          forceWebGL={forceWebGL}
          worldFactory={worldFactory}
          onEngineReady={handleEngineReady}
          className="h-full w-full"
        />
      )}

      {/* Compact Diagnostic HUD */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="pointer-events-auto rounded-2xl border border-cyan-400/30 bg-slate-900/85 p-3.5 text-xs backdrop-blur-md shadow-xl">
            <h1 className="text-sm font-extrabold text-cyan-300">
              Native Three.js Engine Test (Step 2)
            </h1>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span className="text-slate-400">Renderer Backend:</span>
              <span className="font-mono font-bold text-amber-300">{status.backend}</span>
              <span className="text-slate-400">Rapier Physics:</span>
              <span className="font-mono text-emerald-300">
                {status.physicsReady ? `ready (${status.physicsSteps} steps)` : 'pending'}
              </span>
              <span className="text-slate-400">Physics Sphere Y:</span>
              <span className="font-mono text-white">{status.sphereY}m</span>
              <span className="text-slate-400">Textured GLB (WebP+Draco):</span>
              <span className="font-mono text-emerald-300">
                {status.glbLoaded ? 'Michelle Orig vs Opt OK' : 'loading'}
              </span>
              <span className="text-slate-400">Fallback (PalmTree):</span>
              <span className="font-mono text-emerald-300">
                {status.fallbackLoaded ? 'Fallback OK' : 'loading'}
              </span>
              <span className="text-slate-400">KTX2 Transcoder:</span>
              <span className="font-mono text-emerald-300">
                {status.ktx2Ready ? 'basis supported' : 'pending'}
              </span>
              <span className="text-slate-400">Viewport:</span>
              <span className="font-mono text-sky-200">{status.viewportSize}</span>
              <span className="text-slate-400">Disposals Tested:</span>
              <span className="font-mono text-sky-200">{status.disposalCount}</span>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleFlyClose}
              className="rounded-full border border-cyan-400/40 bg-slate-900/85 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-slate-800 cursor-pointer"
            >
              GSAP Fly Close
            </button>
            <button
              type="button"
              onClick={handleFlyOverview}
              className="rounded-full border border-cyan-400/40 bg-slate-900/85 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-slate-800 cursor-pointer"
            >
              GSAP Overview
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              className="rounded-full border border-amber-400/40 bg-slate-900/85 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-slate-800 cursor-pointer"
            >
              Audio: {status.audioMuted ? 'Muted' : 'Active'}
            </button>
            <button
              type="button"
              onClick={handleToggleMount}
              className="rounded-full border border-rose-400/40 bg-slate-900/85 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-slate-800 cursor-pointer"
            >
              {mounted ? 'Dispose Engine' : 'Remount Engine'}
            </button>
          </div>
        </div>

        <div className="flex justify-center">
          <p className="rounded-full border border-white/15 bg-slate-900/80 px-4 py-1.5 text-[11px] text-slate-200 backdrop-blur">
            Drag to orbit (camera-controls) · Scroll to zoom · {status.cameraFlying ? 'GSAP Flying...' : 'Idle'}
          </p>
        </div>
      </div>
    </div>
  );
}
