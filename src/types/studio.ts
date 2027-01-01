export type ShowThemeId =
  | 'economy'
  | 'weather'
  | 'sports'
  | 'breaking'
  | 'tech'
  | 'culture'
  | 'morning'
  | 'health'
  | 'cinema'
  | 'documentary';

export type StudioLayoutId =
  | 'curved_news'
  | 'weather_glass'
  | 'sports_arena'
  | 'talk_lounge'
  | 'tech_lab';

export type StudioConceptPreviewId =
  | 'none'
  | 'daylight_loft'
  | 'brand_demo_stage'
  | 'extended_stage';

export type StudioSpaceMode = 'standard' | 'extended';

export type ActiveStudioSetId = StudioLayoutId | Exclude<StudioConceptPreviewId, 'none'>;

export interface AnchorSeatPlacement {
  position: [number, number, number];
  rotationY: number;
}

export type CameraShotId =
  | 'wide'
  | 'panelWide'
  | 'twoShotTight'
  | 'hostA'
  | 'hostB'
  | 'hostC'
  | 'otsA'
  | 'otsB'
  | 'hero'
  | 'backWide';

export type CameraMotionId =
  | 'cut'
  | 'smooth'
  | 'zoomIn'
  | 'zoomOut'
  | 'whipPan'
  | 'orbitSlow';

export type AnchorGender = 'male' | 'female';
export type AnchorSlot = 'A' | 'B';

export type BreakBumperType = 'none' | 'channel_ident' | 'show_outro' | 'ad_4b' | 'ad_lambada';

export interface BreakBumperPreset {
  id: BreakBumperType;
  labelAr: string;
  labelEn: string;
  defaultDurationSec: number;
}

export interface DialogueBeatDraft {
  speaker: AnchorSlot;
  textAr: string;
  textEn: string;
  cameraShot: CameraShotId | 'keep';
  cameraMotion: CameraMotionId;
  pauseAfterMs?: number;
  midCutShot?: CameraShotId;
  breakAfter?: BreakBumperType;
  breakDurationSec?: number;
}

export interface BroadcastSegmentDraft {
  headlineAr: string;
  headlineEn: string;
  subheadAr: string;
  subheadEn: string;
  beats: DialogueBeatDraft[];
}

export type ProductionMode = 'standard' | 'advanced';
export type ExportQuality = '720p' | '1080p';
export type PerformanceMood = 'calm' | 'engaged' | 'energetic' | 'empathetic';

export interface CustomCameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface CustomCameraPreset {
  id: string;
  name: string;
  templateId: ActiveStudioSetId;
  shotId: CameraShotId;
  motion: CameraMotionId;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  durationSec: number;
}

export interface DialogueBeat {
  id: string;
  speaker: AnchorSlot;
  /** Optional 3rd panel presenter slot override ('C') for 3-anchor programs */
  guestSlot?: 'C';
  text: string;
  cameraShot: CameraShotId | 'keep';
  cameraMotion: CameraMotionId;
  pauseAfterMs: number;
  durationSecOverride?: number;
  customCamera?: CustomCameraPose;
  performanceMood?: PerformanceMood;
  gestureSeed?: number;
  midCutShot?: CameraShotId;
  breakAfter?: BreakBumperType;
  breakDurationSec?: number;
  locked?: boolean;
  performanceState?:
    | 'explain'
    | 'question'
    | 'emphasis'
    | 'surprise'
    | 'humor'
    | 'transition'
    | 'story'
    | 'citation'
    | 'serious'
    | 'direct_address';
}

export interface BroadcastSegment {
  id: string;
  headline: string;
  subhead: string;
  beats: DialogueBeat[];
  scriptApproved?: boolean;
  transitionType?: CameraMotionId;
  lightingMoodOverride?: LightingMoodId;
  durationSecOverride?: number;
}

export interface ShowTheme {
  id: ShowThemeId;
  layoutId: StudioLayoutId;
  nameAr: string;
  nameEn: string;
  tagAr: string;
  tagEn: string;
  defaultLowerThirdAr: string;
  defaultLowerThirdEn: string;
  defaultSubheadAr: string;
  defaultSubheadEn: string;
  tickerAr: string[];
  tickerEn: string[];
  accentHex: string;
  accentSecondaryHex: string;
  bgDarkHex: string;
  bgMidHex: string;
  deskLedHex: string;
  keyLightHex: string;
  fillLightHex: string;
  rimLightHex: string;
  ambientIntensity: number;
  defaultAnchors: [string, string];
  sampleSegments: BroadcastSegmentDraft[];
}

export interface AnchorPersona {
  id: string;
  index: number;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  outfitLabelAr: string;
  outfitLabelEn: string;
  gender: AnchorGender;
  modelUrl: string;
  shows: ShowThemeId[];
  ttsVoice: string;
  ttsStyleAr: string;
  ttsStyleEn: string;
  smileBaseline: number; // 0.35..0.62 permanent warm broadcast smile
  voicePitch: number;
  voiceRate: number;
  gestureEnergy: number; // 0.6..1.15
  seatTiltOffset: number;
  previewHex: string;
}

export interface AnchorSlotConfig {
  personaId: string;
  smileLevel: number; // 0.25..0.90
}

export interface BroadcastOverlayState {
  showLowerThird: boolean;
  lowerThirdTitle: string;
  lowerThirdSubtitle: string;
  showTicker: boolean;
  tickerText: string;
  showChannelBug: boolean;
  liveBadge: boolean;
  showSponsor: boolean;
  sponsorLabelAr: string;
  sponsorLabelEn: string;
  sponsorTaglineAr: string;
  sponsorTaglineEn: string;
  sponsorLogoUrl: string | null; // Optional uploaded PNG/SVG data URL
  sponsorRotationMode: 'auto' | '4b' | 'lambada';
}

export interface CameraShotPreset {
  id: CameraShotId;
  labelAr: string;
  labelEn: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface CameraMotionPreset {
  id: CameraMotionId;
  labelAr: string;
  labelEn: string;
}

export type ActiveDrawerId =
  | null
  | 'demos'
  | 'projects'
  | 'production'
  | 'identity'
  | 'script'
  | 'studio'
  | 'anchors'
  | 'director'
  | 'audio'
  | 'ads'
  | 'sponsor'
  | 'credits'
  | 'admin'
  | 'docs';

export type VisemeName =
  | 'AA_VI_00_Sil'
  | 'AA_VI_01_PP'
  | 'AA_VI_02_FF'
  | 'AA_VI_03_TH'
  | 'AA_VI_04_DD'
  | 'AA_VI_05_KK'
  | 'AA_VI_06_CH'
  | 'AA_VI_07_SS'
  | 'AA_VI_08_nn'
  | 'AA_VI_09_RR'
  | 'AA_VI_10_aa'
  | 'AA_VI_11_E'
  | 'AA_VI_12_I'
  | 'AA_VI_13_O'
  | 'AA_VI_14_U';

export interface VisemeKeyframe {
  time: number; // 0..1 normalized across utterance
  viseme: VisemeName;
  jawOpen: number;
  pucker: number;
  funnel: number;
  stretch: number;
  browAccent: number;
}

export interface FacialExpressionState {
  visemes: Record<VisemeName, number>;
  jawOpen: number;
  pucker: number;
  funnel: number;
  stretch: number;
  smileLeft: number;
  smileRight: number;
  cheekSquint: number;
  blink: number;
  browInnerUp: number;
  browOuterUp: number;
  dimple: number;
}

// =============================================================================
// Modular Smart Studio Decor & Furniture Customizer (Step 2)
// =============================================================================

export type DecorElementKey =
  | 'desk'
  | 'chairs'
  | 'mainScreen'
  | 'sideScreens'
  | 'bookcase'
  | 'plants'
  | 'lamps'
  | 'mugs'
  | 'micsTablets'
  | 'productStage';

export type DecorAddKind =
  | 'ad_banner'
  | 'armchair'
  | 'guest_chair'
  | 'extra_screen'
  | 'plant'
  | 'product_display'
  | 'side_table'
  | 'lighting_unit'
  | 'shelving_unit'
  | 'wall_panel';

export type DecorPlacementZone =
  | 'left_front'
  | 'left_back'
  | 'right_front'
  | 'right_back'
  | 'beside_desk_left'
  | 'beside_desk_right'
  | 'behind_hosts'
  | 'center_front'
  | 'extended_left'
  | 'extended_right';

export type DecorFacingMode = 'toward_host' | 'toward_camera' | 'side' | 'custom';

export interface StudioDecorItem {
  id: string;
  componentId?: string;
  kind: DecorAddKind;
  zone: DecorPlacementZone;
  brandVariant?: '4b' | 'lambada' | 'noub';
  scale?: number; // 0.6..1.6
  rotationOffsetDeg?: number; // -180..180
  colorHex?: string;
  visible?: boolean;
  /** Free spatial override coordinates set via click-to-place or sliders */
  customPosition?: [number, number, number];
  /** Vertical elevation above studio floor (meters) */
  elevation?: number;
  facingMode?: DecorFacingMode;
  /** Visual opacity 0.25..1 */
  opacity?: number;
  layerOrder?: number;
}

export type DeskShapeSwapId =
  | 'studio_default'
  | 'l_editorial'
  | 'round_lounge'
  | 'curved_news'
  | 'compact_podium';

export type ChairStyleSwapId =
  | 'studio_default'
  | 'executive_dark'
  | 'executive_camel'
  | 'velvet_armchair'
  | 'emerald_armchair';

export type DeskFinishId =
  | 'default'
  | 'walnut'
  | 'warm_oak'
  | 'marble_white'
  | 'smoked_glass';

export type FloorFinishId =
  | 'default'
  | 'dark_espresso'
  | 'slate_graphite'
  | 'warm_oak'
  | 'travertine';

export type WallToneId =
  | 'default'
  | 'deep_teal'
  | 'warm_sand'
  | 'midnight_cobalt'
  | 'studio_pearl';

export type LightingMoodId =
  | 'default'
  | 'daylight_editorial'
  | 'warm_golden'
  | 'crisp_commercial'
  | 'evening_dramatic';

export interface StudioDecorSwaps {
  deskShape: DeskShapeSwapId;
  chairStyle: ChairStyleSwapId;
  deskFinish: DeskFinishId;
  floorFinish: FloorFinishId;
  wallTone: WallToneId;
  lightingMood: LightingMoodId;
}

export interface StudioDecorState {
  spaceMode?: StudioSpaceMode;
  visibility: Record<DecorElementKey, boolean>;
  addedItems: StudioDecorItem[];
  swaps: StudioDecorSwaps;
}

// =============================================================================
// Multi-Character Comparison Stage (Step 3)
// =============================================================================

export type CharacterCandidateId =
  | 'baseline_rocketbox'
  | 'enhanced_rocketbox'
  | 'rpm_stylized_pro';

export type ComparisonCameraFocus = 'all' | CharacterCandidateId;

export interface CharacterCandidateReport {
  id: CharacterCandidateId;
  titleAr: string;
  titleEn: string;
  pipelineLabel: string;
  licenseLabelAr: string;
  licenseLabelEn: string;
  commercialSafe: boolean;
  fileSizeMb: number;
  triangles: number;
  meshCount: number;
  boneCount: number;
  morphCount: number;
  highlightsAr: string[];
  highlightsEn: string[];
  tradeoffsAr: string;
  tradeoffsEn: string;
}

export interface StudioDecorPreset {
  id: string;
  name: string;
  setId: ActiveStudioSetId;
  decor: StudioDecorState;
  createdAt: string;
  updatedAt: string;
}

export interface StudioSnapshotItem {
  id: string;
  label: string;
  setId: ActiveStudioSetId;
  dataUrl: string;
  createdAt: string;
}

// =============================================================================
// Phase 4: Production Engine, Timed Graphics, Audio Tracks, Multi-User & Credits
// =============================================================================

export interface GraphicCueChartBar {
  label: string;
  valuePct: number;
  colorHex?: string;
}

export interface GraphicCue {
  id: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  bullets?: string[];
  chartBars?: GraphicCueChartBar[];
  startSec: number;
  durationSec: number;
  position: 'top_start' | 'top_end' | 'bottom_start' | 'center_card';
  imageUrl?: string;
  sceneId?: string;
  accentHex?: string;
}

export interface AudioTrackConfig {
  fileName: string;
  durationSec: number;
  gain: number; // 0..1.5
  offsetSec: number; // start delay inside episode
  muted: boolean;
}

export interface StudioProjectRecord {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  clientName: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface ShowProgramRecord {
  id: string;
  ownerId: string;
  studioProjectId: string;
  title: string;
  formatType:
    | 'talk'
    | 'news'
    | 'economy'
    | 'product_demo'
    | 'commercial'
    | 'short_clip'
    | 'documentary'
    | 'custom';
  templateId: ActiveStudioSetId;
  presetId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EpisodeRecord {
  id: string;
  ownerId: string;
  studioProjectId: string;
  programId: string;
  title: string;
  ideaBrief: string;
  projectType: 'episode' | 'commercial' | 'product_demo' | 'short_clip' | 'bumper';
  directionMode: ProductionMode;
  exportQuality: ExportQuality;
  status: 'draft' | 'ready' | 'exported' | 'archived';
  scriptApproved: boolean;
  scriptApprovedAt?: string | null;
  showId: ShowThemeId;
  studioPreview: StudioConceptPreviewId;
  decorSnapshot: StudioDecorState;
  slotA: AnchorSlotConfig;
  slotB: AnchorSlotConfig;
  segments: BroadcastSegment[];
  overlay: BroadcastOverlayState;
  graphicsCues: GraphicCue[];
  audioMeta: AudioTrackConfig | null;
  createdAt: string;
  updatedAt: string;
}

export type UserRole = 'owner' | 'admin' | 'user';
export type UserAccountStatus = 'active' | 'suspended';

export interface UserProfileSummary {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: UserAccountStatus;
}

export interface CreditSummary {
  balance: number;
  reservedBalance: number;
  availableBalance: number;
  lifetimeGranted: number;
  lifetimeConsumed: number;
  lowBalanceThreshold: number;
  isLowBalance: boolean;
  isFrozen: boolean;
  dailyLimit: number | null;
  weeklyLimit: number | null;
  monthlyLimit: number | null;
  usedToday: number;
  usedThisWeek: number;
  usedThisMonth: number;
}

export interface OperationCostDef {
  operationKey: string;
  category: 'local_free' | 'ai_script' | 'server_render' | 'media_processing' | 'storage' | 'other';
  labelAr: string;
  labelEn: string;
  unitLabelAr: string;
  unitLabelEn: string;
  creditsPerUnit: number;
  isBillable: boolean;
  requiresBackend: boolean;
  isActive: boolean;
  descriptionAr: string;
  descriptionEn: string;
}

export interface CreditTransactionItem {
  id: string;
  userId: string;
  actorId: string | null;
  reservationId: string | null;
  txType: 'trial_grant' | 'admin_grant' | 'admin_deduct' | 'reserve' | 'settle' | 'refund' | 'adjustment';
  amount: number;
  balanceAfter: number;
  reservedAfter: number;
  operationKey: string | null;
  reason: string;
  createdAt: string;
}

export interface CreditReservationItem {
  id: string;
  operationKey: string;
  idempotencyKey: string;
  status: 'reserved' | 'settled' | 'refunded' | 'expired';
  units: number;
  reservedAmount: number;
  settledAmount: number;
  reason: string;
  createdAt: string;
  settledAt: string | null;
}

export interface AdminUserOverview {
  userId: string;
  email: string | null;
  fullName: string | null;
  role: UserRole;
  status: UserAccountStatus;
  balance: number;
  reservedBalance: number;
  lifetimeConsumed: number;
  dailyLimit: number | null;
  weeklyLimit: number | null;
  monthlyLimit: number | null;
  lowBalanceThreshold: number;
  isFrozen: boolean;
  projectsCount: number;
  episodesCount: number;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  targetUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}



