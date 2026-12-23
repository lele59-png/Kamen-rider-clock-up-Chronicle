export type ArenaId = 'shibuya' | 'zect' | 'bistro' | 'area_x';

export type PlayableRiderId = 'kabuto' | 'gatack' | 'thebee' | 'dark_kabuto';

export type ClockUpAuraId = 'cyan' | 'gold' | 'crimson' | 'cobalt' | 'violet' | 'emerald';

export type MusicTrackId =
  | 'next_level'
  | 'lord_speed'
  | 'full_force'
  | 'hyper_clock'
  | 'silent_night'
  | 'off';

export type RiderFormId =
  | 'tendou_human'
  | 'kagami_human'
  | 'kabuto_masked'
  | 'kabuto_rider'
  | 'kabuto_hyper'
  | 'gatack_masked'
  | 'gatack_rider'
  | 'thebee'
  | 'dark_kabuto';

export type EnemyKind =
  | 'worm_pupa'
  | 'worm_salis'
  | 'worm_cassis'
  | 'worm_gryllus'
  | 'thebee'
  | 'dark_kabuto';

export type PortraitId = 'tendou' | 'kagami' | 'hiyori' | 'yaguruma' | 'mishima' | 'narrator';

export interface DialogueLine {
  speaker: string;
  role: string;
  portrait: PortraitId;
  text: string;
  side: 'left' | 'right' | 'center';
}

export interface WaveDefinition {
  title: string;
  enemies: Array<{
    kind: EnemyKind;
    name: string;
    hp: number;
    damage: number;
    speed: number;
    isBoss?: boolean;
    canClockUp?: boolean;
    spawnAngle: number;
    spawnDist: number;
  }>;
}

export type StoryIntroTheme = 'meteor' | 'bistro' | 'zect' | 'storm' | 'shadow';

export interface StoryChapter {
  id: number;
  code: string;
  episodeLabel: string;
  introTheme: StoryIntroTheme;
  introHeadline: string;
  introSubline: string;
  title: string;
  location: string;
  year: string;
  summary: string;
  arena: ArenaId;
  playerRider: PlayableRiderId;
  startMasked: boolean;
  hasGatackAlly: boolean;
  hyperUnlocked: boolean;
  introDialogues: DialogueLine[];
  outroDialogues: DialogueLine[];
  waves: WaveDefinition[];
  isSpecial?: boolean;
  specialGroup?: 'god_speed_love' | 'ten_o_tsugu_mono';
  specialBadge?: string;
}

export interface ArenaPreset {
  id: string;
  name: string;
  arena: ArenaId;
  rider: PlayableRiderId;
  opponent: EnemyKind;
  opponentName: string;
  opponentHp: number;
  description: string;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: 'normal' | 'crit' | 'clock' | 'kick' | 'dodge' | 'guard' | 'heal' | 'enemy';
}

export interface CombatBanner {
  id: number;
  title: string;
  subtitle: string;
  tone: 'crimson' | 'cyan' | 'gold' | 'cobalt';
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  clockEnergy: number;
  maxClockEnergy: number;
  isClockUp: boolean;
  clockAuraHex: string;
  enemyClockUpActive: boolean;
  enemyClockUpName: string;
  isMasked: boolean;
  isHyper: boolean;
  hyperUnlocked: boolean;
  riderId: PlayableRiderId;
  formLabel: string;
  comboCount: number;
  maxCombo: number;
  score: number;
  elapsedSec: number;
  clockUpUses: number;
  waveIndex: number;
  waveTotal: number;
  waveTitle: string;
  enemiesRemaining: number;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossClockUpReady: boolean;
  kickCooldown: number;
  kickMaxCd: number;
  isAirborne: boolean;
  isGuarding: boolean;
  skill1Cooldown: number;
  skill1MaxCd: number;
  riderKickCooldown: number;
  riderKickMaxCd: number;
  dashCooldown: number;
  dashMaxCd: number;
  hyperCooldown: number;
  hyperMaxCd: number;
  riderKickStep: 0 | 1 | 2 | 3;
  riderKickMode: 'none' | 'close' | 'far';
  isBeltOpen: boolean;
  beltStep: 0 | 1 | 2 | 3;
  targetDist: number;
  clockKickCombo: boolean;
  isChargingKick: boolean;
  isPaused: boolean;
  isVictoryCinematic: boolean;
  victoryPhase: 'none' | 'slowmo' | 'pose';
  floatingDamages: FloatingDamage[];
  activeBanner: CombatBanner | null;
  flashTone: 'none' | 'cyan' | 'crimson' | 'gold';
  allyHpPct: number | null;
  allyName: string;
}

export interface BattleResult {
  victory: boolean;
  mode: 'story' | 'arena';
  chapterId?: number;
  arenaPresetName?: string;
  elapsedSec: number;
  maxCombo: number;
  clockUpUses: number;
  score: number;
  hpRemainingPct: number;
  stars: 1 | 2 | 3;
  zecterPointsEarned?: number;
}

export interface DailyMissionState {
  dateKey: string;
  progress: Record<string, number>;
  claimed: Record<string, boolean>;
}

export interface SaveProgress {
  unlockedChapter: number;
  completedChapters: Record<number, { stars: 1 | 2 | 3; bestScore: number; bestTime: number }>;
  totalWins: number;
  muted: boolean;
  zecterPoints: number;
  unlockedRiders: PlayableRiderId[];
  selectedRider: PlayableRiderId;
  clockUpAuraId: ClockUpAuraId;
  musicTrackId: MusicTrackId;
  dailyState: DailyMissionState;
}
