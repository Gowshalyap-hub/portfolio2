import React from 'react';
import { motion } from 'framer-motion';
import { Download, FileText, X } from 'lucide-react';
import { PROFILE, RESUME_PLACEHOLDER } from '../../data/portfolioData';

export default function ResumePanel({
  onClose,
  onDownloadPlaceholder,
  reducedMotion,
}) {
  return (
    <motion.section
      aria-label="Resume Quick Access"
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
        <div className="flex items-start gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/50 bg-amber-400/20 text-amber-300">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
              {RESUME_PLACEHOLDER.subtitle}
            </p>
            <h2 className="text-lg font-extrabold text-white sm:text-xl">
              {PROFILE.name} — {RESUME_PLACEHOLDER.title}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close resume panel"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cyan-300/35 bg-blue-950/65 text-sky-100 hover:border-amber-300/60 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Inner Body */}
      <div className="hud-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        <p className="text-xs leading-relaxed text-sky-100/90 sm:text-sm">
          {RESUME_PLACEHOLDER.summary}
        </p>

        <div className="space-y-2">
          {RESUME_PLACEHOLDER.sections.map((section) => (
            <div
              key={section.heading}
              className="rounded-xl border border-cyan-300/25 bg-blue-950/55 px-3.5 py-2.5"
            >
              <h3 className="text-xs font-bold text-amber-300">{section.heading}</h3>
              <p className="mt-0.5 text-xs text-sky-100/85">{section.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pinned Footer CTA */}
      <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-cyan-300/20 pt-3">
        <span className="text-[11px] text-sky-200/80">
          {PROFILE.role} · Placeholder CV
        </span>
        <button
          type="button"
          onClick={onDownloadPlaceholder}
          className="btn-gold inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Resume PDF (Placeholder)</span>
        </button>
      </div>
    </motion.section>
  );
}
