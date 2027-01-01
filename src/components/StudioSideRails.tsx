import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Coins,
  Download,
  Eye,
  EyeOff,
  Film,
  FlaskConical,
  FolderKanban,
  ImagePlus,
  Layers,
  LogIn,
  LogOut,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Fingerprint,
  AudioLines,
  Megaphone,
  Crosshair,
  Copy,
} from 'lucide-react';
import { AudioStudioDrawer } from './AudioStudioDrawer';
import { BrandKitsDrawer } from './BrandKitsDrawer';
import { IdentityBehaviorDrawer } from './IdentityBehaviorDrawer';
import {
  CAMERA_CATEGORIES,
  CAMERA_LIBRARY_SHOTS,
  type CameraCategoryId,
  type CameraDirectionMode,
  type CameraLibraryShot,
} from '../studio/cameraLibrary';
import type { CharacterDnaProfile, PerformanceStateId } from '../studio/characterDna';
import type { DuckingConfig } from '../studio/audioStudio';
import type {
  AdTemplateId,
  AdvertiserBrandKit,
  ScheduledAdAppearance,
} from '../studio/advertiserBrandKits';
import type { ProgramIdentityProfile } from '../studio/programIdentity';
import type {
  ActiveDrawerId,
  ActiveStudioSetId,
  AdminUserOverview,
  AnchorSlot,
  AnchorSlotConfig,
  AudioTrackConfig,
  AuditLogItem,
  BreakBumperType,
  BroadcastOverlayState,
  BroadcastSegment,
  CameraMotionId,
  CameraShotId,
  ChairStyleSwapId,
  CharacterCandidateId,
  ComparisonCameraFocus,
  CreditReservationItem,
  CreditSummary,
  CreditTransactionItem,
  CustomCameraPreset,
  DecorAddKind,
  DecorElementKey,
  DecorPlacementZone,
  DeskFinishId,
  DeskShapeSwapId,
  DialogueBeat,
  EpisodeRecord,
  ExportQuality,
  FloorFinishId,
  GraphicCue,
  LightingMoodId,
  OperationCostDef,
  ProductionMode,
  ShowProgramRecord,
  ShowTheme,
  ShowThemeId,
  StudioConceptPreviewId,
  StudioDecorItem,
  StudioDecorPreset,
  StudioDecorState,
  StudioProjectRecord,
  StudioSnapshotItem,
  StudioSpaceMode,
  UserAccountStatus,
  UserRole,
  WallToneId,
} from '../types/studio';
import {
  LanguageToggle,
  ThemeSwitcher,
  type LangId,
  type ThemeId,
} from './ThemeSystem';
import {
  BREAK_BUMPER_PRESETS,
  CAMERA_MOTIONS,
  CAMERA_SHOTS,
  SHOW_THEMES,
  STUDIO_CONCEPT_PREVIEWS,
  STUDIO_LAYOUT_META,
} from '../studio/showCatalog';
import {
  CHAIR_STYLE_OPTIONS,
  DESK_FINISH_OPTIONS,
  DESK_SHAPE_OPTIONS,
  FLOOR_FINISH_OPTIONS,
  LIGHTING_MOOD_OPTIONS,
  WALL_TONE_OPTIONS,
  getAllowedZonesForKind,
  getDecorAddMeta,
  getVisibleElementControlsForSet,
  resolveDecorPlacement,
  type ResolvedPlacement,
} from '../studio/decorCatalog';
import {
  CHARACTER_CANDIDATE_REPORTS,
  OTHER_EVALUATED_PIPELINES,
} from '../studio/characterComparisonData';
import { ANCHOR_PERSONAS, getAnchorPersona } from '../studio/anchorCatalog';
import { loadCutoutDataUrl } from '../studio/imageCutout';
import {
  COMPONENT_CATEGORIES,
  type ComponentCategory,
  type StudioComponentDef,
} from '../studio/componentLibrary';
import type { AuthSnapshot } from '../lib/authService';
import { StudioDocsDrawer } from './StudioDocsDrawer';
import { ProjectsDrawer } from './ProjectsDrawer';
import { ProductionEngineDrawer } from './ProductionEngineDrawer';
import { AdminDrawer, CreditsDrawer } from './CreditsAdminDrawer';
import {
  DemoProductionsDrawer,
  type DemoRenderQueueState,
} from './DemoProductionsDrawer';
import type { DemoProductionSpec, StoredDemoVideoMeta } from '../studio/demoProductions';
import type { AudioMuxBenchmarkResult } from './BroadcastViewport';
import { broadcastAudio } from '../studio/audioEngine';

export interface StudioSideRailsProps {
  lang: LangId;
  theme: ThemeId;
  onToggleLang: () => void;
  onSelectTheme: (t: ThemeId) => void;
  activeDrawer: ActiveDrawerId;
  onToggleDrawer: (d: Exclude<ActiveDrawerId, null>) => void;
  onCloseDrawer: () => void;
  show: ShowTheme;
  onSelectShow: (id: ShowThemeId) => void;
  studioPreview: StudioConceptPreviewId;
  onSelectStudioPreview: (id: StudioConceptPreviewId) => void;
  decorState: StudioDecorState;
  decorPresets: StudioDecorPreset[];
  activePresetId: string | null;
  snapshots: StudioSnapshotItem[];
  onCaptureSnapshot: (label?: string) => void;
  onClearSnapshots: () => void;
  onSaveDecorPreset: (name: string) => void;
  onUpdateDecorPreset: (presetId: string) => void;
  onLoadDecorPreset: (presetId: string) => void;
  onDeleteDecorPreset: (presetId: string) => void;
  onToggleDecorElement: (key: DecorElementKey, visible: boolean) => void;
  onShowAllDecorElements: () => void;
  onAddDecorItem: (
    kind: DecorAddKind,
    zone: DecorPlacementZone,
    brandVariant?: '4b' | 'lambada' | 'noub',
    componentId?: string,
  ) => void;
  onUpdateDecorItemZone: (id: string, zone: DecorPlacementZone) => void;
  onUpdateDecorItem: (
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
  ) => void;
  onRemoveDecorItem: (id: string) => void;
  onUpdateDecorSwaps: (patch: Partial<StudioDecorState['swaps']>) => void;
  onChangeSpaceMode: (mode: StudioSpaceMode) => void;
  componentLibrary: StudioComponentDef[];
  authSnapshot: AuthSnapshot;
  onSignInEmail: (params: { email: string; password: string }) => Promise<{ error: string | null }>;
  onSignUpEmail: (params: {
    email: string;
    password: string;
    fullName?: string;
  }) => Promise<{ error: string | null; needsEmailConfirm: boolean }>;
  onSignOut: () => void;
  onResetDecor: () => void;
  comparisonMode: boolean;
  comparisonFocus: ComparisonCameraFocus;
  comparisonSpeaking: 'all' | CharacterCandidateId | null;
  onToggleComparisonMode: () => void;
  onChangeComparisonFocus: (focus: ComparisonCameraFocus) => void;
  onRunComparisonSpeech: (target: 'all' | CharacterCandidateId) => void;
  onStopComparisonSpeech: () => void;
  reelsSafeGuide: boolean;
  onToggleReelsSafeGuide: () => void;
  slotA: AnchorSlotConfig;
  slotB: AnchorSlotConfig;
  editingSlot: AnchorSlot;
  onEditingSlotChange: (slot: AnchorSlot) => void;
  onUpdateSlot: (slot: AnchorSlot, patch: Partial<AnchorSlotConfig>) => void;
  onPreviewVoice: (personaId: string) => void;
  previewingVoiceId: string | null;
  segments: BroadcastSegment[];
  activeSegIdx: number;
  activeBeatIdx: number;
  onSelectBeat: (segIdx: number, beatIdx: number, autoPlay: boolean) => void;
  onUpdateSegment: (segId: string, patch: Partial<Pick<BroadcastSegment, 'headline' | 'subhead'>>) => void;
  onAddSegment: () => void;
  onDeleteSegment: (segId: string) => void;
  onMoveSegment: (segIdx: number, dir: -1 | 1) => void;
  onUpdateBeat: (segId: string, beatId: string, patch: Partial<DialogueBeat>) => void;
  onAddBeat: (segId: string, speaker: AnchorSlot) => void;
  onDeleteBeat: (segId: string, beatId: string) => void;
  onLoadSampleStoryboard: () => void;
  isPlaying: boolean;
  isSynthesizing: boolean;
  ttsModeLabel: string | null;
  speechEnabled: boolean;
  speechRate: number;
  introChime: boolean;
  onPlayPause: () => void;
  onPlayAndRecordFullShow: () => void;
  onStop: () => void;
  onToggleSpeech: () => void;
  onSpeechRateChange: (r: number) => void;
  onToggleIntroChime: () => void;
  cameraShot: CameraShotId;
  cameraMotion: CameraMotionId;
  onSelectShot: (shot: CameraShotId, motion?: CameraMotionId) => void;
  onSelectMotion: (motion: CameraMotionId) => void;
  onResetCamera: () => void;
  overlay: BroadcastOverlayState;
  onUpdateOverlay: (patch: Partial<BroadcastOverlayState>) => void;
  isRecording: boolean;
  recordingSec: number;
  recordWithMic: boolean;
  onToggleRecordMic: () => void;
  onToggleRecording: () => void;
  onTriggerBreak: (type: BreakBumperType) => void;
  onFetchRssNews: () => void;
  rssLoading: boolean;
  onEnterZen: () => void;
  onRunAudioMuxBenchmark: () => Promise<AudioMuxBenchmarkResult | null>;
  onTestLocalAudioFile: (file: File) => Promise<void>;
  // Phase 4: Projects / Programs / Episodes
  projects: StudioProjectRecord[];
  programs: ShowProgramRecord[];
  episodes: EpisodeRecord[];
  activeProjectId: string | null;
  activeProgramId: string | null;
  activeEpisodeId: string | null;
  onSelectProject: (id: string | null) => void;
  onSelectProgram: (id: string | null) => void;
  onCreateProject: (input: { name: string; description: string; clientName: string }) => void;
  onDeleteProject: (id: string) => void;
  onCreateProgram: (input: {
    studioProjectId: string;
    title: string;
    formatType: ShowProgramRecord['formatType'];
  }) => void;
  onCreateEpisode: (input: {
    studioProjectId: string;
    programId: string;
    title: string;
    projectType: EpisodeRecord['projectType'];
  }) => void;
  onSaveCurrentToEpisode: (episodeId?: string, titleOverride?: string) => void;
  onLoadEpisode: (episodeId: string) => void;
  onDeleteEpisode: (episodeId: string) => void;
  onUpdateEpisodeStatus: (episodeId: string, status: EpisodeRecord['status']) => void;
  // Phase 4: Production & Direction Engine
  productionMode: ProductionMode;
  onChangeProductionMode: (mode: ProductionMode) => void;
  exportQuality: ExportQuality;
  onChangeExportQuality: (q: ExportQuality) => void;
  ideaBrief: string;
  onChangeIdeaBrief: (text: string) => void;
  onGenerateScriptFromIdea: (forceReplaceApproved?: boolean) => boolean;
  onToggleSegmentApproval: (segId: string) => void;
  onToggleAllScriptApproval: (approved: boolean) => void;
  onRunStandardAutoDirection: () => void;
  onUpdateSegmentMeta: (
    segId: string,
    patch: Partial<Pick<BroadcastSegment, 'headline' | 'subhead' | 'transitionType' | 'lightingMoodOverride'>>,
  ) => void;
  cameraPresets: CustomCameraPreset[];
  onCaptureCustomCameraPreset: (name: string) => void;
  onApplyCustomCameraPreset: (preset: CustomCameraPreset) => void;
  onBindCameraPresetToBeat: (preset: CustomCameraPreset, segId: string, beatId: string) => void;
  onDeleteCustomCameraPreset: (presetId: string) => void;
  graphicsCues: GraphicCue[];
  previewCueId: string | null;
  onPreviewCue: (cueId: string | null) => void;
  onAddGraphicCue: (cue: Omit<GraphicCue, 'id'>) => void;
  onUpdateGraphicCue: (id: string, patch: Partial<GraphicCue>) => void;
  onDeleteGraphicCue: (id: string) => void;
  audioMeta: AudioTrackConfig | null;
  onImportLocalAudio: (file: File) => Promise<void>;
  onUpdateAudioMeta: (patch: Partial<AudioTrackConfig>) => void;
  onPlayImportedAudio: () => Promise<void>;
  onStopImportedAudio: () => void;
  // Phase 4: Credits & Admin
  creditSummary: CreditSummary;
  creditIsLiveDb: boolean;
  operationCosts: OperationCostDef[];
  creditTransactions: CreditTransactionItem[];
  creditReservations: CreditReservationItem[];
  onRefreshCredits: () => void;
  onAdminLoadUsers: () => Promise<{ users: AdminUserOverview[]; error: string | null }>;
  onAdminLoadAuditLogs: () => Promise<AuditLogItem[]>;
  onAdminAdjustCredits: (params: {
    targetUserId: string;
    delta: number;
    reason: string;
  }) => Promise<{ error: string | null }>;
  onAdminUpdateLimits: (params: {
    targetUserId: string;
    dailyLimit: number | null;
    weeklyLimit: number | null;
    monthlyLimit: number | null;
    lowBalanceThreshold: number;
    isFrozen: boolean;
  }) => Promise<{ error: string | null }>;
  onAdminUpdateRole: (params: {
    targetUserId: string;
    role: UserRole;
    status: UserAccountStatus;
  }) => Promise<{ error: string | null }>;
  onAdminUpsertCost: (params: {
    operationKey: string;
    creditsPerUnit: number;
    isBillable: boolean;
    isActive: boolean;
  }) => Promise<{ error: string | null }>;
  onNotify: (msg: string) => void;
  // Memo 1 & Memo 2: Identity DNA, Audio Studio, Brand Kits, 30-Shot Camera & Spatial Placement
  programProfiles?: ProgramIdentityProfile[];
  activeProgramProfileId?: string;
  onApplyProgramProfile?: (profile: ProgramIdentityProfile, epTitle: string) => void;
  onSaveCurrentAsProgramProfile?: (nameAr: string) => void;
  characterDnaA?: CharacterDnaProfile;
  onChangeCharacterDnaA?: (next: CharacterDnaProfile) => void;
  directionMode?: CameraDirectionMode;
  onChangeDirectionMode?: (mode: CameraDirectionMode) => void;
  activePerfState?: PerformanceStateId;
  onChangePerfState?: (state: PerformanceStateId) => void;
  onAutoTagScript?: () => { taggedCount: number };
  ducking?: DuckingConfig;
  onChangeDucking?: (next: DuckingConfig) => void;
  bgMusicAssetId?: string;
  onSelectBgMusicAsset?: (assetId: string) => void;
  bgMusicEnabled?: boolean;
  onToggleBgMusic?: (enabled: boolean) => void;
  onStopAllMusic?: () => void;
  bgMusicVolume?: number;
  onChangeBgMusicVolume?: (vol: number) => void;
  sfxVolume?: number;
  onChangeSfxVolume?: (vol: number) => void;
  customBgMusicClip?: { id: string; name: string } | null;
  onImportCustomBgMusic?: (file: File) => void;
  onSelectCustomBgMusicClip?: (clip: { id: string; name: string } | null) => void;
  hideLowerThirdDuringCaptions?: boolean;
  onToggleHideLowerThirdDuringCaptions?: (hide: boolean) => void;
  brandKits?: AdvertiserBrandKit[];
  onChangeBrandKits?: (next: AdvertiserBrandKit[]) => void;
  onPreviewBrandAd?: (kit: AdvertiserBrandKit, templateId: AdTemplateId) => void;
  onScheduleBrandAds?: (ads: ScheduledAdAppearance[]) => void;
  episodeDurationSec?: number;
  onSelectCameraLibraryShot?: (shot: CameraLibraryShot) => void;
  spatialPlaceMode?: boolean;
  spatialPlaceTargetId?: string | null;
  onToggleSpatialPlace?: (itemId: string | null) => void;
  // Final Productions Hub + Persistent Video Vault
  finalProductions?: DemoProductionSpec[];
  activeDemoId?: string | null;
  demoVaultMeta?: Record<string, StoredDemoVideoMeta>;
  demoRenderQueue?: DemoRenderQueueState;
  onWatchDemoLive?: (demo: DemoProductionSpec) => void;
  onLoadProductionForReview?: (demo: DemoProductionSpec, targetDrawer?: ActiveDrawerId | null) => void;
  onUpdateProductionInline?: (prodId: string, patch: Partial<DemoProductionSpec>) => void;
  onAddCurrentStudioToFinalProductions?: (customTitle?: string) => void;
  onSaveStageEditsBackToProduction?: (prodId: string) => void;
  onDeleteCustomProduction?: (prodId: string) => void;
  onResetStarterProductions?: () => void;
  onRenderDemoToVault?: (demo: DemoProductionSpec) => void;
  onRenderAllDemosSequentially?: () => void;
  onCancelDemoQueue?: () => void;
  onDeleteDemoFromVault?: (demoId: string) => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface RailButtonProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  accentHex: string;
  danger?: boolean;
  emerald?: boolean;
  side: 'left' | 'right';
  onClick: () => void;
}

const RailButton: React.FC<RailButtonProps> = ({
  icon,
  label,
  active = false,
  accentHex,
  danger = false,
  emerald = false,
  side,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={`group relative w-11 h-11 rounded-full flex items-center justify-center border backdrop-blur-md transition-all duration-150 shadow-lg hover:scale-105 active:scale-95 ${
      danger
        ? 'bg-red-600/95 border-red-300 text-white animate-pulse'
        : emerald
          ? 'bg-emerald-500/95 border-emerald-200 text-slate-950'
          : active
            ? 'text-slate-950 border-white/60'
            : 'bg-[#071120]/78 border-slate-600/70 text-slate-100 hover:bg-[#0d1d34]/92'
    }`}
    style={active && !danger && !emerald ? { backgroundColor: accentHex } : undefined}
  >
    {icon}
    <span
      className={`pointer-events-none absolute top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-[#060f1c]/95 border border-slate-700 text-[11px] font-bold text-slate-100 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xl ${
        side === 'right' ? 'right-13' : 'left-13'
      }`}
    >
      {label}
    </span>
  </button>
);

export const StudioSideRails: React.FC<StudioSideRailsProps> = (props) => {
  const {
    lang,
    theme,
    onToggleLang,
    onSelectTheme,
    activeDrawer,
    onToggleDrawer,
    onCloseDrawer,
    show,
    onSelectShow,
    studioPreview,
    onSelectStudioPreview,
    decorState,
    decorPresets,
    activePresetId,
    snapshots,
    onCaptureSnapshot,
    onClearSnapshots,
    onSaveDecorPreset,
    onUpdateDecorPreset,
    onLoadDecorPreset,
    onDeleteDecorPreset,
    onToggleDecorElement,
    onShowAllDecorElements,
    onAddDecorItem,
    onUpdateDecorItemZone,
    onUpdateDecorItem,
    onRemoveDecorItem,
    onUpdateDecorSwaps,
    onChangeSpaceMode,
    componentLibrary,
    authSnapshot,
    onSignInEmail,
    onSignUpEmail,
    onSignOut,
    onResetDecor,
    comparisonMode,
    comparisonFocus,
    comparisonSpeaking,
    onToggleComparisonMode,
    onChangeComparisonFocus,
    onRunComparisonSpeech,
    onStopComparisonSpeech,
    reelsSafeGuide,
    onToggleReelsSafeGuide,
    slotA,
    slotB,
    editingSlot,
    onEditingSlotChange,
    onUpdateSlot,
    onPreviewVoice,
    previewingVoiceId,
    segments,
    activeSegIdx,
    activeBeatIdx,
    onSelectBeat,
    onUpdateSegment,
    onAddSegment,
    onDeleteSegment,
    onMoveSegment,
    onUpdateBeat,
    onAddBeat,
    onDeleteBeat,
    onLoadSampleStoryboard,
    isPlaying,
    ttsModeLabel,
    speechEnabled,
    speechRate,
    introChime,
    onPlayPause,
    onPlayAndRecordFullShow,
    onStop,
    onToggleSpeech,
    onSpeechRateChange,
    onToggleIntroChime,
    cameraShot,
    cameraMotion,
    onSelectShot,
    onSelectMotion,
    onResetCamera,
    overlay,
    onUpdateOverlay,
    isRecording,
    recordingSec,
    recordWithMic,
    onToggleRecordMic,
    onToggleRecording,
    onTriggerBreak,
    onFetchRssNews,
    rssLoading,
    onEnterZen,
    onRunAudioMuxBenchmark,
    onTestLocalAudioFile,
  } = props;

  const isAr = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const [expandedSegId, setExpandedSegId] = useState<string | null>(null);
  const [sponsorCutoutPreview, setSponsorCutoutPreview] = useState<string | null>(null);
  const [muxRunning, setMuxRunning] = useState(false);
  const [muxResult, setMuxResult] = useState<AudioMuxBenchmarkResult | null>(null);
  const [speechTestLog, setSpeechTestLog] = useState<string | null>(null);
  const [audioCaps, setAudioCaps] = useState(() => broadcastAudio.inspectCapabilities());
  const [studioTab, setStudioTab] = useState<'layouts' | 'elements' | 'add' | 'furniture'>('layouts');
  const [selectedAddKind, setSelectedAddKind] = useState<DecorAddKind>('ad_banner');
  const [selectedAddComponentId, setSelectedAddComponentId] = useState<string | undefined>('banner_standee');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'all' | ComponentCategory>('all');
  const [selectedAddZone, setSelectedAddZone] = useState<DecorPlacementZone>('right_front');
  const [selectedBannerBrand, setSelectedBannerBrand] = useState<'4b' | 'lambada' | 'noub'>('noub');
  const [presetNameInput, setPresetNameInput] = useState('');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const filteredComponents =
    selectedCategoryFilter === 'all'
      ? componentLibrary
      : componentLibrary.filter((c) => c.category === selectedCategoryFilter);

  const activeSetId: ActiveStudioSetId =
    studioPreview !== 'none' ? studioPreview : show.layoutId;
  const activeSetPresets = decorPresets.filter((p) => p.setId === activeSetId);

  useEffect(() => {
    if (activeDrawer === 'director') {
      setAudioCaps(broadcastAudio.inspectCapabilities());
    }
  }, [activeDrawer]);

  useEffect(() => {
    return () => {
      if (muxResult?.blobUrl) URL.revokeObjectURL(muxResult.blobUrl);
    };
  }, [muxResult?.blobUrl]);

  useEffect(() => {
    let alive = true;
    loadCutoutDataUrl(overlay.sponsorLogoUrl, 'chroma-logo').then((url) => {
      if (alive) setSponsorCutoutPreview(url);
    });
    return () => {
      alive = false;
    };
  }, [overlay.sponsorLogoUrl]);

  const activeSeg = segments[activeSegIdx];
  const openSegId = expandedSegId ?? activeSeg?.id ?? segments[0]?.id ?? null;

  const currentSlot = editingSlot === 'A' ? slotA : slotB;
  const hostAPersona = getAnchorPersona(slotA.personaId);
  const hostBPersona = getAnchorPersona(slotB.personaId);

  const [camLibCat, setCamLibCat] = useState<CameraCategoryId | 'all'>('all');
  const drawerSide: 'left' | 'right' =
    activeDrawer === 'director' ||
    activeDrawer === 'audio' ||
    activeDrawer === 'ads' ||
    activeDrawer === 'sponsor' ||
    activeDrawer === 'credits' ||
    activeDrawer === 'admin'
      ? 'left'
      : 'right';

  const canSeeAdmin =
    !authSnapshot.configured ||
    authSnapshot.profile?.role === 'owner' ||
    authSnapshot.profile?.role === 'admin';

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateOverlay({ sponsorLogoUrl: reader.result, showSponsor: true });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <>
      {/* RIGHT FLOATING CIRCULAR ICON RAIL */}
      <aside
        aria-label={isAr ? 'أدوات الاستوديو' : 'Studio Tools'}
        className="fixed right-3 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-2.5"
      >
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'demos'}
          label={isAr ? 'الأعمال النهائية والإخراج' : 'Final Productions & Export'}
          icon={<Clapperboard className="w-5 h-5" />}
          onClick={() => onToggleDrawer('demos')}
        />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'projects'}
          label={isAr ? 'المشاريع والحلقات' : 'Projects & Episodes'}
          icon={<FolderKanban className="w-5 h-5" />}
          onClick={() => onToggleDrawer('projects')}
        />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'production'}
          label={isAr ? 'محرك الإنتاج والإخراج' : 'Production & Direction'}
          icon={<Wand2 className="w-5 h-5" />}
          onClick={() => onToggleDrawer('production')}
        />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'script'}
          label={isAr ? 'مانشيتات والحوار' : 'Storyboard & Script'}
          icon={<Film className="w-5 h-5" />}
          onClick={() => onToggleDrawer('script')}
        />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'studio'}
          label={isAr ? 'الاستوديوهات والديكور' : 'Studios & Decor'}
          icon={<Layers className="w-5 h-5" />}
          onClick={() => onToggleDrawer('studio')}
        />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'anchors'}
          label={isAr ? 'المذيعون (12 شخصية)' : 'Anchors (12 Models)'}
          icon={<Users className="w-5 h-5" />}
          onClick={() => onToggleDrawer('anchors')}
        />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'identity'}
          label={isAr ? 'هوية البرنامج و DNA' : 'Program DNA'}
          icon={<Fingerprint className="w-5 h-5" />}
          onClick={() => onToggleDrawer('identity')}
        />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          active={activeDrawer === 'docs'}
          label={isAr ? 'الدليل والمساعدة' : 'Docs & Help'}
          icon={<BookOpen className="w-4 h-4" />}
          onClick={() => onToggleDrawer('docs')}
        />
        <div className="w-6 h-px bg-slate-600/50 my-0.5" />
        <RailButton
          side="right"
          accentHex={show.accentHex}
          label={isAr ? 'ملء الشاشة' : 'Zen Studio View'}
          icon={<EyeOff className="w-4 h-4" />}
          onClick={onEnterZen}
        />
      </aside>

      {/* LEFT FLOATING CIRCULAR ICON RAIL */}
      <aside
        aria-label={isAr ? 'الإخراج والتسجيل' : 'Directing & Recording'}
        className="fixed left-3 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-2.5"
      >
        <RailButton
          side="left"
          accentHex={show.accentHex}
          active={activeDrawer === 'director'}
          label={isAr ? 'الكاميرا والإخراج' : 'Camera & Directing'}
          icon={<Camera className="w-5 h-5" />}
          onClick={() => onToggleDrawer('director')}
        />
        <RailButton
          side="left"
          accentHex={show.accentHex}
          active={activeDrawer === 'audio'}
          label={isAr ? 'استوديو الصوت والموسيقى' : 'Audio Studio'}
          icon={<AudioLines className="w-5 h-5" />}
          onClick={() => onToggleDrawer('audio')}
        />
        <RailButton
          side="left"
          accentHex={show.accentHex}
          active={activeDrawer === 'ads'}
          label={isAr ? 'ملفات المعلنين والإعلانات' : 'Brand Kits & Ads'}
          icon={<Megaphone className="w-5 h-5" />}
          onClick={() => onToggleDrawer('ads')}
        />
        <RailButton
          side="left"
          accentHex={show.accentHex}
          active={activeDrawer === 'sponsor'}
          label={isAr ? 'الشاشة والشعارات' : 'Overlays & Logos'}
          icon={<Sparkles className="w-5 h-5" />}
          onClick={() => onToggleDrawer('sponsor')}
        />
        <RailButton
          side="left"
          accentHex={show.accentHex}
          active={activeDrawer === 'credits'}
          label={isAr ? 'النقاط والاستهلاك' : 'Credits & Usage'}
          icon={<Coins className="w-5 h-5" />}
          onClick={() => onToggleDrawer('credits')}
        />
        {canSeeAdmin && (
          <RailButton
            side="left"
            accentHex={show.accentHex}
            active={activeDrawer === 'admin'}
            label={isAr ? 'إدارة المنصة' : 'Admin Console'}
            icon={<Shield className="w-5 h-5" />}
            onClick={() => onToggleDrawer('admin')}
          />
        )}
        <div className="w-6 h-px bg-slate-600/50 my-0.5" />
        <RailButton
          side="left"
          accentHex={show.accentHex}
          emerald={isPlaying}
          label={isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'تشغيل الحلقة' : 'Play Show'}
          icon={isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ms-0.5" />}
          onClick={onPlayPause}
        />
        <RailButton
          side="left"
          accentHex={show.accentHex}
          danger={isRecording}
          label={
            isRecording
              ? `${isAr ? 'إيقاف التسجيل' : 'Stop Rec'} (${formatTimer(recordingSec)})`
              : isAr
                ? 'تسجيل فيديو بالصوت'
                : 'Record Video + Audio'
          }
          icon={isRecording ? <Square className="w-4 h-4 fill-current" /> : <Video className="w-5 h-5" />}
          onClick={onToggleRecording}
        />
        <div className="w-6 h-px bg-slate-600/50 my-0.5" />
        <LanguageToggle
          lang={lang}
          onToggle={onToggleLang}
          className="w-10 h-10 rounded-full bg-[#071120]/80 border-slate-600/70 text-slate-100"
        />
        <ThemeSwitcher
          theme={theme}
          lang={lang}
          onSelectTheme={onSelectTheme}
          className="w-10 h-10 rounded-full"
        />
      </aside>

      {/* FLOATING RECORDING INDICATOR CHIP (top-center when active) */}
      {isRecording && (
        <div className="fixed top-3.5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-600/95 text-white text-xs font-extrabold shadow-xl">
          <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
          <span>{isAr ? 'جارٍ التسجيل' : 'REC'}</span>
          <span className="tabular-nums">{formatTimer(recordingSec)}</span>
        </div>
      )}

      {/* COLLAPSIBLE FROSTED OVERLAY SIDE DRAWER (Never shrinks 3D canvas!) */}
      {activeDrawer && (
        <section
          dir={isAr ? 'rtl' : 'ltr'}
          className={`fixed top-3 bottom-12 z-40 w-[min(410px,calc(100vw-84px))] rounded-2xl bg-[#071120]/92 backdrop-blur-xl border border-slate-700/80 shadow-2xl flex flex-col overflow-hidden ${
            drawerSide === 'right' ? 'right-16' : 'left-16'
          }`}
        >
          {/* Drawer Header */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-700/80 bg-[#0a172b]/85">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-6 rounded-full shrink-0"
                style={{ backgroundColor: show.accentHex }}
              />
              <h2 className="text-sm font-extrabold text-white truncate">
                {activeDrawer === 'demos' && (isAr ? 'الأعمال النهائية ومنطقة الإخراج' : 'Final Productions & Export Hub')}
                {activeDrawer === 'projects' && (isAr ? 'المشاريع والبرامج والحلقات' : 'Projects, Programs & Episodes')}
                {activeDrawer === 'production' && (isAr ? 'محرك الإنتاج والإخراج' : 'Production & Direction Engine')}
                {activeDrawer === 'identity' && (isAr ? 'هوية البرنامج و DNA الشخصية' : 'Program Identity & Character DNA')}
                {activeDrawer === 'script' && (isAr ? 'مانشيتات والحوار' : 'Storyboard & Script')}
                {activeDrawer === 'studio' && (isAr ? 'الاستوديوهات والديكور' : 'Studios & Decor')}
                {activeDrawer === 'anchors' && (isAr ? 'المذيعون' : 'Anchors')}
                {activeDrawer === 'director' && (isAr ? 'الكاميرا والصوت والإخراج' : 'Camera, Audio & Directing')}
                {activeDrawer === 'audio' && (isAr ? 'استوديو الصوت والموسيقى' : 'Audio Studio')}
                {activeDrawer === 'ads' && (isAr ? 'ملفات المعلنين (Brand Kits)' : 'Advertiser Brand Kits')}
                {activeDrawer === 'sponsor' && (isAr ? 'الشاشة والشعارات' : 'Overlays & Brand Samples')}
                {activeDrawer === 'credits' && (isAr ? 'رصيد النقاط والاستهلاك' : 'Credits & Usage Policy')}
                {activeDrawer === 'admin' && (isAr ? 'إدارة المنصة والصلاحيات' : 'Platform Admin & RBAC')}
                {activeDrawer === 'docs' && (isAr ? 'دليل NOUB Studio' : 'NOUB Studio Guide')}
              </h2>
            </div>
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Scroll Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
            {/* ================= TAB: STORYBOARD SEGMENTS & BEATS ================= */}
            {activeDrawer === 'script' && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onPlayAndRecordFullShow}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold shadow"
                  >
                    <Clapperboard className="w-4 h-4" />
                    <span>{isAr ? 'تشغيل وتسجيل البرنامج' : 'Play & Record Show'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onPlayPause}
                    className="px-3 py-2 rounded-xl text-xs font-extrabold text-slate-950 flex items-center gap-1"
                    style={{ backgroundColor: show.accentHex }}
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStop}
                    title={isAr ? 'إيقاف وإعادة للبداية' : 'Stop & Reset'}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Browser Voice Status Line */}
                <div className="flex items-center justify-between text-[11px] text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="truncate">
                    {ttsModeLabel || (isAr ? 'صوت المتصفح المجاني جاهز للبث' : 'Free browser speech ready')}
                  </span>
                  <button
                    type="button"
                    onClick={onLoadSampleStoryboard}
                    className="text-amber-300 hover:text-amber-200 font-bold shrink-0"
                  >
                    {isAr ? 'استعادة نموذج' : 'Reset Demo'}
                  </button>
                </div>

                {/* Segment Cards */}
                <div className="space-y-2.5">
                  {segments.map((seg, segIdx) => {
                    const isOpen = openSegId === seg.id;
                    const isSegLive = isPlaying && segIdx === activeSegIdx;
                    return (
                      <div
                        key={seg.id}
                        className={`rounded-xl border transition-colors ${
                          isSegLive
                            ? 'border-amber-400/90 bg-slate-900/95'
                            : 'border-slate-700/80 bg-slate-900/65'
                        }`}
                      >
                        {/* Segment Header */}
                        <div className="flex items-center gap-1.5 px-2.5 py-2 border-b border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => setExpandedSegId(isOpen ? '__none__' : seg.id)}
                            className="flex-1 text-start min-w-0 flex items-center gap-2"
                          >
                            <span
                              className="w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 text-slate-950"
                              style={{ backgroundColor: isSegLive ? '#22C55E' : show.accentHex }}
                            >
                              {segIdx + 1}
                            </span>
                            <span className="text-xs font-extrabold text-white truncate">
                              {seg.headline || (isAr ? 'مانشيت جديد' : 'New Headline')}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={segIdx === 0}
                            onClick={() => onMoveSegment(segIdx, -1)}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={segIdx === segments.length - 1}
                            onClick={() => onMoveSegment(segIdx, 1)}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          {segments.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteSegment(seg.id)}
                              className="p-1 text-slate-400 hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {isOpen && (
                          <div className="p-2.5 space-y-2.5">
                            <div className="grid grid-cols-1 gap-1.5">
                              <input
                                type="text"
                                value={seg.headline}
                                onChange={(e) => onUpdateSegment(seg.id, { headline: e.target.value })}
                                placeholder={isAr ? 'عنوان المانشيت (يظهر في الشريط السفلي)' : 'Headline (auto lower-third)'}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-xs font-bold text-white"
                              />
                              <input
                                type="text"
                                value={seg.subhead}
                                onChange={(e) => onUpdateSegment(seg.id, { subhead: e.target.value })}
                                placeholder={isAr ? 'عنوان فرعي للفقرة' : 'Segment subhead'}
                                className="w-full px-2.5 py-1 rounded-lg bg-[#050d18] border border-slate-800 text-[11px] text-slate-300"
                              />
                            </div>

                            {/* Nested Dialogue Beats */}
                            <div className="space-y-2">
                              {seg.beats.map((beat, beatIdx) => {
                                const beatLive = isPlaying && segIdx === activeSegIdx && beatIdx === activeBeatIdx;
                                const isA = beat.speaker === 'A';
                                return (
                                  <div
                                    key={beat.id}
                                    className={`rounded-lg p-2 border space-y-2 ${
                                      beatLive
                                        ? 'border-emerald-400 bg-emerald-950/30'
                                        : 'border-slate-700/70 bg-[#050c17]/90'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1.5">
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => onUpdateBeat(seg.id, beat.id, { speaker: 'A' })}
                                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                            isA ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                                          }`}
                                        >
                                          {isAr ? `أ: ${hostAPersona.nameAr.split(' ')[0]}` : `A: ${hostAPersona.nameEn.split(' ')[0]}`}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onUpdateBeat(seg.id, beat.id, { speaker: 'B' })}
                                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                            !isA ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                                          }`}
                                        >
                                          {isAr ? `ب: ${hostBPersona.nameAr.split(' ')[0]}` : `B: ${hostBPersona.nameEn.split(' ')[0]}`}
                                        </button>
                                      </div>

                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => onSelectBeat(segIdx, beatIdx, true)}
                                          title={isAr ? 'تشغيل من هذه الجملة' : 'Play from beat'}
                                          className="p-1 rounded bg-slate-800 hover:bg-emerald-600 text-slate-200"
                                        >
                                          <Play className="w-3 h-3" />
                                        </button>
                                        {seg.beats.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() => onDeleteBeat(seg.id, beat.id)}
                                            className="p-1 rounded text-slate-500 hover:text-red-400"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    <textarea
                                      rows={2}
                                      value={beat.text}
                                      onChange={(e) => onUpdateBeat(seg.id, beat.id, { text: e.target.value })}
                                      className="w-full px-2 py-1.5 rounded-md bg-slate-950 border border-slate-700/80 text-xs text-slate-100 resize-none leading-relaxed"
                                    />

                                    {/* Per-Beat Camera Directing Controls */}
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <label className="text-[10px] text-slate-400 space-y-0.5">
                                        <span>{isAr ? 'زاوية الكاميرا' : 'Camera Shot'}</span>
                                        <select
                                          value={beat.cameraShot}
                                          onChange={(e) =>
                                            onUpdateBeat(seg.id, beat.id, {
                                              cameraShot: e.target.value as CameraShotId | 'keep',
                                            })
                                          }
                                          className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100"
                                        >
                                          <option value="keep">
                                            {isAr ? 'ثبات (تعليق صوتي من خارج الكادر)' : 'Keep (Off-Camera Reply)'}
                                          </option>
                                          {CAMERA_SHOTS.map((shot) => (
                                            <option key={shot.id} value={shot.id}>
                                              {isAr ? shot.labelAr : shot.labelEn}
                                            </option>
                                          ))}
                                        </select>
                                      </label>

                                      <label className="text-[10px] text-slate-400 space-y-0.5">
                                        <span>{isAr ? 'حركة الكاميرا' : 'Motion'}</span>
                                        <select
                                          value={beat.cameraMotion}
                                          onChange={(e) =>
                                            onUpdateBeat(seg.id, beat.id, {
                                              cameraMotion: e.target.value as CameraMotionId,
                                            })
                                          }
                                          className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100"
                                        >
                                          {CAMERA_MOTIONS.map((m) => (
                                            <option key={m.id} value={m.id}>
                                              {isAr ? m.labelAr : m.labelEn}
                                            </option>
                                          ))}
                                        </select>
                                      </label>

                                      <label className="text-[10px] text-slate-400 space-y-0.5">
                                        <span>{isAr ? 'قطع منتصف الجملة' : 'Mid-Sentence Cut'}</span>
                                        <select
                                          value={beat.midCutShot || ''}
                                          onChange={(e) =>
                                            onUpdateBeat(seg.id, beat.id, {
                                              midCutShot: e.target.value
                                                ? (e.target.value as CameraShotId)
                                                : undefined,
                                            })
                                          }
                                          className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100"
                                        >
                                          <option value="">{isAr ? 'بدون' : 'None'}</option>
                                          {CAMERA_SHOTS.map((shot) => (
                                            <option key={shot.id} value={shot.id}>
                                              {isAr ? shot.labelAr : shot.labelEn}
                                            </option>
                                          ))}
                                        </select>
                                      </label>

                                      <label className="text-[10px] text-slate-400 space-y-0.5">
                                        <span>{isAr ? 'وقفة بعد الجملة' : 'Pause After'}</span>
                                        <select
                                          value={beat.pauseAfterMs}
                                          onChange={(e) =>
                                            onUpdateBeat(seg.id, beat.id, {
                                              pauseAfterMs: Number(e.target.value),
                                            })
                                          }
                                          className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100"
                                        >
                                          <option value={0}>{isAr ? '0 ث (فوري)' : '0s (Instant)'}</option>
                                          <option value={260}>{isAr ? '0.26 ث' : '0.26s'}</option>
                                          <option value={500}>{isAr ? '0.5 ث' : '0.5s'}</option>
                                          <option value={900}>{isAr ? '0.9 ث' : '0.9s'}</option>
                                          <option value={1400}>{isAr ? '1.4 ث' : '1.4s'}</option>
                                        </select>
                                      </label>

                                      <label className="col-span-2 text-[10px] text-amber-300 space-y-0.5">
                                        <span>{isAr ? 'فاصل / إعلان بعد الجملة' : 'Break / Ad After Beat'}</span>
                                        <select
                                          value={beat.breakAfter ?? 'none'}
                                          onChange={(e) => {
                                            const val = e.target.value as BreakBumperType;
                                            const preset = BREAK_BUMPER_PRESETS.find((b) => b.id === val);
                                            onUpdateBeat(seg.id, beat.id, {
                                              breakAfter: val,
                                              breakDurationSec: preset?.defaultDurationSec ?? 0,
                                            });
                                          }}
                                          className="w-full px-1.5 py-1 rounded bg-slate-900 border border-amber-500/40 text-[11px] text-slate-100"
                                        >
                                          {BREAK_BUMPER_PRESETS.map((bp) => (
                                            <option key={bp.id} value={bp.id}>
                                              {isAr ? bp.labelAr : bp.labelEn}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => onAddBeat(seg.id, 'A')}
                                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-amber-300"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{isAr ? 'جملة (أ)' : 'Beat (A)'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onAddBeat(seg.id, 'B')}
                                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-sky-300"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{isAr ? 'رد (ب)' : 'Beat (B)'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onAddSegment}
                  className="w-full py-2.5 rounded-xl border border-dashed border-slate-600 hover:border-amber-400 text-xs font-extrabold text-slate-200 hover:text-amber-300 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isAr ? 'إضافة فقرة / مانشيت جديد' : 'Add New Segment / Headline'}</span>
                </button>
              </>
            )}

            {/* ================= TAB: 5 STUDIO SETS + CONCEPT A & C + MODULAR DECOR CUSTOMIZER ================= */}
            {activeDrawer === 'studio' && (
              <div className="space-y-3">
                {/* 4 Clean Sub-Tabs inside Studio Drawer */}
                <div className="grid grid-cols-4 gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
                  {([
                    ['layouts', isAr ? 'القوالب' : 'Layouts'],
                    ['elements', isAr ? 'العناصر' : 'Elements'],
                    ['add', isAr ? 'إضافة ذكية' : 'Smart Add'],
                    ['furniture', isAr ? 'الأثاث واللون' : 'Swaps'],
                  ] as const).map(([tid, tLabel]) => (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => setStudioTab(tid)}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-extrabold transition-colors truncate ${
                        studioTab === tid
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {tLabel}
                    </button>
                  ))}
                </div>

                {/* Persistent Multi-Preset Decor Manager (Preserves Original + Saves Multiple Named Editions) */}
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-emerald-500/35 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold text-emerald-300 truncate">
                        {isAr ? 'نسخ الديكور المحفوظة (الأصلي + نسخك المتعددة)' : 'Saved Studio Versions (Original + Custom)'}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {isAr ? 'الأصل محفوظ دائماً، وتُحفظ تعديلاتك تلقائياً' : 'Original always preserved · edits auto-persist'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onResetDecor}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-amber-300 flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isAr ? 'الأصلي' : 'Original'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={presetNameInput}
                      onChange={(e) => setPresetNameInput(e.target.value)}
                      placeholder={isAr ? 'اسم النسخة (مثلاً: برنامج السيارات)' : 'Preset name (e.g. Auto Show)'}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSaveDecorPreset(presetNameInput);
                        setPresetNameInput('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black shrink-0"
                    >
                      {isAr ? 'حفظ نسخة' : 'Save Copy'}
                    </button>
                  </div>

                  {activeSetPresets.length > 0 && (
                    <div className="space-y-1 max-h-32 overflow-y-auto pt-0.5">
                      {activeSetPresets.map((preset) => {
                        const isActivePreset = activePresetId === preset.id;
                        return (
                          <div
                            key={preset.id}
                            className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-[10px] ${
                              isActivePreset
                                ? 'bg-emerald-950/45 border-emerald-400 text-white'
                                : 'bg-slate-950/80 border-slate-800 text-slate-200'
                            }`}
                          >
                            <span className="font-extrabold truncate flex-1">{preset.name}</span>
                            <button
                              type="button"
                              onClick={() => onLoadDecorPreset(preset.id)}
                              className="px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 font-bold shrink-0"
                            >
                              {isAr ? 'تحميل' : 'Load'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateDecorPreset(preset.id)}
                              className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 font-bold shrink-0"
                            >
                              {isAr ? 'تحديث' : 'Update'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDecorPreset(preset.id)}
                              aria-label={isAr ? 'حذف النسخة' : 'Delete preset'}
                              className="p-1 text-slate-400 hover:text-red-400 shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* -------- SUB-TAB 1: CONCEPT A & C PREVIEWS + 10 SHOWS / 5 CLASSIC SETS -------- */}
                {studioTab === 'layouts' && (
                  <div className="space-y-3.5">
                    <div className="p-3 rounded-xl bg-[#0b192c] border border-amber-400/55 space-y-2.5">
                      {/* Standard vs Extended Space Mode Toggle */}
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-700/70">
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold text-white">
                            {isAr ? 'نمط مساحة الاستوديو' : 'Studio Space Mode'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isAr ? 'الممتد يوسّع الأرضية ويفتح جناحين إضافيين' : 'Extended widens stage & opens wing zones'}
                          </div>
                        </div>
                        <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-700 shrink-0">
                          {(['standard', 'extended'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => onChangeSpaceMode(m)}
                              className={`px-2 py-1 rounded-md text-[10px] font-extrabold transition-colors ${
                                (decorState.spaceMode ?? 'standard') === m
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {m === 'standard'
                                ? isAr
                                  ? 'قياسي'
                                  : 'Standard'
                                : isAr
                                  ? 'ممتد'
                                  : 'Extended'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-amber-300">
                            {isAr ? 'التصاميم المعمارية (A / C / E)' : 'Architectural Layouts (A / C / E)'}
                          </div>
                          <div className="text-[10px] text-slate-300 mt-0.5">
                            {isAr
                              ? 'تباين لوني ومعماري مع إمكانية الرجوع للوضع الأصلي'
                              : 'Distinct architectural contrast with safe revert'}
                          </div>
                        </div>
                        {studioPreview !== 'none' && (
                          <button
                            type="button"
                            onClick={() => onSelectStudioPreview('none')}
                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-200 flex items-center gap-1 shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{isAr ? 'العودة للأصلي' : 'Revert'}</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectStudioPreview('none')}
                          className={`w-full text-start px-3 py-2 rounded-lg border text-xs font-bold transition-colors flex items-center justify-between ${
                            studioPreview === 'none'
                              ? 'bg-slate-800 border-white/75 text-white'
                              : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span>{isAr ? 'التصميم الحالي (الوضع الأصلي للبرنامج)' : 'Current Studio (Original Show Layout)'}</span>
                          <span className="text-[10px] text-slate-400">
                            {isAr ? STUDIO_LAYOUT_META[show.layoutId].labelAr : STUDIO_LAYOUT_META[show.layoutId].labelEn}
                          </span>
                        </button>

                        {STUDIO_CONCEPT_PREVIEWS.map((concept) => {
                          const active = studioPreview === concept.id;
                          return (
                            <button
                              key={concept.id}
                              type="button"
                              onClick={() => onSelectStudioPreview(concept.id)}
                              className={`w-full text-start p-2.5 rounded-xl border transition-all ${
                                active
                                  ? 'bg-slate-800/95 border-amber-300 shadow-lg'
                                  : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center font-black text-xs text-white border border-white/30"
                                  style={{ backgroundColor: concept.bgToneHex }}
                                >
                                  {concept.code}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-extrabold text-white truncate">
                                    {isAr ? concept.labelAr : concept.labelEn}
                                  </div>
                                  <div className="text-[10px] text-amber-200/90 mt-0.5 truncate">
                                    {isAr ? concept.useCaseAr : concept.useCaseEn}
                                  </div>
                                </div>
                              </div>
                              <div className="text-[10px] text-slate-300 mt-1.5 leading-relaxed">
                                {isAr ? concept.subtitleAr : concept.subtitleEn}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={onToggleReelsSafeGuide}
                        className={`w-full py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-between ${
                          reelsSafeGuide
                            ? 'bg-amber-400 text-slate-950 border-amber-200'
                            : 'bg-slate-900/80 border-slate-700 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>{isAr ? 'معاينة إطار ريلز 9:16 فوق الاستوديو' : 'Preview 9:16 Reels Vertical Safe Zone'}</span>
                        </span>
                        <span className="text-[10px] font-black">{reelsSafeGuide ? (isAr ? 'مفعل' : 'ON') : (isAr ? 'معطل' : 'OFF')}</span>
                      </button>

                      {/* Snapshot Capture & Visual Comparison Gallery */}
                      <div className="pt-1 border-t border-slate-800 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onCaptureSnapshot()}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1.5"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>{isAr ? 'التقاط صورة معاينة (1280×720)' : 'Capture Preview Snapshot (1280×720)'}</span>
                          </button>
                          {snapshots.length > 0 && (
                            <button
                              type="button"
                              onClick={onClearSnapshots}
                              className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300"
                            >
                              {isAr ? 'مسح' : 'Clear'}
                            </button>
                          )}
                        </div>

                        {snapshots.length > 0 && (
                          <div className="grid grid-cols-2 gap-1.5">
                            {snapshots.map((snap) => (
                              <div
                                key={snap.id}
                                className="rounded-lg overflow-hidden bg-slate-950 border border-slate-700/80"
                              >
                                <img
                                  src={snap.dataUrl}
                                  alt={snap.label}
                                  className="w-full aspect-video object-cover bg-slate-900"
                                />
                                <div className="p-1.5 flex items-center justify-between gap-1">
                                  <div className="min-w-0">
                                    <div className="text-[10px] font-bold text-white truncate">{snap.label}</div>
                                    <div className="text-[9px] text-slate-400">{snap.createdAt}</div>
                                  </div>
                                  <a
                                    href={snap.dataUrl}
                                    download={`noub-studio-${snap.setId}-${snap.id}.png`}
                                    title={isAr ? 'تحميل PNG' : 'Download PNG'}
                                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 shrink-0"
                                  >
                                    <Download className="w-3 h-3" />
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-[11px] font-extrabold text-slate-300 px-0.5">
                      {isAr ? 'قوالب البرامج الحالية (10 برامج / 5 استوديوهات)' : 'Existing Show Themes (10 Shows / 5 Sets)'}
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {SHOW_THEMES.map((item) => {
                        const active = item.id === show.id;
                        const layoutMeta = STUDIO_LAYOUT_META[item.layoutId];
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectShow(item.id)}
                            className={`w-full text-start p-3 rounded-xl border transition-all flex items-center gap-3 ${
                              active
                                ? 'bg-slate-800/95 border-white/70 shadow-lg'
                                : 'bg-slate-900/65 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <span
                              className="w-10 h-10 rounded-xl shrink-0 border border-white/20"
                              style={{
                                background: `linear-gradient(135deg, ${item.bgMidHex}, ${item.accentHex})`,
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-extrabold text-white truncate">
                                {isAr ? item.nameAr : item.nameEn}
                              </div>
                              <div className="text-[10px] font-semibold mt-0.5 truncate" style={{ color: item.accentHex }}>
                                {isAr ? layoutMeta.labelAr : layoutMeta.labelEn}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* -------- SUB-TAB 2: CHECKBOXES TO HIDE / RESTORE BUILT-IN STUDIO ELEMENTS -------- */}
                {studioTab === 'elements' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-0.5">
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {isAr ? 'عناصر الاستوديو الحالية (إخفاء / استعادة)' : 'Built-In Elements (Toggle & Restore)'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isAr
                            ? 'عند إعادة التفعيل يرجع العنصر لمكانه الأصلي بدقة'
                            : 'Re-checking restores every item to its exact original anchor'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onShowAllDecorElements}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 shrink-0"
                      >
                        {isAr ? 'إظهار الكل' : 'Show All'}
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {getVisibleElementControlsForSet(activeSetId).map((el) => {
                        const checked = decorState.visibility[el.key];
                        return (
                          <label
                            key={el.key}
                            className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                              checked
                                ? 'bg-slate-900/85 border-slate-700 text-slate-100'
                                : 'bg-slate-950/70 border-slate-800/80 text-slate-400'
                            }`}
                          >
                            <span className="text-xs font-bold">
                              {isAr ? el.labelAr : el.labelEn}
                            </span>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => onToggleDecorElement(el.key, e.target.checked)}
                              className="w-4 h-4 accent-amber-400 rounded cursor-pointer shrink-0"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* -------- SUB-TAB 3: EXTENSIBLE COMPONENT LIBRARY & TRANSFORMS -------- */}
                {studioTab === 'add' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-slate-900/85 border border-slate-700/80 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-extrabold text-amber-300">
                          {isAr ? '1) مكتبة عناصر الاستوديو' : '1) Studio Component Library'}
                        </div>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {componentLibrary.length} {isAr ? 'عنصر' : 'items'}
                        </span>
                      </div>

                      {/* Category filter chips across 9 component categories */}
                      <div className="flex gap-1 overflow-x-auto pb-1">
                        <button
                          type="button"
                          onClick={() => setSelectedCategoryFilter('all')}
                          className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                            selectedCategoryFilter === 'all'
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-slate-950 text-slate-300 border-slate-800'
                          }`}
                        >
                          {isAr ? 'الكل' : 'All'}
                        </button>
                        {COMPONENT_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategoryFilter(cat.id)}
                            className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                              selectedCategoryFilter === cat.id
                                ? 'bg-amber-400 text-slate-950 border-amber-200'
                                : 'bg-slate-950 text-slate-300 border-slate-800'
                            }`}
                          >
                            {isAr ? cat.labelAr : cat.labelEn}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pe-0.5">
                        {filteredComponents.map((comp) => {
                          const isSelected = selectedAddComponentId === comp.id || (!selectedAddComponentId && selectedAddKind === comp.kind);
                          const isRec = comp.recommendedSets.includes(activeSetId);
                          return (
                            <button
                              key={comp.id}
                              type="button"
                              onClick={() => {
                                setSelectedAddComponentId(comp.id);
                                setSelectedAddKind(comp.kind);
                                const allowed = comp.allowedZones.length > 0
                                  ? comp.allowedZones
                                  : getAllowedZonesForKind(comp.kind).map((z) => z.id);
                                if (!allowed.includes(selectedAddZone) && allowed[0]) {
                                  setSelectedAddZone(allowed[0]);
                                }
                              }}
                              className={`text-start p-2 rounded-lg border transition-colors ${
                                isSelected
                                  ? 'bg-amber-400/20 border-amber-400 text-white'
                                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              <div className="text-[11px] font-extrabold truncate">
                                {isAr ? comp.nameAr : comp.nameEn}
                              </div>
                              <div className="text-[9px] font-mono text-slate-400 mt-0.5">
                                {comp.dimensionsM.w.toFixed(1)}×{comp.dimensionsM.h.toFixed(1)}×{comp.dimensionsM.d.toFixed(1)}m
                              </div>
                              {isRec && (
                                <div className="text-[9px] mt-0.5 truncate text-emerald-300 font-bold">
                                  {isAr ? 'مناسب لهذا الاستوديو' : 'Recommended'}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {selectedAddKind === 'ad_banner' && (
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-400 block">
                            {isAr ? 'محتوى البانر (بيانات تجريبية قابلة للاستبدال):' : 'Banner Content (removable samples):'}
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {([
                              ['noub', 'NOUB Studio'],
                              ['4b', isAr ? 'تجريبي: 4B' : 'Demo: 4B'],
                              ['lambada', isAr ? 'تجريبي: لمبادا' : 'Demo: Lambada'],
                            ] as const).map(([bv, label]) => (
                              <button
                                key={bv}
                                type="button"
                                onClick={() => setSelectedBannerBrand(bv)}
                                className={`py-1 rounded text-[10px] font-extrabold border ${
                                  selectedBannerBrand === bv
                                    ? 'bg-sky-400 text-slate-950 border-sky-200'
                                    : 'bg-slate-950 text-slate-300 border-slate-700'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <div className="text-xs font-extrabold text-sky-300">
                          {isAr ? '2) الموضع داخل الاستوديو (مع منع التداخل)' : '2) Placement Zone (Collision-Safe)'}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {getAllowedZonesForKind(selectedAddKind).map((z) => {
                            const active = selectedAddZone === z.id;
                            return (
                              <button
                                key={z.id}
                                type="button"
                                onClick={() => setSelectedAddZone(z.id)}
                                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border text-start ${
                                  active
                                    ? 'bg-sky-500 text-slate-950 border-sky-200'
                                    : 'bg-slate-950/75 text-slate-300 border-slate-800 hover:border-slate-600'
                                }`}
                              >
                                {isAr ? z.labelAr : z.labelEn}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onAddDecorItem(
                            selectedAddKind,
                            selectedAddZone,
                            selectedAddKind === 'ad_banner' ? selectedBannerBrand : undefined,
                            selectedAddComponentId,
                          )
                        }
                        className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isAr ? 'إضافة العنصر للاستوديو' : 'Add Item to Studio'}</span>
                      </button>
                    </div>

                    {/* Active Placed Items with Scale / Rotation / Color / Show-Hide / Delete */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-300">
                        <span>
                          {isAr
                            ? `العناصر المضافة (${decorState.addedItems.length})`
                            : `Placed Items (${decorState.addedItems.length})`}
                        </span>
                        {decorState.addedItems.length > 0 && (
                          <button
                            type="button"
                            onClick={onResetDecor}
                            className="text-[10px] text-amber-300 hover:text-amber-200"
                          >
                            {isAr ? 'حذف الكل' : 'Clear All'}
                          </button>
                        )}
                      </div>

                      {decorState.addedItems.length === 0 ? (
                        <div className="text-[10px] text-slate-400 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 text-center">
                          {isAr
                            ? 'لم يتم إضافة عناصر بعد — اختر عنصراً وموضعاً ثم اضغط إضافة.'
                            : 'No items placed yet — choose an item and zone above.'}
                        </div>
                      ) : (
                        (() => {
                          const resolvedList: ResolvedPlacement[] = [];
                          return decorState.addedItems.map((it) => {
                            const meta = getDecorAddMeta(it.kind);
                            const compDef = componentLibrary.find((c) => c.id === it.componentId) || componentLibrary.find((c) => c.kind === it.kind);
                            const isVisible = it.visible !== false;
                            const res = resolveDecorPlacement(it, resolvedList, activeSetId);
                            if (isVisible) resolvedList.push(res);
                            return (
                              <div
                                key={it.id}
                                className={`p-2.5 rounded-xl border space-y-2 ${
                                  isVisible
                                    ? 'bg-slate-900/85 border-slate-700/80'
                                    : 'bg-slate-950/70 border-slate-800 opacity-75'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-extrabold text-white truncate">
                                    {isAr ? compDef?.nameAr || meta.labelAr : compDef?.nameEn || meta.labelEn}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => onUpdateDecorItem(it.id, { visible: !isVisible })}
                                      title={isVisible ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}
                                      className="p-1 rounded text-slate-300 hover:bg-slate-800"
                                    >
                                      {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onRemoveDecorItem(it.id)}
                                      title={isAr ? 'حذف' : 'Delete'}
                                      className="p-1 rounded text-slate-400 hover:text-red-400"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={it.zone}
                                    onChange={(e) =>
                                      onUpdateDecorItemZone(it.id, e.target.value as DecorPlacementZone)
                                    }
                                    className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-200"
                                  >
                                    {getAllowedZonesForKind(it.kind).map((z) => (
                                      <option key={z.id} value={z.id}>
                                        {isAr ? z.labelAr : z.labelEn}
                                      </option>
                                    ))}
                                  </select>
                                  {res.adjustedForCollision && isVisible && (
                                    <span className="text-[9px] text-amber-300 font-bold shrink-0">
                                      {isAr ? 'مُزاح' : 'Nudged'}
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-300">
                                  <label className="space-y-0.5">
                                    <div className="flex justify-between">
                                      <span>{isAr ? 'الحجم' : 'Scale'}</span>
                                      <span className="tabular-nums font-bold">{(it.scale ?? 1).toFixed(2)}×</span>
                                    </div>
                                    <input
                                      type="range"
                                      min={0.6}
                                      max={1.6}
                                      step={0.05}
                                      value={it.scale ?? 1}
                                      onChange={(e) =>
                                        onUpdateDecorItem(it.id, { scale: Number(e.target.value) })
                                      }
                                      className="neuro-slider"
                                    />
                                  </label>
                                  <label className="space-y-0.5">
                                    <div className="flex justify-between">
                                      <span>{isAr ? 'الدوران' : 'Rotate'}</span>
                                      <span className="tabular-nums font-bold">{it.rotationOffsetDeg ?? 0}°</span>
                                    </div>
                                    <input
                                      type="range"
                                      min={-180}
                                      max={180}
                                      step={5}
                                      value={it.rotationOffsetDeg ?? 0}
                                      onChange={(e) =>
                                        onUpdateDecorItem(it.id, { rotationOffsetDeg: Number(e.target.value) })
                                      }
                                      className="neuro-slider"
                                    />
                                  </label>
                                </div>

                                {/* Free Spatial Editing: Click-to-Place, Facing, Elevation Y, Opacity, Duplicate */}
                                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[9px] text-slate-300">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      props.onToggleSpatialPlace?.(
                                        props.spatialPlaceTargetId === it.id && props.spatialPlaceMode
                                          ? null
                                          : it.id,
                                      )
                                    }
                                    className={`flex items-center justify-center gap-1 rounded px-2 py-1 font-bold border ${
                                      props.spatialPlaceTargetId === it.id && props.spatialPlaceMode
                                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                                        : 'border-slate-700 bg-slate-900 text-amber-300 hover:bg-slate-800'
                                    }`}
                                  >
                                    <Crosshair className="w-3 h-3" />
                                    {isAr ? 'انقر في الأرض للنقل' : 'Click Floor to Move'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (it.customPosition) {
                                        onUpdateDecorItem(it.id, {
                                          customPosition: undefined,
                                          elevation: 0,
                                          facingMode: undefined,
                                        });
                                      } else {
                                        onAddDecorItem(it.kind, it.zone, it.brandVariant);
                                      }
                                    }}
                                    className="flex items-center justify-center gap-1 rounded px-2 py-1 font-bold border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                                  >
                                    <Copy className="w-3 h-3" />
                                    {it.customPosition ? (isAr ? 'إعادة للموضع' : 'Reset Pos') : isAr ? 'نسخ العنصر' : 'Duplicate'}
                                  </button>
                                </div>

                                <div className="grid grid-cols-3 gap-1.5 text-[9px] text-slate-300 pt-0.5">
                                  <label className="space-y-0.5">
                                    <span>{isAr ? 'التوجيه' : 'Facing'}</span>
                                    <select
                                      value={it.facingMode ?? 'toward_host'}
                                      onChange={(e) =>
                                        onUpdateDecorItem(it.id, {
                                          facingMode: e.target.value as 'toward_host' | 'toward_camera' | 'side' | 'custom',
                                        })
                                      }
                                      className="w-full rounded bg-slate-950 border border-slate-700 px-1 py-0.5 text-[9px] text-white"
                                    >
                                      <option value="toward_host">{isAr ? 'للمذيع' : 'Host'}</option>
                                      <option value="toward_camera">{isAr ? 'للكاميرا' : 'Camera'}</option>
                                      <option value="side">{isAr ? 'جانبي' : 'Side'}</option>
                                      <option value="custom">{isAr ? 'يدوي' : 'Custom'}</option>
                                    </select>
                                  </label>
                                  <label className="space-y-0.5">
                                    <div className="flex justify-between">
                                      <span>{isAr ? 'الارتفاع Y' : 'Elev'}</span>
                                      <span>{(it.elevation ?? 0).toFixed(1)}m</span>
                                    </div>
                                    <input
                                      type="range"
                                      min={0}
                                      max={1.8}
                                      step={0.1}
                                      value={it.elevation ?? 0}
                                      onChange={(e) =>
                                        onUpdateDecorItem(it.id, { elevation: Number(e.target.value) })
                                      }
                                      className="neuro-slider"
                                    />
                                  </label>
                                  <label className="space-y-0.5">
                                    <div className="flex justify-between">
                                      <span>{isAr ? 'الشفافية' : 'Alpha'}</span>
                                      <span>{Math.round((it.opacity ?? 1) * 100)}%</span>
                                    </div>
                                    <input
                                      type="range"
                                      min={0.25}
                                      max={1}
                                      step={0.05}
                                      value={it.opacity ?? 1}
                                      onChange={(e) =>
                                        onUpdateDecorItem(it.id, { opacity: Number(e.target.value) })
                                      }
                                      className="neuro-slider"
                                    />
                                  </label>
                                </div>

                                {compDef && compDef.availableColors.length > 0 && (
                                  <div className="flex items-center gap-1.5 pt-0.5">
                                    <span className="text-[9px] text-slate-400">{isAr ? 'اللون:' : 'Color:'}</span>
                                    <button
                                      type="button"
                                      onClick={() => onUpdateDecorItem(it.id, { colorHex: undefined })}
                                      className={`px-1.5 py-0.5 rounded text-[9px] border ${
                                        !it.colorHex
                                          ? 'border-amber-400 text-amber-200 bg-slate-800'
                                          : 'border-slate-700 text-slate-400'
                                      }`}
                                    >
                                      {isAr ? 'افتراضي' : 'Default'}
                                    </button>
                                    {compDef.availableColors.map((hex) => (
                                      <button
                                        key={hex}
                                        type="button"
                                        onClick={() => onUpdateDecorItem(it.id, { colorHex: hex })}
                                        aria-label={hex}
                                        className={`w-4 h-4 rounded-full border ${
                                          it.colorHex === hex ? 'border-white scale-110' : 'border-slate-600'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          });
                        })()
                      )}
                    </div>
                  </div>
                )}

                {/* -------- SUB-TAB 4: FURNITURE SWAPS, MATERIALS & LIGHTING MOODS -------- */}
                {studioTab === 'furniture' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-extrabold text-slate-200">
                          {isAr ? 'شكل المكتب / الطاولة' : 'Desk / Table Shape'}
                        </span>
                        <select
                          value={decorState.swaps.deskShape}
                          onChange={(e) =>
                            onUpdateDecorSwaps({ deskShape: e.target.value as DeskShapeSwapId })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        >
                          {DESK_SHAPE_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {isAr ? o.labelAr : o.labelEn}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-extrabold text-slate-200">
                          {isAr ? 'طراز كراسي المذيعين' : 'Anchor Chairs Style'}
                        </span>
                        <select
                          value={decorState.swaps.chairStyle}
                          onChange={(e) =>
                            onUpdateDecorSwaps({ chairStyle: e.target.value as ChairStyleSwapId })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        >
                          {CHAIR_STYLE_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {isAr ? o.labelAr : o.labelEn}
                            </option>
                          ))}
                        </select>
                      </label>

                      {/* Desk Material Swatches */}
                      <div className="space-y-1">
                        <span className="text-[11px] font-extrabold text-slate-200 block">
                          {isAr ? 'خامة ولون سطح الطاولة' : 'Desk Surface Finish'}
                        </span>
                        <div className="grid grid-cols-5 gap-1">
                          {DESK_FINISH_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onUpdateDecorSwaps({ deskFinish: opt.id as DeskFinishId })}
                              className={`p-1.5 rounded-lg border flex flex-col items-center gap-1 ${
                                decorState.swaps.deskFinish === opt.id
                                  ? 'border-amber-400 bg-slate-800'
                                  : 'border-slate-800 bg-slate-950'
                              }`}
                            >
                              <span
                                className="w-5 h-5 rounded-full border border-white/30"
                                style={{ backgroundColor: opt.swatch }}
                              />
                              <span className="text-[8px] text-slate-300 truncate w-full text-center">
                                {isAr ? opt.labelAr : opt.labelEn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Floor Material Swatches */}
                      <div className="space-y-1">
                        <span className="text-[11px] font-extrabold text-slate-200 block">
                          {isAr ? 'خامة ولون الأرضية' : 'Studio Floor Finish'}
                        </span>
                        <div className="grid grid-cols-5 gap-1">
                          {FLOOR_FINISH_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onUpdateDecorSwaps({ floorFinish: opt.id as FloorFinishId })}
                              className={`p-1.5 rounded-lg border flex flex-col items-center gap-1 ${
                                decorState.swaps.floorFinish === opt.id
                                  ? 'border-amber-400 bg-slate-800'
                                  : 'border-slate-800 bg-slate-950'
                              }`}
                            >
                              <span
                                className="w-5 h-5 rounded-full border border-white/30"
                                style={{ backgroundColor: opt.swatch }}
                              />
                              <span className="text-[8px] text-slate-300 truncate w-full text-center">
                                {isAr ? opt.labelAr : opt.labelEn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Wall Tone Swatches */}
                      <div className="space-y-1">
                        <span className="text-[11px] font-extrabold text-slate-200 block">
                          {isAr ? 'درجة الخلفية والجدار' : 'Architectural Wall Tone'}
                        </span>
                        <div className="grid grid-cols-5 gap-1">
                          {WALL_TONE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onUpdateDecorSwaps({ wallTone: opt.id as WallToneId })}
                              className={`p-1.5 rounded-lg border flex flex-col items-center gap-1 ${
                                decorState.swaps.wallTone === opt.id
                                  ? 'border-amber-400 bg-slate-800'
                                  : 'border-slate-800 bg-slate-950'
                              }`}
                            >
                              <span
                                className="w-5 h-5 rounded-full border border-white/30"
                                style={{ backgroundColor: opt.swatch }}
                              />
                              <span className="text-[8px] text-slate-300 truncate w-full text-center">
                                {isAr ? opt.labelAr : opt.labelEn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-extrabold text-slate-200">
                          {isAr ? 'أجواء الإضاءة وتباين الظلال' : 'Studio Lighting & Contrast Mood'}
                        </span>
                        <select
                          value={decorState.swaps.lightingMood}
                          onChange={(e) =>
                            onUpdateDecorSwaps({ lightingMood: e.target.value as LightingMoodId })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        >
                          {LIGHTING_MOOD_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {isAr ? o.labelAr : o.labelEn}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={onResetDecor}
                      className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-extrabold text-amber-300 flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إعادة ضبط الديكور للوضع الأصلي' : 'Reset All Custom Decor'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB: 12 REAL-SUITED ANCHORS + STEP 3 COMPARISON LAB ================= */}
            {activeDrawer === 'anchors' && (
              <div className="space-y-3">
                {/* Step 3: Side-by-Side 3-Candidate Character Comparison Stage Card */}
                <div className="p-3 rounded-xl bg-[#0b192c] border border-sky-400/55 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-sky-300">
                        {isAr ? 'مختبر مقارنة الشخصيات (3 نماذج جنباً إلى جنب)' : '3-Candidate Character Comparison Lab'}
                      </div>
                      <div className="text-[10px] text-slate-300 mt-0.5">
                        {isAr
                          ? 'مقارنة حيادية تحت نفس الإضاءة والزاوية والارتفاع وحركة الشفاه'
                          : 'Equal daylight lighting, seated eye-level & synced lip-sync'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleComparisonMode}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black shrink-0 ${
                        comparisonMode
                          ? 'bg-red-600 hover:bg-red-500 text-white'
                          : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                      }`}
                    >
                      {comparisonMode
                        ? isAr
                          ? 'خروج للاستوديو'
                          : 'Exit Lab'
                        : isAr
                          ? 'تشغيل المقارنة'
                          : 'Launch Lab'}
                    </button>
                  </div>

                  {comparisonMode && (
                    <div className="space-y-2 pt-1 border-t border-slate-700/80">
                      {/* Camera Focus Buttons */}
                      <div className="grid grid-cols-4 gap-1">
                        {([
                          ['all', isAr ? 'الثلاثة معاً' : 'All 3'],
                          ['baseline_rocketbox', isAr ? '1 الحالي' : '1 Base'],
                          ['enhanced_rocketbox', isAr ? '2 المطوّر' : '2 Plus'],
                          ['rpm_stylized_pro', isAr ? '3 RPM' : '3 RPM'],
                        ] as const).map(([fid, fLabel]) => (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => onChangeComparisonFocus(fid)}
                            className={`py-1.5 rounded-md text-[10px] font-extrabold border ${
                              comparisonFocus === fid
                                ? 'bg-amber-400 text-slate-950 border-amber-200'
                                : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                            }`}
                          >
                            {fLabel}
                          </button>
                        ))}
                      </div>

                      {/* Synchronized Lip-Sync & Gesture Playback */}
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            comparisonSpeaking
                              ? onStopComparisonSpeech()
                              : onRunComparisonSpeech('all')
                          }
                          className={`flex-1 py-1.5 rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 ${
                            comparisonSpeaking
                              ? 'bg-red-600 text-white'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          }`}
                        >
                          {comparisonSpeaking ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current" />
                              <span>{isAr ? 'إيقاف الاختبار' : 'Stop Test'}</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>{isAr ? 'اختبار نطق وحركة للثلاثة معاً' : 'Sync Speak & Gesture All 3'}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCaptureSnapshot(isAr ? 'مقارنة الشخصيات الثلاث' : '3-Candidate Comparison')
                          }
                          title={isAr ? 'التقاط صورة المقارنة' : 'Capture Comparison PNG'}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black flex items-center gap-1 shrink-0"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{isAr ? 'لقطة' : 'Snap'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Honest Engineering Scorecard Table */}
                  <div className="space-y-1.5">
                    {CHARACTER_CANDIDATE_REPORTS.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-2 rounded-lg bg-slate-950/85 border border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-white truncate">
                            {isAr ? rep.titleAr : rep.titleEn}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${
                              rep.commercialSafe
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {rep.commercialSafe
                              ? isAr
                                ? 'تجاري MIT'
                                : 'Commercial MIT'
                              : isAr
                                ? 'ترخيص مقيد CC-NC'
                                : 'NC Sample License'}
                          </span>
                        </div>
                        <div className="text-[9px] font-mono text-sky-300/90">
                          {rep.triangles.toLocaleString()} tris · {rep.fileSizeMb} MB · {rep.meshCount} meshes · {rep.boneCount} bones · {rep.morphCount} morphs
                        </div>
                        <div className="text-[10px] text-emerald-200/90 leading-snug">
                          + {(isAr ? rep.highlightsAr : rep.highlightsEn).join(' · ')}
                        </div>
                        <div className="text-[9px] text-amber-200/80 leading-snug">
                          − {isAr ? rep.tradeoffsAr : rep.tradeoffsEn}
                        </div>
                      </div>
                    ))}
                    <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/80 text-[9px] text-slate-300 space-y-0.5">
                      {OTHER_EVALUATED_PIPELINES.map((n) => (
                        <div key={n.name}>
                          <span className="font-bold text-white">{n.name}</span> ({n.sizeNote} · {isAr ? n.licenseAr : n.licenseEn}): {isAr ? n.verdictAr : n.verdictEn}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Slot A / Slot B Toggle */}
                <div className="grid grid-cols-2 gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => onEditingSlotChange('A')}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-colors ${
                      editingSlot === 'A' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {isAr ? `المذيع (أ): ${hostAPersona.nameAr.split(' ')[0]}` : `Host A: ${hostAPersona.nameEn.split(' ')[0]}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditingSlotChange('B')}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-colors ${
                      editingSlot === 'B' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {isAr ? `المذيعة (ب): ${hostBPersona.nameAr.split(' ')[0]}` : `Host B: ${hostBPersona.nameEn.split(' ')[0]}`}
                  </button>
                </div>

                {/* Smile Intensity Slider */}
                <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-200">{isAr ? 'درجة الابتسامة الدائمة' : 'Broadcast Smile'}</span>
                    <span className="tabular-nums font-bold" style={{ color: show.accentHex }}>
                      {Math.round(currentSlot.smileLevel * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.28}
                    max={0.85}
                    step={0.02}
                    value={currentSlot.smileLevel}
                    onChange={(e) => onUpdateSlot(editingSlot, { smileLevel: Number(e.target.value) })}
                    className="neuro-slider"
                  />
                </div>

                {/* 12 Distinct Real Rocketbox Business/Formal Anchors */}
                <div className="grid grid-cols-2 gap-2">
                  {ANCHOR_PERSONAS.map((p) => {
                    const selected = currentSlot.personaId === p.id;
                    const isPreviewing = previewingVoiceId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition-all ${
                          selected
                            ? 'bg-slate-800/95 border-amber-400 shadow-lg'
                            : 'bg-slate-900/65 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSlot(editingSlot, {
                              personaId: p.id,
                              smileLevel: p.smileBaseline,
                            })
                          }
                          className="text-start space-y-1"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-7 h-7 rounded-full border border-white/25 shrink-0 flex items-center justify-center text-[10px] font-black text-white"
                              style={{ backgroundColor: p.previewHex }}
                            >
                              {p.index}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-extrabold text-white truncate">
                                {isAr ? p.nameAr : p.nameEn}
                              </div>
                              <div className="text-[9px] text-slate-400 truncate">
                                {isAr ? p.outfitLabelAr : p.outfitLabelEn}
                              </div>
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onPreviewVoice(p.id)}
                          disabled={isPreviewing}
                          className="w-full py-1 rounded-md bg-slate-950/90 hover:bg-slate-700 text-[10px] font-bold text-slate-200 flex items-center justify-center gap-1 disabled:opacity-60"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>
                            {isPreviewing
                              ? isAr
                                ? 'جارٍ التشغيل...'
                                : 'Speaking...'
                              : isAr
                                ? 'معاينة صوت المتصفح'
                                : 'Browser preview'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ================= TAB: CAMERA & DIRECTING ================= */}
            {activeDrawer === 'director' && (
              <div className="space-y-4">
                <div>
                  <div className="text-[11px] font-extrabold text-slate-300 mb-2">
                    {isAr ? 'زوايا الكاميرا (8 لقطات)' : 'Camera Angles (8 Shots)'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAMERA_SHOTS.map((shot) => {
                      const active = cameraShot === shot.id;
                      return (
                        <button
                          key={shot.id}
                          type="button"
                          onClick={() => onSelectShot(shot.id)}
                          className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                            active
                              ? 'text-slate-950 border-white/50'
                              : 'bg-slate-900/70 border-slate-800 text-slate-200 hover:bg-slate-800'
                          }`}
                          style={active ? { backgroundColor: show.accentHex } : undefined}
                        >
                          {isAr ? shot.labelAr : shot.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Expanded 30-Shot Broadcast Camera Library */}
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-amber-300">
                      {isAr ? `مكتبة الكاميرات الموسعة (${CAMERA_LIBRARY_SHOTS.length} لقطة)` : `Camera Library (${CAMERA_LIBRARY_SHOTS.length})`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setCamLibCat('all')}
                      className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                        camLibCat === 'all' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {isAr ? 'الكل' : 'All'}
                    </button>
                    {CAMERA_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCamLibCat(cat.id)}
                        className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          camLibCat === cat.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {isAr ? cat.labelAr : cat.labelEn}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1 max-h-52 overflow-y-auto pe-1">
                    {CAMERA_LIBRARY_SHOTS.filter((s) => camLibCat === 'all' || s.category === camLibCat).map((shot) => (
                      <button
                        key={shot.id}
                        type="button"
                        onClick={() => props.onSelectCameraLibraryShot?.(shot)}
                        className="px-2 py-1.5 rounded-lg text-[10px] font-semibold bg-slate-950 border border-slate-800 text-slate-200 hover:border-amber-400 hover:text-amber-200 text-start"
                      >
                        <div>{isAr ? shot.labelAr : shot.labelEn}</div>
                        <div className="text-[9px] text-slate-500">{shot.defaultDurationSec}s • FOV {shot.fov}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-extrabold text-slate-300 mb-2">
                    {isAr ? 'أسلوب حركة الكاميرا' : 'Camera Movement'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAMERA_MOTIONS.map((m) => {
                      const active = cameraMotion === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectMotion(m.id)}
                          className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                            active
                              ? 'bg-sky-400 text-slate-950 border-sky-200'
                              : 'bg-slate-900/70 border-slate-800 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {isAr ? m.labelAr : m.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">
                      {isAr ? 'صوت المذيعين' : 'Anchor Voice Audio'}
                    </span>
                    <button
                      type="button"
                      onClick={onToggleSpeech}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                        speechEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {speechEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      <span>{speechEnabled ? (isAr ? 'مفعل' : 'On') : isAr ? 'صامت' : 'Muted'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">
                      {isAr ? 'نغمة افتتاح البرنامج' : 'Show Intro Chime'}
                    </span>
                    <button
                      type="button"
                      onClick={onToggleIntroChime}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        introChime ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {introChime ? (isAr ? 'مفعل' : 'On') : isAr ? 'معطل' : 'Off'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">
                      {isAr ? 'إدخال المايك عند التسجيل' : 'Mix Mic on Record'}
                    </span>
                    <button
                      type="button"
                      onClick={onToggleRecordMic}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                        recordWithMic ? 'bg-red-500 text-white' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {recordWithMic ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                      <span>{recordWithMic ? (isAr ? 'مفعل' : 'On') : isAr ? 'معطل' : 'Off'}</span>
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-300">
                      <span>{isAr ? 'سرعة الإلقاء' : 'Voice Rate'}</span>
                      <span className="tabular-nums font-bold">{speechRate.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.3}
                      step={0.05}
                      value={speechRate}
                      onChange={(e) => onSpeechRateChange(Number(e.target.value))}
                      className="neuro-slider"
                    />
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-extrabold text-amber-300 mb-2">
                    {isAr ? 'تشغيل فاصل أو إعلان مباشر' : 'Live Commercials & Ident'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onTriggerBreak('channel_ident')}
                      className="px-2 py-2 rounded-lg text-[10px] font-extrabold bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200"
                    >
                      {isAr ? 'فاصل القناة' : 'NOUB Ident'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onTriggerBreak('ad_4b')}
                      className="px-2 py-2 rounded-lg text-[10px] font-extrabold bg-blue-950/90 hover:bg-blue-900 border border-sky-400/60 text-sky-200"
                    >
                      {isAr ? 'إعلان 4B' : '4B Ad'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onTriggerBreak('ad_lambada')}
                      className="px-2 py-2 rounded-lg text-[10px] font-extrabold bg-purple-950/90 hover:bg-purple-900 border border-amber-400/60 text-amber-200"
                    >
                      {isAr ? 'إعلان لمبادا' : 'Lambada Ad'}
                    </button>
                  </div>
                </div>

                {/* Audio & WebM Recording Benchmark Lab */}
                <div className="p-3 rounded-xl bg-[#081526] border border-cyan-500/40 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-cyan-300 flex items-center gap-1.5">
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>{isAr ? 'مختبر الصوت وتضمينه في الفيديو (WebM)' : 'Audio & WebM Mux Benchmark Lab'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAudioCaps(broadcastAudio.inspectCapabilities())}
                      className="text-[10px] font-bold text-slate-300 hover:text-white"
                    >
                      {isAr ? 'تحديث' : 'Refresh'}
                    </button>
                  </div>

                  <div className="text-[10px] text-slate-300 space-y-1 bg-slate-950/80 p-2 rounded-lg border border-slate-800">
                    <div className="flex justify-between">
                      <span>{isAr ? 'أصوات المتصفح المتاحة (عربي/مصري):' : 'Browser Arabic / EG Voices:'}</span>
                      <span className="font-bold text-white tabular-nums">
                        {audioCaps.arabicCount} ({audioCaps.egyptianCount} EG) / {audioCaps.voicesTotal}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="shrink-0">{isAr ? 'ترميز التسجيل المدعوم:' : 'Mux Codec:'}</span>
                      <span className="font-mono text-[9px] text-emerald-300 truncate">
                        {audioCaps.supportedVideoAudioMime || 'unavailable'}
                      </span>
                    </div>
                    <div className="text-[9px] text-amber-300/95 leading-relaxed pt-0.5">
                      {isAr
                        ? 'ملاحظة تقنية: Web Speech ينطق في السماعات فقط ولا يرتبط بـ MediaRecorder؛ أما أي صوت Web Audio / WAV / MP3 فيُدمج داخل ملف .webm.'
                        : 'Tech note: Web Speech outputs to OS speakers only; Web Audio / WAV / MP3 streams embed directly into exported .webm.'}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        broadcastAudio.unlockSpeech();
                        const caps = broadcastAudio.inspectCapabilities();
                        setAudioCaps(caps);
                        broadcastAudio.speakBrowser({
                          text: isAr
                            ? 'اختبار صوت NOUB Studio عبر المتصفح.'
                            : 'NOUB Studio audio verification test.',
                          lang: isAr ? 'ar' : 'en',
                          gender: 'female',
                          pitch: 1.0,
                          rate: 1.0,
                          onStart: () =>
                            setSpeechTestLog(
                              isAr
                                ? `بدأ النطق عبر: ${caps.pickedFemaleName || 'صوت المتصفح الافتراضي'}`
                                : `Spoke via: ${caps.pickedFemaleName || 'Default voice'}`,
                            ),
                          onBoundaryProgress: () => {},
                          onEnd: () =>
                            setSpeechTestLog(
                              isAr
                                ? `نجح نطق المتصفح: ${caps.pickedFemaleName || 'افتراضي'}`
                                : `Browser speech succeeded: ${caps.pickedFemaleName || 'Default'}`,
                            ),
                          onUnavailable: () =>
                            setSpeechTestLog(
                              isAr
                                ? 'هذا المتصفح لا يضم صوتاً عربياً مفعلاً (جرّب Edge على ويندوز أو استخدم ملف صوت WAV/MP3).'
                                : 'No Arabic speech voice active in this browser session.',
                            ),
                        });
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-100"
                    >
                      {isAr ? '1) اختبار نطق المتصفح' : '1) Test Web Speech'}
                    </button>

                    <button
                      type="button"
                      disabled={muxRunning}
                      onClick={async () => {
                        setMuxRunning(true);
                        const res = await onRunAudioMuxBenchmark();
                        setMuxResult(res);
                        setMuxRunning(false);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-[10px] font-extrabold text-white"
                    >
                      {muxRunning
                        ? isAr
                          ? 'جارٍ التسجيل (3.6ث)...'
                          : 'Recording (3.6s)...'
                        : isAr
                          ? '2) اختبار دمج الصوت في WebM'
                          : '2) Test WebM Audio Mux'}
                    </button>
                  </div>

                  {speechTestLog && (
                    <div className="text-[10px] text-amber-200 bg-amber-950/35 border border-amber-500/40 rounded px-2 py-1">
                      {speechTestLog}
                    </div>
                  )}

                  {/* Upload & test local WAV/MP3 voiceover inside Web Audio -> WebM recorder */}
                  <input
                    ref={audioFileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) await onTestLocalAudioFile(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="w-full py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{isAr ? 'تجربة تمرير ملف صوتي محلي (WAV/MP3) للتسجيل' : 'Play Local WAV/MP3 via Recorder Bus'}</span>
                  </button>

                  {muxResult && (
                    <div className="space-y-1.5 bg-slate-950/90 p-2 rounded-lg border border-emerald-500/45">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-extrabold text-emerald-300">
                          {muxResult.audioTracks > 0
                            ? isAr
                              ? `تم التحقق: الفيديو يضم ${muxResult.audioTracks} مسار صوت`
                              : `Verified: ${muxResult.audioTracks} audio track muxed`
                            : isAr
                              ? 'تحذير: لا يوجد مسار صوت'
                              : 'Warning: 0 audio tracks'}
                        </span>
                        <span className="tabular-nums text-slate-300">{muxResult.sizeKb} KB</span>
                      </div>
                      <div className="text-[9px] font-mono text-slate-400 truncate">
                        {muxResult.mimeType} · {muxResult.sampleRate} Hz
                      </div>
                      <video
                        controls
                        playsInline
                        src={muxResult.blobUrl}
                        className="w-full rounded border border-slate-700 bg-black"
                      />
                      <a
                        href={muxResult.blobUrl}
                        download="NOUB-Audio-Mux-Benchmark.webm"
                        className="w-full py-1 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>{isAr ? 'تنزيل ملف الاختبار (.webm)' : 'Download Benchmark (.webm)'}</span>
                      </a>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleReelsSafeGuide}
                    className={`py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border ${
                      reelsSafeGuide
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إطار ريلز 9:16' : '9:16 Reels Frame'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetCamera}
                    className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-100 flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'ضبط الكاميرا' : 'Reset Camera'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* ================= TAB: OVERLAYS & 4B SPONSOR ================= */}
            {activeDrawer === 'sponsor' && (
              <div className="space-y-3.5">
                {/* Demo Sponsor Card (Removable / Replaceable Sample Data) */}
                <div className="p-3 rounded-xl bg-[#0b192c] border border-amber-400/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-300">
                      {isAr ? 'شعار راعي تجريبي (قابل للاستبدال)' : 'Sample Sponsor Logo (Removable)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateOverlay({ showSponsor: !overlay.showSponsor })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        overlay.showSponsor ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {overlay.showSponsor ? (isAr ? 'ظاهر' : 'Shown') : isAr ? 'مخفي' : 'Hidden'}
                    </button>
                  </div>

                  {/* Custom 4B Logo Upload (styled cleanly on deep slate halo, no white box) */}
                  <div className="flex items-center gap-2.5">
                    {overlay.sponsorLogoUrl ? (
                      <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-sky-900/80 to-slate-900/90 border border-sky-400/50 flex items-center justify-center overflow-hidden shrink-0 p-1">
                        <img
                          src={sponsorCutoutPreview || overlay.sponsorLogoUrl}
                          alt="4B"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-[#071322] border border-amber-400/70 flex items-center justify-center font-black text-white text-lg shrink-0">
                        4B
                      </div>
                    )}
                    <div className="flex-1 flex flex-col gap-1">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml,image/webp"
                        className="hidden"
                        onChange={handleLogoFileChange}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-100 flex items-center justify-center gap-1.5"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{isAr ? 'رفع شعار فور بي (PNG / SVG)' : 'Upload 4B Logo'}</span>
                      </button>
                      {overlay.sponsorLogoUrl && (
                        <button
                          type="button"
                          onClick={() => onUpdateOverlay({ sponsorLogoUrl: null })}
                          className="text-[10px] text-red-300 hover:text-red-200 font-bold"
                        >
                          {isAr ? 'العودة للشعار الافتراضي' : 'Reset Default Emblem'}
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={isAr ? overlay.sponsorLabelAr : overlay.sponsorLabelEn}
                    onChange={(e) =>
                      onUpdateOverlay(
                        isAr
                          ? { sponsorLabelAr: e.target.value }
                          : { sponsorLabelEn: e.target.value },
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#050c17] border border-slate-700 text-xs font-bold text-white"
                  />
                  <input
                    type="text"
                    value={isAr ? overlay.sponsorTaglineAr : overlay.sponsorTaglineEn}
                    onChange={(e) =>
                      onUpdateOverlay(
                        isAr
                          ? { sponsorTaglineAr: e.target.value }
                          : { sponsorTaglineEn: e.target.value },
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#050c17] border border-slate-800 text-[11px] text-slate-300"
                  />

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 block">
                      {isAr ? 'عرض الراعي داخل شريط المانشيت السفلي' : 'Bottom Headline Sponsor Mode'}
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {([
                        ['auto', isAr ? 'تبديل تلقائي (4B ↔ لمبادا)' : 'Auto (4B ↔ Lambada)'],
                        ['4b', isAr ? '4B فقط' : '4B Only'],
                        ['lambada', isAr ? 'لمبادا فقط' : 'Lambada Only'],
                      ] as const).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => onUpdateOverlay({ sponsorRotationMode: mode })}
                          className={`py-1.5 px-1 rounded-md text-[10px] font-bold ${
                            overlay.sponsorRotationMode === mode
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Broadcast Overlay Toggles */}
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    ['showLowerThird', isAr ? 'الشريط الإخباري' : 'Lower-Third'],
                    ['showTicker', isAr ? 'الشريط المتحرك' : 'News Ticker'],
                    ['showChannelBug', isAr ? 'شعار NOUB Studio' : 'NOUB Studio Bug'],
                    ['liveBadge', isAr ? 'شارة مباشر' : 'LIVE Badge'],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onUpdateOverlay({ [key]: !overlay[key] })}
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold border ${
                        overlay[key]
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 block">
                    {isAr ? 'العنوان الرئيسي على الشاشة' : 'Lower-Third Headline'}
                  </label>
                  <input
                    type="text"
                    value={overlay.lowerThirdTitle}
                    onChange={(e) => onUpdateOverlay({ lowerThirdTitle: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#050c17] border border-slate-700 text-xs text-white"
                  />
                  <div className="flex items-center justify-between pt-1">
                    <label className="text-[10px] font-bold text-slate-400">
                      {isAr ? 'شريط الأخبار المتحرك' : 'Ticker Text'}
                    </label>
                    <button
                      type="button"
                      onClick={onFetchRssNews}
                      disabled={rssLoading}
                      className="px-2 py-1 rounded-md bg-cyan-600/90 hover:bg-cyan-500 text-[10px] font-extrabold text-white flex items-center gap-1 disabled:opacity-50"
                    >
                      <Radio className="w-3 h-3" />
                      <span>
                        {rssLoading
                          ? isAr
                            ? 'جارٍ الجلب...'
                            : 'Fetching...'
                          : isAr
                            ? 'جلب أخبار تقنية حية (RSS)'
                            : 'Fetch Live Tech RSS'}
                      </span>
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={overlay.tickerText}
                    onChange={(e) => onUpdateOverlay({ tickerText: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#050c17] border border-slate-700 text-xs text-slate-200 resize-none"
                  />
                </div>
              </div>
            )}

            {/* ================= TAB: FINAL PRODUCTIONS & EXPORT HUB ================= */}
            {activeDrawer === 'demos' && (
              <DemoProductionsDrawer
                lang={lang}
                accentHex={show.accentHex}
                productions={props.finalProductions}
                activeDemoId={props.activeDemoId ?? null}
                isPlaying={isPlaying}
                isRecording={isRecording}
                recordingSec={recordingSec}
                vaultMeta={props.demoVaultMeta ?? {}}
                renderQueue={
                  props.demoRenderQueue ?? {
                    active: false,
                    currentDemoId: null,
                    completedIds: [],
                    totalCount: props.finalProductions?.length ?? 3,
                    elapsedSec: 0,
                  }
                }
                onWatchLive={(demo) => props.onWatchDemoLive?.(demo)}
                onLoadProductionForReview={props.onLoadProductionForReview}
                onUpdateProductionInline={props.onUpdateProductionInline}
                onAddCurrentStudioToFinal={props.onAddCurrentStudioToFinalProductions}
                onSaveStageEditsBackToProduction={props.onSaveStageEditsBackToProduction}
                onDeleteCustomProduction={props.onDeleteCustomProduction}
                onResetStarterProductions={props.onResetStarterProductions}
                onRenderAndSaveWebm={(demo) => props.onRenderDemoToVault?.(demo)}
                onRenderAllSequentially={() => props.onRenderAllDemosSequentially?.()}
                onCancelQueue={() => props.onCancelDemoQueue?.()}
                onDeleteSavedVideo={(id) => props.onDeleteDemoFromVault?.(id)}
                bgMusicEnabled={props.bgMusicEnabled ?? true}
                onToggleBgMusic={(en) => props.onToggleBgMusic?.(en)}
                onStopAllMusic={() => props.onStopAllMusic?.()}
                bgMusicAssetId={props.bgMusicAssetId ?? 'noub_calm_knowledge_bed'}
                onSelectBgMusicAsset={(id) => props.onSelectBgMusicAsset?.(id)}
                bgMusicVolume={props.bgMusicVolume ?? 0.24}
                onChangeBgMusicVolume={(v) => props.onChangeBgMusicVolume?.(v)}
                sfxVolume={props.sfxVolume ?? 0.3}
                onChangeSfxVolume={(v) => props.onChangeSfxVolume?.(v)}
                customBgMusicName={props.customBgMusicClip?.name ?? null}
                onImportCustomBgMusic={(f) => props.onImportCustomBgMusic?.(f)}
                onClearCustomBgMusic={() => props.onSelectCustomBgMusicClip?.(null)}
                hideLowerThirdDuringCaptions={props.hideLowerThirdDuringCaptions ?? true}
                onToggleHideLowerThirdDuringCaptions={(h) => props.onToggleHideLowerThirdDuringCaptions?.(h)}
              />
            )}

            {/* ================= TAB: PROJECTS / PROGRAMS / EPISODES ================= */}
            {activeDrawer === 'projects' && (
              <ProjectsDrawer
                lang={lang}
                accentHex={show.accentHex}
                activeSetId={activeSetId}
                isCloudSynced={Boolean(authSnapshot.configured && authSnapshot.user?.id)}
                projects={props.projects}
                programs={props.programs}
                episodes={props.episodes}
                activeProjectId={props.activeProjectId}
                activeProgramId={props.activeProgramId}
                activeEpisodeId={props.activeEpisodeId}
                onSelectProject={props.onSelectProject}
                onSelectProgram={props.onSelectProgram}
                onCreateProject={props.onCreateProject}
                onDeleteProject={props.onDeleteProject}
                onCreateProgram={props.onCreateProgram}
                onCreateEpisode={props.onCreateEpisode}
                onSaveCurrentToEpisode={props.onSaveCurrentToEpisode}
                onLoadEpisode={props.onLoadEpisode}
                onDeleteEpisode={props.onDeleteEpisode}
                onUpdateEpisodeStatus={props.onUpdateEpisodeStatus}
              />
            )}

            {/* ================= TAB: PRODUCTION & DIRECTION ENGINE ================= */}
            {activeDrawer === 'production' && (
              <ProductionEngineDrawer
                lang={lang}
                accentHex={show.accentHex}
                activeSetId={activeSetId}
                productionMode={props.productionMode}
                onChangeProductionMode={props.onChangeProductionMode}
                exportQuality={props.exportQuality}
                onChangeExportQuality={props.onChangeExportQuality}
                ideaBrief={props.ideaBrief}
                onChangeIdeaBrief={props.onChangeIdeaBrief}
                segments={segments}
                activeSegIdx={activeSegIdx}
                activeBeatIdx={activeBeatIdx}
                speechRate={speechRate}
                scriptApprovedAny={segments.some((s) => s.scriptApproved)}
                onGenerateScriptFromIdea={props.onGenerateScriptFromIdea}
                onToggleSegmentApproval={props.onToggleSegmentApproval}
                onToggleAllScriptApproval={props.onToggleAllScriptApproval}
                onRunStandardAutoDirection={props.onRunStandardAutoDirection}
                onUpdateSegmentMeta={props.onUpdateSegmentMeta}
                onUpdateBeat={onUpdateBeat}
                cameraPresets={props.cameraPresets}
                onCaptureCustomCameraPreset={props.onCaptureCustomCameraPreset}
                onApplyCustomCameraPreset={props.onApplyCustomCameraPreset}
                onBindCameraPresetToBeat={props.onBindCameraPresetToBeat}
                onDeleteCustomCameraPreset={props.onDeleteCustomCameraPreset}
                graphicsCues={props.graphicsCues}
                previewCueId={props.previewCueId}
                onPreviewCue={props.onPreviewCue}
                onAddGraphicCue={props.onAddGraphicCue}
                onUpdateGraphicCue={props.onUpdateGraphicCue}
                onDeleteGraphicCue={props.onDeleteGraphicCue}
                audioMeta={props.audioMeta}
                onImportLocalAudio={props.onImportLocalAudio}
                onUpdateAudioMeta={props.onUpdateAudioMeta}
                onPlayImportedAudio={props.onPlayImportedAudio}
                onStopImportedAudio={props.onStopImportedAudio}
                isPlaying={isPlaying}
                isRecording={isRecording}
                onPlayPause={onPlayPause}
                onPlayAndRecordFullShow={onPlayAndRecordFullShow}
                onStop={onStop}
              />
            )}

            {/* ================= TAB: PROGRAM IDENTITY & CHARACTER DNA ================= */}
            {activeDrawer === 'identity' &&
              props.programProfiles &&
              props.characterDnaA &&
              props.onChangeCharacterDnaA &&
              props.onApplyProgramProfile &&
              props.onSaveCurrentAsProgramProfile &&
              props.directionMode &&
              props.onChangeDirectionMode &&
              props.activePerfState &&
              props.onChangePerfState && (
                <IdentityBehaviorDrawer
                  lang={lang}
                  profiles={props.programProfiles}
                  activeProfileId={props.activeProgramProfileId ?? ''}
                  onApplyProfileToNewEpisode={props.onApplyProgramProfile}
                  onSaveCurrentAsProfile={props.onSaveCurrentAsProgramProfile}
                  dnaA={props.characterDnaA}
                  onChangeDnaA={props.onChangeCharacterDnaA}
                  directionMode={props.directionMode}
                  onChangeDirectionMode={props.onChangeDirectionMode}
                  activePerfState={props.activePerfState}
                  onChangePerfState={props.onChangePerfState}
                  onAutoTagScript={props.onAutoTagScript}
                />
              )}

            {/* ================= TAB: LOCAL AUDIO STUDIO ================= */}
            {activeDrawer === 'audio' &&
              props.ducking &&
              props.onChangeDucking &&
              props.bgMusicAssetId &&
              props.onSelectBgMusicAsset && (
                <AudioStudioDrawer
                  lang={lang}
                  ducking={props.ducking}
                  onChangeDucking={props.onChangeDucking}
                  bgMusicAssetId={props.bgMusicAssetId}
                  onSelectBgMusicAsset={props.onSelectBgMusicAsset}
                  bgMusicEnabled={props.bgMusicEnabled}
                  onToggleBgMusic={props.onToggleBgMusic}
                  onStopAllMusic={props.onStopAllMusic}
                  bgMusicVolume={props.bgMusicVolume}
                  onChangeBgMusicVolume={props.onChangeBgMusicVolume}
                  sfxVolume={props.sfxVolume}
                  onChangeSfxVolume={props.onChangeSfxVolume}
                  customBgMusicClipId={props.customBgMusicClip?.id ?? null}
                  onSelectCustomBgMusicClip={props.onSelectCustomBgMusicClip}
                />
              )}

            {/* ================= TAB: ADVERTISER BRAND KITS ================= */}
            {activeDrawer === 'ads' &&
              props.brandKits &&
              props.onChangeBrandKits &&
              props.onPreviewBrandAd &&
              props.onScheduleBrandAds && (
                <BrandKitsDrawer
                  lang={lang}
                  kits={props.brandKits}
                  onChangeKits={props.onChangeBrandKits}
                  onPreviewAd={props.onPreviewBrandAd}
                  onScheduleAds={props.onScheduleBrandAds}
                  episodeDurationSec={props.episodeDurationSec ?? 210}
                />
              )}

            {/* ================= TAB: CREDITS & USAGE ================= */}
            {activeDrawer === 'credits' && (
              <CreditsDrawer
                lang={lang}
                accentHex={show.accentHex}
                summary={props.creditSummary}
                isLiveDb={props.creditIsLiveDb}
                operationCosts={props.operationCosts}
                transactions={props.creditTransactions}
                reservations={props.creditReservations}
                onRefresh={props.onRefreshCredits}
              />
            )}

            {/* ================= TAB: ADMIN & RBAC ================= */}
            {activeDrawer === 'admin' && canSeeAdmin && (
              <AdminDrawer
                lang={lang}
                accentHex={show.accentHex}
                isLiveDb={props.creditIsLiveDb}
                currentProfile={authSnapshot.profile}
                operationCosts={props.operationCosts}
                onLoadUsers={props.onAdminLoadUsers}
                onLoadAuditLogs={props.onAdminLoadAuditLogs}
                onAdjustCredits={props.onAdminAdjustCredits}
                onUpdateLimits={props.onAdminUpdateLimits}
                onUpdateRole={props.onAdminUpdateRole}
                onUpsertCost={props.onAdminUpsertCost}
                onNotify={props.onNotify}
              />
            )}

            {/* ================= TAB: DOCS & CLOUD ACCOUNT (EMAIL / PASSWORD) ================= */}
            {activeDrawer === 'docs' && (
              <div className="space-y-3">
                {/* Cloud Account Panel (Supabase Email + Password) */}
                <div className="p-3 rounded-xl bg-[#0b192c] border border-sky-400/40 space-y-2.5">
                  <div className="text-xs font-extrabold text-sky-300">
                    {isAr ? 'الحساب السحابي (البريد الإلكتروني وكلمة المرور)' : 'Cloud Account (Email & Password)'}
                  </div>
                  {authSnapshot.user ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-100 truncate">
                        {authSnapshot.profile?.fullName || authSnapshot.user.email || authSnapshot.user.id}
                      </span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-red-300 flex items-center gap-1 shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{isAr ? 'خروج' : 'Sign out'}</span>
                      </button>
                    </div>
                  ) : (
                    <form
                      className="space-y-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setAuthFeedback(null);
                        setAuthBusy(true);
                        try {
                          if (authMode === 'signup') {
                            const res = await onSignUpEmail({
                              email: authEmail,
                              password: authPassword,
                              fullName: authFullName,
                            });
                            if (res.error) {
                              setAuthFeedback({ type: 'error', text: res.error });
                            } else if (res.needsEmailConfirm) {
                              setAuthFeedback({
                                type: 'ok',
                                text: isAr
                                  ? 'تم إنشاء الحساب! افحص بريدك الإلكتروني لتفعيله ثم سجّل الدخول.'
                                  : 'Account created! Check your email to confirm, then sign in.',
                              });
                            } else {
                              setAuthFeedback({
                                type: 'ok',
                                text: isAr
                                  ? 'تم إنشاء الحساب وتسجيل الدخول فوراً وإضافة رصيد البداية.'
                                  : 'Account created and signed in with starter credits.',
                              });
                              setAuthPassword('');
                            }
                          } else {
                            const res = await onSignInEmail({
                              email: authEmail,
                              password: authPassword,
                            });
                            if (res.error) {
                              setAuthFeedback({ type: 'error', text: res.error });
                            } else {
                              setAuthPassword('');
                            }
                          }
                        } finally {
                          setAuthBusy(false);
                        }
                      }}
                    >
                      <div className="grid grid-cols-2 gap-1 bg-slate-950/70 p-1 rounded-lg border border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('signin');
                            setAuthFeedback(null);
                          }}
                          className={`py-1.5 rounded-md text-[11px] font-bold ${
                            authMode === 'signin'
                              ? 'bg-sky-400 text-slate-950'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {isAr ? 'تسجيل دخول' : 'Sign In'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('signup');
                            setAuthFeedback(null);
                          }}
                          className={`py-1.5 rounded-md text-[11px] font-bold ${
                            authMode === 'signup'
                              ? 'bg-emerald-400 text-slate-950'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {isAr ? 'إنشاء حساب' : 'Create Account'}
                        </button>
                      </div>

                      {authMode === 'signup' && (
                        <input
                          type="text"
                          value={authFullName}
                          onChange={(e) => setAuthFullName(e.target.value)}
                          placeholder={isAr ? 'الاسم الكامل (اختياري)' : 'Full name (optional)'}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-xs text-white"
                        />
                      )}
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder={isAr ? 'البريد الإلكتروني' : 'Email address'}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-xs text-white"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder={isAr ? 'كلمة المرور (6 أحرف على الأقل)' : 'Password (min 6 chars)'}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-xs text-white"
                      />

                      <button
                        type="submit"
                        disabled={authBusy}
                        className="w-full py-2 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 text-xs font-extrabold flex items-center justify-center gap-2 shadow"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>
                          {authBusy
                            ? isAr
                              ? 'جارٍ التنفيذ...'
                              : 'Working...'
                            : authMode === 'signup'
                              ? isAr
                                ? 'إنشاء حساب جديد'
                                : 'Create Account'
                              : isAr
                                ? 'دخول'
                                : 'Sign In'}
                        </span>
                      </button>

                      {authFeedback && (
                        <div
                          className={`text-[10px] leading-relaxed p-2 rounded-lg border ${
                            authFeedback.type === 'error'
                              ? 'bg-red-950/50 border-red-500/40 text-red-200'
                              : 'bg-emerald-950/45 border-emerald-500/40 text-emerald-200'
                          }`}
                        >
                          {authFeedback.text}
                        </div>
                      )}

                      {!authSnapshot.configured && (
                        <div className="text-[10px] text-amber-200/90 leading-relaxed">
                          {isAr
                            ? 'قاعدة بيانات Supabase غير مرتبطة بعد. يعمل الاستوديو الآن بالحفظ المحلي داخل المتصفح لحين إضافة VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY.'
                            : 'Supabase is not connected yet. The studio runs on local browser storage until VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.'}
                        </div>
                      )}
                    </form>
                  )}
                </div>

                <StudioDocsDrawer lang={lang} accentHex={show.accentHex} />
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
};
