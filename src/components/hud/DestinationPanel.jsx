import React from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plane,
  X,
} from 'lucide-react';
import { DESTINATIONS } from '../../data/portfolioData';
import { resolveJourneyRoute } from '../../data/journeyRoutes';

export default function DestinationPanel({
  destination,
  selectedTransport,
  travelMode,
  onSelectDestination,
  onTransitToDestination,
  onClose,
  reducedMotion,
}) {
  const currentIdx = DESTINATIONS.findIndex((d) => d.id === destination.id);
  const prevDest =
    DESTINATIONS[(currentIdx - 1 + DESTINATIONS.length) % DESTINATIONS.length];
  const nextDest = DESTINATIONS[(currentIdx + 1) % DESTINATIONS.length];
  const arrivalRoute = resolveJourneyRoute(selectedTransport?.id, destination.id);
  const isTransitArrival =
    Boolean(travelMode) &&
    travelMode !== 'about-me' &&
    travelMode !== 'projects' &&
    Boolean(arrivalRoute);

  return (
    <motion.section
      aria-label={destination.fullTitle}
      initial={reducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? undefined : { opacity: 0, y: 16 }}
      transition={{ duration: 0.28 }}
      className="glass-panel pointer-events-auto flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-t-3xl p-4 sm:rounded-3xl sm:p-5 lg:max-h-[calc(100dvh-155px)] lg:max-w-[460px]"
    >
      {/* Mobile Drag Handle */}
      <div className="mb-2 flex shrink-0 justify-center sm:hidden">
        <span className="h-1 w-10 rounded-full bg-cyan-200/45" />
      </div>

      {/* Pinned Header */}
      <div className="mb-3 flex shrink-0 items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-cyan-300/45 bg-blue-950/75 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
              {destination.badge}
            </span>
            <span className="font-mono-coord inline-flex items-center gap-1 text-[10px] text-amber-300">
              <MapPin className="h-3 w-3" />
              {destination.coordinates}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-extrabold text-white sm:text-xl">
            {destination.fullTitle}
          </h2>
          {isTransitArrival && (
            <p className="mt-1 text-[11px] font-semibold text-amber-200">
              Arrived at {arrivalRoute.terminal.label}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close destination preview"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cyan-300/35 bg-blue-950/65 text-sky-100 transition-colors hover:border-amber-300/60 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Inner Body */}
      <div className="hud-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {/* Destination Banner */}
        <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-2xl border border-cyan-300/30">
          <img
            src={destination.image}
            alt={destination.fullTitle}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#061b5e]/88 via-transparent to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {destination.region}
            </span>
            <span className="rounded-full border border-white/20 bg-blue-950/75 px-2.5 py-0.5 text-[10px] font-medium text-sky-100">
              Phase 1 Preview
            </span>
          </div>
        </div>

        {/* Placeholder Content */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-cyan-200">
            {destination.highlight}
          </p>
          <p className="text-xs leading-relaxed text-sky-100/90 sm:text-sm">
            {destination.description}
          </p>

          <div className="grid grid-cols-1 gap-2 pt-1">
            {destination.placeholders.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-cyan-300/20 bg-blue-950/55 px-3 py-2"
              >
                <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {item.label}
                </span>
                <span className="mt-0.5 block text-xs text-sky-100/90">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pinned Footer Navigation & Transit Action */}
      <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-cyan-300/20 pt-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectDestination(prevDest, { skipTransit: true })}
            aria-label={`Previous destination: ${prevDest.title}`}
            className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-blue-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 hover:border-cyan-300/70 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectDestination(nextDest, { skipTransit: true })}
            aria-label={`Next destination: ${nextDest.title}`}
            className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-blue-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 hover:border-cyan-300/70 hover:text-white cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {travelMode && (
          <div className="flex flex-wrap items-center gap-1.5">
            {isTransitArrival && (
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('portfolio:enter-destination-world', {
                      detail: {
                        ...destination,
                        entryTarget: 'about-island',
                        transportId: selectedTransport.id,
                      },
                    })
                  );
                }}
                className="btn-gold inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
              >
                <span>
                  {destination.id === 'origin'
                    ? 'Enter About Island'
                    : `Enter ${destination.subtitle} Building`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onTransitToDestination(destination)}
              className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/45 bg-blue-950/75 px-3.5 py-1.5 text-[11px] font-bold text-cyan-100 hover:border-amber-300/60 hover:text-white cursor-pointer"
            >
              <Plane className="h-3.5 w-3.5" />
              <span>Replay {selectedTransport.name} Transit</span>
            </button>
          </div>
        )}
      </div>
    </motion.section>
  );
}
