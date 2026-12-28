import { Season, WorldState } from './types';

export const LOCAL_SLOT_IDS = ['slot-1', 'slot-2', 'slot-3'] as const;
export type LocalSlotId = (typeof LOCAL_SLOT_IDS)[number];

const LEGACY_SAVE_KEY = 'aldervale_manor_save_v1';
const SLOT_PREFIX = 'aldervale_manor_device';

export interface LocalSaveSummary {
  slotId: LocalSlotId;
  label: string;
  lordName: string;
  accountEmail?: string;
  year: number;
  season: Season;
  day: number;
  population: number;
  treasury: number;
  score: number;
  savedAtMs: number;
}

interface StoredSaveEnvelope {
  format: 'aldervale-manor-save';
  version: 1;
  savedAt: string;
  accountEmail?: string;
  label: string;
  lordName: string;
  year: number;
  season: Season;
  day: number;
  population: number;
  treasury: number;
  score: number;
  world: WorldState;
}

function accountKeyPart(ownerKey?: string | null): string {
  if (!ownerKey) return 'guest';
  return ownerKey.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 64) || 'guest';
}

function slotStorageKey(slotId: LocalSlotId, ownerKey?: string | null): string {
  return `${SLOT_PREFIX}_${accountKeyPart(ownerKey)}_${slotId}`;
}

function sanitizeWorldForStorage(state: WorldState): WorldState {
  return {
    ...state,
    particles: [],
    floatingTexts: [],
    hitstopTimer: 0,
    shakeIntensity: 0,
    buildModeType: null,
    screen: 'PLAYING',
  };
}

function buildEnvelope(
  state: WorldState,
  ownerEmail?: string | null,
  customLabel?: string
): StoredSaveEnvelope {
  const world = sanitizeWorldForStorage(state);
  const population = world.villagers.filter((v) => v.alive).length;
  const house = world.lord.houseName || 'Aldervale';
  const label = (customLabel || `${house} — ${world.season} ${world.year}`).trim().slice(0, 80);

  return {
    format: 'aldervale-manor-save',
    version: 1,
    savedAt: new Date().toISOString(),
    accountEmail: ownerEmail || undefined,
    label,
    lordName: world.lord.name || 'Village Lord',
    year: world.year,
    season: world.season,
    day: world.day,
    population,
    treasury: Math.round(world.treasury),
    score: Math.round(Number.isFinite(world.score) ? world.score : 0),
    world,
  };
}

function parseEnvelope(raw: string): StoredSaveEnvelope | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSaveEnvelope & WorldState>;
    if (!parsed || typeof parsed !== 'object') return null;

    if (parsed.format === 'aldervale-manor-save' && parsed.world) {
      const w = parsed.world;
      if (!Array.isArray(w.villagers) || !Array.isArray(w.buildings) || !w.lord) return null;
      return {
        format: 'aldervale-manor-save',
        version: 1,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
        accountEmail: typeof parsed.accountEmail === 'string' ? parsed.accountEmail : undefined,
        label: typeof parsed.label === 'string' ? parsed.label : `${w.lord.houseName || 'Aldervale'} — ${w.season} ${w.year}`,
        lordName: typeof parsed.lordName === 'string' ? parsed.lordName : w.lord.name || 'Village Lord',
        year: Number(parsed.year ?? w.year ?? 1242),
        season: (parsed.season ?? w.season ?? 'Spring') as Season,
        day: Number(parsed.day ?? w.day ?? 1),
        population: Number(parsed.population ?? w.villagers.filter((v) => v.alive).length),
        treasury: Number(parsed.treasury ?? Math.round(w.treasury ?? 0)),
        score: Number(parsed.score ?? Math.round(w.score ?? 0)),
        world: sanitizeWorldForStorage(w),
      };
    }

    // Legacy raw WorldState fallback
    if (Array.isArray(parsed.villagers) && Array.isArray(parsed.buildings) && parsed.lord) {
      return buildEnvelope(parsed as WorldState, null);
    }

    return null;
  } catch {
    return null;
  }
}

export function listLocalSaves(ownerKey?: string | null): LocalSaveSummary[] {
  const results: LocalSaveSummary[] = [];
  for (const slotId of LOCAL_SLOT_IDS) {
    try {
      const raw = localStorage.getItem(slotStorageKey(slotId, ownerKey));
      if (!raw) continue;
      const env = parseEnvelope(raw);
      if (!env) continue;
      results.push({
        slotId,
        label: env.label,
        lordName: env.lordName,
        accountEmail: env.accountEmail,
        year: env.year,
        season: env.season,
        day: env.day,
        population: env.population,
        treasury: env.treasury,
        score: env.score,
        savedAtMs: Date.parse(env.savedAt) || Date.now(),
      });
    } catch {
      // ignore storage read issues
    }
  }
  return results;
}

export function saveGameToLocalSlot(
  slotId: LocalSlotId,
  state: WorldState,
  ownerEmail?: string | null,
  customLabel?: string
): LocalSaveSummary | null {
  try {
    const env = buildEnvelope(state, ownerEmail, customLabel);
    const json = JSON.stringify(env);
    localStorage.setItem(slotStorageKey(slotId, ownerEmail), json);
    // Keep legacy quick-continue key synchronized
    localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify(env.world));
    return {
      slotId,
      label: env.label,
      lordName: env.lordName,
      accountEmail: env.accountEmail,
      year: env.year,
      season: env.season,
      day: env.day,
      population: env.population,
      treasury: env.treasury,
      score: env.score,
      savedAtMs: Date.parse(env.savedAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function loadGameFromLocalSlot(
  slotId: LocalSlotId,
  ownerEmail?: string | null
): WorldState | null {
  try {
    const raw = localStorage.getItem(slotStorageKey(slotId, ownerEmail));
    if (!raw) return null;
    const env = parseEnvelope(raw);
    return env ? env.world : null;
  } catch {
    return null;
  }
}

export function deleteLocalSaveSlot(slotId: LocalSlotId, ownerEmail?: string | null): void {
  try {
    localStorage.removeItem(slotStorageKey(slotId, ownerEmail));
  } catch {
    // ignore
  }
}

export function makeSaveFileName(state: WorldState, ownerEmail?: string | null): string {
  const house = (state.lord.houseName || 'aldervale')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const accountTag = ownerEmail
    ? `-${ownerEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16)}`
    : '';
  return `aldervale-${house}${accountTag}-y${state.year}-${state.season.toLowerCase()}-d${state.day}.json`;
}

export function exportSaveToDeviceFile(state: WorldState, ownerEmail?: string | null): string {
  const env = buildEnvelope(state, ownerEmail);
  const blob = new Blob([JSON.stringify(env, null, 2)], { type: 'application/json' });
  const fileName = makeSaveFileName(state, ownerEmail);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return fileName;
}

export async function importSaveFromDeviceFile(
  file: File
): Promise<{ world: WorldState; accountEmail?: string; label: string }> {
  const text = await file.text();
  const env = parseEnvelope(text);
  if (!env) {
    throw new Error('This file is not a valid Aldervale Manor save file (.json).');
  }
  return {
    world: env.world,
    accountEmail: env.accountEmail,
    label: env.label,
  };
}
