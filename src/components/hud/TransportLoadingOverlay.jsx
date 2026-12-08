import React, { useEffect, useState } from 'react';
import { Plane, Train, Car, Ship, Compass, Volume2, VolumeX, FastForward, X, Sparkles } from 'lucide-react';

const TIPS = [
  'Drag to Rotate • Scroll / Pinch to Zoom • WASD / Arrow Keys to Explore • Click Landmark to Focus.',
  'Use the top navigation bar to jump between About Me, Projects, Skills, Achievements, and Contact.',
  'Click any building or glass exhibition board inside a destination to inspect full details.',
  'Use the bottom-left virtual joystick on desktop or mobile for smooth ground exploration.',
];

const ZONES = [
  { id: 'origin', label: 'About Me', x: 50, y: 24 },
  { id: 'projects', label: 'Projects', x: 22, y: 50 },
  { id: 'skills', label: 'Skills', x: 78, y: 38 },
  { id: 'achievements', label: 'Achievements', x: 72, y: 68 },
  { id: 'contact', label: 'Contact', x: 46, y: 78 },
];

const TRANSPORT_CONFIGS = {
  airplane: {
    label: 'Airplane Flight',
    verb: 'Boarding Flight to',
    bg: 'from-sky-950/90 via-indigo-950/70 to-sky-900/80',
  },
  helicopter: {
    label: 'Helicopter Rotorcraft',
    verb: 'Liftoff for',
    bg: 'from-cyan-950/90 via-slate-900 to-emerald-950/80',
  },
  train: {
    label: 'Express Rail',
    verb: 'Rail Transit to',
    bg: 'from-slate-900 via-amber-950/50 to-emerald-950/70',
  },
  car: {
    label: 'Scenic Highway',
    verb: 'Driving to',
    bg: 'from-slate-900 via-rose-950/40 to-emerald-950/70',
  },
  ship: {
    label: 'Ocean Voyage',
    verb: 'Sailing to',
    bg: 'from-blue-950/90 via-cyan-950/70 to-teal-950/80',
  },
};

function normalizeTransportId(id = 'airplane') {
  const key = String(id).toLowerCase().trim();
  if (key === 'aeroplane' || key === 'plane') return 'airplane';
  if (key === 'heli' || key === 'chopper') return 'helicopter';
  return TRANSPORT_CONFIGS[key] ? key : 'airplane';
}

function HelicopterIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M3 6h18M12 6v4M5 13h11l3-3v5l-3-1H8l-3 2v-3zM9 18h6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TransportIcon({ id }) {
  const cls = 'h-5 w-5 text-sky-300';
  if (id === 'train') return <Train className={cls} />;
  if (id === 'car') return <Car className={cls} />;
  if (id === 'ship') return <Ship className={cls} />;
  if (id === 'helicopter') return <HelicopterIcon className={cls} />;
  return <Plane className={cls} />;
}

export default function TransportLoadingOverlay({
  visible,
  transportId = 'airplane',
  transportName = 'Airplane',
  destinationName = 'About Me',
  destinationId = 'origin',
  onSkip,
}) {
  const [progress, setProgress] = useState(12);
  const [tipIndex, setTipIndex] = useState(0);
  const [showTip, setShowTip] = useState(true);
  const [audioOn, setAudioOn] = useState(false);

  useEffect(() => {
    if (!visible) {
      setProgress(12);
      return;
    }
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) return 100;
        const step = prev < 60 ? 9 : prev < 88 ? 5 : 4;
        return Math.min(100, prev + step);
      });
    }, 180);
    return () => clearInterval(timer);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const tipTimer = setInterval(() => {
      setTipIndex((i) => (i + 1) % TIPS.length);
    }, 4000);
    return () => clearInterval(tipTimer);
  }, [visible]);

  useEffect(() => {
    if (visible && progress >= 100) {
      const doneTimer = setTimeout(() => {
        onSkip?.();
      }, 450);
      return () => clearTimeout(doneTimer);
    }
  }, [visible, progress, onSkip]);

  if (!visible) return null;

  const normId = normalizeTransportId(transportId);
  const cfg = TRANSPORT_CONFIGS[normId];

  const milestones = [
    { label: 'Clearing Airspace', done: progress >= 25 },
    { label: 'Rendering Terrain', done: progress >= 50 },
    { label: 'Lighting Buildings', done: progress >= 78 },
    { label: 'Finalizing Assets', done: progress >= 98 },
  ];

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6">
      <div className="w-full max-w-4xl rounded-3xl border border-cyan-400/30 bg-slate-900/90 p-4 text-slate-100 shadow-2xl sm:p-6">
        {/* Boarding Pass Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              <span>PORTFOLIO-3D</span>
              <span className="text-slate-500">•</span>
              <span>{cfg.label}</span>
            </div>
            <h2 className="mt-0.5 text-base font-extrabold tracking-wide text-white sm:text-lg">
              {cfg.verb.toUpperCase()} {destinationName.toUpperCase()}
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {milestones.map((m) => (
              <span
                key={m.label}
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                  m.done
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                {m.done ? '✓ ' : '⏳ '}
                {m.label}
              </span>
            ))}
          </div>
        </div>

        {/* Middle Grid: Mini Transport Cutaway + Island Radar Minimap */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Mini Transport Cutaway */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-300">
              <span>MINI TRANSPORT ON-THE-WAY CUTAWAY</span>
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] text-sky-200">
                {progress >= 100 ? '100% ARRIVED' : `${progress}% EN ROUTE`}
              </span>
            </div>

            <div className={`relative my-5 h-16 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-r ${cfg.bg} px-3`}>
              <div className="absolute inset-x-4 top-1/2 h-0.5 -translate-y-1/2 border-t border-dashed border-cyan-400/40" />
              <div
                style={{ left: `calc(${Math.min(progress, 92)}% - 12px)` }}
                className="absolute top-1/2 -translate-y-1/2 transition-all duration-200"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-400/60 bg-slate-900 shadow-[0_0_16px_rgba(56,189,248,0.5)]">
                  <TransportIcon id={normId} />
                </div>
              </div>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200">
                {destinationName}
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${progress}%` }}
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-200"
              />
            </div>
          </div>

          {/* Island Blueprint Radar Minimap */}
          <div className="relative flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <span>ISLAND RADAR MINIMAP</span>
              <span className="text-[10px] text-emerald-300">
                {progress >= 90 ? 'READY' : 'STREAMING...'}
              </span>
            </div>

            <div className="relative my-2 h-32 w-full overflow-hidden rounded-xl border border-cyan-500/20 bg-slate-900/80">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.16),transparent_70%)]" />
              {ZONES.map((z) => {
                const isTarget = z.id === destinationId;
                return (
                  <div
                    key={z.id}
                    style={{ left: `${z.x}%`, top: `${z.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <div
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                        isTarget
                          ? 'border-amber-300 bg-amber-400/25 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                          : 'border-cyan-400/30 bg-slate-900/90 text-cyan-200'
                      }`}
                    >
                      {z.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Bar: Tip + Progress + Audio + Skip */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {showTip ? (
            <div className="flex max-w-md items-start gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-200">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <p className="flex-1 leading-snug">{TIPS[tipIndex]}</p>
              <button
                type="button"
                onClick={() => setShowTip(false)}
                aria-label="Dismiss tip"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAudioOn((v) => !v)}
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10 cursor-pointer"
            >
              {audioOn ? <Volume2 className="h-3.5 w-3.5 text-emerald-300" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
              <span>Ambient Audio: {audioOn ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onSkip}
              className="flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/20 px-4 py-1.5 text-[11px] font-bold text-amber-100 transition hover:bg-amber-400/30 cursor-pointer"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>Skip transition once ready</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
