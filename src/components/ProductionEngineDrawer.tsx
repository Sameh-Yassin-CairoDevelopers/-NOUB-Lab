import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clapperboard,
  Eye,
  Film,
  Lock,
  Music,
  Play,
  Plus,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  Upload,
  Video,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type {
  ActiveStudioSetId,
  AudioTrackConfig,
  BroadcastSegment,
  CameraMotionId,
  CameraShotId,
  CustomCameraPreset,
  DialogueBeat,
  ExportQuality,
  GraphicCue,
  LightingMoodId,
  PerformanceMood,
  ProductionMode,
} from '../types/studio';
import { CAMERA_MOTIONS, CAMERA_SHOTS } from '../studio/showCatalog';
import { LIGHTING_MOOD_OPTIONS } from '../studio/decorCatalog';
import { compileProductionTimeline } from '../studio/productionEngine';
import type { LangId } from './ThemeSystem';

export interface ProductionEngineDrawerProps {
  lang: LangId;
  accentHex: string;
  activeSetId: ActiveStudioSetId;
  productionMode: ProductionMode;
  onChangeProductionMode: (mode: ProductionMode) => void;
  exportQuality: ExportQuality;
  onChangeExportQuality: (q: ExportQuality) => void;
  ideaBrief: string;
  onChangeIdeaBrief: (text: string) => void;
  segments: BroadcastSegment[];
  activeSegIdx: number;
  activeBeatIdx: number;
  speechRate: number;
  scriptApprovedAny: boolean;
  onGenerateScriptFromIdea: (forceReplaceApproved?: boolean) => boolean;
  onToggleSegmentApproval: (segId: string) => void;
  onToggleAllScriptApproval: (approved: boolean) => void;
  onRunStandardAutoDirection: () => void;
  onUpdateSegmentMeta: (
    segId: string,
    patch: Partial<Pick<BroadcastSegment, 'headline' | 'subhead' | 'transitionType' | 'lightingMoodOverride'>>,
  ) => void;
  onUpdateBeat: (segId: string, beatId: string, patch: Partial<DialogueBeat>) => void;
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
  isPlaying: boolean;
  isRecording: boolean;
  onPlayPause: () => void;
  onPlayAndRecordFullShow: () => void;
  onStop: () => void;
}

const MOOD_OPTIONS: { id: PerformanceMood; ar: string; en: string }[] = [
  { id: 'calm', ar: 'هادئ', en: 'Calm' },
  { id: 'engaged', ar: 'تفاعلي', en: 'Engaged' },
  { id: 'energetic', ar: 'حماسي', en: 'Energetic' },
  { id: 'empathetic', ar: 'متعاطف', en: 'Empathetic' },
];

const POSITION_OPTIONS: { id: GraphicCue['position']; ar: string; en: string }[] = [
  { id: 'top_start', ar: 'أعلى اليمين / البداية', en: 'Top Start' },
  { id: 'top_end', ar: 'أعلى اليسار / النهاية', en: 'Top End' },
  { id: 'bottom_start', ar: 'أسفل البداية', en: 'Bottom Start' },
  { id: 'center_card', ar: 'بطاقة منتصف الشاشة', en: 'Center Card' },
];

export const ProductionEngineDrawer: React.FC<ProductionEngineDrawerProps> = ({
  lang,
  accentHex,
  activeSetId,
  productionMode,
  onChangeProductionMode,
  exportQuality,
  onChangeExportQuality,
  ideaBrief,
  onChangeIdeaBrief,
  segments,
  activeSegIdx,
  activeBeatIdx,
  speechRate,
  scriptApprovedAny,
  onGenerateScriptFromIdea,
  onToggleSegmentApproval,
  onToggleAllScriptApproval,
  onRunStandardAutoDirection,
  onUpdateSegmentMeta,
  onUpdateBeat,
  cameraPresets,
  onCaptureCustomCameraPreset,
  onApplyCustomCameraPreset,
  onBindCameraPresetToBeat,
  onDeleteCustomCameraPreset,
  graphicsCues,
  previewCueId,
  onPreviewCue,
  onAddGraphicCue,
  onUpdateGraphicCue,
  onDeleteGraphicCue,
  audioMeta,
  onImportLocalAudio,
  onUpdateAudioMeta,
  onPlayImportedAudio,
  onStopImportedAudio,
  isPlaying,
  isRecording,
  onPlayPause,
  onPlayAndRecordFullShow,
  onStop,
}) => {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<'script' | 'directing' | 'media' | 'timeline'>('script');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [cueTitle, setCueTitle] = useState('');
  const [cueSub, setCueSub] = useState('');
  const [cueStart, setCueStart] = useState(0);
  const [cueDur, setCueDur] = useState(4.5);
  const [cuePos, setCuePos] = useState<GraphicCue['position']>('top_start');
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const timeline = useMemo(
    () => compileProductionTimeline(segments, speechRate),
    [segments, speechRate],
  );

  const setCameraPresets = useMemo(
    () => cameraPresets.filter((p) => p.templateId === activeSetId),
    [cameraPresets, activeSetId],
  );

  const activeSeg = segments[activeSegIdx] ?? segments[0];
  const activeBeat = activeSeg?.beats[activeBeatIdx] ?? activeSeg?.beats[0];

  const handleGenerateClick = (force = false) => {
    const blocked = !onGenerateScriptFromIdea(force);
    if (blocked) {
      setConfirmOverwrite(true);
    } else {
      setConfirmOverwrite(false);
    }
  };

  const handleSaveCamera = () => {
    const clean = presetName.trim() || (isAr ? `زاوية ${setCameraPresets.length + 1}` : `Angle ${setCameraPresets.length + 1}`);
    onCaptureCustomCameraPreset(clean);
    setPresetName('');
  };

  const handleAddCue = () => {
    const clean = cueTitle.trim();
    if (!clean) return;
    onAddGraphicCue({
      title: clean,
      subtitle: cueSub.trim() || undefined,
      badgeText: isAr ? 'بطاقة عرض' : 'Graphic',
      startSec: Math.max(0, Number(cueStart) || 0),
      durationSec: Math.max(1.5, Number(cueDur) || 4),
      position: cuePos,
    });
    setCueTitle('');
    setCueSub('');
    setCueStart((prev) => Number((prev + cueDur + 1).toFixed(1)));
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Control Mode Toggle: Standard Production vs Advanced Direction */}
      <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-1.5">
        <div className="text-[10px] font-bold text-slate-400 px-1">
          {isAr ? 'وضع التحكم في الإنتاج' : 'Production Control Mode'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onChangeProductionMode('standard')}
            className={`py-2 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
              productionMode === 'standard'
                ? 'bg-emerald-400 text-slate-950 shadow'
                : 'bg-slate-950/70 text-slate-300 border border-slate-800 hover:bg-slate-800'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'الإنتاج القياسي' : 'Standard'}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeProductionMode('advanced')}
            className={`py-2 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
              productionMode === 'advanced'
                ? 'text-slate-950 shadow'
                : 'bg-slate-950/70 text-slate-300 border border-slate-800 hover:bg-slate-800'
            }`}
            style={productionMode === 'advanced' ? { backgroundColor: accentHex } : undefined}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isAr ? 'الإخراج المتقدم' : 'Advanced'}</span>
          </button>
        </div>
        <div className="text-[10px] text-slate-400 px-1 leading-snug">
          {productionMode === 'standard'
            ? isAr
              ? 'إخراج تلقائي متوازن للقطات وحركات المذيع والجرافيك مع الحفاظ على النص المعتمد.'
              : 'Auto-directs shots, host cadence, and timed graphics while keeping script text untouched.'
            : isAr
              ? 'تحكم يدوي كامل في زوايا الكاميرا المخصصة، مدة اللقطات، الإضاءة، المزاج، والجرافيك.'
              : 'Full manual control over custom camera poses, shot timing, lighting mood, cadence & graphics.'}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
        {([
          ['script', isAr ? 'السيناريو' : 'Script'],
          ['directing', isAr ? 'الإخراج' : 'Directing'],
          ['media', isAr ? 'جرافيك وصوت' : 'GFX/Audio'],
          ['timeline', isAr ? 'التصدير' : 'Timeline'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`py-1.5 px-1 rounded-lg text-[10px] font-extrabold truncate ${
              subTab === id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ================= 1. SCRIPT & APPROVAL LOCK ================= */}
      {subTab === 'script' && (
        <div className="space-y-2.5">
          {/* Approval lock banner */}
          <div
            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-[11px] ${
              scriptApprovedAny
                ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-200'
                : 'bg-slate-900/75 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0 font-bold">
              {scriptApprovedAny ? (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Unlock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate">
                {scriptApprovedAny
                  ? isAr
                    ? 'السيناريو معتمد ومقفل ضد الاستبدال'
                    : 'Script approved & locked'
                  : isAr
                    ? 'السيناريو في وضع المسودة القابل للتعديل'
                    : 'Script is unlocked (draft)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onToggleAllScriptApproval(!scriptApprovedAny)}
              className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-extrabold text-white shrink-0"
            >
              {scriptApprovedAny
                ? isAr
                  ? 'فك القفل'
                  : 'Unlock'
                : isAr
                  ? 'اعتماد الكل'
                  : 'Approve All'}
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
            <label className="text-[11px] font-extrabold text-slate-100 block">
              {isAr ? 'الفكرة أو محاور الحلقة (تنظيم محلي بدون API مدفوع)' : 'Episode Idea / Outline (Local, Zero Paid API)'}
            </label>
            <textarea
              rows={4}
              value={ideaBrief}
              onChange={(e) => onChangeIdeaBrief(e.target.value)}
              placeholder={
                isAr
                  ? 'اكتب الفكرة أو عدة نقاط (سطر لكل فكرة)... سيتم تحويلها لمشاهد وجمل حوارية جاهزة للإخراج.'
                  : 'Write your idea or bullet points (one per line) to build structured scenes and dialogue beats.'
              }
              className="w-full px-2.5 py-2 rounded-lg bg-[#050d18] border border-slate-700 text-xs text-slate-100 leading-relaxed resize-none"
            />
            <button
              type="button"
              onClick={() => handleGenerateClick(false)}
              className="w-full py-2 px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'بناء مشاهد السيناريو من الفكرة' : 'Generate Scenes from Idea'}</span>
            </button>

            {confirmOverwrite && (
              <div className="p-2.5 rounded-lg bg-amber-950/50 border border-amber-500/60 space-y-2">
                <div className="flex items-start gap-2 text-[11px] text-amber-200 leading-snug">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'يوجد سيناريو معتمد ومقفل حالياً. لن يتم استبدال النص دون تأكيدك الصريح.'
                      : 'An approved script is locked. Text will not be overwritten without confirmation.'}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmOverwrite(false)}
                    className="flex-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200"
                  >
                    {isAr ? 'إلغاء والحفاظ على النص' : 'Keep Approved Text'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateClick(true)}
                    className="flex-1 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-[10px] font-black text-slate-950"
                  >
                    {isAr ? 'تأكيد الاستبدال' : 'Confirm Replace'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Per-scene approval toggles */}
          <div className="space-y-1.5">
            {segments.map((seg, idx) => (
              <div
                key={seg.id}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-950/85 border border-slate-800"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-white truncate">
                    {idx + 1}. {seg.headline || (isAr ? 'مشهد بدون عنوان' : 'Untitled Scene')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {seg.beats.length} {isAr ? 'جمل حوارية' : 'beats'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleSegmentApproval(seg.id)}
                  className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                    seg.scriptApproved
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {seg.scriptApproved ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                  <span>{seg.scriptApproved ? (isAr ? 'معتمد' : 'Locked') : isAr ? 'اعتماد' : 'Lock'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= 2. DIRECTING & CAMERAS ================= */}
      {subTab === 'directing' && (
        <div className="space-y-2.5">
          {/* Standard 1-Click Auto-Direct */}
          <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/40 space-y-2">
            <div className="text-xs font-extrabold text-emerald-200 flex items-center gap-1.5">
              <Wand2 className="w-4 h-4" />
              <span>{isAr ? 'المخرج التلقائي (الإنتاج القياسي)' : 'Auto-Director (Standard Mode)'}</span>
            </div>
            <p className="text-[10px] text-emerald-100/80 leading-relaxed">
              {isAr
                ? 'يوزع زوايا الكاميرا والحركات ونبرة الأداء وإشارات الجرافيك تلقائياً دون تعديل كلمة واحدة من السيناريو.'
                : 'Plans camera angles, motions, anchor mood cadence, and timed graphic cues without changing a single word of your script.'}
            </p>
            <button
              type="button"
              onClick={onRunStandardAutoDirection}
              className="w-full py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black"
            >
              {isAr ? 'تطبيق خطة الإخراج التلقائي' : 'Apply Auto-Direction Plan'}
            </button>
          </div>

          {/* Custom 3D Camera Presets */}
          <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
              <Camera className="w-4 h-4 text-sky-300" />
              <span>{isAr ? 'زوايا الكاميرا المخصصة المحفوظة' : 'Saved Custom Camera Angles'}</span>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder={isAr ? 'اسم الزاوية الحالية...' : 'Angle name...'}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-white"
              />
              <button
                type="button"
                onClick={handleSaveCamera}
                className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-[11px] font-black shrink-0"
              >
                {isAr ? 'التقاط' : 'Capture'}
              </button>
            </div>
            {setCameraPresets.length === 0 ? (
              <div className="text-[10px] text-slate-400">
                {isAr
                  ? 'حرك المشهد ثلاثي الأبعاد للزاوية المطلوبة ثم اضغط «التقاط» لحفظها للاستوديو الحالي.'
                  : 'Orbit the 3D scene to any framing and click Capture to save it for this set.'}
              </div>
            ) : (
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {setCameraPresets.map((cp) => (
                  <div
                    key={cp.id}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px]"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-slate-100 truncate">{cp.name}</div>
                      <div className="text-[9px] text-slate-400">
                        FOV {cp.fov.toFixed(0)}° · [{cp.position.map((v) => v.toFixed(1)).join(', ')}]
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyCustomCameraPreset(cp)}
                      className="px-1.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 font-bold"
                    >
                      {isAr ? 'معاينة' : 'View'}
                    </button>
                    {productionMode === 'advanced' && activeSeg && activeBeat && (
                      <button
                        type="button"
                        onClick={() => onBindCameraPresetToBeat(cp, activeSeg.id, activeBeat.id)}
                        className="px-1.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 font-bold"
                      >
                        {isAr ? 'ربط' : 'Bind'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteCustomCameraPreset(cp.id)}
                      className="p-1 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Advanced Per-Scene & Per-Beat Manual Directing */}
          {productionMode === 'advanced' && activeSeg && activeBeat && (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-amber-400/45 space-y-2.5">
              <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                <Sliders className="w-4 h-4" />
                <span>{isAr ? 'تحكم يدوي متقدم (اللقطة والمشهد النشط)' : 'Advanced Controls (Active Scene & Beat)'}</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="text-[10px] text-slate-400 space-y-0.5">
                  <span>{isAr ? 'انتقال المشهد' : 'Scene Transition'}</span>
                  <select
                    value={activeSeg.transitionType ?? 'smooth'}
                    onChange={(e) =>
                      onUpdateSegmentMeta(activeSeg.id, {
                        transitionType: e.target.value as CameraMotionId,
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-slate-100"
                  >
                    {CAMERA_MOTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {isAr ? m.labelAr : m.labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] text-slate-400 space-y-0.5">
                  <span>{isAr ? 'مزاج إضاءة المشهد' : 'Lighting Mood'}</span>
                  <select
                    value={activeSeg.lightingMoodOverride ?? 'default'}
                    onChange={(e) =>
                      onUpdateSegmentMeta(activeSeg.id, {
                        lightingMoodOverride: e.target.value as LightingMoodId,
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-slate-100"
                  >
                    {LIGHTING_MOOD_OPTIONS.map((lm) => (
                      <option key={lm.id} value={lm.id}>
                        {isAr ? lm.labelAr : lm.labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] text-slate-400 space-y-0.5">
                  <span>{isAr ? 'لقطة الجملة' : 'Beat Shot'}</span>
                  <select
                    value={activeBeat.cameraShot}
                    onChange={(e) =>
                      onUpdateBeat(activeSeg.id, activeBeat.id, {
                        cameraShot: e.target.value as CameraShotId | 'keep',
                        customCamera: undefined,
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-slate-100"
                  >
                    <option value="keep">{isAr ? 'ثبات' : 'Keep'}</option>
                    {CAMERA_SHOTS.map((sh) => (
                      <option key={sh.id} value={sh.id}>
                        {isAr ? sh.labelAr : sh.labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] text-slate-400 space-y-0.5">
                  <span>{isAr ? 'أداء المذيع' : 'Performance Mood'}</span>
                  <select
                    value={activeBeat.performanceMood ?? 'engaged'}
                    onChange={(e) =>
                      onUpdateBeat(activeSeg.id, activeBeat.id, {
                        performanceMood: e.target.value as PerformanceMood,
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-slate-100"
                  >
                    {MOOD_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {isAr ? m.ar : m.en}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] text-slate-400 space-y-0.5 col-span-2">
                  <span>
                    {isAr
                      ? `تحديد مدة مخصصة للقطة (ثانية) — الحالي: ${activeBeat.durationSecOverride ?? 'تلقائي'}`
                      : `Custom Shot Duration (sec) — Current: ${activeBeat.durationSecOverride ?? 'Auto'}`}
                  </span>
                  <input
                    type="number"
                    min={1.2}
                    max={60}
                    step={0.5}
                    value={activeBeat.durationSecOverride ?? ''}
                    placeholder={isAr ? 'تلقائي حسب طول النص' : 'Auto from text'}
                    onChange={(e) =>
                      onUpdateBeat(activeSeg.id, activeBeat.id, {
                        durationSecOverride: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-white"
                  />
                </label>
              </div>
              {activeBeat.customCamera && (
                <div className="flex items-center justify-between text-[10px] text-sky-300 bg-sky-950/35 border border-sky-500/30 rounded-lg px-2 py-1">
                  <span>{isAr ? 'مربوطة بزاوية كاميرا مخصصة' : 'Bound to custom camera pose'}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBeat(activeSeg.id, activeBeat.id, { customCamera: undefined })
                    }
                    className="underline hover:text-white"
                  >
                    {isAr ? 'إزالة' : 'Clear'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= 3. TIMED GRAPHICS & LOCAL AUDIO ================= */}
      {subTab === 'media' && (
        <div className="space-y-3">
          {/* Timed Graphic Cues */}
          <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{isAr ? 'بطاقات الجرافيك الموقوتة (تظهر في الفيديو)' : 'Timed Graphic Cues (Synced in Export)'}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={cueTitle}
                onChange={(e) => setCueTitle(e.target.value)}
                placeholder={isAr ? 'عنوان البطاقة' : 'Card title'}
                className="col-span-2 px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-white"
              />
              <input
                type="text"
                value={cueSub}
                onChange={(e) => setCueSub(e.target.value)}
                placeholder={isAr ? 'وصف مختصر (اختياري)' : 'Subtitle (optional)'}
                className="col-span-2 px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-800 text-[11px] text-slate-200"
              />
              <label className="text-[10px] text-slate-400">
                {isAr ? 'البداية (ث)' : 'Start (s)'}
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={cueStart}
                  onChange={(e) => setCueStart(Number(e.target.value))}
                  className="w-full mt-0.5 px-2 py-1 rounded bg-[#050d18] border border-slate-700 text-[11px] text-white"
                />
              </label>
              <label className="text-[10px] text-slate-400">
                {isAr ? 'المدة (ث)' : 'Duration (s)'}
                <input
                  type="number"
                  min={1.5}
                  step={0.5}
                  value={cueDur}
                  onChange={(e) => setCueDur(Number(e.target.value))}
                  className="w-full mt-0.5 px-2 py-1 rounded bg-[#050d18] border border-slate-700 text-[11px] text-white"
                />
              </label>
              <select
                value={cuePos}
                onChange={(e) => setCuePos(e.target.value as GraphicCue['position'])}
                className="col-span-2 px-2 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-slate-100"
              >
                {POSITION_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isAr ? p.ar : p.en}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleAddCue}
              disabled={!cueTitle.trim()}
              className="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة بطاقة موقوتة' : 'Add Timed Cue'}</span>
            </button>

            {graphicsCues.length > 0 && (
              <div className="space-y-1 max-h-40 overflow-y-auto pt-1">
                {graphicsCues.map((cue) => {
                  const previewing = previewCueId === cue.id;
                  return (
                    <div
                      key={cue.id}
                      className={`p-2 rounded-lg border text-[10px] space-y-1 ${
                        previewing
                          ? 'bg-amber-950/35 border-amber-400'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold text-white truncate">{cue.title}</span>
                        <span className="text-slate-400 shrink-0 tabular-nums">
                          {cue.startSec.toFixed(1)}s → {(cue.startSec + cue.durationSec).toFixed(1)}s
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPreviewCue(previewing ? null : cue.id)}
                          className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 font-bold flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{previewing ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'معاينة' : 'Preview'}</span>
                        </button>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={cue.startSec}
                          onChange={(e) =>
                            onUpdateGraphicCue(cue.id, { startSec: Math.max(0, Number(e.target.value)) })
                          }
                          aria-label={isAr ? 'وقت البدء' : 'Start time'}
                          className="w-14 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-white"
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteGraphicCue(cue.id)}
                          className="ms-auto p-1 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Local Audio Track Import & Mixing */}
          <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
              <Music className="w-4 h-4 text-emerald-300" />
              <span>{isAr ? 'مسار الصوت المحلي (0 نقاط · دمج WebM)' : 'Local Audio Track (0 Credits · WebM Mux)'}</span>
            </div>

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportLocalAudio(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-slate-100 flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-300" />
              <span>{isAr ? 'استيراد ملف صوتي (WAV / MP3 / M4A / OGG)' : 'Import Local Audio File'}</span>
            </button>

            {audioMeta && (
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-emerald-200 truncate">{audioMeta.fileName}</span>
                  <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                    {audioMeta.durationSec.toFixed(1)}s
                  </span>
                </div>

                <label className="block text-[10px] text-slate-300 space-y-0.5">
                  <div className="flex justify-between">
                    <span>{isAr ? 'مستوى الصوت (Gain)' : 'Gain'}</span>
                    <span className="tabular-nums">{Math.round(audioMeta.gain * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={audioMeta.gain}
                    onChange={(e) => onUpdateAudioMeta({ gain: Number(e.target.value) })}
                    className="w-full accent-emerald-400"
                  />
                </label>

                <label className="block text-[10px] text-slate-300 space-y-0.5">
                  <span>{isAr ? 'تأخير البدء (Offset ثانية)' : 'Start Offset (sec)'}</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={0.5}
                    value={audioMeta.offsetSec}
                    onChange={(e) =>
                      onUpdateAudioMeta({ offsetSec: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white"
                  />
                </label>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={onPlayImportedAudio}
                    className="flex-1 py-1.5 rounded bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 text-[10px] font-bold flex items-center justify-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isAr ? 'تشغيل' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStopImportedAudio}
                    className="py-1.5 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold"
                  >
                    <Square className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateAudioMeta({ muted: !audioMeta.muted })}
                    className={`py-1.5 px-2.5 rounded text-[10px] font-bold flex items-center gap-1 ${
                      audioMeta.muted
                        ? 'bg-red-500/25 text-red-200'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {audioMeta.muted ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= 4. COMPILED TIMELINE & EXPORT ================= */}
      {subTab === 'timeline' && (
        <div className="space-y-3">
          {/* Export Quality */}
          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-white">
              <span className="flex items-center gap-1.5">
                <Video className="w-4 h-4 text-red-400" />
                {isAr ? 'جودة التصدير المحلي (WebM)' : 'Local Export Quality (WebM)'}
              </span>
              <span className="text-[10px] text-emerald-300 font-bold">0 {isAr ? 'نقاط' : 'credits'}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['720p', '1080p'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeExportQuality(q)}
                  className={`py-2 rounded-lg text-[11px] font-extrabold border ${
                    exportQuality === q
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {q === '720p' ? 'HD 1280×720' : 'Full HD 1920×1080'}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={onPlayAndRecordFullShow}
                className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Clapperboard className="w-4 h-4" />
                <span>{isRecording ? (isAr ? 'جارٍ التسجيل...' : 'Recording...') : isAr ? 'تصوير وتصدير الحلقة' : 'Record Full Episode'}</span>
              </button>
              <button
                type="button"
                onClick={isPlaying ? onStop : onPlayPause}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1"
              >
                {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? (isAr ? 'إيقاف' : 'Stop') : isAr ? 'معاينة' : 'Preview'}</span>
              </button>
            </div>
          </div>

          {/* Compiled Timeline Summary */}
          <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-white">
              <span className="flex items-center gap-1.5">
                <Film className="w-4 h-4 text-sky-300" />
                {isAr ? 'المخطط الزمني المجمّع' : 'Compiled Timeline'}
              </span>
              <span className="text-[11px] text-amber-300 tabular-nums">
                {timeline.shotCount} {isAr ? 'لقطة' : 'shots'} · {timeline.totalDurationSec.toFixed(1)}s
              </span>
            </div>

            {timeline.warnings.length > 0 && (
              <div className="p-2 rounded-lg bg-amber-950/40 border border-amber-500/40 text-[10px] text-amber-200 space-y-0.5">
                {timeline.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            <div className="space-y-1 max-h-60 overflow-y-auto">
              {timeline.shots.map((sh) => (
                <div
                  key={sh.beatId}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800 text-[10px]"
                >
                  <span className="text-amber-300 font-black tabular-nums shrink-0 w-16">
                    {sh.startSec.toFixed(1)}–{sh.endSec.toFixed(1)}s
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-slate-100 font-semibold truncate">{sh.text || '—'}</div>
                    <div className="text-[9px] text-slate-400 flex items-center gap-1.5">
                      <span>{sh.speaker === 'A' ? (isAr ? 'مذيع أ' : 'Host A') : isAr ? 'مذيع ب' : 'Host B'}</span>
                      <span>·</span>
                      <span>{sh.hasCustomCamera ? (isAr ? 'كاميرا مخصصة' : 'Custom Cam') : sh.cameraShot}</span>
                      <span>·</span>
                      <span>{sh.performanceMood}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
