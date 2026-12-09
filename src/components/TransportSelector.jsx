import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Briefcase } from 'lucide-react';
import { TRANSPORTS } from '../data/portfolioData';

export default function TransportSelector({
  selectedTransport,
  onSelectTransport,
  reducedMotion,
}) {
  return (
    <aside
      aria-label="Choose Your Ride"
      className="pointer-events-auto glass-panel w-full rounded-2xl p-2.5 sm:w-[290px] sm:p-3 lg:w-[310px]"
    >
      {/* Compact Header */}
      <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-400/20 text-amber-300">
            <Briefcase className="h-3 w-3" aria-hidden="true" />
          </span>
          <h2 className="text-xs font-bold tracking-tight text-white sm:text-[13px]">
            Choose Your Ride
          </h2>
        </div>
        <span className="rounded-full border border-cyan-300/40 bg-blue-950/60 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
          {selectedTransport.name}
        </span>
      </div>

      {/* 3 Columns × 2 Rows Image Cards */}
      <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
        {TRANSPORTS.map((transport) => {
          const isSelected = selectedTransport.id === transport.id;

          return (
            <motion.button
              key={transport.id}
              type="button"
              onClick={() => onSelectTransport(transport)}
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
              aria-pressed={isSelected}
              title={`${transport.name} — ${transport.modeLabel}`}
              className={`group relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'vehicle-card-selected border-cyan-300 shadow-[0_0_16px_rgba(56,189,248,0.6)]'
                  : 'border-cyan-300/20 bg-blue-950/45 hover:border-cyan-300/55 hover:bg-blue-900/55'
              }`}
            >
              {/* Vehicle Thumbnail */}
              <div className="relative h-10 w-full overflow-hidden rounded-lg bg-blue-950/70 sm:h-12">
                <img
                  src={transport.image}
                  alt={transport.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-blue-950/35 via-transparent to-transparent" />
              </div>

              {/* Label */}
              <span
                className={`truncate text-[10px] font-semibold sm:text-[11px] ${
                  isSelected ? 'text-cyan-200' : 'text-sky-100/90'
                }`}
              >
                {transport.name}
              </span>

              {/* Selection Indicator */}
              <AnimatePresence>
                {isSelected && (
                  <motion.span
                    initial={reducedMotion ? undefined : { scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(56,189,248,0.9)]"
                  >
                    <Check className="h-2.5 w-2.5 text-blue-950" strokeWidth={3} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>
    </aside>
  );
}
