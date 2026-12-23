import { ClockUpAuraId, DailyMissionState, PlayableRiderId, SaveProgress } from './types';

export interface ClockUpAuraConfig {
  id: ClockUpAuraId;
  name: string;
  subtitle: string;
  hex: string;
  colorNum: number;
  glowRgba: string;
  bgTintHex: number;
  fogTintHex: number;
}

export const CLOCK_UP_AURAS: ClockUpAuraConfig[] = [
  {
    id: 'cyan',
    name: 'Sian ZECT',
    subtitle: 'Aura standar Clock Up Kabuto',
    hex: '#22d3ee',
    colorNum: 0x22d3ee,
    glowRgba: 'rgba(34, 211, 238, 0.55)',
    bgTintHex: 0x052836,
    fogTintHex: 0x073445,
  },
  {
    id: 'gold',
    name: 'Emas Hyper',
    subtitle: 'Pendaran Hyper Clock Up',
    hex: '#fbbf24',
    colorNum: 0xfbbf24,
    glowRgba: 'rgba(251, 191, 36, 0.58)',
    bgTintHex: 0x302006,
    fogTintHex: 0x3d2a09,
  },
  {
    id: 'crimson',
    name: 'Merah Kabuto',
    subtitle: 'Gelombang kecepatan kumbang merah',
    hex: '#ef4444',
    colorNum: 0xef4444,
    glowRgba: 'rgba(239, 68, 68, 0.58)',
    bgTintHex: 0x310a0f,
    fogTintHex: 0x420e15,
  },
  {
    id: 'cobalt',
    name: 'Biru Gatack',
    subtitle: 'Plasma kumbang rusa kobalt',
    hex: '#3b82f6',
    colorNum: 0x3b82f6,
    glowRgba: 'rgba(59, 130, 246, 0.58)',
    bgTintHex: 0x071b3a,
    fogTintHex: 0x0a254d,
  },
  {
    id: 'violet',
    name: 'Ungu Sasword',
    subtitle: 'Kilatan bayangan ungu elektrik',
    hex: '#a855f7',
    colorNum: 0xa855f7,
    glowRgba: 'rgba(168, 85, 247, 0.58)',
    bgTintHex: 0x220b38,
    fogTintHex: 0x2f104c,
  },
  {
    id: 'emerald',
    name: 'Hijau Bio',
    subtitle: 'Energi evolusi Native cepat',
    hex: '#34d399',
    colorNum: 0x34d399,
    glowRgba: 'rgba(52, 211, 153, 0.55)',
    bgTintHex: 0x062b20,
    fogTintHex: 0x093b2c,
  },
];

export function getClockUpAura(id: ClockUpAuraId | undefined): ClockUpAuraConfig {
  return CLOCK_UP_AURAS.find((a) => a.id === id) || CLOCK_UP_AURAS[0];
}

export interface UnlockableRiderConfig {
  id: PlayableRiderId;
  name: string;
  role: string;
  cost: number;
  accentHex: string;
  description: string;
  weaponLabel: string;
}

export const UNLOCKABLE_RIDERS: UnlockableRiderConfig[] = [
  {
    id: 'kabuto',
    name: 'Kamen Rider Kabuto',
    role: 'Tendou Souji',
    cost: 0,
    accentHex: '#EF4444',
    description: 'Pertarungan tangan kosong cepat, Masked Form kuat, serta akses Hyper Form.',
    weaponLabel: 'Tangan Kosong / Perfect Zecter',
  },
  {
    id: 'gatack',
    name: 'Kamen Rider Gatack',
    role: 'Arata Kagami',
    cost: 150,
    accentHex: '#3B82F6',
    description: 'Masked Form bermeriam bahu Vulcan & tebasan pedang kembar Double Calibur.',
    weaponLabel: 'Gatack Vulcan / Double Calibur',
  },
  {
    id: 'thebee',
    name: 'Kamen Rider TheBee',
    role: 'Sou Yaguruma',
    cost: 300,
    accentHex: '#EAB308',
    description: 'Serangan menusuk super cepat dengan TheBee Stinger di pergelangan tangan.',
    weaponLabel: 'TheBee Stinger',
  },
  {
    id: 'dark_kabuto',
    name: 'Dark Kabuto',
    role: 'Bayangan Area X',
    cost: 500,
    accentHex: '#DC2626',
    description: 'Armor hitam bersirkuit merah menyala dengan kecepatan & daya rusak tinggi.',
    weaponLabel: 'Cakar Kegelapan (Tangan Kosong)',
  },
];

export interface DailyMissionTemplate {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardZp: number;
  metric: 'wins' | 'clockUpUses' | 'maxCombo';
}

export const DAILY_MISSION_TEMPLATES: DailyMissionTemplate[] = [
  {
    id: 'daily_win_1',
    title: 'Penjaga Tokyo',
    description: 'Menangkan 1 pertarungan (Story atau Arena).',
    target: 1,
    rewardZp: 80,
    metric: 'wins',
  },
  {
    id: 'daily_clock_3',
    title: 'Penguasa Waktu',
    description: 'Aktifkan Clock Up sebanyak 3 kali hari ini.',
    target: 3,
    rewardZp: 90,
    metric: 'clockUpUses',
  },
  {
    id: 'daily_combo_12',
    title: 'Rantai Kilat',
    description: 'Capai kombo maksimal minimal 12 HIT dalam 1 duel.',
    target: 12,
    rewardZp: 120,
    metric: 'maxCombo',
  },
  {
    id: 'daily_win_3',
    title: 'Ace ZECT',
    description: 'Menangkan 3 pertarungan hari ini.',
    target: 3,
    rewardZp: 180,
    metric: 'wins',
  },
];

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createEmptyDailyState(dateKey = getTodayDateKey()): DailyMissionState {
  return {
    dateKey,
    progress: {},
    claimed: {},
  };
}

export function ensureTodayDailyState(state: DailyMissionState | undefined): DailyMissionState {
  const today = getTodayDateKey();
  if (!state || state.dateKey !== today) {
    return createEmptyDailyState(today);
  }
  return {
    dateKey: state.dateKey,
    progress: { ...(state.progress || {}) },
    claimed: { ...(state.claimed || {}) },
  };
}

export function getUnclaimedMissionCount(save: SaveProgress): number {
  const daily = ensureTodayDailyState(save.dailyState);
  return DAILY_MISSION_TEMPLATES.filter((m) => {
    const val = daily.progress[m.id] || 0;
    return val >= m.target && !daily.claimed[m.id];
  }).length;
}

export function recordBattleDailyProgress(
  daily: DailyMissionState | undefined,
  battle: { victory: boolean; clockUpUses: number; maxCombo: number },
): DailyMissionState {
  const next = ensureTodayDailyState(daily);
  for (const m of DAILY_MISSION_TEMPLATES) {
    const cur = next.progress[m.id] || 0;
    if (m.metric === 'wins' && battle.victory) {
      next.progress[m.id] = Math.min(m.target, cur + 1);
    } else if (m.metric === 'clockUpUses' && battle.clockUpUses > 0) {
      next.progress[m.id] = Math.min(m.target, cur + battle.clockUpUses);
    } else if (m.metric === 'maxCombo' && battle.maxCombo > cur) {
      next.progress[m.id] = Math.min(m.target, battle.maxCombo);
    }
  }
  return next;
}
