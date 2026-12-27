import {
  CottageDecorations,
  CushionDecorId,
  FlowerDecorId,
  ShelfDecorId,
} from '../data/cottage';

import { hasAllWishStars } from '../data/secretGarden';
import { WishStarId } from '../data/starlight';

export const SAVE_SCHEMA_VERSION = 4;
export const SAVE_STORAGE_KEY = 'nanas_little_universe_save_v1';

export type LocationId = 'rose_meadow' | 'little_cottage' | 'starlight_hill' | 'secret_garden';

const MIN_WORLD_X = 32;
const MAX_WORLD_X = 2528;
const DEFAULT_NANA_X = 295; // doorwayX (240) + 55

const VALID_FLOWERS: FlowerDecorId[] = ['none', 'blue_roses', 'white_peonies', 'lavender_sprig'];
const VALID_SHELF: ShelfDecorId[] = ['none', 'tea_tin', 'music_box', 'snowglobe'];
const VALID_CUSHIONS: CushionDecorId[] = ['none', 'sky_silk', 'blush_floral', 'cream_knit'];
const VALID_LOCATIONS: LocationId[] = [
  'rose_meadow',
  'little_cottage',
  'starlight_hill',
  'secret_garden',
];
const VALID_LETTERS = ['cottage_letter_tea', 'cottage_letter_shelf'] as const;
const VALID_WISH_STARS: WishStarId[] = ['wish_calm', 'wish_warmth', 'wish_starlight'];

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  reducedMotion: boolean;
}

export interface GameDiscoveries {
  openingCompleted: boolean;
  lanlanGreeted: boolean;
  lanlanNamed: boolean;
  blueRoseDiscovered: boolean;
}

export interface SaveData {
  schemaVersion: number;
  savedAt: string;
  location: LocationId;
  unlockedLocations: LocationId[];
  nanaX: number;
  cottageNanaX: number; // normalized 0.02..0.98 for responsive cottage width
  starlightNanaX: number; // normalized 0.02..0.98 for responsive hillside width
  secretGardenNanaX: number; // normalized 0.02..0.98 for responsive garden width
  discoveries: GameDiscoveries;
  journalEntries: string[];
  cottageDecorations: CottageDecorations;
  cottageLettersRead: Array<'cottage_letter_tea' | 'cottage_letter_shelf'>;
  cottageEntered: boolean;
  cottageReadingDone: boolean;
  cottageUnlockSeen: boolean;
  starlightEntered: boolean;
  starlightSittingDone: boolean;
  wishStarsFound: WishStarId[];
  secretGardenEntered: boolean;
  finaleCompleted: boolean;
  settings: GameSettings;
}

function getSystemReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function clampWorldX(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(MIN_WORLD_X, Math.min(MAX_WORLD_X, value));
}

function clampCottageNormX(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0.02, Math.min(0.98, value));
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asChoice<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && allowed.includes(value as T) ? (value as T) : fallback;
}

export function createDefaultSettings(): GameSettings {
  return {
    musicVolume: 0.75,
    sfxVolume: 0.8,
    muted: false,
    reducedMotion: getSystemReducedMotion(),
  };
}

export function createDefaultSave(settingsOverride?: Partial<GameSettings>): SaveData {
  const baseSettings = createDefaultSettings();
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    location: 'rose_meadow',
    unlockedLocations: ['rose_meadow'],
    nanaX: DEFAULT_NANA_X,
    cottageNanaX: 0.84,
    starlightNanaX: 0.18,
    secretGardenNanaX: 0.16,
    discoveries: {
      openingCompleted: false,
      lanlanGreeted: false,
      lanlanNamed: false,
      blueRoseDiscovered: false,
    },
    journalEntries: [],
    cottageDecorations: {
      flowers: 'none',
      shelfObject: 'none',
      cushion: 'none',
    },
    cottageLettersRead: [],
    cottageEntered: false,
    cottageReadingDone: false,
    cottageUnlockSeen: false,
    starlightEntered: false,
    starlightSittingDone: false,
    wishStarsFound: [],
    secretGardenEntered: false,
    finaleCompleted: false,
    settings: {
      musicVolume: clampUnit(settingsOverride?.musicVolume, baseSettings.musicVolume),
      sfxVolume: clampUnit(settingsOverride?.sfxVolume, baseSettings.sfxVolume),
      muted: asBool(settingsOverride?.muted, baseSettings.muted),
      reducedMotion: asBool(settingsOverride?.reducedMotion, baseSettings.reducedMotion),
    },
  };
}

/**
 * Validates and migrates unknown parsed JSON into a safe v4 SaveData object.
 * Supports schemaVersion 1 (Phase 2), 2 (Phase 3), 3 (Phase 4), and 4 (Phase 5) saves.
 * Returns null if the data is missing, malformed, or uses an unsupported version.
 */
export function validateAndNormalizeSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  if (
    record.schemaVersion !== 1 &&
    record.schemaVersion !== 2 &&
    record.schemaVersion !== 3 &&
    record.schemaVersion !== SAVE_SCHEMA_VERSION
  ) {
    return null;
  }

  const rawDiscoveries =
    record.discoveries && typeof record.discoveries === 'object' && !Array.isArray(record.discoveries)
      ? (record.discoveries as Record<string, unknown>)
      : {};

  const rawSettings =
    record.settings && typeof record.settings === 'object' && !Array.isArray(record.settings)
      ? (record.settings as Record<string, unknown>)
      : {};

  const rawDecor =
    record.cottageDecorations &&
    typeof record.cottageDecorations === 'object' &&
    !Array.isArray(record.cottageDecorations)
      ? (record.cottageDecorations as Record<string, unknown>)
      : {};

  const defaults = createDefaultSettings();
  const savedAt =
    typeof record.savedAt === 'string' && !Number.isNaN(Date.parse(record.savedAt))
      ? record.savedAt
      : new Date().toISOString();

  const discoveries: GameDiscoveries = {
    openingCompleted: asBool(rawDiscoveries.openingCompleted, false),
    lanlanGreeted: asBool(rawDiscoveries.lanlanGreeted, false),
    lanlanNamed: asBool(rawDiscoveries.lanlanNamed, false),
    blueRoseDiscovered: asBool(rawDiscoveries.blueRoseDiscovered, false),
  };

  const cottageLettersRead = Array.isArray(record.cottageLettersRead)
    ? Array.from(
        new Set(
          record.cottageLettersRead.filter(
            (x): x is 'cottage_letter_tea' | 'cottage_letter_shelf' =>
              typeof x === 'string' &&
              (VALID_LETTERS as readonly string[]).includes(x)
          )
        )
      )
    : [];

  const wishStarsFound = Array.isArray(record.wishStarsFound)
    ? Array.from(
        new Set(
          record.wishStarsFound.filter(
            (x): x is WishStarId =>
              typeof x === 'string' && (VALID_WISH_STARS as readonly string[]).includes(x)
          )
        )
      )
    : [];

  const unlockedSet = new Set<LocationId>(['rose_meadow']);
  if (Array.isArray(record.unlockedLocations)) {
    for (const item of record.unlockedLocations) {
      if (
        item === 'rose_meadow' ||
        item === 'little_cottage' ||
        item === 'starlight_hill' ||
        item === 'secret_garden'
      ) {
        unlockedSet.add(item);
      }
    }
  }
  if (discoveries.lanlanNamed && discoveries.blueRoseDiscovered) {
    unlockedSet.add('little_cottage');
  }
  if (
    cottageLettersRead.includes('cottage_letter_tea') &&
    cottageLettersRead.includes('cottage_letter_shelf')
  ) {
    unlockedSet.add('starlight_hill');
  }
  if (hasAllWishStars(wishStarsFound)) {
    unlockedSet.add('secret_garden');
  }

  const locationCandidate = asChoice(record.location, VALID_LOCATIONS, 'rose_meadow');
  const location: LocationId = unlockedSet.has(locationCandidate)
    ? locationCandidate
    : 'rose_meadow';

  const journalEntries = Array.isArray(record.journalEntries)
    ? Array.from(
        new Set(record.journalEntries.filter((x): x is string => typeof x === 'string'))
      )
    : [];

  const normalized: SaveData = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt,
    location,
    unlockedLocations: Array.from(unlockedSet),
    nanaX: clampWorldX(record.nanaX, DEFAULT_NANA_X),
    cottageNanaX: clampCottageNormX(record.cottageNanaX, 0.84),
    starlightNanaX: clampCottageNormX(record.starlightNanaX, 0.18),
    secretGardenNanaX: clampCottageNormX(record.secretGardenNanaX, 0.16),
    discoveries,
    journalEntries,
    cottageDecorations: {
      flowers: asChoice(rawDecor.flowers, VALID_FLOWERS, 'none'),
      shelfObject: asChoice(rawDecor.shelfObject, VALID_SHELF, 'none'),
      cushion: asChoice(rawDecor.cushion, VALID_CUSHIONS, 'none'),
    },
    cottageLettersRead,
    cottageEntered: asBool(record.cottageEntered, false),
    cottageReadingDone: asBool(record.cottageReadingDone, false),
    cottageUnlockSeen: asBool(record.cottageUnlockSeen, false),
    starlightEntered: asBool(record.starlightEntered, false),
    starlightSittingDone: asBool(record.starlightSittingDone, false),
    wishStarsFound,
    secretGardenEntered: asBool(record.secretGardenEntered, false),
    finaleCompleted: asBool(record.finaleCompleted, false),
    settings: {
      musicVolume: clampUnit(rawSettings.musicVolume, defaults.musicVolume),
      sfxVolume: clampUnit(rawSettings.sfxVolume, defaults.sfxVolume),
      muted: asBool(rawSettings.muted, defaults.muted),
      reducedMotion: asBool(rawSettings.reducedMotion, defaults.reducedMotion),
    },
  };

  return normalized;
}

export function loadSave(): SaveData | null {
  try {
    const rawText = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!rawText) return null;
    const parsed: unknown = JSON.parse(rawText);
    return validateAndNormalizeSave(parsed);
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): boolean {
  try {
    const normalized = validateAndNormalizeSave({
      ...data,
      schemaVersion: SAVE_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
    });
    if (!normalized) return false;
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(): boolean {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
