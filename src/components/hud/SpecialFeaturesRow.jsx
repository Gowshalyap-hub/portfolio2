import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Stamp, BookOpen, Zap, Eye, Sparkles, ChevronRight } from 'lucide-react';
import { SPECIAL_FEATURES, TRAVEL_FACTS } from '../../data/portfolioData';

const FEATURE_ICONS = {
  passport: Stamp,
  diary: BookOpen,
  'quick-travel': Zap,
  'first-person': Eye,
  'loading-exp': Sparkles,
};

const FEATURE_EMOJI = {
  passport: '🛂',
  diary: '📔',
  'quick-travel': '⚡',
  'first-person': '🎮',
  'loading-exp': '💡',
};

export default function SpecialFeaturesRow({
  onPassportClick,
  onDiaryClick,
  onQuickTravelClick,
  onFirstPersonClick,
  onLoadingExpClick,
}) {
  const [factIndex, setFactIndex] = useState(0);
  const facts = TRAVEL_FACTS;

  const handlers = {
    passport: onPassportClick,
    diary: onDiaryClick,
    'quick-travel': onQuickTravelClick,
    'first-person': onFirstPersonClick,
    'loading-exp': () => setFactIndex((i) => (i + 1) % facts.length),
  };

  return (
    <div className="grid grid-cols-5 gap-2 w-full">
      {SPECIAL_FEATURES.map((feature, idx) => {
        const emoji = FEATURE_EMOJI[feature.id] || '✨';
        const isLoadingExp = feature.id === 'loading-exp';

        return (
          <div
            key={feature.id}
            className={`glass-panel rounded-2xl p-2.5 flex flex-col gap-1.5 bg-gradient-to-br ${feature.accent}`}
          >
            {/* Feature header */}
            <div className="flex items-center gap-1.5">
              <span className="text-base">{emoji}</span>
              <span className="text-xs font-bold text-white leading-tight">{feature.title}</span>
            </div>

            {/* Description */}
            <p className="text-[10px] text-sky-200/80 leading-relaxed line-clamp-2">
              {isLoadingExp
                ? facts[factIndex]?.text ?? feature.sampleDetail
                : feature.description}
            </p>

            {/* Action button */}
            <button
              type="button"
              onClick={handlers[feature.id]}
              className="mt-auto flex items-center gap-1 rounded-lg border border-cyan-300/30 bg-blue-950/55 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 transition-all hover:border-cyan-200/60 hover:bg-blue-900/60 hover:text-white cursor-pointer"
            >
              {feature.actionLabel}
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
