import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Globe,
  Camera,
  Plane,
  Gamepad2,
  Sparkles,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import { DESTINATIONS, TRANSPORTS } from '../../data/portfolioData';
import DestinationPanel from './DestinationPanel';

const CAMERA_OPTIONS = [
  { id: 'chase', label: 'Chase' },
  { id: 'side', label: 'Side' },
  { id: 'aerial', label: 'Aerial' },
  { id: 'cockpit', label: 'Cockpit' },
];

export default function AirplaneHud({
  flightMode,
  onToggleFlightMode,
  cameraView,
  onSelectCameraView,
  autoCycleCamera,
  onToggleAutoCycle,
  telemetry,
  targetDestination,
  onSelectDestination,
  arrivedDestination,
  onCloseDestinationPanel,
  onReturnToEarth,
  touchControlsRef,
  reducedMotion,
}) {
  const setTouch = (field, value) => {
    if (!touchControlsRef?.current) return;
    touchControlsRef.current[field] = value;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* ── Top Bar: Return to Earth + Telemetry (Left) & Flight Mode + Camera Angles (Right) ── */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        {/* Top-Left: Back to Earth & Live Flight Telemetry */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReturnToEarth}
            className="glass-panel-light flex items-center gap-1.5 rounded-full border border-cyan-300/40 px-3.5 py-2 text-xs font-bold text-white transition-all hover:border-amber-300/75 hover:bg-blue-900/70 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span>Back to Earth</span>
          </button>

          <div className="glass-panel-light flex items-center gap-2.5 rounded-full border border-cyan-300/25 px-3.5 py-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
              <Plane className="h-3.5 w-3.5" aria-hidden="true" />
              {telemetry.phase}
            </span>
            {targetDestination && (
              <>
                <span className="text-cyan-300/40">→</span>
                <span className="font-semibold text-white">
                  {targetDestination.subtitle}
                </span>
              </>
            )}
            <span className="hidden text-cyan-300/40 sm:inline">|</span>
            <span className="font-mono-coord hidden text-sky-100 sm:inline">
              {telemetry.speedKnots} KTS
            </span>
            <span className="hidden text-cyan-300/40 sm:inline">·</span>
            <span className="font-mono-coord hidden text-cyan-200 sm:inline">
              {telemetry.altitudeFt.toLocaleString()} FT
            </span>
          </div>
        </div>

        {/* Top-Right: Auto/Manual Mode Switch & 5 Camera Views */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Auto / Manual Toggle */}
            <div
              role="group"
              aria-label="Flight control mode"
              className="glass-panel-light flex items-center rounded-full border border-cyan-300/30 p-0.5"
            >
              <button
                type="button"
                onClick={() => onToggleFlightMode('auto')}
                className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                  flightMode === 'auto'
                    ? 'bg-amber-400 text-blue-950 shadow'
                    : 'text-sky-100 hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Auto</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleFlightMode('manual')}
                className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                  flightMode === 'manual'
                    ? 'bg-cyan-300 text-blue-950 shadow'
                    : 'text-sky-100 hover:text-white'
                }`}
              >
                <Gamepad2 className="h-3 w-3" aria-hidden="true" />
                <span>Manual</span>
              </button>
            </div>
          </div>

          {/* 5 Camera View Switcher */}
          <div
            role="group"
            aria-label="Camera angles"
            className="glass-panel-light flex flex-wrap items-center gap-1 rounded-2xl border border-cyan-300/25 px-2 py-1.5"
          >
            <Camera className="mx-1 h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            {CAMERA_OPTIONS.map((cam) => {
              const isActive = cameraView === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onSelectCameraView(cam.id)}
                  aria-pressed={isActive}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-sky-400/35 text-white ring-1 ring-cyan-300/80'
                      : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              );
            })}
            {flightMode === 'auto' && (
              <button
                type="button"
                onClick={onToggleAutoCycle}
                title="Toggle automatic camera cycling"
                className={`ml-0.5 rounded-xl border px-2 py-1 text-[10px] font-semibold transition-all cursor-pointer ${
                  autoCycleCamera
                    ? 'border-amber-300/60 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 text-sky-200/75 hover:text-white'
                }`}
              >
                {autoCycleCamera ? 'Cycle: ON' : 'Cycle: OFF'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── Middle Right / Bottom Sheet: Destination Arrival Panel ── */}
      <div className="flex flex-1 items-end justify-end py-2 sm:items-center">
        <AnimatePresence>
          {arrivedDestination && (
            <DestinationPanel
              destination={arrivedDestination}
              selectedTransport={TRANSPORTS[0]}
              travelMode
              onSelectDestination={(dest) => {
                onCloseDestinationPanel();
                onSelectDestination(dest, { immediate: false });
              }}
              onTransitToDestination={(dest) => {
                onCloseDestinationPanel();
                onSelectDestination(dest, { immediate: false });
              }}
              onClose={onCloseDestinationPanel}
              reducedMotion={reducedMotion}
            />
          )}
        </AnimatePresence>
      </div>

      {/* ── Bottom Row: Destination Waypoint Strip & Manual Controls ── */}
      <footer className="flex flex-col gap-2.5">
        {/* Mobile & Tablet Touch Flight Controls (Visible in Manual Mode) */}
        {flightMode === 'manual' && !arrivedDestination && (
          <div className="flex items-end justify-between gap-4 lg:hidden">
            {/* Left Pad: Steer & Pitch */}
            <div className="pointer-events-auto glass-panel-light grid grid-cols-3 gap-1 rounded-2xl p-1.5">
              <div />
              <button
                type="button"
                aria-label="Climb"
                onPointerDown={() => setTouch('pitch', 1)}
                onPointerUp={() => setTouch('pitch', 0)}
                onPointerLeave={() => setTouch('pitch', 0)}
                onPointerCancel={() => setTouch('pitch', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/65 text-cyan-200 active:bg-cyan-400/35"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Turn Left"
                onPointerDown={() => setTouch('steer', 1)}
                onPointerUp={() => setTouch('steer', 0)}
                onPointerLeave={() => setTouch('steer', 0)}
                onPointerCancel={() => setTouch('steer', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/65 text-cyan-200 active:bg-cyan-400/35"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Descend"
                onPointerDown={() => setTouch('pitch', -1)}
                onPointerUp={() => setTouch('pitch', 0)}
                onPointerLeave={() => setTouch('pitch', 0)}
                onPointerCancel={() => setTouch('pitch', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/65 text-cyan-200 active:bg-cyan-400/35"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Turn Right"
                onPointerDown={() => setTouch('steer', -1)}
                onPointerUp={() => setTouch('steer', 0)}
                onPointerLeave={() => setTouch('steer', 0)}
                onPointerCancel={() => setTouch('steer', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/65 text-cyan-200 active:bg-cyan-400/35"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Right Pad: Throttle */}
            <div className="pointer-events-auto glass-panel-light flex flex-col gap-1.5 rounded-2xl p-1.5">
              <button
                type="button"
                onPointerDown={() => setTouch('throttleDelta', 1)}
                onPointerUp={() => setTouch('throttleDelta', 0)}
                onPointerLeave={() => setTouch('throttleDelta', 0)}
                onPointerCancel={() => setTouch('throttleDelta', 0)}
                className="rounded-xl bg-amber-400/25 px-3 py-2 text-[11px] font-bold text-amber-200 active:bg-amber-400/50"
              >
                Speed +
              </button>
              <button
                type="button"
                onPointerDown={() => setTouch('throttleDelta', -1)}
                onPointerUp={() => setTouch('throttleDelta', 0)}
                onPointerLeave={() => setTouch('throttleDelta', 0)}
                onPointerCancel={() => setTouch('throttleDelta', 0)}
                className="rounded-xl bg-blue-950/65 px-3 py-2 text-[11px] font-bold text-sky-200 active:bg-cyan-400/35"
              >
                Brake -
              </button>
            </div>
          </div>
        )}

        {/* Bottom Center Bar: Portfolio Destination Flight Plan + Desktop Key Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label="Flight Destinations"
            className="pointer-events-auto glass-panel-light flex flex-wrap items-center gap-1 rounded-2xl border border-cyan-300/25 px-2.5 py-1.5"
          >
            <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Fly To:</span>
            </span>
            {DESTINATIONS.map((dest) => {
              const isTarget = targetDestination?.id === dest.id;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => onSelectDestination(dest)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                    isTarget
                      ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300/70'
                      : 'text-sky-100/90 hover:bg-white/10 hover:text-cyan-200'
                  }`}
                >
                  {dest.subtitle}
                </button>
              );
            })}
          </nav>

          {flightMode === 'manual' && (
            <div className="pointer-events-auto glass-panel-light hidden rounded-full border border-cyan-300/25 px-3.5 py-1.5 text-[11px] text-sky-100 lg:block">
              <span className="font-semibold text-cyan-200">Controls:</span>{' '}
              W/S or ↑/↓ Speed · A/D or ←/→ Steer · Space/Shift Climb/Descend
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
