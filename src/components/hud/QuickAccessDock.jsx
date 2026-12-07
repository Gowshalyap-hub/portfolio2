import React from 'react';
import {
  Briefcase,
  Compass,
  FileText,
  Mail,
  Sparkles,
  Zap,
} from 'lucide-react';

export default function QuickAccessDock({
  activeView,
  activeDestinationId,
  selectedTransport,
  onQuickOpenDestination,
  onQuickOpenResume,
  onOpenFeatures,
  onOpenTransportDrawer,
}) {
  return (
    <footer className="pointer-events-none relative z-30 w-full px-2.5 pb-2 sm:px-5 sm:pb-3">
      <div className="pointer-events-auto glass-panel mx-auto flex max-w-[1520px] items-center justify-between gap-1.5 rounded-2xl px-2.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
        {/* Recruiter Quick Access Controls: Projects, Resume, Contact */}
        <div className="flex items-center gap-1 sm:gap-2">
          <span className="hidden items-center gap-1 pr-1 text-[11px] font-bold uppercase tracking-wider text-cyan-200 md:inline-flex">
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            Quick Access:
          </span>

          <button
            type="button"
            onClick={() => onQuickOpenDestination('innovation-island')}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-all cursor-pointer sm:min-h-[36px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
              activeView === 'destination' &&
              activeDestinationId === 'innovation-island'
                ? 'border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.3)]'
                : 'border-cyan-300/30 bg-blue-950/60 text-white hover:border-cyan-300/70'
            }`}
          >
            <Briefcase className="h-3 w-3 text-amber-300 sm:h-3.5 sm:w-3.5" />
            <span>Projects</span>
          </button>

          <button
            type="button"
            onClick={onQuickOpenResume}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-all cursor-pointer sm:min-h-[36px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
              activeView === 'resume'
                ? 'border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.3)]'
                : 'border-cyan-300/30 bg-blue-950/60 text-white hover:border-cyan-300/70'
            }`}
          >
            <FileText className="h-3 w-3 text-cyan-300 sm:h-3.5 sm:w-3.5" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickOpenDestination('connection-harbour')}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-all cursor-pointer sm:min-h-[36px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
              activeView === 'destination' &&
              activeDestinationId === 'connection-harbour'
                ? 'border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.3)]'
                : 'border-cyan-300/30 bg-blue-950/60 text-white hover:border-cyan-300/70'
            }`}
          >
            <Mail className="h-3 w-3 text-cyan-300 sm:h-3.5 sm:w-3.5" />
            <span>Contact</span>
          </button>
        </div>

        {/* Center Hint on Large Desktop */}
        <div className="hidden items-center gap-2 text-[11px] font-medium text-sky-100/85 xl:flex">
          <span className="inline-block h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9]" />
          <span>Drag Globe to Rotate · Click Beacons to Preview</span>
        </div>

        {/* Right Controls: Mobile/Tablet Ride Picker + 5 Special Features */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onOpenTransportDrawer}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-cyan-300/35 bg-blue-950/60 px-2 py-1 text-[11px] font-semibold text-sky-100 hover:border-cyan-300/70 sm:min-h-[36px] sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-xs lg:hidden cursor-pointer"
          >
            <Compass className="h-3 w-3 text-amber-300 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">{selectedTransport.name}</span>
            <span className="sm:hidden">Ride</span>
          </button>

          <button
            type="button"
            onClick={onOpenFeatures}
            aria-label="5 Special Features"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-300/50 bg-amber-400/15 px-2 py-1 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-400/25 sm:min-h-[36px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs cursor-pointer"
          >
            <Sparkles className="h-3 w-3 text-amber-300 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">5 Special Features</span>
            <span className="hidden min-[400px]:inline sm:hidden">Features</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
