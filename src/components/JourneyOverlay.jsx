import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, FastForward, MapPin, Sparkles, X } from 'lucide-react';
import { TRAVEL_FACTS } from '../data/portfolioData';

export default function JourneyOverlay({
  isOpen,
  transport,
  destination,
  onSkipOrComplete,
  reducedMotion,
}) {
  const [progress, setProgress] = useState(0);
  const [factIdx, setFactIdx] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      return undefined;
    }

    setFactIdx(Math.floor(Math.random() * TRAVEL_FACTS.length));

    if (reducedMotion) {
      setProgress(100);
      const timer = setTimeout(() => onSkipOrComplete(destination), 1400);
      return () => clearTimeout(timer);
    }

    const duration = 3400;
    const stepMs = 50;
    const increment = (100 * stepMs) / duration;

    const interval = setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + increment);
        if (next >= 100) {
          clearInterval(interval);
        }
        return next;
      });
    }, stepMs);

    const completeTimer = setTimeout(() => {
      onSkipOrComplete(destination);
    }, duration + 350);

    return () => {
      clearInterval(interval);
      clearTimeout(completeTimer);
    };
  }, [isOpen, destination, onSkipOrComplete, reducedMotion]);

  const fact = TRAVEL_FACTS[factIdx];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Travel Journey Transition"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#041345]/80 p-4 backdrop-blur-xl"
        >
          <motion.div
            initial={reducedMotion ? false : { scale: 0.94, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { scale: 0.96, opacity: 0 }}
            className="glass-panel relative w-full max-w-2xl overflow-hidden rounded-3xl p-6 sm:p-8"
          >
            {/* Skip / Close */}
            <button
              type="button"
              onClick={() => onSkipOrComplete(destination)}
              aria-label="Skip journey transition"
              className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-cyan-300/40 bg-blue-950/70 px-3 py-1.5 text-xs font-semibold text-sky-100 transition-colors hover:border-amber-300/70 hover:text-white cursor-pointer"
            >
              <FastForward className="h-3.5 w-3.5 text-amber-300" />
              <span>Skip</span>
              <X className="h-3.5 w-3.5" />
            </button>

            {/* Route Header */}
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-300/50 bg-amber-400/20 text-amber-300">
                <Compass className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  {transport.routeVerb} via {transport.name} · {transport.cruisingStat}
                </p>
                <h3 className="text-xl font-extrabold text-white sm:text-2xl">
                  En Route to {destination.title}
                </h3>
              </div>
            </div>

            {/* Vehicle Visual Banner */}
            <div className="relative mt-5 overflow-hidden rounded-2xl border border-cyan-300/35">
              <img
                src={transport.image}
                alt={transport.name}
                className="h-44 w-full object-cover sm:h-52"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#061b5e] via-transparent to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-[#061b5e]/85 px-3 py-1 text-xs font-semibold text-amber-200">
                  <MapPin className="h-3.5 w-3.5 text-amber-300" />
                  {destination.fullTitle}
                </span>
                <span className="font-mono-coord text-xs font-semibold text-cyan-200">
                  {Math.round(progress)}% Complete
                </span>
              </div>
            </div>

            {/* Route Progress Bar */}
            <div className="mt-4">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-950/90 p-0.5 ring-1 ring-cyan-300/30">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 transition-all duration-100"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2.5 text-sm font-medium text-sky-100">
                {progress > 72
                  ? transport.arrivalText
                  : `Charting scenic route to ${destination.region} (${destination.coordinates})...`}
              </p>
            </div>

            {/* Travel Loading Fact Preview */}
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-cyan-300/25 bg-blue-950/60 p-3.5">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Travel Loading Experience · {fact.label}
                </p>
                <p className="mt-0.5 text-xs text-sky-100/90">{fact.text}</p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
