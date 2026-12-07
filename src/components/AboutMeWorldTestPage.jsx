import React, { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import NativeWorldViewport from './NativeWorldViewport';
import { createAboutMeWorld } from '../worlds/aboutMeWorld/createAboutMeWorld';
import { ABOUT_ME_DISTRICT_VIEWS } from '../worlds/aboutMeWorld/districtViews';

const STAGE_VIEWS = {
  ...Object.fromEntries(ABOUT_ME_DISTRICT_VIEWS.map((v) => [v.id, v])),
  airport: { label: 'Airport', pos: [-260, 58, 75], target: [-335, 10, -45] },
  helipad: { label: 'Helipad', pos: [365, 48, 38], target: [315, 16, -25] },
  bus: { label: 'Bus Terminal', pos: [195, 36, 245], target: [150, 12, 188] },
  rail: { label: 'Railway Station', pos: [-62, 38, 138], target: [-100, 12, 85] },
  railOverpass: { label: 'Rail Overpass', pos: [-56, 30, 172], target: [-100, 12, 135] },
  railTunnel: { label: 'Mountain Tunnel', pos: [-78, 32, -98], target: [-122, 14, -148] },
};

export default function AboutMeWorldTestPage() {
  const forceWebGL =
    typeof window !== 'undefined' &&
    window.location.search.includes('force-webgl=1');

  const engineRef = useRef(null);
  const [info, setInfo] = useState({
    factoryName: 'loading...',
    backend: 'initializing...',
    stage: 'City Redesign',
    viewport: '—',
    trees: 0,
    rocks: 0,
    camDist: '—',
    activeView: 'aerial',
    selectedLandmark: null,
  });

  const worldFactory = useMemo(
    () =>
      createAboutMeWorld({
        stage: 'City Redesign',
        onReady: ({ factoryName, stage, stats }) => {
          setInfo((prev) => ({
            ...prev,
            factoryName,
            stage,
            trees: stats.treeInstances,
            rocks: stats.rockInstances,
          }));
        },
      }),
    []
  );

  const handleEngineReady = useCallback((engine, status) => {
    engineRef.current = engine;
    setInfo((prev) => ({
      ...prev,
      backend: status.backend,
      viewport: `${engine.viewport.width}x${engine.viewport.height}`,
    }));
    engine.on('resize', ({ width, height }) => {
      setInfo((prev) => ({ ...prev, viewport: `${width}x${height}` }));
    });
    engine.on('landmark:select', ({ id }) => {
      setInfo((prev) => ({ ...prev, selectedLandmark: id }));
    });
    let tAcc = 0;
    const tmpP = new THREE.Vector3();
    const tmpT = new THREE.Vector3();
    engine.on('tick', ({ delta }) => {
      tAcc += delta;
      if (tAcc > 0.15 && engine.camera?.controls) {
        tAcc = 0;
        engine.camera.controls.getPosition(tmpP);
        engine.camera.controls.getTarget(tmpT);
        setInfo((prev) => ({
          ...prev,
          camDist: `${tmpP.distanceTo(tmpT).toFixed(1)}m`,
        }));
      }
    });
  }, []);

  const handleView = (key) => {
    const v = STAGE_VIEWS[key];
    if (!v || !engineRef.current?.camera) return;
    setInfo((prev) => ({ ...prev, activeView: key }));
    engineRef.current.camera.flyTo({
      position: v.pos,
      target: v.target,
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
              About Me Rebuild — Stage {info.stage}
            </h1>
            <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span className="text-slate-400">Active Factory:</span>
              <span className="max-w-[175px] truncate font-mono text-cyan-200 sm:max-w-none">
                {info.factoryName}
              </span>
              <span className="text-slate-400">Backend:</span>
              <span className="font-mono font-bold text-amber-300">{info.backend}</span>
              <span className="text-slate-400">Terrain:</span>
              <span className="font-mono text-sky-200">1800m × 1800m (TSL PBR)</span>
              <span className="text-slate-400">Instanced Forest:</span>
              <span className="font-mono text-emerald-300">
                {info.trees} trees · {info.rocks} rocks
              </span>
              <span className="text-slate-400">Camera Distance:</span>
              <span className="font-mono text-amber-300">{info.camDist}</span>
              <span className="text-slate-400">Viewport:</span>
              <span className="font-mono text-sky-200">{info.viewport}</span>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap gap-1.5">
            {Object.entries(STAGE_VIEWS).map(([key, v]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleView(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  info.activeView === key
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-cyan-400/40 bg-slate-900/85 text-cyan-200 hover:bg-slate-800'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
