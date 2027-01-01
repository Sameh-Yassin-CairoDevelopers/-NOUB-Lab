import type {
  ActiveStudioSetId,
  AnchorSlotConfig,
  AudioTrackConfig,
  BroadcastOverlayState,
  BroadcastSegment,
  CustomCameraPreset,
  EpisodeRecord,
  ExportQuality,
  GraphicCue,
  ProductionMode,
  ShowProgramRecord,
  ShowThemeId,
  StudioConceptPreviewId,
  StudioDecorState,
  StudioProjectRecord,
} from '../types/studio';
import { isSupabaseConfigured, supabase } from './supabaseClient';

/**
 * Unified Production Repository:
 * - Persists Projects -> Programs -> Episodes -> Scenes + Custom Camera Presets.
 * - Uses Supabase PostgreSQL (RLS-isolated per user) when configured & signed in.
 * - Falls back cleanly to user-namespaced localStorage so every workflow remains
 *   100% testable locally / on GitHub Pages before connecting live Supabase.
 */

const STORAGE_PREFIX = 'noub-studio-v4-workspace';

export interface WorkspaceData {
  projects: StudioProjectRecord[];
  programs: ShowProgramRecord[];
  episodes: EpisodeRecord[];
  cameraPresets: CustomCameraPreset[];
}

function getStorageKey(scopeId: string): string {
  const safe = scopeId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'local-guest';
  return `${STORAGE_PREFIX}:${safe}`;
}

export function loadLocalWorkspace(scopeId: string): WorkspaceData {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { projects: [], programs: [], episodes: [], cameraPresets: [] };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(scopeId));
    if (!raw) return { projects: [], programs: [], episodes: [], cameraPresets: [] };
    const parsed = JSON.parse(raw) as Partial<WorkspaceData>;
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      programs: Array.isArray(parsed.programs) ? parsed.programs : [],
      episodes: Array.isArray(parsed.episodes) ? parsed.episodes : [],
      cameraPresets: Array.isArray(parsed.cameraPresets) ? parsed.cameraPresets : [],
    };
  } catch {
    return { projects: [], programs: [], episodes: [], cameraPresets: [] };
  }
}

export function saveLocalWorkspace(scopeId: string, data: WorkspaceData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getStorageKey(scopeId), JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export async function fetchWorkspaceOnDemand(userId: string | null): Promise<WorkspaceData> {
  if (!supabase || !isSupabaseConfigured || !userId) {
    return loadLocalWorkspace(userId || 'local-guest');
  }

  try {
    const [projRes, progRes, epRes, camRes] = await Promise.all([
      supabase
        .from('studio_projects')
        .select('id, owner_id, name, description, client_name, status, created_at, updated_at')
        .eq('owner_id', userId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('show_programs')
        .select('id, owner_id, studio_project_id, title, format_type, template_id, preset_id, created_at, updated_at')
        .eq('owner_id', userId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('production_projects')
        .select('*')
        .eq('owner_id', userId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('camera_presets')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false }),
    ]);

    const local = loadLocalWorkspace(userId);
    if (projRes.error || progRes.error || epRes.error || camRes.error) {
      return local;
    }

    const episodesRaw = epRes.data ?? [];
    const episodeIds = episodesRaw.map((e) => e.id);
    const scenesByEp = new Map<string, BroadcastSegment[]>();

    if (episodeIds.length > 0) {
      const scenesRes = await supabase
        .from('production_scenes')
        .select('*')
        .eq('owner_id', userId)
        .in('project_id', episodeIds)
        .order('sort_order', { ascending: true });

      if (!scenesRes.error && Array.isArray(scenesRes.data)) {
        for (const s of scenesRes.data) {
          const epId = String(s.project_id);
          const list = scenesByEp.get(epId) ?? [];
          list.push({
            id: String(s.id),
            headline: String(s.headline || ''),
            subhead: String(s.subhead || ''),
            beats: Array.isArray(s.beats) ? (s.beats as BroadcastSegment['beats']) : [],
            scriptApproved: Boolean(s.script_approved),
            transitionType: (s.transition_type as BroadcastSegment['transitionType']) || 'smooth',
            lightingMoodOverride: s.lighting_config?.mood,
            durationSecOverride: Number(s.duration_sec || 0) || undefined,
          });
          scenesByEp.set(epId, list);
        }
      }
    }

    const workspace: WorkspaceData = {
      projects: (projRes.data ?? []).map((p) => ({
        id: String(p.id),
        ownerId: String(p.owner_id),
        name: String(p.name),
        description: String(p.description || ''),
        clientName: String(p.client_name || ''),
        status: (p.status as 'active' | 'archived') || 'active',
        createdAt: String(p.created_at),
        updatedAt: String(p.updated_at),
      })),
      programs: (progRes.data ?? []).map((p) => ({
        id: String(p.id),
        ownerId: String(p.owner_id),
        studioProjectId: String(p.studio_project_id || ''),
        title: String(p.title),
        formatType: (p.format_type as ShowProgramRecord['formatType']) || 'talk',
        templateId: (p.template_id as ActiveStudioSetId) || 'tech_lab',
        presetId: p.preset_id ? String(p.preset_id) : null,
        createdAt: String(p.created_at),
        updatedAt: String(p.updated_at),
      })),
      episodes: episodesRaw.map((e) => ({
        id: String(e.id),
        ownerId: String(e.owner_id),
        studioProjectId: String(e.studio_project_id || ''),
        programId: String(e.program_id || ''),
        title: String(e.title),
        ideaBrief: String(e.idea_brief || ''),
        projectType: (e.project_type as EpisodeRecord['projectType']) || 'episode',
        directionMode: (e.direction_mode as ProductionMode) || 'standard',
        exportQuality: (e.export_quality as ExportQuality) || '720p',
        status: (e.status as EpisodeRecord['status']) || 'draft',
        scriptApproved: Boolean(e.script_approved),
        scriptApprovedAt: e.script_approved_at ? String(e.script_approved_at) : null,
        showId: (e.cast_config?.showId as ShowThemeId) || 'tech',
        studioPreview: (e.direction_config?.studioPreview as StudioConceptPreviewId) || 'none',
        decorSnapshot: (e.decor_snapshot || {}) as StudioDecorState,
        slotA: e.cast_config?.slotA as AnchorSlotConfig,
        slotB: e.cast_config?.slotB as AnchorSlotConfig,
        segments: scenesByEp.get(String(e.id)) ?? [],
        overlay: (e.overlay_config || {}) as BroadcastOverlayState,
        graphicsCues: Array.isArray(e.graphics_cues) ? (e.graphics_cues as GraphicCue[]) : [],
        audioMeta: (e.audio_config?.track as AudioTrackConfig | undefined) ?? null,
        createdAt: String(e.created_at),
        updatedAt: String(e.updated_at),
      })),
      cameraPresets: (camRes.data ?? []).map((c) => ({
        id: String(c.id),
        name: String(c.name),
        templateId: (c.template_id as ActiveStudioSetId) || 'tech_lab',
        shotId: (c.shot_id as CustomCameraPreset['shotId']) || 'wide',
        motion: (c.motion as CustomCameraPreset['motion']) || 'smooth',
        position: (c.position as [number, number, number]) || [0, 1.4, 3.2],
        target: (c.target as [number, number, number]) || [0, 1.0, 0],
        fov: Number(c.fov ?? 38),
        durationSec: Number(c.duration_sec ?? 6),
      })),
    };

    saveLocalWorkspace(userId, workspace);
    return workspace;
  } catch {
    return loadLocalWorkspace(userId);
  }
}

export async function createStudioProjectCloud(
  userId: string | null,
  input: { name: string; description?: string; clientName?: string },
): Promise<{ id: string | null; error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { id: null, error: null };
  const { data, error } = await supabase
    .from('studio_projects')
    .insert({
      owner_id: userId,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      client_name: input.clientName?.trim() ?? '',
    })
    .select('id')
    .single();
  if (error) return { id: null, error: error.message };
  return { id: data?.id ? String(data.id) : null, error: null };
}

export async function createShowProgramCloud(
  userId: string | null,
  input: {
    studioProjectId: string;
    title: string;
    formatType: ShowProgramRecord['formatType'];
    templateId: ActiveStudioSetId;
  },
): Promise<{ id: string | null; error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { id: null, error: null };
  const { data, error } = await supabase
    .from('show_programs')
    .insert({
      owner_id: userId,
      studio_project_id: input.studioProjectId,
      title: input.title.trim(),
      format_type: input.formatType,
      template_id: input.templateId,
    })
    .select('id')
    .single();
  if (error) return { id: null, error: error.message };
  return { id: data?.id ? String(data.id) : null, error: null };
}

export async function upsertEpisodeCloud(
  userId: string | null,
  ep: EpisodeRecord,
): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { error: null };
  const { error } = await supabase.from('production_projects').upsert({
    id: ep.id,
    owner_id: userId,
    studio_project_id: ep.studioProjectId || null,
    program_id: ep.programId || null,
    template_id: ep.studioPreview !== 'none' ? ep.studioPreview : 'tech_lab',
    title: ep.title,
    idea_brief: ep.ideaBrief,
    project_type: ep.projectType,
    direction_mode: ep.directionMode,
    export_quality: ep.exportQuality,
    status: ep.status,
    script_approved: ep.scriptApproved,
    script_approved_at: ep.scriptApprovedAt ?? null,
    overlay_config: ep.overlay,
    cast_config: { showId: ep.showId, slotA: ep.slotA, slotB: ep.slotB },
    decor_snapshot: ep.decorSnapshot,
    direction_config: { studioPreview: ep.studioPreview },
    audio_config: { track: ep.audioMeta },
    graphics_cues: ep.graphicsCues,
  });
  if (error) return { error: error.message };

  // Sync scenes cleanly
  await supabase.from('production_scenes').delete().eq('project_id', ep.id).eq('owner_id', userId);
  if (ep.segments.length > 0) {
    const rows = ep.segments.map((seg, idx) => ({
      owner_id: userId,
      project_id: ep.id,
      sort_order: idx,
      headline: seg.headline,
      subhead: seg.subhead,
      duration_sec: seg.durationSecOverride ?? 0,
      transition_type: seg.transitionType ?? 'smooth',
      script_approved: Boolean(seg.scriptApproved),
      beats: seg.beats,
      lighting_config: seg.lightingMoodOverride ? { mood: seg.lightingMoodOverride } : {},
    }));
    const { error: sceneErr } = await supabase.from('production_scenes').insert(rows);
    if (sceneErr) return { error: sceneErr.message };
  }
  return { error: null };
}

export async function saveCameraPresetCloud(
  userId: string | null,
  preset: CustomCameraPreset,
): Promise<{ id: string | null; error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { id: null, error: null };
  const { data, error } = await supabase
    .from('camera_presets')
    .insert({
      owner_id: userId,
      template_id: preset.templateId,
      name: preset.name,
      shot_id: preset.shotId,
      motion: preset.motion,
      position: preset.position,
      target: preset.target,
      fov: preset.fov,
      duration_sec: preset.durationSec,
    })
    .select('id')
    .single();
  if (error) return { id: null, error: error.message };
  return { id: data?.id ? String(data.id) : null, error: null };
}

export async function deleteCameraPresetCloud(
  userId: string | null,
  presetId: string,
): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { error: null };
  const { error } = await supabase
    .from('camera_presets')
    .delete()
    .eq('id', presetId)
    .eq('owner_id', userId);
  return { error: error ? error.message : null };
}

export async function deleteEpisodeCloud(
  userId: string | null,
  episodeId: string,
): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { error: null };
  const { error } = await supabase
    .from('production_projects')
    .delete()
    .eq('id', episodeId)
    .eq('owner_id', userId);
  return { error: error ? error.message : null };
}

export async function deleteStudioProjectCloud(
  userId: string | null,
  projectId: string,
): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured || !userId) return { error: null };
  const { error } = await supabase
    .from('studio_projects')
    .delete()
    .eq('id', projectId)
    .eq('owner_id', userId);
  return { error: error ? error.message : null };
}
