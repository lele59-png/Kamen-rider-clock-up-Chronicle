import React from 'react';
import { ChevronRight, Home, RotateCcw, Star } from 'lucide-react';
import { BattleResult } from '../game/types';

interface ResultModalProps {
  result: BattleResult;
  hasNextChapter: boolean;
  onNextChapter: () => void;
  onReplay: () => void;
  onMenu: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  result,
  hasNextChapter,
  onNextChapter,
  onReplay,
  onMenu,
}) => {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0F1623] p-6 text-center shadow-2xl">
        <p className="text-xs font-medium tracking-wide text-cyan-300">
          {result.mode === 'story' ? `Story Mode · Bab ${result.chapterId}` : `Mode Arena · ${result.arenaPresetName}`}
        </p>
        <h2
          className={`mt-1 font-display text-3xl font-bold ${
            result.victory ? 'text-amber-300' : 'text-rose-400'
          }`}
        >
          {result.victory ? 'Misi Selesai!' : 'Tumbang di Pertarungan'}
        </h2>

        {result.victory && (
          <div className="mt-4 flex items-center justify-center gap-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`h-8 w-8 ${
                  s <= result.stars ? 'fill-amber-400 text-amber-300' : 'text-slate-700'
                }`}
              />
            ))}
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-lg border border-slate-800 bg-[#141D2E] p-3">
            <div className="text-xs text-slate-400">Skor Akhir</div>
            <div className="font-mono-num text-xl font-bold text-white">{result.score}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#141D2E] p-3">
            <div className="text-xs text-slate-400">Kombo Maksimal</div>
            <div className="font-mono-num text-xl font-bold text-amber-300">{result.maxCombo}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#141D2E] p-3">
            <div className="text-xs text-slate-400">Aktivasi Clock Up</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300">{result.clockUpUses}x</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#141D2E] p-3">
            <div className="text-xs text-slate-400">Waktu</div>
            <div className="font-mono-num text-xl font-bold text-white">{result.elapsedSec} detik</div>
          </div>
        </div>

        {typeof result.zecterPointsEarned === 'number' && result.zecterPointsEarned > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-amber-400/35 bg-amber-950/35 px-4 py-2.5 text-sm">
            <span className="font-medium text-amber-200">Hadiah Zecter Points</span>
            <span className="font-mono-num font-bold text-amber-300">+{result.zecterPointsEarned} ZP</span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {result.victory && hasNextChapter && (
            <button
              type="button"
              onClick={onNextChapter}
              className="flex items-center justify-center gap-2 rounded-lg bg-red-600 py-3 font-display text-sm font-bold text-white hover:bg-red-500 cursor-pointer"
            >
              Lanjut ke Bab Berikutnya
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onReplay}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Main Lagi
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Menu Utama
          </button>
        </div>
      </div>
    </div>
  );
};
