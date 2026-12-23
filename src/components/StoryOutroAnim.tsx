import React, { useEffect } from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import { ASSETS } from '../game/storyData';
import { StoryChapter } from '../game/types';

interface StoryOutroAnimProps {
  chapter: StoryChapter;
  nextChapter: StoryChapter | null;
  onComplete: () => void;
}

export const StoryOutroAnim: React.FC<StoryOutroAnimProps> = ({
  chapter,
  nextChapter,
  onComplete,
}) => {
  const isFinale = !nextChapter;

  useEffect(() => {
    const t = window.setTimeout(() => {
      onComplete();
    }, 5200);
    return () => window.clearTimeout(t);
  }, [onComplete]);

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-between overflow-hidden bg-[#0A080C]">
      {/* Warm Sunrise / Sunset Closing Sky */}
      <div
        className={`absolute inset-0 ${
          isFinale
            ? 'bg-gradient-to-b from-[#111827] via-[#78350F] to-[#090D14]'
            : 'bg-gradient-to-b from-[#091224] via-[#4C1D24] to-[#080B12]'
        }`}
      />
      <img
        src={ASSETS.heroKeyart}
        alt={chapter.title}
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-28 mix-blend-screen"
      />

      {/* Rising Sun Glow Animation */}
      <div
        className={`animate-sunrise-rise pointer-events-none absolute bottom-[22%] left-1/2 h-64 w-64 rounded-full blur-[2px] ${
          isFinale
            ? 'bg-gradient-to-t from-amber-500 via-yellow-300 to-white shadow-[0_0_120px_rgba(251,191,36,0.75)]'
            : 'bg-gradient-to-t from-red-500 via-amber-400 to-yellow-100 shadow-[0_0_100px_rgba(249,115,22,0.65)]'
        }`}
      />

      {/* Horizon ground silhouette */}
      <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-28 bg-gradient-to-t from-[#05070D] via-[#070910] to-transparent" />

      {/* Top Cinema Bar */}
      <div className="relative z-10 flex h-16 items-center justify-between border-b border-white/10 bg-black/80 px-6 md:px-12">
        <span className="font-mono-num text-xs tracking-widest text-amber-200">
          PENUTUP · {chapter.code.toUpperCase()} · {chapter.episodeLabel.toUpperCase()}
        </span>
        <button
          type="button"
          onClick={onComplete}
          className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          Lewati Penutup
        </button>
      </div>

      {/* Center Closing Narrative Card */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="animate-cine-text max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.26em] text-amber-300">
            {isFinale
              ? chapter.isSpecial
                ? `${chapter.specialBadge?.toUpperCase() || 'MOVIE SPESIAL'} · TAMAT`
                : 'EPISODE TERAKHIR · TAMAT'
              : `${chapter.episodeLabel.toUpperCase()} SELESAI`}
          </p>
          <h2 className="mt-3 font-display text-4xl font-bold leading-tight text-white md:text-6xl drop-shadow-xl">
            {isFinale
              ? chapter.specialGroup === 'god_speed_love'
                ? 'Lautan Kembali Biru'
                : chapter.specialGroup === 'ten_o_tsugu_mono'
                  ? 'Pewaris Langit Baru'
                  : 'Jalan Surga Selalu Terbuka'
              : chapter.title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-100 md:text-lg">
            {isFinale
              ? chapter.specialGroup === 'god_speed_love'
                ? 'Dengan Hyper Clock Up, meteor kedua berhasil didorong kembali ke 1999. Terima kasih telah menuntaskan bab spesial God Speed Love.'
                : chapter.specialGroup === 'ten_o_tsugu_mono'
                  ? 'Dua puluh tahun telah berlalu, namun semangat Kabuto dan Gatack tetap abadi. Terima kasih telah menuntaskan bab spesial Kabuto 20th.'
                  : '“Nenekku pernah berkata: Matahari takkan pernah redup karena awan gelap.” Tokyo telah diselamatkan — terima kasih telah menuntaskan 49 episode.'
              : nextChapter
                ? `Bersambung ke ${nextChapter.code} (${nextChapter.episodeLabel}): “${nextChapter.title}”`
                : 'Pertarungan selesai.'}
          </p>

          <button
            type="button"
            onClick={onComplete}
            className="mt-7 inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-3 font-display text-sm font-bold tracking-wider text-white hover:bg-red-500 transition cursor-pointer"
          >
            Lihat Hasil Pertarungan
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Cinema Bar */}
      <div className="relative z-10 flex h-14 items-center justify-center border-t border-white/10 bg-black/80 px-6 text-xs text-slate-400">
        {isFinale ? 'Kamen Rider Kabuto: Clock Up Chronicle · FINALE' : `${chapter.location} · Cerita Berlanjut...`}
      </div>
    </div>
  );
};
