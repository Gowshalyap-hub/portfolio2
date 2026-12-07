import React, { useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Compass,
  Landmark,
  MapPin,
  Zap,
} from 'lucide-react';
import { DESTINATIONS } from '../../data/portfolioData';
import { PROJECTS_DISTRICT_VIEWS } from '../../worlds/projectsWorld/projectsViews';
import DestinationPanel from './DestinationPanel';

const PROJECTS_INFO_ROWS = [
  {
    label: 'INNOVATION DISTRICT',
    value: 'Modern technology campus, commercial towers & pedestrian plazas.',
  },
  {
    label: 'EXHIBITION CENTRE',
    value: 'Dedicated gallery halls with interactive display bays (content pending).',
  },
  {
    label: 'R&D CAMPUS',
    value: 'AI, Machine Learning, Computer Vision & Software Engineering labs.',
  },
  {
    label: 'TRANSIT HUBS',
    value: 'Airport, Helipad, Express Rail, Bus Terminal, Harbour & Roads.',
  },
];

function MobileJoystick({ onMove }) {
  const padRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeRef = useRef(false);

  const updateFromPointer = (clientX, clientY) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove?.(dx / maxR, dy / maxR);
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        activeRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activeRef.current) updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        activeRef.current = false;
        setKnob({ x: 0, y: 0 });
        onMove?.(0, 0);
      }}
      onPointerCancel={() => {
        activeRef.current = false;
        setKnob({ x: 0, y: 0 });
        onMove?.(0, 0);
      }}
      aria-label="Move explorer joystick"
      className="pointer-events-auto relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-cyan-300/40 bg-slate-900/65 backdrop-blur-md shadow-xl md:hidden"
    >
      <div
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        className="h-9 w-9 rounded-full border border-amber-300/70 bg-amber-400/80 shadow-lg"
      />
    </div>
  );
}

export default function ProjectsHud({
  isInfoOpen,
  activeZone,
  activeDistrict = 'aerial',
  onSelectDistrict,
  onFocusExhibition,
  onExploreFreely,
  onQuickTravel,
  onSelectDestination,
  onCloseInfo,
  onReturnToEarth,
  onJoystickMove,
  reducedMotion,
}) {
  const projectsDest = DESTINATIONS.find((d) => d.id === 'innovation-island') || DESTINATIONS[1];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      <div className="flex flex-col gap-2">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onReturnToEarth}
              className="glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-sky-100 transition hover:border-amber-300/60 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-amber-300" />
              <span>Back to Earth</span>
            </button>

            <button
              type="button"
              onClick={onFocusExhibition}
              className={`glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                isInfoOpen
                  ? 'border-amber-300/70 text-amber-200'
                  : 'text-white hover:border-cyan-300/60'
              }`}
            >
              <Landmark className="h-3.5 w-3.5 text-amber-300" />
              <span>Projects</span>
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onExploreFreely}
              className="glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-sky-100 transition hover:border-cyan-300/60 hover:text-white cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-cyan-300" />
              <span>Explore Freely</span>
            </button>

            <button
              type="button"
              onClick={onQuickTravel}
              className="btn-gold flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider shadow-lg cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Quick Travel</span>
            </button>
          </div>
        </header>

        {/* Compact Horizontal Projects World Card + Seven District Buttons */}
        <div className="flex flex-col items-start gap-1.5">
          <section
            aria-label="Projects World Overview"
            className="pointer-events-auto w-full max-w-[520px] max-h-[24dvh] overflow-y-auto rounded-2xl border border-cyan-400/30 bg-slate-900/85 px-3.5 py-2 text-[11px] backdrop-blur-md shadow-xl sm:max-h-none"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                PROJECTS — INNOVATION CITY
              </p>
              <h1 className="text-xs font-extrabold text-white sm:text-[13px]">
                Technology &amp; Exhibition Island
              </h1>
            </div>

            <dl className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1 text-[10.5px] leading-snug sm:grid-cols-2">
              {PROJECTS_INFO_ROWS.map((row) => (
                <div key={row.label} className="flex flex-col">
                  <dt className="text-[9.5px] font-bold uppercase tracking-wide text-cyan-300/80">
                    {row.label}
                  </dt>
                  <dd className="text-sky-50/95">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <nav
            aria-label="Projects Districts"
            className="pointer-events-auto flex w-full max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {PROJECTS_DISTRICT_VIEWS.map((view) => {
              const isActive = activeDistrict === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => onSelectDistrict?.(view)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition shadow-lg backdrop-blur-md cursor-pointer ${
                    isActive
                      ? 'border-amber-300 bg-amber-400 font-bold text-slate-950'
                      : 'border-cyan-400/25 bg-slate-900/85 text-cyan-100 hover:border-cyan-300/60 hover:text-white'
                  }`}
                >
                  {view.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Projects Quick Travel / Destination Drawer */}
      <div className="pointer-events-none fixed right-3 top-14 z-30 flex justify-end sm:right-4 sm:top-14">
        <AnimatePresence>
          {isInfoOpen && (
            <DestinationPanel
              destination={projectsDest}
              selectedTransport={{ name: 'Innovation Island' }}
              travelMode="projects"
              onSelectDestination={onSelectDestination}
              onTransitToDestination={() => {
                onCloseInfo();
                onFocusExhibition();
              }}
              onClose={onCloseInfo}
              reducedMotion={reducedMotion}
            />
          )}
        </AnimatePresence>
      </div>

      <footer className="flex items-end justify-between gap-2">
        <div className="flex items-end gap-2">
          <MobileJoystick onMove={onJoystickMove} />
        </div>

        <div className="flex items-center gap-2">
          {activeZone && (
            <span className="glass-panel flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-amber-200">
              <MapPin className="h-3 w-3" />
              {activeZone.label}
            </span>
          )}
          <p className="glass-panel rounded-full px-3.5 py-1.5 text-[10px] font-medium text-sky-100/90 sm:text-[11px]">
            Drag to Rotate · Scroll / Pinch to Zoom · WASD / Arrows to Explore · Click Exhibition to Focus
          </p>
        </div>
      </footer>
    </div>
  );
}
