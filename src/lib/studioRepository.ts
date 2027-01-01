import type {
  ActiveStudioSetId,
  DecorAddKind,
  DecorPlacementZone,
  StudioDecorPreset,
  StudioDecorState,
  StudioSpaceMode,
} from '../types/studio';
import {
  DEFAULT_COMPONENT_LIBRARY,
  mergeComponentLibraries,
  type ComponentCategory,
  type StudioComponentDef,
} from '../studio/componentLibrary';
import { cloneDecorState, loadDecorPresets } from '../studio/decorPresets';
import { isSupabaseConfigured, supabase } from './supabaseClient';

/**
 * On-demand repository bridging Supabase (when configured & signed in)
 * with local browser persistence so the studio stays 100% functional offline/before setup.
 */

export async function fetchStudioComponentsOnDemand(): Promise<StudioComponentDef[]> {
  if (!supabase || !isSupabaseConfigured) {
    return DEFAULT_COMPONENT_LIBRARY;
  }
  const { data, error } = await supabase
    .from('studio_components')
    .select(
      'id, category, name_ar, name_en, geometry_type, model_storage_path, footprint_radius, dimensions_m, available_materials, available_colors, allowed_zones, recommended_sets, capabilities',
    )
    .eq('is_active', true);

  if (error || !Array.isArray(data) || data.length === 0) {
    return DEFAULT_COMPONENT_LIBRARY;
  }

  const remote: StudioComponentDef[] = data.map((row) => ({
    id: String(row.id),
    category: row.category as ComponentCategory,
    kind: row.geometry_type as DecorAddKind,
    nameAr: String(row.name_ar),
    nameEn: String(row.name_en),
    descAr: String(row.name_ar),
    descEn: String(row.name_en),
    modelStoragePath: row.model_storage_path ? String(row.model_storage_path) : undefined,
    footprintRadius: Number(row.footprint_radius || 0.42),
    dimensionsM: {
      w: Number(row.dimensions_m?.w ?? 0.6),
      h: Number(row.dimensions_m?.h ?? 1.0),
      d: Number(row.dimensions_m?.d ?? 0.6),
    },
    availableMaterials: Array.isArray(row.available_materials) ? row.available_materials : [],
    availableColors: Array.isArray(row.available_colors) ? row.available_colors : [],
    allowedZones: Array.isArray(row.allowed_zones)
      ? (row.allowed_zones as DecorPlacementZone[])
      : ['left_front', 'right_front'],
    recommendedSets: Array.isArray(row.recommended_sets)
      ? (row.recommended_sets as ActiveStudioSetId[])
      : ['extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: {
      scalable: Boolean(row.capabilities?.scalable ?? true),
      rotatable: Boolean(row.capabilities?.rotatable ?? true),
      movable: Boolean(row.capabilities?.movable ?? true),
      toggleable: Boolean(row.capabilities?.toggleable ?? true),
    },
  }));

  return mergeComponentLibraries(DEFAULT_COMPONENT_LIBRARY, remote);
}

export async function fetchUserPresetsOnDemand(userId: string | null): Promise<StudioDecorPreset[]> {
  if (!supabase || !isSupabaseConfigured || !userId) {
    return loadDecorPresets();
  }
  const { data, error } = await supabase
    .from('studio_presets')
    .select('id, name, template_id, space_mode, decor_config, created_at, updated_at')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false });

  if (error || !Array.isArray(data)) {
    return loadDecorPresets();
  }

  return data.map((row) => {
    const rawDecor = (row.decor_config || {}) as Partial<StudioDecorState>;
    const cloned = cloneDecorState({
      ...rawDecor,
      spaceMode: (row.space_mode as StudioSpaceMode) || rawDecor.spaceMode || 'standard',
    } as StudioDecorState);
    return {
      id: String(row.id),
      name: String(row.name),
      setId: row.template_id as ActiveStudioSetId,
      decor: cloned,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  });
}

export async function savePresetToCloud(
  userId: string | null,
  params: { name: string; setId: ActiveStudioSetId; decor: StudioDecorState },
): Promise<{ id: string | null; error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) {
    return { id: null, error: null };
  }
  const { data, error } = await supabase
    .from('studio_presets')
    .insert({
      owner_id: userId,
      template_id: params.setId,
      name: params.name.trim() || `${params.setId} Preset`,
      space_mode: params.decor.spaceMode ?? 'standard',
      decor_config: cloneDecorState(params.decor),
    })
    .select('id')
    .single();

  if (error) return { id: null, error: error.message };
  return { id: data?.id ? String(data.id) : null, error: null };
}

export async function updatePresetInCloud(
  userId: string | null,
  presetId: string,
  decor: StudioDecorState,
): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { error: null };
  const { error } = await supabase
    .from('studio_presets')
    .update({
      space_mode: decor.spaceMode ?? 'standard',
      decor_config: cloneDecorState(decor),
    })
    .eq('id', presetId)
    .eq('owner_id', userId);

  return { error: error ? error.message : null };
}

export async function deletePresetInCloud(
  userId: string | null,
  presetId: string,
): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { error: null };
  const { error } = await supabase
    .from('studio_presets')
    .delete()
    .eq('id', presetId)
    .eq('owner_id', userId);

  return { error: error ? error.message : null };
}
