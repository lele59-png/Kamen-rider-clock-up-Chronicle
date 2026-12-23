import React, { useEffect, useState } from 'react';
import { FastForward } from 'lucide-react';
import { ASSETS } from '../game/storyData';
import { StoryChapter } from '../game/types';

interface StoryIntroAnimProps {
  chapter: StoryChapter;
  onComplete: () => void;
}

export const StoryIntroAnim: React.FC<StoryIntroAnimProps> = ({ chapter, onComplete }) => {
  const [displayYear, setDisplayYear] = useState(chapter.id === 1 ? 1999 : 2006);

  // Smooth year counter animation for Episode 1 (1999 Shibuya Meteor -> 2006!)
  useEffect(() => {
    let yearTimer: number | undefined;
    if (chapter.id === 1) {
      let y = 1999;
      yearTimer = window.setInterval(() => {
        y += 1;
        setDisplayYear(Math.min(2006, y));
        if (y >= 2006 && yearTimer) window.clearInterval(yearTimer);
      }, 360);
    }
    const endTimer = window.setTimeout(() => {
      onComplete();
    }, 4500);

    return () => {
      if (yearTimer) window.clearInterval(yearTimer);
      window.clearTimeout(endTimer);
    };
  }, [chapter.id, onComplete]);

  const isMeteor = chapter.introTheme === 'meteor';
  const isBistro = chapter.introTheme === 'bistro';
  const isZect = chapter.introTheme === 'zect';
  const isShadow = chapter.introTheme === 'shadow';

  const bgGradient = isBistro
    ? 'from-[#2A1510] via-[#4A261B] to-[#0E0D12]'
    : isZect
      ? 'from-[#071521] via-[#0F2438] to-[#070B12]'
      : isShadow
        ? 'from-[#18070B] via-[#0B0D14] to-[#05060A]'
        : 'from-[#081322] via-[#131B2E] to-[#060910]';

  const accentText = isBistro
    ? 'text-amber-300'
    : isZect
      ? 'text-cyan-300'
      : isShadow
        ? 'text-red-400'
        : 'text-sky-300';

  return (
    <div className={`absolute inset-0 z-40 flex flex-col justify-between overflow-hidden bg-gradient-to-b ${bgGradient}`}>
      {/* Subtle key art silhouette backdrop */}
      <img
        src={ASSETS.heroKeyart}
        alt={chapter.title}
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-screen scale-105"
      />

      {/* Animated scene FX layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Meteor Strike Animation (Episode 1-2!) */}
        {(isMeteor || chapter.introTheme === 'storm') && (
          <>
            <div className="animate-meteor-dive absolute top-1/2 left-1/2 h-3 w-[44vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-l from-white via-amber-400 to-transparent shadow-[0_0_40px_rgba(251,146,60,0.9)]" />
            <div className="animate-meteor-dive absolute top-[44%] left-[56%] h-1.5 w-[28vw] rounded-full bg-gradient-to-l from-cyan-100 via-sky-400 to-transparent opacity-80" />
            <div className="animate-impact-ring absolute top-[56%] left-1/2 h-64 w-64 rounded-full border-4 border-amber-300/80 shadow-[0_0_60px_rgba(251,146,60,0.55)]" />
            <div className="animate-impact-ring absolute top-[56%] left-1/2 h-96 w-96 rounded-full border-2 border-cyan-300/55" />
          </>
        )}

        {/* ZECT Tactical Scanner Animation */}
        {isZect && (
          <div
            className="animate-scan-sweep absolute right-0 left-0 h-32 bg-gradient-to-b from-transparent via-cyan-400/20 to-transparent"
          />
        )}

        {/* Shadow / Final Arc Crimson Pulse Ring */}
        {isShadow && (
          <>
            <div className="animate-impact-ring absolute top-1/2 left-1/2 h-72 w-72 rounded-full border-2 border-red-500/75 shadow-[0_0_80px_rgba(239,68,68,0.45)]" />
            <div className="animate-scan-sweep absolute right-0 left-0 h-28 bg-gradient-to-b from-transparent via-red-500/18 to-transparent" />
          </>
        )}

        {/* Bistro Sunset Golden Horizon Band */}
        {isBistro && (
          <div className="absolute right-0 bottom-[26%] left-0 h-44 bg-gradient-to-t from-amber-500/25 via-orange-400/12 to-transparent" />
        )}

        {/* Stylized subtle vertical SVG speed/rain streaks */}
        <svg className="absolute inset-0 h-full w-full opacity-25" preserveAspectRatio="none">
          <defs>
            <linearGradient id="streakGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(186,230,253,0)" />
              <stop offset="50%" stopColor="rgba(186,230,253,0.7)" />
              <stop offset="100%" stopColor="rgba(186,230,253,0)" />
            </linearGradient>
          </defs>
          {Array.from({ length: 18 }).map((_, i) => (
            <line
              key={i}
              x1={`${(i * 5.8 + 2) % 100}%`}
              y1={`${(i * 19) % 70}%`}
              x2={`${(i * 5.8 + 2) % 100}%`}
              y2={`${((i * 19) % 70) + 22}%`}
              stroke="url(#streakGrad)"
              strokeWidth={i % 3 === 0 ? '2' : '1'}
            />
          ))}
        </svg>
      </div>

      {/* Top Cinema Letterbox Bar */}
      <div className="relative z-10 flex h-16 items-center justify-between bg-black/85 px-6 md:px-12 border-b border-white/10">
        <span className="font-mono-num text-xs tracking-widest text-slate-300">
          {chapter.code.toUpperCase()} · {chapter.episodeLabel.toUpperCase()} · {chapter.location.toUpperCase()}
        </span>
        <button
          type="button"
          onClick={onComplete}
          className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15 transition cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          Lewati Animasi
        </button>
      </div>

      {/* Center Animated Opening Card */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="animate-cine-text max-w-3xl">
          {(chapter.id === 1 || chapter.isSpecial) && (
            <div className="font-mono-num mb-3 text-3xl font-bold tracking-[0.2em] text-amber-300 md:text-5xl drop-shadow-[0_0_24px_rgba(251,191,36,0.55)]">
              {chapter.id === 1 ? displayYear : chapter.year}
            </div>
          )}
          <p className={`text-sm font-semibold tracking-[0.22em] ${accentText}`}>
            {chapter.introHeadline}
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-tight text-white md:text-6xl [text-wrap:balance] drop-shadow-lg">
            {chapter.title}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-200 md:text-lg">
            {chapter.introSubline}
          </p>
        </div>
      </div>

      {/* Bottom Cinema Letterbox Bar */}
      <div className="relative z-10 flex h-16 items-center justify-center bg-black/85 px-6 border-t border-white/10">
        <p className="text-xs text-slate-400 tracking-wide">
          {chapter.episodeLabel} · Memasuki alur cerita dalam sekejap...
        </p>
      </div>
    </div>
  );
};
