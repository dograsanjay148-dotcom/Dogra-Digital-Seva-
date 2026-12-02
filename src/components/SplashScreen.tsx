import React, { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { BRAND_EMBLEM_IMAGE } from '../data/defaultData';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [fading, setFading] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onDone();
      return;
    }

    const fadeTimer = window.setTimeout(() => setFading(true), 880);
    const doneTimer = window.setTimeout(() => onDone(), 1200);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const dismissNow = () => {
    setFading(true);
    window.setTimeout(() => onDone(), 180);
  };

  return (
    <div
      role="status"
      aria-label="Loading Dogra Digital Seva"
      onClick={dismissNow}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center select-none overflow-hidden transition-all duration-300 ease-out ${
        fading ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #12368A 0%, #07163E 50%, #03091D 100%)',
      }}
    >
      {/* Animated electric-blue light waves on splash */}
      <svg
        aria-hidden="true"
        className="animate-dds-wave-a absolute -left-[15%] bottom-[-6%] w-[130%] h-[240px] opacity-60 pointer-events-none"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
      >
        <path
          d="M0,160 C320,60 620,240 960,145 C1180,82 1320,175 1440,140 L1440,320 L0,320 Z"
          fill="rgba(14, 165, 233, 0.2)"
        />
        <path
          d="M0,160 C320,60 620,240 960,145 C1180,82 1320,175 1440,140"
          fill="none"
          stroke="rgba(125, 211, 252, 0.45)"
          strokeWidth="2"
        />
      </svg>

      {/* Center Brand Lockup */}
      <div className="relative flex flex-col items-center max-w-sm w-full animate-dds-fade-up">
        {/* Electric-blue aura halo behind original logo */}
        <div
          aria-hidden="true"
          className="animate-dds-radial absolute -top-4 w-44 h-44 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.48) 0%, rgba(37, 99, 235, 0.18) 55%, transparent 75%)',
          }}
        />

        <div className="relative p-2 rounded-3xl bg-white/10 border border-sky-300/35 backdrop-blur-md shadow-[0_20px_50px_rgba(0,0,0,0.6),0_0_32px_rgba(56,189,248,0.35)] dds-glass-reflection animate-dds-logo-float">
          {!logoFailed ? (
            <img
              src={BRAND_EMBLEM_IMAGE}
              alt="Dogra Digital Seva Official Logo"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="w-28 h-28 sm:w-32 sm:h-32 aspect-square object-contain"
            />
          ) : (
            <div className="w-28 h-28 rounded-2xl bg-[#0B1F4D] text-amber-300 flex items-center justify-center">
              <Award className="w-12 h-12" />
            </div>
          )}
        </div>

        <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-white mt-6 drop-shadow-[0_2px_12px_rgba(14,165,233,0.4)]">
          DOGRA DIGITAL SEVA
        </h1>
        <p className="text-xs sm:text-sm font-bold tracking-[0.2em] text-amber-300 mt-1.5">
          SABKA DIGITAL SATHI
        </p>

        {/* Sleek Electric-Blue Loading Bar */}
        <div className="w-48 h-1.5 rounded-full bg-white/15 overflow-hidden mt-6 border border-sky-300/20">
          <div
            className="h-full w-full rounded-full animate-dds-splash-progress"
            style={{
              background: 'linear-gradient(90deg, #38BDF8 0%, #60A5FA 55%, #FCD34D 100%)',
            }}
          />
        </div>

        <p className="text-[11px] font-medium text-blue-100/80 mt-5 tracking-wide">
          DOGRA STUDENTS HELPING CYBER CAFE
        </p>
      </div>
    </div>
  );
};
