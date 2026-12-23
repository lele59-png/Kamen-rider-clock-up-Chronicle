import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Clock,
  Flame,
  Footprints,
  Hand,
  Lock,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { HudSnapshot, MusicTrackId } from '../game/types';
import { MusicTrackPicker } from './MusicTrackPicker';

type RankCode = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

interface ComboRankInfo {
  code: RankCode;
  label: string;
  tierIndex: number;
  letterClass: string;
  barClass: string;
  frameClass: string;
  auraClass: string;
  accentColor: string;
  nextCode: RankCode | null;
  progressPct: number;
  isStylistic: boolean; // S, SS, SSS
  multiplier: string;
}

const RANK_TIERS: Array<{
  code: RankCode;
  label: string;
  normalMin: number;
  clockMin: number;
  letterClass: string;
  barClass: string;
  frameClass: string;
  auraClass: string;
  accentColor: string;
  multiplier: string;
}> = [
  {
    code: 'D',
    label: 'Awal',
    normalMin: 2,
    clockMin: 2,
    letterClass: 'from-slate-200 via-slate-300 to-slate-400',
    barClass: 'from-slate-500 to-slate-300',
    frameClass: 'border-slate-500/45 bg-[#0C121D]/78',
    auraClass: 'bg-slate-400/15',
    accentColor: '#cbd5e1',
    multiplier: '×1.0',
  },
  {
    code: 'C',
    label: 'Cepat',
    normalMin: 4,
    clockMin: 3,
    letterClass: 'from-sky-200 via-sky-400 to-blue-500',
    barClass: 'from-sky-600 to-sky-300',
    frameClass: 'border-sky-400/50 bg-[#0A1826]/82',
    auraClass: 'bg-sky-400/20',
    accentColor: '#38bdf8',
    multiplier: '×1.1',
  },
  {
    code: 'B',
    label: 'Tegas',
    normalMin: 7,
    clockMin: 5,
    letterClass: 'from-emerald-200 via-emerald-400 to-teal-500',
    barClass: 'from-emerald-600 to-emerald-300',
    frameClass: 'border-emerald-400/55 bg-[#091F1C]/84',
    auraClass: 'bg-emerald-400/22',
    accentColor: '#34d399',
    multiplier: '×1.2',
  },
  {
    code: 'A',
    label: 'Tajam',
    normalMin: 11,
    clockMin: 8,
    letterClass: 'from-amber-200 via-amber-400 to-orange-500',
    barClass: 'from-orange-500 to-amber-300',
    frameClass: 'border-amber-400/60 bg-[#24180A]/86',
    auraClass: 'bg-amber-400/26',
    accentColor: '#fbbf24',
    multiplier: '×1.3',
  },
  {
    code: 'S',
    label: 'Sensasional!',
    normalMin: 15,
    clockMin: 10,
    letterClass: 'from-yellow-200 via-orange-400 to-red-500',
    barClass: 'from-red-600 via-orange-400 to-yellow-300',
    frameClass: 'border-orange-400/80 bg-[#2B120C]/90 shadow-[0_0_26px_rgba(249,115,22,0.38)]',
    auraClass: 'bg-orange-500/32',
    accentColor: '#fb923c',
    multiplier: '×1.5',
  },
  {
    code: 'SS',
    label: 'Super Sonic!',
    normalMin: 22,
    clockMin: 16,
    letterClass: 'from-cyan-100 via-cyan-300 to-amber-300',
    barClass: 'from-cyan-500 via-sky-300 to-amber-300',
    frameClass: 'border-cyan-300/85 bg-[#08222E]/92 shadow-[0_0_32px_rgba(34,211,238,0.48)]',
    auraClass: 'bg-cyan-400/38',
    accentColor: '#22d3ee',
    multiplier: '×1.75',
  },
  {
    code: 'SSS',
    label: 'Jalan Surga!',
    normalMin: 32,
    clockMin: 24,
    letterClass: 'from-yellow-100 via-amber-300 to-rose-400',
    barClass: 'from-rose-500 via-amber-300 to-cyan-300',
    frameClass: 'border-amber-300/95 bg-[#2A1014]/94 shadow-[0_0_40px_rgba(251,191,36,0.58)]',
    auraClass: 'bg-gradient-to-tr from-rose-500/40 via-amber-400/40 to-cyan-400/40',
    accentColor: '#fde047',
    multiplier: '×2.0',
  },
];

function getComboRank(combo: number, clockBoosted: boolean, minTierIndex = 0): ComboRankInfo {
  const key = clockBoosted ? 'clockMin' : 'normalMin';
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (combo >= RANK_TIERS[i][key]) {
      idx = i;
    }
  }
  if (minTierIndex > idx) {
    idx = minTierIndex;
  }
  const tier = RANK_TIERS[idx];
  const next = idx < RANK_TIERS.length - 1 ? RANK_TIERS[idx + 1] : null;
  let progressPct = 100;
  if (next) {
    const start = tier[key];
    const end = next[key];
    const span = Math.max(1, end - start);
    progressPct = Math.max(6, Math.min(100, ((combo - start) / span) * 100));
  }
  return {
    code: tier.code,
    label: tier.label,
    tierIndex: idx,
    letterClass: tier.letterClass,
    barClass: tier.barClass,
    frameClass: tier.frameClass,
    auraClass: tier.auraClass,
    accentColor: tier.accentColor,
    nextCode: next ? next.code : null,
    progressPct,
    isStylistic: idx >= 4,
    multiplier: tier.multiplier,
  };
}

interface CombatHudProps {
  hud: HudSnapshot;
  muted: boolean;
  musicTrackId: MusicTrackId;
  onAttack: () => void;
  onKick: () => void;
  onJump: () => void;
  onGuard: (active: boolean) => void;
  onSkill1: () => void;
  onClockUp: () => void;
  onRiderKick: () => void;
  onDash: () => void;
  onHyper: () => void;
  onJoystick: (x: number, y: number) => void;
  onPause: () => void;
  onToggleMute: () => void;
  onSelectMusicTrack: (trackId: MusicTrackId) => void;
  onRestart: () => void;
  onExitToMenu: () => void;
  onSkipVictory: () => void;
}

export const CombatHud: React.FC<CombatHudProps> = ({
  hud,
  muted,
  musicTrackId,
  onAttack,
  onKick,
  onJump,
  onGuard,
  onSkill1,
  onClockUp,
  onRiderKick,
  onDash,
  onHyper,
  onJoystick,
  onPause,
  onToggleMute,
  onSelectMusicTrack,
  onRestart,
  onExitToMenu,
  onSkipVictory,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  // Track Clock Up rapid-chain hits and hold peak rank tier during the active combo
  const prevComboRef = useRef(0);
  const [clockChainHits, setClockChainHits] = useState(0);
  const [peakRankIdx, setPeakRankIdx] = useState(0);
  const isClockMomentum = hud.isClockUp || (hud.clockKickCombo && hud.riderKickMode !== 'none');

  useEffect(() => {
    const prev = prevComboRef.current;
    prevComboRef.current = hud.comboCount;

    if (hud.comboCount < 2) {
      if (clockChainHits !== 0) setClockChainHits(0);
      if (peakRankIdx !== 0) setPeakRankIdx(0);
      return;
    }

    let nextClockHits = clockChainHits;
    if (hud.comboCount > prev && isClockMomentum) {
      nextClockHits = clockChainHits + (hud.comboCount - prev);
      setClockChainHits(nextClockHits);
    }

    const boosted = isClockMomentum || nextClockHits >= 2;
    const computed = getComboRank(hud.comboCount, boosted, 0);
    if (computed.tierIndex > peakRankIdx) {
      setPeakRankIdx(computed.tierIndex);
    }
  }, [hud.comboCount, isClockMomentum, clockChainHits, peakRankIdx]);

  const clockBoostActive = isClockMomentum || clockChainHits >= 2;
  const rank = hud.comboCount >= 2 ? getComboRank(hud.comboCount, clockBoostActive, peakRankIdx) : null;

  const handlePadMove = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.min(rect.width, rect.height) * 0.38;
    const isRotatedLandscape = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    // Compensate for CSS rotate(90deg) when physical device is portrait
    let dx = isRotatedLandscape ? rawDy : rawDx;
    let dy = isRotatedLandscape ? -rawDx : rawDy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const resetPad = () => {
    draggingRef.current = false;
    setKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const cuPct = Math.max(0, Math.min(100, (hud.clockEnergy / Math.max(1, hud.maxClockEnergy)) * 100));
  const bossPct =
    hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* Subtle Clock Up edge tint overlay synced to custom aura color (no blur to keep WebGL fast) */}
      {(hud.isClockUp || (hud.clockKickCombo && hud.riderKickMode !== 'none')) && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{
            boxShadow:
              hud.clockKickCombo && hud.riderKickMode !== 'none'
                ? `inset 0 0 150px ${hud.clockAuraHex}95, inset 0 0 60px rgba(245, 158, 11, 0.42)`
                : `inset 0 0 115px ${hud.clockAuraHex}70`,
            border:
              hud.clockKickCombo && hud.riderKickMode !== 'none'
                ? '3px solid rgba(251, 191, 36, 0.78)'
                : `2px solid ${hud.clockAuraHex}80`,
          }}
        />
      )}

      {/* Brief impact/activation screen flash */}
      {hud.flashTone !== 'none' && (
        <div
          key={hud.flashTone + String(hud.activeBanner?.id ?? 0)}
          className={`animate-screen-flash absolute inset-0 ${
            hud.flashTone === 'cyan'
              ? 'bg-cyan-400/25'
              : hud.flashTone === 'gold'
                ? 'bg-amber-400/28'
                : 'bg-red-500/22'
          }`}
        />
      )}

      {/* Floating Damage Numbers */}
      <div className="absolute inset-0 overflow-hidden">
        {hud.floatingDamages.map((d) => (
          <div
            key={d.id}
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            className={`animate-float-dmg absolute font-display font-bold tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
              d.kind === 'kick'
                ? 'text-3xl text-amber-300'
                : d.kind === 'clock'
                  ? 'text-xl text-cyan-300'
                  : d.kind === 'crit'
                    ? 'text-2xl text-red-400'
                    : d.kind === 'guard'
                      ? 'text-sm text-sky-300'
                      : d.kind === 'dodge'
                      ? 'text-sm text-cyan-200'
                      : d.kind === 'enemy'
                        ? 'text-xl text-rose-400'
                        : 'text-lg text-white'
            }`}
          >
            {d.text}
          </div>
        ))}
      </div>

      {/* Central Action Banner (Cast Off / Clock Up / 1-2-3 Rider Kick) */}
      {hud.activeBanner && (
        <div
          key={hud.activeBanner.id}
          className={`animate-combat-banner absolute top-24 left-1/2 rounded-lg border px-6 py-2.5 text-center shadow-2xl ${
            hud.activeBanner.tone === 'cyan'
              ? 'border-cyan-400/65 bg-[#082633]/92 text-cyan-100'
              : hud.activeBanner.tone === 'gold'
                ? 'border-amber-400/65 bg-[#2A1B08]/92 text-amber-100'
                : hud.activeBanner.tone === 'cobalt'
                  ? 'border-blue-400/65 bg-[#0E1E3B]/92 text-blue-100'
                  : 'border-red-500/65 bg-[#2A0E12]/92 text-red-100'
          }`}
        >
          <div className="font-display text-xl font-bold tracking-wider md:text-2xl whitespace-nowrap">
            {hud.activeBanner.title}
          </div>
          <div className="text-xs text-slate-200 whitespace-nowrap">{hud.activeBanner.subtitle}</div>
        </div>
      )}

      {/* 1 - 2 - 3 Rider Kick Cadence Flash */}
      {hud.isChargingKick && hud.riderKickStep > 0 && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-7xl font-bold text-amber-300 drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]">
          {hud.riderKickStep}
        </div>
      )}

      {/* Victory Cinematic Letterbox Bars (Hides combat controls for clean low-angle Rider shot) */}
      {hud.isVictoryCinematic && (
        <>
          <div className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-amber-400/25 bg-black/88 px-6 md:px-10">
            <span className="font-mono-num text-xs font-bold tracking-[0.24em] text-amber-300 uppercase">
              {hud.victoryPhase === 'slowmo' ? 'GERAK LAMBAT · FINISHER' : `VICTORY · ${hud.formLabel.toUpperCase()}`}
            </span>
            <button
              type="button"
              onClick={onSkipVictory}
              className="rounded-lg border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer"
            >
              Lihat Hasil
            </button>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex h-14 items-center justify-center border-t border-amber-400/25 bg-black/88 px-6 text-center">
            <span className="font-display text-sm font-bold tracking-[0.2em] text-slate-200 uppercase">
              {hud.victoryPhase === 'slowmo'
                ? 'Target Dilenyapkan!'
                : hud.riderId === 'gatack'
                  ? 'Henshin Selesai · Kumbang Tanduk Menang!'
                  : hud.riderId === 'thebee'
                    ? 'Henshin Selesai · Perfect Harmony!'
                    : hud.riderId === 'dark_kabuto'
                      ? 'Henshin Selesai · Bayangan Tak Terkalahkan!'
                      : '“Berjalan di Jalan Surga, Menguasai Segala Sesuatu.”'}
            </span>
          </div>
        </>
      )}

      {/* Top HUD Bar */}
      {!hud.isVictoryCinematic && (
      <div className="flex items-start justify-between gap-4 p-3 md:p-5">
        {/* Top-left Wave & Score */}
        <div className="rounded-lg border border-white/10 bg-[#0B111C]/88 px-3.5 py-2">
          <div className="text-xs text-slate-300 whitespace-nowrap">
            {hud.waveTitle || `Gelombang ${hud.waveIndex + 1}/${hud.waveTotal}`}
            <span className="mx-1.5 text-slate-600">·</span>
            Sisa <span className="font-mono-num text-white">{hud.enemiesRemaining}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-400">
            <span>
              Skor <strong className="font-mono-num text-white">{hud.score}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Waktu <strong className="font-mono-num text-white">{hud.elapsedSec}d</strong>
            </span>
          </div>
        </div>

        {/* Top-center Boss HP Bar */}
        {hud.bossMaxHp > 0 && (
          <div className="hidden w-full max-w-md flex-col items-center sm:flex">
            <div className="flex w-full items-center justify-between text-xs font-semibold text-white mb-1 px-0.5">
              <span>{hud.bossName}</span>
              <span className="font-mono-num text-slate-300">
                {hud.bossHp} / {hud.bossMaxHp}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full border border-white/15 bg-black/75">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-[width] duration-100"
                style={{ width: `${bossPct}%` }}
              />
            </div>
            {hud.enemyClockUpActive && (
              <div className="mt-1 text-xs font-semibold text-amber-300">
                {hud.enemyClockUpName} sedang dalam Clock Up!
              </div>
            )}
          </div>
        )}

        {/* Top-right Controls */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0B111C]/88 text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label={hud.isPaused ? 'Lanjutkan' : 'Jeda'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0B111C]/88 text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            {hud.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        </div>
      </div>
      )}

      {/* Floating Animated Combo Counter & S/SS/SSS Style Rank Badge */}
      {rank && !hud.isBeltOpen && !hud.isPaused && !hud.isVictoryCinematic && (
        <div
          key="floating-combo-hud"
          className="animate-rank-enter pointer-events-none absolute top-[22%] right-3 sm:right-6 md:top-[24%] md:right-8 z-30 flex flex-col items-end select-none"
        >
          {/* Main Skewed Emblem Row */}
          <div className="relative flex items-center gap-3 md:gap-4">
            {/* Ambient radial glow for S / SS / SSS */}
            {rank.isStylistic && (
              <div
                aria-hidden="true"
                className={`animate-rank-aura pointer-events-none absolute -inset-4 -z-10 rounded-full blur-2xl ${rank.auraClass}`}
              />
            )}

            {/* Combo Number & Label */}
            <div className="flex flex-col items-end text-right">
              <div className="flex items-baseline gap-1.5">
                <span
                  key={hud.comboCount}
                  className="animate-combo-pop font-display font-mono-num text-4xl font-black leading-none tracking-tight text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.92)] md:text-5xl"
                  style={
                    rank.isStylistic
                      ? { textShadow: `0 0 18px ${rank.accentColor}99, 0 3px 10px rgba(0,0,0,0.95)` }
                      : undefined
                  }
                >
                  {hud.comboCount}
                </span>
                <span className="font-display text-[11px] font-bold tracking-[0.2em] text-slate-200 uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                  HIT
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] font-display font-bold tracking-wider uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                <span style={{ color: rank.accentColor }}>{rank.label}</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono-num text-slate-100">{rank.multiplier}</span>
              </div>
            </div>

            {/* Chamfered Stylistic Rank Plate (S / SS / SSS standout) */}
            <div
              className={`relative flex h-16 min-w-[74px] items-center justify-center overflow-hidden rounded-sm border-2 px-2.5 -skew-x-10 transition-colors duration-200 md:h-[78px] md:min-w-[96px] ${rank.frameClass}`}
            >
              {/* Clock Up kinetic light sweep inside rank badge */}
              {(clockBoostActive || rank.isStylistic) && (
                <div
                  aria-hidden="true"
                  className={`animate-clock-streak pointer-events-none absolute inset-y-0 left-0 w-10 ${
                    clockBoostActive
                      ? 'bg-gradient-to-r from-transparent via-cyan-200/55 to-transparent'
                      : 'bg-gradient-to-r from-transparent via-white/30 to-transparent'
                  }`}
                />
              )}

              {/* Subtle top/bottom corner accent stripes for S/SS/SSS */}
              {rank.isStylistic && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-0 right-0 h-1.5 w-8"
                    style={{ backgroundColor: rank.accentColor }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 h-1.5 w-8"
                    style={{ backgroundColor: rank.accentColor }}
                  />
                </>
              )}

              <span
                key={rank.code}
                className={`animate-rank-slam relative z-10 bg-gradient-to-b bg-clip-text font-display font-black italic tracking-tighter text-transparent drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] ${rank.letterClass} ${
                  rank.code === 'SSS'
                    ? 'text-[2.1rem] md:text-[2.65rem]'
                    : rank.code === 'SS'
                      ? 'text-[2.35rem] md:text-[3rem]'
                      : 'text-[2.6rem] md:text-[3.35rem]'
                }`}
              >
                {rank.code}
              </span>
            </div>
          </div>

          {/* Rank Progress Gauge toward next letter */}
          <div className="mt-2 flex w-40 flex-col items-end gap-1 md:w-48">
            <div className="relative h-1.5 w-full overflow-hidden rounded-[1px] bg-black/75 border border-white/15 -skew-x-12">
              <div
                className={`h-full bg-gradient-to-r transition-[width] duration-150 ${rank.barClass}`}
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>

            <div className="flex w-full items-center justify-between text-[10px] font-display font-bold tracking-[0.14em] uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <span className={clockBoostActive ? 'text-cyan-300' : 'text-slate-400'}>
                {clockBoostActive
                  ? clockChainHits > 0
                    ? `CLOCK UP · ${clockChainHits} CEPAT`
                    : 'CLOCK UP AKTIF'
                  : rank.nextCode
                    ? `LANJUT KE ${rank.nextCode}`
                    : 'PERINGKAT PUNCAK'}
              </span>
              {rank.nextCode ? (
                <span className="font-mono-num text-slate-300">{rank.nextCode}</span>
              ) : (
                <span className="text-amber-300">MAX</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls Dock (Left: Status + Joystick, Right: Mobile Legends Skill Cluster) */}
      {!hud.isBeltOpen && !hud.isVictoryCinematic && (
      <div className="absolute right-0 bottom-0 left-0 flex items-end justify-between p-3 md:p-5">
        {/* Bottom-left Player Vitals + Touch Joystick */}
        <div className="flex flex-col gap-3">
          {/* Compact Virtual Joystick */}
          <div
            ref={padRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              handlePadMove(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              handlePadMove(e.clientX, e.clientY);
            }}
            onPointerUp={resetPad}
            onPointerCancel={resetPad}
            className="pointer-events-auto relative h-24 w-24 rounded-full border border-white/20 bg-black/45 md:h-28 md:w-28 touch-none"
          >
            <div className="absolute inset-0 flex items-center justify-center text-[10px] font-medium tracking-wider text-slate-400">
              GERAK
            </div>
            <div
              className="absolute top-1/2 left-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-slate-200/80 shadow"
              style={{
                transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
              }}
            />
          </div>

          {/* Player HP & Clock Up Gauge */}
          <div className="w-60 rounded-lg border border-white/10 bg-[#0B111C]/90 px-3.5 py-2.5 md:w-72">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-display font-bold text-white">{hud.formLabel}</span>
              <span className="font-mono-num text-slate-300">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-[width] duration-100 ${
                  hud.isHyper
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                    : hud.riderId === 'gatack'
                      ? 'bg-gradient-to-r from-blue-600 to-sky-400'
                      : 'bg-gradient-to-r from-red-600 to-rose-400'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>

            {/* Clock Up Energy Gauge */}
            <div className="mt-2 flex items-center justify-between text-[11px] mb-1">
              <span className={hud.isClockUp ? 'font-bold text-cyan-300' : 'text-slate-300'}>
                {hud.isClockUp ? 'CLOCK UP AKTIF' : 'Energi Clock Up'}
              </span>
              <span className="font-mono-num text-cyan-200">{hud.clockEnergy}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.isClockUp ? 'bg-cyan-300' : 'bg-cyan-500'
                }`}
                style={{ width: `${cuPct}%` }}
              />
            </div>

            {/* Optional Companion Status (Chapter 3 Team-up!) */}
            {hud.allyHpPct !== null && (
              <div className="mt-2 text-[11px] text-blue-300">
                Rekan: {hud.allyName} · HP {hud.allyHpPct}%
              </div>
            )}
          </div>
        </div>

        {/* Bottom-right Mobile Legends–style Action & Skill Cluster */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {/* Upper utility row: Hyper (when unlocked), Tangkis, Dash, Lompat */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 md:gap-2">
            {hud.hyperUnlocked && (
              <button
                type="button"
                disabled={hud.isHyper || hud.hyperCooldown > 0}
                onClick={onHyper}
                className={`flex h-11 items-center gap-1 rounded-lg border px-2.5 font-display text-[11px] font-bold tracking-wide transition cursor-pointer whitespace-nowrap ${
                  hud.isHyper
                    ? 'border-amber-300 bg-amber-500/35 text-amber-100'
                    : hud.hyperCooldown > 0
                      ? 'border-slate-700 bg-black/55 text-slate-500 cursor-not-allowed'
                      : 'border-amber-400/80 bg-[#3B2606]/92 text-amber-200 hover:bg-amber-700/85'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {hud.isHyper ? 'HYPER' : hud.hyperCooldown > 0 ? `${Math.ceil(hud.hyperCooldown)}d` : 'Hyper (E)'}
              </button>
            )}
            <button
              type="button"
              onPointerDown={() => onGuard(true)}
              onPointerUp={() => onGuard(false)}
              onPointerLeave={() => onGuard(false)}
              onPointerCancel={() => onGuard(false)}
              className={`flex h-11 items-center gap-1 rounded-lg border px-2.5 font-display text-[11px] font-bold tracking-wide transition cursor-pointer whitespace-nowrap select-none ${
                hud.isGuarding
                  ? 'border-sky-300 bg-sky-600/85 text-white'
                  : 'border-sky-500/60 bg-[#0D2136]/92 text-sky-200 hover:bg-sky-900/80'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Tangkis (R)
            </button>
            <button
              type="button"
              disabled={hud.dashCooldown > 0}
              onClick={onDash}
              className={`flex h-11 items-center gap-1 rounded-lg border px-2.5 font-display text-[11px] font-bold tracking-wide transition cursor-pointer whitespace-nowrap ${
                hud.dashCooldown > 0
                  ? 'border-slate-700 bg-black/55 text-slate-500 cursor-not-allowed'
                  : 'border-slate-500 bg-[#141D2E]/92 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <Wind className="h-3.5 w-3.5" />
              {hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}d` : 'Dash (K)'}
            </button>
            <button
              type="button"
              onClick={onJump}
              className={`flex h-11 items-center gap-1 rounded-lg border px-2.5 font-display text-[11px] font-bold tracking-wide transition cursor-pointer whitespace-nowrap ${
                hud.isAirborne
                  ? 'border-emerald-300 bg-emerald-700/85 text-white'
                  : 'border-emerald-500/65 bg-[#0C2922]/92 text-emerald-200 hover:bg-emerald-800/80'
              }`}
            >
              <ArrowUp className="h-3.5 w-3.5" />
              Lompat
            </button>
          </div>

          {/* Primary Combat Row: Skill 1, Clock Up, Rider Kick, Tendang, Tumbuk */}
          <div className="flex items-end gap-2 md:gap-2.5">
            {/* Skill 1: Cast Off / Hentak / Calibur / Perfect Zecter */}
            <button
              type="button"
              disabled={!hud.isMasked && hud.skill1Cooldown > 0}
              onClick={onSkill1}
              className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 font-display text-[9px] font-bold leading-tight transition cursor-pointer md:h-16 md:w-16 ${
                hud.isMasked
                  ? hud.riderId === 'gatack'
                    ? 'border-amber-300 bg-blue-700 text-white hover:bg-blue-600'
                    : 'border-amber-400 bg-red-700 text-white hover:bg-red-600'
                  : hud.skill1Cooldown > 0
                    ? 'border-slate-700 bg-[#0B111C]/80 text-slate-500 cursor-not-allowed'
                    : hud.isHyper
                      ? 'border-amber-300 bg-[#4A3008]/95 text-amber-100 hover:bg-amber-700'
                      : 'border-red-400 bg-[#3B1016]/92 text-red-100 hover:bg-red-800'
              }`}
            >
              {hud.isMasked ? (
                <Shield className="h-4 w-4 mb-0.5" />
              ) : hud.isHyper || hud.riderId === 'gatack' ? (
                <Swords className="h-4 w-4 mb-0.5" />
              ) : (
                <Hand className="h-4 w-4 mb-0.5" />
              )}
              {hud.isMasked
                ? 'CAST OFF'
                : hud.skill1Cooldown > 0
                  ? `${hud.skill1Cooldown.toFixed(1)}`
                  : hud.isHyper
                    ? 'ZECTER'
                    : hud.riderId === 'gatack'
                      ? 'CALIBUR'
                      : 'HENTAK'}
              <span className="text-[8px] opacity-75">U / 1</span>
            </button>

            {/* Skill 2: Real-Time Clock Up Toggle (Locked during Armor/Masked Form!) */}
            <button
              type="button"
              disabled={hud.isMasked}
              onClick={onClockUp}
              style={
                !hud.isMasked && hud.isClockUp
                  ? {
                      backgroundColor: hud.clockAuraHex,
                      borderColor: '#f8fafc',
                      boxShadow: `0 0 24px ${hud.clockAuraHex}aa`,
                    }
                  : !hud.isMasked && hud.clockEnergy >= 22
                    ? { borderColor: hud.clockAuraHex }
                    : undefined
              }
              title={hud.isMasked ? 'Cast Off terlebih dahulu untuk menggunakan Clock Up' : 'Clock Up (C / 2)'}
              className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 font-display text-[9px] font-bold leading-tight transition md:h-16 md:w-16 ${
                hud.isMasked
                  ? 'border-amber-500/45 bg-[#191614]/88 text-amber-300/80 cursor-not-allowed opacity-85'
                  : hud.isClockUp
                    ? 'text-slate-950 cursor-pointer'
                    : hud.clockEnergy >= 22
                      ? 'bg-[#072A38]/95 text-slate-100 hover:brightness-125 cursor-pointer'
                      : 'border-slate-700 bg-[#0B111C]/80 text-slate-500 cursor-pointer'
              }`}
            >
              {hud.isMasked ? (
                <>
                  <Lock className="h-4 w-4 mb-0.5 text-amber-400" />
                  LOCK
                  <span className="text-[7px] opacity-85">CAST OFF</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 mb-0.5" />
                  {hud.isClockUp ? 'OVER' : 'CLOCK UP'}
                  <span className="text-[8px] opacity-75">C / 2</span>
                </>
              )}
            </button>

            {/* Ultimate: 1-2-3 Rider Kick */}
            <button
              type="button"
              disabled={hud.riderKickCooldown > 0}
              onClick={onRiderKick}
              className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 font-display text-[9px] font-bold leading-tight transition cursor-pointer md:h-[68px] md:w-[68px] ${
                hud.riderKickCooldown > 0
                  ? 'border-slate-700 bg-[#0B111C]/80 text-slate-500 cursor-not-allowed'
                  : hud.isHyper
                    ? 'border-amber-300 bg-amber-600 text-white hover:bg-amber-500'
                    : 'border-amber-400 bg-[#5C1414]/95 text-amber-100 hover:bg-red-700'
              }`}
            >
              <Flame className="h-4 w-4 mb-0.5" />
              {hud.riderKickCooldown > 0 ? `${Math.ceil(hud.riderKickCooldown)}d` : 'RIDER KICK'}
              <span className="text-[8px] opacity-75">I / 3</span>
            </button>

            {/* Tendang (Kick / Airborne Jump Kick) */}
            <button
              type="button"
              disabled={hud.kickCooldown > 0}
              onClick={onKick}
              className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 font-display text-[10px] font-bold leading-tight transition cursor-pointer md:h-[74px] md:w-[74px] ${
                hud.kickCooldown > 0
                  ? 'border-slate-700 bg-[#0B111C]/80 text-slate-500 cursor-not-allowed'
                  : hud.isAirborne
                    ? 'border-amber-300 bg-orange-600 text-white hover:bg-orange-500'
                    : 'border-orange-400 bg-[#4A200D]/95 text-orange-100 hover:bg-orange-800'
              }`}
            >
              <Footprints className="h-5 w-5 mb-0.5" />
              {hud.isAirborne ? 'TERJANG' : 'TENDANG'}
              <span className="text-[9px] opacity-75">O / F</span>
            </button>

            {/* Primary: Tumbuk (Punch bare-handed, or Perfect Zecter slash in Hyper Form!) */}
            <button
              type="button"
              onClick={onAttack}
              className={`flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border-2 border-white/85 font-display text-[11px] font-bold text-white shadow-lg active:scale-95 transition cursor-pointer md:h-[88px] md:w-[88px] ${
                hud.isHyper
                  ? 'bg-amber-600 hover:bg-amber-500'
                  : 'bg-red-600 hover:bg-red-500'
              }`}
            >
              {!hud.isMasked && (hud.isHyper || hud.riderId === 'gatack') ? (
                <Swords className="h-6 w-6 mb-0.5" />
              ) : (
                <Hand className="h-6 w-6 mb-0.5" />
              )}
              {hud.isHyper ? 'TEBAS' : 'TUMBUK'}
              <span className="text-[9px] opacity-85">J</span>
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Pause Overlay with Classic Henshin Music Track Selector */}
      {hud.isPaused && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
          <div className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-xl border border-slate-700 bg-[#0F1623] p-6 shadow-2xl">
            <div className="text-center">
              <h2 className="font-display text-2xl font-bold text-white">Permainan Dijeda</h2>
              <p className="mt-1 text-sm text-slate-400">
                {hud.formLabel} · Skor {hud.score}
              </p>
            </div>

            {/* In-Combat Music Track Selector */}
            <div className="mt-5 rounded-lg border border-slate-800 bg-[#0B111C] p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-display font-bold tracking-wider text-slate-200 uppercase">
                  <Music className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Musik Tema Henshin</span>
                </div>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  {muted ? <VolumeX className="h-3 w-3 text-rose-400" /> : <Volume2 className="h-3 w-3 text-cyan-300" />}
                  {muted ? 'Senyap' : 'Aktif'}
                </button>
              </div>
              <MusicTrackPicker
                selectedTrack={musicTrackId}
                muted={muted}
                compact
                onSelect={onSelectMusicTrack}
              />
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPause}
                className="flex items-center justify-center gap-2 rounded-lg bg-red-600 py-3 font-display text-sm font-bold text-white hover:bg-red-500 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Lanjutkan
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Ulangi Misi
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="rounded-lg border border-slate-700 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Kembali ke Menu Utama
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
