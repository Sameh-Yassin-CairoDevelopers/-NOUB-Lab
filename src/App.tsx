import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minimize2 } from 'lucide-react';
import type {
  ActiveDrawerId,
  AnchorSlot,
  AnchorSlotConfig,
  AudioTrackConfig,
  BreakBumperType,
  BroadcastOverlayState,
  BroadcastSegment,
  CameraMotionId,
  CameraShotId,
  CharacterCandidateId,
  ComparisonCameraFocus,
  CreditReservationItem,
  CreditSummary,
  CreditTransactionItem,
  CustomCameraPose,
  CustomCameraPreset,
  DecorAddKind,
  DecorElementKey,
  DecorPlacementZone,
  DialogueBeat,
  EpisodeRecord,
  ExportQuality,
  GraphicCue,
  OperationCostDef,
  ProductionMode,
  ShowProgramRecord,
  ShowThemeId,
  StudioConceptPreviewId,
  StudioDecorItem,
  StudioDecorPreset,
  StudioDecorState,
  StudioProjectRecord,
  StudioSnapshotItem,
  StudioSpaceMode,
  VisemeKeyframe,
} from './types/studio';
import { useLangPreference, useThemePreference } from './components/ThemeSystem';
import { BroadcastViewport, type BroadcastViewportHandle } from './components/BroadcastViewport';
import { StudioSideRails } from './components/StudioSideRails';
import { BREAK_BUMPER_PRESETS, getShowTheme } from './studio/showCatalog';
import { getAnchorPersona } from './studio/anchorCatalog';
import { createDefaultDecorState } from './studio/decorCatalog';
import {
  analyzeBeatPerformance,
  createDefaultCharacterDna,
  type CharacterDnaProfile,
  type PerformanceStateId,
} from './studio/characterDna';
import type { CameraDirectionMode, CameraLibraryShot } from './studio/cameraLibrary';
import {
  audioStudioRuntime,
  DEFAULT_DSP_SETTINGS,
  DEFAULT_DUCKING_CONFIG,
  loadClipBlobFromDb,
  loadSavedAudioClipsMeta,
  saveAudioClipsMeta,
  saveClipBlobToDb,
  type DuckingConfig,
  type MultiTrackAudioClip,
} from './studio/audioStudio';
import {
  loadBrandKits,
  saveBrandKits,
  type AdTemplateId,
  type AdvertiserBrandKit,
  type ScheduledAdAppearance,
} from './studio/advertiserBrandKits';
import {
  instantiateEpisodeFromIdentity,
  loadProgramIdentities,
  saveProgramIdentities,
  type ProgramIdentityProfile,
} from './studio/programIdentity';
import {
  cloneDecorState,
  createDecorPreset,
  deleteDecorPreset,
  loadActiveDecorForSet,
  loadDecorPresets,
  saveActiveDecorForSet,
  updateDecorPreset,
} from './studio/decorPresets';
import {
  DEFAULT_COMPONENT_LIBRARY,
  type StudioComponentDef,
} from './studio/componentLibrary';
import {
  signInWithEmail,
  signOut,
  signUpWithEmail,
  subscribeToAuthState,
  type AuthSnapshot,
} from './lib/authService';
import {
  deletePresetInCloud,
  fetchStudioComponentsOnDemand,
  fetchUserPresetsOnDemand,
  savePresetToCloud,
  updatePresetInCloud,
} from './lib/studioRepository';
import { broadcastAudio } from './studio/audioEngine';
import { voiceSynthesisService } from './studio/voiceSynthesisService';
import { buildVisemeTimeline, estimateSpeechDurationSec } from './studio/lipSyncEngine';
import {
  applyStandardAutoDirection,
  buildScriptSegmentsFromIdea,
  compileProductionTimeline,
  findActiveGraphicCue,
} from './studio/productionEngine';
import {
  DEFAULT_OPERATION_COSTS,
  createPreviewCreditSummary,
} from './studio/creditsLedger';
import {
  createShowProgramCloud,
  createStudioProjectCloud,
  deleteCameraPresetCloud,
  deleteEpisodeCloud,
  deleteStudioProjectCloud,
  fetchWorkspaceOnDemand,
  loadLocalWorkspace,
  saveCameraPresetCloud,
  saveLocalWorkspace,
  upsertEpisodeCloud,
  type WorkspaceData,
} from './lib/productionRepository';
import {
  adminAdjustCredits,
  adminListUsersOverview,
  adminUpdateUserLimits,
  adminUpdateUserRole,
  adminUpsertOperationCost,
  fetchAdminAuditLogs,
  fetchMyCreditReservations,
  fetchMyCreditSummary,
  fetchMyCreditTransactions,
  fetchOperationCosts,
} from './lib/creditsService';
import { assetUrl } from './utils/assetUrl';
import {
  DEMO_PRODUCTIONS,
  createProductionFromStudioSnapshot,
  deleteDemoVideoFromVault,
  listDemoVideosMetaFromVault,
  loadFinalProductions,
  resetStarterProductions,
  saveDemoVideoToVault,
  saveFinalProductions,
  type DemoProductionSpec,
  type StoredDemoVideoMeta,
} from './studio/demoProductions';
import type { DemoRenderQueueState } from './components/DemoProductionsDrawer';

function createStoryboardForShow(showId: ShowThemeId, lang: 'ar' | 'en'): BroadcastSegment[] {
  const show = getShowTheme(showId);
  const stamp = Date.now();
  return show.sampleSegments.map((seg, sIdx) => ({
    id: `${showId}-seg-${sIdx}-${stamp}`,
    headline: lang === 'ar' ? seg.headlineAr : seg.headlineEn,
    subhead: lang === 'ar' ? seg.subheadAr : seg.subheadEn,
    beats: seg.beats.map((b, bIdx) => ({
      id: `${showId}-seg-${sIdx}-b-${bIdx}-${stamp}`,
      speaker: b.speaker,
      text: lang === 'ar' ? b.textAr : b.textEn,
      cameraShot: b.cameraShot,
      cameraMotion: b.cameraMotion,
      pauseAfterMs: b.pauseAfterMs ?? 260,
      midCutShot: b.midCutShot,
      breakAfter: b.breakAfter ?? 'none',
      breakDurationSec: b.breakDurationSec,
    })),
  }));
}

function defaultSlotConfig(personaId: string): AnchorSlotConfig {
  const p = getAnchorPersona(personaId);
  return {
    personaId: p.id,
    smileLevel: p.smileBaseline,
  };
}

export function App() {
  const { theme, setTheme } = useThemePreference();
  const { lang, toggleLang } = useLangPreference();
  const isAr = lang === 'ar';

  const viewportRef = useRef<BroadcastViewportHandle | null>(null);

  const [showId, setShowId] = useState<ShowThemeId>('tech');
  const show = useMemo(() => getShowTheme(showId), [showId]);

  const [slotA, setSlotA] = useState<AnchorSlotConfig>(() => defaultSlotConfig(show.defaultAnchors[0]));
  const [slotB, setSlotB] = useState<AnchorSlotConfig>(() => defaultSlotConfig(show.defaultAnchors[1]));
  const [slotC, setSlotC] = useState<AnchorSlotConfig | null>(null);
  const [editingSlot, setEditingSlot] = useState<AnchorSlot>('A');

  const [segments, setSegments] = useState<BroadcastSegment[]>(() => createStoryboardForShow('tech', lang));
  const [activeSegIdx, setActiveSegIdx] = useState(0);
  const [activeBeatIdx, setActiveBeatIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isVocalizing, setIsVocalizing] = useState(false);
  const [isMouthSpeaking, setIsMouthSpeaking] = useState(false);
  const [allowHeldProps, setAllowHeldProps] = useState(true);
  const [activeDemoId, setActiveDemoId] = useState<string | null>(null);
  const [finalProductions, setFinalProductions] = useState<DemoProductionSpec[]>(() =>
    loadFinalProductions(),
  );
  const [customOutroTitle, setCustomOutroTitle] = useState<string | null>(null);
  const [demoVaultMeta, setDemoVaultMeta] = useState<Record<string, StoredDemoVideoMeta>>({});
  const [demoRenderQueue, setDemoRenderQueue] = useState<DemoRenderQueueState>({
    active: false,
    currentDemoId: null,
    completedIds: [],
    totalCount: finalProductions.length || DEMO_PRODUCTIONS.length,
    elapsedSec: 0,
  });
  const demoQueueAbortRef = useRef(false);
  const skipNextDecorLoadRef = useRef(false);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);

  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [introChime, setIntroChime] = useState(true);
  const [speechProgress01, setSpeechProgress01] = useState(0);

  const [cameraShot, setCameraShot] = useState<CameraShotId>('wide');
  const [cameraMotion, setCameraMotion] = useState<CameraMotionId>('smooth');
  const [cameraCutTick, setCameraCutTick] = useState(0);

  const [overlay, setOverlay] = useState<BroadcastOverlayState>(() => ({
    showLowerThird: true,
    lowerThirdTitle: lang === 'ar' ? show.defaultLowerThirdAr : show.defaultLowerThirdEn,
    lowerThirdSubtitle: lang === 'ar' ? show.defaultSubheadAr : show.defaultSubheadEn,
    showTicker: true,
    tickerText: (lang === 'ar' ? show.tickerAr : show.tickerEn).join('   •   '),
    showChannelBug: true,
    liveBadge: true,
    showSponsor: true,
    sponsorLabelAr: 'فور بي لنقل الركاب الذكي',
    sponsorLabelEn: '4B Smart Passenger Transport',
    sponsorTaglineAr: 'رحلتك أسرع وأكثر أماناً',
    sponsorTaglineEn: 'Safe, smart & seamless rides',
    sponsorLogoUrl: assetUrl('assets/aistudio/4B_2b153a4a.png'),
    sponsorRotationMode: 'auto',
  }));

  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawerId>('demos');
  const [zenMode, setZenMode] = useState(false);
  const [studioPreview, setStudioPreview] = useState<StudioConceptPreviewId>('none');
  const activeSetId = studioPreview !== 'none' ? studioPreview : show.layoutId;

  const [decorState, setDecorState] = useState<StudioDecorState>(() =>
    loadActiveDecorForSet(show.layoutId),
  );
  const [decorPresets, setDecorPresets] = useState<StudioDecorPreset[]>(() => loadDecorPresets());
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<StudioSnapshotItem[]>([]);
  const [reelsSafeGuide, setReelsSafeGuide] = useState(false);

  const [componentLibrary, setComponentLibrary] = useState<StudioComponentDef[]>(
    () => DEFAULT_COMPONENT_LIBRARY,
  );
  const [authSnapshot, setAuthSnapshot] = useState<AuthSnapshot>({
    configured: false,
    user: null,
    profile: null,
    session: null,
    loading: false,
  });

  // Phase 4: Workspace hierarchy (Projects -> Programs -> Episodes + Custom Camera Presets)
  const workspaceScopeId = authSnapshot.user?.id || 'local-guest';
  const [workspace, setWorkspace] = useState<WorkspaceData>(() =>
    loadLocalWorkspace('local-guest'),
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProgramId, setActiveProgramId] = useState<string | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);

  // Phase 4: Production & Direction Engine state
  const [ideaBrief, setIdeaBrief] = useState('');
  const [productionMode, setProductionMode] = useState<ProductionMode>('standard');
  const [exportQuality, setExportQuality] = useState<ExportQuality>('720p');
  const [customCameraPose, setCustomCameraPose] = useState<CustomCameraPose | null>(null);
  const [graphicsCues, setGraphicsCues] = useState<GraphicCue[]>([]);
  const [previewCueId, setPreviewCueId] = useState<string | null>(null);
  const [audioMeta, setAudioMeta] = useState<AudioTrackConfig | null>(null);
  const importedAudioFileRef = useRef<File | null>(null);

  // Phase 4: Credits & Admin state
  const [creditSummary, setCreditSummary] = useState<CreditSummary>(() =>
    createPreviewCreditSummary(),
  );
  const [creditIsLiveDb, setCreditIsLiveDb] = useState(false);
  const [operationCosts, setOperationCosts] = useState<OperationCostDef[]>(
    () => DEFAULT_OPERATION_COSTS,
  );
  const [creditTransactions, setCreditTransactions] = useState<CreditTransactionItem[]>([]);
  const [creditReservations, setCreditReservations] = useState<CreditReservationItem[]>([]);

  // Memo 1 & Memo 2: Program Identity DNA, Character DNA, Camera Mode, Audio Studio, Brand Kits & Spatial Place
  const [programProfiles, setProgramProfiles] = useState<ProgramIdentityProfile[]>(() => loadProgramIdentities());
  const [activeProgramProfileId, setActiveProgramProfileId] = useState<string>(() => loadProgramIdentities()[0]?.id ?? '');
  const [characterDnaA, setCharacterDnaA] = useState<CharacterDnaProfile>(() => createDefaultCharacterDna('host_m01', 1));
  const [directionMode, setDirectionMode] = useState<CameraDirectionMode>('fixed_camera_moving_presenter');
  const [activePerfState, setActivePerfState] = useState<PerformanceStateId>('explain');
  const [ducking, setDucking] = useState<DuckingConfig>({ ...DEFAULT_DUCKING_CONFIG });
  const [bgMusicAssetId, setBgMusicAssetId] = useState<string>('noub_calm_knowledge_bed');
  const [bgMusicEnabled, setBgMusicEnabled] = useState<boolean>(true);
  const [bgMusicVolume, setBgMusicVolume] = useState<number>(0.24);
  const [sfxVolume, setSfxVolume] = useState<number>(0.3);
  const [customBgMusicClip, setCustomBgMusicClip] = useState<{ id: string; name: string } | null>(null);
  const [hideLowerThirdDuringCaptions, setHideLowerThirdDuringCaptions] = useState<boolean>(true);

  const bgMusicEnabledRef = useRef(bgMusicEnabled);
  bgMusicEnabledRef.current = bgMusicEnabled;
  const customBgMusicClipRef = useRef(customBgMusicClip);
  customBgMusicClipRef.current = customBgMusicClip;
  const bgMusicAssetIdRef = useRef(bgMusicAssetId);
  bgMusicAssetIdRef.current = bgMusicAssetId;

  useEffect(() => {
    audioStudioRuntime.setBgMusicVolume(bgMusicEnabled ? bgMusicVolume : 0);
  }, [bgMusicEnabled, bgMusicVolume]);

  useEffect(() => {
    audioStudioRuntime.setSfxVolume(sfxVolume);
  }, [sfxVolume]);

  const [brandKits, setBrandKits] = useState<AdvertiserBrandKit[]>(() => loadBrandKits());
  const [activeBrandAd, setActiveBrandAd] = useState<{ kit: AdvertiserBrandKit; templateId: AdTemplateId } | null>(null);
  const [framingOverlay, setFramingOverlay] = useState<'none' | 'split_screen' | 'presenter_gfx' | 'product_spotlight'>('none');
  const [spatialPlaceMode, setSpatialPlaceMode] = useState(false);
  const [spatialPlaceTargetId, setSpatialPlaceTargetId] = useState<string | null>(null);

  const handleChangeBrandKits = useCallback((next: AdvertiserBrandKit[]) => {
    setBrandKits(next);
    saveBrandKits(next);
  }, []);

  const handlePreviewBrandAd = useCallback((kit: AdvertiserBrandKit, templateId: AdTemplateId) => {
    setActiveBrandAd({ kit, templateId });
    if (kit.musicAssetId) {
      audioStudioRuntime.playProceduralAsset(kit.musicAssetId, 0.55, false, 'sfx');
    }
    if (kit.voiceoverClipId) {
      void loadClipBlobFromDb(kit.voiceoverClipId).then((blob) => {
        if (blob) {
          void audioStudioRuntime.playBlobWithDsp(
            blob,
            {
              gain: 1,
              speed: 1,
              pitchSemitones: 0,
              fadeInSec: 0.05,
              fadeOutSec: 0.1,
              noiseFilterEnabled: true,
              eqLowDb: 0,
              eqMidDb: 1,
              eqHighDb: 1,
              compressorEnabled: true,
              normalizeEnabled: true,
              trimStartSec: 0,
              trimEndSec: 0,
              offsetSec: 0,
              loop: false,
              muted: false,
            },
            'ad_voiceover',
          );
        }
      });
    }
    notify(isAr ? `معاينة إعلان: ${kit.nameAr}` : `Previewing ad: ${kit.nameEn}`);
  }, [isAr]);

  const handleScheduleBrandAds = useCallback((ads: ScheduledAdAppearance[]) => {
    const newCues: GraphicCue[] = ads.map((ad, idx) => {
      const kit = brandKits.find((k) => k.id === ad.brandKitId);
      return {
        id: `adcue_${ad.id}_${idx}`,
        title: kit ? `${kit.nameAr} — ${kit.productNameAr}` : 'إعلان',
        subtitle: kit?.taglineAr ?? '',
        badgeText: 'إعلان',
        startSec: ad.startSec,
        durationSec: ad.durationSec,
        position: ad.templateId === 'side_screen_ad' ? 'top_end' : ad.templateId === 'lower_third' ? 'bottom_start' : 'center_card',
        accentHex: kit?.secondaryColor ?? '#f59e0b',
      };
    });
    setGraphicsCues((prev) => [...prev.filter((c) => !c.id.startsWith('adcue_')), ...newCues]);
    notify(isAr ? `تمت إضافة ${newCues.length} ظهور إعلاني على الخط الزمني.` : `Scheduled ${newCues.length} ad cues.`);
  }, [brandKits, isAr]);

  const handleApplyProgramProfile = useCallback((profile: ProgramIdentityProfile, epTitle: string) => {
    const scaffold = instantiateEpisodeFromIdentity(profile, epTitle);
    setActiveProgramProfileId(profile.id);
    setShowId(scaffold.showId);
    setStudioPreview(scaffold.studioPreview);
    setDecorState(scaffold.decorSnapshot);
    setSlotA(scaffold.slotA);
    setSlotB(scaffold.slotB);
    setCharacterDnaA(scaffold.characterDnaA);
    setDirectionMode(scaffold.directionMode);
    setDucking(scaffold.ducking);
    setBgMusicAssetId(scaffold.bgMusicAssetId);
    setFramingOverlay(scaffold.defaultCameraShot === 'presenter_gfx' ? 'presenter_gfx' : 'none');
    notify(isAr ? `تم إنشاء حلقة جديدة بهوية «${profile.nameAr}» بدون المساس بالحلقات السابقة.` : `Loaded Program DNA: ${profile.nameEn}`);
  }, [isAr]);

  const handleSaveCurrentAsProgramProfile = useCallback((nameAr: string) => {
    const nextProfile: ProgramIdentityProfile = {
      id: `prog_${Date.now()}`,
      nameAr,
      nameEn: nameAr,
      descriptionAr: 'هوية برنامج مخصصة محفوظة من الوضع الحالي للاستوديو والمذيع والصوت.',
      showId,
      studioPreview,
      activeSetId: studioPreview !== 'none' ? studioPreview : getShowTheme(showId).layoutId,
      slotA: { ...slotA },
      slotB: { ...slotB },
      characterDnaA: { ...characterDnaA, categoryWeights: { ...characterDnaA.categoryWeights } },
      characterDnaB: createDefaultCharacterDna(slotB.personaId, 2),
      decorState: cloneDecorState(decorState),
      lightingMood: decorState.swaps.lightingMood,
      directionMode,
      defaultCameraShot: directionMode === 'fixed_camera_moving_presenter' ? 'presenter_gfx' : 'two_shot',
      introMusicAssetId: 'noub_opening_theme',
      bgMusicAssetId,
      outroMusicAssetId: 'noub_closing_theme',
      transitionSfxAssetId: 'noub_whoosh_sfx',
      ducking: { ...ducking },
      pacingSecPerBeat: 5.5,
      defaultBrandKitIds: brandKits.map((k) => k.id),
      updatedAt: new Date().toISOString(),
    };
    const nextList = [nextProfile, ...programProfiles];
    setProgramProfiles(nextList);
    setActiveProgramProfileId(nextProfile.id);
    saveProgramIdentities(nextList);
  }, [showId, studioPreview, slotA, slotB, characterDnaA, decorState, directionMode, bgMusicAssetId, ducking, brandKits, programProfiles]);

  const handleAutoTagScript = useCallback(() => {
    let taggedCount = 0;
    setSegments((prev) =>
      prev.map((seg) => ({
        ...seg,
        beats: seg.beats.map((b, idx) => {
          const analysis = analyzeBeatPerformance(b.text, idx);
          taggedCount++;
          return { ...b, performanceState: analysis.state };
        }),
      })),
    );
    return { taggedCount };
  }, []);

  const handleSelectCameraLibraryShot = useCallback((shot: CameraLibraryShot) => {
    setCameraShot(shot.baseShotId);
    setCameraMotion(shot.defaultTransition);
    setCustomCameraPose({ position: shot.position, target: shot.target, fov: shot.fov });
    setFramingOverlay(shot.framingOverlay ?? 'none');
    setCameraCutTick((t) => t + 1);
    notify(isAr ? `لقطة الكاميرا: ${shot.labelAr}` : `Camera: ${shot.labelEn}`);
  }, [isAr]);

  const handleSpatialStageClick = useCallback((pos: [number, number, number]) => {
    if (!spatialPlaceTargetId) return;
    setDecorState((prev) => ({
      ...prev,
      addedItems: prev.addedItems.map((it) =>
        it.id === spatialPlaceTargetId ? { ...it, customPosition: pos } : it,
      ),
    }));
    setSpatialPlaceMode(false);
    setSpatialPlaceTargetId(null);
    notify(isAr ? `تم نقل العنصر إلى الإحداثي (${pos[0]}, ${pos[2]})` : `Moved item to (${pos[0]}, ${pos[2]})`);
  }, [spatialPlaceTargetId, isAr]);

  // Subscribe to Supabase auth state (no-op when Supabase is unconfigured)
  useEffect(() => subscribeToAuthState(setAuthSnapshot), []);

  // Hydrate rendered Demo WebM video metadata from IndexedDB across reloads
  useEffect(() => {
    let alive = true;
    listDemoVideosMetaFromVault().then((meta) => {
      if (alive) setDemoVaultMeta(meta);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Load workspace & credit summary lazily when auth state changes
  const refreshCredits = useCallback(async () => {
    const uid = authSnapshot.user?.id ?? null;
    const [sumRes, costs, txs, resvs] = await Promise.all([
      fetchMyCreditSummary(),
      fetchOperationCosts(),
      fetchMyCreditTransactions(uid),
      fetchMyCreditReservations(uid),
    ]);
    setCreditSummary(sumRes.summary);
    setCreditIsLiveDb(sumRes.isLiveDb);
    setOperationCosts(costs);
    setCreditTransactions(txs);
    setCreditReservations(resvs);
  }, [authSnapshot.user?.id]);

  useEffect(() => {
    let active = true;
    fetchWorkspaceOnDemand(authSnapshot.user?.id ?? null)
      .then((ws) => {
        if (active) setWorkspace(ws);
      })
      .catch(() => {});
    refreshCredits().catch(() => {});
    return () => {
      active = false;
    };
  }, [authSnapshot.user?.id, refreshCredits]);

  // Lazily enhance component library and user presets from Supabase when configured / signed in
  useEffect(() => {
    if (!authSnapshot.configured) return;
    let active = true;
    fetchStudioComponentsOnDemand()
      .then((list) => {
        if (active && list.length > 0) setComponentLibrary(list);
      })
      .catch(() => {});
    if (authSnapshot.user?.id) {
      fetchUserPresetsOnDemand(authSnapshot.user.id)
        .then((remotePresets) => {
          if (active && remotePresets.length > 0) {
            setDecorPresets(remotePresets);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [authSnapshot.configured, authSnapshot.user?.id]);

  // Step 3: Side-by-Side 3-Candidate Character Comparison Stage state
  const [comparisonMode, setComparisonMode] = useState(false);
  const [comparisonFocus, setComparisonFocus] = useState<ComparisonCameraFocus>('all');
  const [comparisonSpeaking, setComparisonSpeaking] = useState<'all' | CharacterCandidateId | null>(null);
  const [comparisonProgress01, setComparisonProgress01] = useState(0);
  const comparisonRafRef = useRef<number | null>(null);
  const comparisonSpeechStopRef = useRef<(() => void) | null>(null);

  const comparisonSampleLine = isAr
    ? 'مرحباً بكم في مختبر نوب لاختبار جودة حركة الشفاه والعيون والإيماءات تحت إضاءة متكافئة.'
    : 'Welcome to the NOUB Studio evaluation bay comparing lip-sync, eye gaze, and gesture fidelity.';
  const comparisonTimeline = useMemo(
    () => buildVisemeTimeline(comparisonSampleLine),
    [comparisonSampleLine],
  );

  const [activeBreak, setActiveBreak] = useState<{ type: BreakBumperType; progress01: number } | null>(null);
  const breakRafRef = useRef<number | null>(null);
  const [rssLoading, setRssLoading] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recordWithMic, setRecordWithMic] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const autoStopRecordOnEndRef = useRef(false);

  const toastTimerRef = useRef<number | null>(null);
  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 4500);
  }, []);

  const activeSeg = segments[activeSegIdx] ?? null;
  const activeBeat = activeSeg?.beats[activeBeatIdx] ?? null;

  const activeTimeline: VisemeKeyframe[] | null = useMemo(() => {
    if (!activeBeat) return null;
    return buildVisemeTimeline(activeBeat.text);
  }, [activeBeat?.id, activeBeat?.text]);

  // Compile shot timeline once per storyboard change for synced timed graphic cues
  const compiledTimeline = useMemo(
    () => compileProductionTimeline(segments, speechRate),
    [segments, speechRate],
  );

  const playbackElapsedSec = useMemo(() => {
    const match = compiledTimeline.shots.find(
      (s) => s.segIdx === activeSegIdx && s.beatIdx === activeBeatIdx,
    );
    if (!match) return 0;
    return match.startSec + speechProgress01 * match.durationSec;
  }, [compiledTimeline.shots, activeSegIdx, activeBeatIdx, speechProgress01]);

  const activeGraphicCue: GraphicCue | null = useMemo(() => {
    if (previewCueId) {
      return graphicsCues.find((c) => c.id === previewCueId) ?? null;
    }
    if (!isPlaying || graphicsCues.length === 0) return null;
    return findActiveGraphicCue(graphicsCues, playbackElapsedSec);
  }, [previewCueId, graphicsCues, isPlaying, playbackElapsedSec]);

  // Honor 3-anchor speaker slots & keep mouth visemes, gestures, and partner listener reactions active across live voice + WebM export
  const activeSpeaker: AnchorSlot | null =
    isPlaying && (isMouthSpeaking || isVocalizing) && activeBeat ? activeBeat.speaker : null;

  const activeSpeakerSlot: 'A' | 'B' | 'C' | null =
    isPlaying && (isMouthSpeaking || isVocalizing) && activeBeat
      ? activeBeat.guestSlot === 'C' && slotC
        ? 'C'
        : activeBeat.speaker
      : null;

  const ensureAudioMixerConnected = useCallback(() => {
    const ctx = broadcastAudio.ensureContext();
    const master = broadcastAudio.getMasterGainNode();
    if (ctx && master) {
      audioStudioRuntime.connectExternalMixer(ctx, master);
    }
  }, []);

  const startEpisodeBgMusic = useCallback(
    async (assetIdOverride?: string, includeOpening = false) => {
      audioStudioRuntime.stopCategory('all_music');
      if (!bgMusicEnabledRef.current) return;
      ensureAudioMixerConnected();
      if (includeOpening) {
        audioStudioRuntime.playProceduralAsset('noub_opening_theme', 0.48, false, 'intro_outro');
      }
      const custom = customBgMusicClipRef.current;
      if (custom) {
        const blob = await loadClipBlobFromDb(custom.id);
        if (blob && bgMusicEnabledRef.current) {
          await audioStudioRuntime.playBlobWithDsp(
            blob,
            { ...DEFAULT_DSP_SETTINGS, loop: true, gain: 0.78 },
            'bg_music',
          );
          return;
        }
      }
      if (!bgMusicEnabledRef.current) return;
      audioStudioRuntime.playProceduralAsset(
        assetIdOverride ?? bgMusicAssetIdRef.current,
        0.65,
        true,
        'bg_music',
      );
    },
    [ensureAudioMixerConnected],
  );

  const handleToggleBgMusic = useCallback(
    (enabled: boolean) => {
      setBgMusicEnabled(enabled);
      bgMusicEnabledRef.current = enabled;
      if (!enabled) {
        audioStudioRuntime.stopCategory('all_music');
        notify(isAr ? 'تم إيقاف الموسيقى الخلفية تماماً' : 'Background music turned OFF');
      } else {
        audioStudioRuntime.setBgMusicVolume(bgMusicVolume);
        if (isPlaying) {
          void startEpisodeBgMusic(bgMusicAssetIdRef.current, false);
        }
        notify(isAr ? 'تم تفعيل الموسيقى الخلفية الهادئة' : 'Background music turned ON');
      }
    },
    [bgMusicVolume, isAr, isPlaying, notify, startEpisodeBgMusic],
  );

  const handleStopAllMusic = useCallback(() => {
    setBgMusicEnabled(false);
    bgMusicEnabledRef.current = false;
    audioStudioRuntime.stopCategory('all_music');
    audioStudioRuntime.stopCategory('sfx');
    audioStudioRuntime.stopCategory('transition_sfx');
    notify(isAr ? 'تم إيقاف الموسيقى والأصوات الخلفية فوراً' : 'Stopped all background audio');
  }, [isAr, notify]);

  const handleSelectBgMusicAssetLive = useCallback(
    (assetId: string) => {
      setBgMusicAssetId(assetId);
      bgMusicAssetIdRef.current = assetId;
      setCustomBgMusicClip(null);
      customBgMusicClipRef.current = null;
      if (isPlaying && bgMusicEnabledRef.current) {
        void startEpisodeBgMusic(assetId, false);
      }
    },
    [isPlaying, startEpisodeBgMusic],
  );

  const handleSelectCustomBgMusicClip = useCallback(
    (clip: { id: string; name: string } | null) => {
      setCustomBgMusicClip(clip);
      customBgMusicClipRef.current = clip;
      if (clip) {
        setBgMusicEnabled(true);
        bgMusicEnabledRef.current = true;
        if (isPlaying) {
          void startEpisodeBgMusic(undefined, false);
        }
        notify(isAr ? `تم اختيار «${clip.name}» كموسيقى خلفية` : `Selected "${clip.name}" as BG music`);
      } else if (isPlaying && bgMusicEnabledRef.current) {
        void startEpisodeBgMusic(bgMusicAssetIdRef.current, false);
      }
    },
    [isAr, isPlaying, notify, startEpisodeBgMusic],
  );

  const handleImportCustomBgMusic = useCallback(
    async (file: File) => {
      try {
        broadcastAudio.unlockSpeech();
        const id = `bg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        let durationSec = 60;
        try {
          const ctx = audioStudioRuntime.getContext();
          const decoded = await ctx.decodeAudioData((await file.arrayBuffer()).slice(0));
          durationSec = Number(decoded.duration.toFixed(2));
        } catch {
          // keep safe fallback
        }
        await saveClipBlobToDb(id, file);
        const name = file.name.replace(/\.[^.]+$/, '');
        const newClip: MultiTrackAudioClip = {
          id,
          name,
          role: 'bg_music',
          sourceType: 'uploaded_file',
          mimeType: file.type || 'audio/mpeg',
          durationSec,
          dsp: { ...DEFAULT_DSP_SETTINGS, loop: true, gain: 0.78, trimEndSec: durationSec },
          createdAt: new Date().toISOString(),
        };
        const nextList = [newClip, ...loadSavedAudioClipsMeta()];
        saveAudioClipsMeta(nextList);
        setCustomBgMusicClip({ id, name });
        customBgMusicClipRef.current = { id, name };
        setBgMusicEnabled(true);
        bgMusicEnabledRef.current = true;
        if (isPlaying) {
          void startEpisodeBgMusic(undefined, false);
        }
        notify(isAr ? `تم رفع وتفعيل «${name}» كخلفية موسيقية` : `Loaded custom track "${name}"`);
      } catch {
        notify(isAr ? 'تعذر استيراد ملف الموسيقى' : 'Failed to import audio track');
      }
    },
    [isAr, isPlaying, notify, startEpisodeBgMusic],
  );

  const dialogueCaption = useMemo(() => {
    if (!isPlaying || !activeBeat || activeBreak) return null;
    if (activeDemoId === null && !isVocalizing) return null;
    const speakerId =
      activeBeat.guestSlot === 'C' && slotC
        ? slotC.personaId
        : activeBeat.speaker === 'A'
          ? slotA.personaId
          : slotB.personaId;
    const persona = getAnchorPersona(speakerId);
    return {
      speakerName: isAr ? persona.nameAr : persona.nameEn,
      text: activeBeat.text,
    };
  }, [isPlaying, activeBeat, activeBreak, activeDemoId, isVocalizing, slotA.personaId, slotB.personaId, slotC, isAr]);

  // Trigger brief info-pop SFX when a timed infographic/chart cue activates during live play
  const lastCueSoundIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isPlaying || !activeGraphicCue) {
      lastCueSoundIdRef.current = null;
      return;
    }
    if (lastCueSoundIdRef.current !== activeGraphicCue.id) {
      lastCueSoundIdRef.current = activeGraphicCue.id;
      if (sfxVolume > 0.01) {
        ensureAudioMixerConnected();
        audioStudioRuntime.playProceduralAsset('noub_info_pop_sfx', 0.42, false, 'sfx');
      }
    }
  }, [isPlaying, activeGraphicCue, ensureAudioMixerConnected, sfxVolume]);

  // Compute flat pointer to next beat (for gapless prefetch & stepping)
  const getNextPointer = useCallback(
    (segIdx: number, beatIdx: number): { segIdx: number; beatIdx: number } | null => {
      const seg = segments[segIdx];
      if (!seg) return null;
      if (beatIdx + 1 < seg.beats.length) return { segIdx, beatIdx: beatIdx + 1 };
      for (let s = segIdx + 1; s < segments.length; s++) {
        if (segments[s].beats.length > 0) return { segIdx: s, beatIdx: 0 };
      }
      return null;
    },
    [segments],
  );

  // Stop any active audio cleanly
  const playbackRafRef = useRef<number | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const stopAllSpeech = useCallback(() => {
    voiceSynthesisService.stopCurrentVoice();
    broadcastAudio.stopCurrent();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (playbackRafRef.current !== null) {
      cancelAnimationFrame(playbackRafRef.current);
      playbackRafRef.current = null;
    }
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (breakRafRef.current !== null) {
      cancelAnimationFrame(breakRafRef.current);
      breakRafRef.current = null;
    }
  }, []);

  const runBreakAnimation = useCallback(
    (type: BreakBumperType, durationSec: number | undefined, onDone: () => void) => {
      if (breakRafRef.current !== null) {
        cancelAnimationFrame(breakRafRef.current);
        breakRafRef.current = null;
      }
      if (type === 'none') {
        setActiveBreak(null);
        onDone();
        return;
      }
      ensureAudioMixerConnected();
      audioStudioRuntime.applyDucking(false, ducking);

      const preset = BREAK_BUMPER_PRESETS.find((b) => b.id === type);
      const durMs = Math.max(1200, (durationSec || preset?.defaultDurationSec || 4.0) * 1000);
      if (type === 'ad_4b' || type === 'ad_lambada') {
        if (sfxVolume > 0.01) {
          audioStudioRuntime.playProceduralAsset('noub_whoosh_sfx', 0.48, false, 'transition_sfx');
          audioStudioRuntime.playProceduralAsset('noub_ad_sting', 0.5, false, 'sfx');
        }
      } else if (type === 'show_outro') {
        if (sfxVolume > 0.01) {
          broadcastAudio.playOutroChime();
        }
        if (bgMusicEnabledRef.current) {
          audioStudioRuntime.playProceduralAsset('noub_closing_theme', 0.5, false, 'intro_outro');
        }
      } else if (speechEnabled && sfxVolume > 0.01) {
        broadcastAudio.playIntroChime();
      }

      if (speechEnabled && (type === 'ad_4b' || type === 'ad_lambada' || type === 'show_outro')) {
        const vVoice = type === 'ad_lambada' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural';
        voiceSynthesisService
          .loadBeatAudio({ breakType: type, text: '', voiceId: vVoice })
          .then((buf) => {
            if (buf) {
              voiceSynthesisService.playAudioBuffer(buf, `break-${type}`);
            }
          })
          .catch(() => {});
      }

      const start = performance.now();
      setActiveBreak({ type, progress01: 0 });
      const step = () => {
        const p = Math.min(1, (performance.now() - start) / durMs);
        setActiveBreak({ type, progress01: p });
        if (p < 1) {
          breakRafRef.current = requestAnimationFrame(step);
        } else {
          breakRafRef.current = null;
          setActiveBreak(null);
          if ((type === 'ad_4b' || type === 'ad_lambada') && sfxVolume > 0.01) {
            audioStudioRuntime.playProceduralAsset('noub_whoosh_sfx', 0.42, false, 'transition_sfx');
          }
          onDone();
        }
      };
      breakRafRef.current = requestAnimationFrame(step);
    },
    [speechEnabled, ducking, ensureAudioMixerConnected, sfxVolume],
  );

  const triggerCamera = useCallback((shot: CameraShotId, motion: CameraMotionId) => {
    setCameraShot(shot);
    setCameraMotion(motion);
    setCameraCutTick((t) => t + 1);
  }, []);

  // Main Choreographed Storyboard + 100% Free Browser Speech Playback Engine
  useEffect(() => {
    if (!isPlaying || !activeSeg || !activeBeat) {
      stopAllSpeech();
      setIsVocalizing(false);
      setIsMouthSpeaking(false);
      setSpeechProgress01(0);
      return;
    }

    let cancelled = false;
    let midCutFired = false;
    let advanced = false;
    setIsVocalizing(false);
    setIsMouthSpeaking(false);
    setSpeechProgress01(0);

    // 1. Sync Segment Headline to On-Air Lower-Third automatically
    setOverlay((prev) => ({
      ...prev,
      lowerThirdTitle: activeSeg.headline || prev.lowerThirdTitle,
      lowerThirdSubtitle: activeSeg.subhead || prev.lowerThirdSubtitle,
    }));

    // 2. Execute Beat Camera Shot & Motion (honor custom camera poses & 'keep' voiceover replies)
    if (activeBeat.customCamera) {
      setCustomCameraPose(activeBeat.customCamera);
      setCameraMotion(activeBeat.cameraMotion);
      setCameraCutTick((t) => t + 1);
    } else if (activeBeat.cameraShot !== 'keep') {
      setCustomCameraPose(null);
      triggerCamera(activeBeat.cameraShot, activeBeat.cameraMotion);
    } else {
      setCameraMotion(activeBeat.cameraMotion);
    }

    const linePersona = getAnchorPersona(
      activeBeat.guestSlot === 'C' && slotC
        ? slotC.personaId
        : activeBeat.speaker === 'A'
          ? slotA.personaId
          : slotB.personaId,
    );
    const hasArabic = /[\u0600-\u06FF]/.test(activeBeat.text);
    const effectiveRate = Math.max(0.75, Math.min(1.35, speechRate * linePersona.voiceRate));
    const estDuration = Math.max(
      1.2,
      activeBeat.durationSecOverride ?? estimateSpeechDurationSec(activeBeat.text, effectiveRate),
    );

    const advanceAfterPause = () => {
      if (cancelled || advanced) return;
      advanced = true;
      setIsVocalizing(false);
      setIsMouthSpeaking(false);
      audioStudioRuntime.applyDucking(false, ducking);
      setSpeechProgress01(1);

      const proceedNext = () => {
        if (cancelled) return;
        const nextPtr = getNextPointer(activeSegIdx, activeBeatIdx);
        if (nextPtr) {
          setActiveSegIdx(nextPtr.segIdx);
          setActiveBeatIdx(nextPtr.beatIdx);
        } else {
          setIsPlaying(false);
          audioStudioRuntime.stopAll();
          setActiveSegIdx(0);
          setActiveBeatIdx(0);
          setSpeechProgress01(0);
          triggerCamera(slotC ? 'panelWide' : 'wide', 'smooth');
          if (autoStopRecordOnEndRef.current) {
            autoStopRecordOnEndRef.current = false;
            window.setTimeout(() => {
              viewportRef.current?.stopRecording();
              notify(isAr ? 'اكتمل البرنامج وتم حفظ الفيديو!' : 'Show finished — video saved!');
            }, 350);
          }
        }
      };

      const doStep = () => {
        if (cancelled) return;
        if (activeBeat.breakAfter && activeBeat.breakAfter !== 'none') {
          runBreakAnimation(activeBeat.breakAfter, activeBeat.breakDurationSec, proceedNext);
        } else {
          proceedNext();
        }
      };

      if (activeBeat.pauseAfterMs > 0) {
        pauseTimerRef.current = window.setTimeout(doStep, activeBeat.pauseAfterMs);
      } else {
        doStep();
      }
    };

    const checkMidCut = (p: number) => {
      if (!midCutFired && activeBeat.midCutShot && p >= 0.48) {
        midCutFired = true;
        triggerCamera(activeBeat.midCutShot, 'cut');
      }
    };

    let speechHandle: { stop: () => void } | null = null;

    const startLipSyncLoop = (allowTimerEnd: boolean, realVoiceAudio: boolean) => {
      if (cancelled || advanced) return;
      setIsVocalizing(realVoiceAudio);
      setIsMouthSpeaking(realVoiceAudio);
      if (realVoiceAudio) {
        audioStudioRuntime.applyDucking(true, ducking);
      }
      const startMs = performance.now();
      let charProgress = -1;

      const step = () => {
        if (cancelled || advanced) return;
        const elapsed = (performance.now() - startMs) / 1000;
        const timed = Math.min(0.96, elapsed / estDuration);
        const p = charProgress >= 0 ? Math.max(charProgress, timed * 0.85) : timed;
        setSpeechProgress01(p);
        checkMidCut(p);
        if (
          (allowTimerEnd && elapsed >= estDuration) ||
          elapsed >= estDuration * 1.65 + 3.0
        ) {
          advanceAfterPause();
          return;
        }
        playbackRafRef.current = requestAnimationFrame(step);
      };
      playbackRafRef.current = requestAnimationFrame(step);

      return (p: number) => {
        charProgress = p;
      };
    };

    if (!speechEnabled) {
      // STRICT INVARIANT: When speech is disabled/muted, jawOpen === 0 strictly!
      // Do NOT simulate mouth movements!
      setIsMouthSpeaking(false);
      setIsVocalizing(false);
      startLipSyncLoop(true, false);
    } else {
      let isStopped = false;
      const targetVoice =
        linePersona.ttsVoice ||
        (linePersona.gender === 'female' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural');

      voiceSynthesisService
        .loadBeatAudio({
          demoId: activeDemoId ?? undefined,
          segIdx: activeSegIdx,
          beatIdx: activeBeatIdx,
          text: activeBeat.text,
          voiceId: targetVoice,
          rate: `${Math.round((effectiveRate - 1.0) * 100)}%`,
        })
        .then((buffer) => {
          if (cancelled || isStopped || advanced) return;
          if (buffer) {
            setIsVocalizing(true);
            setIsMouthSpeaking(true);
            audioStudioRuntime.applyDucking(true, ducking);
            const voicePlay = voiceSynthesisService.playAudioBuffer(
              buffer,
              activeBeat.id,
              (p) => {
                if (cancelled || isStopped || advanced) return;
                setSpeechProgress01(p);
                checkMidCut(p);
              },
              () => {
                if (cancelled || isStopped || advanced) return;
                advanceAfterPause();
              },
            );
            speechHandle = {
              stop: () => {
                isStopped = true;
                voicePlay.stop();
              },
            };
          } else {
            // Fallback to browser speech if audio buffer unavailable
            speechHandle = broadcastAudio.speakBrowser({
              text: activeBeat.text,
              lang: hasArabic ? 'ar' : 'en',
              gender: linePersona.gender,
              pitch: linePersona.voicePitch,
              rate: effectiveRate,
              onStart: () => {
                if (cancelled || isStopped || advanced) return;
                setIsMouthSpeaking(true);
                startLipSyncLoop(false, true);
              },
              onBoundaryProgress: (p) => {
                if (cancelled || isStopped || advanced) return;
                setSpeechProgress01(p);
                checkMidCut(p);
              },
              onEnd: () => {
                if (cancelled || isStopped || advanced) return;
                advanceAfterPause();
              },
              onUnavailable: () => {
                if (cancelled || isStopped || advanced) return;
                // STRICT INVARIANT: If speech fails/unavailable, mouth is strictly closed!
                startLipSyncLoop(true, false);
              },
            });
          }
        })
        .catch(() => {
          if (cancelled || isStopped || advanced) return;
          startLipSyncLoop(true, false);
        });
    }

    return () => {
      cancelled = true;
      voiceSynthesisService.stopCurrentVoice();
      speechHandle?.stop();
      stopAllSpeech();
      setIsVocalizing(false);
      setIsMouthSpeaking(false);
    };
  }, [isPlaying, activeSegIdx, activeBeatIdx, activeBeat?.id, speechEnabled, speechRate, isRecording, recordWithMic, slotC]);

  // Switch among the 10 Show Themes / 5 Distinct Studio Sets
  const handleSelectShow = useCallback(
    (nextId: ShowThemeId) => {
      const next = getShowTheme(nextId);
      stopAllSpeech();
      audioStudioRuntime.stopAll();
      setActiveDemoId(null);
      setCustomOutroTitle(null);
      setSlotC(null);
      setAllowHeldProps(true);
      setShowId(nextId);
      setIsPlaying(false);
      setIsVocalizing(false);
      setIsMouthSpeaking(false);
      setActiveSegIdx(0);
      setActiveBeatIdx(0);
      setSpeechProgress01(0);
      setSlotA(defaultSlotConfig(next.defaultAnchors[0]));
      setSlotB(defaultSlotConfig(next.defaultAnchors[1]));
      setSegments(createStoryboardForShow(nextId, lang));
      setOverlay((prev) => ({
        ...prev,
        lowerThirdTitle: lang === 'ar' ? next.defaultLowerThirdAr : next.defaultLowerThirdEn,
        lowerThirdSubtitle: lang === 'ar' ? next.defaultSubheadAr : next.defaultSubheadEn,
        tickerText: (lang === 'ar' ? next.tickerAr : next.tickerEn).join('   •   '),
      }));
      triggerCamera('wide', 'smooth');
    },
    [lang, stopAllSpeech, triggerCamera],
  );

  const handleUpdateSlot = useCallback((slot: AnchorSlot, patch: Partial<AnchorSlotConfig>) => {
    if (slot === 'A') setSlotA((prev) => ({ ...prev, ...patch }));
    else setSlotB((prev) => ({ ...prev, ...patch }));
  }, []);

  const handlePreviewVoice = useCallback(
    (personaId: string) => {
      broadcastAudio.unlockSpeech();
      const p = getAnchorPersona(personaId);
      const sampleText = isAr
        ? `أهلاً بكم، معكم ${p.nameAr} من NOUB Studio.`
        : `Hello, I am ${p.nameEn} reporting live from NOUB Studio.`;
      setPreviewingVoiceId(personaId);

      const targetVoice =
        p.ttsVoice || (p.gender === 'female' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural');
      voiceSynthesisService
        .loadBeatAudio({ text: sampleText, voiceId: targetVoice })
        .then((buf) => {
          if (buf) {
            voiceSynthesisService.playAudioBuffer(
              buf,
              `preview-${personaId}`,
              undefined,
              () => setPreviewingVoiceId(null),
            );
          } else {
            broadcastAudio.speakBrowser({
              text: sampleText,
              lang: isAr ? 'ar' : 'en',
              gender: p.gender,
              pitch: p.voicePitch,
              rate: p.voiceRate,
              onStart: () => {},
              onBoundaryProgress: () => {},
              onEnd: () => setPreviewingVoiceId(null),
              onUnavailable: () => {
                setPreviewingVoiceId(null);
                notify(
                  isAr
                    ? 'متصفحك لا يحتوي على أصوات عربية مثبتة أو تم كتم الصوت'
                    : 'No browser speech voice found — check system speech settings',
                );
              },
            });
          }
        })
        .catch(() => {
          setPreviewingVoiceId(null);
        });
    },
    [isAr, notify],
  );

  const handleToggleRecording = useCallback(async () => {
    broadcastAudio.unlockSpeech();
    if (isRecording) {
      autoStopRecordOnEndRef.current = false;
      viewportRef.current?.stopRecording();
      notify(isAr ? 'تم حفظ ملف الفيديو بنجاح' : 'Broadcast video saved');
    } else {
      const ok = await viewportRef.current?.startRecording(recordWithMic);
      if (ok) notify(isAr ? 'بدأ تسجيل البث المباشر' : 'Live broadcast recording started');
    }
  }, [isRecording, recordWithMic, isAr, notify]);

  const handlePlayAndRecordFullShow = useCallback(async () => {
    broadcastAudio.unlockSpeech();
    setActiveSegIdx(0);
    setActiveBeatIdx(0);
    setActiveDrawer(null);
    autoStopRecordOnEndRef.current = true;
    if (!isRecording) {
      const ok = await viewportRef.current?.startRecording(recordWithMic);
      if (!ok) {
        autoStopRecordOnEndRef.current = false;
      }
    }
    if (introChime && speechEnabled && sfxVolume > 0.01) {
      broadcastAudio.playIntroChime();
    }
    window.setTimeout(() => {
      void startEpisodeBgMusic(bgMusicAssetIdRef.current, true);
      setIsPlaying(true);
    }, introChime && speechEnabled ? 420 : 40);
  }, [isRecording, recordWithMic, introChime, speechEnabled, sfxVolume, startEpisodeBgMusic]);

  const handleTogglePlayPause = useCallback(() => {
    broadcastAudio.unlockSpeech();
    setActiveBreak(null);
    if (isPlaying) {
      audioStudioRuntime.stopCategory('all_music');
      setIsPlaying(false);
    } else {
      if (introChime && speechEnabled && sfxVolume > 0.01 && activeSegIdx === 0 && activeBeatIdx === 0) {
        broadcastAudio.playIntroChime();
      }
      void startEpisodeBgMusic(bgMusicAssetIdRef.current, activeSegIdx === 0 && activeBeatIdx === 0);
      setIsPlaying(true);
    }
  }, [isPlaying, introChime, speechEnabled, sfxVolume, activeSegIdx, activeBeatIdx, startEpisodeBgMusic]);

  const handleTriggerManualBreak = useCallback(
    (type: BreakBumperType) => {
      broadcastAudio.unlockSpeech();
      setIsPlaying(false);
      setIsVocalizing(false);
      stopAllSpeech();
      setActiveDrawer(null);
      runBreakAnimation(type, undefined, () => {
        // Done previewing live commercial/ident bumper
      });
    },
    [stopAllSpeech, runBreakAnimation],
  );

  const handleFetchRssNews = useCallback(async () => {
    setRssLoading(true);
    try {
      const resp = await fetch('/api/rss');
      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('application/json')) {
        notify(
          isAr
            ? 'البث الثابت (GitHub Pages) يعمل بدون خادم — يمكنك تعديل شريط الأخبار يدوياً'
            : 'Static hosting runs without RSS proxy — edit ticker text directly',
        );
        return;
      }
      const data = (await resp.json()) as { ok?: boolean; items?: string[]; source?: string };
      if (data.ok && Array.isArray(data.items) && data.items.length > 0) {
        setOverlay((prev) => {
          const existing = prev.tickerText
            .split('•')
            .map((s) => s.trim())
            .filter(Boolean);
          const merged = [...existing];
          for (const h of data.items!) {
            if (!merged.includes(h)) merged.push(h);
          }
          return {
            ...prev,
            showTicker: true,
            tickerText: merged.slice(0, 14).join('   •   '),
          };
        });
        notify(
          isAr
            ? `تم إضافة ${data.items.length} عناوين تقنية حية للشريط`
            : `Added ${data.items.length} live tech headlines to ticker`,
        );
      } else {
        notify(isAr ? 'تعذر جلب أخبار RSS حالياً' : 'Could not fetch live RSS right now');
      }
    } catch {
      notify(isAr ? 'تعذر الاتصال بخدمة الأخبار الحية' : 'Failed to reach RSS news service');
    } finally {
      setRssLoading(false);
    }
  }, [isAr, notify]);

  const handleStopComparisonSpeech = useCallback(() => {
    if (comparisonRafRef.current !== null) {
      cancelAnimationFrame(comparisonRafRef.current);
      comparisonRafRef.current = null;
    }
    comparisonSpeechStopRef.current?.();
    comparisonSpeechStopRef.current = null;
    setComparisonSpeaking(null);
    setComparisonProgress01(0);
  }, []);

  const handleRunComparisonSpeech = useCallback(
    (target: 'all' | CharacterCandidateId) => {
      broadcastAudio.unlockSpeech();
      handleStopComparisonSpeech();
      setComparisonSpeaking(target);

      const dur = estimateSpeechDurationSec(comparisonSampleLine, 1.0);
      const startMs = performance.now();

      const runLoop = (allowEnd: boolean) => {
        const step = () => {
          const el = (performance.now() - startMs) / 1000;
          const p = Math.min(1, el / dur);
          setComparisonProgress01(p);
          if ((allowEnd && el >= dur) || el >= dur * 1.45 + 2) {
            handleStopComparisonSpeech();
            return;
          }
          comparisonRafRef.current = requestAnimationFrame(step);
        };
        comparisonRafRef.current = requestAnimationFrame(step);
      };

      if (!speechEnabled) {
        runLoop(true);
        return;
      }

      let started = false;
      const handle = broadcastAudio.speakBrowser({
        text: comparisonSampleLine,
        lang: isAr ? 'ar' : 'en',
        gender: 'female',
        pitch: 1.04,
        rate: 1.0,
        onStart: () => {
          if (started) return;
          started = true;
          runLoop(false);
        },
        onBoundaryProgress: (p) => {
          if (!started) {
            started = true;
            runLoop(false);
          }
          setComparisonProgress01(p);
        },
        onEnd: () => {
          handleStopComparisonSpeech();
        },
        onUnavailable: () => {
          if (!started) {
            started = true;
            runLoop(true);
          }
        },
      });
      comparisonSpeechStopRef.current = handle.stop;
    },
    [comparisonSampleLine, handleStopComparisonSpeech, isAr, speechEnabled],
  );

  // Load per-studio saved active decor automatically whenever switching studio set
  useEffect(() => {
    if (skipNextDecorLoadRef.current) {
      skipNextDecorLoadRef.current = false;
      return;
    }
    setDecorState(loadActiveDecorForSet(activeSetId));
    setActivePresetId(null);
  }, [activeSetId]);

  const applyDemoSpecToStage = useCallback(
    (demo: DemoProductionSpec) => {
      stopAllSpeech();
      audioStudioRuntime.stopAll();
      setActiveBreak(null);
      setPreviewCueId(null);
      setIsPlaying(false);
      setIsVocalizing(false);
      setIsMouthSpeaking(false);

      skipNextDecorLoadRef.current = true;
      setActiveDemoId(demo.id);
      setShowId(demo.showId);
      setStudioPreview(demo.studioPreview);
      setDecorState(cloneDecorState(demo.decorState));
      setSlotA({ ...demo.slotA });
      setSlotB({ ...demo.slotB });
      setSlotC(demo.slotC ? { ...demo.slotC } : null);
      setAllowHeldProps(demo.allowHeldProps);
      setBgMusicAssetId(demo.bgMusicAssetId);
      setCustomOutroTitle(isAr ? demo.outroTitleAr : demo.outroTitleEn);
      setOverlay({ ...demo.overlay });
      setSegments(
        demo.segments.map((s) => ({
          ...s,
          beats: s.beats.map((b) => ({ ...b })),
        })),
      );
      setGraphicsCues(
        demo.graphicsCues.map((c) => ({
          ...c,
          bullets: c.bullets ? [...c.bullets] : undefined,
          chartBars: c.chartBars ? c.chartBars.map((b) => ({ ...b })) : undefined,
        })),
      );
      setActiveSegIdx(0);
      setActiveBeatIdx(0);
      setSpeechProgress01(0);
      setCustomCameraPose(null);
      triggerCamera(demo.slotC ? 'panelWide' : 'wide', 'zoomIn');
    },
    [isAr, stopAllSpeech, triggerCamera],
  );

  const handleWatchDemoLive = useCallback(
    (demo: DemoProductionSpec) => {
      broadcastAudio.unlockSpeech();
      ensureAudioMixerConnected();
      applyDemoSpecToStage(demo);
      setActiveDrawer(null);
      window.setTimeout(() => {
        void startEpisodeBgMusic(demo.bgMusicAssetId, true);
        setIsPlaying(true);
      }, 420);
      notify(isAr ? `بدء العرض الحي: ${demo.titleAr}` : `Playing live demo: ${demo.titleEn}`);
    },
    [applyDemoSpecToStage, ensureAudioMixerConnected, isAr, notify, startEpisodeBgMusic],
  );

  const handleRenderDemoToVault = useCallback(
    (demo: DemoProductionSpec): Promise<boolean> => {
      return new Promise((resolve) => {
        broadcastAudio.unlockSpeech();
        ensureAudioMixerConnected();
        applyDemoSpecToStage(demo);

        window.setTimeout(async () => {
          autoStopRecordOnEndRef.current = true;
          const ok = await viewportRef.current?.startRecording(false, {
            demoId: demo.id,
            filenamePrefix: `NOUB-Studio-${demo.id}`,
            suppressAutoDownload: true,
            onRecordedBlob: (blob, mimeType, durationSec) => {
              void saveDemoVideoToVault(demo.id, blob, mimeType, durationSec)
                .then((savedMeta) => {
                  if (savedMeta) {
                    setDemoVaultMeta((prev) => ({ ...prev, [demo.id]: savedMeta }));
                    notify(
                      isAr
                        ? `تم حفظ فيديو «${demo.titleAr}» بنجاح للمشاهدة والتحميل`
                        : `Saved demo video "${demo.titleEn}"`,
                    );
                  }
                  resolve(true);
                })
                .catch(() => resolve(false));
            },
          });

          if (!ok) {
            autoStopRecordOnEndRef.current = false;
            resolve(false);
            return;
          }

          void startEpisodeBgMusic(demo.bgMusicAssetId, true);
          setIsPlaying(true);
        }, 550);
      });
    },
    [applyDemoSpecToStage, ensureAudioMixerConnected, isAr, notify, startEpisodeBgMusic],
  );

  const commitFinalProductions = useCallback(
    (updater: (prev: DemoProductionSpec[]) => DemoProductionSpec[]) => {
      setFinalProductions((prev) => {
        const next = updater(prev).map((p, idx) => ({ ...p, order: idx + 1 }));
        saveFinalProductions(next);
        return next;
      });
    },
    [],
  );

  const handleLoadProductionForReview = useCallback(
    (prod: DemoProductionSpec, openDrawer?: ActiveDrawerId | null) => {
      applyDemoSpecToStage(prod);
      if (openDrawer !== undefined) {
        setActiveDrawer(openDrawer);
      }
      notify(
        openDrawer === 'anchors'
          ? isAr
            ? `تم تحميل «${prod.titleAr}» لتغيير المذيعين`
            : `Loaded "${prod.titleEn}" to edit hosts`
          : openDrawer === 'script'
            ? isAr
              ? `تم تحميل «${prod.titleAr}» لتعديل المحتوى والحوار`
              : `Loaded "${prod.titleEn}" to edit script`
            : openDrawer === 'studio'
              ? isAr
                ? `تم تحميل «${prod.titleAr}» لتعديل الاستوديو والديكور`
                : `Loaded "${prod.titleEn}" to edit studio`
              : isAr
                ? `تم فتح «${prod.titleAr}» على المسرح للمعاينة`
                : `Loaded "${prod.titleEn}" onto stage for preview`,
      );
    },
    [applyDemoSpecToStage, isAr, notify],
  );

  const handleUpdateProductionInline = useCallback(
    (prodId: string, patch: Partial<DemoProductionSpec>) => {
      commitFinalProductions((prev) =>
        prev.map((p) =>
          p.id === prodId
            ? { ...p, ...patch, updatedAt: new Date().toISOString() }
            : p,
        ),
      );
      if (activeDemoId === prodId) {
        if (patch.slotA) setSlotA({ ...patch.slotA });
        if (patch.slotB) setSlotB({ ...patch.slotB });
        if (patch.slotC !== undefined) setSlotC(patch.slotC ? { ...patch.slotC } : null);
        if (patch.segments) {
          setSegments(
            patch.segments.map((s) => ({ ...s, beats: s.beats.map((b) => ({ ...b })) })),
          );
        }
        if (patch.titleAr || patch.titleEn) {
          setOverlay((prev) => ({
            ...prev,
            lowerThirdTitle: isAr ? (patch.titleAr ?? prev.lowerThirdTitle) : (patch.titleEn ?? prev.lowerThirdTitle),
          }));
        }
      }
    },
    [activeDemoId, commitFinalProductions, isAr],
  );

  const handleAddCurrentStudioToFinalProductions = useCallback(
    (customTitle?: string) => {
      const created = createProductionFromStudioSnapshot({
        titleAr: customTitle,
        titleEn: customTitle,
        show,
        studioPreview,
        activeSetId,
        decorState,
        slotA,
        slotB,
        slotC,
        allowHeldProps,
        bgMusicAssetId,
        overlay,
        segments,
        graphicsCues,
        outroTitleAr: customOutroTitle ?? undefined,
        order: finalProductions.length + 1,
      });
      commitFinalProductions((prev) => [...prev, created]);
      setActiveDemoId(created.id);
      notify(
        isAr
          ? `تمت إضافة «${created.titleAr}» إلى منطقة الأعمال النهائية جاهزاً للمراجعة والإخراج`
          : `Added "${created.titleEn}" to Final Productions Hub`,
      );
    },
    [
      activeSetId,
      allowHeldProps,
      bgMusicAssetId,
      commitFinalProductions,
      customOutroTitle,
      decorState,
      finalProductions.length,
      graphicsCues,
      isAr,
      notify,
      overlay,
      segments,
      show,
      slotA,
      slotB,
      slotC,
      studioPreview,
    ],
  );

  const handleSaveStageEditsBackToProduction = useCallback(
    (prodId: string) => {
      commitFinalProductions((prev) =>
        prev.map((p) => {
          if (p.id !== prodId) return p;
          return {
            ...p,
            updatedAt: new Date().toISOString(),
            showId: show.id,
            studioPreview,
            activeSetId,
            decorState: cloneDecorState(decorState),
            slotA: { ...slotA },
            slotB: { ...slotB },
            slotC: slotC ? { ...slotC } : null,
            allowHeldProps,
            bgMusicAssetId,
            accentHex: show.accentHex,
            overlay: { ...overlay },
            segments: segments.map((s) => ({ ...s, beats: s.beats.map((b) => ({ ...b })) })),
            graphicsCues: graphicsCues.map((c) => ({
              ...c,
              bullets: c.bullets ? [...c.bullets] : undefined,
              chartBars: c.chartBars ? c.chartBars.map((b) => ({ ...b })) : undefined,
            })),
          };
        }),
      );
      notify(
        isAr
          ? 'تم حفظ تعديلات الاستوديو والمذيعين والمحتوى داخل هذا العمل النهائي'
          : 'Saved studio, cast & script edits into this final production',
      );
    },
    [
      activeSetId,
      allowHeldProps,
      bgMusicAssetId,
      commitFinalProductions,
      decorState,
      graphicsCues,
      isAr,
      notify,
      overlay,
      segments,
      show.accentHex,
      show.id,
      slotA,
      slotB,
      slotC,
      studioPreview,
    ],
  );

  const handleDeleteCustomProduction = useCallback(
    async (prodId: string) => {
      await deleteDemoVideoFromVault(prodId);
      setDemoVaultMeta((prev) => {
        const next = { ...prev };
        delete next[prodId];
        return next;
      });
      commitFinalProductions((prev) => prev.filter((p) => p.id !== prodId));
      if (activeDemoId === prodId) setActiveDemoId(null);
      notify(isAr ? 'تم حذف العمل المخصص من القائمة' : 'Removed custom production');
    },
    [activeDemoId, commitFinalProductions, isAr, notify],
  );

  const handleResetStarterProductions = useCallback(() => {
    setFinalProductions((prev) => resetStarterProductions(prev));
    notify(isAr ? 'تمت استعادة الإعدادات الأصلية للأعمال الثلاثة الأولى' : 'Restored the 3 starter productions');
  }, [isAr, notify]);

  const handleRenderAllDemosSequentially = useCallback(async () => {
    if (isRecording || demoRenderQueue.active || finalProductions.length === 0) return;
    demoQueueAbortRef.current = false;
    setDemoRenderQueue({
      active: true,
      currentDemoId: finalProductions[0]?.id ?? null,
      completedIds: [],
      totalCount: finalProductions.length,
      elapsedSec: 0,
    });

    const completed: string[] = [];
    for (const demo of finalProductions) {
      if (demoQueueAbortRef.current) break;
      setDemoRenderQueue({
        active: true,
        currentDemoId: demo.id,
        completedIds: [...completed],
        totalCount: finalProductions.length,
        elapsedSec: 0,
      });
      const ok = await handleRenderDemoToVault(demo);
      if (demoQueueAbortRef.current) break;
      if (ok) completed.push(demo.id);
      await new Promise((r) => window.setTimeout(r, 450));
    }

    setDemoRenderQueue({
      active: false,
      currentDemoId: null,
      completedIds: completed,
      totalCount: finalProductions.length,
      elapsedSec: 0,
    });
    if (!demoQueueAbortRef.current && completed.length === finalProductions.length) {
      notify(
        isAr
          ? `تم توليد وحفظ جميع الأعمال (${completed.length}) بصيغة WebM بنجاح!`
          : `All ${completed.length} productions rendered & saved!`,
      );
    }
  }, [isRecording, demoRenderQueue.active, finalProductions, handleRenderDemoToVault, isAr, notify]);

  const handleCancelDemoQueue = useCallback(() => {
    demoQueueAbortRef.current = true;
    autoStopRecordOnEndRef.current = false;
    setIsPlaying(false);
    audioStudioRuntime.stopAll();
    if (isRecording) {
      viewportRef.current?.stopRecording();
    }
    setDemoRenderQueue((prev) => ({ ...prev, active: false, currentDemoId: null }));
    notify(isAr ? 'تم إيقاف التسجيل المتتابع' : 'Cancelled batch rendering');
  }, [isRecording, isAr, notify]);

  const handleDeleteDemoFromVault = useCallback(
    async (demoId: string) => {
      await deleteDemoVideoFromVault(demoId);
      setDemoVaultMeta((prev) => {
        const next = { ...prev };
        delete next[demoId];
        return next;
      });
      notify(isAr ? 'تم حذف نسخة الفيديو المحفوظة' : 'Deleted stored WebM');
    },
    [isAr, notify],
  );

  const commitDecorState = useCallback(
    (updater: (prev: StudioDecorState) => StudioDecorState) => {
      setDecorState((prev) => {
        const next = updater(prev);
        saveActiveDecorForSet(activeSetId, next);
        return next;
      });
    },
    [activeSetId],
  );

  const handleToggleDecorElement = useCallback(
    (key: DecorElementKey, visible: boolean) => {
      commitDecorState((prev) => ({
        ...prev,
        visibility: { ...prev.visibility, [key]: visible },
      }));
    },
    [commitDecorState],
  );

  const handleShowAllDecorElements = useCallback(() => {
    commitDecorState((prev) => ({
      ...prev,
      visibility: createDefaultDecorState().visibility,
    }));
  }, [commitDecorState]);

  const handleAddDecorItem = useCallback(
    (
      kind: DecorAddKind,
      zone: DecorPlacementZone,
      brandVariant?: '4b' | 'lambada' | 'noub',
      componentId?: string,
    ) => {
      commitDecorState((prev) => ({
        ...prev,
        addedItems: [
          ...prev.addedItems,
          {
            id: `dec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind,
            zone,
            brandVariant,
            componentId,
            scale: 1,
            rotationOffsetDeg: 0,
            visible: true,
          },
        ],
      }));
    },
    [commitDecorState],
  );

  const handleUpdateDecorItemZone = useCallback(
    (id: string, zone: DecorPlacementZone) => {
      commitDecorState((prev) => ({
        ...prev,
        addedItems: prev.addedItems.map((it) => (it.id === id ? { ...it, zone } : it)),
      }));
    },
    [commitDecorState],
  );

  const handleUpdateDecorItem = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          StudioDecorItem,
          | 'scale'
          | 'rotationOffsetDeg'
          | 'colorHex'
          | 'visible'
          | 'zone'
          | 'customPosition'
          | 'elevation'
          | 'facingMode'
          | 'opacity'
          | 'layerOrder'
        >
      >,
    ) => {
      commitDecorState((prev) => ({
        ...prev,
        addedItems: prev.addedItems.map((it) => (it.id === id ? { ...it, ...patch } : it)),
      }));
    },
    [commitDecorState],
  );

  const handleChangeSpaceMode = useCallback(
    (mode: StudioSpaceMode) => {
      commitDecorState((prev) => ({ ...prev, spaceMode: mode }));
      notify(
        mode === 'extended'
          ? isAr
            ? 'تم تفعيل نمط المساحة الممتدة'
            : 'Extended studio space enabled'
          : isAr
            ? 'تمت العودة للنمط القياسي'
            : 'Standard studio space enabled',
      );
    },
    [commitDecorState, isAr, notify],
  );

  const handleRemoveDecorItem = useCallback(
    (id: string) => {
      commitDecorState((prev) => ({
        ...prev,
        addedItems: prev.addedItems.filter((it) => it.id !== id),
      }));
    },
    [commitDecorState],
  );

  const handleUpdateDecorSwaps = useCallback(
    (patch: Partial<StudioDecorState['swaps']>) => {
      commitDecorState((prev) => ({
        ...prev,
        swaps: { ...prev.swaps, ...patch },
      }));
    },
    [commitDecorState],
  );

  const handleResetDecor = useCallback(() => {
    const def = createDefaultDecorState();
    setDecorState(def);
    setActivePresetId(null);
    saveActiveDecorForSet(activeSetId, def);
    notify(isAr ? 'تمت استعادة التصميم الأصلي للاستوديو' : 'Original studio decor restored');
  }, [activeSetId, isAr, notify]);

  const handleSaveDecorPreset = useCallback(
    (name: string) => {
      const { presets, created } = createDecorPreset({
        name,
        setId: activeSetId,
        decor: decorState,
      });
      setDecorPresets(presets);
      setActivePresetId(created.id);
      saveActiveDecorForSet(activeSetId, decorState);
      if (authSnapshot.user?.id) {
        savePresetToCloud(authSnapshot.user.id, {
          name: created.name,
          setId: activeSetId,
          decor: decorState,
        }).then(({ id, error }) => {
          if (error) {
            notify(isAr ? `تم الحفظ محلياً (السحابة: ${error})` : `Saved locally (cloud: ${error})`);
          } else if (id) {
            setDecorPresets((cur) => cur.map((p) => (p.id === created.id ? { ...p, id } : p)));
            setActivePresetId(id);
          }
        });
      }
      notify(
        isAr
          ? `تم حفظ نسخة "${created.name}" بنجاح مع بقاء الأصل محفوظاً`
          : `Saved preset "${created.name}" while keeping original intact`,
      );
    },
    [activeSetId, authSnapshot.user?.id, decorState, isAr, notify],
  );

  const handleUpdateDecorPreset = useCallback(
    (presetId: string) => {
      const next = updateDecorPreset(presetId, { decor: decorState });
      setDecorPresets(next);
      saveActiveDecorForSet(activeSetId, decorState);
      if (authSnapshot.user?.id) {
        updatePresetInCloud(authSnapshot.user.id, presetId, decorState).catch(() => {});
      }
      notify(isAr ? 'تم تحديث النسخة المحفوظة بنجاح' : 'Updated saved studio preset');
    },
    [activeSetId, authSnapshot.user?.id, decorState, isAr, notify],
  );

  const handleLoadDecorPreset = useCallback(
    (presetId: string) => {
      const found = decorPresets.find((p) => p.id === presetId);
      if (!found) return;
      const cloned = cloneDecorState(found.decor);
      setDecorState(cloned);
      setActivePresetId(found.id);
      saveActiveDecorForSet(found.setId, cloned);
      notify(isAr ? `تم تحميل نسخة "${found.name}"` : `Loaded preset "${found.name}"`);
    },
    [decorPresets, isAr, notify],
  );

  const handleDeleteDecorPreset = useCallback(
    (presetId: string) => {
      const next = deleteDecorPreset(presetId);
      setDecorPresets(next);
      if (activePresetId === presetId) setActivePresetId(null);
      if (authSnapshot.user?.id) {
        deletePresetInCloud(authSnapshot.user.id, presetId).catch(() => {});
      }
      notify(isAr ? 'تم حذف النسخة المحفوظة' : 'Deleted preset');
    },
    [activePresetId, authSnapshot.user?.id, isAr, notify],
  );

  const handleSignInEmail = useCallback(
    async (params: { email: string; password: string }) => {
      const res = await signInWithEmail(params);
      if (res.error) notify(res.error);
      else notify(isAr ? 'تم تسجيل الدخول بنجاح' : 'Signed in successfully');
      return res;
    },
    [isAr, notify],
  );

  const handleSignUpEmail = useCallback(
    async (params: { email: string; password: string; fullName?: string }) => {
      const res = await signUpWithEmail(params);
      if (res.error) notify(res.error);
      else if (res.needsEmailConfirm) {
        notify(
          isAr
            ? 'تم إنشاء الحساب — افحص بريدك الإلكتروني لتفعيله'
            : 'Account created — check your email to confirm',
        );
      } else {
        notify(isAr ? 'تم إنشاء الحساب وتسجيل الدخول بنجاح' : 'Account created & signed in');
      }
      return res;
    },
    [isAr, notify],
  );

  const handleSignOut = useCallback(async () => {
    const { error } = await signOut();
    if (error) notify(error);
    else notify(isAr ? 'تم تسجيل الخروج بنجاح' : 'Signed out successfully');
  }, [isAr, notify]);

  const handleCaptureSnapshot = useCallback(
    (customLabel?: string) => {
      const dataUrl = viewportRef.current?.captureSnapshot({ includeHud: !comparisonMode });
      if (!dataUrl) return;
      const defaultLabel = comparisonMode
        ? isAr
          ? 'مقارنة الشخصيات الثلاث'
          : '3-Candidate Comparison'
        : studioPreview === 'daylight_loft'
          ? isAr
            ? 'الاستوديو A — تحرير نهاري'
            : 'Studio A — Daylight Loft'
          : studioPreview === 'brand_demo_stage'
            ? isAr
              ? 'الاستوديو C — منصة المنتجات'
              : 'Studio C — Brand Stage'
            : studioPreview === 'extended_stage'
              ? isAr
                ? 'الاستوديو الممتد (E)'
                : 'Extended Stage (E)'
              : isAr
                ? `استوديو ${show.nameAr}`
                : `Studio ${show.nameEn}`;
      setSnapshots((prev) => [
        {
          id: `snap-${Date.now()}`,
          label: customLabel || defaultLabel,
          setId: activeSetId,
          dataUrl,
          createdAt: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 7),
      ]);
      notify(isAr ? 'تم التقاط صورة المعاينة بنجاح' : 'Preview snapshot captured');
    },
    [activeSetId, comparisonMode, isAr, notify, show.nameAr, show.nameEn, studioPreview],
  );

  const handleClearSnapshots = useCallback(() => {
    setSnapshots([]);
  }, []);

  // Phase 4: Workspace commit helper (persists to user-namespaced localStorage immediately)
  const commitWorkspace = useCallback(
    (updater: (prev: WorkspaceData) => WorkspaceData) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        saveLocalWorkspace(workspaceScopeId, next);
        return next;
      });
    },
    [workspaceScopeId],
  );

  const handleCreateProject = useCallback(
    async (input: { name: string; description: string; clientName: string }) => {
      const now = new Date().toISOString();
      const tempId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `proj-${Date.now()}`;
      const record: StudioProjectRecord = {
        id: tempId,
        ownerId: workspaceScopeId,
        name: input.name,
        description: input.description,
        clientName: input.clientName,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      commitWorkspace((prev) => ({ ...prev, projects: [record, ...prev.projects] }));
      setActiveProjectId(tempId);
      setActiveProgramId(null);

      if (authSnapshot.user?.id) {
        const { id, error } = await createStudioProjectCloud(authSnapshot.user.id, input);
        if (error) notify(isAr ? `تم الحفظ محلياً (السحابة: ${error})` : `Saved locally (${error})`);
        else if (id) {
          commitWorkspace((prev) => ({
            ...prev,
            projects: prev.projects.map((p) => (p.id === tempId ? { ...p, id } : p)),
          }));
          setActiveProjectId(id);
        }
      }
      notify(isAr ? `تم إنشاء المشروع "${record.name}"` : `Created project "${record.name}"`);
    },
    [authSnapshot.user?.id, commitWorkspace, isAr, notify, workspaceScopeId],
  );

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== projectId),
        programs: prev.programs.filter((pg) => pg.studioProjectId !== projectId),
        episodes: prev.episodes.filter((ep) => ep.studioProjectId !== projectId),
      }));
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
        setActiveProgramId(null);
      }
      if (authSnapshot.user?.id) {
        deleteStudioProjectCloud(authSnapshot.user.id, projectId).catch(() => {});
      }
      notify(isAr ? 'تم حذف المشروع' : 'Deleted project');
    },
    [activeProjectId, authSnapshot.user?.id, commitWorkspace, isAr, notify],
  );

  const handleCreateProgram = useCallback(
    async (input: {
      studioProjectId: string;
      title: string;
      formatType: ShowProgramRecord['formatType'];
    }) => {
      const now = new Date().toISOString();
      const tempId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `prog-${Date.now()}`;
      const record: ShowProgramRecord = {
        id: tempId,
        ownerId: workspaceScopeId,
        studioProjectId: input.studioProjectId,
        title: input.title,
        formatType: input.formatType,
        templateId: activeSetId,
        presetId: activePresetId,
        createdAt: now,
        updatedAt: now,
      };
      commitWorkspace((prev) => ({ ...prev, programs: [record, ...prev.programs] }));
      setActiveProgramId(tempId);

      if (authSnapshot.user?.id) {
        const { id, error } = await createShowProgramCloud(authSnapshot.user.id, {
          ...input,
          templateId: activeSetId,
        });
        if (error) notify(isAr ? `تم الحفظ محلياً (السحابة: ${error})` : `Saved locally (${error})`);
        else if (id) {
          commitWorkspace((prev) => ({
            ...prev,
            programs: prev.programs.map((pg) => (pg.id === tempId ? { ...pg, id } : pg)),
          }));
          setActiveProgramId(id);
        }
      }
      notify(isAr ? `تم إنشاء البرنامج "${record.title}"` : `Created program "${record.title}"`);
    },
    [activePresetId, activeSetId, authSnapshot.user?.id, commitWorkspace, isAr, notify, workspaceScopeId],
  );

  const buildEpisodeRecord = useCallback(
    (opts: {
      id: string;
      studioProjectId: string;
      programId: string;
      title: string;
      projectType: EpisodeRecord['projectType'];
      status?: EpisodeRecord['status'];
    }): EpisodeRecord => {
      const now = new Date().toISOString();
      const approved = segments.some((s) => s.scriptApproved);
      return {
        id: opts.id,
        ownerId: workspaceScopeId,
        studioProjectId: opts.studioProjectId,
        programId: opts.programId,
        title: opts.title,
        ideaBrief,
        projectType: opts.projectType,
        directionMode: productionMode,
        exportQuality,
        status: opts.status ?? 'draft',
        scriptApproved: approved,
        scriptApprovedAt: approved ? now : null,
        showId,
        studioPreview,
        decorSnapshot: cloneDecorState(decorState),
        slotA: { ...slotA },
        slotB: { ...slotB },
        segments,
        overlay: { ...overlay },
        graphicsCues,
        audioMeta,
        createdAt: now,
        updatedAt: now,
      };
    },
    [
      audioMeta,
      decorState,
      exportQuality,
      graphicsCues,
      ideaBrief,
      overlay,
      productionMode,
      segments,
      showId,
      slotA,
      slotB,
      studioPreview,
      workspaceScopeId,
    ],
  );

  const handleSaveCurrentToEpisode = useCallback(
    (episodeId?: string, titleOverride?: string) => {
      const existing = episodeId
        ? workspace.episodes.find((e) => e.id === episodeId)
        : undefined;
      const targetId =
        existing?.id ??
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `ep-${Date.now()}`);
      const next = buildEpisodeRecord({
        id: targetId,
        studioProjectId: existing?.studioProjectId ?? activeProjectId ?? '',
        programId: existing?.programId ?? activeProgramId ?? '',
        title:
          titleOverride ||
          existing?.title ||
          (isAr ? `حلقة ${show.nameAr}` : `${show.nameEn} Episode`),
        projectType: existing?.projectType ?? 'episode',
        status: existing?.status ?? 'draft',
      });
      if (existing) next.createdAt = existing.createdAt;
      commitWorkspace((prev) => ({
        ...prev,
        episodes: existing
          ? prev.episodes.map((e) => (e.id === existing.id ? next : e))
          : [next, ...prev.episodes],
      }));
      setActiveEpisodeId(next.id);
      if (authSnapshot.user?.id) {
        upsertEpisodeCloud(authSnapshot.user.id, next).then(({ error }) => {
          if (error) notify(isAr ? `تم الحفظ محلياً (السحابة: ${error})` : `Saved locally (${error})`);
        });
      }
      notify(isAr ? `تم حفظ الحلقة "${next.title}" بنجاح` : `Saved episode "${next.title}"`);
    },
    [
      activeProgramId,
      activeProjectId,
      authSnapshot.user?.id,
      buildEpisodeRecord,
      commitWorkspace,
      isAr,
      notify,
      show.nameAr,
      show.nameEn,
      workspace.episodes,
    ],
  );

  const handleCreateEpisode = useCallback(
    (input: {
      studioProjectId: string;
      programId: string;
      title: string;
      projectType: EpisodeRecord['projectType'];
    }) => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `ep-${Date.now()}`;
      const record = buildEpisodeRecord({
        id,
        studioProjectId: input.studioProjectId,
        programId: input.programId,
        title: input.title,
        projectType: input.projectType,
      });
      commitWorkspace((prev) => ({ ...prev, episodes: [record, ...prev.episodes] }));
      setActiveEpisodeId(id);
      if (authSnapshot.user?.id) {
        upsertEpisodeCloud(authSnapshot.user.id, record).catch(() => {});
      }
      notify(isAr ? `تم حفظ الحلقة "${record.title}"` : `Created episode "${record.title}"`);
    },
    [authSnapshot.user?.id, buildEpisodeRecord, commitWorkspace, isAr, notify],
  );

  const handleLoadEpisode = useCallback(
    (episodeId: string) => {
      const ep = workspace.episodes.find((e) => e.id === episodeId);
      if (!ep) return;
      stopAllSpeech();
      setIsPlaying(false);
      setActiveEpisodeId(ep.id);
      if (ep.studioProjectId) setActiveProjectId(ep.studioProjectId);
      if (ep.programId) setActiveProgramId(ep.programId);
      setShowId(ep.showId);
      setStudioPreview(ep.studioPreview);
      if (ep.decorSnapshot?.visibility) {
        const cloned = cloneDecorState(ep.decorSnapshot);
        setDecorState(cloned);
        saveActiveDecorForSet(
          ep.studioPreview !== 'none' ? ep.studioPreview : getShowTheme(ep.showId).layoutId,
          cloned,
        );
      }
      if (ep.slotA) setSlotA(ep.slotA);
      if (ep.slotB) setSlotB(ep.slotB);
      if (ep.segments?.length) setSegments(ep.segments);
      if (ep.overlay?.lowerThirdTitle !== undefined) setOverlay(ep.overlay);
      setIdeaBrief(ep.ideaBrief || '');
      setProductionMode(ep.directionMode || 'standard');
      setExportQuality(ep.exportQuality || '720p');
      setGraphicsCues(ep.graphicsCues || []);
      setAudioMeta(ep.audioMeta ?? null);
      setActiveSegIdx(0);
      setActiveBeatIdx(0);
      setCustomCameraPose(null);
      notify(isAr ? `تم فتح الحلقة "${ep.title}" واسترجاع حالتها` : `Loaded episode "${ep.title}"`);
    },
    [isAr, notify, stopAllSpeech, workspace.episodes],
  );

  const handleDeleteEpisode = useCallback(
    (episodeId: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        episodes: prev.episodes.filter((e) => e.id !== episodeId),
      }));
      if (activeEpisodeId === episodeId) setActiveEpisodeId(null);
      if (authSnapshot.user?.id) {
        deleteEpisodeCloud(authSnapshot.user.id, episodeId).catch(() => {});
      }
      notify(isAr ? 'تم حذف الحلقة' : 'Deleted episode');
    },
    [activeEpisodeId, authSnapshot.user?.id, commitWorkspace, isAr, notify],
  );

  const handleUpdateEpisodeStatus = useCallback(
    (episodeId: string, status: EpisodeRecord['status']) => {
      commitWorkspace((prev) => ({
        ...prev,
        episodes: prev.episodes.map((e) =>
          e.id === episodeId ? { ...e, status, updatedAt: new Date().toISOString() } : e,
        ),
      }));
    },
    [commitWorkspace],
  );

  // Phase 4: Script generator honoring approval lock
  const handleGenerateScriptFromIdea = useCallback(
    (forceReplaceApproved = false): boolean => {
      const title =
        workspace.episodes.find((e) => e.id === activeEpisodeId)?.title ||
        (isAr ? show.nameAr : show.nameEn);
      const res = buildScriptSegmentsFromIdea({
        ideaBrief,
        title,
        lang,
        existingSegments: segments,
        forceReplaceApproved,
      });
      if (res.blockedByApproval) {
        notify(
          isAr
            ? 'السيناريو معتمد ومقفل — أكد الاستبدال أولاً'
            : 'Script is approved & locked — confirm overwrite first',
        );
        return false;
      }
      setSegments(res.segments);
      setActiveSegIdx(0);
      setActiveBeatIdx(0);
      notify(
        isAr
          ? `تم بناء ${res.segments.length} مشاهد من الفكرة بنجاح`
          : `Built ${res.segments.length} scenes from your idea`,
      );
      return true;
    },
    [activeEpisodeId, ideaBrief, isAr, lang, notify, segments, show.nameAr, show.nameEn, workspace.episodes],
  );

  const handleToggleSegmentApproval = useCallback(
    (segId: string) => {
      setSegments((prev) =>
        prev.map((s) => (s.id === segId ? { ...s, scriptApproved: !s.scriptApproved } : s)),
      );
    },
    [],
  );

  const handleToggleAllScriptApproval = useCallback(
    (approved: boolean) => {
      setSegments((prev) => prev.map((s) => ({ ...s, scriptApproved: approved })));
      notify(
        approved
          ? isAr
            ? 'تم اعتماد وقفْل جميع المشاهد ضد الاستبدال التلقائي'
            : 'All scenes approved & locked'
          : isAr
            ? 'تم فك قفل السيناريو للتعديل'
            : 'Script unlocked for editing',
      );
    },
    [isAr, notify],
  );

  const handleRunStandardAutoDirection = useCallback(() => {
    const res = applyStandardAutoDirection({
      segments,
      setId: activeSetId,
      speechRate,
      lang,
    });
    setSegments(res.segments);
    setGraphicsCues(res.graphicsCues);
    notify(
      isAr
        ? `تم تطبيق خطة الإخراج التلقائي (${res.graphicsCues.length} بطاقات جرافيك) دون المساس بالنص`
        : `Applied auto-direction (${res.graphicsCues.length} graphic cues) — script untouched`,
    );
  }, [activeSetId, isAr, lang, notify, segments, speechRate]);

  // Phase 4: Custom 3D Camera Presets
  const handleCaptureCustomCameraPreset = useCallback(
    async (name: string) => {
      const pose = viewportRef.current?.getCurrentCameraPose();
      if (!pose) return;
      const preset: CustomCameraPreset = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `cam-${Date.now()}`,
        name,
        templateId: activeSetId,
        shotId: cameraShot,
        motion: cameraMotion,
        position: pose.position,
        target: pose.target,
        fov: pose.fov,
        durationSec: 6,
      };
      commitWorkspace((prev) => ({
        ...prev,
        cameraPresets: [preset, ...prev.cameraPresets],
      }));
      if (authSnapshot.user?.id) {
        const { id } = await saveCameraPresetCloud(authSnapshot.user.id, preset);
        if (id) {
          commitWorkspace((prev) => ({
            ...prev,
            cameraPresets: prev.cameraPresets.map((c) => (c.id === preset.id ? { ...c, id } : c)),
          }));
        }
      }
      notify(isAr ? `تم التقاط وحفظ زاوية "${name}"` : `Saved camera angle "${name}"`);
    },
    [activeSetId, authSnapshot.user?.id, cameraMotion, cameraShot, commitWorkspace, isAr, notify],
  );

  const handleApplyCustomCameraPreset = useCallback((preset: CustomCameraPreset) => {
    setCustomCameraPose({
      position: preset.position,
      target: preset.target,
      fov: preset.fov,
    });
    setCameraMotion(preset.motion);
    setCameraCutTick((t) => t + 1);
  }, []);

  const handleBindCameraPresetToBeat = useCallback(
    (preset: CustomCameraPreset, segId: string, beatId: string) => {
      setSegments((prev) =>
        prev.map((s) =>
          s.id === segId
            ? {
                ...s,
                beats: s.beats.map((b) =>
                  b.id === beatId
                    ? {
                        ...b,
                        cameraMotion: preset.motion,
                        customCamera: {
                          position: preset.position,
                          target: preset.target,
                          fov: preset.fov,
                        },
                      }
                    : b,
                ),
              }
            : s,
        ),
      );
      notify(
        isAr
          ? `تم ربط الزاوية "${preset.name}" بالجملة النشطة`
          : `Bound angle "${preset.name}" to active beat`,
      );
    },
    [isAr, notify],
  );

  const handleDeleteCustomCameraPreset = useCallback(
    (presetId: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        cameraPresets: prev.cameraPresets.filter((c) => c.id !== presetId),
      }));
      if (authSnapshot.user?.id) {
        deleteCameraPresetCloud(authSnapshot.user.id, presetId).catch(() => {});
      }
      notify(isAr ? 'تم حذف زاوية الكاميرا' : 'Deleted camera preset');
    },
    [authSnapshot.user?.id, commitWorkspace, isAr, notify],
  );

  // Phase 4: Timed Graphic Cues CRUD
  const handleAddGraphicCue = useCallback(
    (cue: Omit<GraphicCue, 'id'>) => {
      const created: GraphicCue = { ...cue, id: `cue-${Date.now()}` };
      setGraphicsCues((prev) => [...prev, created]);
      setPreviewCueId(created.id);
      notify(isAr ? `تمت إضافة بطاقة "${created.title}"` : `Added cue "${created.title}"`);
    },
    [isAr, notify],
  );

  const handleUpdateGraphicCue = useCallback((id: string, patch: Partial<GraphicCue>) => {
    setGraphicsCues((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const handleDeleteGraphicCue = useCallback((id: string) => {
    setGraphicsCues((prev) => prev.filter((c) => c.id !== id));
    setPreviewCueId((cur) => (cur === id ? null : cur));
  }, []);

  // Phase 4: Local Audio Import & Gain/Offset Mixing
  const handleImportLocalAudio = useCallback(
    async (file: File) => {
      broadcastAudio.unlockSpeech();
      importedAudioFileRef.current = file;
      const handle = await broadcastAudio.playLocalAudioFile(file, undefined, undefined, {
        gain: audioMeta?.gain ?? 1.0,
        offsetSec: audioMeta?.offsetSec ?? 0,
        muted: audioMeta?.muted ?? false,
      });
      if (handle) {
        setAudioMeta({
          fileName: file.name,
          durationSec: handle.durationSec,
          gain: audioMeta?.gain ?? 1.0,
          offsetSec: audioMeta?.offsetSec ?? 0,
          muted: audioMeta?.muted ?? false,
        });
        notify(
          isAr
            ? `تم استيراد وتشغيل "${file.name}" (${handle.durationSec.toFixed(1)} ث)`
            : `Imported & playing "${file.name}" (${handle.durationSec.toFixed(1)}s)`,
        );
      } else {
        notify(isAr ? 'تعذر فك ترميز ملف الصوت' : 'Could not decode audio file');
      }
    },
    [audioMeta?.gain, audioMeta?.muted, audioMeta?.offsetSec, isAr, notify],
  );

  const handleUpdateAudioMeta = useCallback((patch: Partial<AudioTrackConfig>) => {
    setAudioMeta((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      broadcastAudio.setImportedAudioGain(next.gain, next.muted);
      return next;
    });
  }, []);

  const handlePlayImportedAudio = useCallback(async () => {
    if (!importedAudioFileRef.current || !audioMeta) return;
    broadcastAudio.unlockSpeech();
    await broadcastAudio.playLocalAudioFile(importedAudioFileRef.current, undefined, undefined, {
      gain: audioMeta.gain,
      offsetSec: audioMeta.offsetSec,
      muted: audioMeta.muted,
    });
  }, [audioMeta]);

  const handleStopImportedAudio = useCallback(() => {
    broadcastAudio.stopImportedAudioFile();
  }, []);

  const voiceAvailability = broadcastAudio.getAvailableVoiceCount(isAr ? 'ar' : 'en');
  const ttsModeLabel =
    voiceAvailability.total > 0
      ? isAr
        ? 'صوت المتصفح المجاني نشط (يعمل بدون سحابة أو قيود)'
        : 'Free Browser Speech Active (no cloud limits)'
      : isAr
        ? 'جارٍ تفعيل أصوات المتصفح المجانية (تأكد من تفعيل صوت الجهاز)'
        : 'Free Browser Speech (unmute device audio)';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="relative w-screen h-screen overflow-hidden bg-[#060d18] text-slate-100"
    >
      {/* FULL-SCREEN 3D TV STUDIO (never shrinks when opening drawers!) */}
      <BroadcastViewport
        ref={viewportRef}
        lang={lang}
        show={show}
        studioPreview={studioPreview}
        decorState={decorState}
        comparisonMode={comparisonMode}
        comparisonFocus={comparisonFocus}
        comparisonActiveSpeaker={comparisonSpeaking}
        comparisonProgress01={comparisonProgress01}
        comparisonTimeline={comparisonTimeline}
        reelsSafeGuide={reelsSafeGuide}
        slotA={slotA}
        slotB={slotB}
        slotC={slotC}
        activeSpeaker={activeSpeaker}
        activeSpeakerSlot={activeSpeakerSlot}
        isMouthSpeaking={isMouthSpeaking}
        allowHeldProps={allowHeldProps}
        speechProgress01={speechProgress01}
        activeTimeline={activeTimeline}
        cameraShot={cameraShot}
        cameraMotion={cameraMotion}
        cameraCutTick={cameraCutTick}
        customCameraPose={customCameraPose}
        activeGraphicCue={activeGraphicCue}
        dialogueCaption={dialogueCaption}
        hideLowerThirdDuringCaptions={hideLowerThirdDuringCaptions}
        customOutroTitle={customOutroTitle}
        exportQuality={exportQuality}
        overlay={overlay}
        activeBreak={activeBreak}
        characterDnaA={characterDnaA}
        performanceState={activePerfState}
        presenterDrivenMotion={directionMode === 'fixed_camera_moving_presenter'}
        activeBrandAd={activeBrandAd}
        onDismissBrandAd={() => setActiveBrandAd(null)}
        spatialPlaceMode={spatialPlaceMode}
        onSpatialStageClick={handleSpatialStageClick}
        framingOverlay={framingOverlay}
        isRecording={isRecording}
        recordingSec={recordingSec}
        onRecordingChange={setIsRecording}
        onRecordingTick={setRecordingSec}
        onRecordingError={notify}
      />

      {/* FLOATING LEFT & RIGHT CIRCULAR ICON RAILS + OVERLAY DRAWERS */}
      {!zenMode && (
        <StudioSideRails
          lang={lang}
          theme={theme}
          onToggleLang={toggleLang}
          onSelectTheme={setTheme}
          activeDrawer={activeDrawer}
          onToggleDrawer={(d) => setActiveDrawer((cur) => (cur === d ? null : d))}
          onCloseDrawer={() => setActiveDrawer(null)}
          show={show}
          onSelectShow={handleSelectShow}
          studioPreview={studioPreview}
          onSelectStudioPreview={(id) => {
            setStudioPreview(id);
            notify(
              id === 'none'
                ? isAr
                  ? 'تمت العودة لتصميم الاستوديو الأصلي'
                  : 'Reverted to original studio layout'
                : id === 'daylight_loft'
                  ? isAr
                    ? 'معاينة التصميم A: استوديو التحرير النهاري'
                    : 'Previewing Concept A: Daylight Editorial Loft'
                  : id === 'extended_stage'
                    ? isAr
                      ? 'معاينة الاستوديو الممتد (E): مساحة إنتاج واسعة'
                      : 'Previewing Extended Stage (E): Wide Production Bay'
                    : isAr
                      ? 'معاينة التصميم C: منصة المنتجات والإعلانات'
                      : 'Previewing Concept C: Bright Brand & Demo Stage',
            );
          }}
          decorState={decorState}
          decorPresets={decorPresets}
          activePresetId={activePresetId}
          snapshots={snapshots}
          onCaptureSnapshot={handleCaptureSnapshot}
          onClearSnapshots={handleClearSnapshots}
          onSaveDecorPreset={handleSaveDecorPreset}
          onUpdateDecorPreset={handleUpdateDecorPreset}
          onLoadDecorPreset={handleLoadDecorPreset}
          onDeleteDecorPreset={handleDeleteDecorPreset}
          onToggleDecorElement={handleToggleDecorElement}
          onShowAllDecorElements={handleShowAllDecorElements}
          onAddDecorItem={handleAddDecorItem}
          onUpdateDecorItemZone={handleUpdateDecorItemZone}
          onUpdateDecorItem={handleUpdateDecorItem}
          onRemoveDecorItem={handleRemoveDecorItem}
          onUpdateDecorSwaps={handleUpdateDecorSwaps}
          onChangeSpaceMode={handleChangeSpaceMode}
          componentLibrary={componentLibrary}
          authSnapshot={authSnapshot}
          onSignInEmail={handleSignInEmail}
          onSignUpEmail={handleSignUpEmail}
          onSignOut={handleSignOut}
          onResetDecor={handleResetDecor}
          comparisonMode={comparisonMode}
          comparisonFocus={comparisonFocus}
          comparisonSpeaking={comparisonSpeaking}
          onToggleComparisonMode={() => {
            setIsPlaying(false);
            handleStopComparisonSpeech();
            setComparisonMode((prev) => {
              const next = !prev;
              if (next) setComparisonFocus('all');
              return next;
            });
          }}
          onChangeComparisonFocus={setComparisonFocus}
          onRunComparisonSpeech={handleRunComparisonSpeech}
          onStopComparisonSpeech={handleStopComparisonSpeech}
          reelsSafeGuide={reelsSafeGuide}
          onToggleReelsSafeGuide={() => setReelsSafeGuide((v) => !v)}
          slotA={slotA}
          slotB={slotB}
          editingSlot={editingSlot}
          onEditingSlotChange={setEditingSlot}
          onUpdateSlot={handleUpdateSlot}
          onPreviewVoice={handlePreviewVoice}
          previewingVoiceId={previewingVoiceId}
          segments={segments}
          activeSegIdx={activeSegIdx}
          activeBeatIdx={activeBeatIdx}
          onSelectBeat={(segIdx, beatIdx, autoPlay) => {
            broadcastAudio.unlockSpeech();
            setActiveSegIdx(segIdx);
            setActiveBeatIdx(beatIdx);
            if (autoPlay) setIsPlaying(true);
          }}
          onUpdateSegment={(segId, patch) =>
            setSegments((prev) => prev.map((s) => (s.id === segId ? { ...s, ...patch } : s)))
          }
          onAddSegment={() => {
            const stamp = Date.now();
            setSegments((prev) => [
              ...prev,
              {
                id: `seg-${stamp}`,
                headline: isAr ? 'مانشيت فقرة جديدة' : 'New Segment Headline',
                subhead: isAr ? show.nameAr : show.nameEn,
                beats: [
                  {
                    id: `beat-${stamp}`,
                    speaker: 'A',
                    text: isAr
                      ? 'وننتقل الآن مشاهدينا الكرام إلى هذه الفقرة الجديدة.'
                      : 'Now we turn to our next headline story.',
                    cameraShot: 'twoShotTight',
                    cameraMotion: 'zoomIn',
                    pauseAfterMs: 320,
                  },
                ],
              },
            ]);
          }}
          onDeleteSegment={(segId) =>
            setSegments((prev) => {
              if (prev.length <= 1) return prev;
              const next = prev.filter((s) => s.id !== segId);
              if (activeSegIdx >= next.length) {
                setActiveSegIdx(Math.max(0, next.length - 1));
                setActiveBeatIdx(0);
              }
              return next;
            })
          }
          onMoveSegment={(segIdx, dir) =>
            setSegments((prev) => {
              const target = segIdx + dir;
              if (target < 0 || target >= prev.length) return prev;
              const copy = [...prev];
              const [moved] = copy.splice(segIdx, 1);
              copy.splice(target, 0, moved);
              return copy;
            })
          }
          onUpdateBeat={(segId, beatId, patch: Partial<DialogueBeat>) =>
            setSegments((prev) =>
              prev.map((s) =>
                s.id === segId
                  ? { ...s, beats: s.beats.map((b) => (b.id === beatId ? { ...b, ...patch } : b)) }
                  : s,
              ),
            )
          }
          onAddBeat={(segId, speaker) =>
            setSegments((prev) =>
              prev.map((s) =>
                s.id === segId
                  ? {
                      ...s,
                      beats: [
                        ...s.beats,
                        {
                          id: `beat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          speaker,
                          text: isAr
                            ? speaker === 'A'
                              ? 'إضافة مهمة نتابع تفاصيلها معكم مباشرة.'
                              : 'وما هي أبرز التوقعات خلال المرحلة القادمة؟'
                            : speaker === 'A'
                              ? 'An important update we are following closely.'
                              : 'What should viewers watch for next?',
                          cameraShot: speaker === 'A' ? 'hostA' : 'hostB',
                          cameraMotion: 'smooth',
                          pauseAfterMs: 320,
                        },
                      ],
                    }
                  : s,
              ),
            )
          }
          onDeleteBeat={(segId, beatId) =>
            setSegments((prev) =>
              prev.map((s) =>
                s.id === segId && s.beats.length > 1
                  ? { ...s, beats: s.beats.filter((b) => b.id !== beatId) }
                  : s,
              ),
            )
          }
          onLoadSampleStoryboard={() => {
            setIsPlaying(false);
            setActiveSegIdx(0);
            setActiveBeatIdx(0);
            setSegments(createStoryboardForShow(showId, lang));
          }}
          isPlaying={isPlaying}
          isSynthesizing={false}
          ttsModeLabel={ttsModeLabel}
          speechEnabled={speechEnabled}
          speechRate={speechRate}
          introChime={introChime}
          onPlayPause={handleTogglePlayPause}
          onPlayAndRecordFullShow={handlePlayAndRecordFullShow}
          onStop={() => {
            autoStopRecordOnEndRef.current = false;
            setIsPlaying(false);
            setIsVocalizing(false);
            setIsMouthSpeaking(false);
            audioStudioRuntime.stopAll();
            setActiveSegIdx(0);
            setActiveBeatIdx(0);
            setSpeechProgress01(0);
            triggerCamera(slotC ? 'panelWide' : 'wide', 'smooth');
          }}
          onToggleSpeech={() => setSpeechEnabled((v) => !v)}
          onSpeechRateChange={setSpeechRate}
          onToggleIntroChime={() => setIntroChime((v) => !v)}
          cameraShot={cameraShot}
          cameraMotion={cameraMotion}
          onSelectShot={(shot, motion) => {
            setCustomCameraPose(null);
            triggerCamera(shot, motion ?? cameraMotion);
          }}
          onSelectMotion={setCameraMotion}
          onResetCamera={() => {
            setCustomCameraPose(null);
            viewportRef.current?.resetCamera();
          }}
          overlay={overlay}
          onUpdateOverlay={(patch) => setOverlay((prev) => ({ ...prev, ...patch }))}
          isRecording={isRecording}
          recordingSec={recordingSec}
          recordWithMic={recordWithMic}
          onToggleRecordMic={() => setRecordWithMic((v) => !v)}
          onToggleRecording={handleToggleRecording}
          onTriggerBreak={handleTriggerManualBreak}
          onFetchRssNews={handleFetchRssNews}
          rssLoading={rssLoading}
          onEnterZen={() => {
            setActiveDrawer(null);
            setZenMode(true);
          }}
          onRunAudioMuxBenchmark={async () => {
            const res = await viewportRef.current?.runAudioMuxBenchmark();
            if (res) {
              notify(
                isAr
                  ? `اكتمل اختبار WebM (${res.audioTracks} مسار صوت · ${res.sizeKb} KB)`
                  : `Benchmark WebM ready (${res.audioTracks} audio track · ${res.sizeKb} KB)`,
              );
            }
            return res ?? null;
          }}
          onTestLocalAudioFile={handleImportLocalAudio}
          projects={workspace.projects}
          programs={workspace.programs}
          episodes={workspace.episodes}
          activeProjectId={activeProjectId}
          activeProgramId={activeProgramId}
          activeEpisodeId={activeEpisodeId}
          onSelectProject={setActiveProjectId}
          onSelectProgram={setActiveProgramId}
          onCreateProject={handleCreateProject}
          onDeleteProject={handleDeleteProject}
          onCreateProgram={handleCreateProgram}
          onCreateEpisode={handleCreateEpisode}
          onSaveCurrentToEpisode={handleSaveCurrentToEpisode}
          onLoadEpisode={handleLoadEpisode}
          onDeleteEpisode={handleDeleteEpisode}
          onUpdateEpisodeStatus={handleUpdateEpisodeStatus}
          productionMode={productionMode}
          onChangeProductionMode={setProductionMode}
          exportQuality={exportQuality}
          onChangeExportQuality={setExportQuality}
          ideaBrief={ideaBrief}
          onChangeIdeaBrief={setIdeaBrief}
          onGenerateScriptFromIdea={handleGenerateScriptFromIdea}
          onToggleSegmentApproval={handleToggleSegmentApproval}
          onToggleAllScriptApproval={handleToggleAllScriptApproval}
          onRunStandardAutoDirection={handleRunStandardAutoDirection}
          onUpdateSegmentMeta={(segId, patch) =>
            setSegments((prev) => prev.map((s) => (s.id === segId ? { ...s, ...patch } : s)))
          }
          cameraPresets={workspace.cameraPresets}
          onCaptureCustomCameraPreset={handleCaptureCustomCameraPreset}
          onApplyCustomCameraPreset={handleApplyCustomCameraPreset}
          onBindCameraPresetToBeat={handleBindCameraPresetToBeat}
          onDeleteCustomCameraPreset={handleDeleteCustomCameraPreset}
          graphicsCues={graphicsCues}
          previewCueId={previewCueId}
          onPreviewCue={setPreviewCueId}
          onAddGraphicCue={handleAddGraphicCue}
          onUpdateGraphicCue={handleUpdateGraphicCue}
          onDeleteGraphicCue={handleDeleteGraphicCue}
          audioMeta={audioMeta}
          onImportLocalAudio={handleImportLocalAudio}
          onUpdateAudioMeta={handleUpdateAudioMeta}
          onPlayImportedAudio={handlePlayImportedAudio}
          onStopImportedAudio={handleStopImportedAudio}
          creditSummary={creditSummary}
          creditIsLiveDb={creditIsLiveDb}
          operationCosts={operationCosts}
          creditTransactions={creditTransactions}
          creditReservations={creditReservations}
          onRefreshCredits={refreshCredits}
          onAdminLoadUsers={adminListUsersOverview}
          onAdminLoadAuditLogs={fetchAdminAuditLogs}
          onAdminAdjustCredits={adminAdjustCredits}
          onAdminUpdateLimits={adminUpdateUserLimits}
          onAdminUpdateRole={adminUpdateUserRole}
          onAdminUpsertCost={adminUpsertOperationCost}
          onNotify={notify}
          programProfiles={programProfiles}
          activeProgramProfileId={activeProgramProfileId}
          onApplyProgramProfile={handleApplyProgramProfile}
          onSaveCurrentAsProgramProfile={handleSaveCurrentAsProgramProfile}
          characterDnaA={characterDnaA}
          onChangeCharacterDnaA={setCharacterDnaA}
          directionMode={directionMode}
          onChangeDirectionMode={setDirectionMode}
          activePerfState={activePerfState}
          onChangePerfState={setActivePerfState}
          onAutoTagScript={handleAutoTagScript}
          ducking={ducking}
          onChangeDucking={setDucking}
          bgMusicAssetId={bgMusicAssetId}
          onSelectBgMusicAsset={handleSelectBgMusicAssetLive}
          bgMusicEnabled={bgMusicEnabled}
          onToggleBgMusic={handleToggleBgMusic}
          onStopAllMusic={handleStopAllMusic}
          bgMusicVolume={bgMusicVolume}
          onChangeBgMusicVolume={setBgMusicVolume}
          sfxVolume={sfxVolume}
          onChangeSfxVolume={setSfxVolume}
          customBgMusicClip={customBgMusicClip}
          onImportCustomBgMusic={(f) => {
            void handleImportCustomBgMusic(f);
          }}
          onSelectCustomBgMusicClip={handleSelectCustomBgMusicClip}
          hideLowerThirdDuringCaptions={hideLowerThirdDuringCaptions}
          onToggleHideLowerThirdDuringCaptions={setHideLowerThirdDuringCaptions}
          brandKits={brandKits}
          onChangeBrandKits={handleChangeBrandKits}
          onPreviewBrandAd={handlePreviewBrandAd}
          onScheduleBrandAds={handleScheduleBrandAds}
          episodeDurationSec={210}
          onSelectCameraLibraryShot={handleSelectCameraLibraryShot}
          spatialPlaceMode={spatialPlaceMode}
          spatialPlaceTargetId={spatialPlaceTargetId}
          onToggleSpatialPlace={(itemId) => {
            if (!itemId) {
              setSpatialPlaceMode(false);
              setSpatialPlaceTargetId(null);
            } else {
              setSpatialPlaceMode(true);
              setSpatialPlaceTargetId(itemId);
            }
          }}
          finalProductions={finalProductions}
          activeDemoId={activeDemoId}
          demoVaultMeta={demoVaultMeta}
          demoRenderQueue={demoRenderQueue}
          onWatchDemoLive={handleWatchDemoLive}
          onLoadProductionForReview={handleLoadProductionForReview}
          onUpdateProductionInline={handleUpdateProductionInline}
          onAddCurrentStudioToFinalProductions={handleAddCurrentStudioToFinalProductions}
          onSaveStageEditsBackToProduction={handleSaveStageEditsBackToProduction}
          onDeleteCustomProduction={(id) => {
            void handleDeleteCustomProduction(id);
          }}
          onResetStarterProductions={handleResetStarterProductions}
          onRenderDemoToVault={(demo) => {
            setActiveDrawer(null);
            void handleRenderDemoToVault(demo);
          }}
          onRenderAllDemosSequentially={() => {
            void handleRenderAllDemosSequentially();
          }}
          onCancelDemoQueue={handleCancelDemoQueue}
          onDeleteDemoFromVault={(id) => {
            void handleDeleteDemoFromVault(id);
          }}
        />
      )}

      {/* Zen Mode exit chip */}
      {zenMode && (
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className="fixed top-3.5 right-3.5 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#07101d]/88 backdrop-blur-md border border-slate-600 text-xs font-bold text-white hover:bg-slate-800 shadow-lg"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>{isAr ? 'إظهار الأدوات' : 'Show Rails'}</span>
        </button>
      )}

      {/* Minimal Toast */}
      {toastMsg && (
        <div className="pointer-events-none fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#071120]/95 border border-amber-400/75 text-xs font-bold text-slate-100 shadow-2xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
