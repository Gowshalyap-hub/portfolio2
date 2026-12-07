import React, { useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plane, Globe, MapPin, ArrowRight, X, ChevronRight } from 'lucide-react';
import { DESTINATIONS } from '../../data/portfolioData';

// ───────────────────────────────────────────────
// Journey Preview Panel  (left column in reference)
// Shows "Flying to: Projects..." with airplane + route dots
// ───────────────────────────────────────────────
export function JourneyPreviewPanel({ selectedTransport, activeDestination, onNavigate }) {
  return (
    <div className="glass-panel rounded-2xl p-3.5">
      {/* Route header */}
      <div className="mb-3 flex items-center gap-2">
        <Plane className="h-4 w-4 text-amber-300 -rotate-12" aria-hidden="true" />
        <span className="text-xs font-bold text-white">
          {selectedTransport?.routeVerb ?? 'Flying'} to:{' '}
          <span className="text-amber-300">{activeDestination?.subtitle ?? 'Projects'}...</span>
        </span>
      </div>

      {/* Animated route illustration */}
      <div className="relative mb-3 overflow-hidden rounded-xl border border-cyan-300/20 bg-gradient-to-br from-sky-900/60 to-indigo-900/80">
        <img
          src={activeDestination?.image ?? '/images/dest-island.jpg'}
          alt={activeDestination?.subtitle ?? 'Destination'}
          className="h-28 w-full object-cover opacity-70"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        {/* Route dots overlay */}
        <div className="absolute inset-0 flex items-center justify-center gap-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-amber-300/80 shadow-[0_0_6px_#fbbf24]"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
          <Plane className="h-5 w-5 text-white drop-shadow-lg ml-1 animate-pulse" />
        </div>
      </div>

      {/* Destination hint */}
      <div className="flex items-center gap-2 text-xs text-sky-200/80">
        <MapPin className="h-3 w-3 text-cyan-300" />
        <span>Destination in sight...</span>
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────
// Portfolio World Map Panel  (center column in reference)
// Globe overview with clickable destination labels
// ───────────────────────────────────────────────
export function PortfolioWorldPanel({ onSelectDestination, activeDestination }) {
  const dests = DESTINATIONS;

  return (
    <div className="glass-panel rounded-2xl p-3.5">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-cyan-300" aria-hidden="true" />
          <span className="text-sm font-bold text-white">Your Portfolio World</span>
        </div>
        <button
          type="button"
          className="rounded-lg p-1 text-sky-300 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Expand map"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Mini globe map background with destination pins */}
      <div className="relative overflow-hidden rounded-xl border border-cyan-300/20 bg-gradient-to-br from-blue-900/80 to-indigo-950/90">
        {/* Globe silhouette */}
        <div className="flex h-36 items-center justify-center">
          <div className="relative h-28 w-28">
            {/* Globe circle */}
            <div className="h-28 w-28 rounded-full border border-cyan-300/30 bg-gradient-to-br from-sky-700/60 via-blue-800/80 to-indigo-900/90 shadow-[0_0_30px_rgba(56,189,248,0.25)]" />
            {/* Latitude/longitude grid lines */}
            <div className="absolute inset-0 rounded-full border-t border-b border-cyan-300/15" style={{ borderTopWidth: 1, borderBottomWidth: 1 }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-full w-[1px] bg-cyan-300/15" />
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="h-[1px] w-full bg-cyan-300/15" />
            </div>

            {/* Destination labels around globe */}
            {dests.map((dest, i) => {
              const angles = [210, 310, 50, 150, 270];
              const radius = 56;
              const angle = (angles[i % angles.length] * Math.PI) / 180;
              const x = 56 + radius * Math.cos(angle);
              const y = 56 + radius * Math.sin(angle);
              const isActive = activeDestination?.id === dest.id;

              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => onSelectDestination(dest)}
                  style={{ left: x - 24, top: y - 10 }}
                  className={`absolute flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'border-amber-300/80 bg-amber-400/25 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
                      : 'border-cyan-300/40 bg-blue-950/70 text-sky-100 hover:border-cyan-200/70'
                  }`}
                >
                  <MapPin className="h-2.5 w-2.5 shrink-0" />
                  {dest.subtitle}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Plane icon hint */}
      <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-sky-300/70">
        <Plane className="h-3 w-3" />
        <span>Click a destination to explore</span>
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────
// Explore Projects Panel  (right column in reference)
// Quick access with 360° view tag
// ───────────────────────────────────────────────
export function ExploreProjectsPanel({ onExploreProjects, projectDestination }) {
  const dest = projectDestination;

  return (
    <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm">🏙️</span>
            <span className="text-sm font-bold text-white">Explore My Projects</span>
          </div>
          <p className="mt-0.5 text-[11px] text-sky-200/75">Step into my project world!</p>
        </div>
        <button
          type="button"
          className="flex items-center gap-1 rounded-full border border-cyan-300/35 bg-blue-950/65 px-2 py-1 text-[10px] font-medium text-sky-300 cursor-pointer hover:border-cyan-200/60"
          onClick={onExploreProjects}
        >
          <span>360°</span>
          <span>View</span>
        </button>
      </div>

      {/* Destination image */}
      <div className="relative overflow-hidden rounded-xl border border-cyan-300/20">
        <img
          src={dest?.image ?? '/images/dest-city.jpg'}
          alt="Projects destination"
          className="h-20 w-full object-cover opacity-80"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-blue-950/70 to-transparent" />
        {/* Featured project tag */}
        <div className="absolute bottom-1.5 left-2 right-2">
          <div className="rounded-lg bg-blue-950/80 px-2 py-1 text-[10px]">
            <p className="font-semibold text-sky-200">[Placeholder: Featured Project]</p>
            <p className="text-sky-400/70">AI/ML Project — View Details</p>
          </div>
        </div>
      </div>

      {/* Explore button */}
      <button
        type="button"
        onClick={onExploreProjects}
        className="flex items-center justify-center gap-2 rounded-xl border border-cyan-300/40 bg-blue-800/50 py-2 text-xs font-semibold text-cyan-200 transition-all hover:bg-blue-700/60 hover:text-white cursor-pointer"
      >
        Explore Now
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
