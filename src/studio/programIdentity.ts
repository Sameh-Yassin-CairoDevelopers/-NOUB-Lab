/**
 * Program Identity DNA & Repeatable Production Workflow for NOUB Studio.
 *
 * Captures the production philosophy of a signature presenter-led show:
 * - Fixed presenter identity, outfit/rig, Character DNA fingerprint
 * - Fixed studio set, decor customizations, lighting mood, camera mode
 *   (`camera_driven` vs `fixed_camera_moving_presenter`)
 * - Fixed voice/music/ducking/intro/outro audio bed
 * - Fixed directing rhythm, graphic placement, and recurring Brand Kit ad slots
 *
 * Creating a new episode loads the entire Program Identity DNA in one click
 * without altering previous episodes or restarting from scratch.
 * (No imitation of any real person's face, voice, or likeness.)
 */

import type {
  ActiveStudioSetId,
  AnchorSlotConfig,
  BroadcastSegment,
  DecorElementKey,
  LightingMoodId,
  ShowThemeId,
  StudioConceptPreviewId,
  StudioDecorState,
} from '../types/studio';
import { createDefaultDecorState } from './decorCatalog';
import { createDefaultCharacterDna, type CharacterDnaProfile } from './characterDna';
import type { CameraDirectionMode, ExtendedCameraShotId } from './cameraLibrary';
import { DEFAULT_DUCKING_CONFIG, type DuckingConfig } from './audioStudio';

export interface ProgramIdentityProfile {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  showId: ShowThemeId;
  studioPreview: StudioConceptPreviewId;
  activeSetId: ActiveStudioSetId;
  slotA: AnchorSlotConfig;
  slotB: AnchorSlotConfig;
  characterDnaA: CharacterDnaProfile;
  characterDnaB: CharacterDnaProfile;
  decorState: StudioDecorState;
  lightingMood: LightingMoodId;
  directionMode: CameraDirectionMode;
  defaultCameraShot: ExtendedCameraShotId;
  introMusicAssetId: string;
  bgMusicAssetId: string;
  outroMusicAssetId: string;
  transitionSfxAssetId: string;
  ducking: DuckingConfig;
  pacingSecPerBeat: number;
  defaultBrandKitIds: string[];
  updatedAt: string;
}

export interface EpisodeTemplateSnapshot {
  id: string;
  programIdentityId: string;
  title: string;
  directionMode: CameraDirectionMode;
  segments: BroadcastSegment[];
  brandKitIds: string[];
  createdAt: string;
}

const IDENTITY_KEY = 'noub_studio_program_identities_v1';
const TEMPLATES_KEY = 'noub_studio_episode_templates_v1';

export function getInitialProgramIdentities(): ProgramIdentityProfile[] {
  const now = new Date().toISOString();
  const knowledgeDecor = createDefaultDecorState();
  knowledgeDecor.swaps.lightingMood = 'daylight_editorial';
  knowledgeDecor.swaps.wallTone = 'warm_sand';

  const commercialDecor = createDefaultDecorState();
  commercialDecor.swaps.lightingMood = 'crisp_commercial';
  commercialDecor.swaps.deskShape = 'compact_podium';

  return [
    {
      id: 'prog_knowledge_signature',
      nameAr: 'برنامج معرفي — كاميرا ثابتة ومذيع متحرك',
      nameEn: 'Signature Explainer (Fixed Cam)',
      descriptionAr: 'هوية ثابتة لحلقات الشرح والمعلومات: كاميرا أمامية ثابتة مع حركة مذيع طبيعية وخلفية موسيقية بـ Auto-Ducking.',
      showId: 'culture',
      studioPreview: 'daylight_loft',
      activeSetId: 'daylight_loft',
      slotA: { personaId: 'host_m05', smileLevel: 0.52 },
      slotB: { personaId: 'host_f05', smileLevel: 0.54 },
      characterDnaA: createDefaultCharacterDna('host_m05', 2), // knowledge_host archetype
      characterDnaB: createDefaultCharacterDna('host_f05', 4), // storyteller archetype
      decorState: knowledgeDecor,
      lightingMood: 'daylight_editorial',
      directionMode: 'fixed_camera_moving_presenter',
      defaultCameraShot: 'presenter_gfx',
      introMusicAssetId: 'noub_opening_theme',
      bgMusicAssetId: 'noub_calm_knowledge_bed',
      outroMusicAssetId: 'noub_closing_theme',
      transitionSfxAssetId: 'noub_whoosh_sfx',
      ducking: { ...DEFAULT_DUCKING_CONFIG, duckLevel: 0.16 },
      pacingSecPerBeat: 5.5,
      defaultBrandKitIds: ['kit_demo_4b', 'kit_demo_lambada'],
      updatedAt: now,
    },
    {
      id: 'prog_news_commercial',
      nameAr: 'برنامج إعلامي وإعلاني — إخراج متعدد الكاميرات',
      nameEn: 'Broadcast & Ads (Multi-Cam)',
      descriptionAr: 'هوية متكاملة للبرامج الحوارية والتجارية مع تبديل كاميرات سينمائية وفواصل إعلانية من Brand Kits.',
      showId: 'economy',
      studioPreview: 'brand_demo_stage',
      activeSetId: 'brand_demo_stage',
      slotA: { personaId: 'host_m01', smileLevel: 0.46 },
      slotB: { personaId: 'host_f01', smileLevel: 0.52 },
      characterDnaA: createDefaultCharacterDna('host_m01', 1), // executive archetype
      characterDnaB: createDefaultCharacterDna('host_f01', 3), // energetic archetype
      decorState: commercialDecor,
      lightingMood: 'crisp_commercial',
      directionMode: 'camera_driven',
      defaultCameraShot: 'two_shot',
      introMusicAssetId: 'noub_opening_theme',
      bgMusicAssetId: 'noub_tech_pulse_bed',
      outroMusicAssetId: 'noub_closing_theme',
      transitionSfxAssetId: 'noub_ad_sting',
      ducking: { ...DEFAULT_DUCKING_CONFIG, duckLevel: 0.2 },
      pacingSecPerBeat: 4.8,
      defaultBrandKitIds: ['kit_demo_4b', 'kit_demo_lambada'],
      updatedAt: now,
    },
  ];
}

export function cloneDecorState(src: StudioDecorState): StudioDecorState {
  return {
    spaceMode: src.spaceMode ?? 'standard',
    visibility: { ...(src.visibility as Record<DecorElementKey, boolean>) },
    addedItems: src.addedItems.map((it) => ({
      ...it,
      customPosition: it.customPosition ? ([...it.customPosition] as [number, number, number]) : undefined,
    })),
    swaps: { ...src.swaps },
  };
}

export function loadProgramIdentities(): ProgramIdentityProfile[] {
  if (typeof localStorage === 'undefined') return getInitialProgramIdentities();
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (!raw) return getInitialProgramIdentities();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : getInitialProgramIdentities();
  } catch {
    return getInitialProgramIdentities();
  }
}

export function saveProgramIdentities(profiles: ProgramIdentityProfile[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(profiles));
}

export function loadEpisodeTemplates(): EpisodeTemplateSnapshot[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEpisodeTemplate(template: Omit<EpisodeTemplateSnapshot, 'id' | 'createdAt'>): EpisodeTemplateSnapshot {
  const next: EpisodeTemplateSnapshot = {
    ...template,
    id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const all = [next, ...loadEpisodeTemplates()].slice(0, 30);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(all));
  }
  return next;
}

/**
 * Generates a fresh, isolated episode scaffold from a Program Identity Profile
 * so previous episodes stay untouched.
 */
export function instantiateEpisodeFromIdentity(
  profile: ProgramIdentityProfile,
  title: string,
): {
  title: string;
  showId: ShowThemeId;
  studioPreview: StudioConceptPreviewId;
  decorSnapshot: StudioDecorState;
  slotA: AnchorSlotConfig;
  slotB: AnchorSlotConfig;
  characterDnaA: CharacterDnaProfile;
  characterDnaB: CharacterDnaProfile;
  directionMode: CameraDirectionMode;
  defaultCameraShot: ExtendedCameraShotId;
  ducking: DuckingConfig;
  bgMusicAssetId: string;
  introMusicAssetId: string;
  outroMusicAssetId: string;
  brandKitIds: string[];
} {
  return {
    title: title.trim() || `حلقة جديدة — ${profile.nameAr}`,
    showId: profile.showId,
    studioPreview: profile.studioPreview,
    decorSnapshot: cloneDecorState(profile.decorState),
    slotA: { ...profile.slotA },
    slotB: { ...profile.slotB },
    characterDnaA: { ...profile.characterDnaA, categoryWeights: { ...profile.characterDnaA.categoryWeights } },
    characterDnaB: { ...profile.characterDnaB, categoryWeights: { ...profile.characterDnaB.categoryWeights } },
    directionMode: profile.directionMode,
    defaultCameraShot: profile.defaultCameraShot,
    ducking: { ...profile.ducking },
    bgMusicAssetId: profile.bgMusicAssetId,
    introMusicAssetId: profile.introMusicAssetId,
    outroMusicAssetId: profile.outroMusicAssetId,
    brandKitIds: [...profile.defaultBrandKitIds],
  };
}
