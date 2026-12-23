import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { MUSIC_TRACKS, soundEngine } from './game/audio';
import { MAIN_EPISODE_COUNT, STORY_CHAPTERS } from './game/storyData';
import {
  DAILY_MISSION_TEMPLATES,
  UNLOCKABLE_RIDERS,
  createEmptyDailyState,
  ensureTodayDailyState,
  recordBattleDailyProgress,
} from './game/progression';
import {
  ArenaPreset,
  BattleResult,
  ClockUpAuraId,
  HudSnapshot,
  MusicTrackId,
  PlayableRiderId,
  SaveProgress,
  StoryChapter,
} from './game/types';
import { TitleMenu } from './components/TitleMenu';
import { StoryOverlay } from './components/StoryOverlay';
import { OpeningMeteorAnim } from './components/OpeningMeteorAnim';
import { StoryIntroAnim } from './components/StoryIntroAnim';
import { HenshinAnim } from './components/HenshinAnim';
import { StoryOutroAnim } from './components/StoryOutroAnim';
import { ZecterBeltModal } from './components/ZecterBeltModal';
import { CombatHud } from './components/CombatHud';
import { ResultModal } from './components/ResultModal';

const SAVE_KEY = 'kabuto_clock_up_chronicle_save_v1';

const DEFAULT_SAVE: SaveProgress = {
  unlockedChapter: 1,
  completedChapters: {},
  totalWins: 0,
  muted: false,
  zecterPoints: 100,
  unlockedRiders: ['kabuto'],
  selectedRider: 'kabuto',
  clockUpAuraId: 'cyan',
  musicTrackId: 'next_level',
  dailyState: createEmptyDailyState(),
};

function loadSave(): SaveProgress {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    const unlockedRiders =
      Array.isArray(parsed.unlockedRiders) && parsed.unlockedRiders.length > 0
        ? Array.from(new Set<PlayableRiderId>(['kabuto', ...parsed.unlockedRiders]))
        : (['kabuto'] as PlayableRiderId[]);
    const selectedRider =
      parsed.selectedRider && unlockedRiders.includes(parsed.selectedRider)
        ? parsed.selectedRider
        : 'kabuto';
    const validMusicTrack =
      parsed.musicTrackId && MUSIC_TRACKS.some((t) => t.id === parsed.musicTrackId)
        ? parsed.musicTrackId
        : 'next_level';
    return {
      unlockedChapter: Math.max(1, Math.min(MAIN_EPISODE_COUNT, parsed.unlockedChapter || 1)),
      completedChapters: parsed.completedChapters || {},
      totalWins: parsed.totalWins || 0,
      muted: Boolean(parsed.muted),
      zecterPoints: typeof parsed.zecterPoints === 'number' ? Math.max(0, parsed.zecterPoints) : 100,
      unlockedRiders,
      selectedRider,
      clockUpAuraId: parsed.clockUpAuraId || 'cyan',
      musicTrackId: validMusicTrack,
      dailyState: ensureTodayDailyState(parsed.dailyState),
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

type AppPhase =
  | 'opening_meteor'
  | 'title'
  | 'story_anim'
  | 'story_intro'
  | 'henshin_seq'
  | 'playing'
  | 'story_outro'
  | 'story_outro_anim'
  | 'result';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveProgress>(() => loadSave());
  const [phase, setPhase] = useState<AppPhase>('opening_meteor');
  const [activeChapter, setActiveChapter] = useState<StoryChapter | null>(null);
  const [activeArena, setActiveArena] = useState<ArenaPreset | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [result, setResult] = useState<BattleResult | null>(null);

  // Sync mute & music preferences into Web Audio engine
  useEffect(() => {
    soundEngine.setMusicTrack(save.musicTrackId, false);
    soundEngine.setMuted(save.muted);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }, [save]);

  const handleBattleEnd = useCallback((res: BattleResult) => {
    const earnedZp = res.victory ? 30 + (res.stars === 3 ? 10 : 0) : 10;
    const resultWithZp: BattleResult = { ...res, zecterPointsEarned: earnedZp };
    setResult(resultWithZp);

    setSave((prev) => {
      const next: SaveProgress = {
        ...prev,
        zecterPoints: prev.zecterPoints + earnedZp,
        dailyState: recordBattleDailyProgress(prev.dailyState, {
          victory: res.victory,
          clockUpUses: res.clockUpUses,
          maxCombo: res.maxCombo,
        }),
        completedChapters: { ...prev.completedChapters },
      };
      if (res.victory) {
        next.totalWins = prev.totalWins + 1;
        if (res.mode === 'story' && res.chapterId) {
          const prevRec = prev.completedChapters[res.chapterId];
          next.completedChapters[res.chapterId] = {
            stars: prevRec ? (Math.max(prevRec.stars, res.stars) as 1 | 2 | 3) : res.stars,
            bestScore: prevRec ? Math.max(prevRec.bestScore, res.score) : res.score,
            bestTime: prevRec ? Math.min(prevRec.bestTime, res.elapsedSec) : res.elapsedSec,
          };
          if (res.chapterId <= MAIN_EPISODE_COUNT) {
            next.unlockedChapter = Math.min(
              MAIN_EPISODE_COUNT,
              Math.max(prev.unlockedChapter, res.chapterId + 1),
            );
          }
        }
      }
      return next;
    });

    if (res.victory && res.mode === 'story') {
      setPhase('story_outro');
      return;
    }
    setPhase('result');
  }, []);

  // Mount Three.js GameEngine exactly once inside dedicated isolated ref container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new GameEngine(el, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onBattleEnd: (res) => handleBattleEnd(res),
    });
    engineRef.current = engine;
    engine.setClockUpAura(save.clockUpAuraId, false);
    if (save.selectedRider !== 'kabuto') {
      engine.loadPreviewArena('shibuya', save.selectedRider, false, false, false);
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleBattleEnd]);

  // Keep engine aura synced when user updates customizer
  useEffect(() => {
    engineRef.current?.setClockUpAura(save.clockUpAuraId, false);
  }, [save.clockUpAuraId]);

  const handleToggleMute = () => {
    setSave((prev) => {
      const nextMuted = !prev.muted;
      if (!nextMuted) {
        soundEngine.setMuted(false);
        soundEngine.unlock();
      }
      return { ...prev, muted: nextMuted };
    });
  };

  const handleSelectMusicTrack = (trackId: MusicTrackId) => {
    setSave((prev) => {
      const shouldUnmute = trackId !== 'off' && prev.muted;
      if (shouldUnmute) {
        soundEngine.setMuted(false);
      }
      soundEngine.setMusicTrack(trackId, trackId !== 'off');
      return {
        ...prev,
        muted: shouldUnmute ? false : prev.muted,
        musicTrackId: trackId,
      };
    });
  };

  const handleSelectClockUpAura = (auraId: ClockUpAuraId) => {
    soundEngine.unlock();
    soundEngine.playPerfectDodge();
    setSave((prev) => ({ ...prev, clockUpAuraId: auraId }));
    engineRef.current?.setClockUpAura(auraId, true);
  };

  const handleClaimDailyMission = (missionId: string) => {
    soundEngine.unlock();
    const template = DAILY_MISSION_TEMPLATES.find((m) => m.id === missionId);
    if (!template) return;
    setSave((prev) => {
      const daily = ensureTodayDailyState(prev.dailyState);
      if (daily.claimed[missionId]) return prev;
      if ((daily.progress[missionId] || 0) < template.target) return prev;
      daily.claimed[missionId] = true;
      soundEngine.playVictory();
      return {
        ...prev,
        zecterPoints: prev.zecterPoints + template.rewardZp,
        dailyState: daily,
      };
    });
  };

  const handleUnlockRider = (riderId: PlayableRiderId) => {
    soundEngine.unlock();
    const rider = UNLOCKABLE_RIDERS.find((r) => r.id === riderId);
    if (!rider) return;
    setSave((prev) => {
      if (prev.unlockedRiders.includes(riderId)) return prev;
      if (prev.zecterPoints < rider.cost) return prev;
      soundEngine.playHyperActivate();
      engineRef.current?.loadPreviewArena('shibuya', riderId, false, false, false);
      engineRef.current?.setClockUpAura(prev.clockUpAuraId, true);
      return {
        ...prev,
        zecterPoints: prev.zecterPoints - rider.cost,
        unlockedRiders: [...prev.unlockedRiders, riderId],
        selectedRider: riderId,
      };
    });
  };

  const handleSelectRider = (riderId: PlayableRiderId) => {
    soundEngine.unlock();
    setSave((prev) => {
      if (!prev.unlockedRiders.includes(riderId)) return prev;
      soundEngine.playRiderKickStep(1);
      engineRef.current?.loadPreviewArena('shibuya', riderId, false, false, false);
      engineRef.current?.setClockUpAura(prev.clockUpAuraId, true);
      return { ...prev, selectedRider: riderId };
    });
  };

  // Switch 3D camera directly to front close-up during Henshin sequence!
  useEffect(() => {
    engineRef.current?.setHenshinCamera(phase === 'henshin_seq');
  }, [phase]);

  const handleStartStoryChapter = (chapter: StoryChapter) => {
    soundEngine.unlock();
    setActiveChapter(chapter);
    setActiveArena(null);
    setResult(null);
    engineRef.current?.loadPreviewArena(
      chapter.arena,
      chapter.playerRider,
      chapter.hasGatackAlly,
      true,
      true,
    );
    setPhase('story_anim');
  };

  const handleIntroComplete = () => {
    if (!activeChapter) return;
    setPhase('henshin_seq');
  };

  const handleHenshinComplete = () => {
    if (!activeChapter) return;
    setPhase('playing');
    engineRef.current?.startMission({ mode: 'story', chapter: activeChapter });
  };

  const handleOutroComplete = () => {
    setPhase('story_outro_anim');
  };

  const handleOutroAnimComplete = () => {
    setPhase('result');
  };

  const handleStartArena = (preset: ArenaPreset) => {
    soundEngine.unlock();
    setActiveChapter(null);
    setActiveArena(preset);
    setResult(null);
    setPhase('playing');
    engineRef.current?.startMission({ mode: 'arena', arenaPreset: preset });
  };

  const handleReplay = () => {
    setResult(null);
    if (activeChapter) {
      setPhase('playing');
      engineRef.current?.startMission({ mode: 'story', chapter: activeChapter });
    } else if (activeArena) {
      setPhase('playing');
      engineRef.current?.startMission({ mode: 'arena', arenaPreset: activeArena });
    }
  };

  const getNextChapter = (ch: StoryChapter | null): StoryChapter | null => {
    if (!ch) return null;
    const candidate = STORY_CHAPTERS.find((c) => c.id === ch.id + 1);
    if (!candidate) return null;
    if (Boolean(candidate.isSpecial) !== Boolean(ch.isSpecial)) return null;
    if (ch.isSpecial && candidate.specialGroup !== ch.specialGroup) return null;
    return candidate;
  };

  const handleNextChapter = () => {
    if (!activeChapter) return;
    const next = getNextChapter(activeChapter);
    if (next) {
      handleStartStoryChapter(next);
    } else {
      handleExitToMenu();
    }
  };

  const handleExitToMenu = () => {
    engineRef.current?.stopMission();
    engineRef.current?.loadPreviewArena('shibuya', save.selectedRider, false, false, false);
    setResult(null);
    setHud(null);
    setPhase('title');
  };

  const hasNextChapter = Boolean(getNextChapter(activeChapter));

  return (
    <div className="landscape-lock-root bg-[#090D14]">
      {/* Dedicated isolated WebGL 3D Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 z-0 h-full w-full" />

      {/* Full Opening Prologue Animation: Meteor carrying Worm eggs -> Shibuya impact -> Hatching -> 2006 */}
      {phase === 'opening_meteor' && (
        <OpeningMeteorAnim onComplete={() => setPhase('title')} />
      )}

      {/* Title Screen */}
      {phase === 'title' && (
        <TitleMenu
          save={save}
          onStartStoryChapter={handleStartStoryChapter}
          onStartArena={handleStartArena}
          onPlayOpening={() => setPhase('opening_meteor')}
          onToggleMute={handleToggleMute}
          onSelectClockUpAura={handleSelectClockUpAura}
          onSelectMusicTrack={handleSelectMusicTrack}
          onClaimDailyMission={handleClaimDailyMission}
          onUnlockRider={handleUnlockRider}
          onSelectRider={handleSelectRider}
        />
      )}

      {/* Animated Episode Opening Sequence */}
      {phase === 'story_anim' && activeChapter && (
        <StoryIntroAnim
          key={`anim-${activeChapter.id}`}
          chapter={activeChapter}
          onComplete={() => setPhase('story_intro')}
        />
      )}

      {/* Story Mode Meeting & Storytelling Dialogue */}
      {phase === 'story_intro' && activeChapter && (
        <StoryOverlay
          key={`intro-${activeChapter.id}`}
          chapter={activeChapter}
          phase="intro"
          dialogues={activeChapter.introDialogues}
          onComplete={handleIntroComplete}
        />
      )}

      {/* Interactive Henshin Transformation Sequence */}
      {phase === 'henshin_seq' && activeChapter && (
        <HenshinAnim
          key={`henshin-${activeChapter.id}`}
          chapter={activeChapter}
          onTriggerBurst={() => engineRef.current?.triggerHenshinBurst()}
          onComplete={handleHenshinComplete}
        />
      )}

      {/* Story Mode Epilogue Dialogue */}
      {phase === 'story_outro' && activeChapter && (
        <StoryOverlay
          key={`outro-${activeChapter.id}`}
          chapter={activeChapter}
          phase="outro"
          dialogues={activeChapter.outroDialogues}
          onComplete={handleOutroComplete}
        />
      )}

      {/* Chapter Closing Cinematic Animation */}
      {phase === 'story_outro_anim' && activeChapter && (
        <StoryOutroAnim
          key={`outro-anim-${activeChapter.id}`}
          chapter={activeChapter}
          nextChapter={getNextChapter(activeChapter)}
          onComplete={handleOutroAnimComplete}
        />
      )}

      {/* Active Real-Time Combat HUD */}
      {phase === 'playing' && hud && (
        <CombatHud
          hud={hud}
          muted={save.muted}
          musicTrackId={save.musicTrackId}
          onAttack={() => engineRef.current?.triggerAttack()}
          onKick={() => engineRef.current?.triggerKick()}
          onJump={() => engineRef.current?.triggerJump()}
          onGuard={(active) => engineRef.current?.setGuarding(active)}
          onSkill1={() => engineRef.current?.triggerSkill1()}
          onClockUp={() => engineRef.current?.toggleClockUp()}
          onRiderKick={() => engineRef.current?.triggerRiderKick()}
          onDash={() => engineRef.current?.triggerDash()}
          onHyper={() => engineRef.current?.triggerHyper()}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onPause={() => engineRef.current?.togglePause()}
          onToggleMute={handleToggleMute}
          onSelectMusicTrack={handleSelectMusicTrack}
          onRestart={handleReplay}
          onExitToMenu={handleExitToMenu}
          onSkipVictory={() => engineRef.current?.skipVictoryCinematic()}
        />
      )}

      {/* Interactive Zecter Belt Control Overlay during Rider Kick */}
      {phase === 'playing' && hud?.isBeltOpen && (
        <ZecterBeltModal
          riderId={hud.riderId}
          isHyper={hud.isHyper}
          isClockUp={hud.isClockUp}
          beltStep={hud.beltStep}
          targetDist={hud.targetDist}
          episodeLabel={activeChapter?.episodeLabel}
          onPressButton={(step) => engineRef.current?.pressBeltButton(step)}
          onFlipHorn={() => engineRef.current?.executeBeltRiderKick()}
          onCancel={() => engineRef.current?.cancelRiderKickBelt()}
        />
      )}

      {/* Result Modal */}
      {phase === 'result' && result && (
        <ResultModal
          result={result}
          hasNextChapter={hasNextChapter}
          onNextChapter={handleNextChapter}
          onReplay={handleReplay}
          onMenu={handleExitToMenu}
        />
      )}
    </div>
  );
}
