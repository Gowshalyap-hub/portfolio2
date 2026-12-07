import React, { useState } from 'react';
import {
  Compass,
  Home,
  User,
  Briefcase,
  Cpu,
  Trophy,
  Mail,
  Plane,
  Menu,
  X,
  FileText,
  Sparkles,
} from 'lucide-react';
import { NAV_LINKS, PROFILE } from '../data/portfolioData';

const NAV_ICONS = {
  home: Home,
  about: User,
  projects: Briefcase,
  skills: Cpu,
  achievements: Trophy,
  contact: Mail,
};

export default function Navbar({
  activeNav,
  onSelectNav,
  onOpenResume,
  onOpenFeatures,
  travelMode,
  onToggleTravelMode,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (link) => {
    onSelectNav(link);
    setMobileOpen(false);
  };

  return (
    <header className="pointer-events-none relative z-30 w-full px-3 pt-2.5 sm:px-5 sm:pt-3">
      <div className="pointer-events-auto glass-panel mx-auto flex max-w-[1520px] items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2 sm:px-5 sm:py-2.5">
        {/* Brand / Compass Logo */}
        <button
          type="button"
          onClick={() => handleLinkClick(NAV_LINKS[0])}
          className="group flex items-center gap-2.5 text-left cursor-pointer focus:outline-none"
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-300/60 bg-gradient-to-br from-sky-400/35 to-blue-900/80 shadow-[0_0_18px_rgba(56,189,248,0.4)] transition-transform duration-300 group-hover:scale-105 sm:h-10 sm:w-10">
            <Compass className="h-5 w-5 text-cyan-200 transition-transform duration-500 group-hover:rotate-45" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white sm:text-base">
              {PROFILE.name}
            </span>
            <span className="block text-[10px] font-medium tracking-wide text-cyan-200/90 sm:text-xs">
              {PROFILE.role}
            </span>
          </div>
        </button>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1 rounded-xl border border-cyan-300/20 bg-blue-950/45 p-1 lg:flex"
        >
          {NAV_LINKS.map((link) => {
            const Icon = NAV_ICONS[link.id] || Compass;
            const isActive = activeNav === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleLinkClick(link)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'border border-cyan-300/70 bg-gradient-to-b from-sky-400/35 to-blue-700/60 text-white shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                    : 'border border-transparent text-sky-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-cyan-200" />
                <span>{link.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Travel Mode Toggle + Mobile Menu Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={travelMode}
            onClick={onToggleTravelMode}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-all duration-200 cursor-pointer sm:px-3.5 sm:text-xs ${
              travelMode
                ? 'border-cyan-300/70 bg-gradient-to-r from-blue-800/85 to-sky-700/75 text-white shadow-[0_0_18px_rgba(56,189,248,0.35)]'
                : 'border-sky-200/25 bg-blue-950/65 text-sky-200/85 hover:border-sky-200/45'
            }`}
            title="Toggle animated travel transitions ON or OFF"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
              <Plane className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </span>
            <span className="hidden sm:inline">Travel Mode :</span>
            <span className={`font-bold ${travelMode ? 'text-cyan-300' : 'text-slate-300'}`}>
              {travelMode ? 'ON' : 'OFF'}
            </span>
            <span
              className={`h-2 w-2 rounded-full transition-colors ${
                travelMode ? 'bg-cyan-300 shadow-[0_0_8px_#67e8f9]' : 'bg-slate-400'
              }`}
            />
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-300/35 bg-blue-900/55 text-white lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Compact Mobile & Tablet Floating Menu Drawer */}
      {mobileOpen && (
        <div className="pointer-events-auto glass-panel mx-auto mt-2 max-w-[1520px] rounded-2xl p-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {NAV_LINKS.map((link) => {
              const Icon = NAV_ICONS[link.id] || Compass;
              const isActive = activeNav === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleLinkClick(link)}
                  className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'border-cyan-300/75 bg-sky-500/30 text-white shadow-[0_0_14px_rgba(56,189,248,0.35)]'
                      : 'border-cyan-300/20 bg-blue-950/55 text-sky-100/90 hover:bg-blue-900/60'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-cyan-300" />
                  <span>{link.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2 border-t border-cyan-300/20 pt-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenResume();
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-400/15 px-3 py-2 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenFeatures();
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cyan-300/40 bg-cyan-400/10 px-3 py-2 text-xs font-semibold text-cyan-200 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>5 Features</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
