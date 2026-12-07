import React, { useCallback, useRef, useState } from 'react';
import NativeWorldViewport from './NativeWorldViewport';
import TerrainSystem from '../worlds/aboutMe/TerrainSystem';
import SkyAndLighting from '../worlds/aboutMe/SkyAndLighting';
import OceanAndWaterSystem from '../worlds/aboutMe/OceanAndWaterSystem';

const VIEWPOINTS = {
  aerial: {
    label: 'Aerial',
    position: [220, 105, 440],
    target: [-30, 32, -130],
  },
  ground: {
    label: 'Ground-Level',
    position: [22, 27, 28],
    target: [-45, 38, -190],
  },
  ridges: {
    label: 'Mountain Ridges',
    position: [95, 118, -110],
    target: [-85, 68, -285],
  },
  waterfall: {
    label: 'Lake & Waterfall',
    position: [-22, 58, -45],
    target: [-118, 28, -185],
  },
  coastline: {
    label: 'Coastline & River Mouth',
    position: [250, 48, 395],
    target: [75, 10, 220],
  },
};

export default function Phase4B1TestPage() {
  const forceWebGL =
    typeof window !== 'undefined' &&
    window.location.search.includes('force-webgl=1');

  const engineRef = useRef(null);
  const [status, setStatus] = useState({
    backend: 'initializing...',
    viewport: '—',
    activeView: 'aerial',
    alignmentVerified: false,
    maxErrorMeters: '—',
    probesCount: 0,
  });

  const worldFactory = useCallback(async (engine, root) => {
    engine.camera.controls.maxDistance = 1200;
    engine.camera.controls.minDistance = 8;
    engine.camera.controls.setLookAt(
      ...VIEWPOINTS.aerial.position,
      ...VIEWPOINTS.aerial.target,
      false
    );

    const sky = new SkyAndLighting({ engine });
    sky.init(root);

    const terrain = new TerrainSystem({ physics: engine.physics });
    terrain.init(root);

    const water = new OceanAndWaterSystem({ sunDirection: sky.sunDirection });
    water.init(root);

    const alignment = terrain.verifyHeightfieldAlignment();
    setStatus((prev) => ({
      ...prev,
      alignmentVerified: alignment.verified,
      maxErrorMeters: alignment.maxErrorMeters,
      probesCount: alignment.samples.length,
    }));

    return {
      destroy() {
        terrain.destroy();
        sky.destroy();
      },
    };
  }, []);

  const handleEngineReady = useCallback((engine, info) => {
    engineRef.current = engine;
    setStatus((prev) => ({
      ...prev,
      backend: info.backend,
      viewport: `${engine.viewport.width}x${engine.viewport.height}`,
    }));

    engine.on('resize', ({ width, height }) => {
      setStatus((prev) => ({
        ...prev,
        viewport: `${width}x${height}`,
      }));
    });
  }, []);

  const handleSelectView = async (key) => {
    const vp = VIEWPOINTS[key];
    if (!vp || !engineRef.current?.camera) return;
    setStatus((prev) => ({ ...prev, activeView: key }));
    await engineRef.current.camera.flyTo({
      position: vp.position,
      target: vp.target,
      duration: 0.9,
    });
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-slate-950 text-white select-none">
      <NativeWorldViewport
        forceWebGL={forceWebGL}
        worldFactory={worldFactory}
        onEngineReady={handleEngineReady}
        className="h-full w-full"
      />

      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="pointer-events-auto rounded-2xl border border-cyan-400/30 bg-slate-900/85 p-3 text-xs backdrop-blur-md shadow-xl">
            <h1 className="text-sm font-extrabold text-cyan-300">
              Phase 4B-1 — Terrain, Sky & Ocean (TSL)
            </h1>
            <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span className="text-slate-400">Active Factory:</span>
              <span className="max-w-[170px] truncate font-mono text-cyan-200 sm:max-w-none">
                Phase4B1TestPage.worldFactory (Native)
              </span>
              <span className="text-slate-400">Backend:</span>
              <span className="font-mono font-bold text-amber-300">{status.backend}</span>
              <span className="text-slate-400">Terrain Grid:</span>
              <span className="font-mono text-sky-200">1400m × 1400m (256²)</span>
              <span className="text-slate-400">Ocean Plane:</span>
              <span className="font-mono text-sky-200">4800m × 4800m (TSL)</span>
              <span className="text-slate-400">Rapier Alignment:</span>
              <span
                className={`font-mono ${
                  status.alignmentVerified ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {status.probesCount > 0
                  ? `${status.alignmentVerified ? 'OK' : 'WARN'} (max err ${status.maxErrorMeters}m / ${status.probesCount} probes)`
                  : 'checking...'}
              </span>
              <span className="text-slate-400">Viewport:</span>
              <span className="font-mono text-sky-200">{status.viewport}</span>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap gap-1.5">
            {Object.entries(VIEWPOINTS).map(([key, vp]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectView(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  status.activeView === key
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-cyan-400/40 bg-slate-900/85 text-cyan-200 hover:bg-slate-800'
                }`}
              >
                {vp.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
