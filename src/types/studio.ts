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

export type StudioConceptPreviewId = 'none' | 'daylight_loft' | 'brand_demo_stage';

export type ActiveStudioSetId = StudioLayoutId | Exclude<StudioConceptPreviewId, 'none'>;

export interface AnchorSeatPlacement {
  position: [number, number, number];
  rotationY: number;
}

export type CameraShotId =
  | 'wide'
  | 'twoShotTight'
  | 'hostA'
  | 'hostB'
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

export type BreakBumperType = 'none' | 'channel_ident' | 'ad_4b' | 'ad_lambada';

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

export interface DialogueBeat {
  id: string;
  speaker: AnchorSlot;
  text: string;
  cameraShot: CameraShotId | 'keep';
  cameraMotion: CameraMotionId;
  pauseAfterMs: number;
  midCutShot?: CameraShotId;
  breakAfter?: BreakBumperType;
  breakDurationSec?: number;
}

export interface BroadcastSegment {
  id: string;
  headline: string;
  subhead: string;
  beats: DialogueBeat[];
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
  | 'script'
  | 'studio'
  | 'anchors'
  | 'director'
  | 'sponsor';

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
  | 'side_table';

export type DecorPlacementZone =
  | 'left_front'
  | 'left_back'
  | 'right_front'
  | 'right_back'
  | 'beside_desk_left'
  | 'beside_desk_right'
  | 'behind_hosts'
  | 'center_front';

export interface StudioDecorItem {
  id: string;
  kind: DecorAddKind;
  zone: DecorPlacementZone;
  brandVariant?: '4b' | 'lambada' | 'noub';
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


