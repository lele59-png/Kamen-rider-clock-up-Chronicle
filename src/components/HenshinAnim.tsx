import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Sparkles } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { StoryChapter } from '../game/types';

interface HenshinAnimProps {
  chapter: StoryChapter;
  onTriggerBurst: () => void;
  onComplete: () => void;
}

export const HenshinAnim: React.FC<HenshinAnimProps> = ({
  chapter,
  onTriggerBurst,
  onComplete,
}) => {
  const [stage, setStage] = useState<'ready' | 'orbit' | 'catch' | 'dock' | 'fade' | 'done'>('ready');
  const timersRef = useRef<number[]>([]);
  const isGatack = chapter.playerRider === 'gatack';
  const hasTwoRiders = chapter.hasGatackAlly;
  const humanName = hasTwoRiders
    ? 'Tendou Souji & Arata Kagami'
    : isGatack
      ? 'Arata Kagami'
      : 'Tendou Souji';
  const maskedName = hasTwoRiders
    ? 'Kabuto & Gatack · Masked Form'
    : isGatack
      ? 'Gatack Masked Form'
      : 'Kabuto Masked Form';
  const zecterLabel = hasTwoRiders
    ? 'KABUTO & GATACK ZECTER'
    : isGatack
      ? 'GATACK ZECTER'
      : 'KABUTO ZECTER';
  const accent = isGatack ? '#3B82F6' : '#EF4444';

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const handleSkip = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    onComplete();
  };

  const triggerHenshin = () => {
    if (stage !== 'ready') return;
    soundEngine.unlock();
    soundEngine.playDash();
    onTriggerBurst();
    setStage('orbit');
    timersRef.current.push(window.setTimeout(() => setStage('catch'), 1350));
    timersRef.current.push(window.setTimeout(() => setStage('dock'), 1900));
    timersRef.current.push(window.setTimeout(() => setStage('fade'), 2350));
    timersRef.current.push(window.setTimeout(() => setStage('done'), 3350));
    timersRef.current.push(window.setTimeout(() => onComplete(), 4400));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stage === 'ready' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        triggerHenshin();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col justify-between overflow-hidden">
      {/* Subtle transparent top & bottom vignette so the live 3D Riders & flying Zecter stay crystal clear center-screen! */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060912]/88 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#060912]/94 via-[#060912]/62 to-transparent" />

      {/* Brief radiant Henshin impact flash ring right when Armor fades in */}
      {stage === 'fade' && (
        <div
          className="animate-screen-flash pointer-events-none absolute inset-0"
          style={{
            background: isGatack
              ? 'radial-gradient(circle, rgba(59,130,246,0.42), transparent 65%)'
              : 'radial-gradient(circle, rgba(239,68,68,0.42), transparent 65%)',
          }}
        />
      )}

      {/* Top Cinema Header */}
      <div className="relative z-10 flex items-center justify-between px-6 py-4 md:px-12">
        <div className="rounded-lg border border-white/15 bg-black/55 px-3.5 py-1.5">
          <span className="text-xs font-mono-num tracking-widest text-cyan-300">
            {chapter.code.toUpperCase()} · {chapter.episodeLabel.toUpperCase()} · HENSHIN
          </span>
        </div>
        <button
          type="button"
          onClick={handleSkip}
          className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/60 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          Lewati
        </button>
      </div>

      {/* Bottom Dock (keeps center 100% open for the front-facing 3D camera!) */}
      <div className="relative z-10 flex flex-col items-center justify-end px-6 pb-7 text-center">
        <p className="text-xs font-semibold tracking-[0.22em] text-amber-300 drop-shadow">
          {stage === 'ready'
            ? `WUJUD MANUSIA · ${humanName.toUpperCase()}`
            : stage === 'orbit'
              ? `${zecterLabel} MENGELILINGI...`
              : stage === 'catch'
                ? 'POSE TANGKAP ZECTER!'
                : stage === 'dock'
                  ? 'KUNCI KE ZECTER BELT!'
                  : stage === 'fade'
                    ? 'TRANSFORMASI KE MASKED FORM (ARMOR FORM)...'
                    : 'TEKAN CAST OFF DI PERTARUNGAN UNTUK RIDER FORM!'}
        </p>

        <h2 className="mt-1 font-display text-3xl font-bold tracking-wider text-white md:text-5xl drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)]">
          {stage === 'ready'
            ? '“HENSHIN!”'
            : stage === 'orbit'
              ? 'ZECTER MENDATANG!'
              : stage === 'catch'
                ? 'TERTANGKAP!'
                : stage === 'dock'
                  ? '“HENSHIN!”'
                  : stage === 'fade'
                    ? 'ARMOR TERBENTUK!'
                    : maskedName}
        </h2>

        {stage === 'ready' && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={triggerHenshin}
              className="flex items-center gap-2.5 rounded-xl border-2 border-amber-300 px-8 py-3.5 font-display text-base font-bold tracking-widest text-white shadow-[0_0_28px_rgba(239,68,68,0.6)] hover:scale-[1.03] active:scale-[0.98] transition cursor-pointer md:text-lg"
              style={{ backgroundColor: accent }}
            >
              <Sparkles className="h-5 w-5" />
              PASANG ZECTER · HENSHIN!
            </button>
            <p className="text-[11px] text-slate-300">
              {hasTwoRiders
                ? 'Kedua Rider menghadap kamera · Klik atau tekan Enter / Spasi'
                : 'Klik tombol di atas atau tekan Enter / Spasi'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
