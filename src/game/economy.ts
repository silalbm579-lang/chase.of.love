import { CameraViewMode } from './types';

export type UpgradeId = 'headStart' | 'magnetBoost' | 'extraLife';

export interface PlayerUpgrades {
  headStart: boolean;
  magnetBoost: boolean;
  extraLife: boolean;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  cost: number;
  description: string;
  benefitLabel: string;
  accent: 'amber' | 'sky' | 'rose';
}

export const COINS_STORAGE_KEY = 'chase_of_love_coins_v1';
export const UPGRADES_STORAGE_KEY = 'chase_of_love_upgrades_v1';
export const CAMERA_VIEW_STORAGE_KEY = 'chase_of_love_camera_view_v1';

export function loadCameraView(): CameraViewMode {
  try {
    const raw = window.localStorage.getItem(CAMERA_VIEW_STORAGE_KEY);
    return raw === 'first-person' ? 'first-person' : 'third-person';
  } catch {
    return 'third-person';
  }
}

export function saveCameraView(view: CameraViewMode): void {
  try {
    window.localStorage.setItem(CAMERA_VIEW_STORAGE_KEY, view);
  } catch {
    // Ignore storage restrictions
  }
}

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    id: 'headStart',
    name: 'Head Start',
    cost: 50,
    description: 'Start every run with a 10-meter head start down the boulevard.',
    benefitLabel: '+10m every run',
    accent: 'amber',
  },
  {
    id: 'magnetBoost',
    name: 'Coin Magnet Upgrade',
    cost: 100,
    description: 'Boosts Love Magnet duration so you pull coins for 8.5s instead of 5s.',
    benefitLabel: '8.5s magnet duration',
    accent: 'sky',
  },
  {
    id: 'extraLife',
    name: 'Extra Life',
    cost: 200,
    description: 'Absorb one obstacle crash per run with brief recovery invulnerability.',
    benefitLabel: '1 free crash per run',
    accent: 'rose',
  },
];

export const DEFAULT_UPGRADES: PlayerUpgrades = {
  headStart: false,
  magnetBoost: false,
  extraLife: false,
};

export function loadCoinBalance(): number {
  try {
    const raw = window.localStorage.getItem(COINS_STORAGE_KEY);
    if (raw === null) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveCoinBalance(balance: number): void {
  try {
    const safeBalance = Math.max(0, Math.floor(balance));
    window.localStorage.setItem(COINS_STORAGE_KEY, String(safeBalance));
  } catch {
    // Ignore storage restrictions
  }
}

export function loadPlayerUpgrades(): PlayerUpgrades {
  try {
    const raw = window.localStorage.getItem(UPGRADES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UPGRADES };
    const parsed = JSON.parse(raw) as Partial<PlayerUpgrades>;
    return {
      headStart: Boolean(parsed.headStart),
      magnetBoost: Boolean(parsed.magnetBoost),
      extraLife: Boolean(parsed.extraLife),
    };
  } catch {
    return { ...DEFAULT_UPGRADES };
  }
}

export function savePlayerUpgrades(upgrades: PlayerUpgrades): void {
  try {
    window.localStorage.setItem(UPGRADES_STORAGE_KEY, JSON.stringify(upgrades));
  } catch {
    // Ignore storage restrictions
  }
}
