import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Download,
  Edit3,
  Eye,
  Film,
  Layers,
  Loader2,
  Music,
  Play,
  Plus,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Upload,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEMO_PRODUCTIONS,
  computeDemoDurationBreakdown,
  estimateDemoStorageQuota,
  loadDemoVideoFromVault,
  type DemoProductionSpec,
  type StoredDemoVideoMeta,
} from '../studio/demoProductions';
import { ANCHOR_PERSONAS, getAnchorPersona } from '../studio/anchorCatalog';
import { ROYALTY_FREE_AUDIO_LIBRARY } from '../studio/audioStudio';
import type { ActiveDrawerId } from '../types/studio';

export interface DemoRenderQueueState {
  active: boolean;
  currentDemoId: string | null;
  completedIds: string[];
  totalCount: number;
  elapsedSec: number;
}

export interface DemoProductionsDrawerProps {
  lang: 'ar' | 'en';
  accentHex: string;
  productions?: DemoProductionSpec[];
  activeDemoId: string | null;
  isPlaying: boolean;
  isRecording: boolean;
  recordingSec: number;
  vaultMeta: Record<string, StoredDemoVideoMeta>;
  renderQueue: DemoRenderQueueState;
  onWatchLive: (demo: DemoProductionSpec) => void;
  onLoadProductionForReview?: (demo: DemoProductionSpec, targetDrawer?: ActiveDrawerId | null) => void;
  onUpdateProductionInline?: (prodId: string, patch: Partial<DemoProductionSpec>) => void;
  onAddCurrentStudioToFinal?: (customTitle?: string) => void;
  onSaveStageEditsBackToProduction?: (prodId: string) => void;
  onDeleteCustomProduction?: (prodId: string) => void;
  onResetStarterProductions?: () => void;
  onRenderAndSaveWebm: (demo: DemoProductionSpec) => void;
  onRenderAllSequentially: () => void;
  onCancelQueue: () => void;
  onDeleteSavedVideo: (demoId: string) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: (enabled: boolean) => void;
  onStopAllMusic: () => void;
  bgMusicAssetId: string;
  onSelectBgMusicAsset: (assetId: string) => void;
  bgMusicVolume: number;
  onChangeBgMusicVolume: (vol: number) => void;
  sfxVolume: number;
  onChangeSfxVolume: (vol: number) => void;
  customBgMusicName?: string | null;
  onImportCustomBgMusic?: (file: File) => void;
  onClearCustomBgMusic?: () => void;
  hideLowerThirdDuringCaptions: boolean;
  onToggleHideLowerThirdDuringCaptions: (hide: boolean) => void;
}

function formatBytesMb(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatSecLabel(sec: number, isAr: boolean): string {
  const s = Math.round(sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins > 0) {
    return isAr ? `${mins} د ${rem} ث` : `${mins}m ${rem}s`;
  }
  return isAr ? `${rem} ث` : `${rem}s`;
}

export const DemoProductionsDrawer: React.FC<DemoProductionsDrawerProps> = ({
  lang,
  accentHex,
  productions,
  activeDemoId,
  isPlaying,
  isRecording,
  recordingSec,
  vaultMeta,
  renderQueue,
  onWatchLive,
  onLoadProductionForReview,
  onUpdateProductionInline,
  onAddCurrentStudioToFinal,
  onSaveStageEditsBackToProduction,
  onDeleteCustomProduction,
  onResetStarterProductions,
  onRenderAndSaveWebm,
  onRenderAllSequentially,
  onCancelQueue,
  onDeleteSavedVideo,
  bgMusicEnabled,
  onToggleBgMusic,
  onStopAllMusic,
  bgMusicAssetId,
  onSelectBgMusicAsset,
  bgMusicVolume,
  onChangeBgMusicVolume,
  sfxVolume,
  onChangeSfxVolume,
  customBgMusicName = null,
  onImportCustomBgMusic,
  onClearCustomBgMusic,
  hideLowerThirdDuringCaptions,
  onToggleHideLowerThirdDuringCaptions,
}) => {
  const isAr = lang === 'ar';
  const items = productions && productions.length > 0 ? productions : DEMO_PRODUCTIONS;
  const [expandedScenesId, setExpandedScenesId] = useState<string | null>(null);
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [newProdTitle, setNewProdTitle] = useState('');
  const [previewVideoUrls, setPreviewVideoUrls] = useState<Record<string, string>>({});
  const customMusicInputRef = useRef<HTMLInputElement | null>(null);
  const musicBeds = ROYALTY_FREE_AUDIO_LIBRARY.filter((a) => a.category === 'music_bed');
  const [quota, setQuota] = useState<{ supported: boolean; usedMb: number; quotaMb: number }>({
    supported: false,
    usedMb: 0,
    quotaMb: 0,
  });

  useEffect(() => {
    let alive = true;
    estimateDemoStorageQuota().then((q) => {
      if (alive) setQuota(q);
    });
    return () => {
      alive = false;
    };
  }, [vaultMeta]);

  // Lazily create object URLs for any stored WebM videos in IndexedDB so they play immediately on reload
  useEffect(() => {
    let alive = true;
    const keys = Object.keys(vaultMeta);
    keys.forEach((demoId) => {
      if (previewVideoUrls[demoId]) return;
      void loadDemoVideoFromVault(demoId).then((rec) => {
        if (!alive || !rec) return;
        const url = URL.createObjectURL(rec.blob);
        setPreviewVideoUrls((prev) => {
          if (prev[demoId]) {
            URL.revokeObjectURL(url);
            return prev;
          }
          return { ...prev, [demoId]: url };
        });
      });
    });

    // Clean up deleted keys
    setPreviewVideoUrls((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const id of Object.keys(next)) {
        if (!vaultMeta[id]) {
          URL.revokeObjectURL(next[id]);
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    return () => {
      alive = false;
    };
  }, [vaultMeta]);

  // Revoke all URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(previewVideoUrls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handleDownloadSaved = async (demo: DemoProductionSpec) => {
    const rec = await loadDemoVideoFromVault(demo.id);
    if (!rec) return;
    const url = URL.createObjectURL(rec.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NOUB-Studio-${demo.id}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const savedCount = items.filter((d) => Boolean(vaultMeta[d.id])).length;

  return (
    <div className="space-y-3">
      {/* Section Overview + Send Studio Work Here + Batch Export */}
      <div className="rounded-xl bg-[#0a172b] border border-slate-700/80 p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-white">
              {isAr
                ? `منصة الأعمال النهائية والإخراج (${items.length} أعمال)`
                : `Final Productions & Export Hub (${items.length} Works)`}
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
              {isAr
                ? 'المحطة الأخيرة لمراجعة كل عمل وتعديل مقدميه ومحتواه وديكوره قبل توليد ملف WebM النهائي ومشاهدته وتحميله، بدءاً من أول 3 أعمال منجزة.'
                : 'Your final output hub to inspect & refine presenters, script, and studio before rendering, watching, and downloading final WebM files.'}
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-300 whitespace-nowrap shrink-0">
            {savedCount}/{items.length} {isAr ? 'ملف محفوظ' : 'saved'}
          </span>
        </div>

        {/* Add Current Studio Work to Final Hub */}
        {onAddCurrentStudioToFinal && (
          <div className="rounded-lg bg-[#06101f] border border-slate-700/80 p-2 space-y-1.5">
            <div className="text-[10px] font-bold text-slate-200">
              {isAr
                ? 'إرسال الحلقة أو المشروع المفتوح حالياً بالاستوديو إلى هنا:'
                : 'Send Current Studio Session to Final Productions:'}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newProdTitle}
                onChange={(e) => setNewProdTitle(e.target.value)}
                placeholder={isAr ? 'اسم العمل النهائي (اختياري)...' : 'Production title (optional)...'}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#040a14] border border-slate-700 text-[11px] text-white"
              />
              <button
                type="button"
                onClick={() => {
                  onAddCurrentStudioToFinal(newProdTitle.trim() || undefined);
                  setNewProdTitle('');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center gap-1 shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'اعتماد وإضافة' : 'Add Work'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="text-[10px] text-slate-400 leading-relaxed bg-[#060f1d] border border-slate-800 rounded-lg p-2">
          {isAr ? (
            <>
              التخزين المحلي للفيديوهات: {quota.supported ? `${quota.usedMb} / ${quota.quotaMb} MB` : 'متاح في IndexedDB'} · اضغط على أزرار المراجعة في أي بطاقة لتبديل المذيعين أو تعديل الحوار أو الاستوديو قبل التوليد.
            </>
          ) : (
            <>
              Local WebM vault: {quota.supported ? `${quota.usedMb} / ${quota.quotaMb} MB` : 'IndexedDB ready'} · Use any card’s review tools to swap presenters, edit script, or adjust decor before rendering.
            </>
          )}
        </div>

        {renderQueue.active ? (
          <div className="rounded-lg bg-amber-950/35 border border-amber-500/45 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-200">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>
                  {isAr
                    ? `جارٍ تسجيل وحفظ العمل ${renderQueue.completedIds.length + 1} من ${renderQueue.totalCount}...`
                    : `Rendering work ${renderQueue.completedIds.length + 1} of ${renderQueue.totalCount}...`}
                </span>
              </span>
              <span className="tabular-nums text-[11px]">{formatSecLabel(recordingSec, isAr)}</span>
            </div>
            <button
              type="button"
              onClick={onCancelQueue}
              className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100 whitespace-nowrap"
            >
              {isAr ? 'إلغاء التسجيل المتتابع' : 'Cancel Batch Render'}
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              disabled={isRecording}
              onClick={onRenderAllSequentially}
              className="w-full py-2 px-3 rounded-xl text-xs font-extrabold text-slate-950 flex items-center justify-center gap-2 shadow disabled:opacity-50 whitespace-nowrap"
              style={{ backgroundColor: accentHex }}
            >
              <Clapperboard className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? `توليد وحفظ جميع الأعمال (${items.length}) تباعاً (.webm)`
                  : `Render & Save All ${items.length} WebM Videos`}
              </span>
            </button>
            {onResetStarterProductions && (
              <button
                type="button"
                onClick={onResetStarterProductions}
                className="w-full py-1 text-[10px] font-bold text-slate-400 hover:text-slate-200 flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? 'استعادة الإعدادات الافتراضية للأعمال الثلاثة الأولى' : 'Reset first 3 starter works to defaults'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Audio, Music & Caption HUD Controls */}
      <div className="rounded-xl bg-[#0a172b] border border-slate-700/80 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
            <Music className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>{isAr ? 'التحكم بالموسيقى والمؤثرات والمانشيت' : 'Audio, Music & Banner Controls'}</span>
          </div>
          <button
            type="button"
            onClick={onStopAllMusic}
            className="px-2 py-1 rounded-md bg-rose-950/70 hover:bg-rose-800/80 border border-rose-500/40 text-[10px] font-bold text-rose-200 flex items-center gap-1 whitespace-nowrap"
          >
            <VolumeX className="w-3 h-3" />
            <span>{isAr ? 'إيقاف الموسيقى الآن' : 'Stop Music Now'}</span>
          </button>
        </div>

        {/* Enable / Disable Background Music Toggle */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onToggleBgMusic(!bgMusicEnabled)}
            className={`py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 border transition-colors ${
              bgMusicEnabled
                ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {bgMusicEnabled ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : <VolumeX className="w-3.5 h-3.5 shrink-0" />}
            <span>
              {bgMusicEnabled
                ? isAr
                  ? 'الموسيقى الخلفية: مفعّلة'
                  : 'BG Music: ON'
                : isAr
                  ? 'الموسيقى الخلفية: موقوفة'
                  : 'BG Music: OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => customMusicInputRef.current?.click()}
            className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-[11px] font-bold text-slate-100 flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'رفع مقطوعة MP3 خاصة' : 'Upload Custom MP3'}</span>
          </button>
          <input
            ref={customMusicInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportCustomBgMusic?.(f);
              e.target.value = '';
            }}
          />
        </div>

        {customBgMusicName ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-500/10 border border-amber-400/40 px-2.5 py-1.5 text-[11px] text-amber-200">
            <span className="truncate font-bold">
              {isAr ? `مقطوعتك النشطة: ${customBgMusicName}` : `Custom track: ${customBgMusicName}`}
            </span>
            <button
              type="button"
              onClick={() => onClearCustomBgMusic?.()}
              className="p-0.5 rounded hover:bg-amber-500/20 text-amber-200 shrink-0"
              title={isAr ? 'العودة للموسيقى الهادئة المدمجة' : 'Revert to built-in calm music'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <label className="block text-[10px] text-slate-300 space-y-1">
            <span>{isAr ? 'اختيار الخلفية الموسيقية الهادئة (120 ثانية متصلة دون تكرار مزعج):' : 'Calm Evolving Background Track (120s):'}</span>
            <select
              value={bgMusicAssetId}
              disabled={!bgMusicEnabled}
              onChange={(e) => onSelectBgMusicAsset(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] font-bold text-slate-100 disabled:opacity-45"
            >
              {musicBeds.map((m) => (
                <option key={m.id} value={m.id}>
                  {isAr ? m.titleAr : m.titleEn}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
          <label className="block text-[10px] text-slate-300">
            <div className="flex items-center justify-between mb-1">
              <span>{isAr ? 'مستوى الموسيقى' : 'Music Vol'}</span>
              <span className="tabular-nums font-bold text-sky-300">
                {bgMusicEnabled ? `${Math.round(bgMusicVolume * 100)}%` : '0%'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              disabled={!bgMusicEnabled}
              value={bgMusicVolume}
              onChange={(e) => onChangeBgMusicVolume(Number(e.target.value))}
              className="w-full accent-sky-400 disabled:opacity-40"
            />
          </label>

          <label className="block text-[10px] text-slate-300">
            <div className="flex items-center justify-between mb-1">
              <span>{isAr ? 'مستوى المؤثرات' : 'SFX Vol'}</span>
              <span className="tabular-nums font-bold text-amber-300">{Math.round(sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={sfxVolume}
              onChange={(e) => onChangeSfxVolume(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        <label className="flex items-center justify-between gap-2 rounded-lg bg-[#060f1d] border border-slate-800 px-2.5 py-2 cursor-pointer">
          <span className="text-[11px] font-bold text-slate-200 leading-snug">
            {isAr
              ? 'إخفاء شريط المانشيت وأيقونات المعلنين تلقائياً أثناء عرض كلام الحوار'
              : 'Auto-hide lower-third & sponsor bar while dialogue captions show'}
          </span>
          <input
            type="checkbox"
            checked={hideLowerThirdDuringCaptions}
            onChange={(e) => onToggleHideLowerThirdDuringCaptions(e.target.checked)}
            className="w-4 h-4 accent-emerald-400 shrink-0"
          />
        </label>
      </div>

      {/* Final Productions Cards */}
      {items.map((demo) => {
        const timing = computeDemoDurationBreakdown(demo, 1.0);
        const savedMeta = vaultMeta[demo.id];
        const previewUrl = previewVideoUrls[demo.id];
        const isCurrentActive = activeDemoId === demo.id;
        const isThisLive = isCurrentActive && isPlaying;
        const isThisRecording = isCurrentActive && isRecording;
        const isExpanded = expandedScenesId === demo.id;
        const isQuickEditing = quickEditId === demo.id;

        const castNames = [
          getAnchorPersona(demo.slotA.personaId),
          getAnchorPersona(demo.slotB.personaId),
          ...(demo.slotC ? [getAnchorPersona(demo.slotC.personaId)] : []),
        ].map((p) => (isAr ? p.nameAr : p.nameEn));

        return (
          <article
            key={demo.id}
            className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
              isCurrentActive
                ? 'bg-[#0e1e36] border-slate-500'
                : 'bg-[#091526]/90 border-slate-700/80'
            }`}
          >
            {/* Header & Plaintext Metadata */}
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-extrabold text-white leading-snug">
                  <span style={{ color: demo.accentHex }} className="me-1.5">
                    {String(demo.order).padStart(2, '0')}.
                  </span>
                  {isAr ? demo.titleAr : demo.titleEn}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-bold text-slate-300 tabular-nums whitespace-nowrap">
                    {formatSecLabel(timing.totalSec, isAr)}
                  </span>
                  {demo.isCustom && onDeleteCustomProduction && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomProduction(demo.id)}
                      title={isAr ? 'حذف هذا العمل من القائمة' : 'Delete custom work'}
                      className="p-1 rounded bg-slate-800 hover:bg-rose-900/70 text-slate-400 hover:text-rose-200"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-slate-300 leading-relaxed">
                {isAr ? demo.summaryAr : demo.summaryEn}
              </div>

              <div className="text-[10px] text-slate-400 pt-1 space-y-0.5 leading-relaxed border-t border-slate-800/80">
                <div>
                  <span className="text-slate-300 font-bold">{isAr ? 'الاستوديو:' : 'Set:'}</span>{' '}
                  {isAr ? demo.studioLabelAr : demo.studioLabelEn}
                </div>
                <div>
                  <span className="text-slate-300 font-bold">{isAr ? 'المقدمون:' : 'Cast:'}</span>{' '}
                  {castNames.join(' · ')}
                </div>
                <div>
                  <span className="text-slate-300 font-bold">{isAr ? 'الهيكل:' : 'Structure:'}</span>{' '}
                  {timing.sceneCount} {isAr ? 'مشاهد' : 'scenes'} ·{' '}
                  {demo.graphicsCues.length} {isAr ? 'رسوم بيانية' : 'graphics'}
                </div>
              </div>
            </div>

            {/* Pre-Render Review & Studio/Cast/Script Jump Controls */}
            {onLoadProductionForReview && (
              <div className="rounded-lg bg-[#050d18] border border-slate-800 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-slate-300">
                  <span>{isAr ? 'مراجعة وتعديل قبل التوليد:' : 'Inspect & Edit Before Rendering:'}</span>
                  {onUpdateProductionInline && (
                    <button
                      type="button"
                      onClick={() => setQuickEditId(isQuickEditing ? null : demo.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 ${
                        isQuickEditing
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-sky-300'
                      }`}
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{isAr ? (isQuickEditing ? 'إغلاق التعديل السريع' : 'تعديل سريع هنا') : 'Quick Edit Here'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => onLoadProductionForReview(demo, 'anchors')}
                    className="py-1.5 px-1 rounded-md bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-slate-100 flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50"
                  >
                    <Users className="w-3 h-3 text-amber-300 shrink-0" />
                    <span>{isAr ? 'الأشخاص' : 'Hosts'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => onLoadProductionForReview(demo, 'script')}
                    className="py-1.5 px-1 rounded-md bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-slate-100 flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50"
                  >
                    <Film className="w-3 h-3 text-sky-300 shrink-0" />
                    <span>{isAr ? 'المحتوى' : 'Script'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => onLoadProductionForReview(demo, 'studio')}
                    className="py-1.5 px-1 rounded-md bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-slate-100 flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50"
                  >
                    <Layers className="w-3 h-3 text-emerald-300 shrink-0" />
                    <span>{isAr ? 'الديكور' : 'Decor'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => onLoadProductionForReview(demo, null)}
                    className="py-1.5 px-1 rounded-md bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-slate-100 flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50"
                  >
                    <Eye className="w-3 h-3 text-slate-200 shrink-0" />
                    <span>{isAr ? 'المسرح' : 'Stage'}</span>
                  </button>
                </div>

                {isCurrentActive && onSaveStageEditsBackToProduction && (
                  <button
                    type="button"
                    onClick={() => onSaveStageEditsBackToProduction(demo.id)}
                    className="w-full py-1.5 px-2 rounded-md bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/50 text-[11px] font-extrabold text-emerald-200 flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'حفظ تعديلات الاستوديو المفتوحة داخل هذا العمل' : 'Commit Current Studio Edits to This Work'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Quick Inline Cast & Content Editor right before re-render */}
            {isQuickEditing && onUpdateProductionInline && (
              <div className="rounded-lg bg-[#050d18] border border-sky-500/45 p-2.5 space-y-2 text-[10px]">
                <label className="block space-y-1">
                  <span className="text-slate-300 font-bold">{isAr ? 'عنوان العمل:' : 'Work Title:'}</span>
                  <input
                    type="text"
                    value={isAr ? demo.titleAr : demo.titleEn}
                    onChange={(e) =>
                      onUpdateProductionInline(
                        demo.id,
                        isAr ? { titleAr: e.target.value } : { titleEn: e.target.value },
                      )
                    }
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] font-bold text-white"
                  />
                </label>

                <div className="grid grid-cols-1 gap-1.5">
                  <label className="block space-y-0.5">
                    <span className="text-slate-300 font-bold">{isAr ? 'المذيع الرئيسي (أ):' : 'Host A:'}</span>
                    <select
                      value={demo.slotA.personaId}
                      onChange={(e) => {
                        const p = getAnchorPersona(e.target.value);
                        onUpdateProductionInline(demo.id, {
                          slotA: { personaId: p.id, smileLevel: p.smileBaseline },
                        });
                      }}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white"
                    >
                      {ANCHOR_PERSONAS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {isAr ? `${p.nameAr} — ${p.roleAr}` : `${p.nameEn} — ${p.roleEn}`}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-0.5">
                    <span className="text-slate-300 font-bold">{isAr ? 'المقدم المشارك (ب):' : 'Host B:'}</span>
                    <select
                      value={demo.slotB.personaId}
                      onChange={(e) => {
                        const p = getAnchorPersona(e.target.value);
                        onUpdateProductionInline(demo.id, {
                          slotB: { personaId: p.id, smileLevel: p.smileBaseline },
                        });
                      }}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white"
                    >
                      {ANCHOR_PERSONAS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {isAr ? `${p.nameAr} — ${p.roleAr}` : `${p.nameEn} — ${p.roleEn}`}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-0.5">
                    <span className="text-slate-300 font-bold">{isAr ? 'المقدم الثالث (ج — اختياري):' : 'Guest / Host C (Optional):'}</span>
                    <select
                      value={demo.slotC?.personaId ?? ''}
                      onChange={(e) => {
                        if (!e.target.value) {
                          onUpdateProductionInline(demo.id, { slotC: null });
                        } else {
                          const p = getAnchorPersona(e.target.value);
                          onUpdateProductionInline(demo.id, {
                            slotC: { personaId: p.id, smileLevel: p.smileBaseline },
                          });
                        }
                      }}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white"
                    >
                      <option value="">{isAr ? '— بدون مقدم ثالث (مذيعان فقط) —' : '— None (2 Hosts Only) —'}</option>
                      {ANCHOR_PERSONAS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {isAr ? `${p.nameAr} — ${p.roleAr}` : `${p.nameEn} — ${p.roleEn}`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Inline Content Preview & Dialogue Quick Edit */}
                <div className="space-y-1.5 pt-1 border-t border-slate-800">
                  <div className="flex items-center justify-between text-slate-300 font-bold">
                    <span>{isAr ? `محتوى الحوار والمشاهد (${demo.segments.length}):` : `Scenes & Dialogue (${demo.segments.length}):`}</span>
                    <button
                      type="button"
                      onClick={() => setQuickEditId(null)}
                      className="text-emerald-300 flex items-center gap-0.5"
                    >
                      <Check className="w-3 h-3" />
                      <span>{isAr ? 'تم' : 'Done'}</span>
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pe-1">
                    {demo.segments.map((seg, sIdx) => (
                      <div key={seg.id} className="rounded bg-slate-900/90 border border-slate-800 p-1.5 space-y-1">
                        <input
                          type="text"
                          value={seg.headline}
                          onChange={(e) => {
                            const nextSegs = demo.segments.map((s) =>
                              s.id === seg.id ? { ...s, headline: e.target.value } : s,
                            );
                            onUpdateProductionInline(demo.id, { segments: nextSegs });
                          }}
                          className="w-full px-1.5 py-0.5 rounded bg-[#040a14] border border-slate-700 text-[10px] font-bold text-amber-200"
                          placeholder={`${sIdx + 1}`}
                        />
                        {seg.beats[0] && (
                          <textarea
                            rows={2}
                            value={seg.beats[0].text}
                            onChange={(e) => {
                              const nextSegs = demo.segments.map((s) =>
                                s.id === seg.id
                                  ? {
                                      ...s,
                                      beats: s.beats.map((b, bi) =>
                                        bi === 0 ? { ...b, text: e.target.value } : b,
                                      ),
                                    }
                                  : s,
                              );
                              onUpdateProductionInline(demo.id, { segments: nextSegs });
                            }}
                            className="w-full px-1.5 py-1 rounded bg-[#040a14] border border-slate-800 text-[10px] text-slate-200 resize-none leading-relaxed"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Primary Live & Capture Actions */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => onWatchLive(demo)}
                className={`py-2 px-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 ${
                  isThisLive && !isThisRecording
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-600/80'
                }`}
              >
                {isThisLive && !isThisRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>{isAr ? 'بث حي قيد التشغيل' : 'Live Playing'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'مشاهدة بالاستوديو' : 'Watch Live 3D'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isRecording}
                onClick={() => onRenderAndSaveWebm(demo)}
                className="py-2 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isThisRecording
                    ? `${isAr ? 'جارٍ التوليد' : 'Rendering'} (${formatSecLabel(recordingSec, isAr)})`
                    : savedMeta
                      ? isAr
                        ? 'إعادة توليد WebM'
                        : 'Re-Render WebM'
                      : isAr
                        ? 'توليد وحفظ WebM'
                        : 'Render & Save'}
                </span>
              </button>
            </div>

            {/* Saved WebM Video Playback + Direct Download */}
            {savedMeta && (
              <div className="rounded-lg bg-[#050d18] border border-emerald-500/45 p-2 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'ملف الفيديو النهائي جاهز للمشاهدة والتحميل' : 'Saved WebM Ready'}</span>
                  </span>
                  <span className="text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                    {formatBytesMb(savedMeta.sizeBytes)} · {formatSecLabel(savedMeta.durationSec, isAr)}
                  </span>
                </div>

                {previewUrl && (
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full rounded-lg bg-black aspect-video border border-slate-800"
                  />
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleDownloadSaved(demo)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'تحميل ملف الفيديو (.webm)' : 'Download Video (.webm)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedVideo(demo.id)}
                    title={isAr ? 'حذف النسخة المحفوظة' : 'Delete saved WebM'}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 text-slate-300 hover:text-red-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Collapsible Scene Breakdown */}
            <div>
              <button
                type="button"
                onClick={() => setExpandedScenesId(isExpanded ? null : demo.id)}
                className="w-full flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-white py-1"
              >
                <span>{isAr ? `عرض تفاصيل المشاهد (${demo.segments.length})` : `Inspect ${demo.segments.length} Scenes`}</span>
                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {isExpanded && (
                <div className="mt-1.5 space-y-1.5 max-h-56 overflow-y-auto pe-1">
                  {demo.segments.map((seg, idx) => {
                    const b = seg.beats[0];
                    const speakerLabel =
                      b?.guestSlot === 'C' && demo.slotC
                        ? getAnchorPersona(demo.slotC.personaId).nameAr
                        : b?.speaker === 'B'
                          ? getAnchorPersona(demo.slotB.personaId).nameAr
                          : getAnchorPersona(demo.slotA.personaId).nameAr;
                    const cue = demo.graphicsCues.find((c) => c.sceneId === seg.id);
                    return (
                      <div
                        key={seg.id}
                        className="rounded-lg bg-[#050d18] border border-slate-800 p-2 text-[10px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 font-bold text-slate-100">
                          <span className="truncate">
                            {idx + 1}. {seg.headline}
                          </span>
                          <span className="text-slate-400 shrink-0">
                            {speakerLabel}
                          </span>
                        </div>
                        {b && (
                          <div className="text-slate-400 leading-relaxed line-clamp-2">
                            {b.text}
                          </div>
                        )}
                        {(cue || (b?.breakAfter && b.breakAfter !== 'none')) && (
                          <div className="text-sky-300 font-bold pt-0.5">
                            {cue && <span>{isAr ? `جرافيك: ${cue.title}` : `Graphic: ${cue.title}`}</span>}
                            {cue && b?.breakAfter && b.breakAfter !== 'none' && ' · '}
                            {b?.breakAfter === 'ad_4b' && (isAr ? 'فاصل إعلاني: فور بي 4B (12ث)' : 'Break: 4B Ad')}
                            {b?.breakAfter === 'ad_lambada' && (isAr ? 'فاصل إعلاني: لمبادا أوشن فودز (12ث)' : 'Break: Lambada Ad')}
                            {b?.breakAfter === 'show_outro' && (isAr ? 'خاتمة البرنامج' : 'Show Outro')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
