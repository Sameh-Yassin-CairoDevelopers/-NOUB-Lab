import type {
  ActiveStudioSetId,
  StudioDecorItem,
  StudioDecorState,
  StudioDecorPreset,
} from '../types/studio';
import { createDefaultDecorState } from './decorCatalog';

export const ACTIVE_DECOR_STORAGE_KEY = 'noub-studio-decor-active-v1';
export const DECOR_PRESETS_STORAGE_KEY = 'noub-studio-decor-presets-v1';

export interface StorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getDefaultStorage(): StorageAdapter | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

export function cloneDecorState(state: StudioDecorState): StudioDecorState {
  const defaults = createDefaultDecorState();
  return {
    spaceMode: state?.spaceMode === 'extended' ? 'extended' : 'standard',
    visibility: {
      ...defaults.visibility,
      ...(state?.visibility || {}),
    },
    addedItems: Array.isArray(state?.addedItems)
      ? state.addedItems.map((it): StudioDecorItem => ({
          id: String(it.id),
          ...(it.componentId ? { componentId: String(it.componentId) } : {}),
          kind: it.kind,
          zone: it.zone,
          ...(it.brandVariant ? { brandVariant: it.brandVariant } : {}),
          ...(typeof it.scale === 'number' ? { scale: it.scale } : {}),
          ...(typeof it.rotationOffsetDeg === 'number'
            ? { rotationOffsetDeg: it.rotationOffsetDeg }
            : {}),
          ...(it.colorHex ? { colorHex: String(it.colorHex) } : {}),
          ...(typeof it.visible === 'boolean' ? { visible: it.visible } : {}),
        }))
      : [],
    swaps: {
      ...defaults.swaps,
      ...(state?.swaps || {}),
    },
  };
}

export function isDefaultDecorState(state: StudioDecorState): boolean {
  const def = createDefaultDecorState();
  if ((state.spaceMode ?? 'standard') !== 'standard') return false;
  if (state.addedItems.length > 0) return false;
  for (const key of Object.keys(def.visibility) as Array<keyof typeof def.visibility>) {
    if (state.visibility[key] !== def.visibility[key]) return false;
  }
  for (const key of Object.keys(def.swaps) as Array<keyof typeof def.swaps>) {
    if (state.swaps[key] !== def.swaps[key]) return false;
  }
  return true;
}

export function loadActiveDecorMap(
  storage: StorageAdapter | null = getDefaultStorage(),
): Partial<Record<ActiveStudioSetId, StudioDecorState>> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(ACTIVE_DECOR_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StudioDecorState>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Partial<Record<ActiveStudioSetId, StudioDecorState>> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === 'object') {
        out[k as ActiveStudioSetId] = cloneDecorState(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function loadActiveDecorForSet(
  setId: ActiveStudioSetId,
  storage: StorageAdapter | null = getDefaultStorage(),
): StudioDecorState {
  const map = loadActiveDecorMap(storage);
  const existing = map[setId];
  return existing ? cloneDecorState(existing) : createDefaultDecorState();
}

export function saveActiveDecorForSet(
  setId: ActiveStudioSetId,
  decor: StudioDecorState,
  storage: StorageAdapter | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    const map = loadActiveDecorMap(storage);
    map[setId] = cloneDecorState(decor);
    storage.setItem(ACTIVE_DECOR_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDecorPresets(
  storage: StorageAdapter | null = getDefaultStorage(),
): StudioDecorPreset[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(DECOR_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p): p is StudioDecorPreset =>
          Boolean(p && typeof p.id === 'string' && typeof p.name === 'string' && p.setId && p.decor),
      )
      .map((p) => ({
        id: p.id,
        name: p.name,
        setId: p.setId,
        decor: cloneDecorState(p.decor),
        createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
        updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function writeDecorPresets(
  presets: StudioDecorPreset[],
  storage: StorageAdapter | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(DECOR_PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors
  }
}

export function createDecorPreset(
  params: { name: string; setId: ActiveStudioSetId; decor: StudioDecorState },
  storage: StorageAdapter | null = getDefaultStorage(),
): { presets: StudioDecorPreset[]; created: StudioDecorPreset } {
  const existing = loadDecorPresets(storage);
  const now = new Date().toISOString();
  const cleanName = params.name.trim() || `${params.setId} v${existing.filter((p) => p.setId === params.setId).length + 1}`;
  const created: StudioDecorPreset = {
    id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    setId: params.setId,
    decor: cloneDecorState(params.decor),
    createdAt: now,
    updatedAt: now,
  };
  const next = [created, ...existing];
  writeDecorPresets(next, storage);
  return { presets: next, created };
}

export function updateDecorPreset(
  presetId: string,
  patch: { name?: string; decor?: StudioDecorState },
  storage: StorageAdapter | null = getDefaultStorage(),
): StudioDecorPreset[] {
  const existing = loadDecorPresets(storage);
  const now = new Date().toISOString();
  const next = existing.map((p) =>
    p.id === presetId
      ? {
          ...p,
          ...(typeof patch.name === 'string' && patch.name.trim() ? { name: patch.name.trim() } : {}),
          ...(patch.decor ? { decor: cloneDecorState(patch.decor) } : {}),
          updatedAt: now,
        }
      : p,
  );
  writeDecorPresets(next, storage);
  return next;
}

export function deleteDecorPreset(
  presetId: string,
  storage: StorageAdapter | null = getDefaultStorage(),
): StudioDecorPreset[] {
  const existing = loadDecorPresets(storage);
  const next = existing.filter((p) => p.id !== presetId);
  writeDecorPresets(next, storage);
  return next;
}

export function getPresetsForSet(
  presets: StudioDecorPreset[],
  setId: ActiveStudioSetId,
): StudioDecorPreset[] {
  return presets.filter((p) => p.setId === setId);
}
