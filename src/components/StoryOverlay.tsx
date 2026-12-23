import React, { useState } from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import { ASSETS } from '../game/storyData';
import { DialogueLine, StoryChapter } from '../game/types';

interface StoryOverlayProps {
  chapter: StoryChapter;
  phase: 'intro' | 'outro';
  dialogues: DialogueLine[];
  onComplete: () => void;
}

export const StoryOverlay: React.FC<StoryOverlayProps> = ({
  chapter,
  phase,
  dialogues,
  onComplete,
}) => {
  const [idx, setIdx] = useState(0);
  const current = dialogues[idx] || dialogues[0];
  const isLast = idx >= dialogues.length - 1;

  // Identify the two characters meeting face-to-face in this episode!
  const leftLine = dialogues.find((d) => d.side === 'left' && d.portrait !== 'narrator');
  const rightLine = dialogues.find((d) => d.side === 'right' && d.portrait !== 'narrator');
  const leftPortrait = leftLine ? ASSETS.portraits[leftLine.portrait] : '';
  const rightPortrait = rightLine ? ASSETS.portraits[rightLine.portrait] : '';

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setIdx((v) => v + 1);
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between bg-gradient-to-t from-[#070A12]/95 via-[#090D14]/60 to-[#090D14]/78 p-5 md:p-10">
      {/* Top chapter header */}
      <div className="flex items-start justify-between gap-4">
        <div className="rounded-lg border border-white/10 bg-[#0D1420]/90 px-4 py-2.5">
          <p className="text-xs text-cyan-300">
            {chapter.code} · {chapter.episodeLabel} · {chapter.location} ·{' '}
            {phase === 'intro' ? 'Pertemuan & Cerita' : 'Dialog Penutup'}
          </p>
          <h2 className="font-display text-lg font-bold text-white">{chapter.title}</h2>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0D1420]/90 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition cursor-pointer whitespace-nowrap"
        >
          <FastForward className="h-3.5 w-3.5" />
          Lewati
        </button>
      </div>

      {/* Dual-Character Face-to-Face Meeting Stage + Dialogue Box */}
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
        {/* Two characters standing opposite each other! */}
        {(leftPortrait || rightPortrait) && (
          <div className="flex items-end justify-between px-2 md:px-6 pointer-events-none">
            {leftPortrait ? (
              <div
                className={`flex flex-col items-start transition-all duration-300 ${
                  current.side === 'left'
                    ? 'scale-105 opacity-100'
                    : current.side === 'center'
                      ? 'scale-95 opacity-80'
                      : 'scale-92 opacity-50'
                }`}
              >
                <div
                  className={`h-24 w-24 overflow-hidden rounded-xl border-2 bg-slate-900 shadow-2xl md:h-36 md:w-36 ${
                    current.side === 'left' ? 'border-red-400' : 'border-slate-700'
                  }`}
                >
                  <img
                    src={leftPortrait}
                    alt={leftLine?.speaker || ''}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            ) : (
              <div />
            )}

            {rightPortrait && (
              <div
                className={`flex flex-col items-end transition-all duration-300 ${
                  current.side === 'right'
                    ? 'scale-105 opacity-100'
                    : current.side === 'center'
                      ? 'scale-95 opacity-80'
                      : 'scale-92 opacity-50'
                }`}
              >
                <div
                  className={`h-24 w-24 overflow-hidden rounded-xl border-2 bg-slate-900 shadow-2xl md:h-36 md:w-36 ${
                    current.side === 'right' ? 'border-cyan-400' : 'border-slate-700'
                  }`}
                >
                  <img
                    src={rightPortrait}
                    alt={rightLine?.speaker || ''}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Crisp Dialogue Panel */}
        <div className="rounded-xl border border-slate-700/85 bg-[#0D1420]/96 p-5 shadow-2xl md:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="font-display text-xl font-bold text-white">{current.speaker}</span>
              <span className="mx-2 text-slate-600">·</span>
              <span className="text-xs text-amber-300">{current.role}</span>
            </div>
            <span className="font-mono-num text-xs text-slate-400">
              {idx + 1} / {dialogues.length}
            </span>
          </div>

          <p className="mt-3 text-base leading-relaxed text-slate-100 md:text-lg">
            {current.text}
          </p>

          <div className="mt-5 flex items-center justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 font-display text-sm font-bold tracking-wide text-white hover:bg-red-500 transition cursor-pointer"
            >
              {isLast
                ? phase === 'intro'
                  ? 'Bersiap Henshin!'
                  : 'Lihat Animasi Penutup'
                : 'Lanjut'}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
