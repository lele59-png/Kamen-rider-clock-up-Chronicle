import React, { useEffect } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { PlayableRiderId } from '../game/types';

interface ZecterBeltModalProps {
  riderId: PlayableRiderId;
  isHyper: boolean;
  isClockUp: boolean;
  beltStep: 0 | 1 | 2 | 3;
  targetDist: number;
  episodeLabel?: string;
  onPressButton: (step: 1 | 2 | 3) => void;
  onFlipHorn: () => void;
  onCancel: () => void;
}

export const ZecterBeltModal: React.FC<ZecterBeltModalProps> = ({
  riderId,
  isHyper,
  isClockUp,
  beltStep,
  targetDist,
  episodeLabel,
  onPressButton,
  onFlipHorn,
  onCancel,
}) => {
  const isGatack = riderId === 'gatack';
  const isTheBee = riderId === 'thebee';
  const isDarkKabuto = riderId === 'dark_kabuto';
  const isCloseRange = targetDist > 0 && targetDist <= 5.5;
  const hornReady = beltStep === 3;

  // Direct keyboard control of the Zecter Belt: 1 -> 2 -> 3 -> Enter/Space/I/E!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.code === 'Digit1' || e.code === 'Numpad1') {
        e.preventDefault();
        onPressButton(1);
      } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
        e.preventDefault();
        onPressButton(2);
      } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
        e.preventDefault();
        onPressButton(3);
      } else if (
        hornReady &&
        (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyI' || e.code === 'KeyE')
      ) {
        e.preventDefault();
        onFlipHorn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hornReady, onCancel, onFlipHorn, onPressButton]);

  const primaryColor = isGatack
    ? '#1D4ED8'
    : isTheBee
      ? '#D97706'
      : isDarkKabuto
        ? '#7F1D1D'
        : isHyper
          ? '#EF4444'
          : '#DC2626';
  const trimGold = isHyper || isTheBee ? '#F59E0B' : isDarkKabuto ? '#475569' : '#CBD5E1';
  const eyeColor = isGatack ? '#F97316' : isTheBee ? '#38BDF8' : isDarkKabuto ? '#FACC15' : '#22D3EE';
  const beltTitle = isGatack
    ? 'GATACK ZECTER BELT'
    : isTheBee
      ? 'THEBEE ZECTER'
      : isDarkKabuto
        ? 'DARK KABUTO ZECTER BELT'
        : isHyper
          ? 'HYPER KABUTO ZECTER BELT'
          : 'KABUTO ZECTER BELT';

  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex flex-col items-center justify-end p-3 md:p-5 bg-gradient-to-t from-black/92 via-black/52 to-transparent">
      {/* Distance & Combo Status Readout */}
      <div className="mb-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs font-semibold tracking-wide">
        <span className={isClockUp ? 'text-cyan-300' : 'text-amber-300'}>
          {isClockUp ? 'CLOCK UP × RIDER KICK (+30% DMG)' : `${beltTitle}${episodeLabel ? ` · ${episodeLabel}` : ''}`}
        </span>
        <span className="text-slate-600">·</span>
        <span className={isCloseRange ? 'text-amber-300' : 'text-cyan-200'}>
          {targetDist > 0
            ? `${targetDist.toFixed(1)}m · ${isCloseRange ? 'Jarak Dekat (Roundhouse)' : 'Jarak Jauh (Lompat Terjang)'}`
            : 'Siap Meluncur'}
        </span>
      </div>

      {/* Series-Accurate Sculpted Zecter Belt Strap Assembly */}
      <div className="relative w-full max-w-3xl">
        {/* Top chrome cancel tag */}
        <div className="mb-1.5 flex items-center justify-between px-2">
          <span className="text-[11px] font-display font-bold tracking-widest text-slate-300">
            {isGatack
              ? 'GESER MANDIBULA STAG BEETLE KE SAMPING'
              : isHyper
                ? 'HYPER ZECTER & KABUTO ZECTER TERPASANG'
                : 'TEKAN TOMBOL 1 · 2 · 3 LALU GESER TANDUK'}
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-1 rounded-md border border-slate-600 bg-black/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Batal
          </button>
        </div>

        {/* Continuous Brushed Chrome Rider Belt Strap */}
        <div className="relative flex flex-col items-center gap-3 rounded-2xl border-2 border-slate-400/80 bg-gradient-to-b from-[#64748B] via-[#334155] to-[#1E293B] px-4 py-3 shadow-[0_18px_50px_rgba(0,0,0,0.9)] md:flex-row md:justify-between md:px-6 md:py-4">
          {/* Metallic strap rivets */}
          <div className="pointer-events-none absolute inset-x-3 top-2 flex justify-between opacity-55">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-200" />
            <span className="h-1.5 w-1.5 rounded-full bg-slate-200" />
            <span className="h-1.5 w-1.5 rounded-full bg-slate-200" />
          </div>

          {/* Left Section: Optional Hyper Zecter Unit + Authentic Colored 1-2-3 Tactile Buttons */}
          <div className="flex w-full items-center justify-center gap-2.5 md:w-auto">
            {isHyper && (
              <div className="hidden sm:flex flex-col items-center rounded-xl border-2 border-amber-300 bg-gradient-to-b from-amber-500 via-yellow-600 to-amber-800 px-2.5 py-2 shadow-lg">
                <svg viewBox="0 0 48 48" className="h-10 w-10" aria-hidden="true">
                  <ellipse cx="24" cy="28" rx="14" ry="12" fill="#DC2626" stroke="#FDE047" strokeWidth="2.5" />
                  <path d="M24 22 L24 4 M24 8 L14 2 M24 8 L34 2" stroke="#FDE047" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                  <circle cx="18" cy="26" r="3" fill="#22D3EE" />
                  <circle cx="30" cy="26" r="3" fill="#22D3EE" />
                </svg>
                <span className="text-[8px] font-display font-bold tracking-wider text-amber-100">HYPER</span>
              </div>
            )}

            {/* Authentic Series 1 (Red) - 2 (Yellow) - 3 (Blue) Keypad */}
            <div className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-[#111827] px-3 py-2.5 shadow-inner">
              {[
                { step: 1 as const, activeBg: '#DC2626', glow: 'rgba(239,68,68,0.65)' },
                { step: 2 as const, activeBg: '#EAB308', glow: 'rgba(234,179,8,0.65)' },
                { step: 3 as const, activeBg: '#2563EB', glow: 'rgba(59,130,246,0.65)' },
              ].map(({ step, activeBg, glow }) => {
                const isPressed = beltStep >= step;
                const isNext = beltStep + 1 === step;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => onPressButton(step)}
                    className={`flex h-14 w-14 flex-col items-center justify-center rounded-lg border-2 font-display text-xl font-bold transition cursor-pointer md:h-16 md:w-16 ${
                      isPressed
                        ? 'scale-95 border-white text-white'
                        : isNext
                          ? 'border-amber-300 bg-slate-800 text-amber-200 hover:bg-slate-700'
                          : 'border-slate-700 bg-slate-900 text-slate-500'
                    }`}
                    style={
                      isPressed
                        ? { backgroundColor: activeBg, boxShadow: `0 0 18px ${glow}` }
                        : undefined
                    }
                  >
                    <span>{step}</span>
                    <span className="text-[8px] font-semibold tracking-wider opacity-90">
                      {isPressed ? 'ON' : isNext ? 'TEKAN' : '···'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center / Right: Series-Accurate Sculpted Beetle Zecter Buckle + Movable Horn Lever */}
          <button
            type="button"
            disabled={!hornReady}
            onClick={onFlipHorn}
            className={`relative flex h-28 w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 transition md:w-[340px] ${
              hornReady
                ? 'cursor-pointer border-amber-300 bg-[#0F172A] shadow-[0_0_34px_rgba(251,191,36,0.55)] hover:scale-[1.02]'
                : 'cursor-not-allowed border-slate-700 bg-[#0B111C]/95 opacity-80'
            }`}
          >
            {/* Detailed Series-Accurate Zecter SVG */}
            <svg viewBox="0 0 120 96" className="h-24 w-28 shrink-0" aria-hidden="true">
              {/* Outer metallic buckle cradle */}
              <rect x="8" y="34" width="104" height="44" rx="12" fill="#334155" stroke={trimGold} strokeWidth="2.5" />
              <rect x="16" y="40" width="88" height="32" rx="8" fill="#0F172A" />

              {/* Beetle Legs gripping the strap */}
              <path d="M26 42 L14 34 M26 70 L14 78 M94 42 L106 34 M94 70 L106 78" stroke={trimGold} strokeWidth="4" strokeLinecap="round" />

              {/* Wing Cases (Elytra) & Thorax Shell */}
              <ellipse cx="60" cy="56" rx="30" ry="20" fill={primaryColor} stroke={trimGold} strokeWidth="3" />
              <path d="M60 36 L60 76" stroke="#0F172A" strokeWidth="2.5" />
              {/* Faceted glossy highlight strips on wing covers */}
              <path d="M40 48 Q46 42 54 44" stroke="rgba(255,255,255,0.45)" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M80 48 Q74 42 66 44" stroke="rgba(255,255,255,0.45)" strokeWidth="3" fill="none" strokeLinecap="round" />

              {/* Large Iconic Compound Eyes */}
              <ellipse cx="44" cy="56" rx="9" ry="7" fill={hornReady ? eyeColor : '#334155'} stroke="#0F172A" strokeWidth="2" />
              <ellipse cx="76" cy="56" rx="9" ry="7" fill={hornReady ? eyeColor : '#334155'} stroke="#0F172A" strokeWidth="2" />

              {/* Movable Horn Lever (flips sideways when hornReady!) */}
              {isGatack ? (
                <g transform={hornReady ? 'translate(60, 42) rotate(0) translate(-60, -42)' : 'translate(60, 42)'}>
                  <path
                    d={hornReady ? 'M38 42 L20 14 L38 24 M82 42 L100 14 L82 24' : 'M42 42 L34 10 L48 24 M78 42 L86 10 L72 24'}
                    fill="none"
                    stroke={hornReady ? '#93C5FD' : '#64748B'}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ) : (
                <g transform={hornReady ? 'translate(60, 46) rotate(48) translate(-60, -46)' : 'translate(60, 46) rotate(-18) translate(-60, -46)'}>
                  <path
                    d="M60 46 L60 12 M60 16 L46 4 M60 16 L74 4"
                    fill="none"
                    stroke={isHyper ? '#FDE047' : hornReady ? '#F87171' : '#94A3B8'}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {isHyper && <circle cx="60" cy="46" r="6" fill="#FDE047" />}
                </g>
              )}
            </svg>

            <div className="flex flex-1 flex-col items-start text-left">
              <span className="font-display text-base font-bold leading-tight text-white">
                {hornReady
                  ? isGatack
                    ? 'TUTUP MANDIBULA!'
                    : isHyper
                      ? 'HYPER KICK!'
                      : 'GESER HORN!'
                  : 'TEKAN 1 · 2 · 3'}
              </span>
              <span className="text-[11px] text-slate-300">
                {hornReady ? 'Klik / Enter / Spasi' : `${beltStep}/3 tombol aktif`}
              </span>
              <span className="mt-1 text-[10px] font-mono-num text-cyan-300">
                {isGatack
                  ? 'RIDER KICK · GATACK'
                  : isTheBee
                    ? 'RIDER STING · THEBEE'
                    : isDarkKabuto
                      ? 'RIDER KICK · DARK KABUTO'
                      : isHyper
                        ? 'MAXIMUM HYPER KICK'
                        : 'RIDER KICK · KABUTO'}
              </span>
            </div>

            {hornReady && <ChevronRight className="h-6 w-6 text-amber-300 shrink-0" />}
          </button>
        </div>
      </div>
    </div>
  );
};
