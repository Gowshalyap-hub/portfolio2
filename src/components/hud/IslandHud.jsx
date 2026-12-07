import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Compass,
  Eye,
  MapPin,
  Sparkles,
  Zap,
} from 'lucide-react';
import { DESTINATIONS } from '../../data/portfolioData';
import DestinationPanel from './DestinationPanel';

export default function IslandHud({
  selectedDistrictId,
  onSelectDistrict,
  onOverview,
  onQuickTravel,
  arrivedDestination,
  onCloseDestinationPanel,
  onReturnToEarth,
  reducedMotion,
}) {
  const activeDest =
    DESTINATIONS.find((d) => d.id === selectedDistrictId) || null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onReturnToEarth}
            className="glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-sky-100 transition hover:border-amber-300/60 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-amber-300" />
            <span>Earth</span>
          </button>

          <div className="glass-panel hidden items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold text-white sm:flex">
            <Compass className="h-4 w-4 text-cyan-300" />
            <span>Portfolio Island</span>
            <span className="rounded-full bg-cyan-400/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
              5 Destinations
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOverview}
            className="glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-sky-100 transition hover:border-cyan-300/60 hover:text-white cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5 text-cyan-300" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickTravel(activeDest || DESTINATIONS[0])}
            className="btn-gold flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-wider shadow-lg cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Quick Travel</span>
          </button>
        </div>
      </header>

      {/* Center-Right Destination Detail Drawer (Quick Travel / Building Open) */}
      <div className="my-auto flex justify-end">
        <AnimatePresence>
          {arrivedDestination && (
            <DestinationPanel
              destination={arrivedDestination}
              selectedTransport={{ name: 'Portfolio Island' }}
              travelMode="island"
              onSelectDestination={(dest) => {
                onSelectDistrict(dest.id);
                onQuickTravel(dest);
              }}
              onTransitToDestination={(dest) => {
                onCloseDestinationPanel();
                onSelectDistrict(dest.id);
              }}
              onClose={onCloseDestinationPanel}
              reducedMotion={reducedMotion}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Bar: Selected Building Prompt + 5 Destination Pills */}
      <footer className="flex flex-col items-center gap-2.5">
        <AnimatePresence>
          {activeDest && !arrivedDestination && (
            <motion.div
              key={activeDest.id}
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              transition={{ duration: 0.22 }}
              className="glass-panel pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 shadow-2xl"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-400/20 text-cyan-300">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-white">
                    {activeDest.fullTitle}
                  </p>
                  <p className="text-[11px] text-sky-200/85">
                    {activeDest.region} · {activeDest.coordinates}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onQuickTravel(activeDest)}
                className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 px-3.5 py-1.5 text-[11px] font-bold text-slate-950 shadow transition hover:brightness-110 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Open {activeDest.subtitle}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 5 Destination Pills */}
        <nav
          aria-label="Island destinations"
          className="glass-panel pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5"
        >
          {DESTINATIONS.map((dest) => {
            const isSelected = selectedDistrictId === dest.id;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => onSelectDistrict(dest.id)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition cursor-pointer sm:text-xs ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                    : 'text-sky-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                {dest.subtitle}
              </button>
            );
          })}
        </nav>

        <p className="hidden text-[11px] font-medium text-sky-100/85 drop-shadow sm:block">
          Click any building to focus · Drag to orbit · Scroll to zoom · WASD / Arrows to explore
        </p>
      </footer>
    </div>
  );
}
