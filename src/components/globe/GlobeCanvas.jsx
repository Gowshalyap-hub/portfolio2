import React, { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Globe, Plane } from 'lucide-react';
import EarthGlobe from './EarthGlobe';
import AirplaneWorldScene from '../world/AirplaneWorldScene';
import HelicopterWorldScene from '../world/HelicopterWorldScene';
import CarWorldScene from '../world/CarWorldScene';
import BusWorldScene from '../world/BusWorldScene';
import TrainWorldScene from '../world/TrainWorldScene';
import ShipWorldScene from '../world/ShipWorldScene';
import AboutMeIslandScene from '../world/AboutMeIslandScene';

/** Spinning placeholder globe rendered inside Canvas while textures load */
function EarthGlobeFallback3D() {
  const ref = useRef();
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.032;
  });
  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[6, 4, 5]} intensity={2} />
      <mesh ref={ref}>
        <sphereGeometry args={[2.15, 36, 36]} />
        <meshStandardMaterial color="#1d4ed8" roughness={0.75} metalness={0.1} />
      </mesh>
    </>
  );
}

class GlobeErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function FallbackGlobeVisual({ worldMode }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center p-6">
      <div className="relative flex h-60 w-60 items-center justify-center rounded-full border border-sky-200/50 bg-gradient-to-br from-sky-500 via-blue-700 to-blue-950 shadow-2xl sm:h-80 sm:w-80">
        <div className="flex flex-col items-center px-6 text-center">
          {worldMode === 'airplane' ? (
            <Plane className="mb-2 h-14 w-14 text-amber-300" />
          ) : (
            <Globe className="mb-2 h-14 w-14 text-sky-100" />
          )}
          <p className="text-sm font-semibold text-white">
            {worldMode === 'airplane' ? '3D Airplane Flight' : 'Interactive 3D Earth'}
          </p>
          <p className="mt-1 text-xs text-sky-100/80">
            WebGL is unavailable in this browser — use the HUD controls to explore destinations.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function GlobeCanvas({
  worldMode = 'landing', // 'landing' | 'transition' | 'airplane' | 'helicopter'
  reducedMotion,
  selectedTransportId,
  activeDestinationId,
  onSelectDestination,
  // Phase 2 & 3 Travel Props
  flightMode,
  cameraView,
  autoCycleCamera,
  onCameraCycleChange,
  targetDestination,
  isDestinationPanelOpen,
  skipSignal,
  onArriveDestination,
  onBeginFinalApproach,
  onBeginHelicopterFinalApproach,
  onBeginCarFinalApproach,
  onBeginBusFinalApproach,
  onBeginTrainFinalApproach,
  onBeginShipFinalApproach,
  onTelemetryUpdate,
  touchControlsRef,
  // Phase 8A About Me Island Props
  aboutMeCameraMode,
  aboutMeCameraSignal,
  isAboutMeLandmarkSelected,
  onSelectAboutMeLandmark,
}) {
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setWebglAvailable(detectWebGL());
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const isAirplaneActive = worldMode === 'airplane';
  const isHelicopterActive = worldMode === 'helicopter';
  const isCarActive = worldMode === 'car';
  const isBusActive = worldMode === 'bus';
  const isTrainActive = worldMode === 'train';
  const isShipActive = worldMode === 'ship';
  const isAboutMeActive = worldMode === 'about-me';
  const isTravelActive =
    isAirplaneActive ||
    isHelicopterActive ||
    isCarActive ||
    isBusActive ||
    isTrainActive ||
    isShipActive ||
    isAboutMeActive;

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#0f3478] via-[#2164ba] to-[#4b92db]">
      {/* Subtle Natural Blue Sky & Soft Cloud Backdrop (used on Earth landing) */}
      {!isTravelActive && (
        <div className="pointer-events-none absolute inset-0">
          <img
            src="/images/sky-backdrop.jpg"
            alt=""
            className="h-full w-full object-cover object-center opacity-50 mix-blend-soft-light"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0b2760]/60 via-transparent to-[#13428c]/45" />
        </div>
      )}

      {/* Persistent Interactive 3D Canvas */}
      {!webglAvailable ? (
        <FallbackGlobeVisual worldMode={worldMode} />
      ) : (
        <GlobeErrorBoundary fallback={<FallbackGlobeVisual worldMode={worldMode} />}>
          <Canvas
            shadows
            dpr={isMobile ? [1, 1.35] : [1, 1.75]}
            camera={{ position: [0, 0.25, isMobile ? 7.6 : 6.1], fov: 42, near: 0.1, far: 3200 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
          >
            {isAirplaneActive ? (
              <AirplaneWorldScene
                flightMode={flightMode}
                cameraView={cameraView}
                autoCycleCamera={autoCycleCamera}
                onCameraCycleChange={onCameraCycleChange}
                targetDestination={targetDestination}
                isDestinationPanelOpen={isDestinationPanelOpen}
                onArriveDestination={onArriveDestination}
                onBeginFinalApproach={onBeginFinalApproach}
                onSelectDestination={onSelectDestination}
                onTelemetryUpdate={onTelemetryUpdate}
                touchControlsRef={touchControlsRef}
                reducedMotion={reducedMotion}
              />
            ) : isHelicopterActive ? (
              <HelicopterWorldScene
                flightMode={flightMode}
                cameraView={cameraView}
                autoCycleCamera={autoCycleCamera}
                onCameraCycleChange={onCameraCycleChange}
                targetDestination={targetDestination}
                isDestinationPanelOpen={isDestinationPanelOpen}
                skipSignal={skipSignal}
                onArriveDestination={onArriveDestination}
                onBeginFinalApproach={onBeginHelicopterFinalApproach}
                onTelemetryUpdate={onTelemetryUpdate}
                touchControlsRef={touchControlsRef}
                reducedMotion={reducedMotion}
              />
            ) : isCarActive ? (
              <CarWorldScene
                flightMode={flightMode}
                cameraView={cameraView}
                autoCycleCamera={autoCycleCamera}
                onCameraCycleChange={onCameraCycleChange}
                targetDestination={targetDestination}
                isDestinationPanelOpen={isDestinationPanelOpen}
                skipSignal={skipSignal}
                onArriveDestination={onArriveDestination}
                onBeginFinalApproach={onBeginCarFinalApproach}
                onTelemetryUpdate={onTelemetryUpdate}
                touchControlsRef={touchControlsRef}
                reducedMotion={reducedMotion}
              />
            ) : isBusActive ? (
              <BusWorldScene
                flightMode={flightMode}
                cameraView={cameraView}
                autoCycleCamera={autoCycleCamera}
                onCameraCycleChange={onCameraCycleChange}
                targetDestination={targetDestination}
                isDestinationPanelOpen={isDestinationPanelOpen}
                skipSignal={skipSignal}
                onArriveDestination={onArriveDestination}
                onBeginFinalApproach={onBeginBusFinalApproach}
                onTelemetryUpdate={onTelemetryUpdate}
                touchControlsRef={touchControlsRef}
                reducedMotion={reducedMotion}
              />
            ) : isTrainActive ? (
              <TrainWorldScene
                flightMode={flightMode}
                cameraView={cameraView}
                autoCycleCamera={autoCycleCamera}
                onCameraCycleChange={onCameraCycleChange}
                targetDestination={targetDestination}
                isDestinationPanelOpen={isDestinationPanelOpen}
                skipSignal={skipSignal}
                onArriveDestination={onArriveDestination}
                onBeginFinalApproach={onBeginTrainFinalApproach}
                onTelemetryUpdate={onTelemetryUpdate}
                touchControlsRef={touchControlsRef}
                reducedMotion={reducedMotion}
              />
            ) : isShipActive ? (
              <ShipWorldScene
                flightMode={flightMode}
                cameraView={cameraView}
                autoCycleCamera={autoCycleCamera}
                onCameraCycleChange={onCameraCycleChange}
                targetDestination={targetDestination}
                isDestinationPanelOpen={isDestinationPanelOpen}
                skipSignal={skipSignal}
                onArriveDestination={onArriveDestination}
                onBeginFinalApproach={onBeginShipFinalApproach}
                onTelemetryUpdate={onTelemetryUpdate}
                touchControlsRef={touchControlsRef}
                reducedMotion={reducedMotion}
              />
            ) : isAboutMeActive ? (
              <Suspense fallback={null}>
                <AboutMeIslandScene
                  isLandmarkSelected={isAboutMeLandmarkSelected}
                  onSelectLandmark={onSelectAboutMeLandmark}
                  cameraMode={aboutMeCameraMode}
                  cameraSignal={aboutMeCameraSignal}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            ) : (
              <Suspense fallback={<EarthGlobeFallback3D />}>
                <EarthGlobe
                  reducedMotion={reducedMotion}
                  isTransitioning={worldMode === 'transition'}
                  selectedTransportId={selectedTransportId}
                  activeDestinationId={activeDestinationId}
                  onSelectDestination={onSelectDestination}
                />
              </Suspense>
            )}
          </Canvas>
        </GlobeErrorBoundary>
      )}
    </div>
  );
}
