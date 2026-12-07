import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Compass,
  Gauge,
  Lightbulb,
  Stamp,
  Zap,
  ArrowRight,
  Sparkles,
  X,
} from 'lucide-react';
import { SPECIAL_FEATURES, TRAVEL_FACTS } from '../../data/portfolioData';

const FEATURE_ICONS = {
  passport: Stamp,
  'first-person': Gauge,
  diary: BookOpen,
  'quick-travel': Zap,
  'loading-exp': Lightbulb,
};

export default function FeaturesDrawer({
  onExploreFreely,
  onClose,
  reducedMotion,
}) {
  const [factIndex, setFactIndex] = useState(0);
  const [expandedId, setExpandedId] = useState(null);

  const handleFeatureAction = (feature) => {
    if (feature.id === 'quick-travel') {
      onExploreFreely();
      onClose();
      return;
    }
    if (feature.id === 'loading-exp') {
      setFactIndex((prev) => (prev + 1) % TRAVEL_FACTS.length);
      return;
    }
    setExpandedId((prev) => (prev === feature.id ? null : feature.id));
  };

  const currentFact = TRAVEL_FACTS[factIndex];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Five Special Travel Features"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-[#041345]/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={reducedMotion ? false : { y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={reducedMotion ? undefined : { y: 18, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-panel hud-scroll relative max-h-[78dvh] w-full max-w-5xl overflow-y-auto rounded-t-3xl p-4 sm:rounded-3xl sm:p-6"
      >
        <div className="mb-2 flex justify-center sm:hidden">
          <span className="h-1 w-10 rounded-full bg-cyan-200/45" />
        </div>

        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-0.5 text-[11px] font-semibold text-amber-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Phase 1 Experience Preview</span>
            </div>
            <h2 className="text-xl font-extrabold text-white sm:text-2xl">
              Five Special <span className="text-cyan-300">Travel Features</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close special features drawer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-300/35 bg-blue-950/65 text-sky-100 hover:border-amber-300/60 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5 Feature Cards Grid */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {SPECIAL_FEATURES.map((feature) => {
            const Icon = FEATURE_ICONS[feature.id] || Compass;
            const isExpanded = expandedId === feature.id;

            return (
              <div
                key={feature.id}
                className="glass-panel-light flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-1">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-amber-300/60 bg-amber-400/20 text-[11px] font-bold text-amber-300">
                      {feature.number}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-200/85">
                      {feature.statusTag}
                    </span>
                  </div>

                  <div
                    className={`mb-3 flex h-12 items-center justify-between rounded-xl border border-cyan-300/25 bg-gradient-to-br ${feature.accent} px-3`}
                  >
                    <Icon className="h-6 w-6 text-white" />
                    <span className="rounded-full border border-white/20 bg-blue-950/60 px-2 py-0.5 text-[10px] font-medium text-sky-100">
                      Preview
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-white">{feature.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-sky-100/85">
                    {feature.id === 'loading-exp' ? currentFact.text : feature.description}
                  </p>

                  {isExpanded && (
                    <div className="mt-2.5 rounded-lg border border-cyan-300/30 bg-blue-950/70 p-2 text-[11px] text-cyan-100">
                      {feature.sampleDetail}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleFeatureAction(feature)}
                  className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-cyan-300/40 bg-blue-900/55 px-3 py-1.5 text-[11px] font-semibold text-white hover:border-amber-300/70 cursor-pointer"
                >
                  <span>
                    {feature.id === 'loading-exp'
                      ? 'Next Sample'
                      : isExpanded
                      ? 'Hide Preview'
                      : feature.actionLabel}
                  </span>
                  <ArrowRight className="h-3 w-3 text-amber-300" />
                </button>
              </div>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
}
