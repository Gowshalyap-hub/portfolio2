import React, { useEffect, useRef } from 'react';
import PortfolioEngine from '../engine/PortfolioEngine';

/**
 * React 19 UI-shell mount wrapper for the native Three.js PortfolioEngine.
 * Handles clean initialization and full GPU/WASM/listener disposal on unmount.
 */
export default function NativeWorldViewport({
  forceWebGL = false,
  worldFactory = null,
  onEngineReady,
  onEngineError,
  className = 'h-full w-full',
}) {
  const containerRef = useRef(null);
  const engineRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let cancelled = false;
    const engine = new PortfolioEngine({ container, forceWebGL });
    engineRef.current = engine;

    engine
      .init()
      .then(async (status) => {
        if (cancelled) return;
        if (worldFactory) {
          await engine.worldManager.mountWorld(worldFactory);
        }
        if (!cancelled && onEngineReady) {
          onEngineReady(engine, status);
        }
      })
      .catch((err) => {
        if (!cancelled && onEngineError) {
          onEngineError(err);
        }
      });

    return () => {
      cancelled = true;
      engine.destroy();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
  }, [forceWebGL, worldFactory, onEngineReady, onEngineError]);

  return <div ref={containerRef} className={className} />;
}
