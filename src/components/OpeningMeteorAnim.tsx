import React, { useEffect, useState } from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import { ASSETS } from '../game/storyData';

interface OpeningMeteorAnimProps {
  onComplete: () => void;
}

const SCENES = [
  {
    id: 0,
    tag: 'TAHUN 1999 · LUAR ANGKASA',
    headline: 'Meteor Misterius Membawa Telur Worm ke Bumi',
    subline:
      'Dari kedalaman angkasa gelap, batu meteor raksasa meluncur menuju Bumi — membawa kapsul telur makhluk parasit bernama Worm di dalamnya.',
  },
  {
    id: 1,
    tag: 'MEMASUKI ATMOSFER · LANGIT TOKYO',
    headline: 'Terbakar di Langit Shibuya',
    subline:
      'Meteor menembus awan malam dengan nyala api jingga. Di dalamnya, telur-telur Worm berkilau hijau menunggu momen hantaman.',
  },
  {
    id: 2,
    tag: 'HANTAMAN BESAR · SHIBUYA 1999',
    headline: 'Tragedi Kawah Shibuya',
    subline:
      'Ledakan kolosal meratakan pusat kota Shibuya dalam sekejap. Langit menjadi merah dan dunia berubah selamanya.',
  },
  {
    id: 3,
    tag: 'DI DALAM KAWAH · TELUR MENETAS',
    headline: 'Telur Worm Pecah & Bangkit ke Dunia',
    subline:
      'Tujuh tahun berikutnya, telur-telur Worm di bawah kawah menetas menjadi monster yang mampu meniru wujud manusia.',
  },
  {
    id: 4,
    tag: '1999 → 2006 · CLOCK UP DIMULAI',
    headline: 'Kamen Rider Kabuto: Clock Up Chronicle',
    subline:
      'Tetesan hujan membeku di udara. Seorang pria yang berjalan di jalan surga siap melindungi masa depan umat manusia.',
  },
];

export const OpeningMeteorAnim: React.FC<OpeningMeteorAnimProps> = ({ onComplete }) => {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [year, setYear] = useState(1999);

  useEffect(() => {
    const timers: number[] = [
      window.setTimeout(() => setSceneIdx(1), 3000),
      window.setTimeout(() => setSceneIdx(2), 6000),
      window.setTimeout(() => setSceneIdx(3), 9000),
      window.setTimeout(() => setSceneIdx(4), 12200),
      window.setTimeout(() => onComplete(), 16200),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [onComplete]);

  // Smooth year counter in final scene (1999 -> 2006)
  useEffect(() => {
    if (sceneIdx !== 4) return;
    let current = 1999;
    const iv = window.setInterval(() => {
      current += 1;
      setYear(Math.min(2006, current));
      if (current >= 2006) window.clearInterval(iv);
    }, 280);
    return () => window.clearInterval(iv);
  }, [sceneIdx]);

  const current = SCENES[sceneIdx];

  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#050811]">
      {/* Scene Dynamic Background Layer */}
      <div
        className={`absolute inset-0 transition-colors duration-700 ${
          sceneIdx === 0
            ? 'bg-gradient-to-b from-[#03050C] via-[#071127] to-[#0B1C3D]'
            : sceneIdx === 1
              ? 'bg-gradient-to-b from-[#1A0D10] via-[#3A1610] to-[#0A0E18]'
              : sceneIdx === 2
                ? 'bg-gradient-to-b from-[#3B120B] via-[#69220C] to-[#090C14]'
                : sceneIdx === 3
                  ? 'bg-gradient-to-b from-[#07120E] via-[#0E241B] to-[#06080D]'
                  : 'bg-gradient-to-b from-[#061322] via-[#0B2234] to-[#05070E]'
        }`}
      />

      {/* Stars in Space Scene */}
      {sceneIdx === 0 && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-75" preserveAspectRatio="none">
          {Array.from({ length: 42 }).map((_, i) => (
            <circle
              key={i}
              cx={`${(i * 19.7 + 5) % 98}%`}
              cy={`${(i * 23.3 + 7) % 72}%`}
              r={i % 5 === 0 ? 1.8 : 1.1}
              fill={i % 7 === 0 ? '#BAE6FD' : '#FFFFFF'}
              opacity={0.4 + (i % 5) * 0.14}
            />
          ))}
        </svg>
      )}

      {/* Scene 0 & 1: Curved Earth Horizon + Meteor Carrying Glowing Worm Eggs */}
      {(sceneIdx === 0 || sceneIdx === 1) && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Glowing Earth Curve at bottom */}
          <div
            className={`absolute left-1/2 -bottom-[42vh] h-[64vh] w-[140vw] -translate-x-1/2 rounded-full border-t-4 transition-all duration-700 ${
              sceneIdx === 0
                ? 'border-sky-300/75 bg-gradient-to-b from-[#164E63] via-[#0C254A] to-[#030712] shadow-[0_-20px_90px_rgba(56,189,248,0.45)]'
                : 'border-amber-400/75 bg-gradient-to-b from-[#451A03] via-[#1E1418] to-[#070A12] shadow-[0_-20px_90px_rgba(251,146,60,0.48)]'
            }`}
          />

          {/* Animated Meteor Rock carrying 3 Glowing Green Worm Egg Pods! */}
          <div
            key={`meteor-${sceneIdx}`}
            className="animate-meteor-space absolute top-[34%] left-[42%]"
          >
            {/* Fiery Meteor Trail */}
            <div className="absolute top-1/2 right-12 h-16 w-[38vw] -translate-y-1/2 rounded-full bg-gradient-to-l from-white via-amber-400/90 to-transparent blur-[2px]" />
            <div className="absolute top-1/2 right-14 h-8 w-[30vw] -translate-y-1/2 rounded-full bg-gradient-to-l from-emerald-200/90 via-lime-400/60 to-transparent" />

            {/* Meteor Core SVG with Embedded Worm Eggs */}
            <svg viewBox="0 0 180 120" className="relative z-10 h-28 w-44 md:h-36 md:w-56 drop-shadow-[0_0_28px_rgba(251,146,60,0.85)]">
              {/* Jagged Meteoroid Shell */}
              <polygon
                points="28,38 72,14 128,18 164,52 146,96 86,108 32,92 14,62"
                fill="#2D2624"
                stroke="#F59E0B"
                strokeWidth="3"
              />
              {/* Molten Cracks */}
              <path d="M52 24 L82 60 L132 48" stroke="#FB923C" strokeWidth="3" fill="none" />
              <path d="M40 78 L92 72 L138 86" stroke="#FBBF24" strokeWidth="2.5" fill="none" />

              {/* 3 Glowing Green Worm Eggs inside the Meteor! */}
              <g className="animate-egg-pulse">
                <ellipse cx="78" cy="52" rx="14" ry="19" fill="#14532D" stroke="#84CC16" strokeWidth="2.5" />
                <ellipse cx="78" cy="52" rx="7" ry="10" fill="#BEF264" opacity="0.85" />
              </g>
              <g className="animate-egg-pulse">
                <ellipse cx="114" cy="46" rx="12" ry="16" fill="#14532D" stroke="#4ADE80" strokeWidth="2.5" />
                <ellipse cx="114" cy="46" rx="6" ry="8" fill="#BBF7D0" opacity="0.85" />
              </g>
              <g className="animate-egg-pulse">
                <ellipse cx="102" cy="78" rx="11" ry="14" fill="#14532D" stroke="#A3E635" strokeWidth="2.2" />
                <ellipse cx="102" cy="78" rx="5" ry="7" fill="#D9F99D" opacity="0.85" />
              </g>
            </svg>
          </div>
        </div>
      )}

      {/* Scene 2: Shibuya Meteor Impact Explosion! */}
      {sceneIdx === 2 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={ASSETS.heroKeyart}
            alt="Hantaman meteor Shibuya"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-screen"
          />
          <div className="animate-meteor-dive absolute top-1/2 left-1/2 h-4 w-[48vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-l from-white via-amber-400 to-transparent shadow-[0_0_50px_rgba(251,146,60,0.95)]" />
          <div className="animate-impact-ring absolute top-[56%] left-1/2 h-72 w-72 rounded-full border-8 border-amber-300 shadow-[0_0_100px_rgba(251,146,60,0.85)]" />
          <div className="animate-impact-ring absolute top-[56%] left-1/2 h-[26rem] w-[26rem] rounded-full border-4 border-lime-400/75 shadow-[0_0_70px_rgba(132,204,22,0.5)]" />
          {/* Shibuya silhouette skyline */}
          <div className="absolute right-0 bottom-16 left-0 flex items-end justify-around opacity-75 px-4">
            {[72, 118, 86, 152, 64, 128, 94, 140, 76, 108].map((h, i) => (
              <div key={i} className="w-8 bg-[#090B12] md:w-14" style={{ height: `${h}px` }} />
            ))}
          </div>
        </div>
      )}

      {/* Scene 3: Hatching Worm Eggs in Smoking Crater! */}
      {sceneIdx === 3 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-x-0 bottom-16 h-44 bg-gradient-to-t from-emerald-950/85 via-lime-900/20 to-transparent" />
          <div className="relative z-10 flex items-end justify-center gap-8 md:gap-16 pb-10">
            {[0, 1, 2].map((i) => (
              <div key={i} className="relative flex flex-col items-center">
                {/* Shadow Worm Silhouette Rising Out */}
                <svg
                  viewBox="0 0 100 120"
                  className="animate-worm-rise mb-1 h-28 w-24 md:h-36 md:w-28 drop-shadow-[0_0_24px_rgba(132,204,22,0.75)]"
                >
                  <ellipse cx="50" cy="30" rx="14" ry="18" fill="#1F2937" stroke="#84CC16" strokeWidth="2.5" />
                  <circle cx="44" cy="28" r="3" fill="#BEF264" />
                  <circle cx="56" cy="28" r="3" fill="#BEF264" />
                  <path d="M36 50 Q50 42 64 50 L68 92 L32 92 Z" fill="#14532D" stroke="#4ADE80" strokeWidth="2" />
                  <path d="M32 58 L14 78" stroke="#84CC16" strokeWidth="4" strokeLinecap="round" />
                  <path d="M68 58 L86 78" stroke="#84CC16" strokeWidth="4" strokeLinecap="round" />
                </svg>

                {/* Split Cracked Worm Egg Shells */}
                <div className="relative flex h-12 w-24 items-center justify-center">
                  <div className="animate-shell-left h-12 w-12 rounded-l-full border-2 border-lime-400 bg-emerald-950/95" />
                  <div className="animate-shell-right h-12 w-12 rounded-r-full border-2 border-lime-400 bg-emerald-950/95" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scene 4: 7 Years Later — Clock Up & Kabuto Reveal */}
      {sceneIdx === 4 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={ASSETS.heroKeyart}
            alt="Kamen Rider Kabuto di Shibuya 2006"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-72"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/35 to-[#050811]/75" />
          <div className="animate-impact-ring absolute top-1/2 left-1/2 h-80 w-80 rounded-full border-2 border-cyan-300/75" />
        </div>
      )}

      {/* Top Cinema Letterbox Header */}
      <div className="relative z-20 flex h-16 items-center justify-between border-b border-white/10 bg-black/85 px-6 md:px-12">
        <div className="flex items-center gap-3 text-xs font-mono-num tracking-widest text-slate-300">
          <span>PROLOG</span>
          <span className="text-slate-600">·</span>
          <span>
            {sceneIdx + 1} / {SCENES.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onComplete}
          className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          Lewati Prolog
        </button>
      </div>

      {/* Center Story Narration Overlay */}
      <div className="relative z-20 flex flex-1 flex-col items-center justify-end px-6 pb-8 text-center">
        {sceneIdx === 4 && (
          <div className="font-mono-num mb-2 text-5xl font-bold tracking-[0.22em] text-cyan-300 md:text-6xl drop-shadow-[0_0_24px_rgba(34,211,238,0.65)]">
            {year}
          </div>
        )}
        <p className="text-xs font-semibold tracking-[0.22em] text-amber-300">{current.tag}</p>
        <h2 className="mt-2 max-w-3xl font-display text-3xl font-bold text-white md:text-5xl [text-wrap:balance] drop-shadow-lg">
          {current.headline}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 md:text-base">
          {current.subline}
        </p>

        {/* Progress dots + manual Next button */}
        <div className="mt-5 flex items-center gap-4">
          <div className="flex items-center gap-2">
            {SCENES.map((s) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  s.id === sceneIdx ? 'w-8 bg-amber-400' : s.id < sceneIdx ? 'w-3 bg-cyan-400' : 'w-3 bg-slate-600'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => (sceneIdx < SCENES.length - 1 ? setSceneIdx((i) => i + 1) : onComplete())}
            className="flex items-center gap-1 rounded-lg bg-red-600 px-4 py-1.5 font-display text-xs font-bold text-white hover:bg-red-500 transition cursor-pointer"
          >
            {sceneIdx < SCENES.length - 1 ? 'Lanjut' : 'Masuk Game'}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Cinema Bar */}
      <div className="relative z-20 flex h-12 items-center justify-center border-t border-white/10 bg-black/85 px-6 text-[11px] tracking-wide text-slate-400">
        Asal-usul Worm & Kamen Rider Kabuto · 1999 – 2006
      </div>
    </div>
  );
};
