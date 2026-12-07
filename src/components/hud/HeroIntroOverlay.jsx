import React from 'react';
import { motion } from 'framer-motion';
import { Plane, Eye } from 'lucide-react';
import { PROFILE } from '../../data/portfolioData';

const fly = { hidden: { opacity: 0, x: -32 }, show: { opacity: 1, x: 0 } };
const fadeUp = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

export default function HeroIntroOverlay({
  onStartJourney,
  onExploreFreely,
  reducedMotion,
}) {
  const motionProps = (delay = 0) =>
    reducedMotion
      ? {}
      : {
          variants: fly,
          initial: 'hidden',
          animate: 'show',
          transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
        };

  const fadeProps = (delay = 0) =>
    reducedMotion
      ? {}
      : {
          variants: fadeUp,
          initial: 'hidden',
          animate: 'show',
          transition: { duration: 0.55, delay, ease: 'easeOut' },
        };

  return (
    <div className="flex flex-col justify-center gap-3 py-2 sm:py-4 max-w-[480px]">
      {/* Main Heading */}
      <motion.div {...motionProps(0.1)}>
        <h1 className="leading-tight">
          <span className="block text-2xl font-extrabold tracking-tight text-white drop-shadow-lg sm:text-3xl xl:text-4xl">
            {PROFILE.heroHeadingPrefix}
          </span>
          <span className="font-script-gold block text-3xl text-amber-300 drop-shadow-[0_2px_18px_rgba(251,191,36,0.6)] sm:text-4xl xl:text-5xl">
            {PROFILE.heroHeadingHighlight}
          </span>
        </h1>
      </motion.div>

      {/* Sub-heading with airplane icon */}
      <motion.p
        {...motionProps(0.22)}
        className="flex items-center gap-2 text-base font-medium italic text-sky-100 sm:text-lg"
      >
        <Plane className="h-4 w-4 shrink-0 rotate-45 text-cyan-300" aria-hidden="true" />
        {PROFILE.heroSubheading}
      </motion.p>

      {/* Intro paragraph */}
      <motion.p
        {...fadeProps(0.34)}
        className="max-w-sm text-sm leading-relaxed text-sky-200/90 sm:text-[15px]"
      >
        {PROFILE.heroIntro}
      </motion.p>

      {/* CTA Buttons */}
      <motion.div
        {...fadeProps(0.46)}
        className="mt-1 flex flex-wrap items-center gap-2.5"
      >
        <button
          type="button"
          onClick={onStartJourney}
          className="btn-gold flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-lg cursor-pointer"
        >
          <Plane className="h-4 w-4 -rotate-6" aria-hidden="true" />
          Start Your Journey
        </button>

        <button
          type="button"
          onClick={onExploreFreely}
          className="flex items-center gap-2 rounded-full border border-cyan-300/60 bg-blue-900/55 px-5 py-2.5 text-sm font-semibold text-cyan-100 shadow-md backdrop-blur-sm transition-all hover:border-cyan-200/90 hover:bg-sky-800/60 hover:text-white cursor-pointer"
        >
          <Eye className="h-4 w-4 text-cyan-300" aria-hidden="true" />
          Explore Freely
        </button>
      </motion.div>

      {/* Scroll hint */}
      <motion.p
        {...fadeProps(0.6)}
        className="mt-1 hidden items-center gap-1.5 text-[11px] font-medium text-sky-300/70 sm:flex sm:text-xs"
      >
        <span className="inline-block animate-bounce text-sky-400/80">↓</span>
        Scroll to Explore
      </motion.p>
    </div>
  );
}
