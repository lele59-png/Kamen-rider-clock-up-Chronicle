import React, { useState } from 'react';
import {
  Check,
  Lock,
  Music,
  Palette,
  Play,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ARENA_PRESETS, ASSETS, MAIN_EPISODE_COUNT, STORY_CHAPTERS } from '../game/storyData';
import { getMusicTrackMeta } from '../game/audio';
import {
  CLOCK_UP_AURAS,
  DAILY_MISSION_TEMPLATES,
  UNLOCKABLE_RIDERS,
  ensureTodayDailyState,
  getClockUpAura,
  getUnclaimedMissionCount,
} from '../game/progression';
import {
  ArenaPreset,
  ClockUpAuraId,
  MusicTrackId,
  PlayableRiderId,
  SaveProgress,
  StoryChapter,
} from '../game/types';
import { MusicTrackPicker } from './MusicTrackPicker';

interface TitleMenuProps {
  save: SaveProgress;
  onStartStoryChapter: (chapter: StoryChapter) => void;
  onStartArena: (preset: ArenaPreset) => void;
  onPlayOpening: () => void;
  onToggleMute: () => void;
  onSelectClockUpAura: (auraId: ClockUpAuraId) => void;
  onSelectMusicTrack: (trackId: MusicTrackId) => void;
  onClaimDailyMission: (missionId: string) => void;
  onUnlockRider: (riderId: PlayableRiderId) => void;
  onSelectRider: (riderId: PlayableRiderId) => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  save,
  onStartStoryChapter,
  onStartArena,
  onPlayOpening,
  onToggleMute,
  onSelectClockUpAura,
  onSelectMusicTrack,
  onClaimDailyMission,
  onUnlockRider,
  onSelectRider,
}) => {
  const [panel, setPanel] = useState<'none' | 'chapters' | 'arena' | 'daily' | 'customize' | 'music'>('none');
  const [customTab, setCustomTab] = useState<'aura' | 'riders'>('aura');
  const [arcFilter, setArcFilter] = useState<'all' | '1' | '2' | '3' | '4' | '5' | 'movie_gsl' | 'movie_20th'>('all');
  const [unlockAllView, setUnlockAllView] = useState(false);

  const daily = ensureTodayDailyState(save.dailyState);
  const unclaimedCount = getUnclaimedMissionCount(save);
  const activeAura = getClockUpAura(save.clockUpAuraId);
  const activeTrack = getMusicTrackMeta(save.musicTrackId);
  const activeRiderInfo = UNLOCKABLE_RIDERS.find((r) => r.id === save.selectedRider) || UNLOCKABLE_RIDERS[0];
  const showingLivePreview = panel === 'customize';

  const continueChapter =
    STORY_CHAPTERS.find((c) => !c.isSpecial && c.id === Math.min(save.unlockedChapter, MAIN_EPISODE_COUNT)) ||
    STORY_CHAPTERS[0];

  const filteredChapters = STORY_CHAPTERS.filter((ch) => {
    if (arcFilter === 'movie_gsl') return ch.specialGroup === 'god_speed_love';
    if (arcFilter === 'movie_20th') return ch.specialGroup === 'ten_o_tsugu_mono';
    if (arcFilter === '1') return !ch.isSpecial && ch.id >= 1 && ch.id <= 10;
    if (arcFilter === '2') return !ch.isSpecial && ch.id >= 11 && ch.id <= 20;
    if (arcFilter === '3') return !ch.isSpecial && ch.id >= 21 && ch.id <= 30;
    if (arcFilter === '4') return !ch.isSpecial && ch.id >= 31 && ch.id <= 40;
    if (arcFilter === '5') return !ch.isSpecial && ch.id >= 41 && ch.id <= 49;
    return true;
  });

  return (
    <div
      className={`absolute inset-0 z-20 flex flex-col justify-between overflow-hidden transition-colors duration-300 ${
        showingLivePreview ? 'bg-transparent' : 'bg-[#090D14]'
      }`}
    >
      {/* Full-bleed Hero Key Art Backdrop (fades down during live 3D Customizer preview!) */}
      <img
        src={ASSETS.heroKeyart}
        alt="Kamen Rider Kabuto di persimpangan Shibuya saat hujan beku Clock Up"
        referrerPolicy="no-referrer"
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-300 ${
          showingLivePreview ? 'opacity-0' : 'opacity-85'
        }`}
      />
      {/* Measured contrast scrim */}
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090D14]/92 via-[#090D14]/55 to-[#090D14]/25 transition-opacity duration-300 ${
          showingLivePreview ? 'opacity-20' : 'opacity-100'
        }`}
      />
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090D14]/95 via-transparent to-[#090D14]/45 transition-opacity duration-300 ${
          showingLivePreview ? 'opacity-35' : 'opacity-100'
        }`}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-6 py-5 md:px-12">
        <div className="font-display text-lg font-bold tracking-wider text-white whitespace-nowrap shrink-0">
          Kabuto Chronicle
        </div>
        <div className="flex items-center gap-3 md:gap-5 overflow-x-auto">
          <span className="hidden lg:inline font-mono-num text-xs font-bold text-amber-300 whitespace-nowrap shrink-0">
            {save.zecterPoints} ZP
          </span>
          <button
            type="button"
            onClick={onPlayOpening}
            className="hidden sm:inline text-sm font-medium text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Prolog Meteor
          </button>
          <button
            type="button"
            onClick={() => setPanel('daily')}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Misi Harian</span>
            {unclaimedCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-sm bg-amber-400 px-1 font-mono-num text-[11px] font-bold text-slate-950">
                {unclaimedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setPanel('customize')}
            className="text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kustomisasi
          </button>
          <button
            type="button"
            onClick={() => setPanel('chapters')}
            className="text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pilih Bab
          </button>
          <button
            type="button"
            onClick={() => setPanel('arena')}
            className="text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mode Arena
          </button>
          <button
            type="button"
            onClick={() => setPanel('music')}
            aria-label="Pilih Musik Latar"
            title={`Musik: ${activeTrack.title}`}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-black/45 px-3 text-xs font-semibold text-slate-100 hover:bg-black/70 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Music className="h-4 w-4" style={{ color: activeTrack.id === 'off' ? '#94A3B8' : activeTrack.accentHex }} />
            <span className="hidden md:inline">Musik</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-black/45 text-slate-100 hover:bg-black/70 transition-colors cursor-pointer shrink-0"
          >
            {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Hero Focal Block (Single clear primary action) */}
      <main className="relative z-10 flex flex-1 flex-col justify-center px-6 pb-12 md:px-14 max-w-3xl">
        <p className="mb-3 text-sm font-medium tracking-wide text-cyan-300">
          Aksi 3D Real-Time <span className="mx-2 text-slate-500">·</span> Sistem Clock Up{' '}
          <span className="mx-2 text-slate-500">·</span> Tokyo 2006
        </p>
        <h1 className="font-display text-4xl font-bold leading-[1.06] text-white sm:text-6xl md:text-7xl [text-wrap:balance]">
          Kamen Rider Kabuto: Clock Up Chronicle
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200 md:text-lg">
          Jalani kisah Tendou Souji dan Arata Kagami dari reruntuhan meteor Shibuya, markas
          rahasia ZECT, Bistro la Salle, hingga puncak menara Area X dalam pertarungan kecepatan
          tinggi.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onStartStoryChapter(continueChapter)}
            className="flex items-center gap-2.5 rounded-lg bg-red-600 px-6 py-3.5 font-display text-base font-bold tracking-wide text-white shadow-lg hover:bg-red-500 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
          >
            <Play className="h-5 w-5 fill-current" />
            {save.unlockedChapter > 1 ? `Lanjutkan ${continueChapter.code}` : 'Mulai Cerita'}
          </button>
          <button
            type="button"
            onClick={() => setPanel('chapters')}
            className="flex items-center gap-2 rounded-lg border border-white/20 bg-black/55 px-5 py-3.5 text-sm font-semibold text-white hover:bg-black/75 transition cursor-pointer whitespace-nowrap"
          >
            <Shield className="h-4 w-4 text-amber-400" />
            Daftar Bab ({MAIN_EPISODE_COUNT} + 6 SP)
          </button>
          <button
            type="button"
            onClick={() => setPanel('arena')}
            className="flex items-center gap-2 rounded-lg border border-cyan-400/35 bg-cyan-950/65 px-5 py-3.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-900/75 transition cursor-pointer whitespace-nowrap"
          >
            <Swords className="h-4 w-4 text-cyan-300" />
            Mode Arena
          </button>
        </div>

        {/* Quiet inline key guide */}
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
          <span>WASD · Gerak</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>J · Tumbuk</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>O / F · Tendang</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>Spasi · Lompat</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>R · Tangkis</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>U / 1 · Cast Off</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>C / 2 · Clock Up</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>I / 3 · Rider Kick</span>
        </div>
      </main>

      {/* Quiet bottom progress line */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 py-4 text-xs text-slate-400 md:px-14 border-t border-white/10 bg-[#090D14]/80">
        <span>
          Zecter Points: <strong className="font-mono-num text-amber-300">{save.zecterPoints} ZP</strong>
          <span className="mx-2 text-slate-600">·</span>
          Rider: <strong className="text-slate-200">{activeRiderInfo.name}</strong>
          <span className="mx-2 text-slate-600">·</span>
          Aura: <strong style={{ color: activeAura.hex }}>{activeAura.name}</strong>
          <span className="mx-2 text-slate-600 hidden sm:inline">·</span>
          <button
            type="button"
            onClick={() => setPanel('music')}
            className="hidden sm:inline hover:text-white transition-colors cursor-pointer"
          >
            Musik: <strong style={{ color: activeTrack.id === 'off' ? '#94A3B8' : activeTrack.accentHex }}>{activeTrack.title}</strong>
          </button>
          <span className="mx-2 text-slate-600 hidden lg:inline">·</span>
          <span className="hidden lg:inline">
            Bab <strong className="font-mono-num text-slate-200">{save.unlockedChapter}/{MAIN_EPISODE_COUNT}</strong>
          </span>
        </span>
        <span className="hidden md:inline">Progres tersimpan otomatis di perangkat</span>
      </footer>

      {/* Chapter Select Modal */}
      {panel === 'chapters' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 sm:p-6">
          <div className="w-full max-w-4xl rounded-xl border border-slate-700/80 bg-[#0F1623] p-6 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Story Mode: 49 Episode + 6 Bab Movie Spesial
                </h2>
                <p className="text-sm text-slate-400">
                  Pilih episode serial utama (1–49) atau langsung mainkan bab spesial film God Speed Love &amp; Kabuto 20th.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setUnlockAllView((v) => !v)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    unlockAllView
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {unlockAllView ? 'Mode Bebas Aktif' : 'Buka Semua Episode'}
                </button>
                <button
                  type="button"
                  onClick={() => setPanel('none')}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  aria-label="Tutup daftar bab"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Arc Filter Tabs */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {[
                { key: 'all', label: `Semua (${STORY_CHAPTERS.length})`, special: false },
                { key: 'movie_gsl', label: 'Movie: God Speed Love (3)', special: true },
                { key: 'movie_20th', label: 'Movie: Kabuto 20th (3)', special: true },
                { key: '1', label: 'Ep 1–10 · Kabuto', special: false },
                { key: '2', label: 'Ep 11–20 · ZECT', special: false },
                { key: '3', label: 'Ep 21–30 · Gatack', special: false },
                { key: '4', label: 'Ep 31–40 · Hyper', special: false },
                { key: '5', label: 'Ep 41–49 · Finale', special: false },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setArcFilter(
                      tab.key as 'all' | '1' | '2' | '3' | '4' | '5' | 'movie_gsl' | 'movie_20th',
                    )
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    arcFilter === tab.key
                      ? tab.special
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : tab.special
                        ? 'border-amber-500/40 bg-amber-950/30 text-amber-300 hover:text-amber-100'
                        : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredChapters.map((ch) => {
                const unlocked = Boolean(ch.isSpecial) || unlockAllView || ch.id <= save.unlockedChapter;
                const record = save.completedChapters[ch.id];
                const isGsl = ch.specialGroup === 'god_speed_love';
                const is20th = ch.specialGroup === 'ten_o_tsugu_mono';
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onStartStoryChapter(ch)}
                    className={`flex flex-col justify-between rounded-lg border p-5 text-left transition ${
                      unlocked
                        ? isGsl
                          ? 'border-amber-500/50 bg-[#1B1822] hover:border-amber-300 hover:bg-[#241E2E] cursor-pointer'
                          : is20th
                            ? 'border-cyan-500/50 bg-[#121D2D] hover:border-cyan-300 hover:bg-[#17283D] cursor-pointer'
                            : 'border-slate-700 bg-[#141D2E] hover:border-red-500/70 hover:bg-[#192438] cursor-pointer'
                        : 'border-slate-800/80 bg-[#0C121D] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                        <span className="truncate">
                          {ch.isSpecial && (
                            <span
                              className={`mr-2 font-display text-[10px] font-bold uppercase tracking-wider ${
                                isGsl ? 'text-amber-300' : 'text-cyan-300'
                              }`}
                            >
                              MOVIE SP · {ch.year}
                            </span>
                          )}
                          {ch.code} · {ch.location}
                        </span>
                        {!unlocked ? (
                          <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : record ? (
                          <span className="flex items-center gap-0.5 text-amber-400 shrink-0">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${s <= record.stars ? 'fill-amber-400' : 'text-slate-600'}`}
                              />
                            ))}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-bold text-white">{ch.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{ch.summary}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span className={isGsl ? 'text-amber-300' : 'text-cyan-300'}>
                        Karakter: {ch.playerRider === 'gatack' ? 'Gatack (+ Kabuto)' : 'Kabuto'}
                        {ch.hyperUnlocked ? ' · Hyper' : ''}
                      </span>
                      <span className="font-mono-num text-slate-400">
                        {record ? `Skor terbaik ${record.bestScore}` : unlocked ? 'Siap dimainkan' : 'Terkunci'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Arena Duel Select Modal */}
      {panel === 'arena' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 sm:p-6">
          <div className="w-full max-w-4xl rounded-xl border border-slate-700/80 bg-[#0F1623] p-6 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Mode Arena: Duel Clock Up</h2>
                <p className="text-sm text-slate-400">
                  Langsung bertarung melawan bos ikonik tanpa cutscene cerita.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup mode arena"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
              {ARENA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onStartArena({ ...preset, rider: save.selectedRider })}
                  className="flex flex-col justify-between rounded-lg border border-slate-700 bg-[#141D2E] p-5 text-left transition hover:border-cyan-400/70 hover:bg-[#192438] cursor-pointer"
                >
                  <div>
                    <p className="text-xs text-cyan-300">
                      Arena: {preset.arena.replace('_', ' ').toUpperCase()} · Pakai: {activeRiderInfo.name}
                    </p>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-white">{preset.name}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{preset.description}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
                    <span>Lawan: {preset.opponentName}</span>
                    <span className="font-mono-num text-amber-300">HP {preset.opponentHp}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Daily Missions Modal */}
      {panel === 'daily' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 sm:p-6">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700/80 bg-[#0F1623] p-6 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 gap-4">
              <div>
                <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
                  <Trophy className="h-6 w-6 text-amber-400" />
                  Misi Harian ZECT
                </h2>
                <p className="text-sm text-slate-400">
                  Selesaikan misi setiap hari untuk meraih Zecter Points (ZP) dan membuka Rider baru.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Tutup misi harian"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-lg border border-amber-400/30 bg-amber-950/25 px-4 py-3 text-sm">
              <span className="text-slate-200">Saldo Zecter Points kamu</span>
              <strong className="font-mono-num text-lg font-bold text-amber-300">{save.zecterPoints} ZP</strong>
            </div>

            <div className="mt-4 flex flex-col gap-3 overflow-y-auto pr-1">
              {DAILY_MISSION_TEMPLATES.map((m) => {
                const cur = Math.min(m.target, daily.progress[m.id] || 0);
                const pct = Math.round((cur / m.target) * 100);
                const done = cur >= m.target;
                const claimed = Boolean(daily.claimed[m.id]);
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border p-4 ${
                      claimed
                        ? 'border-emerald-500/30 bg-emerald-950/20'
                        : done
                          ? 'border-amber-400/60 bg-amber-950/25'
                          : 'border-slate-700 bg-[#141D2E]'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-white">{m.title}</h3>
                        <span className="font-mono-num text-xs font-bold text-amber-300">+{m.rewardZp} ZP</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-300">{m.description}</p>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full transition-[width] duration-200 ${
                              claimed ? 'bg-emerald-400' : done ? 'bg-amber-400' : 'bg-cyan-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] text-slate-300">
                          {cur}/{m.target}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!done || claimed}
                      onClick={() => onClaimDailyMission(m.id)}
                      className={`shrink-0 rounded-lg px-4 py-2.5 font-display text-xs font-bold transition whitespace-nowrap ${
                        claimed
                          ? 'border border-emerald-500/40 bg-emerald-900/40 text-emerald-200 cursor-default'
                          : done
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                            : 'border border-slate-700 bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {claimed ? (
                        <span className="flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" />
                          Diklaim
                        </span>
                      ) : done ? (
                        `Klaim +${m.rewardZp} ZP`
                      ) : (
                        'Berlangsung'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex justify-end border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => {
                  setCustomTab('riders');
                  setPanel('customize');
                }}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 font-display text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                Tukar ZP & Buka Rider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Customizer & Unlockable Riders Panel (docked right so live 3D Rider shines on the left!) */}
      {panel === 'customize' && (
        <div className="absolute inset-0 z-30 flex items-center justify-end p-4 sm:p-6 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md rounded-xl border border-slate-700/90 bg-[#0F1623]/94 p-5 shadow-2xl max-h-[86vh] flex flex-col">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-800 gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                  <Palette className="h-5 w-5 text-cyan-300" />
                  Kustomisasi Visual
                </h2>
                <p className="text-xs text-slate-400">
                  Lihat langsung warna aura & Rider 3D di layar utama.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Tutup kustomisasi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Balance + Subtabs */}
            <div className="mt-3.5 flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setCustomTab('aura')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    customTab === 'aura'
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  Aura Clock Up
                </button>
                <button
                  type="button"
                  onClick={() => setCustomTab('riders')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    customTab === 'riders'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  Koleksi Rider ({save.unlockedRiders.length}/{UNLOCKABLE_RIDERS.length})
                </button>
              </div>
              <span className="font-mono-num text-xs font-bold text-amber-300">{save.zecterPoints} ZP</span>
            </div>

            {customTab === 'aura' ? (
              <div className="mt-4 grid grid-cols-1 gap-2.5 overflow-y-auto pr-1">
                {CLOCK_UP_AURAS.map((aura) => {
                  const selected = save.clockUpAuraId === aura.id;
                  return (
                    <button
                      key={aura.id}
                      type="button"
                      onClick={() => onSelectClockUpAura(aura.id)}
                      className={`flex items-center justify-between gap-3 rounded-lg border p-3.5 text-left transition cursor-pointer ${
                        selected
                          ? 'bg-[#172338] text-white'
                          : 'border-slate-700/80 bg-[#121A2B] hover:border-slate-500 text-slate-200'
                      }`}
                      style={
                        selected
                          ? { borderColor: aura.hex, boxShadow: `0 0 18px ${aura.glowRgba}` }
                          : undefined
                      }
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-9 w-9 rounded-full border-2 border-white/60 shrink-0"
                          style={{
                            background: `radial-gradient(circle at 35% 35%, #ffffff, ${aura.hex} 58%, #090d14 100%)`,
                            boxShadow: `0 0 16px ${aura.glowRgba}`,
                          }}
                        />
                        <div>
                          <div className="font-display text-sm font-bold text-white">{aura.name}</div>
                          <div className="text-[11px] text-slate-400">{aura.subtitle}</div>
                        </div>
                      </div>
                      {selected && (
                        <span className="font-display text-[11px] font-bold" style={{ color: aura.hex }}>
                          Aktif
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2.5 overflow-y-auto pr-1">
                {UNLOCKABLE_RIDERS.map((rider) => {
                  const unlocked = save.unlockedRiders.includes(rider.id);
                  const active = save.selectedRider === rider.id;
                  const canAfford = save.zecterPoints >= rider.cost;
                  return (
                    <div
                      key={rider.id}
                      className={`rounded-lg border p-3.5 ${
                        active
                          ? 'border-amber-300 bg-[#1A2438]'
                          : 'border-slate-700/80 bg-[#121A2B]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: rider.accentHex }}
                            />
                            <h3 className="font-display text-sm font-bold text-white">{rider.name}</h3>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {rider.role} · {rider.weaponLabel}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-300">{rider.description}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        {unlocked ? (
                          <button
                            type="button"
                            disabled={active}
                            onClick={() => onSelectRider(rider.id)}
                            className={`w-full rounded-lg py-2 font-display text-xs font-bold transition ${
                              active
                                ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200 cursor-default'
                                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 cursor-pointer'
                            }`}
                          >
                            {active ? 'Sedang Dipakai' : 'Pilih Rider'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onUnlockRider(rider.id)}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 font-display text-xs font-bold transition ${
                              canAfford
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                                : 'border border-slate-700 bg-slate-800/80 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Buka · {rider.cost} ZP
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Background Music Track Selector Modal */}
      {panel === 'music' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 sm:p-6">
          <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#0F1623] p-6 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 gap-4">
              <div>
                <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
                  <Music className="h-5 w-5" style={{ color: activeTrack.id === 'off' ? '#94A3B8' : activeTrack.accentHex }} />
                  Pilih Musik Tema Henshin
                </h2>
                <p className="text-sm text-slate-400">
                  Pilih lagu latar klasik untuk menemani layar utama dan pertempuran.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Tutup pemilih musik"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-y-auto pr-1">
              <MusicTrackPicker
                selectedTrack={save.musicTrackId}
                muted={save.muted}
                onSelect={onSelectMusicTrack}
              />
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={onToggleMute}
                className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                {save.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
                {save.muted ? 'Suara Disenyapkan' : 'Suara Aktif'}
              </button>
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="rounded-lg bg-red-600 px-5 py-2 font-display text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
