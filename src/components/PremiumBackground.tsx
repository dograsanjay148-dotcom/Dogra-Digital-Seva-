import React from 'react';

const PARTICLES = [
  { left: '8%', top: '76%', size: 'w-1.5 h-1.5', delay: '0s', duration: '8s', tone: 'bg-sky-300/75' },
  { left: '16%', top: '58%', size: 'w-1 h-1', delay: '1.2s', duration: '9.5s', tone: 'bg-blue-200/70' },
  { left: '24%', top: '82%', size: 'w-1.5 h-1.5', delay: '2.1s', duration: '7.8s', tone: 'bg-cyan-300/70' },
  { left: '34%', top: '42%', size: 'w-1 h-1', delay: '0.6s', duration: '10.2s', tone: 'bg-amber-300/60' },
  { left: '43%', top: '68%', size: 'w-1.5 h-1.5', delay: '3.1s', duration: '8.4s', tone: 'bg-sky-400/75' },
  { left: '54%', top: '86%', size: 'w-1 h-1', delay: '1.7s', duration: '9s', tone: 'bg-blue-300/70' },
  { left: '63%', top: '52%', size: 'w-1.5 h-1.5', delay: '2.6s', duration: '7.5s', tone: 'bg-sky-300/80' },
  { left: '72%', top: '74%', size: 'w-1 h-1', delay: '0.9s', duration: '9.8s', tone: 'bg-amber-200/60' },
  { left: '81%', top: '60%', size: 'w-1.5 h-1.5', delay: '3.8s', duration: '8.2s', tone: 'bg-cyan-300/75' },
  { left: '90%', top: '80%', size: 'w-1 h-1', delay: '1.5s', duration: '8.8s', tone: 'bg-sky-200/70' },
  { left: '19%', top: '26%', size: 'w-1 h-1', delay: '2.4s', duration: '10.5s', tone: 'bg-sky-300/65' },
  { left: '76%', top: '24%', size: 'w-1.5 h-1.5', delay: '0.4s', duration: '9.2s', tone: 'bg-blue-300/70' },
];

export const PremiumBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none"
    >
      {/* Layer 1: Deep Navy & Royal Blue Base Gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(155deg, #03091D 0%, #07163E 36%, #0B215A 68%, #040B24 100%)',
        }}
      />

      {/* Layer 3: Soft Glowing Radial Lighting Behind Key Viewport Regions */}
      <div
        className="animate-dds-radial absolute -top-28 -left-24 w-[420px] h-[420px] sm:w-[620px] sm:h-[620px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(37, 99, 235, 0.36) 0%, rgba(14, 165, 233, 0.14) 45%, transparent 72%)',
        }}
      />
      <div
        className="animate-dds-radial absolute top-[28%] -right-24 w-[380px] h-[380px] sm:w-[580px] sm:h-[580px] rounded-full"
        style={{
          animationDelay: '3s',
          background:
            'radial-gradient(circle, rgba(14, 165, 233, 0.28) 0%, rgba(29, 78, 216, 0.12) 48%, transparent 72%)',
        }}
      />
      <div
        className="animate-dds-radial absolute -bottom-32 left-1/3 w-[360px] h-[360px] sm:w-[540px] sm:h-[540px] rounded-full"
        style={{
          animationDelay: '5s',
          background:
            'radial-gradient(circle, rgba(245, 158, 11, 0.12) 0%, rgba(37, 99, 235, 0.22) 45%, transparent 72%)',
        }}
      />

      {/* Layer 2: Slowly Moving Electric-Blue Light Waves */}
      <svg
        className="animate-dds-wave-a absolute -left-[12%] top-[8%] w-[124%] h-[340px] sm:h-[460px] opacity-65"
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="ddsWaveGradA" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0" />
            <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="65%" stopColor="#2563EB" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,180 C240,85 480,265 720,175 C960,85 1200,245 1440,155 L1440,360 L0,360 Z"
          fill="url(#ddsWaveGradA)"
        />
        <path
          d="M0,180 C240,85 480,265 720,175 C960,85 1200,245 1440,155"
          fill="none"
          stroke="rgba(125, 211, 252, 0.35)"
          strokeWidth="1.5"
        />
      </svg>

      <svg
        className="animate-dds-wave-b absolute -left-[12%] top-[44%] w-[124%] h-[360px] sm:h-[500px] opacity-55"
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="ddsWaveGradB" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0" />
            <stop offset="40%" stopColor="#0EA5E9" stopOpacity="0.22" />
            <stop offset="72%" stopColor="#60A5FA" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,145 C280,245 560,65 860,170 C1100,250 1280,105 1440,150 L1440,360 L0,360 Z"
          fill="url(#ddsWaveGradB)"
        />
        <path
          d="M0,145 C280,245 560,65 860,170 C1100,250 1280,105 1440,150"
          fill="none"
          stroke="rgba(96, 165, 250, 0.32)"
          strokeWidth="1.25"
        />
      </svg>

      {/* Layer 5: Elegant Animated Neon Light Streaks */}
      <div
        className="animate-dds-streak absolute top-[18%] -left-1/4 w-[520px] h-[2px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.75) 50%, rgba(251, 191, 36, 0.35) 75%, transparent 100%)',
        }}
      />
      <div
        className="animate-dds-streak absolute top-[62%] -left-1/4 w-[440px] h-[1.5px]"
        style={{
          animationDelay: '4.5s',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(96, 165, 250, 0.7) 50%, rgba(125, 211, 252, 0.4) 80%, transparent 100%)',
        }}
      />

      {/* Layer 4: Subtle Floating Glowing Particles */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`animate-dds-particle absolute rounded-full ${p.size} ${p.tone}`}
          style={{
            left: p.left,
            top: p.top,
            animationDelay: p.delay,
            animationDuration: p.duration,
            boxShadow: '0 0 10px rgba(56, 189, 248, 0.65)',
          }}
        />
      ))}

      {/* Subtle Digital Grid Micro-Texture */}
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(186, 230, 253, 0.85) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
};
